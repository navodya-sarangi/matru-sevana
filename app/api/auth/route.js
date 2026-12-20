import { NextResponse as R } from 'next/server';
import { cookies } from 'next/headers';
import crypto from 'crypto';
import { load, save, uid } from '../../../lib/db';
import { currentUser, hash, verify, publicUser } from '../../../lib/auth';

export const dynamic = 'force-dynamic';
const bad = (error, status = 400) => R.json({ error }, { status });
const s = (v, n = 100) => String(v ?? '').trim().slice(0, n);

export async function GET() {
  return R.json({ user: publicUser(await currentUser()) });
}

export async function POST(req) {
  const b = await req.json();
  const d = await load();
  if (b.action === 'logout') {
    d.sessions = d.sessions.filter((x) => x.token !== cookies().get('sid')?.value);
    await save(d);
    cookies().delete('sid');
    return R.json({ ok: true });
  }
  const email = s(b.email, 120).toLowerCase(), phone = s(b.phone, 20), password = s(b.password, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad('Please enter a valid email address');
  let user;
  if (b.action === 'register') {
    if (password.length < 6) return bad('Password must be at least 6 characters');
    if (d.users.some((u) => u.email === email)) return bad('This email is already registered');
    const role = b.role === 'midwife' ? 'midwife' : 'mother';
    const typed = String(b.code ?? '').trim();
    const codeHash = crypto.createHash('sha256').update(typed).digest('hex');
    if (role === 'midwife') {
      const codes = (process.env.MIDWIFE_CODES || process.env.MIDWIFE_CODE || 'change-this-code')
        .split(',').map((c) => c.trim()).filter(Boolean);
      if (!codes.includes(typed)) return bad('Invalid midwife access code', 403);
      // Codes are single-use, except in public demo mode
      if (process.env.DEMO_MODE !== 'true' && d.users.some((u) => u.codeHash === codeHash))
        return bad('This access code has already been used', 403);
    }
    user = { id: uid(), name: s(b.name), email, phone, role, pw: hash(password), ...(role === 'midwife' && { codeHash }) };
    d.users.push(user);
  } else {
    user = d.users.find((u) => u.email === email);
    if (!user || !verify(password, user.pw)) return bad('Wrong email or password', 401);
  }
  const token = crypto.randomBytes(32).toString('hex');
  d.sessions.push({ token, uid: user.id });
  await save(d);
  cookies().set('sid', token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 30 });
  return R.json({ user: publicUser(user) });
}
