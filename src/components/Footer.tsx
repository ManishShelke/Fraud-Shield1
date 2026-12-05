import { ExternalLink, PhoneCall } from 'lucide-react';
import { OFFICIAL_RESOURCES } from '../lib/safety-guidance';
import type { AppView } from './Navbar';

interface FooterProps {
  onNavigate: (view: AppView) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="mt-16 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-display text-2xl font-extrabold text-[var(--text-primary)]">
              fraudshield<span className="text-[var(--brand-orange)]">.</span>
            </p>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-[var(--text-secondary)]">
              Spot the scam. Stop the threat. Independent digital arrest safety
              tool built for PromptWars x Quad Bengaluru (Fraud Shield
              Challenge).
            </p>
            <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              FraudShield AI is an independent educational and protective
              application, not an official police, CBI, or government service.
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              Safety Tools
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              {(
                [
                  ['home', 'Home'],
                  ['audio', 'Audio Guard'],
                  ['vision', 'Vision Guard'],
                  ['text', 'Text Check'],
                  ['help', 'Emergency Shield'],
                ] as Array<[AppView, string]>
              ).map(([view, label]) => (
                <li key={view}>
                  <a
                    href={view === 'home' ? '/' : `/${view}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(view);
                    }}
                    className="inline-block py-1 font-medium hover:text-[var(--text-primary)] hover:underline"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              Official Indian Cybercrime Resources
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[var(--text-secondary)]">
              <li>
                <a
                  href={OFFICIAL_RESOURCES.helplineTelHref}
                  className="inline-flex items-center gap-2 font-semibold text-[var(--text-primary)] hover:underline"
                >
                  <PhoneCall className="h-4 w-4 text-[var(--brand-orange)]" aria-hidden="true" />
                  <span>Helpline 1930 — Financial Cyber Fraud</span>
                </a>
              </li>
              <li>
                <a
                  href={OFFICIAL_RESOURCES.cybercrimePortalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] hover:underline"
                >
                  <span>National Cyber Crime Reporting Portal</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href={OFFICIAL_RESOURCES.mhaAdvisoryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] hover:underline"
                >
                  <span>Ministry of Home Affairs Digital Arrest Advisory</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-secondary)]">
          <p>
            Privacy disclosure: FraudShield AI does not store your audio,
            images, videos, or text in any application database. Submitted
            content is transmitted securely to our server and processed by
            Google Gemini API solely to return your safety assessment.
          </p>
        </div>
      </div>
    </footer>
  );
}
