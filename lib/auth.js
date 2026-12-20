import crypto from 'crypto';
import { cookies } from 'next/headers';
import { load } from './db';

export const hash = (pw, salt = crypto.randomBytes(16).toString('hex')) =>
  salt + ':' + crypto.scryptSync(pw, salt, 32).toString('hex');

export const verify = (pw, h) => {
  const a = Buffer.from(hash(pw, h.split(':')[0]));
  const b = Buffer.from(h);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

export async function currentUser() {
  const t = cookies().get('sid')?.value;
  if (!t) return null;
  const d = await load();
  const s = d.sessions.find((x) => x.token === t);
  return s ? d.users.find((u) => u.id === s.uid) || null : null;
}

export const publicUser = (u) => u && { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role };
