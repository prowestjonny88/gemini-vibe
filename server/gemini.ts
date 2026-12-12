import { GoogleGenAI } from '@google/genai';

function getApiKey(): string {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === 'MY_GEMINI_API_KEY') {
    throw new Error('Server Gemini API key is not configured in environment secrets.');
  }
  return key;
}

let cachedV1Client: GoogleGenAI | null = null;
let cachedBetaClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  if (!cachedV1Client) {
    cachedV1Client = new GoogleGenAI({
      apiKey: getApiKey(),
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedV1Client;
}

export function getNanoBananaBetaClient(): GoogleGenAI {
  if (!cachedBetaClient) {
    cachedBetaClient = new GoogleGenAI({
      apiKey: getApiKey(),
      httpOptions: {
        apiVersion: 'v1beta',
        timeout: 300_000,
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedBetaClient;
}
