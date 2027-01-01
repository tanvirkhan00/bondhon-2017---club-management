import React, { useState, useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../hooks/useAuth';
import { Menu, X, LogIn, ShieldCheck, User as UserIcon, LogOut, MapPin } from 'lucide-react';
import crestImage from '../assets/images/bondhon_club_crest_1793703027252.jpg';
import { WebsiteWelcomePreloader } from '../components/WebsiteWelcomePreloader';

export const PublicLayout: React.FC = () => {
  const { isAuthenticated, canAccessAdmin, isViewer, signOut } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const navLinks = isAuthenticated
    ? [
        { to: '/', label: 'Home' },
        { to: '/members', label: 'Member Directory' },
        { to: '/constitution', label: 'গঠনতন্ত্র' },
      ]
    : [];

  return (
    <div className="admin-live-shell dark min-h-screen flex flex-col overflow-x-hidden bg-[#0E1014] text-[#EDEFF3]">
      <WebsiteWelcomePreloader />
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-[#121419]/92 backdrop-blur-md border-b border-[#2A2F3A] print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 sm:gap-8 h-16">
            {/* Brand Wordmark */}
            <Link
              to="/"
              className="flex items-center gap-2.5 text-left focus:outline-hidden group shrink-0 min-h-[44px]"
            >
              <div className="w-9 h-9 rounded-full overflow-hidden ring-2 ring-[#D6AC62]/55 shrink-0 bg-[#171A21] transition-transform duration-200 group-hover:scale-105">
                <img
                  src={crestImage}
                  alt="Bondhon 2017 Official Logo"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <span className="text-base sm:text-lg font-bold tracking-tight text-[#EDEFF3] whitespace-nowrap shrink-0 group-hover:text-[#5B8DEF] transition-colors">
                Bondhon 2017
              </span>
            </Link>

            {/* Authenticated Navigation Links with Gliding Highlight */}
            {navLinks.length > 0 && (
              <nav className="hidden md:flex items-center gap-1 text-sm font-medium" aria-label="Public navigation">
                {navLinks.map((link) => {
                  const isActive =
                    link.to === '/'
                      ? location.pathname === '/'
                      : location.pathname.startsWith(link.to);
                  return (
                    <NavLink
                      key={link.to}
                      to={link.to}
                      end={link.to === '/'}
                      className={`relative px-3.5 py-2 min-h-[40px] flex items-center rounded-xl text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isActive ? 'text-[#EDEFF3]' : 'text-[#9AA4B2] hover:text-[#EDEFF3]'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="public-nav-active"
                          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-[#1F232C] border border-[#2A2F3A]"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{link.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            )}

            {/* Auth Primary Action & Mobile Drawer Trigger */}
            <div className="flex items-center gap-2.5 shrink-0">
              {isAuthenticated ? (
                <>
                  <div className="hidden sm:flex items-center gap-2">
                    <Link
                      to={canAccessAdmin ? '/admin/dashboard' : '/member/profile'}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-semibold rounded-xl bg-[#5B8DEF] hover:bg-[#4A7DE0] text-white transition-colors whitespace-nowrap"
                    >
                      {canAccessAdmin ? (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>{isViewer ? 'Executive View' : 'Admin Dashboard'}</span>
                        </>
                      ) : (
                        <>
                          <UserIcon className="w-3.5 h-3.5" />
                          <span>My Portal</span>
                        </>
                      )}
                    </Link>

                    <button
                      type="button"
                      onClick={() => signOut()}
                      title="Logout"
                      aria-label="Logout"
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9AA4B2] hover:text-[#F06A6A] hover:bg-[#F06A6A]/10 border border-transparent hover:border-[#F06A6A]/25 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen((prev) => !prev)}
                    className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#EDEFF3] hover:bg-[#1F232C] border border-transparent hover:border-[#2A2F3A] transition-colors cursor-pointer"
                    aria-label="Toggle navigation menu"
                    aria-expanded={mobileMenuOpen}
                  >
                    {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-[#5B8DEF] hover:bg-[#4A7DE0] rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Member Login</span>
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Drawer (Authenticated only) */}
        <AnimatePresence>
          {isAuthenticated && mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="md:hidden overflow-hidden border-t border-[#2A2F3A] bg-[#121419]"
            >
              <div className="px-4 py-3 space-y-1">
                {navLinks.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.to === '/'}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center min-h-[44px] px-3.5 rounded-xl text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#1F232C] text-[#5B8DEF] border border-[#2A2F3A]'
                          : 'text-[#9AA4B2] hover:text-[#EDEFF3] hover:bg-[#171A21]'
                      }`
                    }
                  >
                    {link.label}
                  </NavLink>
                ))}

                <div className="pt-2.5 mt-2 border-t border-[#2A2F3A] flex flex-col gap-2">
                  <Link
                    to={canAccessAdmin ? '/admin/dashboard' : '/member/profile'}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-2 min-h-[44px] px-4 text-xs font-semibold text-white bg-[#5B8DEF] hover:bg-[#4A7DE0] rounded-xl"
                  >
                    {canAccessAdmin ? <ShieldCheck className="w-4 h-4" /> : <UserIcon className="w-4 h-4" />}
                    <span>{canAccessAdmin ? (isViewer ? 'Executive View' : 'Admin Dashboard') : 'My Member Portal'}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      signOut();
                    }}
                    className="min-h-[44px] px-4 text-xs font-semibold text-[#F06A6A] bg-[#F06A6A]/10 border border-[#F06A6A]/25 rounded-xl cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Main Public Viewport */}
      <main className="flex-1 min-w-0 bg-[#0E1014]">
        <Outlet />
      </main>

      {/* Footer */}
      {isAuthenticated ? (
        <footer className="bg-[#121419] text-[#9AA4B2] border-t border-[#2A2F3A] py-12 print:hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-[#2A2F3A]">
              <div className="md:col-span-5 space-y-3.5">
                <div className="flex items-center gap-3">
                  <img
                    src={crestImage}
                    alt="Bondhon 2017 Crest"
                    className="w-10 h-10 rounded-full object-cover ring-2 ring-[#D6AC62]/60"
                    referrerPolicy="no-referrer"
                  />
                  <div>
                    <span className="text-base font-bold text-[#EDEFF3] block leading-tight">
                      Bondhon 2017
                    </span>
                    <span className="text-xs text-[#D6AC62] font-medium">
                      বন্ধুত্ব সমবায় সমিতি · এস.এস.সি ব্যাচ ২০১৭
                    </span>
                  </div>
                </div>
                <p className="text-xs text-[#9AA4B2] max-w-md leading-relaxed">
                  চরচান্দা খাসমহল বাজার ভিত্তিক একটি নিবন্ধিত যৌথ সঞ্চয় ও সামাজিক কল্যাণমূলক সমবায় সংগঠন। স্থাপিত: ০১/০৪/২০২৪ ইং।
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-[#9AA4B2]">
                  <span>মাসিক কিস্তি: <strong className="text-[#EDEFF3]">৳৫০০ / শেয়ার</strong></span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#D6AC62]" />
                    চরচান্দা খাসমহল বাজার
                  </span>
                </div>
              </div>

              <div className="md:col-span-2 sm:col-span-6">
                <h3 className="text-xs font-semibold text-[#D6AC62] uppercase tracking-wider mb-3">
                  Navigation
                </h3>
                <ul className="space-y-2 text-xs">
                  <li><Link to="/" className="hover:text-[#EDEFF3] transition-colors">Home</Link></li>
                  <li><Link to="/members" className="hover:text-[#EDEFF3] transition-colors">Member Directory</Link></li>
                  <li><Link to="/member/projects" className="hover:text-[#EDEFF3] transition-colors">Our Projects</Link></li>
                  <li><Link to="/constitution" className="hover:text-[#EDEFF3] transition-colors">গঠনতন্ত্র (Constitution)</Link></li>
                </ul>
              </div>

              <div className="md:col-span-2 sm:col-span-6">
                <h3 className="text-xs font-semibold text-[#D6AC62] uppercase tracking-wider mb-3">
                  Portals
                </h3>
                <ul className="space-y-2 text-xs">
                  <li><Link to="/member/profile" className="hover:text-[#EDEFF3] transition-colors">Personal Profile</Link></li>
                  <li><Link to="/member/payment-history" className="hover:text-[#EDEFF3] transition-colors">Payment Ledger</Link></li>
                  <li><Link to="/admin/dashboard" className="hover:text-[#EDEFF3] transition-colors">Admin Console</Link></li>
                </ul>
              </div>

              <div className="md:col-span-3 space-y-2 text-xs">
                <h3 className="text-xs font-semibold text-[#D6AC62] uppercase tracking-wider mb-3">
                  Treasury &amp; Bank
                </h3>
                <p className="text-[#EDEFF3] font-semibold">Sonali Bank PLC</p>
                <p className="font-mono text-[#EDEFF3]">A/C: 2102201027292</p>
                <p className="text-[#9AA4B2]">Bhedarganj Branch, Shariatpur</p>
                <p className="text-[#9AA4B2] font-mono pt-1">Treasurer: 01959948542</p>
              </div>
            </div>

            <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#9AA4B2]">
              <p>© {new Date().getFullYear()} Bondhon 2017 · বন্ধুত্ব সমবায় সমিতি। সর্বস্বত্ব সংরক্ষিত।</p>
              <p className="font-mono text-xs text-[#9AA4B2]">
                Batch SSC 2017 · Cooperative Ledger Platform
              </p>
            </div>
          </div>
        </footer>
      ) : (
        <footer className="border-t border-[#2A2F3A] bg-[#121419] py-5 print:hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#9AA4B2]">
            <span>© {new Date().getFullYear()} Bondhon 2017 · বন্ধুত্ব সমবায় সমিতি</span>
            <div className="flex items-center gap-4">
              <Link
                to="/constitution"
                className="font-semibold text-[#5B8DEF] hover:underline min-h-[36px] inline-flex items-center"
              >
                গঠনতন্ত্র (Constitution)
              </Link>
              <span className="font-mono text-xs">Private Member Workspace</span>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
};
