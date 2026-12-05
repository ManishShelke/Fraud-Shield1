import { Component, type ReactNode, useEffect, useRef, useState } from 'react';
import { FileText, Image as ImageIcon, Mic } from 'lucide-react';
import {
  AnalysisResultSchema,
  AnalyzeApiResponseSchema,
} from '../lib/validation';
import type {
  AnalysisResult as AnalysisResultType,
  InputModality,
} from '../types/analysis';
import { AnalysisResult } from './AnalysisResult';
import { AudioRecorder, type AnalyzeSubmission } from './AudioRecorder';
import { ErrorState } from './ErrorState';
import { LoadingState } from './LoadingState';
import { MediaUploader } from './MediaUploader';
import { TextAnalyzer } from './TextAnalyzer';

export type SafetyTab = 'audio' | 'vision' | 'text';

interface SafetyCheckProps {
  activeTab: SafetyTab;
  onTabChange: (tab: SafetyTab) => void;
  onOpenEmergencyShield: () => void;
  sectionId?: string;
}

const TABS: Array<{
  id: SafetyTab;
  label: string;
  subtitle: string;
  Icon: typeof Mic;
}> = [
  {
    id: 'audio',
    label: 'Audio Guard',
    subtitle: 'Record or upload audio',
    Icon: Mic,
  },
  {
    id: 'vision',
    label: 'Vision Guard',
    subtitle: 'Screenshot, photo, or video',
    Icon: ImageIcon,
  },
  {
    id: 'text',
    label: 'Describe What Happened',
    subtitle: 'Paste message or type',
    Icon: FileText,
  },
];

function describeNonJsonHttpError(status: number, contentType: string): {
  message: string;
  retryable: boolean;
} {
  if (status === 413) {
    return {
      message:
        'The uploaded file is too large for the server gateway. Please upload a smaller image or describe what happened in Text Check.',
      retryable: false,
    };
  }
  if (status === 429) {
    return {
      message:
        'The AI analysis service is temporarily rate-limited. Please wait a moment and try again, or open Emergency Shield immediately.',
      retryable: true,
    };
  }
  if (status === 502 || status === 503 || status === 504) {
    return {
      message:
        'The analysis server timed out or restarted temporarily. Please click Try Again in a few seconds, or open Emergency Shield immediately.',
      retryable: true,
    };
  }
  if (contentType.includes('text/html')) {
    return {
      message:
        'The preview gateway returned a web page instead of the analysis API response. Please refresh the page and try again.',
      retryable: true,
    };
  }
  return {
    message: `The safety check received an unexpected server response (HTTP ${status}). Please try again or open Emergency Shield immediately.`,
    retryable: status >= 500 || status === 429,
  };
}

class WorkbenchErrorBoundary extends Component<
  { children: ReactNode; onRecover: () => void; resetKey: string },
  { hasError: boolean }
