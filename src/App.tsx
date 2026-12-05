import { useEffect, useState } from 'react';
import { EmergencyShield } from './components/EmergencyShield';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { HomeSections } from './components/HomeSections';
import { Navbar, type AppView } from './components/Navbar';
import { SafetyCheck, type SafetyTab } from './components/SafetyCheck';

function getViewFromPathname(pathname: string): AppView {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/audio') return 'audio';
  if (clean === '/vision') return 'vision';
  if (clean === '/text') return 'text';
  if (clean === '/help') return 'help';
  return 'home';
}

function getPathnameForView(view: AppView): string {
  return view === 'home' ? '/' : `/${view}`;
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>(() =>
    typeof window !== 'undefined'
      ? getViewFromPathname(window.location.pathname)
      : 'home',
  );
  const [safetyTab, setSafetyTab] = useState<SafetyTab>(() => {
    if (typeof window === 'undefined') return 'audio';
    const initial = getViewFromPathname(window.location.pathname);
    if (initial === 'vision' || initial === 'text' || initial === 'audio') {
      return initial;
    }
    return 'audio';
  });

  useEffect(() => {
    const onPopState = () => {
      const next = getViewFromPathname(window.location.pathname);
      setActiveView(next);
      if (next === 'audio' || next === 'vision' || next === 'text') {
        setSafetyTab(next);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = (view: AppView) => {
    setActiveView(view);
    if (view === 'audio' || view === 'vision' || view === 'text') {
      setSafetyTab(view);
    }
    const targetPath = getPathnameForView(view);
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ view }, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartCheckOnHome = () => {
    const el = document.getElementById('safety-check');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectToolFromHero = (tool: SafetyTab) => {
    setSafetyTab(tool);
    const el = document.getElementById('safety-check');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-milk)] text-[var(--text-primary)]">
      <Navbar activeView={activeView} onNavigate={navigateTo} />

      <main className="flex-1">
        {activeView === 'help' ? (
          <EmergencyShield onBackToCheck={() => navigateTo('home')} />
        ) : activeView === 'home' ? (
          <>
            <Hero
              onStartCheck={handleStartCheckOnHome}
              onOpenHelp={() => navigateTo('help')}
              onSelectTool={handleSelectToolFromHero}
            />
            <SafetyCheck
              activeTab={safetyTab}
              onTabChange={setSafetyTab}
              onOpenEmergencyShield={() => navigateTo('help')}
            />
            <HomeSections onOpenHelp={() => navigateTo('help')} />
          </>
        ) : (
          <div className="py-6 sm:py-8">
            <div className="mx-auto max-w-6xl px-4 pb-2 sm:px-6 lg:px-8">
              <p className="text-xs font-bold text-[var(--text-secondary)]">
                FraudShield AI · Digital arrest safety check
              </p>
              <h1
                className="font-display mt-1 font-extrabold tracking-tight text-[var(--text-primary)]"
                style={{ fontSize: 'clamp(1.9rem, 3.4vw, 2.75rem)', lineHeight: 1.1 }}
              >
                {activeView === 'audio'
                  ? 'Audio Guard — Check a suspicious call recording'
                  : activeView === 'vision'
                    ? 'Vision Guard — Check a screenshot, document, or video'
                    : 'Text Check — Describe what the caller said'}
              </h1>
            </div>
            <SafetyCheck
              activeTab={safetyTab}
              onTabChange={(nextTab) => {
                setSafetyTab(nextTab);
                navigateTo(nextTab);
              }}
              onOpenEmergencyShield={() => navigateTo('help')}
            />
          </div>
        )}
      </main>

      <Footer onNavigate={navigateTo} />
    </div>
  );
}
