import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { cookies } from 'next/headers';
import { query } from './db';

export type UserRow = {
  id: number;
  username: string;
  password_hash: string;
  role: 'admin' | 'operator';
  status: 'pending' | 'active' | 'inactive';
  display_name: string;
  phone: string | null;
  email: string | null;
  admin_id: number | null;
  member_number: string | null;
  class: string;
  valid_until: string | null;
  must_change_password: boolean;
  created_at: string;
};

const COOKIE = 'raas_session';
const SESSION_DAYS = 7;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(
  plain: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function createSession(userId: number): Promise<string> {
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await query(
    'INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
    [userId, hashToken(token), expires.toISOString()],
  );
  cookies().set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    expires,
  });
  return token;
}

export async function getSessionUser(): Promise<UserRow | null> {
  const token = cookies().get(COOKIE)?.value;
  if (!token) return null;
  const { rows } = await query<{ token_hash: string; user_id: number; expires_at: string }>(
    'SELECT user_id, expires_at FROM sessions WHERE token_hash = $1',
    [hashToken(token)],
  );
  const session = rows[0];
  if (!session) return null;
  if (new Date(session.expires_at).getTime() < Date.now()) {
    await query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
    return null;
  }
  const user = await query<UserRow>('SELECT * FROM users WHERE id = $1', [
    session.user_id,
  ]);
  return user.rows[0] ?? null;
}

export async function destroySession(): Promise<void> {
  const token = cookies().get(COOKIE)?.value;
  if (token) {
    await query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
  }
  cookies().set(COOKIE, '', { httpOnly: true, path: '/', expires: new Date(0) });
}

export function formatPhone(digits: string | null | undefined): string {
  if (!digits) return '—';
  const d = digits.replace(/\D/g, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return digits;
}

export function whatsappLink(digits: string | null | undefined): string | null {
  if (!digits) return null;
  const d = digits.replace(/\D/g, '');
  if (!d) return null;
  return `https://wa.me/55${d}`;
}

export function levelFor(xp: number): { level: number; title: string } {
  const level = Math.min(51, Math.floor(xp / 100) + 1);
  let title = 'Novato';
  if (xp >= 1000) title = 'Elite';
  else if (xp >= 500) title = 'Veterano';
  else if (xp >= 100) title = 'Operador';
  return { level, title };
}
