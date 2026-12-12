import { ImageTask, ThinkingLevel, Type } from '@google/genai';
import crypto from 'crypto';
import type {
  CompiledTemplate,
  ReconstructionProgressEvent,
  TemplateField,
} from '../src/types/template.ts';
import { getGeminiClient, getNanoBananaBetaClient } from './gemini.ts';
import {
  matchSemanticFieldsToSvgNodes,
  sanitizeAndInspectSvg,
  type SemanticFieldDraft,
} from './svgEngine.ts';

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_DIMENSION_PX = 8192;

const SUPPORTED_ASPECT_RATIOS: Array<{ label: string; value: number }> = [
  { label: '1:1', value: 1 },
  { label: '4:5', value: 4 / 5 },
  { label: '5:4', value: 5 / 4 },
  { label: '3:4', value: 3 / 4 },
  { label: '4:3', value: 4 / 3 },
  { label: '2:3', value: 2 / 3 },
  { label: '3:2', value: 3 / 2 },
  { label: '9:16', value: 9 / 16 },
  { label: '16:9', value: 16 / 9 },
  { label: '21:9', value: 21 / 9 },
];

export function pickClosestAspectRatio(width: number, height: number): string {
  if (!width || !height) return '3:4';
  const target = width / height;
  let best = SUPPORTED_ASPECT_RATIOS[0];
  let bestDiff = Math.abs(target - best.value);
  for (const ar of SUPPORTED_ASPECT_RATIOS) {
    const diff = Math.abs(target - ar.value);
    if (diff < bestDiff) {
      best = ar;
      bestDiff = diff;
    }
  }
  return best.label;
}

export function readImageDimensions(
  buffer: Buffer,
  mimeType: string
): { width: number; height: number } {
  if (mimeType === 'image/png') {
    if (buffer.length < 24 || buffer.toString('ascii', 1, 4) !== 'PNG') {
      throw new Error('Corrupted or invalid PNG file.');
    }
    return {
      width: buffer.readUInt32BE(16),
      height: buffer.readUInt32BE(20),
    };
  }

  if (mimeType === 'image/jpeg') {
    if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
      throw new Error('Corrupted or invalid JPEG file.');
    }
    let offset = 2;
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = buffer[offset + 1];
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2;
        continue;
      }
      const segLen = buffer.readUInt16BE(offset + 2);
      // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
      if (
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      ) {
        if (offset + 8 >= buffer.length) break;
        return {
          height: buffer.readUInt16BE(offset + 5),
          width: buffer.readUInt16BE(offset + 7),
        };
      }
      if (segLen < 2) break;
      offset += 2 + segLen;
    }
    throw new Error('Unable to read JPEG dimensions.');
  }

  if (mimeType === 'image/webp') {
    if (
      buffer.length < 30 ||
      buffer.toString('ascii', 0, 4) !== 'RIFF' ||
      buffer.toString('ascii', 8, 12) !== 'WEBP'
    ) {
      throw new Error('Corrupted or invalid WebP file.');
    }
    const chunkType = buffer.toString('ascii', 12, 16);
    if (chunkType === 'VP8X') {
      const wMinus1 = buffer.readUIntLE(24, 3);
      const hMinus1 = buffer.readUIntLE(27, 3);
      return { width: wMinus1 + 1, height: hMinus1 + 1 };
    }
    if (chunkType === 'VP8 ') {
      return {
        width: buffer.readUInt16LE(26) & 0x3fff,
        height: buffer.readUInt16LE(28) & 0x3fff,
      };
    }
    if (chunkType === 'VP8L') {
      const bits = buffer.readUInt32LE(21);
      return {
        width: (bits & 0x3fff) + 1,
        height: ((bits >> 14) & 0x3fff) + 1,
      };
    }
    throw new Error('Unsupported WebP variant.');
  }

  throw new Error('Unsupported image MIME type.');
}

interface GeminiAnalysisPayload {
  templateName: string;
  fixedIdentityElements: string[];
  fields: Array<{
    id: string;
    label: string;
    semanticRole: string;
    originalValue: string;
    uncertain: boolean;
    uncertainReason?: string;
    ymin: number;
    xmin: number;
    ymax: number;
    xmax: number;
    textColorHex: string;
    bgColorHex: string;
    align: 'left' | 'center' | 'right';
    fontWeight: 'normal' | 'bold';
    fontStyleHint: 'sans' | 'serif' | 'display' | 'mono';
  }>;
}

