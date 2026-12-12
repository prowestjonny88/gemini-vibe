import { GoogleGenAI, ImageReferenceType, ImageTask, ThinkingLevel } from '@google/genai';
import fs from 'fs';
import path from 'path';

const v1Ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const betaAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    apiVersion: 'v1beta',
    timeout: 300_000,
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const aspectMap = {
  '01_wikipedia25.png': { aspect: '4:5', mime: 'image/png' },
  '02_100_sunset.jpg': { aspect: '3:4', mime: 'image/jpeg' },
  '03_expo_milano.jpg': { aspect: '2:3', mime: 'image/jpeg' },
  '04_grolier_prints.jpg': { aspect: '3:4', mime: 'image/jpeg' },
};

async function runSvgLayering(filename, imageSize = '1K') {
  const { aspect, mime } = aspectMap[filename];
  const b64 = fs.readFileSync(path.join('.experiments/originals', filename)).toString('base64');
  const t0 = Date.now();
  const res = await betaAi.models.generateContent({
    model: 'gemini-nano-banana-3',
    contents: {
      parts: [
        { inlineData: { data: b64, mimeType: mime } },
        {
          text: `Reconstruct this exact poster as a layered, live-editable SVG while faithfully preserving the original layout, colors, typography, logos, textures, and artwork.
Requirements:
- Inpaint the background cleanly behind all text and foreground elements.
- Keep foreground illustrations, logos, QR codes, and decorative motifs as independently grouped layers.
- Render all text as live editable SVG <text> and <tspan> elements with exact original text transcription (do NOT convert text into <path> outlines).
- Do NOT redesign, simplify, or add decorative elements.`,
        },
      ],
    },
    config: {
      imageConfig: {
        task: ImageTask.SVG_LAYERING,
        aspectRatio: aspect,
        imageSize,
      },
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
    },
  });
  const ms = Date.now() - t0;
  const parts = res.candidates?.[0]?.content?.parts ?? [];
  const mimeTypes = [];
  let svgStr = null;
  let pngB64 = null;
  let modelText = '';

  for (const p of parts) {
    if (p.thought) continue;
    if (p.inlineData?.data) {
      mimeTypes.push(p.inlineData.mimeType);
      if (p.inlineData.mimeType === 'image/svg+xml') {
        svgStr = Buffer.from(p.inlineData.data, 'base64').toString('utf-8');
      } else if (p.inlineData.mimeType === 'image/png') {
        pngB64 = p.inlineData.data;
      }
    } else if (p.text) {
      modelText += p.text;
    }
  }

  const outBase = filename.replace(/\.[^.]+$/, '') + `_${imageSize}`;
  if (svgStr) fs.writeFileSync(`.experiments/svg_${imageSize.toLowerCase()}/${outBase}.svg`, svgStr);
  if (pngB64) fs.writeFileSync(`.experiments/svg_${imageSize.toLowerCase()}/${outBase}_preview.png`, Buffer.from(pngB64, 'base64'));

  const textMatches = svgStr ? [...svgStr.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/gi)] : [];
  const imgTags = svgStr ? (svgStr.match(/<image[\s>]/gi) || []).length : 0;
  const groupTags = svgStr ? (svgStr.match(/<g[\s>]/gi) || []).length : 0;

  return {
    filename,
    imageSize,
    ms,
    mimeTypes,
    hasSvg: Boolean(svgStr),
    svgBytes: svgStr?.length ?? 0,
    textNodeCount: textMatches.length,
    extractedTexts: textMatches.map((m) => m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()),
    embeddedImageCount: imgTags,
    groupCount: groupTags,
    modelNote: modelText.slice(0, 220),
  };
}

const target = process.argv[2] || '01_wikipedia25.png';
const size = process.argv[3] || '1K';
runSvgLayering(target, size)
  .then((r) => console.log(JSON.stringify(r, null, 2)))
  .catch((e) => {
    console.error('ERR:', e);
    process.exit(1);
  });
