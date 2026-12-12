import type { TemplateField } from '../types/template';

export interface OverflowWarning {
  fieldId: string;
  ratio: number;
  message: string;
}

interface OriginalNodeMetrics {
  fontSize: number;
  maxAllowedWidth: number;
}

const nodeMetricsCache = new WeakMap<SVGElement, OriginalNodeMetrics>();

function getViewBoxDimensions(svg: SVGSVGElement): { width: number; height: number } {
  const vb = svg.viewBox?.baseVal;
  if (vb && vb.width > 0 && vb.height > 0) {
    return { width: vb.width, height: vb.height };
  }
  const w = parseFloat(svg.getAttribute('width') || '900') || 900;
  const h = parseFloat(svg.getAttribute('height') || '1200') || 1200;
  return { width: w, height: h };
}

function getNumericFontSize(el: SVGElement): number {
  const attr = el.getAttribute('font-size');
  if (attr) {
    const parsed = parseFloat(attr);
    if (parsed > 0) return parsed;
  }
  const computed = window.getComputedStyle(el).fontSize;
  const parsedComputed = parseFloat(computed);
  return parsedComputed > 0 ? parsedComputed : 24;
}

function distributeTextAcrossTspans(tspans: SVGTSpanElement[], value: string): void {
  const n = tspans.length;
  if (n === 0) return;

  // Explicit newlines always map directly
  if (value.includes('\n')) {
    const lines = value.split('\n');
    tspans.forEach((ts, idx) => {
      if (idx < lines.length - 1) {
        ts.textContent = lines[idx] ?? '';
      } else if (idx === lines.length - 1) {
        ts.textContent = lines.slice(idx).join(' ');
      } else {
        ts.textContent = '';
      }
    });
    return;
  }

  // Check whether tspans sit on separate vertical lines (different y or non-zero dy)
  const hasMultilineTspans =
    n > 1 &&
    tspans.slice(1).some((ts) => {
      const dy = parseFloat(ts.getAttribute('dy') || '0');
      const y = ts.getAttribute('y');
      const prevY = tspans[0].getAttribute('y');
      return dy !== 0 || (y !== null && prevY !== null && y !== prevY);
    });

  if (!hasMultilineTspans) {
    tspans[0].textContent = value;
    for (let i = 1; i < n; i++) {
      tspans[i].textContent = '';
    }
    return;
  }

  const words = value.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) {
    tspans[0].textContent = value;
    for (let i = 1; i < n; i++) tspans[i].textContent = '';
    return;
  }

  // Balance words across N lines
  const lines: string[] = Array.from({ length: n }, () => '');
  const perLine = Math.ceil(words.length / n);
  for (let i = 0; i < n; i++) {
    const slice = words.slice(i * perLine, (i + 1) * perLine);
    lines[i] = slice.join(' ');
  }
  tspans.forEach((ts, idx) => {
    ts.textContent = lines[idx] ?? '';
  });
}

