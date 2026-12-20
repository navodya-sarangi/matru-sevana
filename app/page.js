'use client';
import { useEffect, useState, useCallback } from 'react';

const api = async (url, opt) => {
  const r = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opt });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong');
  return j;
};
const fd = (e) => Object.fromEntries(new FormData(e.target));
const D = (s) => new Date(s + 'T00:00:00');
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const dd = (a, b) => Math.round((b - a) / 864e5);
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const fmt = (s) => D(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const TYPES = ['Vaccine', 'Medicine', 'Illness', 'Test'];
const TABS = [['home', 'Profile'], ['appts', 'Clinic visits'], ['rec', 'Health records'], ['ask', 'Ask midwife']];

const countdown = (a) => { const n = dd(today(), D(a.date)); return n < 0 ? 'Past' : n === 0 ? 'Today!' : n === 1 ? 'Tomorrow' : `In ${n} days`; };
function ageText(dob) {
  const n = dd(D(dob), today());
  if (n < 60) return `${n} days old`;
  const m = Math.floor(n / 30.44);
  if (m < 24) return `${m} months old`;
  const y = Math.floor(n / 365.25), rm = m % 12;
  return `${y} years${rm ? ` ${rm} months` : ''} old`;
}

export default function Page() {
  const [user, setUser] = useState(undefined);
  useEffect(() => { api('/api/auth').then((j) => setUser(j.user)).catch(() => setUser(null)); }, []);
  if (user === undefined) return <p className="wrap">Loading…</p>;
  if (!user) return <Auth onDone={setUser} />;
  return <App user={user} onOut={() => setUser(null)} />;
}

function Auth({ onDone }) {
  const [mode, setMode] = useState('login');
  const [role, setRole] = useState('mother');
  const [err, setErr] = useState('');
  const go = async (e) => {
    e.preventDefault(); setErr('');
    try { onDone((await api('/api/auth', { method: 'POST', body: JSON.stringify({ action: mode, role, ...fd(e) }) })).user); }
    catch (x) { setErr(x.message); }
  };
  return (
    <div className="wrap">
      <section className="card" style={{ marginTop: 40 }}>
        <h1>🤱 Matru Sevana</h1>
        <p className="mut">Stay connected with your midwife, even on workdays.</p>
        <form onSubmit={go}>
          {mode === 'register' && <>
            <label>Full name</label><input name="name" required />
            <label>I am a</label>
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="mother">Mother</option><option value="midwife">Midwife</option>
            </select></>}
          <label>Email</label><input name="email" type="email" required />
          {mode === 'register' && <><label>Phone number (optional)</label><input name="phone" type="tel" /></>}
          <label>Password</label><input name="password" type="password" minLength={6} required />
          {mode === 'register' && role === 'midwife' && <><label>Midwife access code</label><input name="code" required />{process.env.NEXT_PUBLIC_DEMO_CODE && <p className="mut">Demo midwife code: <b>{process.env.NEXT_PUBLIC_DEMO_CODE}</b></p>}</>}
          {err && <p className="alert">{err}</p>}
          <button className="btn">{mode === 'login' ? 'Log in' : 'Create account'}</button>
        </form>
        <p><button className="btn ghost" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}</button></p>
      </section>
    </div>
  );
}

