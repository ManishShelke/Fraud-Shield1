import { ArrowRight, FileText, Image as ImageIcon, Mic, ShieldAlert } from 'lucide-react';
import type { AppView } from './Navbar';

interface HeroProps {
  onStartCheck: () => void;
  onOpenHelp: () => void;
  onSelectTool: (view: Exclude<AppView, 'home' | 'help'>) => void;
}

export function Hero({ onStartCheck, onOpenHelp, onSelectTool }: HeroProps) {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-8 pb-8 sm:px-6 lg:px-8 lg:pt-12 lg:pb-10">
      <div className="grid items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Left editorial proposition */}
        <div className="flex flex-col justify-between rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 lg:col-span-7 lg:p-10">
          <div>
            <p className="text-sm font-semibold text-[var(--text-secondary)]">
              Digital arrest defense · Stage 02: The Hook
            </p>
            <h1
              className="font-display mt-3 font-extrabold tracking-tight text-[var(--text-primary)]"
              style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.6rem)', lineHeight: 1.06 }}
            >
              Trust your instincts. Verify the threat.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              Spot the scam. Stop the threat. FraudShield AI checks suspicious
              call recordings, screenshots, short videos, and messages for
              digital arrest coercion—and gives you calm, immediate protective
              steps before money or personal data is lost.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStartCheck}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--brand-orange)] px-6 py-3 text-base font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--brand-orange-hover)]"
            >
              <span>Start Safety Check</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenHelp}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[var(--text-primary)] bg-[var(--bg-milk)] px-6 py-3 text-base font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>I Need Help Now</span>
            </button>
          </div>

          <p className="mt-5 text-xs text-[var(--text-secondary)]">
            No login required · Never share OTPs, PINs, passwords, or Aadhaar
            numbers
          </p>
        </div>

        {/* Right Orange editorial anchor */}
        <div className="flex flex-col justify-between rounded-3xl bg-[var(--brand-orange)] p-6 text-[var(--text-primary)] sm:p-8 lg:col-span-5">
          <div>
            <p className="text-xs font-bold text-[var(--text-primary)]/80">
              Critical fact for Indian citizens
            </p>
            <h2 className="font-display mt-2 text-2xl font-extrabold leading-tight text-[var(--text-primary)] sm:text-3xl">
              “Digital arrest” does not exist in Indian law.
            </h2>
            <p className="mt-3 text-sm leading-relaxed font-medium text-[var(--text-primary)]/90 sm:text-base">
              Real Police, CBI, ED, RBI, or Court officers will never keep you
              trapped on a video call, demand secrecy from your family, or ask
              for a “verification transfer.”
            </p>
          </div>

          <div className="mt-6 space-y-2.5 border-t border-[var(--text-primary)]/20 pt-5">
            <p className="text-xs font-bold text-[var(--text-primary)]/80">
              Choose what you received to check right now:
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-1">
              <button
                type="button"
                onClick={() => onSelectTool('audio')}
                className="flex min-h-[44px] items-center justify-between rounded-xl bg-[var(--bg-milk)] px-4 py-2.5 text-left text-sm font-bold text-[var(--text-primary)] transition-colors hover:bg-white"
              >
                <span className="flex items-center gap-2.5">
                  <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Audio Guard</span>
                </span>
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Record or upload
                </span>
              </button>

              <button
                type="button"
                onClick={() => onSelectTool('vision')}
                className="flex min-h-[44px] items-center justify-between rounded-xl bg-[var(--bg-milk)] px-4 py-2.5 text-left text-sm font-bold text-[var(--text-primary)] transition-colors hover:bg-white"
              >
                <span className="flex items-center gap-2.5">
                  <ImageIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Vision Guard</span>
                </span>
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Image or video
                </span>
              </button>

              <button
                type="button"
                onClick={() => onSelectTool('text')}
                className="flex min-h-[44px] items-center justify-between rounded-xl bg-[var(--bg-milk)] px-4 py-2.5 text-left text-sm font-bold text-[var(--text-primary)] transition-colors hover:bg-white"
              >
                <span className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Describe What Happened</span>
                </span>
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Paste or type
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
