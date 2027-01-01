import React from 'react';
import { NavLink, Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { useAuth } from '../hooks/useAuth';
import { useClubData } from '../hooks/useClubData';
import { User, History, LogOut, ArrowLeft, ShieldCheck, Briefcase } from 'lucide-react';
import crestImage from '../assets/images/bondhon_club_crest_1793703027252.jpg';
import { WelcomePreloader } from '../components/WelcomePreloader';
import { NotificationCenter } from '../components/NotificationCenter';

const MEMBER_TABS = [
  { to: '/member/profile', label: 'Personal Profile', icon: User, end: true },
  { to: '/member/payment-history', label: 'Payment History', icon: History, end: false },
  { to: '/member/projects', label: 'Projects & P&L', icon: Briefcase, end: false },
];

export const MemberLayout: React.FC = () => {
  const { user, profile, canAccessAdmin, isViewer, signOut } = useAuth();
  const { myMemberRecord, logMemberActivity } = useClubData();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    const actorName = myMemberRecord?.full_name || profile?.full_name || user?.email || 'Member';
    const actorCode = myMemberRecord?.member_code || null;
    await logMemberActivity({
      actorUserId: user?.id || null,
      memberId: myMemberRecord?.id || null,
      memberCode: actorCode,
      memberName: actorName,
      eventType: 'member_logout',
      title: 'সদস্য পোর্টাল লগআউট',
      message: `${actorName}${actorCode ? ` (${actorCode})` : ''} সদস্য পোর্টাল থেকে লগআউট করেছেন।`,
    });
    await signOut();
    navigate('/login');
  };

  return (
    <div className="admin-live-shell dark min-h-screen flex flex-col overflow-x-hidden bg-[#0E1014] text-[#EDEFF3]">
      <WelcomePreloader />
      {/* Top Header & Gliding Tab Bar */}
      <header className="bg-[#121419]/95 backdrop-blur-md border-b border-[#2A2F3A] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-2 sm:gap-4">
            {/* Brand */}
            <Link to="/" className="flex items-center gap-2.5 group shrink-0 min-h-[44px]">
              <img
                src={crestImage}
                alt="Bondhon 2017"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover ring-2 ring-[#D6AC62]/55"
              />
              <div className="hidden sm:block">
                <span className="font-bold text-[#EDEFF3] text-sm block leading-tight tracking-tight group-hover:text-[#5B8DEF] transition-colors">
                  Bondhon 2017
                </span>
                <span className="text-xs font-mono text-[#D6AC62] font-medium block">
                  Shareholder Portal
                </span>
              </div>
            </Link>

            {/* Member Identity & Actions */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="text-right min-w-0 hidden sm:block">
                <span className="text-xs font-semibold text-[#EDEFF3] block truncate max-w-[180px] lg:max-w-[240px]">
                  {myMemberRecord?.full_name || profile?.full_name || 'Member'}
                </span>
                <span className="text-xs font-mono text-[#9AA4B2] block truncate">
                  {myMemberRecord?.member_code || 'Active'}
                  <span> · {myMemberRecord?.designation || 'Member'}</span>
                </span>
              </div>

              <NotificationCenter scope="member" />

              {canAccessAdmin && (
                <Link
                  to="/admin/dashboard"
                  className="hidden md:flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold bg-[#5B8DEF] hover:bg-[#4A7DE0] text-white rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#D6AC62]" />
                  <span>{isViewer ? 'Executive View' : 'Admin Console'}</span>
                </Link>
              )}

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Logout"
                className="flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-2.5 sm:px-3.5 text-xs font-semibold text-[#F06A6A] hover:bg-[#F06A6A]/10 rounded-xl transition-colors border border-[#F06A6A]/30 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>

          {/* Gliding Underline Tab Bar */}
          <div className="flex items-center gap-1 -mb-px overflow-x-auto">
            {MEMBER_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = tab.end
                ? location.pathname === tab.to
                : location.pathname.startsWith(tab.to);
              return (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  end={tab.end}
                  className={`relative flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 min-h-[44px] text-xs sm:text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-[#EDEFF3]'
                      : 'text-[#9AA4B2] hover:text-[#EDEFF3]'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#5B8DEF]' : ''}`} />
                  <span>{tab.label}</span>
                  {isActive && (
                    <motion.span
                      layoutId="member-layout-tab-underline"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#5B8DEF] rounded-t-full"
                      aria-hidden="true"
                    />
                  )}
                </NavLink>
              );
            })}

            <Link
              to="/"
              className="ml-auto text-xs font-medium text-[#9AA4B2] hover:text-[#EDEFF3] min-h-[44px] px-2.5 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              title="Public Website"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Public Site</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-7 min-w-0">
        <Outlet />
      </main>

      {/* Quiet Member Portal Footer */}
      <footer className="border-t border-[#2A2F3A] bg-[#121419] py-4 text-center text-xs text-[#9AA4B2]">
        <p>Bondhon 2017 Member Portal · Verified Financial Ledger · BDT (৳)</p>
      </footer>
    </div>
  );
};