function App({ user, onOut }) {
  const isM = user.role === 'midwife';
  const [mothers, setMothers] = useState([]);
  const [sel, setSel] = useState(isM ? null : user.id);
  const [tab, setTab] = useState('home');
  const [flt, setFlt] = useState('all');
  const [data, setData] = useState(null);
  const q = sel ? `?mother=${sel}` : '';

  const reload = useCallback(() => { if (sel) api('/api/data' + q).then(setData).catch(() => {}); }, [sel]); // eslint-disable-line
  useEffect(() => { setData(null); reload(); const t = setInterval(reload, 15000); return () => clearInterval(t); }, [reload]);
  useEffect(() => { if (isM) api('/api/mothers').then((j) => setMothers(j.mothers)); }, [isM]);

  const post = async (kind, d) => { await api('/api/data' + q, { method: 'POST', body: JSON.stringify({ kind, data: d }) }); reload(); };
  const del = async (kind, id) => { await api(`/api/data${q}${q ? '&' : '?'}kind=${kind}&id=${id}`, { method: 'DELETE' }); reload(); };
  const sub = (kind) => async (e) => { e.preventDefault(); const f = e.target, d = fd(e); await post(kind, d); if (kind !== 'mother' && kind !== 'child') f.reset(); };
  const logout = async () => { await api('/api/auth', { method: 'POST', body: JSON.stringify({ action: 'logout' }) }); onOut(); };

  // Browser reminders (24h and 1h before) while the site is open
  useEffect(() => {
    if (!data || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const fired = JSON.parse(sessionStorage.getItem('fired') || '{}');
    data.appts.forEach((a) => {
      const t = new Date(`${a.date}T${a.time}`).getTime() - Date.now();
      [[864e5, 'Tomorrow'], [36e5, 'In one hour']].forEach(([w, txt]) => {
        if (t > 0 && t <= w && !fired[a.id + w]) { fired[a.id + w] = 1; new Notification('Clinic reminder', { body: `${txt}: ${a.time} at ${a.place}` }); }
      });
    });
    sessionStorage.setItem('fired', JSON.stringify(fired));
  }, [data]);

  const m = data?.profile.mother || {}, c = data?.profile.child || {};
  const chosen = mothers.find((x) => x.id === sel);

  const hero = () => {
    if (c.dob && dd(D(c.dob), today()) >= 0)
      return <section className="card hero"><div>{c.name || 'Baby'}</div><div className="big">{ageText(c.dob)}</div><div>Born {fmt(c.dob)}. Every record you add stays on this profile for life.</div></section>;
    if (m.lmp) {
      const wk = Math.floor(dd(D(m.lmp), today()) / 7);
      const edd = m.edd || iso(new Date(D(m.lmp).getTime() + 280 * 864e5)), left = dd(today(), D(edd));
      return <section className="card hero"><div>Pregnancy</div><div className="big">Week {Math.max(wk, 0)}</div>
        <div>{left >= 0 ? `${left} days to the due date (${fmt(edd)})` : 'Due date has passed'}</div>
        <div className="ticks" aria-hidden="true">{Array.from({ length: 40 }, (_, i) => <i key={i} className={i + 1 < wk + 1 ? 'on' : i + 1 === wk + 1 ? 'now' : ''} />)}</div></section>;
    }
    return <section className="card hero"><div className="big">Welcome</div><div>Fill in the profile to start the pregnancy and baby health record.</div></section>;
  };

  const soon = (data?.appts || []).filter((a) => [0, 1].includes(dd(today(), D(a.date)))).sort((a, b) => a.date.localeCompare(b.date));
  const appts = [...(data?.appts || [])].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const recs = (data?.records || []).filter((r) => flt === 'all' || r.type === flt || r.who === flt).sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <header><div className="wrap bar"><h1>🤱 Matru Sevana</h1>
        <div className="bar"><span>{user.name} ({user.role})</span><button className="btn ghost sm" onClick={logout}>Log out</button></div></div></header>
      <div className="wrap">
        {isM && !sel && (
          <section className="card"><h2>Mothers</h2>
            {mothers.length ? mothers.map((x) => (
              <button key={x.id} className="pick" onClick={() => setSel(x.id)}>
                <b>{x.name}</b> · {x.email}{x.area && ` · ${x.area}`}
                <div className="mut">{x.next ? `Next clinic: ${fmt(x.next)}` : 'No upcoming clinic date'}</div></button>
            )) : <div className="empty">No mothers have registered yet.</div>}</section>
        )}
        {sel && (<>
          {isM && <p><button className="btn ghost sm" onClick={() => setSel(null)}>← All mothers</button> <b>{chosen?.name}</b></p>}
          <nav>{TABS.map(([k, t]) => <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => setTab(k)}>{t}</button>)}</nav>
          {soon.map((a) => <div key={a.id} className="alert">⏰ {countdown(a)}: clinic at {a.time}, {a.place}</div>)}
          {!data ? <p>Loading…</p> : <>

          {tab === 'home' && <>
            {hero()}
            <form className="card" onSubmit={sub('mother')}><h2>Mother’s details</h2>
              <fieldset disabled={isM}><div className="grid">
                {[['name', 'Name'], ['phone', 'Phone'], ['age', 'Age'], ['blood', 'Blood group'], ['area', 'Village / area'], ['midwife', 'Midwife name / phone']].map(([k, l]) => <div key={k}><label>{l}</label><input name={k} defaultValue={m[k] || (k === 'name' ? chosen?.name || user.name : '')} /></div>)}
                <div><label>Last menstrual period</label><input name="lmp" type="date" defaultValue={m.lmp} /></div>
                <div><label>Expected delivery date (auto if empty)</label><input name="edd" type="date" defaultValue={m.edd} /></div></div>
                <label>Long-term conditions, allergies</label><textarea name="conditions" defaultValue={m.conditions} />
                {!isM && <button className="btn">Save details</button>}</fieldset></form>
            <form className="card" onSubmit={sub('child')}><h2>Baby’s details</h2>
              <p className="mut">Add the name and birth date after delivery. The profile then follows the child’s health history for life.</p>
              <fieldset disabled={isM}><div className="grid">
                <div><label>Name</label><input name="name" defaultValue={c.name} /></div>
                <div><label>Date of birth</label><input name="dob" type="date" defaultValue={c.dob} /></div>
                <div><label>Birth weight (kg)</label><input name="birthWeight" type="number" step="0.01" defaultValue={c.birthWeight} /></div>
                <div><label>Sex</label><select name="sex" defaultValue={c.sex || ''}><option value="">—</option><option>Female</option><option>Male</option></select></div></div>
                {!isM && <button className="btn">Save baby details</button>}</fieldset></form></>}

          {tab === 'appts' && <>
            <form className="card" onSubmit={sub('appt')}><h2>{isM ? 'Set a clinic date for this mother' : 'Add a clinic date'}</h2>
              <div className="grid">
                <div><label>Date</label><input name="date" type="date" required /></div>
                <div><label>Time</label><input name="time" type="time" required /></div>
                <div><label>Place</label><input name="place" placeholder="e.g. MOH office" /></div>
                <div><label>Note</label><input name="note" placeholder="e.g. Bring scan reports" /></div></div>
              <button className="btn">Add date</button>{' '}
              <button type="button" className="btn ghost" onClick={() => typeof Notification !== 'undefined' && Notification.requestPermission()}>Enable reminders</button></form>
            <section className="card"><h2>Clinic visits</h2>
              {appts.length ? appts.map((a) => (
                <div className="row" key={a.id}><div><b>{fmt(a.date)}</b> · {a.time}<div className="mut">{a.place}{a.note && ` — ${a.note}`}{a.by === 'midwife' && ' (set by midwife)'}</div></div>
                  <div style={{ textAlign: 'right' }}><span className="pill">{countdown(a)}</span><br /><button className="btn ghost sm" onClick={() => del('appts', a.id)}>Delete</button></div></div>
              )) : <div className="empty">No clinic dates yet.</div>}</section></>}

          {tab === 'rec' && <>
            <form className="card" onSubmit={sub('record')}><h2>Add a record</h2>
              <div className="grid">
                <div><label>For</label><select name="who"><option>Mother</option><option>Baby</option></select></div>
                <div><label>Type</label><select name="type">{TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
                <div><label>What</label><input name="title" required placeholder="e.g. BCG vaccine, Iron tablets" /></div>
                <div><label>Date</label><input name="date" type="date" required defaultValue={iso(today())} /></div></div>
              <label>Details (dose, doctor, results)</label><textarea name="note" />
              <button className="btn">Save record</button></form>
            <section className="card"><h2>Health history</h2>
              <div className="chips">{['all', 'Mother', 'Baby', ...TYPES].map((k) => <button key={k} aria-pressed={flt === k} onClick={() => setFlt(k)}>{k === 'all' ? 'All' : k}</button>)}</div>
              {recs.length ? recs.map((r) => (
                <div className="row" key={r.id}><div><b>{r.title}</b> <span className="pill">{r.type}</span> <span className="mut">· {r.who}</span>
                  <div className="mut">{fmt(r.date)}</div>{r.note && <div>{r.note}</div>}</div>
                  <button className="btn ghost sm" onClick={() => del('records', r.id)}>Delete</button></div>
              )) : <div className="empty">No records here yet.</div>}</section></>}

          {tab === 'ask' && (
            <section className="card"><h2>{isM ? 'Messages with this mother' : 'Ask your midwife'}</h2>
              {data.msgs.length ? data.msgs.map((x) => (
                <div key={x.id} className={'msg' + (x.from === user.role ? ' me' : '')}><small>{x.name} · {new Date(x.ts).toLocaleString('en-GB')}</small>{x.text}</div>
              )) : <div className="empty">No messages yet. Ask your question here, even on workdays.</div>}
              <form onSubmit={async (e) => { e.preventDefault(); const f = e.target, t = fd(e).text; await post('msg', { text: t }); f.reset(); }}>
                <textarea name="text" required placeholder={isM ? 'Write a reply…' : 'Write your question…'} />
                <button className="btn">Send</button></form></section>
          )}
          </>}
        </>)}
      </div>
    </>
  );
}
