import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../../hooks/useAuth';
import { useClubData } from '../../hooks/useClubData';
import { PageTransition } from '../../components/ui/MotionPrimitives';
import { markWelcomePreloaderPending } from '../../components/WelcomePreloader';
import {
  LoginLottieStage,
  AnimatedLoginButton,
  LoginAuthState,
} from '../../components/LoginLottieStage';
import {
  Lock,
  Mail,
  AlertCircle,
  UserCheck,
  ShieldCheck,
  Eye,
  EyeOff,
  CheckCircle2,
  KeyRound,
  ArrowLeft,
  Loader2,
  ChevronDown,
  RefreshCw,
} from 'lucide-react';
import crestImage from '../../assets/images/bondhon_club_crest_1793703027252.jpg';

const REMEMBER_STORAGE_KEY = 'bondhon_remembered_login';

interface RememberedLoginPrefs {
  role: 'member' | 'admin';
  email: string;
  memberId?: string;
}

export const Login: React.FC = () => {
  const {
    signInWithPassword,
    memberSignIn,
    resetPassword,
    resendConfirmationEmail,
    updatePassword,
    clearPasswordRecovery,
    isPasswordRecovery,
    user,
    role: activeRole,
  } = useAuth();
  const { publicMembers, members, logMemberActivity } = useClubData();
  const navigate = useNavigate();
  const pendingEmailLinkTypeRef = useRef<'signup' | 'invite' | 'magiclink' | 'code' | null>(null);

  const [loginRole, setLoginRole] = useState<'member' | 'admin'>('member');
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [authState, setAuthState] = useState<LoginAuthState>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [inputGuardNotice, setInputGuardNotice] = useState<string | null>(null);

  // Resend Confirmation Email state (for unconfirmed accounts)
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendFeedback, setResendFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Smooth inline switch between Sign In, Password Reset Request, and Password Recovery Set-New-Password
  const [formView, setFormView] = useState<'login' | 'reset' | 'recovery'>(() =>
    isPasswordRecovery ? 'recovery' : 'login'
  );
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // New Password state (when returning from Password Reset email link)
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [recoveryFeedback, setRecoveryFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Restore remembered login preference (email, role, and member selection only; never passwords)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(REMEMBER_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as RememberedLoginPrefs;
      if (parsed.email) {
        setEmail(parsed.email.replace(/\s+/g, '').toLowerCase());
        setRememberMe(true);
      }
      if (parsed.role === 'member' || parsed.role === 'admin') {
        setLoginRole(parsed.role);
      }
      if (parsed.memberId) {
        setSelectedMemberId(parsed.memberId);
      }
    } catch {
      // Ignore malformed storage
    }
  }, []);

  // Sync recovery state when Supabase fires PASSWORD_RECOVERY after link redirect
  useEffect(() => {
    if (isPasswordRecovery) {
      setFormView('recovery');
      setRecoveryFeedback(null);
      setErrorMessage(null);
      setUnconfirmedEmail(null);
    }
  }, [isPasswordRecovery]);

  // Cooldown countdown for Resend Confirmation button
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  // Handle redirect status/errors from Gmail confirmation, invite, or reset links
  useEffect(() => {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const searchParams = new URLSearchParams(window.location.search);
    const errDesc = hashParams.get('error_description') || searchParams.get('error_description');
    const errCode = hashParams.get('error_code') || searchParams.get('error_code');
    const linkType = (hashParams.get('type') || searchParams.get('type') || '').toLowerCase();
    const authCode = searchParams.get('code');

    if (errDesc || errCode) {
      const lower = `${errCode || ''} ${errDesc || ''}`.toLowerCase();
      if (lower.includes('expired') || lower.includes('otp_expired')) {
        setAuthState('error');
        setErrorMessage(
          'ইমেইল ভেরিফিকেশন বা রিসেট লিংকটির মেয়াদ শেষ হয়ে গেছে। আপনার Gmail লিখে নিচের লগইন বা ফরগট পাসওয়ার্ড থেকে নতুন লিংক পাঠান।'
        );
      } else {
        setAuthState('error');
        setErrorMessage(errDesc || 'লিংকটি যাচাই করা যায়নি। অনুগ্রহ করে নতুন করে চেষ্টা করুন।');
      }
      window.history.replaceState(null, '', window.location.pathname);
    } else if (linkType === 'recovery') {
      setFormView('recovery');
      setRecoveryFeedback(null);
      setErrorMessage(null);
    } else if (linkType === 'signup' || linkType === 'email' || linkType === 'invite') {
      pendingEmailLinkTypeRef.current = linkType === 'invite' ? 'invite' : 'signup';
      setInfoMessage(
        linkType === 'invite'
          ? 'আপনার আমন্ত্রণ যাচাই হয়েছে! এখন আপনার নাম, ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।'
          : 'আপনার ইমেইল সফলভাবে কনফার্ম হয়েছে! এখন নাম, ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।'
      );
      window.history.replaceState(null, '', window.location.pathname);
    } else if (authCode) {
      pendingEmailLinkTypeRef.current = 'code';
      setInfoMessage('আপনার ইমেইল লিংক যাচাই সম্পন্ন হয়েছে! লগইন করতে আপনার তথ্য দিন।');
    }
  }, []);

  // If a brand-new member landed back from an email confirmation / invite link and Supabase auto-signed them in, notify Admin once
  useEffect(() => {
    const linkType = pendingEmailLinkTypeRef.current;
    if (!user || !linkType || isPasswordRecovery) return;

    const sessionFlag = `bondhon_login_notified:${user.id}`;
    if (sessionStorage.getItem(sessionFlag)) return;
    sessionStorage.setItem(sessionFlag, '1');
    pendingEmailLinkTypeRef.current = null;

    if (activeRole === 'admin') {
      markWelcomePreloaderPending();
      navigate('/admin/dashboard');
      return;
    }

    const userEmail = (user.email || '').toLowerCase().trim();
    const matchedFull = members.find(
      (m) => m.auth_user_id === user.id || (userEmail && m.email?.toLowerCase().trim() === userEmail)
    );
    const matchedPub = publicMembers.find((p) => matchedFull && p.id === matchedFull.id);
    const memberName =
      matchedFull?.full_name ||
      matchedPub?.full_name ||
      String(userEmail.split('@')[0] || 'Member');
    const memberCode = matchedFull?.member_code || matchedPub?.member_code || null;

    logMemberActivity({
      actorUserId: user.id,
      memberId: matchedFull?.id || matchedPub?.id || null,
      memberCode,
      memberName,
      audience: 'admin',
      eventType: 'member_login',
      title: linkType === 'invite' ? 'নতুন সদস্য আমন্ত্রণ গ্রহণ ও লগইন' : 'নতুন সদস্য ইমেইল ভেরিফাই ও লগইন',
      message: `${memberName}${memberCode ? ` (${memberCode})` : ''} ইমেইল ভেরিফিকেশন সম্পন্ন করে প্রথমবার পোর্টালে প্রবেশ করেছেন।`,
    }).finally(() => {
      markWelcomePreloaderPending();
      navigate(activeRole === 'viewer' ? '/admin/dashboard' : '/member/profile');
    });
  }, [user, activeRole, isPasswordRecovery, members, publicMembers, logMemberActivity, navigate]);

  const persistRememberPreference = (
    role: 'member' | 'admin',
    userEmail: string,
    memberId?: string
  ) => {
    try {
      if (rememberMe) {
        const payload: RememberedLoginPrefs = {
          role,
          email: userEmail,
          memberId: role === 'member' ? memberId : undefined,
        };
        localStorage.setItem(REMEMBER_STORAGE_KEY, JSON.stringify(payload));
      } else {
        localStorage.removeItem(REMEMBER_STORAGE_KEY);
      }
    } catch {
      // Ignore storage failures
    }
  };

  const handleRestrictedKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const isSpace = e.key === ' ' || e.code === 'Space' || e.key === 'Spacebar';
    const isUppercase = e.key.length === 1 && /^[A-Z]$/.test(e.key);
    const capsLockActive = Boolean(e.getModifierState?.('CapsLock'));

    if (isSpace) {
      e.preventDefault();
      setInputGuardNotice('ইমেইলে কোনো স্পেস (Space) ব্যবহার করা যাবে না।');
      return;
    }

    if (isUppercase) {
      e.preventDefault();
      setInputGuardNotice(
        capsLockActive
          ? 'Caps Lock চালু আছে! ইমেইলে বড় হাতের অক্ষর (Capital Letter) দেওয়া যাবে না — Caps Lock বন্ধ করুন।'
          : 'ইমেইলে বড় হাতের অক্ষর (Capital Letter) দেওয়া যাবে না — অনুগ্রহ করে ছোট হাতের অক্ষর (a-z) দিন।'
      );
    }
  };

  const sanitizeNoUpperNoSpace = (rawValue: string): string => {
    const hasSpace = /\s/.test(rawValue);
    const hasUpper = /[A-Z]/.test(rawValue);

    if (hasSpace || hasUpper) {
      if (hasSpace && hasUpper) {
        setInputGuardNotice('ইমেইলে বড় হাতের অক্ষর (Capital Letter) ও স্পেস অনুমোদিত নয় — শুধু ছোট হাতের অক্ষর ও সংখ্যা দিন।');
      } else if (hasSpace) {
        setInputGuardNotice('ইমেইলে কোনো স্পেস (Space) ব্যবহার করা যাবে না।');
      } else {
        setInputGuardNotice('ইমেইলে বড় হাতের অক্ষর (Capital Letter) দেওয়া যাবে না — ছোট হাতের অক্ষর (a-z) ব্যবহার করুন।');
      }
      return rawValue.replace(/[\sA-Z]/g, '');
    }

    return rawValue;
  };

  const handleMemberLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);
    setUnconfirmedEmail(null);
    setResendFeedback(null);

    if (/[\sA-Z]/.test(email)) {
      setAuthState('error');
      setErrorMessage('ইমেইলে বড় হাতের অক্ষর (Capital Letter) বা স্পেস ব্যবহার করা যাবে না।');
      return;
    }

    if (!selectedMemberId) {
      setAuthState('error');
      setErrorMessage('অনুগ্রহ করে তালিকা থেকে আপনার নাম নির্বাচন করুন।');
      return;
    }

    const chosenPub = publicMembers.find((m) => m.id === selectedMemberId);
    const chosenFull = members.find(
      (m) => m.id === selectedMemberId || m.member_code === chosenPub?.member_code
    );

    if (!chosenPub && !chosenFull) {
      setAuthState('error');
      setErrorMessage('সঠিক সদস্য নির্বাচন করুন।');
      return;
    }

    const memberName = chosenFull?.full_name || chosenPub?.full_name || 'Member';
    const memberCode = chosenFull?.member_code || chosenPub?.member_code || '';
    const trimmedEmail = email.replace(/[\sA-Z]/g, '');

    setLoading(true);
    setAuthState('loading');
    const res = await memberSignIn({
      memberId: chosenFull?.id || chosenPub?.id || selectedMemberId,
      memberCode,
      memberName,
      localMemberEmail: chosenFull?.email || null,
      email: trimmedEmail,
      password,
    });
    setLoading(false);

    if (res.success) {
      persistRememberPreference('member', trimmedEmail, selectedMemberId);
      setAuthState('success');
      if (res.user?.id) {
        sessionStorage.setItem(`bondhon_login_notified:${res.user.id}`, '1');
      }
      if (res.role !== 'admin') {
        await logMemberActivity({
          actorUserId: res.user?.id || null,
          memberId: chosenFull?.id || chosenPub?.id || selectedMemberId,
          memberCode,
          memberName,
          audience: 'admin',
          eventType: 'member_login',
          title: res.isFirstActivation ? 'সদস্য পোর্টাল প্রথমবার চালু' : 'সদস্য পোর্টালে লগইন',
          message: res.isFirstActivation
            ? `${memberName} (${memberCode}) ডিফল্ট পাসওয়ার্ড দিয়ে প্রথমবার পোর্টালে লগইন করেছেন।`
            : `${memberName} (${memberCode}) সদস্য পোর্টালে লগইন করেছেন।`,
        });
      }

      markWelcomePreloaderPending();
      const targetPath =
        res.role === 'admin' || res.role === 'viewer'
          ? '/admin/dashboard'
          : '/member/profile';
      setTimeout(() => navigate(targetPath), 650);
    } else {
      setAuthState('error');
      setErrorMessage(res.error || 'নাম, ইমেইল বা পাসওয়ার্ড সঠিক নয়।');
      if (res.needsEmailConfirmation && res.unconfirmedEmail) {
        setUnconfirmedEmail(res.unconfirmedEmail);
      }
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);
    setUnconfirmedEmail(null);
    setResendFeedback(null);

    if (/[\sA-Z]/.test(email)) {
      setAuthState('error');
      setErrorMessage('ইমেইলে বড় হাতের অক্ষর (Capital Letter) বা স্পেস ব্যবহার করা যাবে না।');
      return;
    }

    const trimmedEmail = email.replace(/[\sA-Z]/g, '');

    setLoading(true);
    setAuthState('loading');

    const res = await signInWithPassword(trimmedEmail, password);
    setLoading(false);

    const userEmail = trimmedEmail.toLowerCase();
    if (res.success) {
      persistRememberPreference('admin', trimmedEmail);
      setAuthState('success');
      if (res.user?.id) {
        sessionStorage.setItem(`bondhon_login_notified:${res.user.id}`, '1');
      }
      if (res.role !== 'admin') {
        const matchedFull = members.find(
          (m) =>
            (res.user?.id && m.auth_user_id === res.user.id) ||
            (m.email && m.email.toLowerCase().trim() === userEmail)
        );
        const matchedPub = publicMembers.find((p) => matchedFull && p.id === matchedFull.id);
        const memberName =
          matchedFull?.full_name ||
          matchedPub?.full_name ||
          String(userEmail.split('@')[0] || 'Member');
        const memberCode = matchedFull?.member_code || matchedPub?.member_code || null;

        await logMemberActivity({
          actorUserId: res.user?.id || null,
          memberId: matchedFull?.id || matchedPub?.id || null,
          memberCode,
          memberName,
          audience: 'admin',
          eventType: 'member_login',
          title: 'সদস্য পোর্টালে লগইন',
          message: `${memberName}${memberCode ? ` (${memberCode})` : ''} পোর্টালে লগইন করেছেন।`,
        });
      }
      markWelcomePreloaderPending();
      const targetPath =
        res.role === 'admin' || res.role === 'viewer'
          ? '/admin/dashboard'
          : '/member/profile';
      setTimeout(() => navigate(targetPath), 650);
    } else {
      setAuthState('error');
      setErrorMessage(res.error || 'ভুল ইমেইল বা পাসওয়ার্ড। পুনরায় চেষ্টা করুন।');
      if (res.needsEmailConfirmation && res.unconfirmedEmail) {
        setUnconfirmedEmail(res.unconfirmedEmail);
      }
    }
  };

  const handleResendConfirmation = async () => {
    const targetEmail = unconfirmedEmail || email.trim();
    if (!targetEmail || resendingEmail || resendCooldown > 0) return;

    setResendingEmail(true);
    setResendFeedback(null);
    const res = await resendConfirmationEmail(targetEmail);
    setResendingEmail(false);

    if (res.success) {
      setResendFeedback({
        type: 'success',
        text: res.message || 'কনফার্মেশন মেইল আবার পাঠানো হয়েছে। Gmail চেক করুন।',
      });
      setResendCooldown(60);
    } else {
      setResendFeedback({
        type: 'error',
        text: res.error || 'কনফার্মেশন মেইল পাঠানো যায়নি।',
      });
    }
  };

  const openResetView = () => {
    setResetFeedback(null);
    setInputGuardNotice(null);
    setResetEmail(email.replace(/[\sA-Z]/g, ''));
    setFormView('reset');
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetFeedback(null);

    if (/[\sA-Z]/.test(resetEmail)) {
      setResetFeedback({
        type: 'error',
        text: 'ইমেইলে বড় হাতের অক্ষর (Capital Letter) বা স্পেস ব্যবহার করা যাবে না।',
      });
      return;
    }

    setResetLoading(true);

    const res = await resetPassword(resetEmail.replace(/[\sA-Z]/g, ''));
    setResetLoading(false);

    if (res.success) {
      setResetFeedback({
        type: 'success',
        text: res.message || 'পাসওয়ার্ড রিসেট লিঙ্ক আপনার ইমেইলে পাঠানো হয়েছে।',
      });
    } else {
      setResetFeedback({
        type: 'error',
        text: res.error || 'পাসওয়ার্ড রিসেট করতে ব্যর্থ হয়েছে।',
      });
    }
  };

  const handleCompletePasswordRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryFeedback(null);

    if (newPassword.length < 8) {
      setRecoveryFeedback({
        type: 'error',
        text: 'নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।',
      });
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setRecoveryFeedback({
        type: 'error',
        text: 'দুটি পাসওয়ার্ড এক হয়নি। অনুগ্রহ করে একই পাসওয়ার্ড লিখুন।',
      });
      return;
    }

    setRecoveryLoading(true);
    const res = await updatePassword(newPassword);
    setRecoveryLoading(false);

    if (res.success) {
      const recoveryEmail = (user?.email || '').toLowerCase();
      const matchedMember = members.find(
        (m) => m.email?.toLowerCase().trim() === recoveryEmail || m.auth_user_id === user?.id
      );

      if (matchedMember) {
        await logMemberActivity({
          actorUserId: user?.id || null,
          memberId: matchedMember.id,
          memberCode: matchedMember.member_code,
          memberName: matchedMember.full_name,
          eventType: 'password_changed',
          title: 'পাসওয়ার্ড রিসেট সম্পন্ন',
          message: `${matchedMember.full_name} (${matchedMember.member_code}) ইমেইল রিকভারি লিংকের মাধ্যমে নতুন পাসওয়ার্ড সেট করেছেন।`,
        });
      }

      setRecoveryFeedback({
        type: 'success',
        text: 'আপনার নতুন পাসওয়ার্ড সফলভাবে সেট হয়েছে! পোর্টালে প্রবেশ করছেন...',
      });

      markWelcomePreloaderPending();
      const targetPath =
        res.role === 'admin' || res.role === 'viewer'
          ? '/admin/dashboard'
          : '/member/profile';
      setTimeout(() => navigate(targetPath), 950);
    } else {
      setRecoveryFeedback({
        type: 'error',
        text: res.error || 'পাসওয়ার্ড আপডেট করা যায়নি। আবার চেষ্টা করুন।',
      });
    }
  };

  const inputBaseClass =
    'w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm bg-[#0E1014] border border-[#2A2F3A] rounded-xl text-[#EDEFF3] placeholder:text-[#9AA4B2]/70 transition-all duration-150 focus:outline-hidden focus:bg-[#121419] focus:border-[#5B8DEF] focus:ring-3 focus:ring-[#5B8DEF]/15';

  return (
    <PageTransition className="min-h-[calc(100vh-4rem)] flex items-center justify-center py-6 sm:py-10 px-3 sm:px-6 lg:px-8 bg-[#0E1014]">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 bg-[#171A21] border border-[#2A2F3A] rounded-3xl overflow-hidden shadow-[0_24px_60px_-22px_rgba(0,0,0,0.65)]">
        {/* Left Section: LottieFiles Animation Showcase & Bondhon 2017 Brand Identity */}
        <div className="lg:col-span-6 bg-gradient-to-br from-[#121419] via-[#171A21] to-[#0E1014] text-[#EDEFF3] p-5 sm:p-7 lg:p-9 flex flex-col justify-between relative overflow-hidden border-b lg:border-b-0 lg:border-r border-[#2A2F3A]">
          {/* Subtle architectural grid lines */}
          <svg
            aria-hidden="true"
            className="absolute inset-0 w-full h-full opacity-[0.045] pointer-events-none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <pattern id="bondhon-login-grid" width="36" height="36" patternUnits="userSpaceOnUse">
                <path d="M 36 0 L 0 0 0 36" fill="none" stroke="#D6AC62" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#bondhon-login-grid)" />
          </svg>

          {/* Brand Header */}
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden ring-2 ring-[#D6AC62]/75 bg-[#0E1014] shrink-0">
                <img
                  src={crestImage}
                  alt="Bondhon 2017 Official Crest"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <span className="text-base sm:text-lg font-bold tracking-tight block leading-tight truncate text-[#EDEFF3]">
                  Bondhon 2017
                </span>
                <span className="text-xs text-[#D6AC62] font-medium block truncate">
                  বন্ধুত্ব সমবায় সমিতি
                </span>
              </div>
            </div>
          </div>

          {/* Animation + Title */}
          <div className="relative z-10 my-4 lg:my-2 flex flex-col sm:flex-row lg:flex-col items-center gap-4 lg:gap-5">
            <div className="w-full flex justify-center">
              <LoginLottieStage role={loginRole} authState={authState} />
            </div>

            <div className="text-center sm:text-left lg:text-center space-y-1.5 max-w-md mx-auto">
              <h2 className="text-lg sm:text-xl lg:text-2xl font-bold tracking-tight text-[#EDEFF3] [text-wrap:balance]">
                স্বচ্ছ সমবায় ও সদস্য পোর্টাল
              </h2>
              <p className="text-xs sm:text-[13px] text-[#9AA4B2] leading-relaxed">
                এস.এস.সি ব্যাচ ২০১৭ · চরচান্দা খাসমহল বাজার। আপনার মাসিক সঞ্চয়, কিস্তি ও জরিমানার সম্পূর্ণ হিসাব দেখতে নিরাপদ সাইন-ইন করুন।
              </p>
            </div>
          </div>

          {/* Unboxed institutional metadata footer */}
          <div className="relative z-10 hidden sm:flex flex-wrap items-center justify-center lg:justify-between gap-x-3 gap-y-1 pt-4 border-t border-[#2A2F3A] text-xs text-[#9AA4B2]">
            <span>মাসিক কিস্তি ও জরিমানা লেজার</span>
            <span aria-hidden="true" className="text-[#D6AC62]">
              ·
            </span>
            <span>সোনালী ব্যাংক পিএলসি যাচাইকৃত তহবিল</span>
            <span aria-hidden="true" className="text-[#D6AC62] hidden xl:inline">
              ·
            </span>
            <span className="hidden xl:inline">স্থাপিত: ০১/০৪/২০২৪</span>
          </div>
        </div>

        {/* Right Section: Authentication Card */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 p-5 sm:p-8 lg:p-10 flex flex-col justify-center"
        >
          <AnimatePresence mode="wait">
            {formView === 'login' ? (
              <motion.div
                key="login-panel"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 8 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-5"
              >
                {/* Heading */}
                <div className="space-y-1">
                  <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#EDEFF3]">
                    Welcome Back
                  </h1>
                  <p className="text-xs sm:text-sm text-[#9AA4B2]">
                    Sign in to access your Bondhon 2017 portal
                  </p>
                </div>

                {/* Role Switcher */}
                <div
                  role="tablist"
                  aria-label="Portal role selection"
                  className="grid grid-cols-2 gap-1.5 p-1 bg-[#0E1014] rounded-xl border border-[#2A2F3A]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={loginRole === 'member'}
                    onClick={() => {
                      setLoginRole('member');
                      setErrorMessage(null);
                      setInfoMessage(null);
                      setUnconfirmedEmail(null);
                      setResendFeedback(null);
                      setAuthState('idle');
                    }}
                    className={`min-h-[44px] px-2 sm:px-3 rounded-lg text-xs sm:text-[13px] font-semibold transition-all duration-150 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      loginRole === 'member'
                        ? 'bg-[#1F232C] text-[#5B8DEF] border border-[#2A2F3A]'
                        : 'text-[#9AA4B2] hover:text-[#EDEFF3]'
                    }`}
                  >
                    <UserCheck className="w-4 h-4 shrink-0" />
                    <span>Member Portal</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={loginRole === 'admin'}
                    onClick={() => {
                      setLoginRole('admin');
                      setErrorMessage(null);
                      setInfoMessage(null);
                      setUnconfirmedEmail(null);
                      setResendFeedback(null);
                      setAuthState('idle');
                    }}
                    className={`min-h-[44px] px-2 sm:px-3 rounded-lg text-xs sm:text-[13px] font-semibold transition-all duration-150 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      loginRole === 'admin'
                        ? 'bg-[#5B8DEF] text-white'
                        : 'text-[#9AA4B2] hover:text-[#EDEFF3]'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Admin Console</span>
                  </button>
                </div>

                {/* Error, Info, Input Guard, Resend Confirmation & Success Feedback */}
                <AnimatePresence mode="wait">
                  {inputGuardNotice && !errorMessage && authState !== 'success' && (
                    <motion.div
                      key="login-input-guard"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.14 }}
                      role="status"
                      className="p-3 bg-[#E5A84B]/12 border border-[#E5A84B]/30 text-[#E5A84B] rounded-xl text-xs flex items-start gap-2 font-medium leading-relaxed"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{inputGuardNotice}</span>
                    </motion.div>
                  )}

                  {infoMessage && !errorMessage && authState !== 'success' && (
                    <motion.div
                      key="login-info"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                      role="status"
                      className="p-3.5 bg-[#5B8DEF]/12 border border-[#5B8DEF]/30 text-[#5B8DEF] rounded-xl text-xs sm:text-[13px] flex items-start gap-2.5 font-medium leading-relaxed"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{infoMessage}</span>
                    </motion.div>
                  )}

                  {errorMessage && (
                    <motion.div
                      key="login-error"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                      role="alert"
                      className="p-3.5 bg-[#F06A6A]/12 border border-[#F06A6A]/30 text-[#F06A6A] rounded-xl text-xs sm:text-[13px] space-y-2.5 leading-relaxed"
                    >
                      <div className="flex items-start gap-2.5">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{errorMessage}</span>
                      </div>

                      {unconfirmedEmail && (
                        <div className="pl-6 space-y-2">
                          <button
                            type="button"
                            onClick={handleResendConfirmation}
                            disabled={resendingEmail || resendCooldown > 0}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#1F232C] text-[#5B8DEF] border border-[#5B8DEF]/35 hover:bg-[#5B8DEF]/15 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {resendingEmail ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {resendingEmail
                                ? 'পাঠানো হচ্ছে...'
                                : resendCooldown > 0
                                ? `পুনরায় পাঠান (${resendCooldown}s)`
                                : 'কনফার্মেশন মেইল আবার পাঠান'}
                            </span>
                          </button>

                          {resendFeedback && (
                            <p
                              className={`text-xs font-medium ${
                                resendFeedback.type === 'success'
                                  ? 'text-[#5B8DEF]'
                                  : 'text-[#F06A6A]'
                              }`}
                            >
                              {resendFeedback.text}
                            </p>
                          )}
                        </div>
                      )}
                    </motion.div>
                  )}

                  {authState === 'success' && (
                    <motion.div
                      key="login-success"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                      role="status"
                      className="p-3.5 bg-[#5B8DEF]/12 border border-[#5B8DEF]/30 text-[#5B8DEF] rounded-xl text-xs sm:text-[13px] flex items-center gap-2.5 font-semibold"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {loginRole === 'admin'
                          ? 'যাচাই সম্পন্ন হয়েছে! অ্যাডমিন ড্যাশবোর্ডে প্রবেশ করছেন...'
                          : 'স্বাগতম! আপনার ব্যক্তিগত সদস্য প্রোফাইলে প্রবেশ করছেন...'}
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Role-Specific Form */}
                {loginRole === 'member' ? (
                  <form onSubmit={handleMemberLogin} className="space-y-4">
                    <div>
                      <label
                        htmlFor="member-select"
                        className="block text-xs font-semibold text-[#EDEFF3] mb-1.5"
                      >
                        Member Name
                      </label>
                      <div className="relative">
                        <UserCheck className="w-4 h-4 text-[#9AA4B2] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <select
                          id="member-select"
                          required
                          value={selectedMemberId}
                          onChange={(e) => {
                            setSelectedMemberId(e.target.value);
                            if (authState === 'error') setAuthState('idle');
                            if (errorMessage) setErrorMessage(null);
                          }}
                          className={`${inputBaseClass} pr-9 appearance-none cursor-pointer`}
                        >
                          <option value="">
                            Select your name...
                          </option>
                          {publicMembers.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.full_name} ({m.member_code})
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-[#9AA4B2] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="member-email"
                        className="block text-xs font-semibold text-[#EDEFF3] mb-1.5"
                      >
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#9AA4B2] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="member-email"
                          type="email"
                          required
                          autoComplete="email"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          placeholder="name@example.com"
                          value={email}
                          onKeyDown={handleRestrictedKeyDown}
                          onChange={(e) => {
                            const sanitized = sanitizeNoUpperNoSpace(e.target.value);
                            setEmail(sanitized);
                            if (sanitized === e.target.value && inputGuardNotice) {
                              setInputGuardNotice(null);
                            }
                            if (authState === 'error') setAuthState('idle');
                            if (errorMessage) setErrorMessage(null);
                          }}
                          className={inputBaseClass}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="member-password"
                          className="block text-xs font-semibold text-[#EDEFF3]"
                        >
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={openResetView}
                          className="text-xs text-[#5B8DEF] font-semibold hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#9AA4B2] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="member-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          placeholder="••••••••"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (authState === 'error') setAuthState('idle');
                            if (errorMessage) setErrorMessage(null);
                          }}
                          className={`${inputBaseClass} pr-11`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-lg text-[#9AA4B2] hover:text-[#EDEFF3] transition-colors cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Remember Me */}
                    <div className="flex items-center justify-between pt-0.5">
                      <label className="inline-flex items-center gap-2 text-xs text-[#9AA4B2] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="w-4 h-4 rounded border-[#2A2F3A] bg-[#0E1014] text-[#5B8DEF] focus:ring-[#5B8DEF] cursor-pointer accent-[#5B8DEF]"
                        />
                        <span>Remember me on this device</span>
                      </label>
                    </div>

                    {/* Animated LottieFiles Submit CTA */}
                    <AnimatedLoginButton
                      variant="member"
                      loading={loading}
                      authState={authState}
                      idleLabel="Sign In"
                    />
                  </form>
                ) : (
                  <form onSubmit={handleAdminLogin} className="space-y-4">
                    <div>
                      <label
                        htmlFor="admin-email"
                        className="block text-xs font-semibold text-[#EDEFF3] mb-1.5"
                      >
                        Admin Email
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#9AA4B2] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="admin-email"
                          type="email"
                          required
                          autoComplete="email"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          placeholder="admin@example.com"
                          value={email}
                          onKeyDown={handleRestrictedKeyDown}
                          onChange={(e) => {
                            const sanitized = sanitizeNoUpperNoSpace(e.target.value);
                            setEmail(sanitized);
                            if (sanitized === e.target.value && inputGuardNotice) {
                              setInputGuardNotice(null);
                            }
                            if (authState === 'error') setAuthState('idle');
                            if (errorMessage) setErrorMessage(null);
                          }}
                          className={inputBaseClass}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="admin-password"
                          className="block text-xs font-semibold text-[#EDEFF3]"
                        >
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={openResetView}
                          className="text-xs text-[#5B8DEF] font-semibold hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#9AA4B2] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="admin-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          placeholder="••••••••"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (authState === 'error') setAuthState('idle');
                            if (errorMessage) setErrorMessage(null);
                          }}
                          className={`${inputBaseClass} pr-11`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-lg text-[#9AA4B2] hover:text-[#EDEFF3] transition-colors cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Remember Me */}
                    <div className="flex items-center justify-between pt-0.5">
                      <label className="inline-flex items-center gap-2 text-xs text-[#9AA4B2] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="w-4 h-4 rounded border-[#2A2F3A] bg-[#0E1014] text-[#5B8DEF] focus:ring-[#5B8DEF] cursor-pointer accent-[#5B8DEF]"
                        />
                        <span>Remember me on this device</span>
                      </label>
                    </div>

                    {/* Animated LottieFiles Admin Submit CTA */}
                    <AnimatedLoginButton
                      variant="admin"
                      loading={loading}
                      authState={authState}
                      idleLabel="Sign In to Admin Console"
                    />
                  </form>
                )}

                {/* Quick Footer Link */}
                <div className="pt-4 border-t border-[#2A2F3A] flex items-center justify-between gap-4 text-xs text-[#9AA4B2]">
                  <Link
                    to="/"
                    className="hover:text-[#5B8DEF] inline-flex items-center gap-1.5 min-h-[36px] transition-colors whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Welcome</span>
                  </Link>
                  <span className="font-mono text-xs text-[#9AA4B2]">
                    Protected Member Access
                  </span>
                </div>
              </motion.div>
            ) : formView === 'reset' ? (
              /* Smooth Inline Password Reset Panel */
              <motion.div
                key="reset-panel"
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-5"
              >
                <button
                  type="button"
                  onClick={() => {
                    setFormView('login');
                    setResetFeedback(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9AA4B2] hover:text-[#0F1B33] dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>

                <div className="space-y-1.5">
                  <div className="w-10 h-10 rounded-xl bg-[#5B8DEF]/12 border border-[#5B8DEF]/30 text-[#5B8DEF] flex items-center justify-center">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <h1 className="text-2xl font-bold tracking-tight text-[#EDEFF3] pt-1">
                    পাসওয়ার্ড রিসেট করুন
                  </h1>
                  <p className="text-xs sm:text-sm text-[#9AA4B2] leading-relaxed">
                    আপনার নিবন্ধিত ইমেইল ঠিকানা লিখুন। পাসওয়ার্ড রিকভারি লিঙ্ক ইমেইলে পাঠানো হবে।
                  </p>
                </div>

                <AnimatePresence mode="wait">
                  {resetFeedback && (
                    <motion.div
                      key="reset-feedback"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16 }}
                      role="status"
                      className={`p-3.5 rounded-xl text-xs sm:text-[13px] flex items-start gap-2.5 border ${
                        resetFeedback.type === 'success'
                          ? 'bg-[#1D4ED8]/10 text-[#5B8DEF] border-[#1D4ED8]/30 dark:border-[#60A5FA]/35'
                          : 'bg-[#F06A6A]/12 text-[#F06A6A] border-[#F06A6A]/30'
                      }`}
                    >
                      {resetFeedback.type === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      )}
                      <span>{resetFeedback.text}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <form onSubmit={handleResetPassword} className="space-y-4">
                  <div>
                    <label
                      htmlFor="reset-email"
                      className="block text-xs font-semibold text-[#EDEFF3] mb-1.5"
                    >
                      Registered Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#9AA4B2] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reset-email"
                        type="email"
                        required
                        autoComplete="email"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        placeholder="yourname@gmail.com"
                        value={resetEmail}
                        onKeyDown={handleRestrictedKeyDown}
                        onChange={(e) => setResetEmail(sanitizeNoUpperNoSpace(e.target.value))}
                        className={inputBaseClass}
                      />
                    </div>
                    {inputGuardNotice && (
                      <p className="mt-1.5 text-xs font-medium text-[#E5A84B]">
                        {inputGuardNotice}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setFormView('login');
                        setResetFeedback(null);
                      }}
                      className="min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#9AA4B2] hover:bg-[#1F232C] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                    >
                      বাতিল
                    </button>
                    <motion.button
                      type="submit"
                      disabled={resetLoading}
                      whileHover={resetLoading ? undefined : { y: -1 }}
                      whileTap={resetLoading ? undefined : { scale: 0.99 }}
                      className="flex-1 min-h-[44px] px-5 py-2.5 text-xs sm:text-sm font-semibold bg-[#5B8DEF] hover:bg-[#4A7DE0] text-white rounded-xl shadow-xs transition-all disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      {resetLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <KeyRound className="w-4 h-4" />
                      )}
                      <span>{resetLoading ? 'পাঠানো হচ্ছে...' : 'রিসেট লিঙ্ক পাঠান'}</span>
                    </motion.button>
                  </div>
                </form>
              </motion.div>
            ) : (
              /* Password Recovery Set-New-Password View (after clicking Gmail reset link) */
              <motion.div
                key="recovery-panel"
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-5"
              >
                <button
                  type="button"
                  onClick={() => {
                    clearPasswordRecovery();
                    setFormView('login');
                    setRecoveryFeedback(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9AA4B2] hover:text-[#0F1B33] dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>

                <div className="space-y-1.5">
                  <div className="w-10 h-10 rounded-xl bg-[#5B8DEF]/12 border border-[#5B8DEF]/30 text-[#5B8DEF] flex items-center justify-center">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <h1 className="text-2xl font-bold tracking-tight text-[#EDEFF3] pt-1">
                    নতুন পাসওয়ার্ড সেট করুন
                  </h1>
                  <p className="text-xs sm:text-sm text-[#9AA4B2] leading-relaxed">
                    {user?.email
                      ? `${user.email} অ্যাকাউন্টের জন্য কমপক্ষে ৬ অক্ষরের নতুন পাসওয়ার্ড সেট করুন।`
                      : 'আপনার অ্যাকাউন্টের জন্য কমপক্ষে ৬ অক্ষরের নতুন পাসওয়ার্ড সেট করুন।'}
                  </p>
                </div>

                <AnimatePresence mode="wait">
                  {recoveryFeedback && (
                    <motion.div
                      key="recovery-feedback"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16 }}
                      role="status"
                      className={`p-3.5 rounded-xl text-xs sm:text-[13px] flex items-start gap-2.5 border ${
                        recoveryFeedback.type === 'success'
                          ? 'bg-[#1D4ED8]/10 text-[#5B8DEF] border-[#1D4ED8]/30 dark:border-[#60A5FA]/35'
                          : 'bg-[#F06A6A]/12 text-[#F06A6A] border-[#F06A6A]/30'
                      }`}
                    >
                      {recoveryFeedback.type === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      )}
                      <span>{recoveryFeedback.text}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <form onSubmit={handleCompletePasswordRecovery} className="space-y-4">
                  <div>
                    <label
                      htmlFor="recovery-new-password"
                      className="block text-xs font-semibold text-[#EDEFF3] mb-1.5"
                    >
                      New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#9AA4B2] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="recovery-new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        placeholder="কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className={`${inputBaseClass} pr-11`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-lg text-[#9AA4B2] hover:text-[#EDEFF3] transition-colors cursor-pointer"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="recovery-confirm-password"
                      className="block text-xs font-semibold text-[#EDEFF3] mb-1.5"
                    >
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#9AA4B2] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="recovery-confirm-password"
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        placeholder="পুনরায় নতুন পাসওয়ার্ড লিখুন"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        className={inputBaseClass}
                      />
                    </div>
                  </div>

                  <motion.button
                    type="submit"
                    disabled={recoveryLoading}
                    whileHover={recoveryLoading ? undefined : { y: -1 }}
                    whileTap={recoveryLoading ? undefined : { scale: 0.99 }}
                    className="w-full min-h-[44px] px-5 py-2.5 text-xs sm:text-sm font-semibold bg-[#5B8DEF] hover:bg-[#4A7DE0] text-white rounded-xl shadow-xs transition-all disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    {recoveryLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    <span>{recoveryLoading ? 'সংরক্ষণ হচ্ছে...' : 'নতুন পাসওয়ার্ড সংরক্ষণ করুন'}</span>
                  </motion.button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </PageTransition>
  );
};
