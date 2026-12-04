import React from 'react';
import {
  CalendarCheck,
  Home,
  LogIn,
  LogOut,
  MapPin,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Sun,
  Zap,
} from 'lucide-react';
import { UserProfile } from '../types';
import { AppRoutePath } from '../utils/authValidation';

export type AppView = 'discover' | 'my-bookings' | 'admin';

export interface UserLocationTelemetry {
  lat: number;
  lng: number;
  label: string;
  accuracyMeters?: number;
  source?: 'gps' | 'watch' | 'pin' | 'search' | 'default';
}

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onNavigateRoute: (route: AppRoutePath) => void;
  currentUser: UserProfile | null;
  onOpenAuth: () => void;
  onLogout: () => Promise<void>;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  isSidebarOpen?: boolean;
  onToggleSidebar?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  onNavigate,
  onNavigateRoute = () => {},
  currentUser,
  onOpenAuth,
  onLogout = async () => {},
  theme = 'light',
  onToggleTheme = () => {},
  isSidebarOpen = true,
  onToggleSidebar = () => {},
}) => {
  const isAdmin = currentUser?.role === 'admin';

  const navItems: Array<{
    id: AppView;
    route: AppRoutePath;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'discover', route: '/discover', label: 'Find Chargers', icon: MapPin },
    { id: 'my-bookings', route: '/bookings', label: 'My Bookings', icon: CalendarCheck },
  ];

  if (isAdmin) {
    navItems.push({
      id: 'admin',
      route: '/admin',
      label: 'Admin Panel',
      icon: ShieldCheck,
    });
  }

  return (
    <>
      {/* FLOATING OPEN SIDE TAB BUTTON (SHOWN ON DESKTOP WHEN SIDE TAB IS HIDDEN) */}
      {!isSidebarOpen && (
        <button
          type="button"
          data-testid="open-sidebar-btn"
          onClick={onToggleSidebar}
          aria-label="Open side tab"
          title="Open side tab"
          className="hidden md:inline-flex fixed top-4 left-4 z-30 items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-emerald-500 shadow-md text-xs font-semibold transition-all cursor-pointer"
        >
          <PanelLeftOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>Open Side Tab</span>
        </button>
      )}

      {/* COLLAPSIBLE LEFT SIDEBAR (OPEN / HIDE SIDE TAB) */}
      <aside
        aria-label="Desktop Sidebar Navigation"
        data-testid="desktop-sidebar"
        className={`hidden md:flex md:flex-col md:fixed md:inset-y-0 md:left-0 md:w-64 md:z-30 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 select-none transition-transform duration-200 ${
          isSidebarOpen ? 'md:translate-x-0' : 'md:-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className="flex items-center gap-2 text-left cursor-pointer min-w-0"
          >
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Zap className="w-4 h-4" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              Charge<span className="text-emerald-600 dark:text-emerald-400">Spot</span>
            </span>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-lime-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" />
              )}
            </button>

            <button
              type="button"
              data-testid="hide-sidebar-btn"
              onClick={onToggleSidebar}
              aria-label="Hide side tab"
              title="Hide side tab"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-5 space-y-1.5" aria-label="Primary Navigation">
          <div className="px-3 pb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            Workspace
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-semibold rounded-xl transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800/80">
            <button
              type="button"
              onClick={() => onNavigateRoute('/')}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-semibold rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4 shrink-0" />
              <span>Public Home</span>
            </button>
          </div>
        </nav>

        {/* Bottom User Profile & Sign Out Controls */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          {currentUser ? (
            <>
              <button
                type="button"
                onClick={onOpenAuth}
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-800 text-left hover:border-emerald-500/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {currentUser.displayName}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-bold uppercase rounded ${
                      currentUser.role === 'admin'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {currentUser.role}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {currentUser.email}
                </div>
              </button>

              <button
                type="button"
                onClick={onLogout}
                className="w-full py-2 px-3 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-900/60 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onNavigateRoute('/login')}
              className="w-full py-2.5 px-4 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </aside>

      {/* MOBILE TOP BAR */}
      <header className="md:hidden sticky top-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('discover')}
          className="flex items-center gap-2 text-left cursor-pointer"
        >
          <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
            <Zap className="w-3.5 h-3.5" />
          </div>
          <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
            Charge<span className="text-emerald-600 dark:text-emerald-400">Spot</span>
          </span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-lime-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" />
            )}
          </button>

          {currentUser ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-800 text-white cursor-pointer"
            >
              <span className="truncate max-w-[90px]">
                {currentUser.displayName.split(' ')[0]}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigateRoute('/login')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </header>

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-around px-2"
        aria-label="Mobile Navigation"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center flex-1 py-1 text-[11px] font-semibold cursor-pointer ${
                isActive
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span>{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onNavigateRoute('/')}
          className="flex flex-col items-center justify-center flex-1 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 cursor-pointer"
        >
          <Home className="w-4 h-4 mb-0.5" />
          <span>Home</span>
        </button>
      </nav>
    </>
  );
};
