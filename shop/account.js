import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { loginName } from './phones.js';

// Kept apart from the admin panel's own sign-in
const STORAGE_KEY = 'poise-and-plush-customer';
let client;

/** The sign-in library is only downloaded when someone signs in or is already signed in. */
async function auth() {
  if (!client) {
    client = (async () => {
      if (!window.supabase?.createClient) {
        await new Promise((ok, fail) => {
          const s = document.createElement('script');
          s.src = '/assets/supabase.js';
          s.onload = ok;
          s.onerror = () => fail(new Error('Could not connect. Please check your internet connection.'));
          document.head.append(s);
        });
      }
      return window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: STORAGE_KEY, detectSessionInUrl: false } }).auth;
    })();
    client.catch(() => { client = null; });
  }
  return client;
}

export async function signIn(phone, password) {
  const { error } = await (await auth()).signInWithPassword({ email: loginName(phone), password });
  if (error) {
    if (error.code === 'invalid_credentials') throw new Error('That mobile number or password is not right.');
    if (error.status === 429) throw new Error('Too many tries. Please wait a few minutes and try again.');
    throw new Error('Could not sign you in. Please try again.');
  }
}
export async function signOut() {
  await (await auth()).signOut({ scope: 'local' });
}
export async function changePassword(password) {
  const { error } = await (await auth()).updateUser({ password });
  if (error) throw new Error(error.code === 'same_password' ? 'That is already your password.' : error.code === 'weak_password' ? 'That password is too easy to guess.' : 'Could not change the password. Please sign out, sign in and try again.');
}

/** Headers that tell our server who is signed in. Empty for guests. */
export async function authHeaders() {
  let saved = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch {}
  if (!saved && !client) return {};
  try {
    const { data } = await (await auth()).getSession();
    return data.session ? { authorization: `Bearer ${data.session.access_token}` } : {};
  } catch {
    return {};
  }
}

/** The signed-in customer with their orders, or null. */
export async function loadAccount() {
  const headers = await authHeaders();
  if (!headers.authorization) return null;
  const r = await fetch('/api/account', { headers });
  if (r.status === 401) {
    await signOut().catch(() => {});
    return null;
  }
  if (!r.ok) throw new Error('Could not load your account. Please try again.');
  return r.json();
}
