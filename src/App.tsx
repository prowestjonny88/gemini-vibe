import { useRef, useState } from 'react';
import { Header } from './components/Header';
import { ReconstructionScreen } from './components/ReconstructionScreen';
import { TemplateStudio } from './components/TemplateStudio';
import { UploadScreen } from './components/UploadScreen';
import type {
  CompiledTemplate,
  ReconstructionProgressEvent,
  ReconstructionStage,
} from './types/template';

type AppState = 'upload' | 'reconstructing' | 'studio';

export default function App() {
  const [view, setView] = useState<AppState>('upload');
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

  const handleSelectSample = (sample: CompiledTemplate) => {
    abortControllerRef.current?.abort();
    setCompiledTemplate({
      ...sample,
      fields: sample.fields.map((f) => ({ ...f })),
    });
    setView('studio');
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
        onNavigateHome={handleNavigateHome}
        onTriggerUpload={handleTriggerUpload}
      />

      {view === 'upload' && (
        <UploadScreen
          fileInputRef={fileInputRef}
          onFileSelected={startReconstruction}
          onSelectSample={handleSelectSample}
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