export function applyFieldsAndMeasureSvg(
  svg: SVGSVGElement,
  fields: TemplateField[],
  activeFieldId: string | null
): Record<string, OverflowWarning> {
  const warnings: Record<string, OverflowWarning> = {};
  const { width: vbWidth } = getViewBoxDimensions(svg);

  // Remove previous studio highlight overlays
  svg.querySelectorAll('[data-lp-studio-overlay="true"]').forEach((n) => n.remove());

  for (const field of fields) {
    for (const nodeId of field.nodeIds) {
      const target = svg.getElementById(nodeId) as SVGTextElement | null;
      if (!target || target.tagName.toLowerCase() !== 'text') continue;

      // Snapshot original metrics before modifying
      if (!nodeMetricsCache.has(target)) {
        const origFontSize = getNumericFontSize(target);
        let origWidth = 0;
        try {
          origWidth = target.getBBox().width;
        } catch {
          origWidth = target.getComputedTextLength?.() || vbWidth * 0.5;
        }
        const maxAllowedWidth = Math.min(
          vbWidth * 0.9,
          Math.max(origWidth * 1.18, vbWidth * 0.38)
        );
        nodeMetricsCache.set(target, { fontSize: origFontSize, maxAllowedWidth });
      }

      const metrics = nodeMetricsCache.get(target)!;
      // Restore base font-size before measuring new text
      target.setAttribute('font-size', String(metrics.fontSize));
      target.style.fontSize = `${metrics.fontSize}px`;

      const tspans = Array.from(target.querySelectorAll('tspan')) as SVGTSpanElement[];
      if (tspans.length > 0) {
        distributeTextAcrossTspans(tspans, field.currentValue);
      } else {
        target.textContent = field.currentValue;
      }

      // Measure width and apply deterministic text-fitting scale down to 70%
      let measuredWidth = 0;
      try {
        measuredWidth = target.getBBox().width;
      } catch {
        measuredWidth = target.getComputedTextLength?.() || 0;
      }

      if (measuredWidth > metrics.maxAllowedWidth && measuredWidth > 0) {
        const neededRatio = metrics.maxAllowedWidth / measuredWidth;
        const clampedScale = Math.max(0.7, neededRatio);
        const fittedSize = Math.round(metrics.fontSize * clampedScale * 10) / 10;
        target.setAttribute('font-size', String(fittedSize));
        target.style.fontSize = `${fittedSize}px`;

        // Re-measure after scaling
        let postWidth = measuredWidth;
        try {
          postWidth = target.getBBox().width;
        } catch {
          postWidth = target.getComputedTextLength?.() || measuredWidth;
        }

        if (postWidth > metrics.maxAllowedWidth * 1.03) {
          const pctOver = Math.round(
            ((postWidth - metrics.maxAllowedWidth) / metrics.maxAllowedWidth) * 100
          );
          warnings[field.id] = {
            fieldId: field.id,
            ratio: postWidth / metrics.maxAllowedWidth,
            message: `Text extends ~${pctOver}% beyond its original width even after scaling down. Shorten copy to avoid clipping.`,
          };
        }
      }

      // Render non-destructive highlight box if this field is focused
      if (activeFieldId && activeFieldId === field.id) {
        try {
          const bbox = target.getBBox();
          if (bbox.width > 0 && bbox.height > 0) {
            const pad = Math.max(6, vbWidth * 0.01);
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('data-lp-studio-overlay', 'true');
            rect.setAttribute('x', String(bbox.x - pad));
            rect.setAttribute('y', String(bbox.y - pad));
            rect.setAttribute('width', String(bbox.width + pad * 2));
            rect.setAttribute('height', String(bbox.height + pad * 2));
            rect.setAttribute('rx', '6');
            rect.setAttribute('fill', 'rgba(59, 130, 246, 0.08)');
            rect.setAttribute('stroke', warnings[field.id] ? '#F59E0B' : '#3B82F6');
            rect.setAttribute('stroke-width', String(Math.max(2, vbWidth * 0.003)));
            rect.setAttribute('stroke-dasharray', '8 4');
            rect.setAttribute('pointer-events', 'none');
            svg.appendChild(rect);
          }
        } catch {
          // Ignore getBBox issues when hidden
        }
      }
    }
  }

  return warnings;
}

function triggerDownload(url: string, filename: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportCleanSvg(svg: SVGSVGElement, baseFilename: string): void {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll('[data-lp-studio-overlay="true"]').forEach((n) => n.remove());
  if (!clone.getAttribute('xmlns')) {
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }
  const serialized = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, `${baseFilename}.svg`);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function exportSvgAsPng(
  svg: SVGSVGElement,
  targetWidth: number,
  targetHeight: number,
  baseFilename: string
): Promise<void> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll('[data-lp-studio-overlay="true"]').forEach((n) => n.remove());
  if (!clone.getAttribute('xmlns')) {
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }

  // Ensure crisp export dimensions (at least 1200px on long edge)
  const scaleFactor = Math.max(1, 1400 / Math.max(targetWidth, targetHeight));
  const outW = Math.round(targetWidth * scaleFactor);
  const outH = Math.round(targetHeight * scaleFactor);
  clone.setAttribute('width', String(outW));
  clone.setAttribute('height', String(outH));

  const serialized = new XMLSerializer().serializeToString(clone);
  const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to rasterize SVG for PNG export.'));
    img.src = svgDataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.drawImage(img, 0, 0, outW, outH);

  const pngUrl = canvas.toDataURL('image/png');
  triggerDownload(pngUrl, `${baseFilename}.png`);
}

export interface LocalPatchResult {
  patchedDataUrl: string;
  unsupportedFieldIds: string[];
}

/**
 * Fallback clean-plate generator when Gemini image-editing inpainting is unavailable.
 * Samples border pixels around each text bbox and checks background variance:
 * smooth/solid areas are edge-interpolated cleanly; busy photo areas are marked unsupported.
 */
