import { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  Clock3,
  FileText,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import type { CompanyDatasetSummary } from '@/types/filings';

interface AppShellProps {
  summary: CompanyDatasetSummary | null;
  children: React.ReactNode;
}

interface NavItem {
  to: string;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
  badgeTone?: 'neutral' | 'warning';
}

export function AppShell({ summary, children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const criticalOrHighCount = summary
    ? summary.issues.filter((i) => i.severity === 'critical' || i.severity === 'high').length
    : undefined;

  const navItems: NavItem[] = [
    {
      to: '/',
      label: 'Company Overview',
      shortDesc: '1-minute executive story',
      icon: Building2,
    },
    {
      to: '/financials',
      label: 'Financial Performance',
      shortDesc: 'Normalized INR & trends',
      icon: BarChart3,
    },
    {
      to: '/timeline',
      label: 'Company Timeline',
      shortDesc: 'Chronological filings',
      icon: Clock3,
    },
    {
      to: '/data-quality',
      label: 'Data Quality',
      shortDesc: 'Anomalies & verification',
      icon: AlertTriangle,
      badge: criticalOrHighCount ? `${criticalOrHighCount} key` : summary?.issues.length,
      badgeTone: criticalOrHighCount ? 'warning' : 'neutral',
    },
    {
      to: '/filings',
      label: 'Filings Ledger',
      shortDesc: 'Complete raw explorer',
      icon: FileText,
      badge: summary?.inventory.totalRawRecords,
      badgeTone: 'neutral',
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-700 text-white shadow-sm">
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-sm font-bold tracking-tight text-slate-900">FileSure</span>
              <span className="text-[10px] font-medium uppercase tracking-wider text-blue-700">
                Intel
              </span>
            </div>
            <p className="text-[11px] text-slate-500">MCA Filing Intelligence</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="rounded-md p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Active company context */}
      {summary && (
        <div className="border-b border-slate-100 px-5 py-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Active Entity
          </p>
          <p className="mt-1 text-xs font-semibold leading-snug text-slate-900">
            {summary.inventory.company}
          </p>
          <p className="mt-1 inline-flex items-center rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200/70">
            Fictional sample data
          </p>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Primary navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `group flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm transition ${
                  isActive
                    ? 'bg-blue-50 font-semibold text-blue-800 ring-1 ring-inset ring-blue-100'
                    : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-blue-700' : 'text-slate-400 group-hover:text-slate-600'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="truncate">{item.label}</div>
                      <div
                        className={`truncate text-[11px] font-normal ${
                          isActive ? 'text-blue-700/80' : 'text-slate-400'
                        }`}
                      >
                        {item.shortDesc}
                      </div>
                    </div>
                  </div>
                  {item.badge !== undefined && (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                        item.badgeTone === 'warning'
                          ? 'bg-amber-100 text-amber-800'
                          : isActive
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer disclaimer */}
      <div className="border-t border-slate-200 px-5 py-3.5 text-[11px] leading-relaxed text-slate-500">
        <p className="font-medium text-slate-700">Deterministic analytics</p>
        <p className="mt-0.5">
          All INR figures normalized from raw JSON without modifying source records or using AI math.
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:block lg:h-screen lg:w-64 lg:shrink-0 lg:border-r lg:border-slate-200 lg:bg-white">
        {sidebarContent}
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-700 text-white">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">FileSure</p>
            <p className="truncate text-[11px] text-slate-500">
              {summary?.inventory.company ?? 'Tarangini Packaging'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
        >
          <Menu className="h-4.5 w-4.5" />
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="min-w-0 flex-1">
        {children}
      </main>
    </div>
  );
}