> {
  constructor(props: {
    children: ReactNode;
    onRecover: () => void;
    resetKey: string;
  }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="rounded-2xl border border-[var(--status-danger)]/30 bg-[var(--status-danger-bg)] p-5 text-sm text-[var(--status-danger)]"
        >
          <p className="font-bold">
            The safety check interface encountered an unexpected display issue.
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false });
              this.props.onRecover();
            }}
            className="mt-3 inline-flex min-h-[44px] items-center rounded-xl bg-[var(--brand-orange)] px-4 py-2 text-xs font-bold text-[var(--text-primary)]"
          >
            Reload Upload Interface
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function SafetyCheck({
  activeTab,
  onTabChange,
  onOpenEmergencyShield,
  sectionId = 'safety-check',
}: SafetyCheckProps) {
  const resolvedTab: SafetyTab =
    activeTab === 'vision' || activeTab === 'text' ? activeTab : 'audio';

  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>(
    'idle',
  );
  const [activeModality, setActiveModality] = useState<InputModality>(
    resolvedTab === 'vision' ? 'image' : resolvedTab,
  );
  const [result, setResult] = useState<AnalysisResultType | null>(null);
  const [errorInfo, setErrorInfo] = useState<{
    message: string;
    retryable: boolean;
  } | null>(null);
  const [resetNonce, setResetNonce] = useState(0);

  const abortControllerRef = useRef<AbortController | null>(null);
  const lastSubmissionRef = useRef<AnalyzeSubmission | null>(null);
  const inFlightRef = useRef(false);
  const resultsAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (
      (status === 'success' || status === 'error') &&
      resultsAnchorRef.current
    ) {
      resultsAnchorRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  }, [status, result]);

  // Reset previous result or error whenever the user switches modality via navbar or hero
  const prevTabRef = useRef<SafetyTab>(resolvedTab);
  useEffect(() => {
    if (prevTabRef.current !== resolvedTab) {
      prevTabRef.current = resolvedTab;
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      inFlightRef.current = false;
      setStatus('idle');
      setResult(null);
      setErrorInfo(null);
    }
  }, [resolvedTab]);

  const runAnalysis = async (payload: AnalyzeSubmission) => {
    if (inFlightRef.current) return;

    inFlightRef.current = true;
    lastSubmissionRef.current = payload;
    setActiveModality(payload.modality);
    setStatus('loading');
    setErrorInfo(null);
    setResult(null);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const formData = new FormData();
      formData.append('modality', payload.modality);
      formData.append('consent', String(payload.consent));
      if (payload.text) {
        formData.append('text', payload.text);
      }
      if (payload.file) {
        formData.append('file', payload.file, payload.file.name);
      }

      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
        },
        credentials: 'same-origin',
        body: formData,
        signal: controller.signal,
      });

      const contentType = (
        response.headers.get('content-type') || ''
      ).toLowerCase();
      // Read the response body once so we can inspect non-JSON or JSON payloads safely
      const rawBody = await response.text();

      let parsedJson: unknown = null;
      const looksJson =
        contentType.includes('application/json') ||
        rawBody.trim().startsWith('{');

      if (looksJson && rawBody.trim().length > 0) {
        try {
          parsedJson = JSON.parse(rawBody);
        } catch {
          parsedJson = null;
        }
      }

      if (parsedJson === null) {
        setErrorInfo(describeNonJsonHttpError(response.status, contentType));
        setStatus('error');
        return;
      }

      // Validate against the shared { success: true, data } / { success: false, error } contract
      const envelopeCheck = AnalyzeApiResponseSchema.safeParse(parsedJson);
      if (envelopeCheck.success) {
        if (envelopeCheck.data.success) {
          setResult(envelopeCheck.data.data);
          setStatus('success');
          return;
        }

        setErrorInfo({
          message: envelopeCheck.data.error.message,
          retryable: envelopeCheck.data.error.retryable,
        });
        setStatus('error');
        return;
      }

      // Backwards-compatible guard if a flat valid AnalysisResult or legacy error arrives
      if (response.ok) {
        const directResult = AnalysisResultSchema.safeParse(parsedJson);
        if (directResult.success) {
          setResult(directResult.data);
          setStatus('success');
          return;
        }
      }

      const legacyErr = parsedJson as {
        error?: string | { message?: string; retryable?: boolean };
        retryable?: boolean;
      };
      const extractedMessage =
        typeof legacyErr?.error === 'string'
          ? legacyErr.error
          : typeof legacyErr?.error?.message === 'string'
            ? legacyErr.error.message
            : null;

      setErrorInfo({
        message:
          extractedMessage ||
          `The analysis response could not be validated (HTTP ${response.status}). Please retry the safety check or open Emergency Shield immediately.`,
        retryable:
          typeof legacyErr?.retryable === 'boolean'
            ? legacyErr.retryable
            : typeof legacyErr?.error === 'object' &&
                typeof legacyErr.error?.retryable === 'boolean'
              ? legacyErr.error.retryable
              : response.status >= 500 || response.ok,
      });
      setStatus('error');
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setStatus('idle');
        setErrorInfo(null);
        return;
      }
      setErrorInfo({
        message:
          'Could not reach the FraudShield AI server. Check your internet connection or open Emergency Shield immediately.',
        retryable: true,
      });
      setStatus('error');
    } finally {
      inFlightRef.current = false;
      abortControllerRef.current = null;
    }
  };

  const handleCancel = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  const handleRetry = () => {
    if (lastSubmissionRef.current) {
      void runAnalysis(lastSubmissionRef.current);
    }
  };

  const handleClearOutcomeOnly = () => {
    if (status === 'success' || status === 'error') {
      setStatus('idle');
      setResult(null);
      setErrorInfo(null);
    }
  };

  const handleReset = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    inFlightRef.current = false;
    setStatus('idle');
    setResult(null);
    setErrorInfo(null);
    setResetNonce((n) => n + 1);
  };

  const handleSelectTab = (tab: SafetyTab) => {
    if (status === 'loading') return;
    setStatus('idle');
    setResult(null);
    setErrorInfo(null);
    onTabChange(tab);
  };

  return (
    <section
      id={sectionId}
      aria-label="Multimodal Safety Check"
      className="scroll-mt-24 mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8"
    >
      {/* Workbench Card: Always rendered & visible so Vision Guard never blanks out */}
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-8">
        {/* Workbench Header + Modality Switcher */}
        <div className="flex flex-col gap-5 border-b border-[var(--border-subtle)] pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-bold text-[var(--text-secondary)]">
              Step 01 · Provide suspicious content
            </p>
            <h2 className="font-display mt-1 text-2xl font-extrabold text-[var(--text-primary)] sm:text-3xl">
              Run a Digital Arrest Safety Check
            </h2>
          </div>

          {/* Segmented Modality Selector */}
          <div
            role="tablist"
            aria-label="Choose analysis input type"
            className="flex flex-col gap-1.5 rounded-2xl bg-[var(--bg-subtle)] p-1.5 sm:inline-flex sm:flex-row sm:items-center"
          >
            {TABS.map(({ id, label, Icon }) => {
              const selected = resolvedTab === id;
              return (
                <button
                  key={id}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  disabled={status === 'loading'}
                  onClick={() => handleSelectTab(id)}
                  className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
                    selected
                      ? 'bg-[var(--brand-orange)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  } disabled:opacity-50`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Modality Uploader (stays mounted across idle, loading, error, and success) */}
        <div className="mt-6">
          <WorkbenchErrorBoundary
            resetKey={`${resolvedTab}-${resetNonce}`}
            onRecover={handleReset}
          >
            {resolvedTab === 'audio' && (
              <AudioRecorder
                key={`audio-${resetNonce}`}
                disabled={status === 'loading'}
                onSubmit={runAnalysis}
                onSwitchToText={() => handleSelectTab('text')}
              />
            )}
            {resolvedTab === 'vision' && (
              <MediaUploader
                key={`vision-${resetNonce}`}
                disabled={status === 'loading'}
                onSubmit={runAnalysis}
                onSwitchToText={() => handleSelectTab('text')}
                onMediaChanged={handleClearOutcomeOnly}
              />
            )}
            {resolvedTab === 'text' && (
              <TextAnalyzer
                key={`text-${resetNonce}`}
                disabled={status === 'loading'}
                onSubmit={runAnalysis}
              />
            )}
          </WorkbenchErrorBoundary>
        </div>

        {/* Loading or Error Status (rendered below uploader/preview without hiding it) */}
        {status === 'loading' && (
          <div className="mt-6 border-t border-[var(--border-subtle)] pt-6">
            <LoadingState
              modality={activeModality}
              onCancel={handleCancel}
              onOpenHelp={onOpenEmergencyShield}
            />
          </div>
        )}

        {status === 'error' && errorInfo && (
          <div
            ref={resultsAnchorRef}
            className="mt-6 scroll-mt-24 border-t border-[var(--border-subtle)] pt-6"
          >
            <ErrorState
              message={errorInfo.message}
              retryable={errorInfo.retryable}
              onRetry={handleRetry}
              onReset={handleReset}
              onSwitchToText={
                resolvedTab !== 'text'
                  ? () => handleSelectTab('text')
                  : undefined
              }
              onOpenHelp={onOpenEmergencyShield}
            />
          </div>
        )}
      </div>

      {/* Analysis Results Section: Automatically rendered below the uploaded media preview */}
      {status === 'success' && result && (
        <div ref={resultsAnchorRef} className="scroll-mt-24">
          <AnalysisResult
            result={result}
            onAnalyzeAgain={handleReset}
            onOpenEmergencyShield={onOpenEmergencyShield}
          />
        </div>
      )}
    </section>
  );
}