export async function buildLocalEdgePatchedPlate(
  originalDataUrl: string,
  fields: TemplateField[]
): Promise<LocalPatchResult> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to load original image for patching.'));
    img.src = originalDataUrl;
  });

  const w = img.naturalWidth || 900;
  const h = img.naturalHeight || 1200;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.drawImage(img, 0, 0, w, h);

  const unsupportedFieldIds: string[] = [];

  for (const field of fields) {
    const [ymin, xmin, ymax, xmax] = field.bbox;
    if (ymax <= ymin || xmax <= xmin) {
      unsupportedFieldIds.push(field.id);
      continue;
    }

    const x0 = Math.max(0, Math.floor((xmin / 1000) * w) - 4);
    const y0 = Math.max(0, Math.floor((ymin / 1000) * h) - 4);
    const x1 = Math.min(w, Math.ceil((xmax / 1000) * w) + 4);
    const y1 = Math.min(h, Math.ceil((ymax / 1000) * h) + 4);
    const bw = x1 - x0;
    const bh = y1 - y0;
    if (bw <= 4 || bh <= 4) {
      unsupportedFieldIds.push(field.id);
      continue;
    }

    // Sample perimeter pixels 3px outside the box
    const samples: Array<[number, number, number]> = [];
    const sampleRect = (sx: number, sy: number, sw: number, sh: number) => {
      const cx = Math.max(0, Math.min(w - 1, sx));
      const cy = Math.max(0, Math.min(h - 1, sy));
      const cw = Math.max(1, Math.min(w - cx, sw));
      const ch = Math.max(1, Math.min(h - cy, sh));
      const data = ctx.getImageData(cx, cy, cw, ch).data;
      for (let i = 0; i < data.length; i += 4) {
        samples.push([data[i], data[i + 1], data[i + 2]]);
      }
    };

    sampleRect(x0, Math.max(0, y0 - 4), bw, 3);
    sampleRect(x0, Math.min(h - 3, y1 + 1), bw, 3);
    sampleRect(Math.max(0, x0 - 4), y0, 3, bh);
    sampleRect(Math.min(w - 3, x1 + 1), y0, 3, bh);

    if (samples.length === 0) {
      unsupportedFieldIds.push(field.id);
      continue;
    }

    // Compute mean & std dev across border samples
    let mr = 0, mg = 0, mb = 0;
    for (const [r, g, b] of samples) {
      mr += r;
      mg += g;
      mb += b;
    }
    mr /= samples.length;
    mg /= samples.length;
    mb /= samples.length;

    let variance = 0;
    for (const [r, g, b] of samples) {
      const dr = r - mr;
      const dg = g - mg;
      const db = b - mb;
      variance += dr * dr + dg * dg + db * db;
    }
    const stdDev = Math.sqrt(variance / samples.length);

    // If background variance is high (complex photo / illustration), mark unsupported rather than ruining artwork
    if (stdDev > 42) {
      unsupportedFieldIds.push(field.id);
      continue;
    }

    ctx.fillStyle = `rgb(${Math.round(mr)}, ${Math.round(mg)}, ${Math.round(mb)})`;
    ctx.fillRect(x0, y0, bw, bh);
  }

  return {
    patchedDataUrl: canvas.toDataURL('image/png'),
    unsupportedFieldIds,
  };
}

export async function exportBasicTemplateAsPng(
  cleanPlateUrl: string,
  fields: TemplateField[],
  width: number,
  height: number,
  baseFilename: string
): Promise<void> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to load background plate for PNG export.'));
    img.src = cleanPlateUrl;
  });

  const scaleFactor = Math.max(1, 1400 / Math.max(width, height));
  const outW = Math.round(width * scaleFactor);
  const outH = Math.round(height * scaleFactor);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  ctx.drawImage(img, 0, 0, outW, outH);

  for (const field of fields) {
    if (field.confidence === 'unsupported') continue;
    const [ymin, xmin, ymax, xmax] = field.bbox;
    if (ymax <= ymin || xmax <= xmin) continue;

    const boxX = (xmin / 1000) * outW;
    const boxY = (ymin / 1000) * outH;
    const boxW = ((xmax - xmin) / 1000) * outW;
    const boxH = ((ymax - ymin) / 1000) * outH;

    const family =
      field.style.fontStyleHint === 'serif'
        ? 'Georgia, serif'
        : field.style.fontStyleHint === 'mono'
          ? '"JetBrains Mono", monospace'
          : '"Plus Jakarta Sans", sans-serif';
    const weight = field.style.fontWeight === 'bold' ? '700' : '500';

    let fontSize = Math.max(12, Math.round(boxH * 0.72));
    ctx.font = `${weight} ${fontSize}px ${family}`;

    const measured = ctx.measureText(field.currentValue).width;
    if (measured > boxW * 1.05 && measured > 0) {
      const ratio = Math.max(0.68, (boxW * 1.02) / measured);
      fontSize = Math.max(10, Math.round(fontSize * ratio));
      ctx.font = `${weight} ${fontSize}px ${family}`;
    }

    ctx.fillStyle = field.style.color || '#141413';
    ctx.textBaseline = 'middle';
    ctx.textAlign = field.style.align;

    const anchorX =
      field.style.align === 'left'
        ? boxX
        : field.style.align === 'right'
          ? boxX + boxW
          : boxX + boxW / 2;
    const anchorY = boxY + boxH / 2;

    ctx.fillText(field.currentValue, anchorX, anchorY);
  }

  triggerDownload(canvas.toDataURL('image/png'), `${baseFilename}.png`);
}
