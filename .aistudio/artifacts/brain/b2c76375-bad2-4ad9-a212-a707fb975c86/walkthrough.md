# Bondhon 2017 — Security Audit & Hardening Walkthrough

# Security Summary

This audit reviewed the existing **Bondhon 2017 – Club Management System** across authentication, role-based access control (Admin / Executive Viewer / Member), Supabase SQL migrations and Row Level Security (RLS), `SECURITY DEFINER` RPCs, Netlify serverless functions, file uploads, CSV exports, HTTP security headers, financial calculation logic, and dependency advisories. All fixes were applied directly to the existing codebase and packaged in a backward-compatible, non-destructive SQL migration (`supabase/migrations/20261223000000_security_hardening_and_audit_logs.sql`) without rebuilding the app or removing working features.

### Critical & High-Severity Issues Fixed
1. **Privilege Escalation via Mutable Account Metadata & Profile Self-Insert (Critical)**
   - **Problem:** Previously, client auth checks (`AuthContext.tsx`, `ClubDataContext.tsx`, `Login.tsx`) and database triggers (`handle_new_user`, `link_my_member_by_auth`) trusted editable `user_metadata.member_code` (`BND-005`) and fuzzy `full_name` matching to link unlinked member records or grant `viewer` access. In addition, the `profiles` table INSERT policy lacked a `role = 'member'` restriction, allowing a newly authenticated user to attempt self-assigning `role = 'admin'`.
   - **Fix:** Removed metadata/name auto-linking and hardcoded email admin overrides from `AuthContext.tsx`, `ClubDataContext.tsx`, and `Login.tsx`. Restricted `profiles` INSERT to `role = 'member'` and `profiles` UPDATE so users cannot change their own role. Enforced verified email checks (`email_confirmed_at is not null` / `jwt_verified_email()`) across `members`, `monthly_dues`, `notifications`, and `handle_new_user()`.
2. **Hardcoded Admin Email Override (Critical)**
   - **Problem:** Client and trigger logic granted `admin` based on a hardcoded email address instead of authoritative database roles.
   - **Fix:** Removed hardcoded email role overrides from client code and `handle_new_user()`. Roles are now read strictly from `public.profiles.role`.
3. **Critical Dependency Advisory — `vite` (Critical)**
   - **Problem:** `bun audit` reported a critical advisory in `vite@8.3.5` (`GHSA-p4f5-76q4-ffq7`, `<8.3.7`).
   - **Fix:** Upgraded `vite` to `^8.3.7`. Re-running `bun audit` confirmed 0 critical advisories remain.
4. **Financial History Protection & Dues Validation (High)**
   - **Problem:** `monthly_dues.member_id` used `ON DELETE CASCADE`, meaning deleting a member could erase historical payment records. `generateMonthlyDues` and `generate_dues_for_month()` did not validate month/year ranges or member `join_date`.
   - **Fix:** Blocked deleting members with existing financial records in `ClubDataContext.tsx` (with clear UI feedback prompting deactivation), changed the FK to `ON DELETE RESTRICT` in the new SQL migration, added a unique partial index on non-empty `receipt_number`, and added month/year/`join_date` validation in both client and SQL RPC.
5. **Serverless Invite Endpoint Hardening (`netlify/functions/admin-invite.ts`) (High)**
   - **Fix:** Added strict `Bearer` token validation, JSON/email/name input validation and length limits, per-admin rate limiting, origin-checked CORS headers, redirect host allowlisting, generic safe error responses, and automatic audit log entries.
6. **File Upload Magic-Byte Validation & Path Sanitization (`src/services/supabase/storage.ts`) (High)**
   - **Fix:** Added binary magic-byte checks for JPEG, PNG, WebP, and GIF (blocking spoofed MIME types and SVG/HTML uploads), sanitized random storage paths, explicit safe `contentType`, and safe deletion path checks. Added matching bucket `file_size_limit` and `allowed_mime_types` restrictions in SQL.
7. **CSV Formula Injection Neutralization (`src/utils/csvExport.ts`) (Medium-High)**
   - **Fix:** Prefixed risky leading characters (`=`, `+`, `-`, `@`, `\t`, `\r`) with `'`, sanitized downloaded filenames, consolidated duplicate `src/lib/csvExport.ts`, and added Export CSV controls to Members, Payment History, Fines, Treasury, Projects, Reports, and Audit Logs.
