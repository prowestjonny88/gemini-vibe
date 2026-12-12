export type ReconstructionMode = 'native-svg' | 'basic-template';

export type ReconstructionStage =
  | 'reading'
  | 'extracting'
  | 'reconstructing'
  | 'preparing';

export type FieldConfidence = 'high' | 'uncertain' | 'unsupported';

export interface FieldStyle {
  color: string;
  bgColor: string;
  align: 'left' | 'center' | 'right';
  fontWeight: 'normal' | 'bold';
  fontStyleHint: 'sans' | 'serif' | 'display' | 'mono';
}

export interface TemplateField {
  id: string;
  label: string;
  semanticRole: string;
  originalValue: string;
  currentValue: string;
  nodeIds: string[];
  confidence: FieldConfidence;
  uncertainReason?: string;
  /** Normalized bounding box [ymin, xmin, ymax, xmax] in 0..1000 space */
  bbox: [number, number, number, number];
  style: FieldStyle;
}

export interface UnmappedTextNode {
  nodeId: string;
  text: string;
}

export interface CompiledTemplate {
  id: string;
  mode: ReconstructionMode;
  source: 'upload' | 'example';
  templateName: string;
  dimensions: {
    width: number;
    height: number;
    aspectRatio: string;
  };
  originalImageDataUrl: string;
  /** Present when mode is 'native-svg' */
  sanitizedSvg: string | null;
  /** Present when mode is 'basic-template' and Gemini image-edit clean plate succeeded */
  cleanPlateDataUrl: string | null;
  /** Strategy used for Basic Template Mode text removal */
  fallbackStrategy?: 'gemini-inpaint' | 'local-canvas-patch';
  fields: TemplateField[];
  unmappedTextNodes: UnmappedTextNode[];
  fixedIdentityElements: string[];
  warnings: string[];
  reconstructedAt: string;
}

export interface RealExampleManifestEntry {
  id: string;
  slug: string;
  mode: ReconstructionMode;
  source: 'example';
  templateName: string;
  dimensions: {
    width: number;
    height: number;
    aspectRatio: string;
  };
  originalImageUrl: string;
  svgUrl: string | null;
  cleanPlateUrl: string | null;
  fallbackStrategy?: 'gemini-inpaint' | 'local-canvas-patch';
  fields: TemplateField[];
  unmappedTextNodes: UnmappedTextNode[];
  fixedIdentityElements: string[];
  warnings: string[];
  reconstructedAt: string;
}

export interface ReconstructionProgressEvent {
  type: 'stage' | 'warning' | 'result' | 'error';
  stage?: ReconstructionStage;
  message?: string;
  template?: CompiledTemplate;
  code?: string;
  retryable?: boolean;
}
