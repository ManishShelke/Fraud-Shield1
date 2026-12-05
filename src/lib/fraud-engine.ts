import type {
  AnalysisResult,
  FindingCategory,
  GeminiExtraction,
  HookFinding,
  InputModality,
  RiskLevel,
} from '../types/analysis';
import {
  MEDIA_AUTHENTICITY_EXPLANATION,
  getRecommendedActionsForRisk,
} from './safety-guidance';
import { RISK_LEVEL_META } from '../types/analysis';

const COERCION_CATEGORIES = new Set<FindingCategory>([
  'financial_coercion',
  'sensitive_data_requests',
  'remote_access_requests',
]);

const ISOLATION_OR_SECRECY_CATEGORIES = new Set<FindingCategory>([
  'forced_secrecy',
  'isolation',
  'continuous_call_pressure',
]);

const HIGH_PRESSURE_CATEGORIES = new Set<FindingCategory>([
  'arrest_threats',
  'financial_coercion',
  'remote_access_requests',
  'forced_secrecy',
  'isolation',
  'continuous_call_pressure',
]);

export interface DeterministicDecision {
  riskLevel: RiskLevel;
  riskRationale: string;
  suspectedScam: 'digital_arrest' | 'none_detected' | 'unclear';
}

/**
 * Hook Intervention Engine:
 * Deterministic server-side risk assessment derived strictly from validated
 * structured AI observations. Never produces fabricated percentage probabilities
 * and never labels a caller as verified or safe.
 */
export function evaluateHookRisk(extraction: GeminiExtraction): DeterministicDecision {
  const findings = extraction.findings;

  // 1. Insufficient or unusable evidence -> INCONCLUSIVE
  if (
    extraction.contentQuality === 'insufficient' ||
    (extraction.contextClassification === 'unclear' && findings.length === 0)
  ) {
    return {
      riskLevel: 'inconclusive',
      suspectedScam: 'unclear',
      riskRationale:
        'Assigned INCONCLUSIVE because the supplied content was too short, unclear, inaudible, or lacked enough usable evidence to evaluate manipulation patterns reliably.',
    };
  }

  // 2. Educational content, news reports, or awareness warnings -> avoid false HIGH RISK
  if (extraction.contextClassification === 'educational_or_news') {
    return {
      riskLevel: 'no_clear_indicators',
      suspectedScam: 'none_detected',
      riskRationale:
        'Assigned NO CLEAR INDICATORS because the content appears to be educational information, a news report, or a general warning about scams rather than an active coercion attempt directed at a victim.',
    };
  }

  // 3. Benign conversation with zero findings
  if (
    extraction.contextClassification === 'benign_discussion' &&
    findings.length === 0
  ) {
    return {
      riskLevel: 'no_clear_indicators',
      suspectedScam: 'none_detected',
      riskRationale:
        'Assigned NO CLEAR INDICATORS because no authority impersonation, arrest threats, forced secrecy, or financial coercion were observed in this sample. This does not confirm that any caller is verified or safe.',
    };
  }

  // 4. Zero observed findings in an active interaction
  if (findings.length === 0) {
    return {
      riskLevel: 'no_clear_indicators',
      suspectedScam: 'none_detected',
      riskRationale:
        'Assigned NO CLEAR INDICATORS because no specific digital arrest manipulation tactics were observed in the supplied sample. Absence of observed indicators does not verify caller authenticity.',
    };
  }

  // Gather observed categories and severity counts from active interaction findings
  const categories = new Set<FindingCategory>(findings.map((f) => f.category));
  const highSeverityFindings = findings.filter((f) => f.severity === 'high');
  const highSeverityCategories = new Set<FindingCategory>(
    highSeverityFindings.map((f) => f.category),
  );

  const hasAuthority =
    categories.has('authority_impersonation') ||
    Boolean(extraction.claimedAuthority && extraction.claimedAuthority.trim().length > 0);
  const hasArrestThreat = categories.has('arrest_threats');
  const hasCoerciveDemand =
    Array.from(categories).some((c) => COERCION_CATEGORIES.has(c)) ||
    Boolean(extraction.requestedMoney) ||
    extraction.requestedSensitiveData.length > 0;
  const hasIsolationOrSecrecy = Array.from(categories).some((c) =>
    ISOLATION_OR_SECRECY_CATEGORIES.has(c),
  );
  const hasUrgency = categories.has('artificial_urgency');

  // Rule A: Alleged authority + arrest threat + financial/sensitive-data/remote-access demand -> HIGH RISK
  if (hasAuthority && hasArrestThreat && hasCoerciveDemand) {
    return {
      riskLevel: 'high',
      suspectedScam: 'digital_arrest',
      riskRationale:
        'Assigned HIGH RISK because an alleged authority threatened arrest while pressuring for money, sensitive information, or remote device access—the core digital arrest hook pattern.',
    };
  }

  // Rule B: Arrest threat combined with coercive isolation, secrecy, continuous call pressure, or demand -> HIGH RISK
  if (hasArrestThreat && (hasIsolationOrSecrecy || hasCoerciveDemand)) {
    return {
      riskLevel: 'high',
      suspectedScam: 'digital_arrest',
      riskRationale:
        'Assigned HIGH RISK because arrest threats were combined with coercive secrecy, isolation, continuous call control, or financial/data demands.',
    };
  }

  // Rule C: Claimed authority combined with secrecy/isolation AND financial/data/remote-access demand or urgency -> HIGH RISK
  if (
    hasAuthority &&
    hasIsolationOrSecrecy &&
    (hasCoerciveDemand || hasUrgency || highSeverityFindings.length >= 1)
  ) {
    return {
      riskLevel: 'high',
      suspectedScam: 'digital_arrest',
      riskRationale:
        'Assigned HIGH RISK because claimed official authority was paired with secrecy or isolation tactics to prevent independent verification.',
    };
  }

  // Rule D: Claimed authority combined with financial coercion or remote access request -> HIGH RISK
  if (
    hasAuthority &&
    (categories.has('financial_coercion') || categories.has('remote_access_requests'))
  ) {
    return {
      riskLevel: 'high',
      suspectedScam: 'digital_arrest',
      riskRationale:
        'Assigned HIGH RISK because an alleged official demanded payment or remote device access, which legitimate Indian authorities do not require over calls or messages.',
    };
  }

  // Rule E: Two or more distinct high-severity Hook manipulation categories -> HIGH RISK
  if (
    highSeverityCategories.size >= 2 &&
    Array.from(highSeverityCategories).some((c) => HIGH_PRESSURE_CATEGORIES.has(c))
  ) {
    return {
      riskLevel: 'high',
      suspectedScam: 'digital_arrest',
      riskRationale:
        'Assigned HIGH RISK because multiple severe psychological manipulation patterns were observed together in this interaction.',
    };
  }

  // Rule F: Remaining observed suspicious pressure / single indicator -> CAUTION
  return {
    riskLevel: 'caution',
    suspectedScam: hasAuthority || hasArrestThreat ? 'digital_arrest' : 'unclear',
    riskRationale:
      'Assigned CAUTION because suspicious pressure or warning cues were observed without all corroborating elements of a full digital arrest demand. Verify independently before taking any action.',
  };
}

