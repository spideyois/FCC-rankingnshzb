import { useEffect, useState } from 'react';

// Supabase (publishable key only, never secret / service_role)
const URL_ = 'https://iesgjqqimihfnpqoeppg.supabase.co';
const KEY = 'sb_publishable_VPUzDxwt1n_TUSfd-iBhow_AgE1XDwv';

const DB_KEY = 'fcc_ranking_db_v1';
const SESSION = 'fcc_cloud_session';
const enabled = URL_.startsWith('https://');
const base = URL_.replace(/\/+$/, '').replace(/\/rest\/v1$/, '');

let version: string | null = null; // updated_at of the loaded cloud row
let queue: Promise<void> = Promise.resolve();
let status = '';
let notify = (_: string) => {};
const setStatus = (s: string) => { status = s; notify(s); };

async function auth(grant: string, body: object) {
  const r = await fetch(`${base}/auth/v1/token?grant_type=${grant}`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error('login failed');
  const s = await r.json();
  localStorage.setItem(SESSION, JSON.stringify({
    access: s.access_token, refresh: s.refresh_token, exp: Date.now() + s.expires_in * 1000,
  }));
}

async function token(): Promise<string | null> {
  let s = JSON.parse(localStorage.getItem(SESSION) || 'null');
  if (s && s.exp < Date.now() + 60000) {
    await auth('refresh_token', { refresh_token: s.refresh });
    s = JSON.parse(localStorage.getItem(SESSION)!);
  }
  return s?.access ?? null;
}

export async function pullCloud() {
  if (!enabled) return;
  try {
    const r = await fetch(`${base}/rest/v1/fcc_data?id=eq.main&select=data,updated_at`, {
      headers: { apikey: KEY }, cache: 'no-store', signal: AbortSignal.timeout(10000),
    });
    const [row] = await r.json();
    const next = JSON.stringify(row.data);
    const old = localStorage.getItem(DB_KEY);
    // keep the first pre-cloud copy of this device's data
    if (old && old !== next && !localStorage.getItem('fcc_local_backup')) {
      localStorage.setItem('fcc_local_backup', old);
    }
    localStorage.setItem(DB_KEY, next);
    version = row.updated_at;
  } catch {
    setStatus('Offline: cloud data আসেনি');
  }
}

export function pushCloud(data: object) {
  if (!enabled) return;
  queue = queue.then(async () => {
    try {
      const t = await token();
      if (!t) return setStatus('Save হয়নি: Cloud login করুন');
      if (!version) return setStatus('Save হয়নি: page reload করুন');
      setStatus('Saving…');
      const r = await fetch(`${base}/rest/v1/fcc_data?id=eq.main&updated_at=eq.${encodeURIComponent(version)}`, {
        method: 'PATCH',
        headers: { apikey: KEY, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify({ data, updated_at: new Date().toISOString() }),
      });
      const rows = r.ok ? await r.json() : [];
      if (!rows.length) {
        setStatus('Save হয়নি');
        alert('Cloud-এ save হয়নি। অনুমতি নেই, অথবা অন্য device থেকে data বদলেছে। আগে Backup export করুন, তারপর reload দিন।');
        return;
      }
      version = rows[0].updated_at;
      setStatus('Saved ✓');
    } catch {
      setStatus('Save হয়নি: internet/login দেখুন');
    }
  });
}

export function CloudBar() {
  const [msg, setMsg] = useState(status);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  useEffect(() => { notify = setMsg; }, []);
  if (!enabled) return null;
  const loggedIn = Boolean(localStorage.getItem(SESSION));
  const login = async () => {
    try {
      await auth('password', { email, password });
      location.reload();
    } catch {
      setMsg('Email বা password ভুল');
    }
  };
  const logout = () => { localStorage.removeItem(SESSION); location.reload(); };
  return (
    <div style={{ position: 'fixed', left: 8, bottom: 8, zIndex: 9999, background: '#111', color: '#fff', padding: 8, borderRadius: 10, fontSize: 13, display: 'grid', gap: 6 }}>
      {open && !loggedIn && (
        <>
          <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} style={{ background: '#fff', color: '#000', padding: 4 }} />
          <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} style={{ background: '#fff', color: '#000', padding: 4 }} />
          <button onClick={login}>Login</button>
        </>
      )}
      <button onClick={() => (loggedIn ? confirm('Cloud logout?') && logout() : setOpen(!open))}>
        ☁ {msg || (loggedIn ? 'Admin' : 'Login')}
      </button>
    </div>
  );
}
