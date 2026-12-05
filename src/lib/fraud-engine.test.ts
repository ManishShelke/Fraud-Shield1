import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAnalysisResult, evaluateHookRisk } from './fraud-engine';
import {
  AnalysisServiceError,
  extractJsonPayload,
  parseRetryDelayMs,
  resolveSafeGeminiModel,
  runMultimodalAnalysis,
} from './gemini';
import {
  AnalyzeApiResponseSchema,
  GeminiExtractionSchema,
  MAX_FILE_SIZE_BYTES,
  hasValidImageMagicBytes,
  resolveCanonicalMimeType,
  validateAnalyzeRequest,
} from './validation';
import type { GeminiExtraction } from '../types/analysis';

function makeExtraction(
  overrides: Partial<GeminiExtraction>,
): GeminiExtraction {
  return {
    contentQuality: 'sufficient',
    contextClassification: 'active_interaction',
    summary: 'Test summary',
    observedContent: null,
    claimedAuthority: null,
    findings: [],
    requestedMoney: null,
    requestedSensitiveData: [],
    evidenceLimitations: [],
    ...overrides,
  };
}

test('Scenario 1: digital arrest threat with financial coercion yields HIGH RISK', () => {
  const extraction = makeExtraction({
    claimedAuthority: 'Mumbai Cyber Crime Police / CBI',
    requestedMoney: 'Rs 50,000 verification transfer',
    findings: [
      {
        category: 'authority_impersonation',
        evidence: 'This is Inspector Verma from Mumbai Cyber Crime CBI.',
        explanation: 'Caller claims to be law enforcement.',
        severity: 'high',
        source: 'text',
      },
      {
        category: 'arrest_threats',
        evidence: 'An immediate arrest warrant has been issued in your name.',
        explanation: 'Threatens immediate arrest to induce panic.',
        severity: 'high',
        source: 'text',
      },
      {
        category: 'financial_coercion',
        evidence: 'Transfer Rs 50,000 to the RBI clearance account right now.',
        explanation: 'Demands urgent money transfer under fear of arrest.',
        severity: 'high',
        source: 'text',
      },
    ],
  });

  const decision = evaluateHookRisk(extraction);
  assert.equal(decision.riskLevel, 'high');
  assert.equal(decision.suspectedScam, 'digital_arrest');

  const result = buildAnalysisResult({
    modality: 'text',
    extraction,
    modelUsed: 'gemini-4-hydrogen',
  });
  assert.equal(result.riskLabel, 'HIGH RISK');
  assert.equal(result.mediaAuthenticity.status, 'unverified');
  assert.match(result.mediaAuthenticity.explanation, /not been verified/i);
  assert.ok(result.recommendedActions.length >= 3);
});

test('Scenario 2: secrecy + impersonated authority + arrest threat yields HIGH RISK', () => {
  const extraction = makeExtraction({
    claimedAuthority: 'Enforcement Directorate Officer',
    findings: [
      {
        category: 'authority_impersonation',
        evidence: 'I am calling from the Enforcement Directorate.',
        explanation: 'Claims government investigation authority.',
        severity: 'high',
        source: 'audio',
      },
      {
        category: 'forced_secrecy',
        evidence: 'Do not tell your family or anyone about this confidential case.',
        explanation: 'Enforces secrecy to prevent independent help.',
        severity: 'high',
        source: 'audio',
      },
      {
        category: 'continuous_call_pressure',
        evidence: 'Keep your camera on and do not disconnect until cleared.',
        explanation: 'Isolates victim on an active call.',
        severity: 'high',
        source: 'audio',
      },
    ],
  });

  const decision = evaluateHookRisk(extraction);
  assert.equal(decision.riskLevel, 'high');
  assert.equal(decision.suspectedScam, 'digital_arrest');
});

test('Scenario 3: normal non-threatening conversation yields NO CLEAR INDICATORS', () => {
  const extraction = makeExtraction({
    contextClassification: 'benign_discussion',
    summary: 'An ordinary conversation about picking up groceries.',
    findings: [],
  });

  const decision = evaluateHookRisk(extraction);
  assert.equal(decision.riskLevel, 'no_clear_indicators');
  assert.equal(decision.suspectedScam, 'none_detected');
  assert.match(decision.riskRationale, /does not confirm|does not verify/i);
});

test('Scenario 4: educational message describing a scam is not escalated to HIGH RISK', () => {
  const extraction = makeExtraction({
    contextClassification: 'educational_or_news',
    summary:
      'A public awareness post warning families about fake CBI digital arrest calls.',
    claimedAuthority: null,
    findings: [
      {
        category: 'arrest_threats',
        evidence: 'Scammers often claim there is a warrant.',
        explanation: 'Quoted as educational warning.',
        severity: 'low',
        source: 'text',
      },
    ],
  });

  const result = buildAnalysisResult({
    modality: 'text',
    extraction,
    modelUsed: 'gemini-4-hydrogen',
  });
  assert.equal(result.riskLevel, 'no_clear_indicators');
  assert.equal(result.findings.length, 0);
  assert.match(result.riskRationale, /educational/i);
});