8. **Strict Supabase Endpoint Validation (`src/services/supabase/client.ts`) (Medium)**
   - **Fix:** Replaced `.includes('.supabase.co')` substring check with strict `new URL()` HTTPS `*.supabase.co` hostname validation and rejected `sb_secret_` keys in browser storage.
9. **HTTP Security Headers (`netlify.toml`) (Medium)**
   - **Fix:** Added `Content-Security-Policy`, `Strict-Transport-Security`, `Permissions-Policy`, `X-Frame-Options = "DENY"`, `X-Content-Type-Options = "nosniff"`, `Referrer-Policy`, and `X-XSS-Protection = "0"`.
10. **Public Directory Privacy (`public_members` view) (Medium)**
    - **Fix:** Removed `facebook_url` from the anonymous `public_members` view in the SQL migration so it is exposed only to authenticated club members via `get_authenticated_member_directory()`.
11. **Immutable Audit Log, MFA & Reconciliation Warnings (Enterprise Hardening)**
    - Added `public.audit_logs` table with read-only RLS (`is_admin_or_viewer()`) and automatic triggers across `profiles`, `members`, `monthly_dues`, `bank_deposits`, `club_expenses`, `club_projects`, and `announcements`.
    - Added `/admin/audit-logs` (`AdminAuditLogs.tsx`) with search, action/entity filters, JSON snapshot inspector, and CSV export.
    - Added real Supabase TOTP MFA enrollment/verification/removal inside `AdminSettings.tsx` alongside backup scope notes and two-step local cache reset confirmation.
    - Added duplicate payment warning inside `RecordPaymentModal.tsx` and negative-balance reconciliation warning banners on `AdminDashboard.tsx` and `AdminTreasury.tsx`.

---

## PoC Verification

Verified with `compile_applet`, `lint_applet` (`tsc --noEmit`), `bun audit`, static sink scan, and an automated `tsx` verification suite:
- **Build & Typecheck:** `compile_applet` succeeded and `tsc --noEmit` exited with 0 errors.
- **Dangerous Sink Scan:** Zero occurrences of `window.open`, `window.alert`, `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, or `document.write` in `src/` and `netlify/`.
- **Automated Security & Financial Unit Tests (`ALL_SECURITY_AND_FINANCIAL_TESTS_PASSED`):**
  - Confirmed 12th-day late-fine boundary for both standard and year-crossover billing periods (`Jan 2026 -> Feb 12/13`, `Dec 2025 -> Jan 12/13`).
  - Confirmed fully paid dues are never double-fined.
  - Confirmed join-date cohort gating excludes pre-join fines/pool events from newly added members.
  - Confirmed CSV cells starting with `=`, `+`, `@` are neutralized against spreadsheet formula injection.
  - Confirmed `isValidSupabaseUrl` rejects `https://evil.supabase.co.attacker.com` and `http://` URLs.
  - Confirmed image magic-byte verification accepts JPEG/PNG headers, rejects `<svg onload=x>`, and strips `../` traversal sequences.
  - Confirmed `validateInvitePayload` rejects malformed JSON and invalid emails while accepting normalized valid emails.
- **Dependency Audit (`bun audit`):** 0 critical vulnerabilities remain after upgrading `vite` to `^8.3.7`. Two transitive high advisories remain upstream (`jspdf > dompurify@3.4.18` and `@google/genai > ws@8.22.1`); neither affects current browser rendering directly (`dompurify` is internal to `jspdf` SVG/HTML rendering, and `@google/genai` is unused in client code).

### Required Manual Steps (Live Supabase & Netlify)
1. Execute `/supabase/migrations/20261223000000_security_hardening_and_audit_logs.sql` in the **Supabase SQL Editor** (non-destructive, idempotent).
2. Confirm your real Admin and Executive Viewer rows exist in `public.profiles` with `role = 'admin'` / `role = 'viewer'`, and disable public unapproved signups or enforce strong password policies + email confirmation in **Supabase Auth Settings**.
3. Ensure `SUPABASE_SERVICE_ROLE_KEY` and `VITE_SUPABASE_URL` are set exclusively in **Netlify Environment Variables** (never prefixed with `VITE_`).
4. Note: Because live production Supabase credentials and database sessions are outside this sandbox, RLS enforcement and live SQL trigger firing must be smoke-tested after running the migration.