async function analyzePosterSemantics(
  base64Data: string,
  mimeType: string
): Promise<GeminiAnalysisPayload> {
  const ai = getGeminiClient();

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        { inlineData: { data: base64Data, mimeType } },
        {
          text: `Analyze this poster, banner, or promotional graphic carefully for template compilation.
1. Give it a concise templateName (3-6 words describing the poster's purpose).
2. Identify fixedIdentityElements: visual identity elements, logos, illustrations, motifs, and color palette traits that should remain unchanged.
3. Extract EVERY visible text element that could be customized in future variations (headlines, product names, prices, dates, times, venues, promotions, subtitles, contact details, CTAs, taglines).
   - Transcribe the EXACT original visible text, preserving original capitalization, punctuation, symbols, and multilingual characters (Malay, Chinese, Tamil, English, etc.).
   - If any text is blurry, stylized beyond certainty, or partially occluded, set uncertain=true and explain why in uncertainReason rather than guessing or inventing words.
   - Provide normalized bounding coordinates (0 to 1000 scale: ymin, xmin, ymax, xmax) accurately framing each text element.
   - Provide the text color hex (textColorHex), approximate local background color hex behind that text (bgColorHex), alignment, fontWeight, and fontStyleHint.`,
        },
      ],
    },
    config: {
      systemInstruction:
        'You are a precision graphic design analyzer. Never hallucinate text that is not visibly present in the image. Always preserve exact original text and flag uncertain regions.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          templateName: { type: Type.STRING },
          fixedIdentityElements: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          fields: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                label: { type: Type.STRING },
                semanticRole: { type: Type.STRING },
                originalValue: { type: Type.STRING },
                uncertain: { type: Type.BOOLEAN },
                uncertainReason: { type: Type.STRING },
                ymin: { type: Type.NUMBER },
                xmin: { type: Type.NUMBER },
                ymax: { type: Type.NUMBER },
                xmax: { type: Type.NUMBER },
                textColorHex: { type: Type.STRING },
                bgColorHex: { type: Type.STRING },
                align: { type: Type.STRING },
                fontWeight: { type: Type.STRING },
                fontStyleHint: { type: Type.STRING },
              },
              required: [
                'id',
                'label',
                'semanticRole',
                'originalValue',
                'uncertain',
                'ymin',
                'xmin',
                'ymax',
                'xmax',
                'textColorHex',
                'bgColorHex',
                'align',
                'fontWeight',
                'fontStyleHint',
              ],
            },
          },
        },
        required: ['templateName', 'fixedIdentityElements', 'fields'],
      },
    },
  });

  const text = (response.text ?? '{}').trim();
  const parsed = JSON.parse(text) as GeminiAnalysisPayload;
  return {
    templateName: parsed.templateName || 'Untitled Design Template',
    fixedIdentityElements: Array.isArray(parsed.fixedIdentityElements)
      ? parsed.fixedIdentityElements
      : [],
    fields: Array.isArray(parsed.fields) ? parsed.fields : [],
  };
}

async function attemptNanoBananaSvgLayering(
  base64Data: string,
  mimeType: string,
  aspectRatio: string,
  extractedFields: SemanticFieldDraft[]
): Promise<{ rawSvg: string | null; reason?: string }> {
  const betaAi = getNanoBananaBetaClient();

  const textRoster = extractedFields
    .map((f, i) => `${i + 1}. "${f.originalValue}" (${f.label})`)
    .join('\n');

  const prompt = `Reconstruct this exact uploaded design as a layered, live-editable SVG while faithfully preserving the original layout, colors, typography, branding, and artistic style.

Requirements:
- Inpaint the background cleanly behind all text and foreground objects.
- Keep foreground illustrations, logos, and graphic subjects as independently grouped layers.
- Render all text as live editable SVG <text> and <tspan> elements (do NOT convert text into <path> outlines).
- Transcribe the exact original text accurately, including any multilingual content:
${textRoster || '(Preserve all visible text verbatim)'}
- Do NOT redesign, rebrand, or add decorative elements that were not in the original image.`;

  const response = await betaAi.models.generateContent({
    model: 'gemini-nano-banana-3',
    contents: {
      parts: [
        { inlineData: { data: base64Data, mimeType } },
        { text: prompt },
      ],
    },
    config: {
      imageConfig: {
        task: ImageTask.SVG_LAYERING,
        aspectRatio,
        imageSize: '1K',
      },
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.MEDIUM,
      },
    },
  });

  const parts = response.candidates?.[0]?.content?.parts ?? [];
  for (const part of parts) {
    if (part.thought) continue;
    if (
      part.inlineData?.data &&
      part.inlineData.mimeType?.toLowerCase() === 'image/svg+xml'
    ) {
      const decoded = Buffer.from(part.inlineData.data, 'base64').toString('utf-8');
      return { rawSvg: decoded };
    }
  }

  return {
    rawSvg: null,
    reason: 'Nano Banana 3 did not return an image/svg+xml payload.',
  };
}

