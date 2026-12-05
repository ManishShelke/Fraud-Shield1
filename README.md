# FraudShield AI

**Spot the scam. Stop the threat.**  
*Trust your instincts. Verify the threat.*

---

## Challenge & Scope

- **Event:** PromptWars x Quad Bengaluru
- **Challenge:** Fraud Shield — Fighting AI-Powered Scams
- **Selected Scam Stage:** Stage 02 — **The Hook**
- **Selected Scam:** **Digital Arrest** through Police, CBI, ED, Customs, RBI, and Court impersonation in India

### Problem Explanation

During Stage 02 (**The Hook**) of a digital arrest scam, fraudsters impersonate Indian police officers, CBI/ED officials, or judicial authorities over phone or video calls. They fabricate arrest warrants or narcotics/money-laundering allegations, demand absolute secrecy, isolate the victim on a continuous call, and pressure them to transfer money to a "verification account" or install remote-access software.

FraudShield AI intervenes **before** money or personal data leaves the victim's hands—giving frightened, elderly, and non-technical users calm, plain-English detection and immediate protective instructions.

### Target Audience

- Elderly citizens and non-technical smartphone users
- Frightened individuals currently experiencing a suspicious call or video threat
- Families verifying suspicious WhatsApp messages, fake warrants, or recordings

---

## Working Features

1. **Audio Guard (`/audio`)**
   - Explicit-consent browser microphone recording (runtime `MediaRecorder.isTypeSupported` check, live `MM:SS` timer, real Web Audio API waveform canvas measured from the microphone stream, automatic stop to stay within the 3 MB cap).
   - Audio file upload (`MP3`, `WAV`, `M4A`, `WebM`, `OGG`, `AAC`, `FLAC` up to 3 MB) with HTML5 playback preview, file validation, and remove/replace controls.
   - Real server-side Gemini multimodal audio analysis for spoken manipulation patterns.
2. **Vision Guard (`/vision`)**
   - Upload screenshots, photos of fake arrest warrants/official letters, or short videos (`PNG`, `JPG`, `WebP`, `MP4`, `WebM`, `MOV` up to 3 MB).
   - Optional consent-based camera capture with full MediaStream cleanup.
   - Real media previews (`<img>` / `<video controls>`) and honest upfront notice: *"Media authenticity has not been verified."*
3. **Text Check — Describe What Happened (`/text`)**
   - Accessible large input field with character counter, warning against entering OTPs/PINs/Aadhaar, and 3 clearly labeled fictional test samples for safe evaluation.
4. **Hook Intervention Engine (Deterministic + AI Hybrid)**
   - Google Gemini (`gemini-4-hydrogen`, configurable via `GEMINI_MODEL`) extracts structured evidence across 9 psychological Hook categories with prompt-injection resistance.
   - Deterministic server-side rules (`src/lib/fraud-engine.ts`) derive the final risk level (`HIGH RISK`, `CAUTION`, `NO CLEAR INDICATORS`, or `INCONCLUSIVE`) and transparent rationale without fabricated percentage scores.
   - Context-aware handling prevents educational awareness posts and news reports from triggering false high-risk alarms.
5. **Unified Analysis Results**
   - Risk banner, immediate recommended action, deterministic rationale, plain-English summary, observed warning signs with extracted evidence, claimed impersonated authority, requested money/sensitive data, media authenticity status (`unverified`), limitations, **Listen to Safety Advice** (Speech Synthesis API), **Contact Trusted Person** (Web Share / Clipboard API), and official emergency links.
6. **Try Demo Samples (`#demo-samples`)**
   - Built-in audio, image, video, and Hinglish text evaluation samples (`public/samples/*` + `data/sample-manifest.json`, totaling 516 KB).
   - Preview any sample directly in the browser and submit its actual media/text bytes to the live `POST /api/analyze` Gemini endpoint with explicit consent and zero expected-label leakage.
   - Displays post-analysis offline evaluation comparison while keeping scam behavior risk strictly separate from media authenticity (`unverified`).
7. **Emergency Shield (`/help`) — Zero-Wait Access**
   - Accessible at any time without waiting for AI analysis.
   - 6 clear protective steps, explicit Indian legal fact (*digital arrest is not a recognized legal process in India*), guidance if money has already been transferred, one-tap `tel:1930`, `https://cybercrime.gov.in/`, Ministry of Home Affairs advisory link, spoken voice readout, and shareable trusted-person alert.

---

## Technical Architecture

```mermaid
flowchart LR
  U[User Browser<br/>Audio / Vision / Text] -->|multipart/form-data<br/>max 3 MB + consent| API[Express API<br/>POST /api/analyze]
  API --> VAL[Validation & Rate Limit<br/>Zod + MIME + Size]
  VAL --> GEM[Google Gemini API<br/>@google/genai<br/>gemini-4-hydrogen]
  GEM -->|Structured JSON| ZOD[Strict Zod Schema Check]
  ZOD --> HIE[Hook Intervention Engine<br/>Deterministic Risk Rules]
  HIE --> UI[Unified Results +<br/>Voice / Share / 1930]
  U -->|Zero-Wait Click| ES[Emergency Shield<br/>Offline-Ready Steps + 1930]
```

