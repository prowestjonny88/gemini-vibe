import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Columns2,
  Download,
  Eye,
  FileCode2,
  Image as ImageIcon,
  Maximize2,
  RotateCcw,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CompiledTemplate, TemplateField } from '../types/template';
import {
  applyFieldsAndMeasureSvg,
  buildLocalEdgePatchedPlate,
  exportBasicTemplateAsPng,
  exportCleanSvg,
  exportSvgAsPng,
  type OverflowWarning,
} from '../utils/svgDom';

interface TemplateStudioProps {
  template: CompiledTemplate;
  onUploadAnother: () => void;
}

export const TemplateStudio: React.FC<TemplateStudioProps> = ({
  template,
  onUploadAnother,
}) => {
  const [fields, setFields] = useState<TemplateField[]>(() => template.fields);
  const [activeFieldId, setActiveFieldId] = useState<string | null>(
    template.fields[0]?.id ?? null
  );
  const [zoom, setZoom] = useState<number>(1);
  const [compareMode, setCompareMode] = useState<'canvas' | 'side-by-side'>('canvas');
  const [isPeekingOriginal, setIsPeekingOriginal] = useState(false);
  const [overflowWarnings, setOverflowWarnings] = useState<Record<string, OverflowWarning>>({});
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  // Basic Template Mode state (clean plate from Gemini inpainting or local canvas patching)
  const [resolvedCleanPlate, setResolvedCleanPlate] = useState<string | null>(
    template.cleanPlateDataUrl
  );
  const [isPatchingLocal, setIsPatchingLocal] = useState(false);

  const svgHostRef = useRef<HTMLDivElement | null>(null);
  const svgElementRef = useRef<SVGSVGElement | null>(null);

  const isSvgMode = template.mode === 'native-svg' || template.mode === 'sample';

  // Reset state whenever template changes
  useEffect(() => {
    setFields(template.fields);
    setActiveFieldId(template.fields[0]?.id ?? null);
    setZoom(1);
    setCompareMode('canvas');
    setIsPeekingOriginal(false);
    setOverflowWarnings({});
    setExportError(null);
    setResolvedCleanPlate(template.cleanPlateDataUrl);
  }, [template]);

  // Mount sanitized SVG safely via XML DOMParser (never raw HTML injection)
  useEffect(() => {
    if (!isSvgMode || !template.sanitizedSvg || !svgHostRef.current) return;

    const host = svgHostRef.current;
    host.innerHTML = '';
    svgElementRef.current = null;

    const parser = new DOMParser();
    const doc = parser.parseFromString(template.sanitizedSvg, 'image/svg+xml');
    const parsedSvg = doc.documentElement;
    if (!parsedSvg || parsedSvg.tagName.toLowerCase() !== 'svg') return;

    const imported = document.importNode(parsedSvg, true) as unknown as SVGSVGElement;
    imported.style.width = '100%';
    imported.style.height = 'auto';
    imported.style.display = 'block';
    host.appendChild(imported);
    svgElementRef.current = imported;

    const warnings = applyFieldsAndMeasureSvg(imported, template.fields, activeFieldId);
    setOverflowWarnings(warnings);
  }, [isSvgMode, template.sanitizedSvg]);

  // Apply deterministic field edits + active highlight whenever fields or focus change
  useEffect(() => {
    if (!isSvgMode || !svgElementRef.current) return;
    const warnings = applyFieldsAndMeasureSvg(
      svgElementRef.current,
      fields,
      isPeekingOriginal ? null : activeFieldId
    );
    setOverflowWarnings(warnings);
  }, [isSvgMode, fields, activeFieldId, isPeekingOriginal]);

  // Basic Template Mode: run local edge-sampled patching if Gemini inpainting was unavailable
  useEffect(() => {
    if (template.mode !== 'basic-template') return;
    if (template.cleanPlateDataUrl) {
      setResolvedCleanPlate(template.cleanPlateDataUrl);
      return;
    }

    let cancelled = false;
    setIsPatchingLocal(true);

    buildLocalEdgePatchedPlate(template.originalImageDataUrl, template.fields)
      .then((res) => {
        if (cancelled) return;
        setResolvedCleanPlate(res.patchedDataUrl);
        if (res.unsupportedFieldIds.length > 0) {
          const unsupportedSet = new Set(res.unsupportedFieldIds);
          setFields((prev) =>
            prev.map((f) =>
              unsupportedSet.has(f.id)
                ? {
                    ...f,
                    confidence: 'unsupported',
                    uncertainReason:
                      'Complex photographic or textured background — automatic clean text removal unavailable for this region.',
                  }
                : f
            )
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedCleanPlate(template.originalImageDataUrl);
        }
      })
      .finally(() => {
        if (!cancelled) setIsPatchingLocal(false);
      });

    return () => {
      cancelled = true;
    };
  }, [template]);

  // Measure overflow for Basic Template Mode fields
  useEffect(() => {
    if (template.mode !== 'basic-template') return;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const nextWarnings: Record<string, OverflowWarning> = {};
    const { width: w, height: h } = template.dimensions;

    for (const field of fields) {
      if (field.confidence === 'unsupported') continue;
      const [ymin, xmin, ymax, xmax] = field.bbox;
      const boxW = ((xmax - xmin) / 1000) * w;
      const boxH = ((ymax - ymin) / 1000) * h;
      if (boxW <= 0 || boxH <= 0) continue;

      const family =
        field.style.fontStyleHint === 'serif'
          ? 'Georgia, serif'
          : field.style.fontStyleHint === 'mono'
            ? '"JetBrains Mono", monospace'
            : '"Plus Jakarta Sans", sans-serif';
      const weight = field.style.fontWeight === 'bold' ? '700' : '500';
      const minFontSize = Math.max(10, Math.round(boxH * 0.72 * 0.68));
      ctx.font = `${weight} ${minFontSize}px ${family}`;
      const measured = ctx.measureText(field.currentValue).width;
      if (measured > boxW * 1.05) {
        const pctOver = Math.round(((measured - boxW) / boxW) * 100);
        nextWarnings[field.id] = {
          fieldId: field.id,
          ratio: measured / boxW,
          message: `Text extends ~${pctOver}% beyond its original box even when scaled down.`,
        };
      }
    }
    setOverflowWarnings(nextWarnings);
  }, [template.mode, template.dimensions, fields]);

  const hasModifications = useMemo(
    () => fields.some((f) => f.currentValue !== f.originalValue),
    [fields]
  );

  const safeSlug = useMemo(
    () =>
      template.templateName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'livingposter-design',
    [template.templateName]
  );

  const updateFieldValue = (fieldId: string, nextValue: string) => {
    setFields((prev) =>
      prev.map((f) => (f.id === fieldId ? { ...f, currentValue: nextValue } : f))
    );
  };

  const resetField = (fieldId: string) => {
    setFields((prev) =>
      prev.map((f) => (f.id === fieldId ? { ...f, currentValue: f.originalValue } : f))
    );
  };

  const resetAllFields = () => {
    setFields((prev) => prev.map((f) => ({ ...f, currentValue: f.originalValue })));
  };

  const rebindFieldNode = (fieldId: string, newNodeId: string) => {
    setFields((prev) =>
      prev.map((f) => (f.id === fieldId ? { ...f, nodeIds: [newNodeId] } : f))
    );
  };

  const handleExportPng = async () => {
    setExportError(null);
    setIsExportingPng(true);
    try {
      if (isSvgMode && svgElementRef.current) {
        await exportSvgAsPng(
          svgElementRef.current,
          template.dimensions.width,
          template.dimensions.height,
          safeSlug
        );
      } else if (resolvedCleanPlate) {
        await exportBasicTemplateAsPng(
          resolvedCleanPlate,
          fields,
          template.dimensions.width,
          template.dimensions.height,
          safeSlug
        );
      }
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'PNG export failed.');
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleExportSvg = () => {
    setExportError(null);
    if (!isSvgMode || !svgElementRef.current) return;
    exportCleanSvg(svgElementRef.current, safeSlug);
  };

  const modeLabel =
    template.mode === 'sample'
      ? 'Sample Template'
      : template.mode === 'native-svg'
        ? 'Native Layered SVG'
        : 'Basic Template Mode';

  const originLabel = template.source === 'sample' ? 'Demo Asset' : 'Uploaded Design';
  const activeField = fields.find((f) => f.id === activeFieldId) ?? null;

  return (
    <div className="min-h-[calc(100vh-4rem)] lg:h-[calc(100vh-4rem)] flex flex-col lg:flex-row overflow-hidden bg-[#F7F6F2]">
      {/* LEFT PANEL: Original Reference & Comparison Controls */}
      <aside className="w-full lg:w-[270px] xl:w-[290px] bg-white border-b lg:border-b-0 lg:border-r border-[#E5E3DD] flex flex-col shrink-0 lg:overflow-y-auto">
        <div className="p-5 border-b border-[#ECEAE3] space-y-3">
          <div className="flex items-center justify-between text-xs text-[#66645E]">
            <span
              className={`font-semibold ${
                template.mode === 'basic-template'
                  ? 'text-[#B45309]'
                  : template.mode === 'sample'
                    ? 'text-[#1D4ED8]'
                    : 'text-[#15803D]'
              }`}
            >
              {modeLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span>{originLabel}</span>
          </div>

          <div className="text-xs font-mono tabular-nums text-[#66645E]">
            {template.dimensions.width} × {template.dimensions.height} px ·{' '}
            {template.dimensions.aspectRatio}
          </div>
        </div>

        <div className="p-5 border-b border-[#ECEAE3] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#66645E]">
              Original Reference
            </h2>
            <button
              type="button"
              onMouseDown={() => setIsPeekingOriginal(true)}
              onMouseUp={() => setIsPeekingOriginal(false)}
              onMouseLeave={() => setIsPeekingOriginal(false)}
              onTouchStart={() => setIsPeekingOriginal(true)}
              onTouchEnd={() => setIsPeekingOriginal(false)}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') setIsPeekingOriginal(true);
              }}
              onKeyUp={() => setIsPeekingOriginal(false)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#141413] bg-[#F7F6F2] border border-[#D8D5CD] rounded-md hover:bg-[#ECEAE3] transition-colors cursor-pointer whitespace-nowrap select-none"
              title="Press and hold to compare with original artwork on the canvas"
            >
              <Eye className="w-3.5 h-3.5" />
              Hold to compare
            </button>
          </div>

          <div className="rounded-lg overflow-hidden border border-[#E5E3DD] bg-[#141518] p-2">
            <img
              src={template.originalImageDataUrl}
              alt="Original uploaded design"
              className="w-full max-h-[220px] object-contain mx-auto rounded-sm"
              referrerPolicy="no-referrer"
            />
          </div>

          {/* Comparison Layout Toggle */}
          <div className="space-y-1.5">
            <span className="text-xs text-[#66645E]">Stage Layout</span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F7F6F2] border border-[#E5E3DD] rounded-lg">
              <button
                type="button"
                onClick={() => setCompareMode('canvas')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  compareMode === 'canvas'
                    ? 'bg-white text-[#141413] shadow-xs'
                    : 'text-[#66645E] hover:text-[#141413]'
                }`}
              >
                Live Only
              </button>
              <button
                type="button"
                onClick={() => setCompareMode('side-by-side')}
                className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  compareMode === 'side-by-side'
                    ? 'bg-white text-[#141413] shadow-xs'
                    : 'text-[#66645E] hover:text-[#141413]'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                Split
              </button>
            </div>
          </div>
        </div>

        {/* Preserved Identity Elements */}
        <div className="p-5 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#66645E]">
            Preserved Identity
          </h2>
          {template.fixedIdentityElements.length > 0 ? (
            <ul className="space-y-2 text-xs text-[#4A4843] leading-relaxed">
              {template.fixedIdentityElements.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-[#9CA3AF] select-none">—</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[#66645E]">
              Visual style, palette, and artwork layers locked for consistency.
            </p>
          )}
        </div>
      </aside>

      {/* CENTER PANEL: Dark Poster Stage */}
      <section className="flex-1 checker-dark flex flex-col min-w-0 min-h-[480px]">
        {/* Stage Toolbar */}
        <div className="h-12 px-4 sm:px-6 border-b border-white/10 flex items-center justify-between gap-4 bg-[#141518]/90 shrink-0">
          <div className="flex items-center gap-3 min-w-0 text-xs text-[#A1A1AA]">
            <span className="text-white font-medium truncate">
              {isPeekingOriginal ? 'Previewing Original Design' : 'Live Personalized Poster'}
            </span>
            {activeField && !isPeekingOriginal && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate text-[#93C5FD]">
                  Editing: {activeField.label}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.15).toFixed(2)))}
              aria-label="Zoom out"
              className="p-1.5 text-[#D4D4D8] hover:text-white hover:bg-white/10 rounded transition-colors cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="w-12 text-center text-xs font-mono tabular-nums text-[#E4E4E7]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.0, +(z + 0.15).toFixed(2)))}
              aria-label="Zoom in"
              className="p-1.5 text-[#D4D4D8] hover:text-white hover:bg-white/10 rounded transition-colors cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#D4D4D8] hover:text-white hover:bg-white/10 rounded transition-colors cursor-pointer whitespace-nowrap"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Fit
            </button>
          </div>
        </div>

        {/* Scrollable Canvas Viewport */}
        <div className="flex-1 overflow-auto p-6 sm:p-10 flex items-center justify-center">
          <div
            className={`flex items-start justify-center gap-8 transition-transform duration-150 ${
              compareMode === 'side-by-side' ? 'flex-col md:flex-row' : ''
            }`}
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
          >
            {/* Optional Original Poster Column when Split mode is active */}
            {compareMode === 'side-by-side' && (
              <div className="space-y-2">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#9CA3AF]">
                  Original
                </div>
                <div className="w-[320px] sm:w-[380px] rounded-lg overflow-hidden shadow-2xl border border-white/15 bg-black">
                  <img
                    src={template.originalImageDataUrl}
                    alt="Original poster comparison"
                    className="w-full h-auto block"
                    referrerPolicy="no-referrer"
                  />
                </div>
              </div>
            )}

            {/* Main Interactive Poster Surface */}
            <div className="space-y-2">
              {compareMode === 'side-by-side' && (
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#93C5FD]">
                  Personalized Template
                </div>
              )}

              <div
                className={`relative rounded-lg overflow-hidden shadow-2xl border border-white/15 bg-[#1B1C20] ${
                  compareMode === 'side-by-side'
                    ? 'w-[320px] sm:w-[380px]'
                    : 'w-[340px] sm:w-[440px] lg:w-[480px]'
                }`}
              >
                {/* Peeking original overlay */}
                {isPeekingOriginal && (
                  <img
                    src={template.originalImageDataUrl}
                    alt="Original poster comparison peek"
                    className="w-full h-auto block"
                    referrerPolicy="no-referrer"
                  />
                )}

                {/* Native Layered SVG / Sample SVG DOM Host */}
                {isSvgMode && (
                  <div
                    ref={svgHostRef}
                    className={isPeekingOriginal ? 'hidden' : 'w-full h-auto block'}
                  />
                )}

                {/* Basic Template Mode Clean Plate + Live Positioned Overlays */}
                {!isSvgMode && !isPeekingOriginal && (
                  <div className="relative w-full">
                    {isPatchingLocal ? (
                      <div className="aspect-[3/4] flex items-center justify-center text-xs text-[#9CA3AF]">
                        Preparing clean background plate...
                      </div>
                    ) : (
                      <>
                        <img
                          src={resolvedCleanPlate || template.originalImageDataUrl}
                          alt="Clean background plate"
                          className="w-full h-auto block select-none"
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute inset-0 pointer-events-none">
                          {fields.map((field) => {
                            if (field.confidence === 'unsupported') return null;
                            const [ymin, xmin, ymax, xmax] = field.bbox;
                            if (ymax <= ymin || xmax <= xmin) return null;

                            const topPct = (ymin / 1000) * 100;
                            const leftPct = (xmin / 1000) * 100;
                            const widthPct = ((xmax - xmin) / 1000) * 100;
                            const heightPct = ((ymax - ymin) / 1000) * 100;
                            const isActive = activeFieldId === field.id;
                            const hasWarn = Boolean(overflowWarnings[field.id]);

                            // Estimate readable font size relative to container width (~460px)
                            const boxHeightPx = (heightPct / 100) * 600;
                            const ratio = overflowWarnings[field.id]?.ratio ?? 1;
                            const scaleDown = ratio > 1 ? Math.max(0.68, 1 / ratio) : 1;
                            const fontPx = Math.max(10, Math.round(boxHeightPx * 0.65 * scaleDown));

                            return (
                              <div
                                key={field.id}
                                style={{
                                  top: `${topPct}%`,
                                  left: `${leftPct}%`,
                                  width: `${widthPct}%`,
                                  height: `${heightPct}%`,
                                  color: field.style.color,
                                  fontWeight: field.style.fontWeight === 'bold' ? 700 : 500,
                                  textAlign: field.style.align,
                                  fontSize: `${fontPx}px`,
                                  fontFamily:
                                    field.style.fontStyleHint === 'serif'
                                      ? 'Georgia, serif'
                                      : field.style.fontStyleHint === 'mono'
                                        ? 'var(--font-mono)'
                                        : 'var(--font-display)',
                                }}
                                className={`absolute flex items-center leading-tight px-0.5 transition-shadow ${
                                  field.style.align === 'center'
                                    ? 'justify-center'
                                    : field.style.align === 'right'
                                      ? 'justify-end'
                                      : 'justify-start'
                                } ${
                                  isActive
                                    ? hasWarn
                                      ? 'ring-2 ring-[#F59E0B] bg-[#F59E0B]/10 rounded-sm'
                                      : 'ring-2 ring-[#3B82F6] bg-[#3B82F6]/10 rounded-sm'
                                    : ''
                                }`}
                              >
                                <span className="truncate w-full">{field.currentValue}</span>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* RIGHT PANEL: Semantic Field Inspector & Export */}
      <aside className="w-full lg:w-[370px] xl:w-[400px] bg-white border-t lg:border-t-0 lg:border-l border-[#E5E3DD] flex flex-col shrink-0">
        {/* Inspector Header */}
        <div className="p-5 border-b border-[#ECEAE3] flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-[#66645E]">
              Template Variables
            </p>
            <h1 className="text-lg font-bold text-[#141413] truncate" title={template.templateName}>
              {template.templateName}
            </h1>
          </div>
          {hasModifications && (
            <button
              type="button"
              onClick={resetAllFields}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#141413] bg-[#F7F6F2] border border-[#D8D5CD] rounded-md hover:bg-[#ECEAE3] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset all
            </button>
          )}
        </div>

        {/* Scrollable Fields List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Honest Mode / Extraction Warnings */}
          {(template.mode === 'basic-template' || template.warnings.length > 0) && (
            <div className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] space-y-2 text-xs text-[#92400E]">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  {template.mode === 'basic-template'
                    ? 'Basic Template Mode active'
                    : 'Extraction notes'}
                </span>
              </div>
              {template.warnings.map((w, idx) => (
                <p key={idx} className="leading-relaxed">
                  {w}
                </p>
              ))}
            </div>
          )}

          {fields.length === 0 ? (
            <div className="p-6 rounded-lg bg-[#F7F6F2] border border-[#E5E3DD] text-center space-y-2">
              <p className="text-sm font-semibold text-[#141413]">
                No editable text nodes detected
              </p>
              <p className="text-xs text-[#66645E]">
                Try uploading a poster with clearer typography or explore one of the sample templates.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {fields.map((field) => {
                const isModified = field.currentValue !== field.originalValue;
                const isActive = activeFieldId === field.id;
                const overflow = overflowWarnings[field.id];
                const isUnsupported = field.confidence === 'unsupported';
                const isMultiline =
                  field.originalValue.includes('\n') || field.originalValue.length > 52;

                return (
                  <div
                    key={field.id}
                    onMouseEnter={() => setActiveFieldId(field.id)}
                    className={`rounded-lg border p-3.5 space-y-2.5 transition-colors ${
                      isActive
                        ? 'border-[#1D4ED8] bg-[#F8FAFF]'
                        : 'border-[#E5E3DD] bg-white hover:border-[#C8C5BC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`field-${field.id}`}
                        className="text-xs font-semibold text-[#141413] flex items-center gap-2 min-w-0"
                      >
                        <span className="truncate">{field.label}</span>
                        {field.confidence === 'uncertain' && (
                          <span className="text-[11px] font-normal text-[#B45309] shrink-0">
                            · Verify match
                          </span>
                        )}
                        {isUnsupported && (
                          <span className="text-[11px] font-normal text-[#B91C1C] shrink-0">
                            · Unsupported region
                          </span>
                        )}
                      </label>

                      {isModified && !isUnsupported && (
                        <button
                          type="button"
                          onClick={() => resetField(field.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#66645E] hover:text-[#141413] cursor-pointer whitespace-nowrap shrink-0"
                          title="Reset to original text"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Reset
                        </button>
                      )}
                    </div>

                    {isMultiline ? (
                      <textarea
                        id={`field-${field.id}`}
                        rows={2}
                        disabled={isUnsupported}
                        value={field.currentValue}
                        onFocus={() => setActiveFieldId(field.id)}
                        onChange={(e) => updateFieldValue(field.id, e.target.value)}
                        className="w-full px-3 py-2 text-sm text-[#141413] bg-white border border-[#D8D5CD] rounded-md focus:outline-none focus:border-[#1D4ED8] disabled:bg-[#F7F6F2] disabled:text-[#66645E] resize-y"
                      />
                    ) : (
                      <input
                        id={`field-${field.id}`}
                        type="text"
                        disabled={isUnsupported}
                        value={field.currentValue}
                        onFocus={() => setActiveFieldId(field.id)}
                        onChange={(e) => updateFieldValue(field.id, e.target.value)}
                        className="w-full px-3 py-2 text-sm text-[#141413] bg-white border border-[#D8D5CD] rounded-md focus:outline-none focus:border-[#1D4ED8] disabled:bg-[#F7F6F2] disabled:text-[#66645E]"
                      />
                    )}

                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#66645E]">
                      <span className="truncate" title={field.originalValue}>
                        Original: {field.originalValue}
                      </span>
                      <span className="font-mono shrink-0">{field.nodeIds[0]}</span>
                    </div>

                    {/* Optional node re-binding if unmapped nodes or uncertain match exist */}
                    {isSvgMode &&
                      field.confidence === 'uncertain' &&
                      template.unmappedTextNodes.length > 0 && (
                        <div className="pt-1">
                          <label className="block text-[11px] text-[#66645E] mb-1">
                            Bound SVG Node
                          </label>
                          <select
                            value={field.nodeIds[0] || ''}
                            onChange={(e) => rebindFieldNode(field.id, e.target.value)}
                            className="w-full px-2 py-1 text-xs font-mono bg-[#F7F6F2] border border-[#D8D5CD] rounded"
                          >
                            {Array.from(
                              new Set([
                                ...fields.flatMap((f) => f.nodeIds),
                                ...template.unmappedTextNodes.map((n) => n.nodeId),
                              ])
                            ).map((nid) => (
                              <option key={nid} value={nid}>
                                {nid}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                    {field.uncertainReason && (
                      <p className="text-[11px] text-[#92400E] leading-snug">
                        {field.uncertainReason}
                      </p>
                    )}

                    {overflow && (
                      <div className="flex items-start gap-2 text-[11px] text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded p-2">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{overflow.message}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Export Footer */}
        <div className="p-5 border-t border-[#E5E3DD] bg-[#FAF9F6] space-y-3">
          {exportError && (
            <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded p-2.5">
              {exportError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleExportPng}
              disabled={isExportingPng || isPatchingLocal}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#141413] rounded-lg hover:bg-[#2B2B29] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ImageIcon className="w-4 h-4" />
              {isExportingPng ? 'Exporting...' : 'Export PNG'}
            </button>

            <button
              type="button"
              onClick={handleExportSvg}
              disabled={!isSvgMode}
              title={
                isSvgMode
                  ? 'Download editable layered SVG'
                  : 'SVG export is only available when native layered SVG reconstruction succeeds'
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#141413] bg-white border border-[#D8D5CD] rounded-lg hover:bg-[#F1EFEA] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileCode2 className="w-4 h-4" />
              Export SVG
            </button>
          </div>

          {!isSvgMode && (
            <p className="text-[11px] text-[#66645E] leading-snug">
              Editable SVG export is disabled in Basic Template Mode because native vector text
              layering was unavailable for this image.
            </p>
          )}

          <button
            type="button"
            onClick={onUploadAnother}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#4A4843] hover:text-[#141413] border border-transparent hover:border-[#D8D5CD] rounded-lg transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload another design
          </button>
        </div>
      </aside>
    </div>
  );
};
