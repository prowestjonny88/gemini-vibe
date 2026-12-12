import React, { useState } from 'react';
import { AlertCircle, ArrowRight, Loader2, Upload } from 'lucide-react';
import type { RealExampleManifestEntry } from '../types/template';
import { HeroTransformation } from './HeroTransformation';

interface UploadScreenProps {
  examples: RealExampleManifestEntry[];
  loadingExampleId: string | null;
  onFileSelected: (dataUrl: string, filename: string) => void;
  onSelectExample: (example: RealExampleManifestEntry) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}

const ACCEPTED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const UploadScreen: React.FC<UploadScreenProps> = ({
  examples,
  loadingExampleId,
  onFileSelected,
  onSelectExample,
  fileInputRef,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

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

  // Prefer the architectural exhibition poster for the hero transformation if present
  const heroExample =
    examples.find((ex) => ex.slug === 'architecture-exhibition') ?? examples[0] ?? null;

  const hasExamples = examples.length > 0;

  return (
    <main className="bg-[#F7F6F2] text-[#141413]">
      {/* Hidden global file input */}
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

      {/* 1. HERO SECTION */}
      <section className="max-w-[1320px] mx-auto px-6 lg:px-10 pt-14 pb-20 lg:pt-20 lg:pb-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
          {/* Editorial Copy & CTAs */}
          <div className="lg:col-span-5 space-y-8">
            <div className="space-y-5">
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#66645E]">
                Design-to-Template Compiler
              </p>
              <h1
                className="text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-[-0.03em] text-[#141413] leading-[1.06]"
                style={{ textWrap: 'balance' }}
              >
                Your design. Infinite variations.
              </h1>
              <p className="text-base sm:text-[17px] text-[#4A4843] leading-[1.65] max-w-lg">
                Turn finished PNG, JPG, or WebP posters into reusable, editable templates.
                LivingPoster preserves your existing artwork, typography, and layout so you can
                update prices, dates, and venues without redesigning from scratch.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-[#141413] rounded-lg hover:bg-[#2B2B29] transition-colors cursor-pointer whitespace-nowrap shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                <Upload className="w-4 h-4" />
                Upload a design
              </button>

              {hasExamples && (
                <a
                  href="#real-examples"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-[#141413] bg-white rounded-lg hover:bg-[#EFECE5] transition-colors whitespace-nowrap shadow-[0_1px_2px_rgba(20,20,19,0.06)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                >
                  View real examples
                  <ArrowRight className="w-4 h-4 text-[#66645E]" />
                </a>
              )}
            </div>

            <p className="text-xs text-[#66645E]">
              PNG, JPG, or WebP up to 10 MB · Multilingual text preserved · Instant browser export
            </p>

            {validationError && (
              <div
                role="alert"
                className="flex items-start gap-3 p-4 rounded-lg bg-[#FEF2F2] text-sm text-[#991B1B]"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}
          </div>

          {/* Before -> After Hero Visual */}
          <div className="lg:col-span-7">
            <HeroTransformation
              heroExample={heroExample}
              onOpenExample={onSelectExample}
            />
          </div>
        </div>
      </section>

      {/* 2. THREE-STEP "HOW IT WORKS" */}
      <section
        id="how-it-works"
        className="border-t border-[#E5E3DD] bg-white/70"
      >
        <div className="max-w-[1320px] mx-auto px-6 lg:px-10 py-20 lg:py-28 space-y-14">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#66645E]">
              How it works
            </p>
            <h2
              className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[#141413] leading-[1.15]"
              style={{ textWrap: 'balance' }}
            >
              From flattened graphic to structured template in one pass.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 lg:gap-14">
            <div className="space-y-3.5 pt-6 border-t border-[#DEDBD3]">
              <span className="text-xs font-mono tabular-nums text-[#66645E]">01</span>
              <h3 className="text-lg font-bold text-[#141413]">Upload any finished poster</h3>
              <p className="text-sm text-[#57554F] leading-[1.65]">
                Drop in an existing promotional poster, cafe menu, or event flyer. No original
                design files or layer exports required.
              </p>
            </div>

            <div className="space-y-3.5 pt-6 border-t border-[#DEDBD3]">
              <span className="text-xs font-mono tabular-nums text-[#66645E]">02</span>
              <h3 className="text-lg font-bold text-[#141413]">Compile layers &amp; variables</h3>
              <p className="text-sm text-[#57554F] leading-[1.65]">
                LivingPoster extracts exact text roles—prices, titles, dates, venues—and
                reconstructs the artwork into a clean, layered SVG template.
              </p>
            </div>

            <div className="space-y-3.5 pt-6 border-t border-[#DEDBD3]">
              <span className="text-xs font-mono tabular-nums text-[#66645E]">03</span>
              <h3 className="text-lg font-bold text-[#141413]">Personalize &amp; export instantly</h3>
              <p className="text-sm text-[#57554F] leading-[1.65]">
                Edit fields deterministically in your browser with zero repeat AI calls, automatic
                text-fitting, and full-resolution PNG or SVG export.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. REAL EXAMPLES (Rendered only when genuine compiled examples exist) */}
      {hasExamples && (
        <section
          id="real-examples"
          className="border-t border-[#E5E3DD]"
        >
          <div className="max-w-[1320px] mx-auto px-6 lg:px-10 py-20 lg:py-28 space-y-14">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-3">
                <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#66645E]">
                  Real Reconstructed Examples
                </p>
                <h2
                  className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[#141413] leading-[1.15]"
                  style={{ textWrap: 'balance' }}
                >
                  Inspect compiled templates in the studio.
                </h2>
              </div>
              <p className="text-sm text-[#57554F] max-w-md leading-relaxed">
                Each poster below was compiled through the live reconstruction pipeline. Open any
                example to test live editing and export.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10">
              {examples.map((example) => {
                const isOpening = loadingExampleId === example.id;
                const modeDisplay =
                  example.mode === 'native-svg' ? 'Native SVG' : 'Basic Template';
                const fieldPreview = example.fields.map((f) => f.label).join(' · ');

                return (
                  <article
                    key={example.id}
                    className="group bg-white rounded-2xl p-6 sm:p-7 shadow-[0_12px_36px_-18px_rgba(20,20,19,0.12)] hover:shadow-[0_20px_44px_-18px_rgba(20,20,19,0.18)] transition-shadow grid grid-cols-1 sm:grid-cols-12 gap-6 sm:gap-7 items-center"
                  >
                    {/* Real poster thumbnail */}
                    <div className="sm:col-span-5 rounded-xl overflow-hidden bg-[#141518] p-2.5">
                      <img
                        src={example.originalImageUrl}
                        alt={example.templateName}
                        className="w-full aspect-[3/4] object-cover rounded-lg block"
                        referrerPolicy="no-referrer"
                      />
                    </div>

                    {/* Metadata & CTA */}
                    <div className="sm:col-span-7 flex flex-col justify-between h-full py-1 space-y-6">
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#66645E]">
                          <span
                            className={`font-semibold ${
                              example.mode === 'native-svg'
                                ? 'text-[#15803D]'
                                : 'text-[#B45309]'
                            }`}
                          >
                            {modeDisplay}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {example.fields.length} editable fields
                          </span>
                        </div>

                        <h3 className="text-xl font-bold tracking-tight text-[#141413] leading-snug">
                          {example.templateName}
                        </h3>

                        <div className="space-y-1.5">
                          <p className="text-[11px] font-medium uppercase tracking-wider text-[#8C8981]">
                            Extracted fields
                          </p>
                          <p className="text-sm text-[#57554F] leading-relaxed">
                            {fieldPreview}
                          </p>
                        </div>
                      </div>

                      <div className="pt-2">
                        <button
                          type="button"
                          disabled={Boolean(loadingExampleId)}
                          onClick={() => onSelectExample(example)}
                          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#141413] rounded-lg hover:bg-[#2B2B29] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                        >
                          {isOpening ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              Loading template...
                            </>
                          ) : (
                            <>
                              Open Template
                              <ArrowRight className="w-4 h-4" />
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 4. WHY IT'S DIFFERENT */}
      <section
        id="why-livingposter"
        className="border-t border-[#E5E3DD] bg-white"
      >
        <div className="max-w-[1320px] mx-auto px-6 lg:px-10 py-20 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#66645E]">
                Why LivingPoster
              </p>
              <h2
                className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[#141413] leading-[1.15]"
                style={{ textWrap: 'balance' }}
              >
                Built to keep your visual identity intact.
              </h2>
              <p className="text-base text-[#57554F] leading-[1.65]">
                Stock template libraries flatten brands into identical layouts, and prompt-based
                generators reinvent your poster every time a price changes. LivingPoster works
                from the design you already love.
              </p>
            </div>

            <div className="lg:col-span-7 divide-y divide-[#ECEAE3]">
              <div className="pb-7 space-y-2">
                <h3 className="text-base font-bold text-[#141413]">
                  Preserves original artwork and craft
                </h3>
                <p className="text-sm text-[#57554F] leading-[1.65]">
                  Your illustrations, photography, paper textures, and brand colors stay locked in
                  place while only the designated copy becomes editable.
                </p>
              </div>

              <div className="py-7 space-y-2">
                <h3 className="text-base font-bold text-[#141413]">
                  Personalize without redesigning from scratch
                </h3>
                <p className="text-sm text-[#57554F] leading-[1.65]">
                  Instead of rebuilding flyers in a drag-and-drop canvas for every new menu item
                  or event date, update structured semantic fields and export in seconds.
                </p>
              </div>

              <div className="pt-7 space-y-2">
                <h3 className="text-base font-bold text-[#141413]">
                  Deterministic edits, honest fallbacks
                </h3>
                <p className="text-sm text-[#57554F] leading-[1.65]">
                  Once compiled, every keystroke updates the poster locally with automatic
                  overflow checks—and if native SVG layering is unsupported on a complex graphic,
                  Basic Template Mode steps in transparently.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. FINAL CTA WITH DIRECT DROPZONE */}
      <section className="border-t border-[#E5E3DD]">
        <div className="max-w-[1320px] mx-auto px-6 lg:px-10 py-20 lg:py-24">
          <div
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
            className={`rounded-2xl p-10 sm:p-14 lg:p-16 text-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
              isDragging
                ? 'bg-[#EFF6FF] ring-2 ring-[#1D4ED8]'
                : 'bg-[#141518] text-white hover:bg-[#1A1C20]'
            }`}
          >
            <div className="max-w-xl mx-auto space-y-6">
              <h2
                className={`text-3xl sm:text-4xl font-bold tracking-[-0.025em] leading-[1.15] ${
                  isDragging ? 'text-[#141413]' : 'text-white'
                }`}
                style={{ textWrap: 'balance' }}
              >
                Ready to turn a finished poster into a reusable template?
              </h2>
              <p
                className={`text-sm sm:text-base leading-relaxed ${
                  isDragging ? 'text-[#4A4843]' : 'text-[#A1A1AA]'
                }`}
              >
                Drop a PNG, JPG, or WebP anywhere in this area, or choose a file from your
                computer.
              </p>
              <div className="pt-2">
                <span
                  className={`inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    isDragging
                      ? 'bg-[#1D4ED8] text-white'
                      : 'bg-white text-[#141413] hover:bg-[#EFECE5]'
                  }`}
                >
                  <Upload className="w-4 h-4" />
                  Upload a design
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* QUIET EDITORIAL FOOTER */}
      <footer className="border-t border-[#E5E3DD]">
        <div className="max-w-[1320px] mx-auto px-6 lg:px-10 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#66645E]">
          <span className="font-semibold text-[#141413]" style={{ fontFamily: 'var(--font-display)' }}>
            LivingPoster
          </span>
          <span>Your design. Infinite variations.</span>
        </div>
      </footer>
    </main>
  );
};