export function buildAnalysisResult(params: {
  modality: InputModality;
  extraction: GeminiExtraction;
  modelUsed: string;
}): AnalysisResult {
  const { modality, extraction, modelUsed } = params;

  // Ensure findings in educational/news contexts are cleared from active threat alarms
  // while keeping explanation clear so users aren't falsely alarmed by news articles.
  const sanitizedFindings: HookFinding[] =
    extraction.contextClassification === 'educational_or_news'
      ? []
      : extraction.findings.map((finding) => ({
          ...finding,
          source: modality,
        }));

  const normalizedExtraction: GeminiExtraction = {
    ...extraction,
    findings: sanitizedFindings,
  };

  const decision = evaluateHookRisk(normalizedExtraction);
  const meta = RISK_LEVEL_META[decision.riskLevel];

  const hasFinancialDemand =
    Boolean(normalizedExtraction.requestedMoney) ||
    sanitizedFindings.some((f) => f.category === 'financial_coercion');
  const hasRemoteAccessRequest = sanitizedFindings.some(
    (f) => f.category === 'remote_access_requests',
  );

  const baseLimitations = [
    'AI analysis reviews only the content you supplied and cannot verify a caller’s real identity or legal authority.',
    'Media authenticity (whether a voice, screenshot, or video is real or AI-generated) has not been verified.',
    'FraudShield AI is an independent educational and protective tool, not an official government or police service.',
  ];

  const mergedLimitations = Array.from(
    new Set([...baseLimitations, ...normalizedExtraction.evidenceLimitations]),
  ).slice(0, 6);

  return {
    modality,
    analysisStatus: 'completed',
    riskLevel: decision.riskLevel,
    riskLabel: meta.label,
    riskRationale: decision.riskRationale,
    suspectedScam: decision.suspectedScam,
    immediateAction: meta.immediateAction,
    summary: normalizedExtraction.summary,
    observedContent: normalizedExtraction.observedContent,
    claimedAuthority: normalizedExtraction.claimedAuthority,
    findings: sanitizedFindings,
    requestedMoney: normalizedExtraction.requestedMoney,
    requestedSensitiveData: normalizedExtraction.requestedSensitiveData,
    mediaAuthenticity: {
      status: 'unverified',
      explanation: MEDIA_AUTHENTICITY_EXPLANATION,
    },
    recommendedActions: getRecommendedActionsForRisk(
      decision.riskLevel,
      hasFinancialDemand,
      hasRemoteAccessRequest,
    ),
    limitations: mergedLimitations,
    modelUsed,
    analyzedAt: new Date().toISOString(),
  };
}
