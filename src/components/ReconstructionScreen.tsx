import React from 'react';
import { Check, Loader2, AlertTriangle, RotateCcw, X } from 'lucide-react';
import type { ReconstructionStage } from '../types/template';

interface ReconstructionScreenProps {
  previewDataUrl: string;
  filename: string;
  currentStage: ReconstructionStage;
  statusMessage: string;
  warningMessage: string | null;
  errorMessage: string | null;
  retryable: boolean;
  onCancel: () => void;
  onRetry: () => void;
  onBackToUpload: () => void;
}

const STAGES: Array<{ id: ReconstructionStage; title: string; detail: string }> = [
  {
    id: 'reading',
    title: 'Reading your design',
    detail: 'Validating file format, resolution, and aspect ratio.',
  },
  {
    id: 'extracting',
    title: 'Extracting editable content',
    detail: 'Transcribing text and classifying semantic variables with Gemini.',
  },
  {
    id: 'reconstructing',
    title: 'Reconstructing visual layers',
    detail: 'Generating inpainted background, foreground groups, and live SVG text.',
  },
  {
    id: 'preparing',
    title: 'Preparing your personalized template',
    detail: 'Sanitizing SVG markup and binding variables to editable nodes.',
  },
];

export const ReconstructionScreen: React.FC<ReconstructionScreenProps> = ({
  previewDataUrl,
  filename,
  currentStage,
  statusMessage,
  warningMessage,
  errorMessage,
  retryable,
  onCancel,
  onRetry,
  onBackToUpload,
}) => {
  const activeIdx = STAGES.findIndex((s) => s.id === currentStage);

  return (
    <main className="max-w-[1120px] mx-auto px-6 lg:px-8 py-12 lg:py-16">
      <div className="bg-white border border-[#E5E3DD] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Source Artwork Preview */}
        <div className="lg:col-span-5 bg-[#141518] p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
            <span className="truncate max-w-[220px]" title={filename}>
              {filename}
            </span>
            <span>Uploaded Design</span>
          </div>
          <div className="flex-1 flex items-center justify-center min-h-[300px]">
            <img
              src={previewDataUrl}
              alt="Uploaded poster being reconstructed"
              className="max-h-[420px] w-auto rounded border border-white/10 object-contain shadow-2xl"
              referrerPolicy="no-referrer"
            />
          </div>
          <p className="text-xs text-[#9CA3AF] leading-relaxed">
            Initial layered SVG reconstruction may take 1 to 3 minutes depending on artwork density.
          </p>
        </div>

        {/* Right: Honest Processing Stages */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between space-y-8">
          <div className="space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-medium tracking-widest uppercase text-[#66645E]">
                Design-to-Template Compilation
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141413]">
                {errorMessage ? 'Compilation interrupted' : 'Compiling your template'}
              </h1>
              <p className="text-sm text-[#66645E]">
                {errorMessage
                  ? 'The reconstruction request encountered an issue before completing.'
                  : statusMessage}
              </p>
            </div>

            {/* Stages List */}
            <ol className="divide-y divide-[#ECEAE3] border-t border-b border-[#ECEAE3]">
              {STAGES.map((stage, idx) => {
                const isDone = !errorMessage && idx < activeIdx;
                const isCurrent = !errorMessage && idx === activeIdx;
                const isFailedHere = Boolean(errorMessage) && idx === activeIdx;

                return (
                  <li key={stage.id} className="py-4 flex items-start gap-4">
                    <div className="mt-0.5 shrink-0">
                      {isDone ? (
                        <span className="w-6 h-6 rounded-full bg-[#141413] text-white flex items-center justify-center">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      ) : isCurrent ? (
                        <span className="w-6 h-6 rounded-full bg-[#EFF6FF] border border-[#3B82F6] text-[#1D4ED8] flex items-center justify-center">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        </span>
                      ) : isFailedHere ? (
                        <span className="w-6 h-6 rounded-full bg-[#FEF2F2] border border-[#EF4444] text-[#B91C1C] flex items-center justify-center">
                          <X className="w-3.5 h-3.5" />
                        </span>
                      ) : (
                        <span className="w-6 h-6 rounded-full bg-[#F7F6F2] border border-[#D8D5CD] text-[#66645E] flex items-center justify-center text-xs font-mono tabular-nums">
                          {idx + 1}
                        </span>
                      )}
                    </div>

                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-3">
                        <p
                          className={`text-sm font-semibold ${
                            isCurrent || isDone ? 'text-[#141413]' : 'text-[#66645E]'
                          }`}
                        >
                          {stage.title}
                        </p>
                        {isDone && (
                          <span className="text-xs text-[#15803D] font-medium">Completed</span>
                        )}
                        {isCurrent && (
                          <span className="text-xs text-[#1D4ED8] font-medium">In progress</span>
                        )}
                      </div>
                      <p className="text-xs text-[#66645E]">{stage.detail}</p>
                    </div>
                  </li>
                );
              })}
            </ol>

            {warningMessage && !errorMessage && (
              <div className="flex items-start gap-3 p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{warningMessage}</span>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-3 p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">Unable to complete reconstruction</p>
                  <p className="text-xs leading-relaxed">{errorMessage}</p>
                </div>
              </div>
            )}
          </div>

          {/* Action Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {!errorMessage ? (
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 text-xs font-semibold text-[#141413] bg-[#F7F6F2] border border-[#D8D5CD] rounded-lg hover:bg-[#ECEAE3] transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancel reconstruction
              </button>
            ) : (
              <div className="flex items-center gap-3">
                {retryable && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#141413] rounded-lg hover:bg-[#2B2B29] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Retry compilation
                  </button>
                )}
                <button
                  type="button"
                  onClick={onBackToUpload}
                  className="px-4 py-2 text-xs font-semibold text-[#141413] bg-[#F7F6F2] border border-[#D8D5CD] rounded-lg hover:bg-[#ECEAE3] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Choose another poster
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
};
