import { useState } from 'react';
import {
  Briefcase,
  CreditCard,
  Package,
  PhoneOff,
  Radio,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';

type FraudCategory = 'all' | 'calls' | 'banking' | 'online';

interface RealWorldFraud {
  id: string;
  category: Exclude<FraudCategory, 'all'>;
  categoryLabel: string;
  title: string;
  realWorldScenario: string;
  warningSigns: string[];
  howToStaySafe: string;
  Icon: typeof Package;
}

const CATEGORY_TABS: Array<{ id: FraudCategory; label: string }> = [
  { id: 'all', label: 'All Real-World Scams' },
  { id: 'calls', label: 'Calls & Impersonation' },
  { id: 'banking', label: 'Banking & UPI' },
  { id: 'online', label: 'Online & Investment' },
];

const REAL_WORLD_FRAUDS: RealWorldFraud[] = [
  {
    id: 'courier-customs-parcel',
    category: 'calls',
    categoryLabel: 'Calls & Impersonation',
    title: 'Fake Courier, Customs & Narcotics Parcel Scam',
    realWorldScenario:
      'An automated call claims a FedEx, DHL, or India Post parcel sent using your Aadhaar was seized with illegal drugs or expired passports, then transfers you to a fake "Mumbai Police" or "Narcotics" officer on WhatsApp or Skype video.',
    warningSigns: [
      'Claims your Aadhaar or phone number was linked to a parcel you never booked',
      'Transfers you directly from "courier support" to a uniformed officer on video call',
    ],
    howToStaySafe:
      'Hang up immediately. Real courier companies and Customs never transfer calls directly to police on WhatsApp or demand "clearance transfers."',
    Icon: Package,
  },
  {
    id: 'trai-sim-block',
    category: 'calls',
    categoryLabel: 'Calls & Impersonation',
    title: 'TRAI / SIM Disconnection & Fake KYC Warning',
    realWorldScenario:
      'A pre-recorded IVR call warns that your mobile number will be disconnected within 2 hours due to "illegal messages" or "unverified KYC" and tells you to press 9 to speak with a telecom or cyber officer.',
    warningSigns: [
      'Automated threat of urgent SIM shutdown within hours',
      'Pressuring you to share Aadhaar, PAN, or OTP over the phone to "keep your number active"',
    ],
    howToStaySafe:
      'TRAI never calls citizens to disconnect SIM cards. Check your connection only inside your telecom provider’s official app or customer care store.',
    Icon: Radio,
  },
  {
    id: 'ai-voice-family-emergency',
    category: 'calls',
    categoryLabel: 'Calls & Impersonation',
    title: 'AI Voice-Clone & "Family Member in Trouble" Call',
    realWorldScenario:
      'Scammers clone a child’s or relative’s voice from short social media clips and call parents in panic—claiming an accident, hospital emergency, or sudden police detention that needs immediate UPI money.',
    warningSigns: [
      'Crying or sirens in the background with urgent pleas not to inform other relatives',
      'Demanding instant transfer to a stranger’s UPI ID or bank account',
    ],
    howToStaySafe:
      'Disconnect the call and ring your family member back directly on their saved phone number. Set a simple private family code word for real emergencies.',
    Icon: PhoneOff,
  },
  {
    id: 'upi-collect-screen-share',
    category: 'banking',
    categoryLabel: 'Banking & UPI',
    title: 'UPI Collect, QR Refund & Screen-Share Fraud',
    realWorldScenario:
      'A fake buyer on a classifieds site or "bank refund agent" sends a QR code or UPI Collect request saying you must enter your UPI PIN to receive money—or asks you to install AnyDesk, QuickSupport, or TeamViewer.',
    warningSigns: [
      'Insisting you scan a QR code or type your UPI PIN just to receive a payment or refund',
      'Asking for a 9-digit screen-sharing code or remote access to "verify your bank app"',
    ],
    howToStaySafe:
      'You NEVER enter a UPI PIN or scan a QR code to receive money—entering a PIN always deducts money. Never install remote-access apps for strangers.',
    Icon: CreditCard,
  },
  {
    id: 'fake-trading-vip-groups',
    category: 'online',
    categoryLabel: 'Online & Investment',
    title: 'Fake WhatsApp Stock-Tip & Trading App Traps',
    realWorldScenario:
      'Victims are added to WhatsApp or Telegram "VIP Institutional Trading" groups showing fake 200%–300% IPO profits on a cloned app. One small early withdrawal builds trust before large savings are frozen behind fake "20% tax fees."',
    warningSigns: [
      'Guaranteed daily profits, exclusive IPO allotments, or deposits into random personal bank accounts',
      'Asking you to pay extra "withdrawal tax" before releasing your own money',
    ],
    howToStaySafe:
      'Check every broker and advisor on SEBI’s official website (sebi.gov.in). Real stock brokers never collect investment funds into unrelated personal accounts.',
    Icon: TrendingUp,
  },
  {
    id: 'part-time-task-apk-malware',
    category: 'online',
    categoryLabel: 'Online & Investment',
    title: 'Part-Time Task Jobs & Fake ".APK" Banking Malware',
    realWorldScenario:
      'WhatsApp messages promise ₹1,500–₹5,000/day for liking videos or rating hotels before locking payouts behind prepaid "VIP tasks"—or fake electricity/challan/bank KYC texts send a malicious .apk file to install.',
    warningSigns: [
      'Asking you to deposit money first to unlock higher job commissions',
      'Sending an installable .apk app file over WhatsApp or SMS instead of Google Play Store',
    ],
    howToStaySafe:
      'Legitimate employers never ask you to deposit money to receive salary. Never install .apk files shared via chat—they silently forward your bank OTPs.',
    Icon: Briefcase,
  },
];

export function FraudAwarenessSection() {
  const [selectedCategory, setSelectedCategory] =
    useState<FraudCategory>('all');

  const visibleFrauds =
    selectedCategory === 'all'
      ? REAL_WORLD_FRAUDS
      : REAL_WORLD_FRAUDS.filter((item) => item.category === selectedCategory);

  const countForCategory = (cat: FraudCategory) =>
    cat === 'all'
      ? REAL_WORLD_FRAUDS.length
      : REAL_WORLD_FRAUDS.filter((item) => item.category === cat).length;

  return (
    <section
      id="more-frauds-awareness"
      aria-labelledby="more-frauds-heading"
      className="scroll-mt-24"
    >
      {/* Header + Category Filter */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-bold text-[var(--text-secondary)]">
            Real-World Fraud Awareness · Stay Alert Beyond Digital Arrest
          </p>
          <h2
            id="more-frauds-heading"
            className="font-display mt-2 text-3xl font-extrabold text-[var(--text-primary)] sm:text-4xl"
          >
            More Real-World Frauds to Watch Out For
          </h2>
          <p className="mt-2.5 text-base leading-relaxed text-[var(--text-secondary)]">
            Fraudsters often combine digital arrest scripts with other everyday
            scams targeting Indian families. Knowing these real-world traps
            helps you spot danger before sharing money, OTPs, or access to your
            phone.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter real-world frauds by category"
          className="flex flex-wrap gap-1.5 rounded-2xl bg-[var(--bg-subtle)] p-1.5"
        >
          {CATEGORY_TABS.map((tab) => {
            const active = selectedCategory === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setSelectedCategory(tab.id)}
                className={`inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-bold transition-colors ${
                  active
                    ? 'bg-[var(--brand-orange)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label} ({countForCategory(tab.id)})
              </button>
            );
          })}
        </div>
      </div>

      {/* Real-World Fraud Cards */}
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        {visibleFrauds.map((fraud) => {
          const Icon = fraud.Icon;
          return (
            <article
              key={fraud.id}
              className="flex flex-col justify-between rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
            >
              <div>
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-orange)]/15 text-[var(--text-primary)]">
                    <Icon className="h-5 w-5 text-[var(--brand-orange)]" aria-hidden="true" />
                  </div>
                  <p className="text-xs font-bold text-[var(--text-secondary)]">
                    {fraud.categoryLabel}
                  </p>
                </div>

                <h3 className="font-display mt-3.5 text-xl font-extrabold text-[var(--text-primary)]">
                  {fraud.title}
                </h3>

                <div className="mt-3">
                  <p className="text-xs font-bold text-[var(--text-secondary)]">
                    How it happens in real life
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {fraud.realWorldScenario}
                  </p>
                </div>

                <div className="mt-4">
                  <p className="text-xs font-bold text-[var(--text-secondary)]">
                    Red flags to notice
                  </p>
                  <ul className="mt-1.5 space-y-1.5 text-sm leading-relaxed text-[var(--text-primary)]">
                    {fraud.warningSigns.map((sign) => (
                      <li key={sign} className="flex items-start gap-2">
                        <span
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand-orange)]"
                          aria-hidden="true"
                        />
                        <span>{sign}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-5 rounded-2xl border-l-4 border-[var(--status-success)] bg-[var(--bg-milk)] p-4">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--status-success)]">
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>How to stay safe</span>
                </div>
                <p className="mt-1 text-sm font-medium leading-relaxed text-[var(--text-primary)]">
                  {fraud.howToStaySafe}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      {/* Golden Rule Reminder Strip */}
      <div className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <p className="text-sm font-medium leading-relaxed text-[var(--text-primary)]">
          <strong className="font-extrabold">Golden rule for every scam:</strong>{' '}
          Any stranger who creates panic, demands secrecy from your family, asks
          for a UPI PIN/OTP to &ldquo;receive&rdquo; funds, or pressures you to
          install a screen-sharing app or <code className="font-mono text-xs">.apk</code> file is trying to defraud you.
          Pause, hang up, call a trusted family member, and report financial
          fraud immediately on <strong>1930</strong> or{' '}
          <strong>cybercrime.gov.in</strong>.
        </p>
      </div>
    </section>
  );
}
