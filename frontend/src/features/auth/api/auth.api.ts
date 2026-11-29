import { api } from '../../../shared/api/client';
import { useAuthStore, type TokenPair, type User } from '../store/auth.store';

/** POST /auth/register body (spec v2: surname, name, phone, email, password). */
export interface RegisterInput {
  surname: string;
  name: string;
  phone: string;
  email: string;
  password: string;
}

/** GET /me — the caller's profile (ES-12). */
export function fetchMe(signal?: AbortSignal): Promise<User> {
  return api<User>('/me', { signal });
}

/** POST /auth/login → token pair, then loads the profile (ES-08). */
export async function login(email: string, password: string): Promise<User> {
  const pair = await api<TokenPair>('/auth/login', {
    method: 'POST',
    body: { email: email.trim(), password },
    auth: false,
  });

  useAuthStore.getState().setTokens(pair);
  try {
    const user = await fetchMe();
    useAuthStore.getState().setUser(user);
    return user;
  } catch (e) {
    useAuthStore.getState().clear();
    throw e;
  }
}

/** POST /auth/register, then signs the new user in (ES-07). */
export async function register(input: RegisterInput): Promise<User> {
  await api('/auth/register', {
    method: 'POST',
    body: {
      surname: input.surname.trim(),
      name: input.name.trim(),
      phone: input.phone.trim(),
      email: input.email.trim(),
      password: input.password,
    },
    auth: false,
  });
  return login(input.email, input.password);
}

/** POST /auth/logout revokes the refresh token (ES-10); local session is cleared regardless. */
export async function logout(): Promise<void> {
  const { refreshToken, clear } = useAuthStore.getState();
  try {
    if (refreshToken) {
      await api('/auth/logout', { method: 'POST', body: { refreshToken }, auth: false });
    }
  } catch {
    // Network or already-revoked token: the user still ends up signed out locally.
  } finally {
    clear();
  }
}
