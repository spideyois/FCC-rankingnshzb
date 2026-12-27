import { pushCloud } from './cloud';
import { createSeedDatabase } from '../data/seedData';
import { FCCDatabase } from '../types/fcc';

const STORAGE_KEY = 'fcc_ranking_db_v1';
const ENTRY_ORDER_KEY = 'fcc_entry_order_seq_v1';

export function getNextEntryOrder(db: FCCDatabase): number {
  let maxExisting = 0;
  for (const t of db.tournaments) {
    for (const s of t.standings) {
      const order = s.manualEntry?.entryOrder;
      if (typeof order === 'number' && Number.isFinite(order) && order > maxExisting) {
        maxExisting = order;
      }
    }
  }

  let storedCounter = 0;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(ENTRY_ORDER_KEY);
      const parsed = raw ? Number.parseInt(raw, 10) : 0;
      if (Number.isFinite(parsed) && parsed > 0) {
        storedCounter = parsed;
      }
    }
  } catch {
    storedCounter = 0;
  }

  const next = Math.max(storedCounter, maxExisting) + 1;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ENTRY_ORDER_KEY, String(next));
    }
  } catch {
    // Ignore storage write errors in restricted environments
  }
  return next;
}

function isValidDatabaseShape(candidate: unknown): candidate is FCCDatabase {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Record<string, unknown>;
  return (
    typeof obj.version === 'number' &&
    typeof obj.lastUpdated === 'string' &&
    Array.isArray(obj.teams) &&
    Array.isArray(obj.tournaments) &&
    Array.isArray(obj.matches)
  );
}

function normalizeDatabase(db: FCCDatabase): FCCDatabase {
  return {
    ...db,
    players: Array.isArray(db.players) ? db.players : [],
    battingEntries: Array.isArray(db.battingEntries) ? db.battingEntries : [],
    bowlingEntries: Array.isArray(db.bowlingEntries) ? db.bowlingEntries : [],
    playerParticipation: Array.isArray(db.playerParticipation) ? db.playerParticipation : [],
    seasonMetadata: Array.isArray(db.seasonMetadata) ? db.seasonMetadata : [],
    pdfImports: Array.isArray(db.pdfImports) ? db.pdfImports : [],
  };
}

export function loadDatabase(): FCCDatabase {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = normalizeDatabase(createSeedDatabase());
      saveDatabase(seed, false);
      return seed;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isValidDatabaseShape(parsed)) {
      const seed = normalizeDatabase(createSeedDatabase());
      saveDatabase(seed, false);
      return seed;
    }
    return normalizeDatabase(parsed);
  } catch {
    const seed = normalizeDatabase(createSeedDatabase());
    return seed;
  }
}

export function saveDatabase(db: FCCDatabase, refreshTimestamp = true): FCCDatabase {
  const updated: FCCDatabase = {
    ...normalizeDatabase(db),
    lastUpdated: refreshTimestamp ? new Date().toISOString() : db.lastUpdated,
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.error('Failed to persist FCC database to localStorage:', err);
  }
  if (refreshTimestamp) pushCloud(updated);
  return updated;
}

export function resetToSampleDatabase(): FCCDatabase {
  const seed = normalizeDatabase(createSeedDatabase());
  return saveDatabase(seed, true);
}

export function createEmptyDatabase(): FCCDatabase {
  const empty: FCCDatabase = {
    version: 1,
    lastUpdated: new Date().toISOString(),
    teams: [],
    tournaments: [],
    matches: [],
    players: [],
    battingEntries: [],
    bowlingEntries: [],
    playerParticipation: [],
    seasonMetadata: [],
    pdfImports: [],
  };
  return saveDatabase(empty, true);
}

export function exportDatabaseJson(db: FCCDatabase): string {
  return JSON.stringify(normalizeDatabase(db), null, 2);
}

export function parseAndValidateImportJson(rawJson: string): {
  ok: true;
  database: FCCDatabase;
} | {
  ok: false;
  error: string;
} {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isValidDatabaseShape(parsed)) {
      return {
        ok: false,
        error: 'Invalid backup format. Expected version, lastUpdated, teams, tournaments, and matches arrays.',
      };
    }

    // Basic integrity checks
    const teamIds = new Set<string>();
    for (const t of parsed.teams) {
      if (!t.id || !t.name || !t.shortCode) {
        return { ok: false, error: 'Each team must include id, name, and shortCode.' };
      }
      if (teamIds.has(t.id)) {
        return { ok: false, error: `Duplicate team ID detected: ${t.id}` };
      }
      teamIds.add(t.id);
    }

    const tournamentIds = new Set<string>();
    for (const tour of parsed.tournaments) {
      if (!tour.id || !tour.name || !tour.seasonNumber || (tour.format !== 'BIG' && tour.format !== 'MINI')) {
        return { ok: false, error: 'Each tournament must have a valid id, name, seasonNumber, and format (BIG or MINI).' };
      }
      if (tournamentIds.has(tour.id)) {
        return { ok: false, error: `Duplicate tournament ID detected: ${tour.id}` };
      }
      tournamentIds.add(tour.id);
    }

    const matchIds = new Set<string>();
    for (const m of parsed.matches) {
      if (!m.id || !tournamentIds.has(m.tournamentId) || !teamIds.has(m.teamAId) || !teamIds.has(m.teamBId)) {
        return { ok: false, error: `Match ${m.id || '(unknown)'} references an invalid tournament or team.` };
      }
      if (m.teamAId === m.teamBId) {
        return { ok: false, error: `Match ${m.id} cannot have the same team playing itself.` };
      }
      if (matchIds.has(m.id)) {
        return { ok: false, error: `Duplicate match ID detected: ${m.id}` };
      }
      matchIds.add(m.id);
    }

    if (parsed.players && !Array.isArray(parsed.players)) {
      return { ok: false, error: 'Invalid players array in backup file.' };
    }
    if (parsed.battingEntries && !Array.isArray(parsed.battingEntries)) {
      return { ok: false, error: 'Invalid battingEntries array in backup file.' };
    }
    if (parsed.bowlingEntries && !Array.isArray(parsed.bowlingEntries)) {
      return { ok: false, error: 'Invalid bowlingEntries array in backup file.' };
    }
    if (parsed.pdfImports && !Array.isArray(parsed.pdfImports)) {
      return { ok: false, error: 'Invalid pdfImports array in backup file.' };
    }

    return { ok: true, database: saveDatabase(normalizeDatabase(parsed), true) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? `Invalid JSON: ${err.message}` : 'Failed to parse JSON file.',
    };
  }
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}
