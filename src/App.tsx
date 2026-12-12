import { useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import { ReconstructionScreen } from './components/ReconstructionScreen';
import { TemplateStudio } from './components/TemplateStudio';
import { UploadScreen } from './components/UploadScreen';
import type {
  CompiledTemplate,
  RealExampleManifestEntry,
  ReconstructionProgressEvent,
  ReconstructionStage,
} from './types/template';

type AppState = 'upload' | 'reconstructing' | 'studio';

export default function App() {
  const [view, setView] = useState<AppState>('upload');
  const [examples, setExamples] = useState<RealExampleManifestEntry[]>([]);
  const [loadingExampleId, setLoadingExampleId] = useState<string | null>(null);
  const [uploadDataUrl, setUploadDataUrl] = useState<string>('');
  const [uploadFilename, setUploadFilename] = useState<string>('');
  const [stage, setStage] = useState<ReconstructionStage>('reading');
  const [statusMessage, setStatusMessage] = useState<string>('Preparing reconstruction...');
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryable, setRetryable] = useState<boolean>(true);
  const [compiledTemplate, setCompiledTemplate] = useState<CompiledTemplate | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/examples/manifest.json')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!cancelled && Array.isArray(data)) {
          setExamples(data as RealExampleManifestEntry[]);
        }
      })
      .catch(() => {
        if (!cancelled) setExamples([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const startReconstruction = async (dataUrl: string, filename: string) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setUploadDataUrl(dataUrl);
    setUploadFilename(filename);
    setStage('reading');
    setStatusMessage('Validating file format, size, and image dimensions...');
    setWarningMessage(null);
    setErrorMessage(null);
    setRetryable(true);
    setView('reconstructing');

    try {
      const response = await fetch('/api/reconstruct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let errText = `Server returned status ${response.status}.`;
        try {
          const json = await response.json();
          if (json?.error) errText = json.error;
        } catch {
          // ignore
        }
        setErrorMessage(errText);
        setRetryable(response.status !== 400);
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        setErrorMessage('Streaming connection unavailable.');
        return;
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let receivedResult = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';

        for (const frame of frames) {
          const lines = frame.split('\n');
          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const jsonStr = line.slice(6).trim();
            if (!jsonStr) continue;
            try {
              const event = JSON.parse(jsonStr) as ReconstructionProgressEvent;
              if (event.type === 'stage' && event.stage) {
                setStage(event.stage);
                if (event.message) setStatusMessage(event.message);
              } else if (event.type === 'warning' && event.message) {
                setWarningMessage(event.message);
              } else if (event.type === 'result' && event.template) {
                receivedResult = true;
                setCompiledTemplate(event.template);
                setView('studio');
              } else if (event.type === 'error') {
                setErrorMessage(event.message || 'Reconstruction failed.');
                setRetryable(event.retryable !== false);
              }
            } catch {
              // ignore malformed SSE chunk
            }
          }
        }
      }

      if (!receivedResult && !controller.signal.aborted) {
        setErrorMessage((prev) => prev || 'Reconstruction stream ended unexpectedly.');
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      setErrorMessage(
        err instanceof Error ? err.message : 'Network error during reconstruction.'
      );
      setRetryable(true);
    }
  };

  const handleCancelReconstruction = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setView('upload');
  };

  const handleSelectExample = async (example: RealExampleManifestEntry) => {
    abortControllerRef.current?.abort();
    setLoadingExampleId(example.id);
    try {
      let sanitizedSvg: string | null = null;
      if (example.svgUrl) {
        const res = await fetch(example.svgUrl);
        if (!res.ok) throw new Error('Could not load example SVG.');
        sanitizedSvg = await res.text();
      }

      const loaded: CompiledTemplate = {
        id: example.id,
        mode: example.mode,
        source: 'example',
        templateName: example.templateName,
        dimensions: example.dimensions,
        originalImageDataUrl: example.originalImageUrl,
        sanitizedSvg,
        cleanPlateDataUrl: example.cleanPlateUrl,
        fallbackStrategy: example.fallbackStrategy,
        fields: example.fields.map((f) => ({ ...f })),
        unmappedTextNodes: example.unmappedTextNodes,
        fixedIdentityElements: example.fixedIdentityElements,
        warnings: example.warnings,
        reconstructedAt: example.reconstructedAt,
      };
      setCompiledTemplate(loaded);
      setView('studio');
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch {
      // Keep user on landing page if fetch fails
    } finally {
      setLoadingExampleId(null);
    }
  };

  const handleNavigateHome = () => {
    abortControllerRef.current?.abort();
    setView('upload');
  };

  const handleTriggerUpload = () => {
    if (view !== 'upload') {
      abortControllerRef.current?.abort();
      setView('upload');
      setTimeout(() => {
        fileInputRef.current?.click();
      }, 60);
    } else {
      fileInputRef.current?.click();
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#141413]">
      <Header
        activeView={view}
        hasExamples={examples.length > 0}
        onNavigateHome={handleNavigateHome}
        onTriggerUpload={handleTriggerUpload}
      />

      {view === 'upload' && (
        <UploadScreen
          examples={examples}
          loadingExampleId={loadingExampleId}
          fileInputRef={fileInputRef}
          onFileSelected={startReconstruction}
          onSelectExample={handleSelectExample}
        />
      )}

      {view === 'reconstructing' && (
        <ReconstructionScreen
          previewDataUrl={uploadDataUrl}
          filename={uploadFilename}
          currentStage={stage}
          statusMessage={statusMessage}
          warningMessage={warningMessage}
          errorMessage={errorMessage}
          retryable={retryable}
          onCancel={handleCancelReconstruction}
          onRetry={() => startReconstruction(uploadDataUrl, uploadFilename)}
          onBackToUpload={() => setView('upload')}
        />
      )}

      {view === 'studio' && compiledTemplate && (
        <TemplateStudio
          template={compiledTemplate}
          onUploadAnother={() => {
            setView('upload');
            setTimeout(() => {
              fileInputRef.current?.click();
            }, 60);
          }}
        />
      )}
    </div>
  );
}
