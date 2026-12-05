export type InputModality = 'text' | 'audio' | 'image' | 'video';

export type RiskLevel =
  | 'high'
  | 'caution'
  | 'no_clear_indicators'
  | 'inconclusive';

export type FindingCategory =
  | 'authority_impersonation'
  | 'arrest_threats'
  | 'financial_coercion'
  | 'sensitive_data_requests'
  | 'forced_secrecy'
  | 'isolation'
  | 'artificial_urgency'
  | 'continuous_call_pressure'
  | 'remote_access_requests';

export type FindingSeverity = 'low' | 'medium' | 'high';

export type ContextClassification =
  | 'active_interaction'
  | 'educational_or_news'
  | 'benign_discussion'
  | 'unclear';

export type ContentQuality = 'sufficient' | 'partial' | 'insufficient';

export interface HookFinding {
  category: FindingCategory;
  evidence: string;
  explanation: string;
  severity: FindingSeverity;
  source: InputModality;
}

export interface MediaAuthenticityStatus {
  status: 'unverified';
  explanation: string;
}

export interface GeminiExtraction {
  contentQuality: ContentQuality;
  contextClassification: ContextClassification;
  summary: string;
  observedContent: string | null;
  claimedAuthority: string | null;
  findings: HookFinding[];
  requestedMoney: string | null;
  requestedSensitiveData: string[];
  evidenceLimitations: string[];
}

export interface AnalysisResult {
  modality: InputModality;
  analysisStatus: 'completed';
  riskLevel: RiskLevel;
  riskLabel: string;
  riskRationale: string;
  suspectedScam: 'digital_arrest' | 'none_detected' | 'unclear';
  immediateAction: string;
  summary: string;
  observedContent: string | null;
  claimedAuthority: string | null;
  findings: HookFinding[];
  requestedMoney: string | null;
  requestedSensitiveData: string[];
  mediaAuthenticity: MediaAuthenticityStatus;
  recommendedActions: string[];
  limitations: string[];
  modelUsed: string;
  analyzedAt: string;
}

export type ApiErrorCode =
  | 'INVALID_INPUT'
  | 'FILE_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA'
  | 'RATE_LIMITED'
  | 'AI_UNAVAILABLE'
  | 'AI_TIMEOUT'
  | 'AI_INVALID_RESPONSE'
  | 'INTERNAL_ERROR';

export interface ApiErrorDetail {
  code: ApiErrorCode;
  message: string;
  retryable: boolean;
}

export interface AnalyzeApiSuccessResponse {
  success: true;
  data: AnalysisResult;
}

export interface AnalyzeApiErrorResponse {
  success: false;
  error: ApiErrorDetail;
}

export type AnalyzeApiResponse =
  | AnalyzeApiSuccessResponse
  | AnalyzeApiErrorResponse;

/** @deprecated Legacy alias kept for compatibility during transition */
export interface ApiErrorResponse {
  error: string;
  code: ApiErrorCode;
  retryable: boolean;
}

export interface HealthResponse {
  status: 'ok';
  aiConfigured: boolean;
  model: string;
  maxUploadBytes: number;
  maxTextLength: number;
}

export const FINDING_CATEGORY_LABELS: Record<FindingCategory, string> = {
  authority_impersonation: 'Authority Impersonation',
  arrest_threats: 'Arrest Threats',
  financial_coercion: 'Financial Coercion',
  sensitive_data_requests: 'Sensitive-Data Requests',
  forced_secrecy: 'Forced Secrecy',
  isolation: 'Isolation Tactics',
  artificial_urgency: 'Artificial Urgency',
  continuous_call_pressure: 'Continuous Call Pressure',
  remote_access_requests: 'Remote Access Requests',
};

export const RISK_LEVEL_META: Record<
  RiskLevel,
  {
    label: string;
    subtitle: string;
    immediateAction: string;
  }
> = {
  high: {
    label: 'HIGH RISK',
    subtitle: 'Strong digital arrest scam indicators observed',
    immediateAction:
      'Disconnect the call when safe. Do not transfer money or share any OTP, PIN, password, or personal ID. Call a trusted family member on a number you already know.',
  },
  caution: {
    label: 'CAUTION',
    subtitle: 'Suspicious pressure observed — verify independently before acting',
    immediateAction:
      'Pause immediately and do not pay or share sensitive details. Independently verify the caller using an official government or bank number you look up yourself.',
  },
  no_clear_indicators: {
    label: 'NO CLEAR INDICATORS',
    subtitle: 'No strong digital arrest indicators observed in the supplied sample',
    immediateAction:
      'No strong scam indicators appeared in this sample, but AI cannot verify that a caller is genuine. Stay cautious and never share OTPs, PINs, or urgent payments.',
  },
  inconclusive: {
    label: 'INCONCLUSIVE',
    subtitle: 'Insufficient or unclear evidence to evaluate reliably',
    immediateAction:
      'The sample was too brief, unclear, or incomplete to assess. If someone is threatening arrest or demanding money, hang up safely and verify independently.',
  },
};