test('Scenario 5: insufficient or unclear evidence yields INCONCLUSIVE', () => {
  const extraction = makeExtraction({
    contentQuality: 'insufficient',
    contextClassification: 'unclear',
    summary: 'Audio was too quiet and short to transcribe clearly.',
    findings: [],
  });

  const decision = evaluateHookRisk(extraction);
  assert.equal(decision.riskLevel, 'inconclusive');
  assert.equal(decision.suspectedScam, 'unclear');
});

test('Single uncorroborated urgency warning yields CAUTION', () => {
  const extraction = makeExtraction({
    findings: [
      {
        category: 'artificial_urgency',
        evidence: 'You must reply within 10 minutes or your case will escalate.',
        explanation: 'Creates time pressure without explicit arrest or payment demand yet.',
        severity: 'medium',
        source: 'text',
      },
    ],
  });

  const decision = evaluateHookRisk(extraction);
  assert.equal(decision.riskLevel, 'caution');
});

test('Validation rejects missing consent, oversized files, and unsupported MIME while resolving extension fallbacks', () => {
  const noConsent = validateAnalyzeRequest({
    modality: 'text',
    text: 'This is an urgent police message demanding money.',
    consent: 'false',
  });
  assert.equal(noConsent.ok, false);
  if (!noConsent.ok) assert.equal(noConsent.status, 400);

  const tooLarge = validateAnalyzeRequest({
    modality: 'audio',
    text: '',
    consent: 'true',
    file: { mimetype: 'audio/webm', size: MAX_FILE_SIZE_BYTES + 1 },
  });
  assert.equal(tooLarge.ok, false);
  if (!tooLarge.ok) assert.equal(tooLarge.status, 413);

  const unsupportedMime = validateAnalyzeRequest({
    modality: 'image',
    text: '',
    consent: 'true',
    file: { mimetype: 'application/pdf', originalname: 'doc.pdf', size: 12000 },
  });
  assert.equal(unsupportedMime.ok, false);
  if (!unsupportedMime.ok) assert.equal(unsupportedMime.status, 415);

  assert.equal(
    resolveCanonicalMimeType({
      rawMimeType: 'application/octet-stream',
      filename: 'voice-note.m4a',
      modality: 'audio',
    }),
    'audio/mp4',
  );
  assert.equal(
    resolveCanonicalMimeType({
      rawMimeType: '',
      filename: 'whatsapp-screenshot.jpg',
      modality: 'image',
    }),
    'image/jpeg',
  );
  assert.equal(
    resolveCanonicalMimeType({
      rawMimeType: 'video/webm',
      filename: 'recording.webm',
      modality: 'audio',
    }),
    'audio/webm',
  );
});

test('resolveSafeGeminiModel rejects misplaced tokens/keys, deprecated models, and exhausted defaults safely', () => {
  assert.equal(
    resolveSafeGeminiModel('invalid-not-a-gemini-model-string'),
    'gemini-3.5-flash-lite',
  );
  assert.equal(resolveSafeGeminiModel('gemini-1.5-flash'), 'gemini-3.5-flash-lite');
  assert.equal(resolveSafeGeminiModel('gemini-2.0-flash'), 'gemini-3.5-flash-lite');
  assert.equal(resolveSafeGeminiModel('gemini-2.5-flash'), 'gemini-3.5-flash-lite');
  assert.equal(resolveSafeGeminiModel('models/gemini-4-hydrogen'), 'gemini-3.5-flash-lite');
  assert.equal(resolveSafeGeminiModel('models/gemini-3.5-flash-lite'), 'gemini-3.5-flash-lite');
  assert.equal(resolveSafeGeminiModel('gemini-3.1-flash-lite'), 'gemini-3.1-flash-lite');
});

test('GeminiExtractionSchema gracefully normalizes empty nullable fields and long strings', () => {
  const parsed = GeminiExtractionSchema.parse({
    contentQuality: 'sufficient',
    contextClassification: 'active_interaction',
    summary: 'Scammer threatened arrest over WhatsApp.',
    claimedAuthority: '',
    requestedMoney: undefined,
    findings: [
      {
        category: 'arrest_threats',
        evidence: 'A'.repeat(700),
        explanation: 'Threatens immediate arrest.',
        severity: 'high',
      },
    ],
    requestedSensitiveData: ['OTP', '   '],
    evidenceLimitations: [''],
  });
  assert.equal(parsed.claimedAuthority, null);
  assert.equal(parsed.requestedMoney, null);
  assert.equal(parsed.observedContent, null);
  assert.equal(parsed.findings[0].evidence.length, 600);
  assert.deepEqual(parsed.requestedSensitiveData, ['OTP']);
  assert.deepEqual(parsed.evidenceLimitations, []);
});