async function attemptGeminiTextRemovalCleanPlate(
  base64Data: string,
  mimeType: string,
  aspectRatio: string,
  extractedFields: SemanticFieldDraft[]
): Promise<{ cleanPlateDataUrl: string | null; errorReason?: string }> {
  const textList = extractedFields
    .map((f) => `"${f.originalValue}"`)
    .filter(Boolean)
    .join(', ');

  const instruction = textList
    ? `Remove ONLY the following text elements from this poster and cleanly inpaint the background behind them so no letters or shadows remain: ${textList}. Preserve all illustrations, photography, logos, decorative shapes, and exact colors without adding new objects or text.`
    : `Remove all editable text headlines, prices, dates, and labels from this poster and cleanly inpaint the background behind them. Preserve all illustrations, photography, logos, and colors.`;

  // Try Nano Banana 3 edit first, then flash-lite-image if NB3 fails
  const modelsToTry: Array<{ model: string; useBeta: boolean }> = [
    { model: 'gemini-nano-banana-3', useBeta: false },
    { model: 'gemini-3.1-flash-lite-image', useBeta: false },
  ];

  let lastError = 'Image editing inpainting unavailable.';

  for (const entry of modelsToTry) {
    try {
      const client = entry.useBeta ? getNanoBananaBetaClient() : getGeminiClient();
      const res = await client.models.generateContent({
        model: entry.model,
        contents: {
          parts: [
            { inlineData: { data: base64Data, mimeType } },
            { text: instruction },
          ],
        },
        config: {
          imageConfig: {
            aspectRatio,
          },
        },
      });
      const parts = res.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        if (part.thought) continue;
        if (part.inlineData?.data) {
          const outMime = part.inlineData.mimeType || 'image/png';
          return {
            cleanPlateDataUrl: `data:${outMime};base64,${part.inlineData.data}`,
          };
        }
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  return { cleanPlateDataUrl: null, errorReason: lastError };
}

function normalizeDrafts(analysis: GeminiAnalysisPayload): SemanticFieldDraft[] {
  const seenIds = new Set<string>();
  return analysis.fields.map((f, index) => {
    let cleanId = (f.id || `field_${index + 1}`)
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '');
    if (!cleanId) cleanId = `field_${index + 1}`;
    while (seenIds.has(cleanId)) {
      cleanId = `${cleanId}_${index + 1}`;
    }
    seenIds.add(cleanId);

    const align =
      f.align === 'left' || f.align === 'right' || f.align === 'center'
        ? f.align
        : 'center';
    const fontWeight = f.fontWeight === 'bold' ? 'bold' : 'normal';
    const fontStyleHint =
      f.fontStyleHint === 'serif' ||
      f.fontStyleHint === 'display' ||
      f.fontStyleHint === 'mono'
        ? f.fontStyleHint
        : 'sans';

    return {
      id: cleanId,
      label: f.label || `Field ${index + 1}`,
      semanticRole: f.semanticRole || 'text',
      originalValue: f.originalValue ?? '',
      uncertain: Boolean(f.uncertain),
      uncertainReason: f.uncertainReason,
      bbox: [
        Math.max(0, Math.min(1000, Number(f.ymin) || 0)),
        Math.max(0, Math.min(1000, Number(f.xmin) || 0)),
        Math.max(0, Math.min(1000, Number(f.ymax) || 100)),
        Math.max(0, Math.min(1000, Number(f.xmax) || 200)),
      ],
      style: {
        color: /^#[0-9a-f]{3,8}$/i.test(f.textColorHex || '')
          ? f.textColorHex
          : '#141413',
        bgColor: /^#[0-9a-f]{3,8}$/i.test(f.bgColorHex || '')
          ? f.bgColorHex
          : '#FFFFFF',
        align,
        fontWeight,
        fontStyleHint,
      },
    };
  });
}

export interface ReconstructInput {
  dataUrl: string;
  signal: AbortSignal;
  onEvent: (event: ReconstructionProgressEvent) => void;
}

export async function runReconstructionPipeline({
  dataUrl,
  signal,
  onEvent,
}: ReconstructInput): Promise<void> {
  const throwIfAborted = () => {
    if (signal.aborted) {
      throw new Error('CANCELLED');
    }
  };

  // Stage 1: Reading & Validating
  onEvent({
    type: 'stage',
    stage: 'reading',
    message: 'Validating file format, size, and image dimensions...',
  });

  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) {
    throw new Error('Please upload a valid PNG, JPG, or WebP image file.');
  }

  const mimeType = match[1];
  const base64Data = match[2].replace(/\s+/g, '');
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new Error('Unsupported image format. Only PNG, JPG, and WebP are accepted.');
  }

  const buffer = Buffer.from(base64Data, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('Image size must be between 1 byte and 10 MB.');
  }

  const { width, height } = readImageDimensions(buffer, mimeType);
  if (width < 64 || height < 64 || width > MAX_DIMENSION_PX || height > MAX_DIMENSION_PX) {
    throw new Error(
      `Image dimensions (${width}×${height}) must be between 64×64 and ${MAX_DIMENSION_PX}×${MAX_DIMENSION_PX}.`
    );
  }

  const aspectRatio = pickClosestAspectRatio(width, height);
  throwIfAborted();

  // Stage 2: Extracting Editable Content
  onEvent({
    type: 'stage',
    stage: 'extracting',
    message: 'Transcribing text and classifying semantic template variables...',
  });

  const analysis = await analyzePosterSemantics(base64Data, mimeType);
  const drafts = normalizeDrafts(analysis);
  throwIfAborted();

  // Stage 3: Reconstructing Visual Layers via Nano Banana 3 SVG_LAYERING
  onEvent({
    type: 'stage',
    stage: 'reconstructing',
    message:
      'Reconstructing layered SVG with Nano Banana 3 (this may take 1–3 minutes)...',
  });

  let rawSvg: string | null = null;
  let svgFailureReason = '';

  try {
    const nb3 = await attemptNanoBananaSvgLayering(
      base64Data,
      mimeType,
      aspectRatio,
      drafts
    );
    rawSvg = nb3.rawSvg;
    if (nb3.reason) svgFailureReason = nb3.reason;
  } catch (err) {
    svgFailureReason = err instanceof Error ? err.message : String(err);
  }

  throwIfAborted();

  // Stage 4: Preparing Personalized Template (sanitize + validate or fallback)
  onEvent({
    type: 'stage',
    stage: 'preparing',
    message: 'Validating SVG text nodes and compiling editable template...',
  });

  const warnings: string[] = [];

  if (rawSvg) {
    try {
      const inspected = sanitizeAndInspectSvg(rawSvg);

      if (inspected.textNodes.length > 0) {
        const matched = matchSemanticFieldsToSvgNodes(drafts, inspected.textNodes);
        warnings.push(...matched.warnings);

        const template: CompiledTemplate = {
          id: crypto.randomUUID(),
          mode: 'native-svg',
          source: 'upload',
          templateName: analysis.templateName,
          dimensions: { width, height, aspectRatio },
          originalImageDataUrl: dataUrl,
          sanitizedSvg: inspected.sanitizedSvg,
          cleanPlateDataUrl: null,
          fields: matched.fields,
          unmappedTextNodes: matched.unmappedTextNodes,
          fixedIdentityElements: analysis.fixedIdentityElements,
          warnings,
          reconstructedAt: new Date().toISOString(),
        };

        onEvent({ type: 'result', template });
        return;
      } else {
        svgFailureReason =
          'Reconstructed SVG converted text into non-editable vector paths (0 <text> nodes found).';
      }
    } catch (err) {
      svgFailureReason =
        err instanceof Error ? `Invalid SVG returned: ${err.message}` : 'Invalid SVG returned.';
    }
  }

  // Mandatory Fallback: Basic Template Mode
  warnings.push(
    `Native layered SVG reconstruction was unavailable (${svgFailureReason}). Switched to Basic Template Mode.`
  );
  onEvent({
    type: 'warning',
    message: 'Native SVG text layering unavailable — preparing Basic Template Mode...',
  });

  const inpaint = await attemptGeminiTextRemovalCleanPlate(
    base64Data,
    mimeType,
    aspectRatio,
    drafts
  );
  throwIfAborted();

  let fallbackStrategy: 'gemini-inpaint' | 'local-canvas-patch' = 'gemini-inpaint';
  if (!inpaint.cleanPlateDataUrl) {
    fallbackStrategy = 'local-canvas-patch';
    warnings.push(
      `AI text-removal inpainting unavailable (${inpaint.errorReason || 'quota/service error'}). Using local edge-sampled background patching; complex photographic text regions will be marked unsupported.`
    );
  }

  const basicFields: TemplateField[] = drafts.map((d) => ({
    id: d.id,
    label: d.label,
    semanticRole: d.semanticRole,
    originalValue: d.originalValue,
    currentValue: d.originalValue,
    nodeIds: [`overlay-${d.id}`],
    confidence: d.uncertain ? 'uncertain' : 'high',
    uncertainReason: d.uncertainReason,
    bbox: d.bbox,
    style: d.style,
  }));

  const fallbackTemplate: CompiledTemplate = {
    id: crypto.randomUUID(),
    mode: 'basic-template',
    source: 'upload',
    templateName: analysis.templateName,
    dimensions: { width, height, aspectRatio },
    originalImageDataUrl: dataUrl,
    sanitizedSvg: null,
    cleanPlateDataUrl: inpaint.cleanPlateDataUrl,
    fallbackStrategy,
    fields: basicFields,
    unmappedTextNodes: [],
    fixedIdentityElements: analysis.fixedIdentityElements,
    warnings,
    reconstructedAt: new Date().toISOString(),
  };

  onEvent({ type: 'result', template: fallbackTemplate });
}
