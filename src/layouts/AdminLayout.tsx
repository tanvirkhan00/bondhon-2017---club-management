import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useAuth } from '../hooks/useAuth';
import {
  AdminRealtimeProvider,
  formatSecondsAgo,
  useAdminRealtime,
} from '../contexts/AdminRealtimeContext';
import { LiveToastStack } from '../components/admin/analytics/AnalyticsPrimitives';
import {
  LayoutDashboard,
  Users,
  CreditCard,
  History,
  BarChart3,
  Settings,
  LogOut,
  ExternalLink,
  ShieldCheck,
  Menu,
  X,
  UserCheck,
  AlertTriangle,
  PanelLeftClose,
  PanelLeftOpen,
  Landmark,
  MessageSquareShare,
  Trophy,
  Briefcase,
  ShieldAlert,
  WifiOff,
  RefreshCw,
} from 'lucide-react';
import crestImage from '../assets/images/bondhon_club_crest_1793703027252.jpg';
import { WelcomePreloader } from '../components/WelcomePreloader';
import { NotificationCenter } from '../components/NotificationCenter';

const SIDEBAR_COLLAPSED_KEY = 'bondhon_admin_sidebar_collapsed';

const LiveStatusBadge: React.FC = () => {
  const { status, secondsAgo } = useAdminRealtime();

  if (status === 'offline') {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium border whitespace-nowrap shrink-0"
        style={{
          backgroundColor: 'rgba(240, 106, 106, 0.12)',
          borderColor: 'rgba(240, 106, 106, 0.35)',
          color: '#F06A6A',
        }}
        title="Realtime connection offline"
      >
        <WifiOff className="w-3.5 h-3.5 shrink-0" />
        <span>Offline</span>
      </span>
    );
  }

  if (status === 'reconnecting') {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium border whitespace-nowrap shrink-0"
        style={{
          backgroundColor: 'rgba(229, 168, 75, 0.12)',
          borderColor: 'rgba(229, 168, 75, 0.35)',
          color: '#E5A84B',
        }}
        title="Reconnecting to live updates"
      >
        <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
        <span>Reconnecting</span>
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-[12px] font-medium border whitespace-nowrap shrink-0 tabular-nums"
      style={{
        backgroundColor: 'rgba(63, 185, 132, 0.12)',
        borderColor: 'rgba(63, 185, 132, 0.32)',
        color: '#3FB984',
      }}
      title="Connected to live updates"
    >
      <span className="relative flex w-2 h-2 shrink-0">
        <span className="adm-dot-ping absolute inline-flex h-full w-full rounded-full bg-[#3FB984]" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-[#3FB984]" />
      </span>
      <span>Live</span>
      <span className="hidden sm:inline text-[#9AA4B2] font-normal">
        · {formatSecondsAgo(secondsAgo)}
      </span>
    </span>
  );
};

