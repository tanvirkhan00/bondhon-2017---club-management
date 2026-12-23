import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../hooks/useAuth';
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
} from 'lucide-react';
import crestImage from '../assets/images/bondhon_club_crest_1793703027252.jpg';
import { WelcomePreloader } from '../components/WelcomePreloader';
import { NotificationCenter } from '../components/NotificationCenter';

const SIDEBAR_COLLAPSED_KEY = 'bondhon_admin_sidebar_collapsed';

export const AdminLayout: React.FC = () => {
  const { profile, isAdmin, isViewer, signOut } = useAuth();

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
      <div className="flex flex-col h-full bg-[#0F1B33] dark:bg-[#0C1528] text-slate-200 select-none">
        {/* Sidebar Brand Header */}
        <div
          className={`h-16 flex items-center ${
            collapsed ? 'justify-center px-3' : 'justify-between px-5'
          } border-b border-[#18294A] dark:border-[#233452] shrink-0`}
        >
          <Link to="/" className="flex items-center gap-3 min-w-0">
            <img
              src={crestImage}
              alt="Bondhon 2017 Crest"
              className="w-8 h-8 rounded-full object-cover ring-2 ring-[#D6AC62]/60 shrink-0"
            />
            {!collapsed && (
              <div className="min-w-0">
                <span className="font-bold text-white text-sm block leading-tight truncate">
                  Bondhon 2017
                </span>
                <span className="text-[11px] text-[#D6AC62] font-medium block truncate">
                  {isViewer ? 'Executive View' : 'Admin Console'}
                </span>
              </div>
            )}
          </Link>

          {isMobile && (
            <button
              onClick={() => setSidebarOpen(false)}
              className="text-slate-400 hover:text-white min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-[#18294A] cursor-pointer"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Grouped Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              {!collapsed && (
                <div className="px-3 pb-1 text-[11px] font-semibold text-slate-400/80">
                  {group.title}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    title={collapsed ? item.label : undefined}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center ${
                        collapsed ? 'justify-center px-2.5' : 'gap-3 px-3.5'
                      } py-2.5 rounded-xl text-xs sm:text-[13px] font-medium transition-all ${
                        isActive
                          ? 'bg-[#1D4ED8] text-white shadow-[0_4px_14px_-4px_rgba(29,78,216,0.55)] font-semibold'
                          : 'text-slate-300/85 hover:text-white hover:bg-[#18294A]'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Footer Shortcuts & Admin Account */}
        <div className="p-3 border-t border-[#18294A] dark:border-[#233452] space-y-3 shrink-0">
          {!collapsed ? (
            <div className="space-y-1 text-xs">
              <Link
                to="/member/profile"
                onClick={() => setSidebarOpen(false)}
                className="flex items-center justify-between px-3 py-2 rounded-lg text-slate-300/85 hover:text-white hover:bg-[#18294A] transition-colors"
              >
                <span className="flex items-center gap-2">
                  <UserCheck className="w-3.5 h-3.5 text-[#60A5FA]" />
                  <span>Member Portal</span>
                </span>
                <ExternalLink className="w-3 h-3 text-slate-400" />
              </Link>

              <Link
                to="/"
                onClick={() => setSidebarOpen(false)}
                className="flex items-center justify-between px-3 py-2 rounded-lg text-slate-300/85 hover:text-white hover:bg-[#18294A] transition-colors"
              >
                <span>Public Website</span>
                <ExternalLink className="w-3 h-3 text-slate-400" />
              </Link>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              <Link
                to="/member/profile"
                title="Member Portal"
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-[#18294A] transition-colors"
              >
                <UserCheck className="w-4 h-4 text-[#60A5FA]" />
              </Link>
              <Link
                to="/"
                title="Public Website"
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-[#18294A] transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
              </Link>
            </div>
          )}

          <div
            className={`pt-2.5 border-t border-[#18294A] dark:border-[#233452] flex items-center ${
              collapsed ? 'justify-center' : 'justify-between px-1'
            }`}
          >
            {!collapsed && (
              <div className="text-left overflow-hidden mr-2">
                <span className="text-xs font-semibold text-white block truncate">
                  {profile?.full_name || (isViewer ? 'Club President' : 'Admin')}
                </span>
                <span className="text-[10px] text-[#D6AC62] font-mono">
                  {isViewer ? 'President · View Only' : 'Administrator'}
                </span>
              </div>
            )}

            <button
              onClick={handleLogout}
              className="p-2 rounded-lg text-slate-300 hover:text-rose-300 hover:bg-[#18294A] transition-colors cursor-pointer"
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
    <div className="dark">
      <WelcomePreloader />
      <div className="min-h-screen flex bg-[#F6F7FB] dark:bg-[#09101D] text-[#0F1B2E] dark:text-[#F3F6FC]">
        {/* Mobile Sidebar Overlay & Slide-out Drawer */}
        <AnimatePresence>
          {sidebarOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-40 bg-[#09101D]/70 backdrop-blur-[2px] lg:hidden"
                onClick={() => setSidebarOpen(false)}
              />
              <motion.aside
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="fixed top-0 bottom-0 left-0 z-50 w-[260px] lg:hidden shadow-2xl"
              >
                <SidebarContent isMobile />
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        {/* Desktop Sidebar (Smooth collapsible 260px / 76px) */}
        <aside
          className={`hidden lg:flex lg:flex-col shrink-0 border-r border-[#18294A] dark:border-[#233452] transition-[width] duration-200 ease-out sticky top-0 h-screen ${
            sidebarCollapsed ? 'w-[76px]' : 'w-[260px]'
          }`}
        >
          <SidebarContent />
        </aside>

        {/* Main Column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top bar header */}
          <header className="h-14 sm:h-16 bg-white/95 dark:bg-[#0D172B]/95 backdrop-blur-md border-b border-[#DFE6F0] dark:border-[#233452] px-3 sm:px-6 flex items-center justify-between gap-3 sm:gap-4 sticky top-0 z-30">
            <div className="flex items-center gap-2 min-w-0">
              {/* Mobile Hamburger */}
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden min-w-[44px] min-h-[44px] -ml-1.5 flex items-center justify-center rounded-lg text-[#0F1B2E] dark:text-slate-200 hover:bg-[#EFF3F9] dark:hover:bg-[#17243C] cursor-pointer shrink-0"
                aria-label="Open sidebar"
              >
                <Menu className="w-5 h-5" />
              </button>

              {/* Desktop Collapse Toggle */}
              <button
                type="button"
                onClick={toggleCollapsed}
                className="hidden lg:inline-flex p-2 rounded-lg text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B2E] dark:hover:text-white hover:bg-[#EFF3F9] dark:hover:bg-[#17243C] transition-colors cursor-pointer"
                title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>

              <div className="flex items-center gap-2 text-xs text-[#4E5E78] dark:text-[#9BB0CD] min-w-0">
                <span className="hidden sm:inline font-medium">
                  {isViewer ? 'Executive' : 'Admin'}
                </span>
                <span className="hidden sm:inline">/</span>
                <span className="font-bold text-[#0F1B2E] dark:text-[#F3F6FC] text-sm sm:text-base truncate">
                  {pageTitle}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <NotificationCenter scope="admin" />

              {isViewer ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#D6AC62] bg-[#17243C] border border-[#D6AC62]/30 px-2.5 py-1.5 rounded-lg whitespace-nowrap">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Executive Viewer · Read-Only</span>
                  <span className="sm:hidden">View Only</span>
                </span>
              ) : (
                <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] px-2 whitespace-nowrap">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Admin Access</span>
                </span>
              )}
            </div>
          </header>

          {/* Viewport content */}
          <main className="flex-1 overflow-y-auto overflow-x-hidden min-w-0 p-3.5 sm:p-6 lg:p-8">
            <div className="max-w-[1440px] mx-auto space-y-5 min-w-0">
              {isViewer && (
                <div className="rounded-xl bg-[#111B2E] border border-[#D6AC62]/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-slate-200 min-w-0">
                    <ShieldCheck className="w-4 h-4 text-[#D6AC62] shrink-0" />
                    <span className="leading-relaxed">
                      <strong className="text-[#F0C56E]">Club President Executive View (Read-Only):</strong>{' '}
                      Live audit access to club finances, dues, fines, and receipts. Editing and deletion are disabled.
                    </span>
                  </div>
                  <Link
                    to="/member/profile"
                    className="text-[11px] font-semibold text-[#60A5FA] hover:underline whitespace-nowrap shrink-0"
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
    </div>
  );
};