test('hasValidImageMagicBytes accepts genuine JPEG, PNG, WebP headers and rejects corrupted bytes', () => {
  const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const validJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const validWebp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  const fakeText = new TextEncoder().encode('not actually a png file');

  assert.equal(hasValidImageMagicBytes(validPng, 'image/png'), true);
  assert.equal(hasValidImageMagicBytes(validJpeg, 'image/jpeg'), true);
  assert.equal(hasValidImageMagicBytes(validWebp, 'image/webp'), true);
  assert.equal(hasValidImageMagicBytes(fakeText, 'image/png'), false);
  assert.equal(hasValidImageMagicBytes(fakeText, 'image/jpeg'), false);
});

test('AnalyzeApiResponseSchema validates unified success and error envelopes and rejects malformed payloads', () => {
  const result = buildAnalysisResult({
    modality: 'image',
    extraction: makeExtraction({
      summary: 'Screenshot shows a fabricated CBI arrest notice.',
      observedContent: 'CBI WARRANT - PAY RS 50,000',
      claimedAuthority: 'CBI Cyber Cell',
      findings: [
        {
          category: 'arrest_threats',
          evidence: 'CBI WARRANT',
          explanation: 'Threatens arrest via an unofficial notice.',
          severity: 'high',
          source: 'image',
        },
      ],
    }),
    modelUsed: 'gemini-3.5-flash-lite',
  });

  const okEnvelope = AnalyzeApiResponseSchema.safeParse({
    success: true,
    data: result,
  });
  assert.equal(okEnvelope.success, true);

  const errEnvelope = AnalyzeApiResponseSchema.safeParse({
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Quota temporarily exhausted.',
      retryable: true,
    },
  });
  assert.equal(errEnvelope.success, true);

  const badEnvelope = AnalyzeApiResponseSchema.safeParse({
    success: true,
    data: { riskLevel: 'high' },
  });
  assert.equal(badEnvelope.success, false);
});

test('GeminiExtractionSchema normalizes case-insensitive enums, nullable arrays, and filters malformed findings without fabricating data', () => {
  const parsed = GeminiExtractionSchema.parse({
    contentQuality: '  SUFFICIENT ',
    contextClassification: 'ACTIVE_INTERACTION',
    summary: 'Image shows a fake digital arrest notice.',
    observedContent: 'ARREST WARRANT - STAY ON CALL',
    claimedAuthority: 'none',
    findings: [
      {
        category: 'ARREST_THREATS',
        evidence: 'ARREST WARRANT',
        explanation: 'Uses arrest intimidation.',
        severity: 'HIGH',
        source: 'IMAGE',
      },
      {
        category: 'unknown_hallucinated_category',
        evidence: 'Should be dropped',
        explanation: 'Invalid category should be ignored rather than crashing.',
        severity: 'high',
        source: 'image',
      },
    ],
    requestedMoney: 'null',
    requestedSensitiveData: null,
    evidenceLimitations: undefined,
  });

  assert.equal(parsed.contentQuality, 'sufficient');
  assert.equal(parsed.contextClassification, 'active_interaction');
  assert.equal(parsed.claimedAuthority, null);
  assert.equal(parsed.requestedMoney, null);
  assert.equal(parsed.findings.length, 1);
  assert.equal(parsed.findings[0].category, 'arrest_threats');
  assert.equal(parsed.findings[0].severity, 'high');
  assert.equal(parsed.findings[0].source, 'image');
  assert.deepEqual(parsed.requestedSensitiveData, []);
  assert.deepEqual(parsed.evidenceLimitations, []);
});

test('extractJsonPayload and parseRetryDelayMs handle fences, prose wrappers, and bounded retry delays', () => {
  assert.equal(extractJsonPayload('{"a":1}'), '{"a":1}');
  assert.equal(extractJsonPayload('```json\n{"a": 2}\n```'), '{"a": 2}');
  assert.equal(
    extractJsonPayload('Here is the JSON analysis:\n{"summary":"ok","findings":[]}\nThank you.'),
    '{"summary":"ok","findings":[]}',
  );

  assert.equal(parseRetryDelayMs('{"retryDelay":"2.5s"}'), 2500);
  assert.equal(parseRetryDelayMs('{"retryDelay":"45s"}'), 4000);
  assert.equal(parseRetryDelayMs('{"retryDelay":"0.2s"}'), 1000);
  assert.equal(parseRetryDelayMs('generic 429 error'), 1500);
});

test('runMultimodalAnalysis fails cleanly with 503 AI_UNAVAILABLE when GEMINI_API_KEY is missing', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    await assert.rejects(
      () =>
        runMultimodalAnalysis({
          modality: 'image',
          text: '',
          file: {
            buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
            mimetype: 'image/png',
          },
        }),
      (err: unknown) => {
        assert.ok(err instanceof AnalysisServiceError);
        assert.equal(err.status, 503);
        assert.equal(err.code, 'AI_UNAVAILABLE');
        assert.equal(err.retryable, false);
        return true;
      },
    );
  } finally {
    if (prevKey !== undefined) {
      process.env.GEMINI_API_KEY = prevKey;
    }
  }
});


