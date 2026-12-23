/**
 * Netlify Function: admin-invite
 * Secure server-side invitation endpoint for authorized club administrators.
 * Uses SUPABASE_SERVICE_ROLE_KEY strictly on the server (never exposed to browser).
 */

import { createClient } from '@supabase/supabase-js';

interface NetlifyEvent {
  httpMethod: string;
  headers: Record<string, string | undefined>;
  body: string | null;
}

interface NetlifyResponse {
  statusCode: number;
  headers?: Record<string, string>;
  body: string;
}

const ALLOWED_REDIRECT_HOSTS = new Set(['bondon2017.netlify.app']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 10;
const inviteBuckets = new Map<string, number[]>();

function buildHeaders(origin?: string): Record<string, string> {
  const allowOrigin =
    origin && (origin === 'https://bondon2017.netlify.app' || /^https:\/\/[a-z0-9-]+--bondon2017\.netlify\.app$/i.test(origin))
      ? origin
      : 'https://bondon2017.netlify.app';

  return {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

function isRateLimited(actorId: string): boolean {
  const now = Date.now();
  const recent = (inviteBuckets.get(actorId) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    inviteBuckets.set(actorId, recent);
    return true;
  }
  recent.push(now);
  inviteBuckets.set(actorId, recent);
  return false;
}

export function validateInvitePayload(rawBody: string | null): {
  valid: true;
  email: string;
  full_name: string;
} | {
  valid: false;
  error: string;
} {
  if (!rawBody || rawBody.length > 4096) {
    return { valid: false, error: 'Invalid or oversized request body.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return { valid: false, error: 'Malformed JSON body.' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'Request payload must be a JSON object.' };
  }
  const obj = parsed as Record<string, unknown>;
  const email = typeof obj.email === 'string' ? obj.email.trim().toLowerCase() : '';
  const fullName = typeof obj.full_name === 'string' ? obj.full_name.trim().slice(0, 120) : '';

  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
    return { valid: false, error: 'A valid email address is required.' };
  }
  return { valid: true, email, full_name: fullName };
}

function resolveSafeRedirectUrl(): string {
  const rawSiteUrl = (process.env.VITE_SITE_URL || process.env.URL || '').trim();
  if (rawSiteUrl) {
    try {
      const parsed = new URL(rawSiteUrl);
      if (parsed.protocol === 'https:' && ALLOWED_REDIRECT_HOSTS.has(parsed.hostname.toLowerCase())) {
        return `${parsed.origin}/login`;
      }
    } catch {
      // fall through to default
    }
  }
  return 'https://bondon2017.netlify.app/login';
}

export const handler = async (event: NetlifyEvent): Promise<NetlifyResponse> => {
  const origin = event.headers.origin || event.headers.Origin;
  const headers = buildHeaders(origin);

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method Not Allowed' }),
    };
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: 'Server configuration incomplete. Contact the system administrator.',
      }),
    };
  }

  const authHeader = event.headers.authorization || event.headers.Authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return {
      statusCode: 401,
      headers,
      body: JSON.stringify({ error: 'Unauthorized: Missing Bearer token.' }),
    };
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length < 20) {
    return {
      statusCode: 401,
      headers,
      body: JSON.stringify({ error: 'Unauthorized: Invalid token format.' }),
    };
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return {
        statusCode: 401,
        headers,
        body: JSON.stringify({ error: 'Unauthorized: Invalid or expired session.' }),
      };
    }

    const { data: profile, error: profError } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profError || !profile || profile.role !== 'admin') {
      return {
        statusCode: 403,
        headers,
        body: JSON.stringify({ error: 'Forbidden: Admin privileges required.' }),
      };
    }

    if (isRateLimited(user.id)) {
      return {
        statusCode: 429,
        headers,
        body: JSON.stringify({ error: 'Too many invitations sent. Please wait one minute.' }),
      };
    }

    const validation = validateInvitePayload(event.body);
    if (!validation.valid) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: validation.error }),
      };
    }

    const { email, full_name } = validation;
    const redirectTo = resolveSafeRedirectUrl();

    const { data: inviteData, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(
      email,
      {
        data: { full_name },
        redirectTo,
      }
    );

    if (inviteError) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Unable to send invitation to that address.' }),
      };
    }

    // Best-effort immutable audit log entry
    try {
      await supabaseAdmin.from('audit_logs').insert([
        {
          actor_user_id: user.id,
          actor_email: user.email || null,
          actor_role: 'admin',
          action: 'INVITE',
          entity_type: 'auth_invite',
          entity_id: inviteData.user?.id || null,
          summary: `Invited ${email} via admin-invite function`,
          new_values: { email, full_name: full_name || null },
        },
      ]);
    } catch {
      // ignore if audit_logs migration hasn't been executed yet
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        message: `Invitation sent to ${email}`,
        userId: inviteData.user?.id || null,
      }),
    };
  } catch {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'An unexpected server error occurred.' }),
    };
  }
};
