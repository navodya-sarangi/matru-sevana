import { NextResponse as R } from 'next/server';
import { load, save, uid } from '../../../lib/db';
import { currentUser } from '../../../lib/auth';

export const dynamic = 'force-dynamic';
const s = (v, n = 300) => String(v ?? '').trim().slice(0, n);
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, s(o?.[k])]));
const MOTHER = ['name', 'phone', 'age', 'blood', 'lmp', 'edd', 'area', 'midwife', 'conditions'];
const CHILD = ['name', 'dob', 'sex', 'birthWeight'];
const err = (m, status) => ({ e: R.json({ error: m }, { status }) });

// Mothers can only touch their own data. Midwives pick a mother with ?mother=<id>.
async function who(req) {
  const u = await currentUser();
  if (!u) return err('Please log in', 401);
  const d = await load();
  const m = u.role === 'mother' ? u.id : new URL(req.url).searchParams.get('mother');
  if (!d.users.some((x) => x.id === m && x.role === 'mother')) return err('Mother not found', 404);
  return { u, d, m };
}

export async function GET(req) {
  const { e, d, m } = await who(req);
  if (e) return e;
  return R.json({
    profile: d.profiles[m] || {},
    appts: d.appts.filter((x) => x.m === m),
    records: d.records.filter((x) => x.m === m),
    msgs: d.msgs.filter((x) => x.m === m),
  });
}

export async function POST(req) {
  const { e, u, d, m } = await who(req);
  if (e) return e;
  const { kind, data } = await req.json();
  if (kind === 'mother' || kind === 'child') {
    if (u.role !== 'mother') return R.json({ error: 'Only the mother can edit the profile' }, { status: 403 });
    d.profiles[m] = { ...(d.profiles[m] || {}), [kind]: pick(data, kind === 'mother' ? MOTHER : CHILD) };
  } else if (kind === 'appt') {
    const a = pick(data, ['date', 'time', 'place', 'note']);
    if (!a.date || !a.time) return R.json({ error: 'Date and time are required' }, { status: 400 });
    d.appts.push({ id: uid(), m, by: u.role, ...a });
  } else if (kind === 'record') {
    const r = pick(data, ['who', 'type', 'title', 'date', 'note']);
    if (!r.title || !r.date) return R.json({ error: 'Title and date are required' }, { status: 400 });
    d.records.push({ id: uid(), m, ...r });
  } else if (kind === 'msg') {
    const text = s(data?.text, 2000);
    if (!text) return R.json({ error: 'Message is empty' }, { status: 400 });
    d.msgs.push({ id: uid(), m, from: u.role, name: u.name, text, ts: Date.now() });
  } else return R.json({ error: 'Unknown kind' }, { status: 400 });
  await save(d);
  return R.json({ ok: true });
}

export async function DELETE(req) {
  const { e, d, m } = await who(req);
  if (e) return e;
  const p = new URL(req.url).searchParams, kind = p.get('kind'), id = p.get('id');
  if (!['appts', 'records'].includes(kind)) return R.json({ error: 'Bad kind' }, { status: 400 });
  d[kind] = d[kind].filter((x) => !(x.id === id && x.m === m));
  await save(d);
  return R.json({ ok: true });
}
