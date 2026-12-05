import type { AnalysisResult, RiskLevel } from '../types/analysis';

export const OFFICIAL_RESOURCES = {
  helplineNumber: '1930',
  helplineTelHref: 'tel:1930',
  cybercrimePortalUrl: 'https://cybercrime.gov.in/',
  mhaAdvisoryUrl:
    'https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=2020570&lang=2&reg=48',
} as const;

export const EMERGENCY_STEPS = [
  {
    number: '01',
    title: 'End the suspicious call when it is safe to do so',
    detail:
      'Real police, CBI, ED, RBI, or court officials in India do not place citizens under "digital arrest" over WhatsApp, Skype, or phone video calls.',
  },
  {
    number: '02',
    title: 'Do not transfer money or pay any "verification deposit"',
    detail:
      'No government agency asks you to move savings into a "safe account," RBI verification account, or UPI handle to clear your name.',
  },
  {
    number: '03',
    title: 'Do not share OTPs, PINs, passwords, or ID numbers',
    detail:
      'Never read aloud banking OTPs, ATM PINs, Aadhaar numbers, PAN details, or install screen-sharing apps like AnyDesk or TeamViewer.',
  },
  {
    number: '04',
    title: 'Independently verify using official contact information',
    detail:
      'Hang up first. Look up your local police station or bank number independently on an official directory or the back of your bank card.',
  },
  {
    number: '05',
    title: 'Contact a trusted person on a number you already know',
    detail:
      'Scammers demand secrecy so nobody can reassure you. Call a family member, neighbor, or close friend right away.',
  },
  {
    number: '06',
    title: 'Preserve relevant evidence when safe',
    detail:
      'Keep caller phone numbers, screenshots of messages, fake warrant documents, and transaction references if you need to report the attempt.',
  },
] as const;

export const INDIA_LEGAL_FACT =
  'Digital arrest is NOT a recognized legal process in India. Indian law enforcement agencies—including Police, CBI, ED, Customs, and Courts—do not conduct arrests, hearings, or financial clearance over video calls or messaging apps.';

export const MONEY_ALREADY_TRANSFERRED_GUIDANCE =
  'If money has already been transferred: immediately contact your bank to request a freeze/block on the transaction, call the National Cyber Crime Helpline at 1930 right away, and file a report at cybercrime.gov.in with transaction details.';

export const MEDIA_AUTHENTICITY_UNVERIFIED_TEXT =
  'Media authenticity has not been verified.';

export const MEDIA_AUTHENTICITY_EXPLANATION =
  'Media authenticity has not been verified. FraudShield AI analyzes behavioral and coercive patterns in what was said or shown—it does not verify whether a voice, photo, document, or video is authentic or AI-generated. Even a real-looking uniform or genuine-sounding voice does not prove someone is an official.';

export function getRecommendedActionsForRisk(
  riskLevel: RiskLevel,
  hasFinancialDemand: boolean,
  hasRemoteAccessRequest: boolean,
): string[] {
  if (riskLevel === 'high') {
    const actions = [
      'Hang up or leave the video call as soon as it is safe. Digital arrest is not a real legal procedure in India.',
      'Do not transfer any money, move funds to a "verification account," or share OTPs, PINs, passwords, or Aadhaar/PAN details.',
      'Call a trusted family member or friend right now using a phone number already saved in your contacts.',
      'If you already sent money or shared banking access, call 1930 immediately, contact your bank, and report at cybercrime.gov.in.',
    ];
    if (hasRemoteAccessRequest) {
      actions.splice(
        2,
        0,
        'Do not install remote-access or screen-sharing apps. If you already installed one, disconnect internet access and uninstall it with help from someone you trust.',
      );
    }
    return actions;
  }

  if (riskLevel === 'caution') {
    const actions = [
      'Pause and do not act under time pressure or fear of arrest.',
      'End the call and independently verify the organization using an official phone number you look up yourself—not a number given by the caller.',
      'Do not share OTPs, PINs, passwords, or make any payment until verified.',
      'Talk to a trusted family member or friend before taking any next step.',
    ];
    if (hasFinancialDemand) {
      actions.unshift(
        'Do not send any money or verification deposit requested in this interaction.',
      );
    }
    return actions;
  }

  if (riskLevel === 'inconclusive') {
    return [
      'Try submitting a clearer recording, sharper screenshot, or a plain-text description of what the caller threatened or requested.',
      'If someone is currently threatening you with arrest or demanding secrecy, treat it as suspicious, disconnect safely, and call someone you trust.',
      'Never transfer money or share OTPs, PINs, or passwords over a phone or video call.',
    ];
  }

  return [
    'Even when no clear digital arrest indicators appear in this sample, AI analysis cannot prove a caller or document is genuine.',
    'If the caller later threatens arrest, demands secrecy, asks you to stay on camera, or requests money/OTPs, hang up immediately.',
    'Always verify unexpected official claims independently through official channels.',
  ];
}

export function buildTrustedPersonMessage(result?: AnalysisResult): string {
  if (!result) {
    return 'I received a suspicious call or message claiming to be from an official authority and I am pausing to verify it safely. Please call me back on my regular number so we can check this together.';
  }

  const authorityPart = result.claimedAuthority
    ? ` Someone claimed to be from "${result.claimedAuthority}".`
    : '';

  return `I just checked a suspicious call/message on FraudShield AI (${result.riskLabel}).${authorityPart} I am not transferring money or sharing OTPs, and I would like your help verifying this safely. Please call me back on my regular number.`;
}

export function buildSpeechAdviceText(result?: AnalysisResult): string {
  if (!result) {
    return [
      'Take a calm breath. Digital arrest is not a real legal process in India.',
      'Step 1: End the suspicious call when it is safe to do so.',
      'Step 2: Do not transfer any money.',
      'Step 3: Do not share O T Ps, PINs, passwords, or personal identity numbers.',
      'Step 4: Independently verify the caller through official contact information.',
      'Step 5: Call a trusted family member or friend using a number you already know.',
      'Step 6: If money has already been transferred, contact your bank immediately and call 1930 to report financial cyber fraud.',
    ].join(' ');
  }

  const parts = [
    `FraudShield safety assessment: ${result.riskLabel}.`,
    result.immediateAction,
    result.summary,
    'Remember: digital arrest is not a recognized legal process in India. If money was already transferred, contact your bank immediately and call 1930.',
  ];
  return parts.join(' ');
}
