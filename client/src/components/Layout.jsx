import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Boxes,
  BriefcaseBusiness,
  Crown,
  House,
  Menu,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  ShoppingCart,
  LineChart,
  Settings,
  SquareKanban,
  Users,
  Wallet,
  X,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { LanguageToggle, useLocale } from '../context/LocaleContext.jsx';
import { api } from '../lib/api.js';

const LS_SIDEBAR = 'baseflow.sidebarCollapsed';

const menu = [
  ['/app/dashboard', House, 'Dashboard'],
  ['/app/new', Plus, 'New Business'],
  ['/app/projects', BriefcaseBusiness, 'Projects'],
  ['/app/tasks', SquareKanban, 'Tasks'],
  ['/app/finance', Wallet, 'Financial'],
  ['/app/resources', Users, 'Resources'],
  ['/app/operations', Boxes, 'Retail Operations'],
  ['/app/sales', ShoppingCart, 'Sales & Revenue'],
  ['/app/analytics', LineChart, 'Operational Dashboard'],
  ['/app/assistant', MessageCircle, 'AI Assistant'],
  ['/app/notifications', Bell, 'Notifications'],
  ['/app/settings', Settings, 'Settings'],
];

/** Default `Brand` for marketing/auth. Use `variant="sidebar"` inside the app shell only. */
export function Brand({ variant = 'default', collapsed = false, className = '' }) {
  const { t } = useLocale();
  const sidebar = variant === 'sidebar';
  const wrapperClass = [
    'shrink-0',
    sidebar && 'sidebar-brand',
    sidebar && collapsed && 'sidebar-brand-collapsed',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const link = (
    <Link to="/" className="brand shrink-0" aria-label={t('BizFlow home')}>
      <img src="/logo.svg" alt="" />
      <span className={sidebar && collapsed ? 'md:!hidden' : undefined}>
        Biz<span>Flow</span>
      </span>
    </Link>
  );

  if (!sidebar) return className ? <div className={className}>{link}</div> : link;
  return <div className={wrapperClass}>{link}</div>;
}

export default function Layout() {
  const { user, logout, token } = useAuth();
  const { isRtl, t } = useLocale();
  const visibleMenu = menu;
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem(LS_SIDEBAR) === 'true';
    } catch {
      return false;
    }
  });
  const navigate = useNavigate();

  useEffect(() => {
    api('/notifications', { token })
      .then((d) =>
        setUnread(d.notifications.filter((n) => !n.is_read).length)
      )
      .catch(() => {});
  }, [token]);

  function toggleSidebar() {
    setSidebarCollapsed((v) => {
      const next = !v;
      try {
        localStorage.setItem(LS_SIDEBAR, String(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  function goLogout() {
    logout();
    navigate('/login');
  }

  const asideWidth =
    'w-[226px] md:transition-[width] md:duration-200 md:ease-out ' +
    (sidebarCollapsed ? 'md:w-[72px]' : 'md:w-[226px]');

  const mainMargin =
    'min-w-0 transition-[margin] duration-200 ease-out md:transition-[margin] ' +
    (isRtl
      ? sidebarCollapsed
        ? 'md:mr-[72px]'
        : 'md:mr-[226px]'
      : sidebarCollapsed
        ? 'md:ml-[72px]'
        : 'md:ml-[226px]');

  return (
    <div className="min-h-screen bg-[#051127] text-white">
      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-30 bg-black/75 md:hidden"
        />
      )}
      <aside
        className={`fixed ${isRtl ? 'right-0 border-l' : 'left-0 border-r'} top-0 bottom-0 z-40 ${asideWidth} bg-[#041127] border-[#153157] flex flex-col p-4 transition-transform md:translate-x-0 ${open ? 'translate-x-0' : isRtl ? 'translate-x-full' : '-translate-x-full'} ${sidebarCollapsed ? 'md:px-2 md:py-4' : ''}`}
      >
        <div
          className={`mb-10 mt-1 flex items-center justify-between gap-2 ${sidebarCollapsed ? 'md:mb-8 md:flex-col md:justify-center md:gap-3 px-2' : 'px-2'}`}
        >
          <Brand variant="sidebar" collapsed={sidebarCollapsed} />
          <button
            type="button"
            className="hidden md:inline-flex items-center justify-center rounded-lg p-2 text-[#9ebce7] hover:bg-[#0b2550] hover:text-white transition shrink-0"
            onClick={toggleSidebar}
            aria-expanded={!sidebarCollapsed}
            aria-controls="app-sidebar-nav"
            title={t(sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar')}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen size={20} aria-hidden />
            ) : (
              <PanelLeftClose size={20} aria-hidden />
            )}
            <span className="sr-only">
              {t(sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar')}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="md:hidden"
            aria-label={t('Close menu')}
          >
            <X size={20} />
          </button>
        </div>
        <nav
          id="app-sidebar-nav"
          className="flex flex-col gap-2 flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar"
          aria-label={t('Main navigation')}
        >
          {visibleMenu.map(([path, Icon, label]) => (
            <NavLink
              key={path}
              to={path}
              onClick={() => setOpen(false)}
              title={t(label)}
              aria-label={t(label)}
              className={({ isActive }) =>
                [
                  'relative flex shrink-0 items-center gap-3 rounded-lg px-3 py-3 text-[13px] font-medium border border-transparent text-[#9ebce7] hover:bg-[#0b2550] transition',
                  sidebarCollapsed ? 'md:justify-center md:px-2' : '',
                  isActive ? 'nav-active' : '',
                ].join(' ')
              }
            >
              <Icon size={18} className="shrink-0" aria-hidden />
              <span
                className={
                  sidebarCollapsed
                    ? 'flex-1 max-md:flex-none md:sr-only'
                    : 'flex-1'
                }
              >
                {t(label)}
              </span>
              {label === 'Notifications' && unread > 0 && (
                <span
                  className={
                    sidebarCollapsed
                      ? 'absolute -top-0.5 -right-0.5 min-w-[1.125rem] h-[1.125rem] flex items-center justify-center rounded-full bg-rose-600 text-white text-[10px] px-0.5 md:right-1 md:top-1'
                      : 'rounded-full bg-rose-600 text-white text-xs px-1.5 py-0.5'
                  }
                >
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        {user?.plan === 'free' && (
          <>
            <Link
              to="/pricing"
              onClick={() => setOpen(false)}
              className={`panel-subtle border-orange-500/50 mb-4 p-3 text-xs ${sidebarCollapsed ? 'md:hidden' : ''}`}
            >
              <span className="flex items-center gap-2 text-orange-300 font-bold">
                <Crown size={16} /> {t('Upgrade to Premium')}
              </span>
              <span className="text-muted block mt-1">
                {t('Unlimited projects and more')}
              </span>
            </Link>
            {sidebarCollapsed && (
              <Link
                to="/pricing"
                onClick={() => setOpen(false)}
                title={t('Upgrade to Premium')}
                aria-label={t('Upgrade to Premium — view pricing')}
                className="mb-4 hidden md:flex items-center justify-center rounded-xl border border-orange-500/50 bg-gradient-to-br from-[#0d2246] to-[#091833] p-3 text-orange-300 hover:bg-[#0b2550] transition panel-subtle"
              >
                <Crown size={22} aria-hidden />
              </Link>
            )}
          </>
        )}
        <div
          className={`panel-subtle flex items-center gap-3 ${sidebarCollapsed ? 'p-2 md:justify-center md:flex-col md:gap-2' : 'p-3'}`}
        >
          <div className="rounded-full bg-blue-600 w-9 h-9 flex items-center justify-center font-bold shrink-0">
            {user?.name?.slice(0, 2).toUpperCase()}
          </div>
          <div
            className={
              sidebarCollapsed
                ? 'min-w-0 flex-1 max-md:block md:sr-only'
                : 'min-w-0 flex-1'
            }
          >
            <p className="font-semibold text-xs truncate">{user?.name}</p>
            <p className="text-muted text-[11px]">
              {t(user?.plan === 'premium' ? 'Premium' : 'Entrepreneur')}
            </p>
          </div>
          <button
            type="button"
            onClick={goLogout}
            title={t('Log out')}
            aria-label={t('Log out')}
            className="text-muted hover:text-white shrink-0"
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <div className={mainMargin}>
        <header className="sticky top-0 z-20 h-[74px] bg-[#06152e]/95 backdrop-blur-xl border-b border-[#15345f] px-4 md:px-7 flex items-center gap-4">
          <button
            type="button"
            className="md:hidden text-sky-300"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Menu />
          </button>
          <div className="hidden sm:flex items-center gap-3 rounded-xl bg-[#0a1d40] border border-[#1b3d72] text-[#7199cd] text-sm py-2.5 px-4 w-full max-w-[535px]">
            <Search size={19} />
            <span>{t('Search projects, locations, or business ideas...')}</span>
            <kbd className="ms-auto text-[10px] bg-[#122b54] px-2 py-1 rounded">
              Ctrl K
            </kbd>
          </div>
          <div className="ms-auto flex items-center gap-4">
            <LanguageToggle />
            <Link
              to="/app/notifications"
              aria-label={t('Notifications')}
              className="relative text-[#b1c9e9]"
            >
              <Bell size={21} />
              {unread > 0 && (
                <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-rose-500 border border-[#06152e]" />
              )}
            </Link>
            <div className="flex items-center gap-2 border-s border-[#173762] ps-4">
              <div className="rounded-full bg-gradient-to-br from-sky-400 to-blue-700 text-white h-9 w-9 flex items-center justify-center text-xs font-bold">
                {user?.name?.slice(0, 2).toUpperCase()}
              </div>
              <div className="hidden lg:block">
                <p className="font-bold text-xs">{user?.name}</p>
                <p className="text-[11px] text-muted">
                  {t(user?.plan === 'premium' ? 'Premium' : 'Free plan')}
                </p>
              </div>
            </div>
          </div>
        </header>
        <main className="p-4 md:p-7 lg:p-8 max-w-[1660px] mx-auto fade-in">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
