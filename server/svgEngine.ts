import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import type { TemplateField, UnmappedTextNode } from '../src/types/template.ts';

export interface ExtractedSvgTextNode {
  nodeId: string;
  text: string;
  tspanCount: number;
}

export interface SvgProcessResult {
  sanitizedSvg: string;
  textNodes: ExtractedSvgTextNode[];
  pathCount: number;
  imageLayerCount: number;
}

const DISALLOWED_ELEMENTS = new Set([
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'applet',
  'meta',
  'link',
  'base',
  'audio',
  'video',
]);

const ALLOWED_FONT_HOSTS = [
  'https://fonts.googleapis.com/',
  'https://fonts.gstatic.com/',
];

function isSafeHref(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('#')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(trimmed)) {
    return true;
  }
  return false;
}

function sanitizeCssStyleText(css: string): string {
  // Strip any expression(), javascript:, behavior:, -moz-binding
  let cleaned = css
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/-moz-binding\s*:[^;]+;?/gi, '')
    .replace(/behavior\s*:[^;]+;?/gi, '');

  // Filter @import rules to only allow Google Fonts
  cleaned = cleaned.replace(/@import\s+[^;]+;/gi, (match) => {
    const urlMatch = match.match(/url\(\s*['"]?([^'")]+)['"]?\s*\)/i);
    if (urlMatch && ALLOWED_FONT_HOSTS.some((host) => urlMatch[1].startsWith(host))) {
      return match;
    }
    return '';
  });

  // Neutralize any remaining external http(s) url(...) outside allowed font hosts
  cleaned = cleaned.replace(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi, (match, url: string) => {
    const trimmed = url.trim();
    if (
      trimmed.startsWith('#') ||
      /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed) ||
      ALLOWED_FONT_HOSTS.some((host) => trimmed.startsWith(host))
    ) {
      return match;
    }
    return 'none';
  });

  return cleaned;
}

function stripDangerousNodes(node: Node): void {
  const children = Array.from(node.childNodes ?? []);
  for (const child of children) {
    if (child.nodeType === 1) {
      const el = child as Element;
      const tag = (el.tagName || el.nodeName || '').toLowerCase();
      if (DISALLOWED_ELEMENTS.has(tag)) {
        node.removeChild(child);
        continue;
      }

      // Inspect attributes
      const attrs = Array.from(el.attributes ?? []);
      for (const attr of attrs) {
        const name = attr.name.toLowerCase();
        const val = attr.value || '';

        if (name.startsWith('on')) {
          el.removeAttribute(attr.name);
          continue;
        }
        if (name === 'href' || name === 'xlink:href' || name === 'src') {
          if (!isSafeHref(val)) {
            el.removeAttribute(attr.name);
          }
          continue;
        }
        if (name === 'style') {
          el.setAttribute(attr.name, sanitizeCssStyleText(val));
          continue;
        }
        if (/javascript:/i.test(val)) {
          el.removeAttribute(attr.name);
        }
      }

      if (tag === 'style' && el.textContent) {
        el.textContent = sanitizeCssStyleText(el.textContent);
      }

      stripDangerousNodes(el);
    }
  }
}

function normalizeText(value: string): string {
  return value
    .replace(/\s+/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .trim()
    .toLowerCase();
}

function getElementDirectAndNestedText(el: Element): string {
  const raw = el.textContent ?? '';
  return raw.replace(/\s+/g, ' ').trim();
}

export function sanitizeAndInspectSvg(rawSvg: string): SvgProcessResult {
  const trimmed = rawSvg.trim();
  const svgStart = trimmed.indexOf('<svg');
  const xmlPayload = svgStart >= 0 ? trimmed.slice(svgStart) : trimmed;

  const parser = new DOMParser({
    onError: (level, msg) => {
      if (level === 'fatalError') {
        throw new Error(`Invalid SVG XML: ${msg}`);
      }
    },
  });

  const doc = parser.parseFromString(xmlPayload, 'image/svg+xml');
  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== 'svg') {
    throw new Error('Generated document does not have a valid <svg> root element.');
  }

  if (!root.getAttribute('xmlns')) {
    root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }

  // Ensure viewBox exists so responsive scaling works deterministically
  if (!root.getAttribute('viewBox')) {
    const w = parseFloat(root.getAttribute('width') || '0');
    const h = parseFloat(root.getAttribute('height') || '0');
    if (w > 0 && h > 0) {
      root.setAttribute('viewBox', `0 0 ${w} ${h}`);
    }
  }

  stripDangerousNodes(root as unknown as Node);

  // Collect <text> elements and assign stable lp-text-XX identifiers
  const textEls = Array.from(doc.getElementsByTagName('text'));
  const textNodes: ExtractedSvgTextNode[] = [];
  let idx = 1;

  for (const el of textEls) {
    const txt = getElementDirectAndNestedText(el as unknown as Element);
    if (!txt) continue;

    let id = (el as unknown as Element).getAttribute('id')?.trim();
    if (!id || !/^[a-zA-Z_][a-zA-Z0-9_:-]*$/.test(id)) {
      id = `lp-text-${String(idx).padStart(2, '0')}`;
      (el as unknown as Element).setAttribute('id', id);
    } else {
      // Ensure uniqueness by prefixing if collision or keeping stable
      const existing = textNodes.find((n) => n.nodeId === id);
      if (existing) {
        id = `lp-text-${String(idx).padStart(2, '0')}`;
        (el as unknown as Element).setAttribute('id', id);
      }
    }
    idx++;

    const tspans = (el as unknown as Element).getElementsByTagName('tspan');
    textNodes.push({
      nodeId: id,
      text: txt,
      tspanCount: tspans.length,
    });
  }

  const pathCount = doc.getElementsByTagName('path').length;
  const imageLayerCount = doc.getElementsByTagName('image').length;

  const serializer = new XMLSerializer();
  const sanitizedSvg = serializer.serializeToString(doc);

  return {
    sanitizedSvg,
    textNodes,
    pathCount,
    imageLayerCount,
  };
}

