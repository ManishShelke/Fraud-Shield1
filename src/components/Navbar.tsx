import { useState } from 'react';
import { Menu, PhoneCall, X } from 'lucide-react';

export type AppView = 'home' | 'audio' | 'vision' | 'text' | 'help';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
}

const NAV_ITEMS: Array<{ view: AppView; label: string }> = [
  { view: 'home', label: 'Home' },
  { view: 'audio', label: 'Audio Guard' },
  { view: 'vision', label: 'Vision Guard' },
  { view: 'text', label: 'Text Check' },
];

export function Navbar({ activeView, onNavigate }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelect = (view: AppView) => {
    setMobileMenuOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-milk)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:gap-8 lg:px-8">
        {/* Zone 1: Single-element editorial wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleSelect('home');
          }}
          className="font-display shrink-0 whitespace-nowrap text-2xl font-extrabold tracking-tight text-[var(--text-primary)]"
          aria-label="FraudShield AI Home"
        >
          fraudshield<span className="text-[var(--brand-orange)]">.</span>
        </a>

        {/* Zone 2: 4 clean single-line navigation links */}
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.view;
            return (
              <a
                key={item.view}
                href={item.view === 'home' ? '/' : `/${item.view}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleSelect(item.view);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`shrink-0 whitespace-nowrap py-2 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'border-b-2 border-[var(--brand-orange)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action (immediate Emergency Shield access) */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => handleSelect('help')}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--brand-orange)] px-4 py-2.5 text-sm font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--brand-orange-hover)]"
          >
            <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>I Need Help Now</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] md:hidden"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation-drawer"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Accessible mobile menu */}
      {mobileMenuOpen && (
        <nav
          id="mobile-navigation-drawer"
          aria-label="Mobile navigation"
          className="border-t border-[var(--border-subtle)] bg-[var(--bg-milk)] px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.view;
              return (
                <a
                  key={item.view}
                  href={item.view === 'home' ? '/' : `/${item.view}`}
                  onClick={(e) => {
                    e.preventDefault();
                    handleSelect(item.view);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-[44px] items-center rounded-xl px-4 text-base font-semibold ${
                    isActive
                      ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
