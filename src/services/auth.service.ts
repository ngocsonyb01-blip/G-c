import { Capacitor } from '@capacitor/core';
import type { User } from '@supabase/supabase-js';
import { AuthProviderId, AuthUserProfile } from '../types/duty.types';
import { supabase } from './supabase.client';

const IS_TEST_MODE =
  import.meta.env.VITE_TEST_MODE === 'true' || import.meta.env.MODE === 'test';

const TEST_ACCOUNTS_KEY = 'gac_test_accounts_v1';
const TEST_SESSION_KEY = 'gac_test_auth_session_v1';

interface StoredTestAccount {
  id: string;
  email: string;
  password: string;
  fullName: string;
  linkedProviders: AuthProviderId[];
  oauthEmails?: Partial<Record<'google' | 'facebook', string>>;
}

type AuthListener = (profile: AuthUserProfile | null) => void;
const testAuthListeners = new Set<AuthListener>();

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
    return Array.isArray(parsed) ? parsed : [];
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
  return {
    id: acc.id,
    email: acc.email,
    fullName: acc.fullName,
    linkedProviders: [...acc.linkedProviders],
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

function mapSupabaseUser(user: User | null): AuthUserProfile | null {
  if (!user) return null;
  const providers = new Set<AuthProviderId>();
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
    }
  });
  const list = Array.from(providers);
  if (list.length === 0 && user.email) {
    list.push('email');
  }
  const meta = (user.user_metadata || {}) as Record<string, string | undefined>;
  const fullName =
    meta.full_name || meta.name || user.email?.split('@')[0] || 'Thành viên';

  return {
    id: user.id,
    email: user.email || '',
    fullName,
    linkedProviders: list,
    avatarUrl: meta.avatar_url || meta.picture,
  };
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

  async getSessionProfile(): Promise<AuthUserProfile | null> {
    if (IS_TEST_MODE) {
      const uid = loadTestSessionUserId();
      if (!uid) return null;
      const acc = loadTestAccounts().find((a) => a.id === uid);
      return acc ? toProfileFromTest(acc) : null;
    }

    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    return mapSupabaseUser(data.user);
  },

  onAuthStateChange(cb: AuthListener): () => void {
    if (IS_TEST_MODE) {
      testAuthListeners.add(cb);
      return () => {
        testAuthListeners.delete(cb);
      };
    }

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      cb(mapSupabaseUser(session?.user ?? null));
    });
    return () => {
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

    if (IS_TEST_MODE) {
      const accounts = loadTestAccounts();
      if (accounts.some((a) => a.email === cleanEmail)) {
        return { ok: false, error: 'Email này đã được đăng ký trước đó!' };
      }
      const created: StoredTestAccount = {
        id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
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
      return { ok: false, error: error.message };
    }
    if (!data.session && data.user) {
      return { ok: true, profile: null, needsEmailConfirm: true };
    }
    return { ok: true, profile: mapSupabaseUser(data.user) };
  },

  async signInWithEmail(email: string, password: string): Promise<AuthActionResult> {
    const cleanEmail = email.trim().toLowerCase();

    if (IS_TEST_MODE) {
      const accounts = loadTestAccounts();
      const matched = accounts.find((a) => a.email === cleanEmail);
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
      return { ok: false, error: error.message };
    }
    return { ok: true, profile: mapSupabaseUser(data.user) };
  },

  async signInWithOAuth(
    provider: 'google' | 'facebook',
    hintEmail?: string
  ): Promise<AuthActionResult> {
    if (IS_TEST_MODE) {
      const accounts = loadTestAccounts();
      const normalizedHint = hintEmail?.trim().toLowerCase();

      // Tìm tài khoản đã liên kết provider này hoặc trùng email để vào đúng 1 tài khoản duy nhất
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
        const fallbackEmail =
          normalizedHint ||
          (provider === 'google' ? 'google.user@gac.local' : 'facebook.user@gac.local');
        const labelName =
          provider === 'google' ? 'Người dùng Google' : 'Người dùng Facebook';
        matched = {
          id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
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

    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: getOAuthRedirectUrl() || undefined,
      },
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true, redirected: true };
  },

  async linkProvider(provider: 'google' | 'facebook'): Promise<AuthActionResult> {
    if (IS_TEST_MODE) {
      const uid = loadTestSessionUserId();
      if (!uid) return { ok: false, error: 'Chưa đăng nhập!' };
      const accounts = loadTestAccounts();
      const idx = accounts.findIndex((a) => a.id === uid);
      if (idx < 0) return { ok: false, error: 'Không tìm thấy tài khoản!' };
      if (!accounts[idx].linkedProviders.includes(provider)) {
        accounts[idx].linkedProviders.push(provider);
        accounts[idx].oauthEmails = {
          ...(accounts[idx].oauthEmails || {}),
          [provider]: accounts[idx].email,
        };
        saveTestAccounts(accounts);
      }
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
      return { ok: false, error: error.message };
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
      saveTestAccounts(accounts);
      const profile = toProfileFromTest(accounts[idx]);
      notifyTestListeners(profile);
      return { ok: true, profile };
    }

    const { data, error: identErr } = await supabase.auth.getUserIdentities();
    if (identErr || !data) {
      return { ok: false, error: identErr?.message || 'Không lấy được danh sách liên kết' };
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
      return { ok: false, error: error.message };
    }
    const profile = await this.getSessionProfile();
    return { ok: true, profile };
  },

  async signOut(): Promise<void> {
    if (IS_TEST_MODE) {
      saveTestSessionUserId(null);
      notifyTestListeners(null);
      return;
    }
    await supabase.auth.signOut();
  },
};
