import { NextResponse as R } from 'next/server';
import { load } from '../../../lib/db';
import { currentUser } from '../../../lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const u = await currentUser();
  if (!u || u.role !== 'midwife') return R.json({ error: 'Midwives only' }, { status: 403 });
  const d = await load();
  const mothers = d.users.filter((x) => x.role === 'mother').map((x) => ({
    id: x.id, name: x.name, email: x.email, phone: x.phone, area: d.profiles[x.id]?.mother?.area || '',
    next: d.appts.filter((a) => a.m === x.id && a.date >= new Date().toISOString().slice(0, 10))
      .sort((a, b) => a.date.localeCompare(b.date))[0]?.date || null,
  }));
  return R.json({ mothers });
}