function tokenSimilarity(a: string, b: string): number {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) {
    const shorter = Math.min(na.length, nb.length);
    const longer = Math.max(na.length, nb.length);
    return 0.75 + 0.2 * (shorter / longer);
  }
  const tokensA = new Set(na.split(/[^a-z0-9\u00C0-\u024F\u4e00-\u9fff]+/).filter(Boolean));
  const tokensB = new Set(nb.split(/[^a-z0-9\u00C0-\u024F\u4e00-\u9fff]+/).filter(Boolean));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let overlap = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) overlap++;
  }
  return (2 * overlap) / (tokensA.size + tokensB.size);
}

export interface SemanticFieldDraft {
  id: string;
  label: string;
  semanticRole: string;
  originalValue: string;
  uncertain: boolean;
  uncertainReason?: string;
  bbox: [number, number, number, number];
  style: TemplateField['style'];
}

export function matchSemanticFieldsToSvgNodes(
  semanticFields: SemanticFieldDraft[],
  svgTextNodes: ExtractedSvgTextNode[]
): {
  fields: TemplateField[];
  unmappedTextNodes: UnmappedTextNode[];
  warnings: string[];
} {
  const assignedNodeIds = new Set<string>();
  const fields: TemplateField[] = [];
  const warnings: string[] = [];

  for (const draft of semanticFields) {
    // Find best matching unused node, or allow multi-node match if text was split across two <text> elements
    let bestNode: ExtractedSvgTextNode | null = null;
    let bestScore = 0;

    for (const node of svgTextNodes) {
      if (assignedNodeIds.has(node.nodeId)) continue;
      const score = tokenSimilarity(draft.originalValue, node.text);
      if (score > bestScore) {
        bestScore = score;
        bestNode = node;
      }
    }

    if (bestNode && bestScore >= 0.45) {
      assignedNodeIds.add(bestNode.nodeId);
      const isExact = normalizeText(bestNode.text) === normalizeText(draft.originalValue);
      fields.push({
        id: draft.id,
        label: draft.label,
        semanticRole: draft.semanticRole,
        // Use the actual SVG node's text as the ground-truth originalValue so resetting matches the SVG exactly
        originalValue: bestNode.text,
        currentValue: bestNode.text,
        nodeIds: [bestNode.nodeId],
        confidence: draft.uncertain || (!isExact && bestScore < 0.78) ? 'uncertain' : 'high',
        uncertainReason: draft.uncertain
          ? draft.uncertainReason
          : !isExact && bestScore < 0.78
            ? `Matched "${bestNode.text}" automatically; verify mapping if needed.`
            : undefined,
        bbox: draft.bbox,
        style: draft.style,
      });
    } else {
      // Check if an already-assigned or composite node contains a substring, otherwise do NOT fabricate a fake nodeId
      warnings.push(
        `Extracted field "${draft.label}" ("${draft.originalValue}") did not match an isolated SVG <text> node. You can bind an unmapped SVG node in the studio if present.`
      );
    }
  }

  // Any remaining real <text> nodes in the SVG that weren't matched to a semantic field:
  const unmappedTextNodes: UnmappedTextNode[] = [];
  for (const node of svgTextNodes) {
    if (!assignedNodeIds.has(node.nodeId)) {
      unmappedTextNodes.push({
        nodeId: node.nodeId,
        text: node.text,
      });
    }
  }

  // Also expose unmapped nodes as editable fields with uncertain confidence if there are few fields or unmapped text exists
  if (unmappedTextNodes.length > 0) {
    unmappedTextNodes.forEach((node, index) => {
      fields.push({
        id: `svg_text_${index + 1}`,
        label: `Detected Text ${index + 1}`,
        semanticRole: 'unclassified_text',
        originalValue: node.text,
        currentValue: node.text,
        nodeIds: [node.nodeId],
        confidence: 'uncertain',
        uncertainReason: 'Detected directly in the reconstructed SVG; confirm its role before editing.',
        bbox: [0, 0, 0, 0],
        style: {
          color: '#141413',
          bgColor: '#FFFFFF',
          align: 'left',
          fontWeight: 'normal',
          fontStyleHint: 'sans',
        },
      });
    });
  }

  return { fields, unmappedTextNodes, warnings };
}
