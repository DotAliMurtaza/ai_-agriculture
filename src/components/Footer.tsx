import type { AppView } from '../types/agri';

interface FooterProps {
  onNavigate: (view: AppView) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const go = (view: AppView) => {
    onNavigate(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="border-t border-emerald-950/10 dark:border-emerald-500/15 bg-emerald-50/40 dark:bg-[#050B07] text-slate-600 dark:text-emerald-100/70 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-2 space-y-3">
          <div className="font-display text-lg font-bold text-emerald-950 dark:text-emerald-50">
            VerdantAI
          </div>
          <p className="text-sm leading-relaxed max-w-md text-slate-600 dark:text-emerald-100/65">
            AI Smart Agriculture System built for precision crop scouting, early plant disease diagnostics, and practical agronomic guidance.
          </p>
        </div>

        <div className="space-y-2.5">
          <div className="text-xs font-semibold tracking-wide text-emerald-900 dark:text-emerald-200">
            Diagnostics & Intelligence
          </div>
          <ul className="space-y-2 text-sm">
            <li>
              <button type="button" onClick={() => go('scanner')} className="hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors cursor-pointer">
                AI Plant Scanner
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go('agribot')} className="hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors cursor-pointer">
                AgriBot Assistant
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go('dashboard')} className="hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors cursor-pointer">
                Farm Dashboard
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go('history')} className="hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors cursor-pointer">
                Scan History
              </button>
            </li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <div className="text-xs font-semibold tracking-wide text-emerald-900 dark:text-emerald-200">
            Agronomy & Account
          </div>
          <ul className="space-y-2 text-sm">
            <li>
              <button type="button" onClick={() => go('library')} className="hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors cursor-pointer">
                Plant & Disease Library
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go('settings')} className="hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors cursor-pointer">
                User Profile & Settings
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-emerald-950/10 dark:border-emerald-500/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-emerald-100/50">
          <span>VerdantAI Smart Agriculture Platform</span>
          <span>Visual AI diagnostics support field decisions and do not replace certified laboratory pathology.</span>
        </div>
      </div>
    </footer>
  );
}
