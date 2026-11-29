import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { readJson, writeJson } from './storage';

/**
 * Comptes de démonstration.
 * Le site n'a pas de serveur : les comptes et les sessions sont stockés uniquement
 * dans le navigateur du visiteur. Ce module ne doit pas être présenté comme une
 * authentification sécurisée en production.
 */
export type StoredUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
  countryCode: string;
  passwordHash: string;
  referralCode: string;
  referredBy: string | null;
  createdAt: string;
};

export type Session = { userId: string };

const USERS_KEY = 'smg.users.v1';
const SESSION_KEY = 'smg.session.v1';

export const DEMO_NOTE =
  'Comptes de démonstration : les données restent dans ce navigateur, aucun serveur n’est connecté.';

async function hashPassword(password: string, email: string): Promise<string> {
  const value = `${email.toLowerCase()}::${password}`;
  try {
    if (crypto?.subtle) {
      const bytes = new TextEncoder().encode(value);
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest))
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // crypto.subtle indisponible (contexte non sécurisé) : repli ci-dessous.
  }
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return `fallback-${Math.abs(hash).toString(16)}`;
}

function randomId(): string {
  if (crypto?.randomUUID) return crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createReferralCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'SMG';
  for (let index = 0; index < 5; index += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function readUsers(): StoredUser[] {
  return readJson<StoredUser[]>(USERS_KEY, []);
}

function writeUsers(users: StoredUser[]): void {
  writeJson(USERS_KEY, users);
}

export type AuthResult = { ok: true } | { ok: false; error: string };

type AuthContextValue = {
  user: StoredUser | null;
  ready: boolean;
  signup: (input: {
    name: string;
    email: string;
    phone: string;
    countryCode: string;
    password: string;
    referral?: string;
  }) => Promise<AuthResult>;
  login: (input: { email: string; password: string }) => Promise<AuthResult>;
  logout: () => void;
  updateProfile: (patch: { name?: string; phone?: string; countryCode?: string }) => AuthResult;
  changePassword: (current: string, next: string) => Promise<AuthResult>;
  referredCount: number;
  referralLink: string;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<StoredUser | null>(null);
  const [ready, setReady] = useState(false);
  const [referredCount, setReferredCount] = useState(0);

  useEffect(() => {
    const session = readJson<Session | null>(SESSION_KEY, null);
    if (session) {
      const found = readUsers().find((candidate) => candidate.id === session.userId);
      if (found) setUser(found);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!user) {
      setReferredCount(0);
      return;
    }
    setReferredCount(readUsers().filter((candidate) => candidate.referredBy === user.referralCode).length);
  }, [user]);

  const signup = useCallback<AuthContextValue['signup']>(async (input) => {
    const email = input.email.trim().toLowerCase();
    const users = readUsers();
    if (users.some((candidate) => candidate.email === email)) {
      return { ok: false, error: 'Un compte utilise déjà cette adresse email.' };
    }
    const referral = input.referral?.trim().toUpperCase() ?? '';
    const newUser: StoredUser = {
      id: randomId(),
      name: input.name.trim(),
      email,
      phone: input.phone.trim(),
      countryCode: input.countryCode,
      passwordHash: await hashPassword(input.password, email),
      referralCode: createReferralCode(),
      referredBy:
        referral && users.some((candidate) => candidate.referralCode === referral) ? referral : null,
      createdAt: new Date().toISOString(),
    };
    writeUsers([...users, newUser]);
    writeJson(SESSION_KEY, { userId: newUser.id } satisfies Session);
    setUser(newUser);
    setReferredCount(0);
    return { ok: true };
  }, []);

  const login = useCallback<AuthContextValue['login']>(async (input) => {
    const email = input.email.trim().toLowerCase();
    const users = readUsers();
    const found = users.find((candidate) => candidate.email === email);
    if (!found) {
      return { ok: false, error: 'Aucun compte enregistré sur cet appareil avec cet email.' };
    }
    const hash = await hashPassword(input.password, email);
    if (hash !== found.passwordHash) {
      return { ok: false, error: 'Mot de passe incorrect.' };
    }
    writeJson(SESSION_KEY, { userId: found.id } satisfies Session);
    setUser(found);
    return { ok: true };
  }, []);

  const logout = useCallback(() => {
    try {
      window.localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignoré : la session en mémoire est de toute façon réinitialisée.
    }
    setUser(null);
  }, []);

  const updateProfile = useCallback<AuthContextValue['updateProfile']>(
    (patch) => {
      if (!user) return { ok: false, error: 'Vous devez être connecté.' };
      const users = readUsers();
      const updated: StoredUser = {
        ...user,
        name: patch.name?.trim() || user.name,
        phone: patch.phone?.trim() || user.phone,
        countryCode: patch.countryCode ?? user.countryCode,
      };
      writeUsers(users.map((candidate) => (candidate.id === user.id ? updated : candidate)));
      setUser(updated);
      return { ok: true };
    },
    [user],
  );

  const changePassword = useCallback<AuthContextValue['changePassword']>(
    async (current, next) => {
      if (!user) return { ok: false, error: 'Vous devez être connecté.' };
      const hash = await hashPassword(current, user.email);
      if (hash !== user.passwordHash) {
        return { ok: false, error: 'Le mot de passe actuel est incorrect.' };
      }
      const users = readUsers();
      const updated: StoredUser = {
        ...user,
        passwordHash: await hashPassword(next, user.email),
      };
      writeUsers(users.map((candidate) => (candidate.id === user.id ? updated : candidate)));
      setUser(updated);
      return { ok: true };
    },
    [user],
  );

  const referralLink = useMemo(() => {
    if (!user) return '';
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}#/inscription?ref=${user.referralCode}`;
  }, [user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      ready,
      signup,
      login,
      logout,
      updateProfile,
      changePassword,
      referredCount,
      referralLink,
    }),
    [user, ready, signup, login, logout, updateProfile, changePassword, referredCount, referralLink],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth doit être utilisé dans AuthProvider.');
  return context;
}
