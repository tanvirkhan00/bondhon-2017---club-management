import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { Profile, UserRole, isPresidentIdentity } from '../types';
import { getSupabaseClient, isSupabaseConfigured } from '../services/supabase/client';
import { INITIAL_PROFILES } from '../lib/mockData';
import {
  clearWelcomePreloaderSession,
  markWelcomePreloaderPending,
} from '../components/WelcomePreloader';

const RAW_SITE_URL = (import.meta.env.VITE_SITE_URL as string | undefined)?.trim() || '';
const IS_LOCAL_SITE_URL = /localhost|127\.0\.0\.1|0\.0\.0\.0/i.test(RAW_SITE_URL);
const PRODUCTION_SITE_URL = (
  !RAW_SITE_URL || IS_LOCAL_SITE_URL ? 'https://bondon2017.netlify.app' : RAW_SITE_URL
).replace(/\/+$/, '');

interface MemberLoginParams {
  memberId: string;
  memberCode: string;
  memberName: string;
  localMemberEmail?: string | null;
  email: string;
  password: string;
}

interface AuthResult {
  success: boolean;
  user?: User | null;
  role?: UserRole;
  isFirstActivation?: boolean;
  needsEmailConfirmation?: boolean;
  unconfirmedEmail?: string;
  error?: string;
}