const AdminShellInner: React.FC = () => {
  const { profile, isAdmin, isViewer, signOut } = useAuth();
  const { isTabVisible } = useAdminRealtime();
  const prefersReduced = useReducedMotion();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const navigate = useNavigate();
  const location = useLocation();

  const toggleCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  useEffect(() => {
    const prevScheme = document.documentElement.style.colorScheme;
    document.documentElement.style.colorScheme = 'dark';
    return () => {
      document.documentElement.style.colorScheme = prevScheme || 'light';
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const navGroups = [
    {
      title: 'Overview',
      items: [
        { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/admin/analytics', label: 'Standings & Charts', icon: Trophy },
      ],
    },
    {
      title: 'Operations',
      items: [
        { to: '/admin/members', label: 'Member Directory', icon: Users },
        { to: '/admin/payments', label: 'Monthly Dues', icon: CreditCard },
        { to: '/admin/fines', label: 'Fines Sheet', icon: AlertTriangle },
        { to: '/admin/notices', label: 'Notices & Groups', icon: MessageSquareShare },
      ],
    },
    {
      title: 'Treasury & Audit',
      items: [
        { to: '/admin/payment-history', label: 'Payment Ledger', icon: History },
        { to: '/admin/treasury', label: 'Bank & Expenses', icon: Landmark },
        { to: '/admin/projects', label: 'Projects & P&L', icon: Briefcase },
        { to: '/admin/reports', label: 'Financial Reports', icon: BarChart3 },
        { to: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldAlert },
        ...(isAdmin ? [{ to: '/admin/settings', label: 'Settings', icon: Settings }] : []),
      ],
    },
  ];

  const navItems = navGroups.flatMap((g) => g.items);
  const currentItem = navItems.find((item) => location.pathname === item.to);
  const pageTitle = currentItem
    ? currentItem.label
    : location.pathname.startsWith('/admin/members/')
    ? 'Member Profile & Ledger'
    : isViewer
    ? 'Executive Console'
    : 'Admin Console';

  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => {
    const collapsed = !isMobile && sidebarCollapsed;

    return (
      <div className="flex flex-col h-full bg-[#121419] text-[#EDEFF3] select-none">
        {/* Brand Header */}
        <div
          className={`h-16 flex items-center ${
            collapsed ? 'justify-center px-2.5' : 'justify-between px-4'
          } border-b border-[#2A2F3A] shrink-0`}
        >
          <Link to="/" onClick={() => setSidebarOpen(false)} className="flex items-center gap-3 min-w-0">
            <img
              src={crestImage}
              alt="Bondhon 2017 Crest"
              className="w-8 h-8 rounded-full object-cover ring-1 ring-[#D6AC62]/70 shrink-0"
            />
            {!collapsed && (
              <div className="min-w-0">
                <span className="font-semibold text-[#EDEFF3] text-[14px] block leading-tight truncate">
                  Bondhon 2017
                </span>
                <span className="text-[12px] text-[#D6AC62] font-medium block truncate">
                  {isViewer ? 'Executive View' : 'Admin Console'}
                </span>
              </div>
            )}
          </Link>

          {isMobile && (
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="text-[#9AA4B2] hover:text-[#EDEFF3] min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-[#1F232C] cursor-pointer"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Grouped Navigation Links with Gliding Active Highlight */}
        <nav className="flex-1 px-2.5 py-4 space-y-5 overflow-y-auto" aria-label="Admin navigation">
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              {!collapsed && (
                <div className="px-3 pb-1 text-[12px] font-medium text-[#9AA4B2]/80">
                  {group.title}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.to;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    title={collapsed ? item.label : undefined}
                    onClick={() => setSidebarOpen(false)}
                    className={`relative flex items-center ${
                      collapsed ? 'justify-center px-2' : 'gap-3 px-3'
                    } min-h-[44px] lg:min-h-[38px] rounded-xl text-[13px] font-medium transition-colors ${
                      isActive ? 'text-[#EDEFF3]' : 'text-[#9AA4B2] hover:text-[#EDEFF3]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId={isMobile ? 'admin-sidebar-active-mobile' : 'admin-sidebar-active'}
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-[#1F232C] border border-[#2A2F3A]"
                        aria-hidden="true"
                      />
                    )}
                    <Icon
                      className={`relative z-10 w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#5B8DEF]' : ''
                      }`}
                    />
                    {!collapsed && (
                      <span className="relative z-10 truncate whitespace-nowrap">{item.label}</span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Footer Shortcuts & Account */}
        <div className="p-2.5 border-t border-[#2A2F3A] space-y-2.5 shrink-0">
          {!collapsed ? (
            <div className="space-y-1 text-[13px]">
              <Link
                to="/member/profile"
                onClick={() => setSidebarOpen(false)}
                className="flex items-center justify-between px-3 min-h-[44px] lg:min-h-[36px] rounded-lg text-[#9AA4B2] hover:text-[#EDEFF3] hover:bg-[#1F232C] transition-colors"
              >
                <span className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#3DD6C6]" />
                  <span>Member Portal</span>
                </span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>

              <Link
                to="/"
                onClick={() => setSidebarOpen(false)}
                className="flex items-center justify-between px-3 min-h-[44px] lg:min-h-[36px] rounded-lg text-[#9AA4B2] hover:text-[#EDEFF3] hover:bg-[#1F232C] transition-colors"
              >
                <span>Public Website</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              <Link
                to="/member/profile"
                title="Member Portal"
                className="p-2 rounded-lg text-[#9AA4B2] hover:text-[#EDEFF3] hover:bg-[#1F232C] transition-colors"
              >
                <UserCheck className="w-4 h-4 text-[#3DD6C6]" />
              </Link>
              <Link
                to="/"
                title="Public Website"
                className="p-2 rounded-lg text-[#9AA4B2] hover:text-[#EDEFF3] hover:bg-[#1F232C] transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
              </Link>
            </div>
          )}

          <div
            className={`pt-2 border-t border-[#2A2F3A] flex items-center ${
              collapsed ? 'justify-center' : 'justify-between px-1.5'
            }`}
          >
            {!collapsed && (
              <div className="text-left overflow-hidden mr-2">
                <span className="text-[13px] font-semibold text-[#EDEFF3] block truncate">
                  {profile?.full_name || (isViewer ? 'Club President' : 'Admin')}
                </span>
                <span className="text-[12px] text-[#D6AC62]">
                  {isViewer ? 'President · Read-Only' : 'Administrator'}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#9AA4B2] hover:text-[#F06A6A] hover:bg-[#1F232C] transition-colors cursor-pointer"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={`dark admin-live-shell ${isTabVisible ? '' : 'adm-paused'}`}>
      <WelcomePreloader />
      <div className="min-h-screen flex bg-[#0E1014] text-[#EDEFF3]">
        {/* Mobile Sidebar Overlay & Slide-out Drawer */}
        <AnimatePresence>
          {sidebarOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-40 bg-black/65 backdrop-blur-[2px] lg:hidden"
                onClick={() => setSidebarOpen(false)}
              />
              <motion.aside
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="fixed top-0 bottom-0 left-0 z-50 w-[260px] max-w-[85vw] border-r border-[#2A2F3A] lg:hidden"
              >
                <SidebarContent isMobile />
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        {/* Desktop Sidebar slides in on load */}
        <motion.aside
          initial={prefersReduced ? false : { x: -24, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className={`hidden lg:flex lg:flex-col shrink-0 border-r border-[#2A2F3A] transition-[width] duration-200 ease-out sticky top-0 h-screen ${
            sidebarCollapsed ? 'w-[72px]' : 'w-[248px]'
          }`}
        >
          <SidebarContent />
        </motion.aside>

        {/* Main Column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Bar */}
          <header className="h-16 bg-[#121419]/95 backdrop-blur-md border-b border-[#2A2F3A] px-3 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden min-w-[44px] min-h-[44px] -ml-1.5 flex items-center justify-center rounded-lg text-[#EDEFF3] hover:bg-[#1F232C] cursor-pointer shrink-0"
                aria-label="Open sidebar"
              >
                <Menu className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={toggleCollapsed}
                className="hidden lg:inline-flex w-9 h-9 items-center justify-center rounded-lg text-[#9AA4B2] hover:text-[#EDEFF3] hover:bg-[#1F232C] transition-colors cursor-pointer"
                title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>

              <div className="flex items-center gap-2 text-[13px] text-[#9AA4B2] min-w-0">
                <span className="hidden sm:inline font-medium">
                  {isViewer ? 'Executive' : 'Admin'}
                </span>
                <span className="hidden sm:inline">/</span>
                <span className="font-semibold text-[#EDEFF3] text-[15px] sm:text-[16px] truncate">
                  {pageTitle}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <LiveStatusBadge />
              <NotificationCenter scope="admin" />

              {isViewer ? (
                <span className="hidden sm:inline-flex items-center gap-1.5 text-[12px] font-medium text-[#D6AC62] bg-[#171A21] border border-[#D6AC62]/30 px-2.5 py-1.5 rounded-lg whitespace-nowrap">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>Read-Only</span>
                </span>
              ) : (
                <span className="hidden md:inline-flex items-center gap-1.5 text-[12px] font-medium text-[#5B8DEF] whitespace-nowrap">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Admin</span>
                </span>
              )}
            </div>
          </header>

          {/* Viewport content */}
          <main className="flex-1 overflow-y-auto overflow-x-hidden min-w-0 p-3.5 sm:p-6">
            <div className="max-w-[1480px] mx-auto space-y-5 min-w-0">
              {isViewer && (
                <div className="rounded-xl bg-[#171A21] border border-[#D6AC62]/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <div className="flex items-center gap-2 text-[#EDEFF3] min-w-0">
                    <ShieldCheck className="w-4 h-4 text-[#D6AC62] shrink-0" />
                    <span className="leading-relaxed">
                      <strong className="text-[#D6AC62]">
                        Club President Executive View (Read-Only):
                      </strong>{' '}
                      Live audit access to club finances, dues, fines, and receipts. Editing and
                      deletion are disabled.
                    </span>
                  </div>
                  <Link
                    to="/member/profile"
                    className="text-[12px] font-semibold text-[#5B8DEF] hover:underline whitespace-nowrap shrink-0"
                  >
                    Switch to Member Profile →
                  </Link>
                </div>
              )}
              <Outlet />
            </div>
          </main>
        </div>
      </div>

      <LiveToastStack />
    </div>
  );
};

export const AdminLayout: React.FC = () => (
  <AdminRealtimeProvider>
    <AdminShellInner />
  </AdminRealtimeProvider>
);
