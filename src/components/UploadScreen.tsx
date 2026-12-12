import React, { useRef, useState } from 'react';
import { ArrowRight, Layers, SlidersHorizontal, Upload, AlertCircle } from 'lucide-react';
import { SAMPLE_TEMPLATES } from '../data/samples';
import type { CompiledTemplate } from '../types/template';

interface UploadScreenProps {
  onFileSelected: (dataUrl: string, filename: string) => void;
  onSelectSample: (sample: CompiledTemplate) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}

const ACCEPTED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const UploadScreen: React.FC<UploadScreenProps> = ({
  onFileSelected,
  onSelectSample,
  fileInputRef,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const dropZoneRef = useRef<HTMLDivElement | null>(null);

  const handleFile = (file: File) => {
    setValidationError(null);
    if (!ACCEPTED_MIME_TYPES.has(file.type)) {
      setValidationError(
        `Unsupported format "${file.type || 'unknown'}". Please upload a PNG, JPG, or WebP poster.`
      );
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      const mb = (file.size / (1024 * 1024)).toFixed(1);
      setValidationError(`File size (${mb} MB) exceeds the 10 MB upload limit.`);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onFileSelected(reader.result, file.name);
      } else {
        setValidationError('Could not read the selected image file.');
      }
    };
    reader.onerror = () => {
      setValidationError('Failed to read the selected file.');
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  return (
    <main className="max-w-[1440px] mx-auto px-6 lg:px-8 py-12 lg:py-16 space-y-20">
      {/* Hidden input wired for both Header CTA and Dropzone */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        aria-label="Upload poster image"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            handleFile(file);
            e.target.value = '';
          }
        }}
      />

      {/* Hero Split: Editorial Copy + Drag-and-Drop Compiler Entry */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
          <div className="space-y-6">
            <p className="text-xs font-medium tracking-widest uppercase text-[#66645E]">
              LivingPoster · Design-to-Template Compiler
            </p>
            <h1
              className="text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-[#141413] leading-[1.06]"
              style={{ textWrap: 'balance' }}
            >
              Your design. Infinite variations.
            </h1>
            <p className="text-base sm:text-lg text-[#4A4843] leading-relaxed max-w-xl">
              Turn any flattened PNG, JPG, or WebP poster into a live, reusable visual template.
              LivingPoster preserves your exact layout, illustration, and typography while
              exposing prices, dates, headlines, and venues as instant editable fields.
            </p>
          </div>

          {/* Drag-and-drop uploader */}
          <div
            ref={dropZoneRef}
            role="button"
            tabIndex={0}
            aria-label="Upload a poster image by clicking or dragging a file here"
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`group rounded-xl border-2 border-dashed p-7 sm:p-8 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
              isDragging
                ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                : 'border-[#CBC8BF] bg-white hover:border-[#141413]'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-lg bg-[#F7F6F2] border border-[#E5E3DD] flex items-center justify-center shrink-0 text-[#141413]">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-base font-semibold text-[#141413]">
                    Drop your poster, menu, or event flyer here
                  </p>
                  <p className="text-xs text-[#66645E]">
                    Supports PNG, JPG, WebP up to 10 MB · Multilingual text preserved
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#141413] rounded-lg group-hover:bg-[#2B2B29] transition-colors whitespace-nowrap shrink-0">
                Bring your design to life
                <ArrowRight className="w-4 h-4" />
              </span>
            </div>
          </div>

          {validationError && (
            <div
              role="alert"
              className="flex items-start gap-3 p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}
        </div>

        {/* Transformation Visual Illustration (Static Raster -> Layered SVG + Semantic Variables) */}
        <div
          id="compiler-workflow"
          className="lg:col-span-6 rounded-xl bg-[#141518] border border-[#26272B] p-6 sm:p-8 text-white flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-xs text-[#9CA3AF] border-b border-white/10 pb-4">
            <span className="font-medium text-white">Compilation Architecture</span>
            <span className="font-mono tabular-nums">PNG / JPG → SVG + JSON</span>
          </div>

          <div className="my-8 grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
            {/* Stage 1: Flattened Graphic */}
            <div className="rounded-lg bg-[#1D1F24] border border-white/10 p-4 space-y-3">
              <div className="text-[11px] font-mono text-[#9CA3AF]">01 · Input Asset</div>
              <div className="aspect-[3/4] rounded bg-[#F6EFE6] p-3 flex flex-col justify-between text-[#231712] select-none">
                <div className="text-[9px] font-bold tracking-wider uppercase text-center bg-[#2D1E17] text-[#F6EFE6] py-0.5 rounded-sm">
                  Weekend Special
                </div>
                <div className="text-center space-y-1">
                  <div className="text-xs font-extrabold leading-tight">Iced Latte</div>
                  <div className="w-10 h-12 mx-auto rounded-b-md bg-[#8C5332]/80 border border-[#2D1E17]/40" />
                </div>
                <div className="text-[11px] font-extrabold text-center bg-[#B45309] text-white py-1 rounded-sm">
                  RM 9.90
                </div>
              </div>
              <p className="text-xs text-[#A1A1AA] leading-snug">
                Flattened pixels with locked copy and baked typography.
              </p>
            </div>

            {/* Stage 2: Native Layered SVG + Semantic Extraction */}
            <div className="rounded-lg bg-[#1D1F24] border border-[#3B82F6]/40 p-4 space-y-3">
              <div className="text-[11px] font-mono text-[#93C5FD] flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                02 · Compiled Layers
              </div>
              <div className="space-y-2 font-mono text-[11px]">
                <div className="p-2 rounded bg-black/40 border border-white/10 flex justify-between">
                  <span className="text-[#9CA3AF]">&lt;g&gt; backdrop</span>
                  <span className="text-[#6EE7B7]">inpainted</span>
                </div>
                <div className="p-2 rounded bg-black/40 border border-white/10 flex justify-between">
                  <span className="text-[#9CA3AF]">&lt;g&gt; artwork</span>
                  <span className="text-[#93C5FD]">isolated</span>
                </div>
                <div className="p-2 rounded bg-[#1D4ED8]/20 border border-[#3B82F6]/50 space-y-1">
                  <div className="text-white font-semibold">product_name</div>
                  <div className="text-[#93C5FD] truncate">&lt;text id="lp-text-02"&gt;</div>
                </div>
                <div className="p-2 rounded bg-[#1D4ED8]/20 border border-[#3B82F6]/50 space-y-1">
                  <div className="text-white font-semibold">price</div>
                  <div className="text-[#93C5FD] truncate">&lt;text id="lp-text-04"&gt;</div>
                </div>
              </div>
              <p className="text-xs text-[#A1A1AA] leading-snug">
                Gemini semantic schema bound directly to live SVG text nodes.
              </p>
            </div>

            {/* Stage 3: Instant Variation */}
            <div className="rounded-lg bg-[#1D1F24] border border-white/10 p-4 space-y-3">
              <div className="text-[11px] font-mono text-[#9CA3AF] flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                03 · Live Variation
              </div>
              <div className="aspect-[3/4] rounded bg-[#F6EFE6] p-3 flex flex-col justify-between text-[#231712] select-none">
                <div className="text-[9px] font-bold tracking-wider uppercase text-center bg-[#2D1E17] text-[#F6EFE6] py-0.5 rounded-sm">
                  Member Tuesday
                </div>
                <div className="text-center space-y-1">
                  <div className="text-xs font-extrabold leading-tight">Matcha Tonic</div>
                  <div className="w-10 h-12 mx-auto rounded-b-md bg-[#8C5332]/80 border border-[#2D1E17]/40" />
                </div>
                <div className="text-[11px] font-extrabold text-center bg-[#B45309] text-white py-1 rounded-sm">
                  RM 12.50
                </div>
              </div>
              <p className="text-xs text-[#A1A1AA] leading-snug">
                Deterministic browser edits with instant PNG and SVG export.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/10 text-xs text-[#A1A1AA]">
            <span>Zero AI calls while editing text fields</span>
            <span>Original artwork &amp; brand identity preserved</span>
          </div>
        </div>
      </section>

      {/* Capabilities Strip */}
      <section
        id="capabilities"
        className="border-t border-b border-[#E5E3DD] py-8 grid grid-cols-1 md:grid-cols-3 gap-8"
      >
        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold text-[#141413]">01. Identity Preservation</h2>
          <p className="text-sm text-[#66645E] leading-relaxed">
            Reconstructs your existing design rather than generating generic templates, keeping
            custom artwork, colors, and layout hierarchy intact.
          </p>
        </div>
        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold text-[#141413]">02. Native Layered SVG</h2>
          <p className="text-sm text-[#66645E] leading-relaxed">
            Uses Nano Banana 3 layered SVG synthesis with automatic Basic Template Mode fallback
            when a source design cannot be cleanly vectorized.
          </p>
        </div>
        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold text-[#141413]">03. Deterministic Personalization</h2>
          <p className="text-sm text-[#66645E] leading-relaxed">
            Edit prices, dates, venues, and multilingual copy instantaneously in your browser with
            smart text-fitting, overflow warnings, and PNG/SVG export.
          </p>
        </div>
      </section>

      {/* Clearly Labelled Sample Templates */}
      <section id="sample-templates" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium tracking-widest uppercase text-[#66645E]">
              Instant Exploration · Pre-Compiled Samples
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-[#141413]">
              Try a sample template in the studio
            </h2>
          </div>
          <p className="text-xs text-[#66645E]">
            Clearly labelled demo templates — upload your own image above to invoke the live AI pipeline.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {SAMPLE_TEMPLATES.map((sample) => (
            <div
              key={sample.id}
              className="bg-white border border-[#E5E3DD] rounded-xl p-5 flex flex-col sm:flex-row gap-5 items-start sm:items-center justify-between"
            >
              <div className="flex items-center gap-5 min-w-0">
                <div className="w-24 aspect-[3/4] rounded-lg overflow-hidden border border-[#E5E3DD] bg-[#141518] shrink-0">
                  <img
                    src={sample.originalImageDataUrl}
                    alt={`${sample.templateName} preview`}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="space-y-2 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-[#66645E]">
                    <span className="font-medium text-[#1D4ED8]">Sample Template</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{sample.fields.length} editable fields</span>
                  </div>
                  <h3 className="text-base font-bold text-[#141413] truncate">
                    {sample.templateName}
                  </h3>
                  <p className="text-xs text-[#66645E] line-clamp-2">
                    {sample.fields.map((f) => f.label).join(' · ')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectSample(sample)}
                className="px-4 py-2 text-xs font-semibold text-[#141413] bg-[#F7F6F2] border border-[#D8D5CD] rounded-lg hover:bg-[#ECEAE3] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                Open Sample
              </button>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
};
