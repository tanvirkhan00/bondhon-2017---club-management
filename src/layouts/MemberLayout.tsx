import React from 'react';
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useClubData } from '../hooks/useClubData';
import { User, History, LogOut, ArrowLeft, ShieldCheck, Briefcase } from 'lucide-react';
import crestImage from '../assets/images/bondhon_club_crest_1793703027252.jpg';
import { WelcomePreloader } from '../components/WelcomePreloader';
import { NotificationCenter } from '../components/NotificationCenter';

export const MemberLayout: React.FC = () => {
  const { user, profile, canAccessAdmin, isViewer, signOut } = useAuth();
  const { myMemberRecord, logMemberActivity } = useClubData();
  const navigate = useNavigate();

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
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-[#F6F7FB] dark:bg-[#09101D] text-[#0F1B2E] dark:text-[#F3F6FC]">
      <WelcomePreloader />
      {/* Top Executive Navigation & Underline Tabs */}
      <header className="bg-white/95 dark:bg-[#0D1628]/95 backdrop-blur-md border-b border-[#DFE6F0] dark:border-[#233452] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14 sm:h-16 gap-2 sm:gap-4">
            {/* Left: Brand */}
            <Link to="/" className="flex items-center gap-2.5 group shrink-0">
              <img
                src={crestImage}
                alt="Bondhon 2017"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover ring-2 ring-[#D6AC62]/50"
              />
              <div className="hidden sm:block">
                <span className="font-extrabold text-[#0F1B33] dark:text-white text-sm block leading-tight tracking-tight">
                  Bondhon 2017
                </span>
                <span className="text-[10px] font-mono text-[#1D4ED8] dark:text-[#60A5FA] font-bold uppercase tracking-widest">
                  Shareholder Portal
                </span>
              </div>
            </Link>

            {/* Right: Member Identity & Actions */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="text-right min-w-0 hidden xs:block">
                <span className="text-xs font-bold text-[#0F1B33] dark:text-white block truncate max-w-[140px] sm:max-w-[240px]">
                  {myMemberRecord?.full_name || profile?.full_name || 'Member'}
                </span>
                <span className="text-[11px] font-mono text-[#4E5E78] dark:text-[#9BB0CD] block truncate">
                  {myMemberRecord?.member_code || 'Active'}
                  <span> · {myMemberRecord?.designation || 'Member'}</span>
                </span>
              </div>

              <NotificationCenter scope="member" />

              {canAccessAdmin && (
                <Link
                  to="/admin/dashboard"
                  className="hidden md:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0F1B33] dark:bg-[#1D4ED8] text-white rounded-xl hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#D6AC62]" />
                  <span>{isViewer ? 'Executive View' : 'Admin Console'}</span>
                </Link>
              )}

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Logout"
                className="flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-2.5 sm:px-3 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition-colors border border-rose-200/80 dark:border-rose-900/50 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>

          {/* Sleek Underline Tab Bar */}
          <div className="flex items-center gap-1 -mb-px overflow-x-auto">
            <NavLink
              to="/member/profile"
              end
              className={({ isActive }) =>
                `flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-[13px] font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-[#1D4ED8] text-[#1D4ED8] dark:border-[#60A5FA] dark:text-[#60A5FA]'
                    : 'border-transparent text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B33] dark:hover:text-white'
                }`
              }
            >
              <User className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Personal Profile</span>
            </NavLink>

            <NavLink
              to="/member/payment-history"
              className={({ isActive }) =>
                `flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-[13px] font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-[#1D4ED8] text-[#1D4ED8] dark:border-[#60A5FA] dark:text-[#60A5FA]'
                    : 'border-transparent text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B33] dark:hover:text-white'
                }`
              }
            >
              <History className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Payment History</span>
            </NavLink>

            <NavLink
              to="/member/projects"
              className={({ isActive }) =>
                `flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-[13px] font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-[#1D4ED8] text-[#1D4ED8] dark:border-[#60A5FA] dark:text-[#60A5FA]'
                    : 'border-transparent text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B33] dark:hover:text-white'
                }`
              }
            >
              <Briefcase className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Projects &amp; P&amp;L</span>
            </NavLink>

            <Link
              to="/"
              className="ml-auto text-xs font-medium text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B33] dark:hover:text-white py-2.5 sm:py-3 px-2 flex items-center gap-1 whitespace-nowrap shrink-0"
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
      <footer className="border-t border-[#DFE6F0] dark:border-[#233452] bg-white/60 dark:bg-[#0D1628]/70 py-4 text-center text-xs text-[#4E5E78] dark:text-[#9BB0CD]">
        <p>Bondhon 2017 Member Portal · Verified Financial Ledger · BDT (৳)</p>
      </footer>
    </div>
  );
};