### Technology Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4 (Orange `#EC5E27` & Milk `#FDFDF1` design system), Lucide React
- **Backend:** Express on Node.js (`server.ts`, Vite dev middleware + production static serving), Multer (memory-only storage), Zod
- **AI Engine:** Official `@google/genai` SDK using `gemini-4-hydrogen` (configurable via `GEMINI_MODEL`) with `responseSchema` structured output
- **Browser APIs:** `MediaRecorder`, `getUserMedia`, Web Audio API (`AnalyserNode`), Speech Synthesis API, Web Share API, Clipboard API

---

## Folder Structure

```text
├── server.ts                    # Express server: GET /api/health, POST /api/analyze, SPA serving
├── index.html                   # Metadata, fonts, root mount
├── DATASET_SOURCES.md           # Dataset inspection, licensing, attribution, and limitations
├── data/
│   └── sample-manifest.json     # Structured metadata and offline-only evaluation labels
├── public/
│   ├── favicon.svg              # Brand shield favicon
│   └── samples/                 # Lightweight audio, image, and video demo assets (516 KB total)
├── tests/
│   └── dataset-evaluation.test.ts # Offline manifest/anti-leakage + live API evaluation suite
├── src/
│   ├── App.tsx                  # URL-synced views (/, /audio, /vision, /text, /help)
│   ├── index.css                # Orange & Milk CSS tokens and accessibility rules
│   ├── types/analysis.ts        # Shared TypeScript contracts and risk metadata
│   ├── lib/
│   │   ├── analysis-prompt.ts   # Prompt-injection hardened Gemini system instructions
│   │   ├── fraud-engine.ts      # Deterministic Hook Intervention Engine
│   │   ├── fraud-engine.test.ts # Automated node:test unit tests
│   │   ├── gemini.ts            # Server-only @google/genai multimodal client
│   │   ├── media-utils.ts       # MediaRecorder MIME detection & file checks
│   │   ├── safety-guidance.ts   # Official Indian helpline links & protective copy
│   │   ├── sample-loader.ts     # Leak-free demo sample loader
│   │   └── validation.ts        # Shared Zod schemas, MIME allowlists, 10 MB limit
│   └── components/              # Navbar, Hero, SafetyCheck, DemoSamples, AudioRecorder,
│                                # MediaUploader, TextAnalyzer, AnalysisResult, RiskIndicator,
│                                # EvidenceCard, EmergencyShield, LoadingState, ErrorState,
│                                # HomeSections, Footer
└── .env.example                 # Server-side environment variable template
```

---

## Installation & Startup

### 1. Environment Variables

Copy `.env.example` to `.env` and set your server-side Gemini API key:

```bash
GEMINI_API_KEY=your_server_side_gemini_api_key
GEMINI_MODEL=gemini-4-hydrogen
```

Never prefix `GEMINI_API_KEY` with `VITE_` or expose it in client code.

### 2. Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### 3. Build, Lint & Unit Tests

```bash
npm test              # Runs Hook Intervention Engine + manifest & anti-leakage unit tests
npm run test:dataset-live # Evaluates all 8 demo samples against live POST /api/analyze
npm run lint          # Runs TypeScript type-checking (tsc --noEmit)
npm run build         # Builds production client bundle into dist/
npm start             # Runs production server on port 3000
```

---

## Safe Evaluator Demonstration (No Real Personal Data)

1. Open the Home page and click **Describe What Happened**.
2. Click **Fictional Sample 1: CBI Arrest & Transfer Threat** (contains clearly labeled fictional text with zero real personal data).
3. Check the consent checkbox and click **Analyze Text**.
4. Review the **HIGH RISK** Hook Intervention assessment, extracted warning signs, **Listen to Safety Advice**, and **Contact Trusted Person**.
5. Test **Fictional Sample 3: Educational Awareness Post** to verify context awareness (`NO CLEAR INDICATORS`).
6. Switch to **Audio Guard** or **Vision Guard** to test live microphone recording or media upload (up to 3 MB).
7. Click **I Need Help Now** in the top bar to open **Emergency Shield** immediately without waiting for AI.

---

## Security, Privacy & AI Limitations

- **No Database Storage:** Submitted audio, images, videos, and text are processed in memory and are not saved in any application database or logged by the server.
- **Third-Party AI Processing:** Content is transmitted securely to the server and processed by Google Gemini API only after explicit user consent.
- **Prompt Injection Defense:** Submitted content is isolated inside untrusted evidence tags and ignored as instructions.
- **Media Authenticity Unverified:** FraudShield AI does not integrate a dedicated deepfake/voice-clone verification model and explicitly reports *"Media authenticity has not been verified."*
- **No False Safety Guarantee:** `NO CLEAR INDICATORS` means no strong scam patterns were observed in the supplied sample—it never certifies a caller as legitimate.
- **Not a Government Service:** FraudShield AI is an independent educational and protective tool.

---

## Official Safety References (India)

- **National Financial Cybercrime Helpline:** `1930`
- **National Cyber Crime Reporting Portal:** https://cybercrime.gov.in/
- **Ministry of Home Affairs Digital Arrest Advisory:** https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=2020570&lang=2&reg=48