export interface MfaFactorSummary {
  id: string;
  friendlyName?: string;
  status: string;
  factorType: string;
}

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  role: UserRole;
  isAdmin: boolean;
  isViewer: boolean;
  canAccessAdmin: boolean;
  canEditAdmin: boolean;
  isMember: boolean;
  isAuthenticated: boolean;
  isLoading: boolean;
  isConfigured: boolean;
  isPasswordRecovery: boolean;
  error: string | null;
  signInWithPassword: (email: string, pass: string) => Promise<AuthResult>;
  memberSignIn: (params: MemberLoginParams) => Promise<AuthResult>;
  resendConfirmationEmail: (
    email: string
  ) => Promise<{ success: boolean; message?: string; error?: string }>;
  updatePassword: (newPassword: string) => Promise<AuthResult>;
  clearPasswordRecovery: () => void;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ success: boolean; message?: string; error?: string }>;
  switchDemoRole: (role: UserRole) => void;
  refreshProfile: () => Promise<void>;
  // Admin MFA (TOTP) helpers
  getMfaFactors: () => Promise<{ factors: MfaFactorSummary[]; error?: string }>;
  enrollTotpMfa: (friendlyName?: string) => Promise<{
    success: boolean;
    factorId?: string;
    qrCode?: string;
    secret?: string;
    error?: string;
  }>;
  verifyTotpMfa: (factorId: string, code: string) => Promise<{ success: boolean; error?: string }>;
  unenrollTotpMfa: (factorId: string) => Promise<{ success: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.location.hash.includes('type=recovery');
  });
  const [error, setError] = useState<string | null>(null);

  const configured = isSupabaseConfigured();

  /**
   * Resolves President executive viewer status strictly from verified DB member linkage
   * (auth_user_id === authUser.id). Never trusts client-mutable user_metadata.member_code.
   */
  const resolvePresidentViewerFallback = async (
    authUser: User,
    currentRole: UserRole
  ): Promise<UserRole> => {
    if (currentRole === 'admin' || currentRole === 'viewer') {
      return currentRole;
    }

    const client = getSupabaseClient();
    if (!client) return currentRole;

    try {
      const { data: ownRow } = await client
        .from('members')
        .select('member_code, designation, auth_user_id')
        .eq('auth_user_id', authUser.id)
        .maybeSingle();

      if (ownRow && isPresidentIdentity(ownRow)) {
        return 'viewer';
      }
    } catch {
      // ignore if members row is unavailable
    }

    return currentRole;
  };

  /**
   * Fetches the authoritative user role from public.profiles.
   * Never trusts hardcoded email addresses or client-supplied metadata for privilege escalation.
   */
  const fetchSupabaseProfile = async (authUser: User): Promise<UserRole> => {
    const client = getSupabaseClient();
    const userEmail = (authUser.email || '').toLowerCase().trim();
    const metaFullName =
      (typeof authUser.user_metadata?.full_name === 'string' && authUser.user_metadata.full_name.trim()) ||
      userEmail.split('@')[0] ||
      'Club Member';

    if (!client) {
      return 'member';
    }

    try {
      const { data, error: profileErr } = await client
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .single();

      if (profileErr || !data) {
        // Least-privilege default: NEVER attempt to insert an elevated role from the browser
        try {
          await client.from('profiles').upsert(
            {
              id: authUser.id,
              full_name: metaFullName.slice(0, 120),
              role: 'member',
            },
            { onConflict: 'id', ignoreDuplicates: true }
          );
        } catch {
          // ignore if managed strictly by trigger
        }
        const resolvedRole = await resolvePresidentViewerFallback(authUser, 'member');
        setProfile({
          id: authUser.id,
          full_name: metaFullName,
          role: resolvedRole,
        });
        return resolvedRole;
      }

      const dbProfile = data as Profile;
      const baseRole: UserRole =
        dbProfile.role === 'admin'
          ? 'admin'
          : dbProfile.role === 'viewer'
          ? 'viewer'
          : 'member';
      const resolvedRole = await resolvePresidentViewerFallback(authUser, baseRole);
      setProfile({
        ...dbProfile,
        full_name: dbProfile.full_name || metaFullName,
        role: resolvedRole,
      });
      return resolvedRole;
    } catch {
      const resolvedRole = await resolvePresidentViewerFallback(authUser, 'member');
      setProfile({
        id: authUser.id,
        full_name: metaFullName,
        role: resolvedRole,
      });
      return resolvedRole;
    }
  };

  useEffect(() => {
    const client = getSupabaseClient();

    if (configured && client) {
      client.auth.getSession().then(async ({ data: { session: activeSession } }) => {
        setSession(activeSession);
        setUser(activeSession?.user ?? null);
        if (activeSession?.user) {
          await fetchSupabaseProfile(activeSession.user);
        } else {
          setProfile(null);
        }
        setIsLoading(false);
      });

      const {
        data: { subscription },
      } = client.auth.onAuthStateChange(async (event, newSession) => {
        if (event === 'PASSWORD_RECOVERY') {
          setIsPasswordRecovery(true);
        } else if (event === 'SIGNED_OUT') {
          setIsPasswordRecovery(false);
        }

        setSession(newSession);
        setUser(newSession?.user ?? null);
        if (newSession?.user) {
          await fetchSupabaseProfile(newSession.user);
        } else {
          setProfile(null);
        }
        setIsLoading(false);
      });

      return () => {
        subscription.unsubscribe();
      };
    } else {
      setIsLoading(false);
    }
  }, [configured]);

  const signInWithPassword = async (email: string, pass: string): Promise<AuthResult> => {
    setError(null);
    const client = getSupabaseClient();
    const cleanEmail = email.replace(/\s+/g, '').toLowerCase();

    if (!client) {
      const msg = 'অথেনটিকেশন সার্ভিস সংযুক্ত নয়। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।';
      setError(msg);
      return { success: false, error: msg };
    }

    try {
      const { data, error: authErr } = await client.auth.signInWithPassword({
        email: cleanEmail,
        password: pass,
      });

      if (authErr) {
        let friendlyMsg = authErr.message;
        const lower = authErr.message.toLowerCase();
        if (lower.includes('invalid login credentials')) {
          friendlyMsg = 'ইমেইল বা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে সঠিক তথ্য দিন।';
        } else if (lower.includes('email not confirmed')) {
          friendlyMsg =
            'আপনার ইমেইল এখনো কনফার্ম করা হয়নি। Gmail-এর Inbox বা Spam ফোল্ডার চেক করে লিংকে ক্লিক করুন অথবা নিচ থেকে নতুন কনফার্মেশন মেইল পাঠান।';
          setError(friendlyMsg);
          return {
            success: false,
            needsEmailConfirmation: true,
            unconfirmedEmail: cleanEmail,
            error: friendlyMsg,
          };
        }
        setError(friendlyMsg);
        return { success: false, error: friendlyMsg };
      }

      setIsPasswordRecovery(false);
      setSession(data.session);
      setUser(data.user);
      let resolvedRole: UserRole = 'member';
      if (data.user) {
        try {
          await client.rpc('link_my_member_by_auth');
        } catch {
          // ignore if RPC not created yet
        }
        resolvedRole = await fetchSupabaseProfile(data.user);
      }
      markWelcomePreloaderPending();
      return { success: true, user: data.user, role: resolvedRole };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      return { success: false, error: msg };
    }
  };

  const memberSignIn = async (params: MemberLoginParams): Promise<AuthResult> => {
    setError(null);
    const client = getSupabaseClient();
    if (!client) {
      const msg = 'সার্ভারের সাথে সংযোগ স্থাপন করা যাচ্ছে না।';
      setError(msg);
      return { success: false, error: msg };
    }

    const cleanEmail = params.email.replace(/\s+/g, '').toLowerCase();
    const localEmail = (params.localMemberEmail || '').replace(/\s+/g, '').toLowerCase();

    // 1. Verify Name (memberId) + Email match against Supabase RPC
    let rpcVerified: boolean | null = null;
    try {
      const { data: matchData, error: rpcErr } = await client.rpc('verify_member_login_match', {
        p_member_id: params.memberId,
        p_email: cleanEmail,
      });

      if (!rpcErr && typeof matchData === 'boolean') {
        rpcVerified = matchData;
        if (!matchData) {
          const msg =
            'নির্বাচিত সদস্যের নামের সাথে প্রদত্ত ইমেইল মিলছে না! ডাটাবেজে আপনার ইমেইল আপডেট করা আছে কিনা নিশ্চিত করতে কোষাধ্যক্ষ / অ্যাডমিনের সাথে যোগাযোগ করুন।';
          setError(msg);
          return { success: false, error: msg };
        }
      }
    } catch {
      rpcVerified = null;
    }

    // Fallback check when RPC is not yet installed in Supabase
    if (rpcVerified === null && localEmail && localEmail !== cleanEmail) {
      const msg = 'নির্বাচিত সদস্যের নামের সাথে প্রদত্ত ইমেইল মিলছে না।';
      setError(msg);
      return { success: false, error: msg };
    }

    // 2. Try regular password sign in
    try {
      const { data, error: signInErr } = await client.auth.signInWithPassword({
        email: cleanEmail,
        password: params.password,
      });

      if (!signInErr && data.user && data.session) {
        // Post-auth verification in case RPC wasn't present yet
        if (rpcVerified === null) {
          const { data: ownRow } = await client
            .from('members')
            .select('id, email, auth_user_id')
            .eq('id', params.memberId)
            .maybeSingle();

          const emailMatches =
            ownRow &&
            (ownRow.auth_user_id === data.user.id ||
              (ownRow.email && ownRow.email.toLowerCase().trim() === cleanEmail));

          if (!emailMatches) {
            await client.auth.signOut();
            const msg = 'নির্বাচিত সদস্যের নামের সাথে প্রদত্ত ইমেইল মিলছে না!';
            setError(msg);
            return { success: false, error: msg };
          }
        }

        try {
          await client.rpc('link_my_member_by_auth');
        } catch {
          // ignore if RPC not installed
        }

        setIsPasswordRecovery(false);
        setSession(data.session);
        setUser(data.user);
        const resolvedRole = await fetchSupabaseProfile(data.user);
        markWelcomePreloaderPending();
        return { success: true, user: data.user, role: resolvedRole };
      }

      const errLower = (signInErr?.message || '').toLowerCase();

      if (errLower.includes('email not confirmed')) {
        const msg =
          'আপনার ইমেইল এখনো কনফার্ম করা হয়নি। Gmail-এর Inbox বা Spam ফোল্ডারে পাঠানো ভেরিফিকেশন লিংকে ক্লিক করুন অথবা নিচের বাটন থেকে মেইলটি আবার পাঠান।';
        setError(msg);
        return {
          success: false,
          needsEmailConfirmation: true,
          unconfirmedEmail: cleanEmail,
          error: msg,
        };
      }

      // 3. First-time activation requires verified RPC match AND email confirmation
      if (params.password === '123456' && rpcVerified === true) {
        const { data: signUpData, error: signUpErr } = await client.auth.signUp({
          email: cleanEmail,
          password: params.password,
          options: {
            emailRedirectTo: `${PRODUCTION_SITE_URL}/login`,
            data: {
              full_name: params.memberName,
            },
          },
        });

        if (signUpErr) {
          const suLower = signUpErr.message.toLowerCase();
          const msg = suLower.includes('already registered')
            ? 'পাসওয়ার্ড সঠিক নয়। আপনি ইতিপূর্বে পাসওয়ার্ড পরিবর্তন করে থাকলে নতুন পাসওয়ার্ড দিয়ে লগইন করুন।'
            : signUpErr.message;
          setError(msg);
          return { success: false, error: msg };
        }

        if (signUpData.session && signUpData.user) {
          try {
            await client.rpc('link_my_member_by_auth');
          } catch {
            // ignore
          }
          setIsPasswordRecovery(false);
          setSession(signUpData.session);
          setUser(signUpData.user);
          const resolvedRole = await fetchSupabaseProfile(signUpData.user);
          markWelcomePreloaderPending();
          return {
            success: true,
            user: signUpData.user,
            role: resolvedRole,
            isFirstActivation: true,
          };
        }

        const confirmMsg =
          'আপনার সদস্য অ্যাকাউন্ট চালু করা হয়েছে! অনুগ্রহ করে এখনই আপনার Gmail-এ পাঠানো কনফার্মেশন লিংকে ক্লিক করে তারপর লগইন করুন এবং নিরাপত্তার জন্য দ্রুত পাসওয়ার্ড পরিবর্তন করুন।';
        setError(confirmMsg);
        return {
          success: false,
          needsEmailConfirmation: true,
          unconfirmedEmail: cleanEmail,
          error: confirmMsg,
        };
      }

      const fallbackMsg =
        rpcVerified === true
          ? 'পাসওয়ার্ড সঠিক নয়। প্রথমবার লগইনের জন্য নির্ধারিত প্রাথমিক পাসওয়ার্ড অথবা আপনার পরিবর্তিত পাসওয়ার্ড ব্যবহার করুন।'
          : 'ইমেইল বা পাসওয়ার্ড সঠিক নয়, অথবা আপনার ইমেইল এখনো সদস্য তালিকায় যুক্ত করা হয়নি।';
      setError(fallbackMsg);
      return { success: false, error: fallbackMsg };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      return { success: false, error: msg };
    }
  };

  const resendConfirmationEmail = async (
    email: string
  ): Promise<{ success: boolean; message?: string; error?: string }> => {
    const client = getSupabaseClient();
    const cleanEmail = email.replace(/\s+/g, '').toLowerCase();
    if (!client) {
      return { success: false, error: 'অথেনটিকেশন সার্ভিস সংযুক্ত নয়।' };
    }
    if (!cleanEmail) {
      return { success: false, error: 'সঠিক ইমেইল ঠিকানা প্রদান করুন।' };
    }

    try {
      const { error: resendErr } = await client.auth.resend({
        type: 'signup',
        email: cleanEmail,
        options: {
          emailRedirectTo: `${PRODUCTION_SITE_URL}/login`,
        },
      });

      if (resendErr) {
        const lower = resendErr.message.toLowerCase();
        if (lower.includes('rate limit') || lower.includes('security purposes') || lower.includes('seconds')) {
          return {
            success: false,
            error: 'নিরাপত্তার জন্য কিছুক্ষণ (প্রায় ৬০ সেকেন্ড) অপেক্ষা করে আবার কনফার্মেশন মেইল পাঠান।',
          };
        }
        return { success: false, error: resendErr.message };
      }

      return {
        success: true,
        message: `${cleanEmail} ঠিকানায় নতুন কনফার্মেশন লিংক পাঠানো হয়েছে! অনুগ্রহ করে Gmail-এর Inbox বা Spam ফোল্ডার চেক করুন।`,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, error: msg };
    }
  };

  const updatePassword = async (newPassword: string): Promise<AuthResult> => {
    const client = getSupabaseClient();
    if (!client) {
      return { success: false, error: 'অথেনটিকেশন সার্ভিস সংযুক্ত নয়।' };
    }

    if (newPassword.length < 8) {
      return { success: false, error: 'নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।' };
    }

    try {
      const { data, error: updErr } = await client.auth.updateUser({ password: newPassword });
      if (updErr) throw updErr;

      let resolvedRole: UserRole = 'member';
      if (data.user) {
        try {
          await client.rpc('link_my_member_by_auth');
        } catch {
          // ignore if RPC not installed
        }
        resolvedRole = await fetchSupabaseProfile(data.user);
      }

      setIsPasswordRecovery(false);
      return { success: true, user: data.user, role: resolvedRole };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, error: msg };
    }
  };

  const clearPasswordRecovery = () => {
    setIsPasswordRecovery(false);
  };

  const resetPassword = async (email: string) => {
    const client = getSupabaseClient();
    if (!client) {
      return { success: false, error: 'অথেনটিকেশন সার্ভিস সংযুক্ত নয়।' };
    }

    try {
      await client.auth.resetPasswordForEmail(
        email.replace(/\s+/g, '').toLowerCase(),
        {
          redirectTo: `${PRODUCTION_SITE_URL}/login`,
        }
      );
      // Generic message prevents account enumeration
      return {
        success: true,
        message: 'এই ইমেইলটি নিবন্ধিত থাকলে পাসওয়ার্ড রিসেট লিঙ্ক আপনার ইনবক্সে পাঠানো হবে।',
      };
    } catch {
      return {
        success: true,
        message: 'এই ইমেইলটি নিবন্ধিত থাকলে পাসওয়ার্ড রিসেট লিঙ্ক আপনার ইনবক্সে পাঠানো হবে।',
      };
    }
  };

  const signOut = async () => {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
    setIsPasswordRecovery(false);
    setSession(null);
    setUser(null);
    setProfile(null);
    clearWelcomePreloaderSession();
    localStorage.removeItem('bondhon_demo_profile');
  };

  // Strictly disabled whenever connected to Supabase to prevent client-side role spoofing
  const switchDemoRole = (newRole: UserRole) => {
    if (configured) return;
    const target = INITIAL_PROFILES[0];
    setProfile({ ...target, role: newRole });
  };

  const refreshProfile = async () => {
    if (user) {
      await fetchSupabaseProfile(user);
    }
  };

  const getMfaFactors = useCallback(async (): Promise<{
    factors: MfaFactorSummary[];
    error?: string;
  }> => {
    const client = getSupabaseClient();
    if (!client) return { factors: [], error: 'Authentication service is unavailable.' };
    try {
      const { data, error: mfaErr } = await client.auth.mfa.listFactors();
      if (mfaErr) return { factors: [], error: mfaErr.message };
      const all = [...(data?.totp || []), ...(data?.phone || [])].map((f) => ({
        id: f.id,
        friendlyName: f.friendly_name,
        status: f.status,
        factorType: f.factor_type,
      }));
      return { factors: all };
    } catch (err: unknown) {
      return { factors: [], error: err instanceof Error ? err.message : String(err) };
    }
  }, []);

  const enrollTotpMfa = useCallback(async (friendlyName = 'Bondhon Admin Authenticator') => {
    const client = getSupabaseClient();
    if (!client) return { success: false, error: 'Authentication service is unavailable.' };
    try {
      const { data, error: enrollErr } = await client.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName,
      });
      if (enrollErr || !data) {
        return { success: false, error: enrollErr?.message || 'Unable to start MFA enrollment.' };
      }
      return {
        success: true,
        factorId: data.id,
        qrCode: data.totp?.qr_code,
        secret: data.totp?.secret,
      };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  }, []);

  const verifyTotpMfa = useCallback(async (factorId: string, code: string) => {
    const client = getSupabaseClient();
    if (!client) return { success: false, error: 'Authentication service is unavailable.' };
    const cleanCode = code.replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      return { success: false, error: 'Enter a valid 6-digit verification code.' };
    }
    try {
      const { data: challenge, error: chErr } = await client.auth.mfa.challenge({ factorId });
      if (chErr || !challenge) {
        return { success: false, error: chErr?.message || 'Failed to create MFA challenge.' };
      }
      const { error: verErr } = await client.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code: cleanCode,
      });
      if (verErr) {
        return { success: false, error: verErr.message };
      }
      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  }, []);

  const unenrollTotpMfa = useCallback(async (factorId: string) => {
    const client = getSupabaseClient();
    if (!client) return { success: false, error: 'Authentication service is unavailable.' };
    try {
      const { error: unErr } = await client.auth.mfa.unenroll({ factorId });
      if (unErr) return { success: false, error: unErr.message };
      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  }, []);

  const role: UserRole =
    profile?.role === 'admin'
      ? 'admin'
      : profile?.role === 'viewer'
      ? 'viewer'
      : 'member';
  const isAdmin = role === 'admin';
  const isViewer = role === 'viewer';
  const canAccessAdmin = role === 'admin' || role === 'viewer';
  const canEditAdmin = role === 'admin';
  const isMember = role === 'member';
  const isAuthenticated = Boolean(user && session);

  const value = useMemo(
    () => ({
      user,
      profile,
      role,
      isAdmin,
      isViewer,
      canAccessAdmin,
      canEditAdmin,
      isMember,
      isAuthenticated,
      isLoading,
      isConfigured: configured,
      isPasswordRecovery,
      error,
      signInWithPassword,
      memberSignIn,
      resendConfirmationEmail,
      updatePassword,
      clearPasswordRecovery,
      signOut,
      resetPassword,
      switchDemoRole,
      refreshProfile,
      getMfaFactors,
      enrollTotpMfa,
      verifyTotpMfa,
      unenrollTotpMfa,
    }),
    [
      user,
      session,
      profile,
      role,
      isAdmin,
      isViewer,
      canAccessAdmin,
      canEditAdmin,
      isMember,
      isAuthenticated,
      isLoading,
      configured,
      isPasswordRecovery,
      error,
      getMfaFactors,
      enrollTotpMfa,
      verifyTotpMfa,
      unenrollTotpMfa,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
