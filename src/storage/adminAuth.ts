const ADMIN_PIN_HASH_KEY = 'fcc_admin_pin_hash_v1';
const ADMIN_SESSION_KEY = 'fcc_admin_unlocked_v1';

/** Computes a SHA-256 hex digest using Web Crypto (with a deterministic fallback for non-secure contexts). */
export async function hashPin(pin: string): Promise<string> {
  const normalized = `fcc-local-lock:${pin.trim()}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(normalized);
      const buf = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fall through to deterministic local digest
  }
  // Simple non-crypto fallback only if SubtleCrypto is unavailable
  let h1 = 0xdeadbeef ^ normalized.length;
  let h2 = 0x41c6ce57 ^ normalized.length;
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function getStoredPinHash(): string | null {
  try {
    return localStorage.getItem(ADMIN_PIN_HASH_KEY);
  } catch {
    return null;
  }
}

export function hasConfiguredPin(): boolean {
  return Boolean(getStoredPinHash());
}

export async function setAdminPin(pin: string): Promise<void> {
  const digest = await hashPin(pin);
  try {
    localStorage.setItem(ADMIN_PIN_HASH_KEY, digest);
    sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export function clearAdminPin(): void {
  try {
    localStorage.removeItem(ADMIN_PIN_HASH_KEY);
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function verifyAdminPin(pin: string): Promise<boolean> {
  const stored = getStoredPinHash();
  if (!stored) return true;
  const candidate = await hashPin(pin);
  return candidate === stored;
}

export function isAdminSessionUnlocked(): boolean {
  if (!hasConfiguredPin()) return true;
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAdminSessionUnlocked(unlocked: boolean): void {
  try {
    if (unlocked) sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
    else sessionStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}
