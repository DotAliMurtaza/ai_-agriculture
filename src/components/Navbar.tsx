import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppView } from '../types/agri';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  scanCount: number;
}

const PRIMARY_NAV: Array<{ id: AppView; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'scanner', label: 'Scanner' },
  { id: 'agribot', label: 'AgriBot' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'library', label: 'Library' },
];

const WORKSPACE_TABS: Array<{ id: AppView; label: string }> = [
  { id: 'scanner', label: 'AI Plant Scanner' },
  { id: 'agribot', label: 'AgriBot Chat' },
  { id: 'dashboard', label: 'Farm Dashboard' },
  { id: 'library', label: 'Knowledge Library' },
  { id: 'history', label: 'Scan History' },
  { id: 'settings', label: 'Profile & Settings' },
];

export function Navbar({ currentView, onNavigate, scanCount }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-white/85 dark:bg-[#060D09]/85 border-b border-emerald-950/10 dark:border-emerald-500/15 transition-colors">
      {/* Strict 3-Zone Top Bar Contract */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-display text-xl font-bold tracking-tight text-emerald-950 dark:text-emerald-50 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded"
        >
          VerdantAI
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium"
        >
          {PRIMARY_NAV.map((item) => {
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded ${
                  isActive
                    ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                    : 'text-slate-600 dark:text-emerald-100/70 hover:text-emerald-950 dark:hover:text-emerald-50'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute left-0 right-0 -bottom-0.5 h-0.5 bg-emerald-600 dark:bg-emerald-400 rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary CTA + mobile menu toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav(currentView === 'scanner' ? 'history' : 'scanner')}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold tracking-wide rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            {currentView === 'scanner' ? `Scan History (${scanCount})` : 'Start Plant Scan'}
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-emerald-950/15 dark:border-emerald-500/20 text-emerald-950 dark:text-emerald-50 hover:bg-emerald-500/10 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Workspace Sub-Navigation Strip (shown inside workspace views on desktop) */}
      {currentView !== 'home' && (
        <div className="hidden md:block border-t border-emerald-950/10 dark:border-emerald-500/10 bg-emerald-50/70 dark:bg-[#09150E]/90">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-11 flex items-center justify-between gap-4">
            <div className="flex items-center gap-1 overflow-x-auto">
              {WORKSPACE_TABS.map((tab) => {
                const active = currentView === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleNav(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-900/10 dark:border-emerald-400/25'
                        : 'text-slate-600 dark:text-emerald-100/65 hover:text-emerald-950 dark:hover:text-emerald-50'
                    }`}
                  >
                    {tab.label}
                    {tab.id === 'history' && scanCount > 0 ? ` (${scanCount})` : ''}
                  </button>
                );
              })}
            </div>
            <span className="text-xs font-mono tabular-nums text-emerald-800/70 dark:text-emerald-300/70 whitespace-nowrap shrink-0">
              Saved Scans: {scanCount}
            </span>
          </div>
        </div>
      )}

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#07110B] px-4 py-4 space-y-1">
          {[
            { id: 'home' as AppView, label: 'Home' },
            ...WORKSPACE_TABS,
          ].map((item) => {
            const active = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center justify-between cursor-pointer ${
                  active
                    ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 font-semibold'
                    : 'text-slate-700 dark:text-emerald-100/80 hover:bg-emerald-500/10'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'history' && (
                  <span className="font-mono text-xs tabular-nums">{scanCount}</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}
