import { useState } from 'react';
import { Lock, Shield } from 'lucide-react';
import { setAdminSessionUnlocked, verifyAdminPin } from '../storage/adminAuth';

interface AdminLockGateProps {
  sectionLabel: string;
  onUnlock: () => void;
}

export function AdminLockGate({ sectionLabel, onUnlock }: AdminLockGateProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError('Enter your admin PIN to continue.');
      return;
    }
    setChecking(true);
    setError(null);
    const ok = await verifyAdminPin(pin);
    setChecking(false);
    if (ok) {
      setAdminSessionUnlocked(true);
      setPin('');
      onUnlock();
    } else {
      setError('Incorrect PIN. Please try again.');
    }
  };

  return (
    <div className="max-w-md mx-auto my-8 sm:my-14 border border-[var(--site-border)] rounded-xl bg-[var(--site-surface)] p-6 sm:p-8 text-center space-y-5 shadow-2xl">
      <div className="w-12 h-12 rounded-full bg-[var(--site-accent-soft)] border border-[var(--site-border)] flex items-center justify-center mx-auto">
        <Lock className="w-5 h-5 text-[var(--site-accent-bright)]" />
      </div>

      <div>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--site-accent)]">
          <Shield className="w-3.5 h-3.5" />
          Protected Section
        </div>
        <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight text-white mt-1">
          Unlock {sectionLabel}
        </h2>
        <p className="text-xs sm:text-sm text-zinc-400 mt-1.5">
          Enter your configured local admin PIN to access {sectionLabel}.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 text-left">
        <div>
          <label htmlFor="admin-pin-input" className="block text-xs font-semibold text-zinc-300 mb-1.5">
            Admin PIN / Passcode
          </label>
          <input
            id="admin-pin-input"
            type="password"
            value={pin}
            onChange={(e) => {
              setPin(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Enter PIN"
            autoComplete="current-password"
            className="w-full h-11 px-3.5 text-center font-mono text-base tracking-[0.2em] bg-black/60 text-white border border-[var(--site-border)] rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--site-accent)]"
          />
        </div>

        {error && (
          <p className="text-xs font-medium text-rose-400 text-center" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={checking}
          className="w-full h-11 text-sm font-bold uppercase tracking-wider bg-[var(--site-accent)] text-[var(--site-on-accent)] rounded-md hover:opacity-90 transition-opacity disabled:opacity-60"
        >
          {checking ? 'Checking...' : `Unlock ${sectionLabel}`}
        </button>
      </form>
    </div>
  );
}
