import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { RealExampleManifestEntry, TemplateField } from '../types/template';
import { applyFieldsAndMeasureSvg } from '../utils/svgDom';

interface HeroTransformationProps {
  heroExample: RealExampleManifestEntry | null;
  onOpenExample: (example: RealExampleManifestEntry) => void;
}

const HERO_VARIATIONS: Array<{
  label: string;
  values: Record<string, string>;
}> = [
  {
    label: 'Kuala Lumpur Edition',
    values: {
      eyebrow_subtitle: 'SPRING RETROSPECTIVE',
      main_headline: 'Concrete & Light',
      event_dates: '08 MAY – 14 JUN 2027',
      event_venue: 'ILHAM Gallery, Kuala Lumpur',
      admission_info: 'Tue – Sun · Free Entry',
    },
  },
  {
    label: 'Singapore Edition',
    values: {
      eyebrow_subtitle: 'SUMMER SHOWCASE',
      main_headline: 'Shadow & Stone',
      event_dates: '19 JUL – 30 AUG 2027',
      event_venue: 'National Design Centre, Singapore',
      admission_info: 'Open Daily · RSVP Online',
    },
  },
];

export const HeroTransformation: React.FC<HeroTransformationProps> = ({
  heroExample,
  onOpenExample,
}) => {
  const [variationIdx, setVariationIdx] = useState(0);
  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const svgHostRef = useRef<HTMLDivElement | null>(null);
  const svgElRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!heroExample?.svgUrl) return;
    let cancelled = false;
    fetch(heroExample.svgUrl)
      .then((res) => (res.ok ? res.text() : null))
      .then((text) => {
        if (!cancelled && text) setSvgMarkup(text);
      })
      .catch(() => {
        // Fallback to static image gracefully
      });
    return () => {
      cancelled = true;
    };
  }, [heroExample?.svgUrl]);

  useEffect(() => {
    if (!svgMarkup || !svgHostRef.current || !heroExample) return;
    const host = svgHostRef.current;
    host.innerHTML = '';
    svgElRef.current = null;

    const parser = new DOMParser();
    const doc = parser.parseFromString(svgMarkup, 'image/svg+xml');
    const root = doc.documentElement;
    if (!root || root.tagName.toLowerCase() !== 'svg') return;

    const imported = document.importNode(root, true) as unknown as SVGSVGElement;
    imported.style.width = '100%';
    imported.style.height = 'auto';
    imported.style.display = 'block';
    host.appendChild(imported);
    svgElRef.current = imported;
  }, [svgMarkup, heroExample]);

  useEffect(() => {
    if (!svgElRef.current || !heroExample) return;
    const preset = HERO_VARIATIONS[variationIdx];
    const mutatedFields: TemplateField[] = heroExample.fields.map((f) => ({
      ...f,
      currentValue: preset.values[f.id] ?? f.originalValue,
    }));
    applyFieldsAndMeasureSvg(svgElRef.current, mutatedFields, null);
  }, [variationIdx, svgMarkup, heroExample]);

  if (!heroExample) {
    return null;
  }

  const activePreset = HERO_VARIATIONS[variationIdx];

  return (
    <div className="rounded-2xl bg-[#141518] p-6 sm:p-8 lg:p-10 shadow-[0_24px_60px_-24px_rgba(20,20,19,0.35)]">
      {/* Subtle top editorial bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-6 border-b border-white/10">
        <div className="flex items-center gap-2.5 text-xs text-[#A1A1AA]">
          <span className="text-white font-medium">Real Reconstruction</span>
          <span aria-hidden="true">·</span>
          <span>Native SVG</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{heroExample.fields.length} live fields</span>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-white/[0.06]">
          {HERO_VARIATIONS.map((variant, idx) => (
            <button
              key={variant.label}
              type="button"
              onClick={() => setVariationIdx(idx)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                variationIdx === idx
                  ? 'bg-white text-[#141413]'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              {variant.label}
            </button>
          ))}
        </div>
      </div>

      {/* Left: Original Poster | Center Flow Arrow | Right: Personalized Template */}
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-6 lg:gap-8 items-center">
        {/* Original Poster */}
        <figure className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <figcaption className="font-medium text-[#D4D4D8]">Original poster</figcaption>
            <span className="font-mono text-[11px] text-[#71717A]">Static JPG</span>
          </div>
          <div className="rounded-lg overflow-hidden bg-[#1D1F24] shadow-xl ring-1 ring-white/10">
            <img
              src={heroExample.originalImageUrl}
              alt="Original architectural exhibition poster before compilation"
              className="w-full h-auto block"
              referrerPolicy="no-referrer"
            />
          </div>
        </figure>

        {/* Transformation connector */}
        <div
          className="hidden sm:flex flex-col items-center justify-center text-[#71717A]"
          aria-hidden="true"
        >
          <div className="w-9 h-9 rounded-full bg-white/[0.06] flex items-center justify-center text-white">
            <ArrowRight className="w-4 h-4" />
          </div>
        </div>

        {/* Personalized Editable Template */}
        <figure className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <figcaption className="font-medium text-white">
              Editable personalized template
            </figcaption>
            <span className="font-mono text-[11px] text-[#93C5FD]">Live SVG</span>
          </div>
          <div className="rounded-lg overflow-hidden bg-[#1D1F24] shadow-xl ring-1 ring-[#3B82F6]/45">
            {svgMarkup ? (
              <div ref={svgHostRef} className="w-full h-auto block" />
            ) : (
              <img
                src={heroExample.originalImageUrl}
                alt="Loading personalized SVG template preview"
                className="w-full h-auto block opacity-80"
                referrerPolicy="no-referrer"
              />
            )}
          </div>
        </figure>
      </div>

      {/* Quiet bottom summary showing what changed */}
      <div className="mt-6 pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-xs text-[#A1A1AA] leading-relaxed">
          Same archway photograph, palette, and proportions — updated live to{' '}
          <span className="text-white font-medium">{activePreset.values.main_headline}</span>{' '}
          at{' '}
          <span className="text-white font-medium">{activePreset.values.event_venue}</span>.
        </p>

        <button
          type="button"
          onClick={() => onOpenExample(heroExample)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:text-[#93C5FD] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Open in Studio
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
