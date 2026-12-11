import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { User } from '@supabase/supabase-js';
import { AuthProviderId, AuthUserProfile } from '../types/duty.types';
import { supabase } from './supabase.client';

const GOOGLE_WEB_CLIENT_ID =
  '265132182739-043eer01f8lnh5t2osg21pmajd10iuoj.apps.googleusercontent.com';

interface GoogleSignInPluginInterface {
  signIn(options: {
    webClientId: string;
    hashedNonce?: string;
  }): Promise<{ idToken: string; email?: string; displayName?: string }>;
  signOut(): Promise<void>;
}

const GoogleSignInNative = registerPlugin<GoogleSignInPluginInterface>('GoogleSignIn');

async function createNoncePair(): Promise<{
  rawNonce?: string;
  hashedNonce?: string;
}> {
  if (
    typeof crypto === 'undefined' ||
    typeof crypto.getRandomValues !== 'function' ||
    !crypto.subtle
  ) {
    return {};
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const rawNonce = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(rawNonce)
  );
  const hashedNonce = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');
  return { rawNonce, hashedNonce };
}

async function handleNativeAuthCallbackUrl(url: string): Promise<void> {
  if (!url || !url.startsWith('vn.donvi.catgac2026://')) return;
  try {
    const parsed = new URL(url);
    const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''));
    const errorDesc =
      parsed.searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      parsed.searchParams.get('error') ||
      hashParams.get('error');
    if (errorDesc) return;

    const code = parsed.searchParams.get('code');
    if (code) {
      await supabase.auth.exchangeCodeForSession(code);
      return;
    }

    const accessToken = hashParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token');
    if (accessToken && refreshToken) {
      await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
    }
  } catch {
    // Ignore malformed callback URLs
  }
}

const IS_TEST_MODE =
  import.meta.env.VITE_TEST_MODE === 'true' || import.meta.env.MODE === 'test';

const TEST_ACCOUNTS_KEY = 'gac_test_accounts_v1';
const TEST_SESSION_KEY = 'gac_test_auth_session_v1';

export interface SandboxAccountSummary {
  id: string;
  accountCode: string;
  email: string;
  fullName: string;
  linkedProviders: AuthProviderId[];
  oauthEmails?: Partial<Record<'google' | 'facebook', string>>;
}

interface StoredTestAccount extends SandboxAccountSummary {
  password: string;
}

type AuthListener = (profile: AuthUserProfile | null) => void;
const testAuthListeners = new Set<AuthListener>();

export function generateAccountCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `TK-${suffix}`;
}

function deriveFallbackCode(userId: string): string {
  const clean = userId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);
  return `TK-${(clean + '000000').slice(0, 6)}`;
}

function getStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function loadTestAccounts(): StoredTestAccount[] {
  const ls = getStorage();
  if (!ls) return [];
  try {
    const raw = ls.getItem(TEST_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredTestAccount[];
    if (!Array.isArray(parsed)) return [];
    let backfilled = false;
    const usedCodes = new Set(parsed.map((a) => a.accountCode).filter(Boolean));
    const normalized = parsed.map((a) => {
      if (a.accountCode) return a;
      let nextCode = generateAccountCode();
      while (usedCodes.has(nextCode)) nextCode = generateAccountCode();
      usedCodes.add(nextCode);
      backfilled = true;
      return { ...a, accountCode: nextCode };
    });
    if (backfilled) {
      saveTestAccounts(normalized);
    }
    return normalized;
  } catch {
    return [];
  }
}

function saveTestAccounts(accounts: StoredTestAccount[]): void {
  const ls = getStorage();
  if (!ls) return;
  try {
    ls.setItem(TEST_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage errors
  }
}

function loadTestSessionUserId(): string | null {
  const ls = getStorage();
  if (!ls) return null;
  try {
    return ls.getItem(TEST_SESSION_KEY);
  } catch {
    return null;
  }
}

function saveTestSessionUserId(userId: string | null): void {
  const ls = getStorage();
  if (!ls) return;
  try {
    if (!userId) ls.removeItem(TEST_SESSION_KEY);
    else ls.setItem(TEST_SESSION_KEY, userId);
  } catch {
    // Ignore storage errors
  }
}

function toProfileFromTest(acc: StoredTestAccount): AuthUserProfile {
  const providerEmails: Partial<Record<AuthProviderId, string>> = {};
  if (acc.linkedProviders.includes('email') && acc.email) {
    providerEmails.email = acc.email;
  }
  if (acc.linkedProviders.includes('google')) {
    providerEmails.google = acc.oauthEmails?.google || acc.email;
  }
  if (acc.linkedProviders.includes('facebook')) {
    providerEmails.facebook = acc.oauthEmails?.facebook || acc.email;
  }
  return {
    id: acc.id,
    accountCode: acc.accountCode,
    email: acc.email,
    fullName: acc.fullName,
    linkedProviders: [...acc.linkedProviders],
    providerEmails,
    isAnonymous: acc.linkedProviders.length === 0 && !acc.email,
  };
}

function notifyTestListeners(profile: AuthUserProfile | null): void {
  testAuthListeners.forEach((cb) => {
    try {
      cb(profile);
    } catch {
      // Ignore listener errors
    }
  });
}

function mapSupabaseUserBase(user: User): AuthUserProfile {
  const providers = new Set<AuthProviderId>();
  const providerEmails: Partial<Record<AuthProviderId, string>> = {};

  const appProv = user.app_metadata?.provider as string | undefined;
  if (appProv === 'email' || appProv === 'google' || appProv === 'facebook') {
    providers.add(appProv);
  }
  (user.identities || []).forEach((ident) => {
    if (
      ident.provider === 'email' ||
      ident.provider === 'google' ||
      ident.provider === 'facebook'
    ) {
      providers.add(ident.provider);
      const idEmail = (ident.identity_data as { email?: string } | undefined)?.email;
      if (idEmail) {
        providerEmails[ident.provider] = idEmail;
      }
    }
  });
  const list = Array.from(providers);
  if (list.length === 0 && user.email) {
    list.push('email');
  }
  if (list.includes('email') && user.email && !providerEmails.email) {
    providerEmails.email = user.email;
  }
  const meta = (user.user_metadata || {}) as Record<string, string | undefined>;
  const fullName =
    meta.full_name || meta.name || user.email?.split('@')[0] || 'Thành viên';

  const isAnon =
    Boolean((user as { is_anonymous?: boolean }).is_anonymous) ||
    (list.length === 0 && !user.email);

  return {
    id: user.id,
    accountCode: deriveFallbackCode(user.id),
    email: user.email || '',
    fullName,
    linkedProviders: list,
    providerEmails,
    avatarUrl: undefined,
    isAnonymous: isAnon,
  };
}

async function resolveSupabaseProfile(user: User | null): Promise<AuthUserProfile | null> {
  if (!user) return null;
  const base = mapSupabaseUserBase(user);
  try {
    if (!base.isAnonymous) {
      try {
        await supabase.rpc('sync_verified_account_memberships');
      } catch {
        // Ignore if migration 003 hasn't been applied yet
      }
    }
    const { data, error } = await supabase.rpc('ensure_user_profile', {
      p_account_code: generateAccountCode(),
      p_full_name: base.fullName,
      p_email: base.email || null,
    });
    if (!error && data && typeof data === 'object' && 'accountCode' in data) {
      return {
        ...base,
        accountCode: String((data as { accountCode: string }).accountCode),
      };
    }
  } catch {
    // Fallback to deterministic code when offline or RPC not deployed yet
  }
  return base;
}

function getOAuthRedirectUrl(): string {
  if (Capacitor.isNativePlatform()) {
    return 'vn.donvi.catgac2026://auth-callback';
  }
  if (typeof window !== 'undefined') {
    return `${window.location.origin}${window.location.pathname}`;
  }
  return '';
}

export function translateAuthError(raw?: string): string {
  if (!raw) return 'Đã xảy ra lỗi xác thực!';
  const lower = raw.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Email hoặc mật khẩu không đúng!';
  }
  if (lower.includes('user already registered') || lower.includes('already exists')) {
    return 'Email này đã được đăng ký trước đó!';
  }
  if (lower.includes('identity is already linked') || lower.includes('already linked to another user')) {
    return 'Tài khoản Google/Facebook này đã được liên kết với một tài khoản khác!';
  }
  if (lower.includes('manual linking is disabled')) {
    return 'Tính năng liên kết tài khoản chưa được bật trên máy chủ Supabase (Allow manual linking)!';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email chưa được xác nhận. Vui lòng kiểm tra hộp thư!';
  }
  if (lower.includes('password should be at least')) {
    return 'Mật khẩu phải có ít nhất 6 ký tự!';
  }
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    return 'Nhà cung cấp đăng nhập này chưa được bật trên máy chủ Supabase!';
  }
  if (lower.includes('anonymous_provider_disabled') || lower.includes('anonymous sign-ins are disabled')) {
    return 'Đăng nhập bằng mã cấp hiện chưa được bật trên máy chủ.';
  }
  if (lower.includes('access_denied')) {
    return 'Bạn đã hủy cấp quyền đăng nhập.';
  }
  return raw;
}

export interface AuthActionResult {
  ok: boolean;
  profile?: AuthUserProfile | null;
  error?: string;
  needsEmailConfirm?: boolean;
  redirected?: boolean;
}

export const authService = {
  isTestSandbox(): boolean {
    return IS_TEST_MODE;
  },

  listSandboxAccounts(): SandboxAccountSummary[] {
    if (!IS_TEST_MODE) return [];
    return loadTestAccounts().map((a) => ({
      id: a.id,
      accountCode: a.accountCode,
      email: a.email,
      fullName: a.fullName,
      linkedProviders: [...a.linkedProviders],
      oauthEmails: a.oauthEmails ? { ...a.oauthEmails } : undefined,
    }));
  },

  findSandboxAccountByQuery(query: string): SandboxAccountSummary | null {
    if (!IS_TEST_MODE) return null;
    const clean = query.trim();
    if (!clean) return null;
    const upper = clean.toUpperCase();
    const lower = clean.toLowerCase();
    const acc = loadTestAccounts().find(
      (a) =>
        a.accountCode.toUpperCase() === upper ||
        a.email.toLowerCase() === lower ||
        a.oauthEmails?.google?.toLowerCase() === lower ||
        a.oauthEmails?.facebook?.toLowerCase() === lower
    );
    if (!acc) return null;
    return {
      id: acc.id,
      accountCode: acc.accountCode,
      email: acc.email,
      fullName: acc.fullName,
      linkedProviders: [...acc.linkedProviders],
      oauthEmails: acc.oauthEmails ? { ...acc.oauthEmails } : undefined,
    };
  },

  consumeOAuthCallbackError(): string | null {
    if (typeof window === 'undefined') return null;
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const hashRaw = window.location.hash.startsWith('#')
        ? window.location.hash.slice(1)
        : window.location.hash;
      const hashParams = new URLSearchParams(hashRaw);

      const err =
        searchParams.get('error_description') ||
        searchParams.get('error') ||
        hashParams.get('error_description') ||
        hashParams.get('error');

      if (!err) return null;

      const cleanUrl = `${window.location.origin}${window.location.pathname}`;
      window.history.replaceState({}, '', cleanUrl);
      return translateAuthError(decodeURIComponent(err));
    } catch {
      return null;
    }
  },

  async getSessionProfile(): Promise<AuthUserProfile | null> {
    if (IS_TEST_MODE) {
      const uid = loadTestSessionUserId();
      if (!uid) return null;
      const acc = loadTestAccounts().find((a) => a.id === uid);
      return acc ? toProfileFromTest(acc) : null;
    }

    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.user) return null;

    if (typeof window !== 'undefined' && window.location.search.includes('code=')) {
      try {
        window.history.replaceState(
          {},
          '',
          `${window.location.origin}${window.location.pathname}`
        );
      } catch {
        // Ignore history errors
      }
    }

    return resolveSupabaseProfile(data.session.user);
  },

  onAuthStateChange(cb: AuthListener): () => void {
    if (IS_TEST_MODE) {
      testAuthListeners.add(cb);
      return () => {
        testAuthListeners.delete(cb);
      };
    }

    let unsubscribed = false;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // Khi URL đang có ?code= từ OAuth redirect, chờ SIGNED_IN sau khi đổi code PKCE xong
      if (
        event === 'INITIAL_SESSION' &&
        !session &&
        typeof window !== 'undefined' &&
        window.location.search.includes('code=')
      ) {
        return;
      }

      // Tránh Navigator Lock deadlock của Supabase JS v2 khi gọi RPC bên trong onAuthStateChange
      setTimeout(() => {
        if (unsubscribed) return;
        if (
          session &&
          typeof window !== 'undefined' &&
          window.location.search.includes('code=')
        ) {
          try {
            window.history.replaceState(
              {},
              '',
              `${window.location.origin}${window.location.pathname}`
            );
          } catch {
            // Ignore history errors
          }
        }
        void resolveSupabaseProfile(session?.user ?? null).then((profile) => {
          if (!unsubscribed) cb(profile);
        });
      }, 0);
    });
    return () => {
      unsubscribed = true;
      data.subscription.unsubscribe();
    };
  },

  async signUpWithEmail(
    email: string,
    password: string,
    fullName: string
  ): Promise<AuthActionResult> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim() || cleanEmail.split('@')[0] || 'Thành viên';
    if (!cleanEmail.includes('@')) {
      return { ok: false, error: 'Email không hợp lệ!' };
    }
    if (password.length < 6) {
      return { ok: false, error: 'Mật khẩu phải có ít nhất 6 ký tự!' };
    }

    if (IS_TEST_MODE) {
      const accounts = loadTestAccounts();
      if (accounts.some((a) => a.email === cleanEmail)) {
        return { ok: false, error: 'Email này đã được đăng ký trước đó!' };
      }
      const usedCodes = new Set(accounts.map((a) => a.accountCode));
      let accountCode = generateAccountCode();
      while (usedCodes.has(accountCode)) accountCode = generateAccountCode();

      const created: StoredTestAccount = {
        id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        accountCode,
        email: cleanEmail,
        password,
        fullName: cleanName,
        linkedProviders: ['email'],
      };
      accounts.push(created);
      saveTestAccounts(accounts);
      saveTestSessionUserId(created.id);
      const profile = toProfileFromTest(created);
      notifyTestListeners(profile);
      return { ok: true, profile };
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: { full_name: cleanName },
        emailRedirectTo: getOAuthRedirectUrl() || undefined,
      },
    });
    if (error) {
      return { ok: false, error: translateAuthError(error.message) };
    }
    if (!data.session && data.user) {
      return { ok: true, profile: null, needsEmailConfirm: true };
    }
    const profile = await resolveSupabaseProfile(data.user);
    return { ok: true, profile };
  },

  async signInWithEmail(email: string, password: string): Promise<AuthActionResult> {
    const cleanEmail = email.trim().toLowerCase();

    if (IS_TEST_MODE) {
      const accounts = loadTestAccounts();
      const matched = accounts.find(
        (a) => a.email === cleanEmail && a.linkedProviders.includes('email')
      );
      if (!matched || matched.password !== password) {
        return { ok: false, error: 'Email hoặc mật khẩu không đúng!' };
      }
      saveTestSessionUserId(matched.id);
      const profile = toProfileFromTest(matched);
      notifyTestListeners(profile);
      return { ok: true, profile };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error) {
      return { ok: false, error: translateAuthError(error.message) };
    }
    const profile = await resolveSupabaseProfile(data.user);
    return { ok: true, profile };
  },

  async signInWithOAuth(
    provider: 'google' | 'facebook',
    hintEmail?: string,
    hintName?: string
  ): Promise<AuthActionResult> {
    if (IS_TEST_MODE) {
      const accounts = loadTestAccounts();
      const normalizedHint = hintEmail?.trim().toLowerCase();

      let matched = accounts.find(
        (a) =>
          a.linkedProviders.includes(provider) &&
          (!normalizedHint ||
            a.email === normalizedHint ||
            a.oauthEmails?.[provider] === normalizedHint)
      );

      if (!matched && normalizedHint) {
        matched = accounts.find((a) => a.email === normalizedHint);
        if (matched && !matched.linkedProviders.includes(provider)) {
          matched.linkedProviders.push(provider);
          matched.oauthEmails = {
            ...(matched.oauthEmails || {}),
            [provider]: normalizedHint,
          };
          saveTestAccounts(accounts);
        }
      }

      if (!matched) {
        const usedCodes = new Set(accounts.map((a) => a.accountCode));
        let accountCode = generateAccountCode();
        while (usedCodes.has(accountCode)) accountCode = generateAccountCode();

        const fallbackEmail =
          normalizedHint ||
          (provider === 'google' ? 'google.user@gac.local' : 'facebook.user@gac.local');
        const labelName =
          hintName?.trim() ||
          (provider === 'google' ? 'Người dùng Google' : 'Người dùng Facebook');
        matched = {
          id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          accountCode,
          email: fallbackEmail,
          password: '',
          fullName: labelName,
          linkedProviders: [provider],
          oauthEmails: { [provider]: fallbackEmail },
        };
        accounts.push(matched);
        saveTestAccounts(accounts);
      }

      saveTestSessionUserId(matched.id);
      const profile = toProfileFromTest(matched);
      notifyTestListeners(profile);
      return { ok: true, profile };
    }

    if (!IS_TEST_MODE && provider === 'google' && Capacitor.isNativePlatform()) {
      try {
        const { rawNonce, hashedNonce } = await createNoncePair();
        const nativeCred = await GoogleSignInNative.signIn({
          webClientId: GOOGLE_WEB_CLIENT_ID,
          hashedNonce,
        });
        if (nativeCred?.idToken) {
          const { data, error } = await supabase.auth.signInWithIdToken({
            provider: 'google',
            token: nativeCred.idToken,
            ...(rawNonce ? { nonce: rawNonce } : {}),
          });
          if (error) {
            return { ok: false, error: translateAuthError(error.message) };
          }
          const profile = await resolveSupabaseProfile(data.user);
          return { ok: true, profile };
        }
      } catch (nativeErr) {
        const msg = String(
          (nativeErr as { message?: string; code?: string })?.message ||
            nativeErr ||
            ''
        ).toLowerCase();
        if (msg.includes('cancel')) {
          return { ok: false, error: 'Bạn đã hủy chọn tài khoản Google.' };
        }
        // Fallback cleanly to OAuth browser + deep link if Credential Manager is unavailable
      }
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: getOAuthRedirectUrl() || undefined,
        ...(provider === 'google'
          ? { queryParams: { prompt: 'select_account' } }
          : {}),
      },
    });
    if (error) {
      return { ok: false, error: translateAuthError(error.message) };
    }
    return { ok: true, redirected: true };
  },

  async linkProvider(
    provider: 'google' | 'facebook',
    hintEmail?: string
  ): Promise<AuthActionResult> {
    if (IS_TEST_MODE) {
      const uid = loadTestSessionUserId();
      if (!uid) return { ok: false, error: 'Chưa đăng nhập!' };
      const accounts = loadTestAccounts();
      const idx = accounts.findIndex((a) => a.id === uid);
      if (idx < 0) return { ok: false, error: 'Không tìm thấy tài khoản!' };

      const targetEmail = hintEmail?.trim().toLowerCase() || accounts[idx].email;

      const conflict = accounts.find(
        (a) =>
          a.id !== uid &&
          (a.oauthEmails?.[provider] === targetEmail ||
            (a.linkedProviders.includes(provider) && a.email === targetEmail))
      );
      if (conflict) {
        return {
          ok: false,
          error: `Tài khoản ${provider === 'google' ? 'Google' : 'Facebook'} (${targetEmail}) đã được liên kết với tài khoản khác!`,
        };
      }

      if (!accounts[idx].linkedProviders.includes(provider)) {
        accounts[idx].linkedProviders.push(provider);
      }
      accounts[idx].oauthEmails = {
        ...(accounts[idx].oauthEmails || {}),
        [provider]: targetEmail,
      };
      saveTestAccounts(accounts);

      const profile = toProfileFromTest(accounts[idx]);
      notifyTestListeners(profile);
      return { ok: true, profile };
    }

    const { error } = await supabase.auth.linkIdentity({
      provider,
      options: {
        redirectTo: getOAuthRedirectUrl() || undefined,
      },
    });
    if (error) {
      return { ok: false, error: translateAuthError(error.message) };
    }
    return { ok: true, redirected: true };
  },

  async unlinkProvider(provider: 'google' | 'facebook'): Promise<AuthActionResult> {
    if (IS_TEST_MODE) {
      const uid = loadTestSessionUserId();
      if (!uid) return { ok: false, error: 'Chưa đăng nhập!' };
      const accounts = loadTestAccounts();
      const idx = accounts.findIndex((a) => a.id === uid);
      if (idx < 0) return { ok: false, error: 'Không tìm thấy tài khoản!' };
      if (accounts[idx].linkedProviders.length <= 1) {
        return {
          ok: false,
          error: 'Phải giữ lại ít nhất 1 phương thức đăng nhập!',
        };
      }
      accounts[idx].linkedProviders = accounts[idx].linkedProviders.filter(
        (p) => p !== provider
      );
      if (accounts[idx].oauthEmails) {
        delete accounts[idx].oauthEmails![provider];
      }
      saveTestAccounts(accounts);
      const profile = toProfileFromTest(accounts[idx]);
      notifyTestListeners(profile);
      return { ok: true, profile };
    }

    const { data, error: identErr } = await supabase.auth.getUserIdentities();
    if (identErr || !data) {
      return {
        ok: false,
        error: translateAuthError(identErr?.message) || 'Không lấy được danh sách liên kết',
      };
    }
    if (data.identities.length <= 1) {
      return {
        ok: false,
        error: 'Phải giữ lại ít nhất 1 phương thức đăng nhập!',
      };
    }
    const target = data.identities.find((i) => i.provider === provider);
    if (!target) {
      return { ok: false, error: 'Tài khoản chưa liên kết phương thức này!' };
    }
    const { error } = await supabase.auth.unlinkIdentity(target);
    if (error) {
      return { ok: false, error: translateAuthError(error.message) };
    }
    const profile = await this.getSessionProfile();
    return { ok: true, profile };
  },

  async setOrUpdateEmailPassword(
    email: string,
    newPassword: string
  ): Promise<AuthActionResult> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) {
      return { ok: false, error: 'Email không hợp lệ!' };
    }
    if (newPassword.length < 6) {
      return { ok: false, error: 'Mật khẩu phải có ít nhất 6 ký tự!' };
    }

    if (IS_TEST_MODE) {
      const uid = loadTestSessionUserId();
      if (!uid) return { ok: false, error: 'Chưa đăng nhập!' };
      const accounts = loadTestAccounts();
      const idx = accounts.findIndex((a) => a.id === uid);
      if (idx < 0) return { ok: false, error: 'Không tìm thấy tài khoản!' };

      const emailConflict = accounts.find(
        (a) => a.id !== uid && a.email === cleanEmail
      );
      if (emailConflict) {
        return { ok: false, error: 'Email này đã thuộc về một tài khoản khác!' };
      }

      accounts[idx].email = cleanEmail;
      accounts[idx].password = newPassword;
      if (!accounts[idx].linkedProviders.includes('email')) {
        accounts[idx].linkedProviders.unshift('email');
      }
      saveTestAccounts(accounts);
      const profile = toProfileFromTest(accounts[idx]);
      notifyTestListeners(profile);
      return { ok: true, profile };
    }

    const currentProfile = await this.getSessionProfile();
    const emailChanged =
      Boolean(cleanEmail) && cleanEmail !== (currentProfile?.email || '').toLowerCase();

    const { error } = await supabase.auth.updateUser({
      ...(emailChanged ? { email: cleanEmail } : {}),
      password: newPassword,
    });
    if (error) {
      return { ok: false, error: translateAuthError(error.message) };
    }
    const profile = await this.getSessionProfile();
    return { ok: true, profile };
  },

  async requestPasswordReset(email: string): Promise<AuthActionResult> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) {
      return { ok: false, error: 'Vui lòng nhập email hợp lệ!' };
    }

    if (IS_TEST_MODE) {
      const accounts = loadTestAccounts();
      const exists = accounts.some(
        (a) => a.email === cleanEmail && a.linkedProviders.includes('email')
      );
      if (!exists) {
        return { ok: false, error: 'Không tìm thấy tài khoản Email này trong Sandbox!' };
      }
      return { ok: true };
    }

    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: getOAuthRedirectUrl() || undefined,
    });
    if (error) {
      return { ok: false, error: translateAuthError(error.message) };
    }
    return { ok: true };
  },

  async updateProfileName(fullName: string): Promise<AuthActionResult> {
    const cleanName = fullName.trim();
    if (!cleanName) {
      return { ok: false, error: 'Họ và tên không được để trống!' };
    }

    if (IS_TEST_MODE) {
      const uid = loadTestSessionUserId();
      if (!uid) return { ok: false, error: 'Chưa đăng nhập!' };
      const accounts = loadTestAccounts();
      const idx = accounts.findIndex((a) => a.id === uid);
      if (idx < 0) return { ok: false, error: 'Không tìm thấy tài khoản!' };
      accounts[idx].fullName = cleanName;
      saveTestAccounts(accounts);
      const profile = toProfileFromTest(accounts[idx]);
      notifyTestListeners(profile);
      return { ok: true, profile };
    }

    const { error } = await supabase.auth.updateUser({
      data: { full_name: cleanName },
    });
    if (error) {
      return { ok: false, error: translateAuthError(error.message) };
    }
    const profile = await this.getSessionProfile();
    return { ok: true, profile };
  },

  async signInAnonymously(displayName?: string): Promise<AuthUserProfile> {
    const cleanName = displayName?.trim() || 'Thành viên xem lịch';
    if (IS_TEST_MODE) {
      const accounts = loadTestAccounts();
      const newAcc: StoredTestAccount = {
        id: `usr_${Math.random().toString(36).slice(2, 10)}`,
        accountCode: generateAccountCode(),
        email: '',
        password: '',
        fullName: cleanName,
        linkedProviders: [],
      };
      accounts.push(newAcc);
      saveTestAccounts(accounts);
      saveTestSessionUserId(newAcc.id);
      const profile = toProfileFromTest(newAcc);
      notifyTestListeners(profile);
      return profile;
    }

    const { data, error } = await supabase.auth.signInAnonymously({
      options: {
        data: {
          full_name: cleanName,
        },
      },
    });
    if (error || !data.user) {
      throw new Error(translateAuthError(error?.message || 'Không thể tạo phiên đăng nhập bằng mã.'));
    }
    const profile = await resolveSupabaseProfile(data.user);
    if (!profile) {
      throw new Error('Không thể khởi tạo phiên đăng nhập bằng mã.');
    }
    return profile;
  },

  initNativeAuthDeepLink(): () => void {
    if (IS_TEST_MODE || !Capacitor.isNativePlatform()) {
      return () => {};
    }
    let active = true;
    void CapacitorApp.getLaunchUrl().then((res) => {
      if (active && res?.url) {
        void handleNativeAuthCallbackUrl(res.url);
      }
    });
    const listenerPromise = CapacitorApp.addListener('appUrlOpen', ({ url }) => {
      if (active && url) {
        void handleNativeAuthCallbackUrl(url);
      }
    });
    return () => {
      active = false;
      void listenerPromise.then((handle) => handle.remove()).catch(() => undefined);
    };
  },

  async signOut(): Promise<void> {
    if (IS_TEST_MODE) {
      saveTestSessionUserId(null);
      notifyTestListeners(null);
      return;
    }
    if (Capacitor.isNativePlatform()) {
      await GoogleSignInNative.signOut().catch(() => undefined);
    }
    await supabase.auth.signOut();
  },
};
