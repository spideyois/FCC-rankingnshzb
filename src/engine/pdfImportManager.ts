import { generateId } from '../storage/fccStorage';
import { FCCDatabase, TournamentFormat } from '../types/fcc';
import {
  BattingNumericStats,
  BattingSeasonEntry,
  BowlingNumericStats,
  BowlingSeasonEntry,
  DocumentCategory,
  PdfBattingRow,
  PdfBowlingRow,
  PdfImportRecord,
  PdfStatType,
  Player,
} from '../types/players';
import { ballsToOversDisplay, oversToBalls } from './playerRankingEngine';

/** Computes a SHA-256 hex digest for reliable duplicate-PDF detection. */
export async function computePdfFileHash(bytes: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback FNV-1a style hash if crypto.subtle is unavailable
  const view = new Uint8Array(bytes);
  let h = 2166136261;
  for (let i = 0; i < view.length; i++) {
    h ^= view[i];
    h = Math.imul(h, 16777619);
  }
  return `fnv-${(h >>> 0).toString(16)}-${view.length}`;
}

export function normalizePlayerName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(\s*(?:c|vc|wk|cap|capt|captain|wicket\s*keeper)\s*\)/gi, ' ')
    .replace(/[*†‡•|]+/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanExtractedPlayerName(raw: string): string {
  return raw
    .replace(/^\d+[\.\)\-:\s]+/, '') // strip leading rank number e.g. "1. "
    .replace(/\(\s*(?:c|vc|wk|cap|capt|captain)\s*\)/gi, '')
    .replace(/[*†‡]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Matches an extracted player name to an existing registered FCC player ID if possible. */
export function matchPlayerByName(rawName: string, players: Player[]): Player | null {
  const norm = normalizePlayerName(rawName);
  if (!norm) return null;

  // 1. Exact normalized match
  for (const p of players) {
    if (normalizePlayerName(p.name) === norm) return p;
  }

  // 2. Match ignoring spacing (e.g. "M.Rafi" vs "M Rafi" or "A.Haque" vs "A Haque")
  const compact = norm.replace(/\s+/g, '');
  for (const p of players) {
    if (normalizePlayerName(p.name).replace(/\s+/g, '') === compact) return p;
  }

  return null;
}

/** Checks whether the exact same PDF content was already confirmed into the database. */
export function findDuplicatePdfImport(
  db: FCCDatabase,
  fileHash: string,
  pdfType: PdfStatType,
  seasonNumber: number,
  format: TournamentFormat
): PdfImportRecord | null {
  return (
    (db.pdfImports ?? []).find(
      (rec) =>
        rec.fileHash === fileHash &&
        (rec.documentCategory ?? rec.pdfType) === pdfType &&
        rec.seasonNumber === seasonNumber &&
        rec.format === format &&
        rec.uploadScope !== 'individual'
    ) ?? null
  );
}

/** Checks whether the exact same file was already uploaded for this individual player/season/category (or globally in team upload). */
export function findDuplicatePlayerDocument(
  db: FCCDatabase,
  fileHash: string,
  playerId: string,
  category: DocumentCategory,
  seasonNumber: number,
  format: TournamentFormat
): { exactForPlayer: PdfImportRecord | null; matchingTeamImport: PdfImportRecord | null } {
  const imports = db.pdfImports ?? [];
  const exactForPlayer =
    imports.find(
      (rec) =>
        rec.fileHash === fileHash &&
        rec.targetPlayerId === playerId &&
        (rec.documentCategory ?? rec.pdfType) === category &&
        rec.seasonNumber === seasonNumber &&
        rec.format === format
    ) ?? null;

  const matchingTeamImport =
    category === 'other'
      ? null
      : (imports.find(
          (rec) =>
            rec.uploadScope !== 'individual' &&
            rec.fileHash === fileHash &&
            (rec.documentCategory ?? rec.pdfType) === category &&
            rec.seasonNumber === seasonNumber &&
            rec.format === format
        ) ?? null);

  return { exactForPlayer, matchingTeamImport };
}

export type PlayerIdentityMatchStatus = 'exact' | 'possible' | 'mismatch' | 'no_rows';

export interface SinglePlayerIdentityMatch<T> {
  status: PlayerIdentityMatchStatus;
  score: number;
  selectedRow: T | null;
  recognizedName: string;
  allCandidateCount: number;
  candidates: { index: number; rawName: string; cleanedName: string; score: number }[];
}

function scoreNameSimilarity(candidateRaw: string, targetName: string): number {
  const a = normalizePlayerName(candidateRaw);
  const b = normalizePlayerName(targetName);
  if (!a || !b) return 0;
  if (a === b) return 1.0;

  const compactA = a.replace(/\s+/g, '');
  const compactB = b.replace(/\s+/g, '');
  if (compactA === compactB) return 0.98;

  // Substring containment (e.g. "Shakib" inside "Shakib Al Hasan" or OCR trailing junk)
  if (compactA.length >= 4 && compactB.length >= 4) {
    if (compactA.includes(compactB) || compactB.includes(compactA)) {
      const ratio = Math.min(compactA.length, compactB.length) / Math.max(compactA.length, compactB.length);
      return 0.72 + ratio * 0.2;
    }
  }

  // Token overlap score (handles initials, middle names, OCR swaps on 1 word)
  const tokensA = a.split(' ').filter((t) => t.length >= 2);
  const tokensB = b.split(' ').filter((t) => t.length >= 2);
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const setA = new Set(tokensA);
  let overlap = 0;
  for (const t of tokensB) {
    if (setA.has(t)) overlap += 1;
  }
  const tokenScore = overlap / Math.max(tokensA.length, tokensB.length);

  // Bigram Dice coefficient fallback for minor OCR typos (e.g. "Rahl" vs "Rafi")
  const bigrams = (s: string) => {
    const out: string[] = [];
    for (let i = 0; i < s.length - 1; i++) out.push(s.slice(i, i + 2));
    return out;
  };
  const bgA = bigrams(compactA);
  const bgB = bigrams(compactB);
  let dice = 0;
  if (bgA.length > 0 && bgB.length > 0) {
    const map = new Map<string, number>();
    for (const g of bgA) map.set(g, (map.get(g) ?? 0) + 1);
    let hits = 0;
    for (const g of bgB) {
      const count = map.get(g) ?? 0;
      if (count > 0) {
        hits += 1;
        map.set(g, count - 1);
      }
    }
    dice = (2 * hits) / (bgA.length + bgB.length);
  }

  return Math.max(tokenScore * 0.9, dice * 0.85);
}

/**
 * Isolates ONLY the selected player's row from extracted Batting or Bowling rows
 * (safe for multi-player PDFs/scorecards). Never mixes statistics between players.
 */
export function matchSinglePlayerFromRows<
  T extends { playerName: string; rawPlayerName: string }
>(rows: T[], targetPlayer: Player): SinglePlayerIdentityMatch<T> {
  if (rows.length === 0) {
    return {
      status: 'no_rows',
      score: 0,
      selectedRow: null,
      recognizedName: '',
      allCandidateCount: 0,
      candidates: [],
    };
  }

  const candidates = rows
    .map((r, index) => ({
      index,
      rawName: r.rawPlayerName || r.playerName,
      cleanedName: cleanExtractedPlayerName(r.playerName || r.rawPlayerName),
      score: Math.max(
        scoreNameSimilarity(r.playerName, targetPlayer.name),
        scoreNameSimilarity(r.rawPlayerName, targetPlayer.name)
      ),
    }))
    .sort((a, b) => b.score - a.score);

  const best = candidates[0];
  if (best.score >= 0.96) {
    return {
      status: 'exact',
      score: best.score,
      selectedRow: rows[best.index],
      recognizedName: best.cleanedName || best.rawName,
      allCandidateCount: rows.length,
      candidates,
    };
  }
  if (best.score >= 0.55) {
    return {
      status: 'possible',
      score: best.score,
      selectedRow: rows[best.index],
      recognizedName: best.cleanedName || best.rawName,
      allCandidateCount: rows.length,
      candidates,
    };
  }

  return {
    status: 'mismatch',
    score: best.score,
    selectedRow: null,
    recognizedName: rows.length === 1 ? best.cleanedName || best.rawName : '',
    allCandidateCount: rows.length,
    candidates,
  };
}

/** Returns all documents linked to a specific player (both direct uploads and team PDF rows referencing that player). */
export function getDocumentsForPlayer(
  db: FCCDatabase,
  playerId: string
): { record: PdfImportRecord; source: 'direct' | 'team_pdf' }[] {
  const results: { record: PdfImportRecord; source: 'direct' | 'team_pdf' }[] = [];
  for (const rec of db.pdfImports ?? []) {
    if (rec.targetPlayerId === playerId) {
      results.push({ record: rec, source: 'direct' });
      continue;
    }
    if (rec.uploadScope === 'individual') continue;
    const inBat = (rec.battingRows ?? []).some((r) => r.playerId === playerId);
    const inBowl = (rec.bowlingRows ?? []).some((r) => r.playerId === playerId);
    if (inBat || inBowl) {
      results.push({ record: rec, source: 'team_pdf' });
    }
  }
  return results.sort((a, b) => b.record.uploadedAt.localeCompare(a.record.uploadedAt));
}

function zeroBatting(): BattingNumericStats {
  return {
    innings: 0,
    runs: 0,
    count30: 0,
    count50: 0,
    count70: 0,
    count100: 0,
    final30: 0,
    final50: 0,
    final70: 0,
    final100: 0,
    ducks: 0,
    notOuts: 0,
    ballsFaced: 0,
  };
}

function zeroBowling(): BowlingNumericStats {
  return {
    matches: 0,
    innings: 0,
    overs: 0,
    ballsBowled: 0,
    runsConceded: 0,
    wickets: 0,
    maidens: 0,
    dotBalls: 0,
    wides: 0,
    noBalls: 0,
    count3W: 0,
    count4W: 0,
    count5W: 0,
    final3W: 0,
    final4W: 0,
    final5W: 0,
    hatTricks: 0,
    finalWickets: 0,
  };
}

function addBatting(a: BattingNumericStats, b: Partial<BattingNumericStats>): BattingNumericStats {
  return {
    innings: a.innings + (b.innings ?? 0),
    runs: a.runs + (b.runs ?? 0),
    count30: a.count30 + (b.count30 ?? 0),
    count50: a.count50 + (b.count50 ?? 0),
    count70: a.count70 + (b.count70 ?? 0),
    count100: a.count100 + (b.count100 ?? 0),
    final30: a.final30 + (b.final30 ?? 0),
    final50: a.final50 + (b.final50 ?? 0),
    final70: a.final70 + (b.final70 ?? 0),
    final100: a.final100 + (b.final100 ?? 0),
    ducks: a.ducks + (b.ducks ?? 0),
    notOuts: a.notOuts + (b.notOuts ?? 0),
    ballsFaced: a.ballsFaced + (b.ballsFaced ?? 0),
  };
}

function addBowling(a: BowlingNumericStats, b: Partial<BowlingNumericStats>): BowlingNumericStats {
  const bBalls =
    b.ballsBowled !== undefined && b.ballsBowled > 0
      ? b.ballsBowled
      : b.overs !== undefined
        ? oversToBalls(b.overs)
        : 0;
  const totalBalls = a.ballsBowled + bBalls;
  return {
    matches: a.matches + (b.matches ?? 0),
    innings: a.innings + (b.innings ?? 0),
    ballsBowled: totalBalls,
    overs: Number(ballsToOversDisplay(totalBalls)),
    runsConceded: a.runsConceded + (b.runsConceded ?? 0),
    wickets: a.wickets + (b.wickets ?? 0),
    maidens: a.maidens + (b.maidens ?? 0),
    dotBalls: a.dotBalls + (b.dotBalls ?? 0),
    wides: a.wides + (b.wides ?? 0),
    noBalls: a.noBalls + (b.noBalls ?? 0),
    count3W: a.count3W + (b.count3W ?? 0),
    count4W: a.count4W + (b.count4W ?? 0),
    count5W: a.count5W + (b.count5W ?? 0),
    final3W: (a.final3W ?? 0) + (b.final3W ?? 0),
    final4W: (a.final4W ?? 0) + (b.final4W ?? 0),
    final5W: (a.final5W ?? 0) + (b.final5W ?? 0),
    hatTricks: (a.hatTricks ?? 0) + (b.hatTricks ?? 0),
    finalWickets: a.finalWickets + (b.finalWickets ?? 0),
  };
}

function extractBattingBaseline(entry: BattingSeasonEntry): BattingNumericStats {
  return {
    innings: entry.innings,
    runs: entry.runs,
    count30: entry.count30,
    count50: entry.count50,
    count70: entry.count70,
    count100: entry.count100,
    final30: entry.final30,
    final50: entry.final50,
    final70: entry.final70,
    final100: entry.final100,
    ducks: entry.ducks,
    notOuts: entry.notOuts,
    ballsFaced: entry.ballsFaced,
  };
}

function extractBowlingBaseline(entry: BowlingSeasonEntry): BowlingNumericStats {
  return {
    matches: entry.matches,
    innings: entry.innings,
    overs: entry.overs,
    ballsBowled: entry.ballsBowled > 0 ? entry.ballsBowled : oversToBalls(entry.overs),
    runsConceded: entry.runsConceded,
    wickets: entry.wickets,
    maidens: entry.maidens,
    dotBalls: entry.dotBalls,
    wides: entry.wides,
    noBalls: entry.noBalls,
    count3W: entry.count3W,
    count4W: entry.count4W,
    count5W: entry.count5W,
    final3W: entry.final3W ?? 0,
    final4W: entry.final4W ?? 0,
    final5W: entry.final5W ?? 0,
    hatTricks: entry.hatTricks ?? 0,
    finalWickets: entry.finalWickets,
  };
}

/**
 * Rebuilds combined BattingSeasonEntry rows for a given set of (playerId, seasonNumber, format) keys
 * strictly from each entry's preserved manualBaseline (if any) + ALL confirmed pdfImports rows.
 * Guarantees multiple PDFs combine cleanly and deleting/reprocessing one PDF never affects others.
 */
function recomputeAffectedBattingEntries(
  existingEntries: BattingSeasonEntry[],
  pdfImports: PdfImportRecord[],
  affectedKeys: Set<string>,
  nowIso: string
): BattingSeasonEntry[] {
  const byKey = new Map<string, BattingSeasonEntry>();
  const untouched: BattingSeasonEntry[] = [];

  for (const e of existingEntries) {
    const key = `${e.playerId}__${e.seasonNumber}__${e.format}`;
    if (affectedKeys.has(key)) {
      byKey.set(key, e);
    } else {
      untouched.push(e);
    }
  }

  const rebuilt: BattingSeasonEntry[] = [];

  for (const key of affectedKeys) {
    const [playerId, seasonStr, fmtRaw] = key.split('__');
    const seasonNumber = Number(seasonStr);
    const format = fmtRaw as TournamentFormat;
    const prev = byKey.get(key);

    // Determine preserved manual baseline:
    // If prev existed WITHOUT any pdfImportIds, it was purely manual -> preserve it as manualBaseline!
    let baseline: BattingNumericStats | undefined = prev?.manualBaseline;
    if (prev && !prev.pdfImportIds?.length && !prev.manualBaseline) {
      baseline = extractBattingBaseline(prev);
    }

    // Gather all PDF contributions for this exact (playerId, seasonNumber, format)
    const contributions: { pdfId: string; teamId: string; uploadedAt: string; row: PdfBattingRow }[] = [];
    for (const imp of pdfImports) {
      if (
        (imp.documentCategory ?? imp.pdfType) !== 'batting' ||
        imp.pdfType !== 'batting' ||
        imp.seasonNumber !== seasonNumber ||
        imp.format !== format
      ) {
        continue;
      }
      for (const row of imp.battingRows ?? []) {
        if (row.playerId === playerId) {
          contributions.push({
            pdfId: imp.id,
            teamId: row.teamId || imp.teamId,
            uploadedAt: imp.uploadedAt,
            row,
          });
        }
      }
    }

    if (contributions.length === 0) {
      if (baseline) {
        // Restore pure manual record
        rebuilt.push({
          id: prev?.id ?? generateId('bat'),
          playerId,
          seasonNumber,
          format,
          teamId: prev?.teamId ?? '',
          ...baseline,
          updatedAt: nowIso,
        });
      }
      // Otherwise remove entry cleanly (all PDF sources deleted and no manual baseline)
      continue;
    }

    contributions.sort((a, b) => a.uploadedAt.localeCompare(b.uploadedAt));
    let combined = baseline ? { ...baseline } : zeroBatting();
    const contributingIds = new Set<string>();

    for (const c of contributions) {
      contributingIds.add(c.pdfId);
      combined = addBatting(combined, {
        innings: c.row.innings ?? 0,
        runs: c.row.runs ?? 0,
        count30: c.row.count30 ?? 0,
        count50: c.row.count50 ?? 0,
        count70: c.row.count70 ?? 0,
        count100: c.row.count100 ?? 0,
        final30: c.row.final30 ?? 0,
        final50: c.row.final50 ?? 0,
        final70: c.row.final70 ?? 0,
        final100: c.row.final100 ?? 0,
        ducks: c.row.ducks ?? 0,
        notOuts: c.row.notOuts ?? 0,
        ballsFaced: c.row.ballsFaced ?? 0,
      });
    }

    const latestTeamId = contributions[contributions.length - 1].teamId || prev?.teamId || '';
    rebuilt.push({
      id: prev?.id ?? generateId('bat'),
      playerId,
      seasonNumber,
      format,
      teamId: latestTeamId,
      ...combined,
      updatedAt: nowIso,
      pdfImportIds: Array.from(contributingIds),
      ...(baseline ? { manualBaseline: baseline } : {}),
    });
  }

  return [...untouched, ...rebuilt];
}

function recomputeAffectedBowlingEntries(
  existingEntries: BowlingSeasonEntry[],
  pdfImports: PdfImportRecord[],
  affectedKeys: Set<string>,
  nowIso: string
): BowlingSeasonEntry[] {
  const byKey = new Map<string, BowlingSeasonEntry>();
  const untouched: BowlingSeasonEntry[] = [];

  for (const e of existingEntries) {
    const key = `${e.playerId}__${e.seasonNumber}__${e.format}`;
    if (affectedKeys.has(key)) {
      byKey.set(key, e);
    } else {
      untouched.push(e);
    }
  }

  const rebuilt: BowlingSeasonEntry[] = [];

  for (const key of affectedKeys) {
    const [playerId, seasonStr, fmtRaw] = key.split('__');
    const seasonNumber = Number(seasonStr);
    const format = fmtRaw as TournamentFormat;
    const prev = byKey.get(key);

    let baseline: BowlingNumericStats | undefined = prev?.manualBaseline;
    if (prev && !prev.pdfImportIds?.length && !prev.manualBaseline) {
      baseline = extractBowlingBaseline(prev);
    }

    const contributions: { pdfId: string; teamId: string; uploadedAt: string; row: PdfBowlingRow }[] = [];
    for (const imp of pdfImports) {
      if (
        (imp.documentCategory ?? imp.pdfType) !== 'bowling' ||
        imp.pdfType !== 'bowling' ||
        imp.seasonNumber !== seasonNumber ||
        imp.format !== format
      ) {
        continue;
      }
      for (const row of imp.bowlingRows ?? []) {
        if (row.playerId === playerId) {
          contributions.push({
            pdfId: imp.id,
            teamId: row.teamId || imp.teamId,
            uploadedAt: imp.uploadedAt,
            row,
          });
        }
      }
    }

    if (contributions.length === 0) {
      if (baseline) {
        rebuilt.push({
          id: prev?.id ?? generateId('bwl'),
          playerId,
          seasonNumber,
          format,
          teamId: prev?.teamId ?? '',
          ...baseline,
          updatedAt: nowIso,
        });
      }
      continue;
    }

    contributions.sort((a, b) => a.uploadedAt.localeCompare(b.uploadedAt));
    let combined = baseline ? { ...baseline } : zeroBowling();
    const contributingIds = new Set<string>();

    for (const c of contributions) {
      contributingIds.add(c.pdfId);
      combined = addBowling(combined, {
        matches: c.row.matches ?? 0,
        innings: c.row.innings ?? 0,
        overs: c.row.overs ?? 0,
        ballsBowled: c.row.ballsBowled ?? 0,
        runsConceded: c.row.runsConceded ?? 0,
        wickets: c.row.wickets ?? 0,
        maidens: c.row.maidens ?? 0,
        dotBalls: c.row.dotBalls ?? 0,
        wides: c.row.wides ?? 0,
        noBalls: c.row.noBalls ?? 0,
        count3W: c.row.count3W ?? 0,
        count4W: c.row.count4W ?? 0,
        count5W: c.row.count5W ?? 0,
        final3W: c.row.final3W ?? 0,
        final4W: c.row.final4W ?? 0,
        final5W: c.row.final5W ?? 0,
        hatTricks: c.row.hatTricks ?? 0,
        finalWickets: c.row.finalWickets ?? 0,
      });
    }

    const latestTeamId = contributions[contributions.length - 1].teamId || prev?.teamId || '';
    rebuilt.push({
      id: prev?.id ?? generateId('bwl'),
      playerId,
      seasonNumber,
      format,
      teamId: latestTeamId,
      ...combined,
      updatedAt: nowIso,
      pdfImportIds: Array.from(contributingIds),
      ...(baseline ? { manualBaseline: baseline } : {}),
    });
  }

  return [...untouched, ...rebuilt];
}

function ensurePlayersForBattingRows(
  players: Player[],
  rows: PdfBattingRow[],
  nowIso: string
): { players: Player[]; rows: PdfBattingRow[] } {
  const nextPlayers = [...players];
  const resolvedRows = rows.map((row) => {
    if (row.playerId && nextPlayers.some((p) => p.id === row.playerId)) {
      const existing = nextPlayers.find((p) => p.id === row.playerId)!;
      return { ...row, playerName: existing.name };
    }
    const matched = matchPlayerByName(row.playerName, nextPlayers);
    if (matched) {
      return { ...row, playerId: matched.id, playerName: matched.name };
    }
    const newPlayer: Player = {
      id: generateId('ply'),
      name: row.playerName.trim(),
      createdAt: nowIso,
    };
    nextPlayers.push(newPlayer);
    return { ...row, playerId: newPlayer.id, playerName: newPlayer.name };
  });
  return { players: nextPlayers, rows: resolvedRows };
}

function ensurePlayersForBowlingRows(
  players: Player[],
  rows: PdfBowlingRow[],
  nowIso: string
): { players: Player[]; rows: PdfBowlingRow[] } {
  const nextPlayers = [...players];
  const resolvedRows = rows.map((row) => {
    if (row.playerId && nextPlayers.some((p) => p.id === row.playerId)) {
      const existing = nextPlayers.find((p) => p.id === row.playerId)!;
      return { ...row, playerName: existing.name };
    }
    const matched = matchPlayerByName(row.playerName, nextPlayers);
    if (matched) {
      return { ...row, playerId: matched.id, playerName: matched.name };
    }
    const newPlayer: Player = {
      id: generateId('ply'),
      name: row.playerName.trim(),
      createdAt: nowIso,
    };
    nextPlayers.push(newPlayer);
    return { ...row, playerId: newPlayer.id, playerName: newPlayer.name };
  });
  return { players: nextPlayers, rows: resolvedRows };
}

/** Confirms and saves a newly extracted PDF import (or replaces an existing import during reprocessing). */
export function applyPdfImportToDatabase(
  db: FCCDatabase,
  record: PdfImportRecord,
  replaceImportId?: string
): { nextDb: FCCDatabase; newPlayersCreated: number; savedRecord: PdfImportRecord } {
  const nowIso = new Date().toISOString();
  const prevPlayers = db.players ?? [];
  const existingImports = db.pdfImports ?? [];
  const oldRecord = replaceImportId
    ? existingImports.find((r) => r.id === replaceImportId)
    : undefined;

  const affectedKeys = new Set<string>();
  const oldCategory = oldRecord ? (oldRecord.documentCategory ?? oldRecord.pdfType) : null;
  if (oldRecord && oldCategory !== 'other') {
    if (oldRecord.pdfType === 'batting') {
      for (const r of oldRecord.battingRows ?? []) {
        if (r.playerId) affectedKeys.add(`${r.playerId}__${oldRecord.seasonNumber}__${oldRecord.format}`);
      }
    } else {
      for (const r of oldRecord.bowlingRows ?? []) {
        if (r.playerId) affectedKeys.add(`${r.playerId}__${oldRecord.seasonNumber}__${oldRecord.format}`);
      }
    }
  }

  const nextCategory: DocumentCategory = record.documentCategory ?? record.pdfType;
  let nextPlayers = prevPlayers;
  let savedRecord: PdfImportRecord;

  if (nextCategory === 'other') {
    // Reference-only document — stores metadata/thumbnail without modifying any ranking statistics
    savedRecord = {
      ...record,
      id: oldRecord?.id ?? record.id,
      documentCategory: 'other',
      status: oldRecord ? 'edited' : 'confirmed',
      uploadedAt: oldRecord?.uploadedAt ?? nowIso,
      updatedAt: nowIso,
      battingRows: [],
      bowlingRows: [],
    };
  } else if (record.pdfType === 'batting') {
    // For individual player uploads, lock every row strictly to targetPlayerId (never mix players!)
    const candidateRows =
      record.uploadScope === 'individual' && record.targetPlayerId
        ? (record.battingRows ?? [])
            .slice(0, 1)
            .map((row) => ({
              ...row,
              playerId: record.targetPlayerId!,
              playerName: record.targetPlayerName || row.playerName,
              teamId: record.teamId || row.teamId,
            }))
        : (record.battingRows ?? []);
    const resolved = ensurePlayersForBattingRows(prevPlayers, candidateRows, nowIso);
    nextPlayers = resolved.players;
    savedRecord = {
      ...record,
      id: oldRecord?.id ?? record.id,
      documentCategory: nextCategory,
      status: oldRecord ? 'edited' : 'confirmed',
      uploadedAt: oldRecord?.uploadedAt ?? nowIso,
      updatedAt: nowIso,
      battingRows: resolved.rows,
    };
    for (const r of resolved.rows) {
      if (r.playerId) affectedKeys.add(`${r.playerId}__${savedRecord.seasonNumber}__${savedRecord.format}`);
    }
  } else {
    const candidateRows =
      record.uploadScope === 'individual' && record.targetPlayerId
        ? (record.bowlingRows ?? [])
            .slice(0, 1)
            .map((row) => ({
              ...row,
              playerId: record.targetPlayerId!,
              playerName: record.targetPlayerName || row.playerName,
              teamId: record.teamId || row.teamId,
            }))
        : (record.bowlingRows ?? []);
    const resolved = ensurePlayersForBowlingRows(prevPlayers, candidateRows, nowIso);
    nextPlayers = resolved.players;
    savedRecord = {
      ...record,
      id: oldRecord?.id ?? record.id,
      documentCategory: nextCategory,
      status: oldRecord ? 'edited' : 'confirmed',
      uploadedAt: oldRecord?.uploadedAt ?? nowIso,
      updatedAt: nowIso,
      bowlingRows: resolved.rows,
    };
    for (const r of resolved.rows) {
      if (r.playerId) affectedKeys.add(`${r.playerId}__${savedRecord.seasonNumber}__${savedRecord.format}`);
    }
  }

  const nextPdfImports = oldRecord
    ? existingImports.map((r) => (r.id === oldRecord.id ? savedRecord : r))
    : [...existingImports, savedRecord];

  const affectsBatting =
    (nextCategory === 'batting') || (oldCategory === 'batting');
  const affectsBowling =
    (nextCategory === 'bowling') || (oldCategory === 'bowling');

  const nextBattingEntries = affectsBatting
    ? recomputeAffectedBattingEntries(db.battingEntries ?? [], nextPdfImports, affectedKeys, nowIso)
    : (db.battingEntries ?? []);

  const nextBowlingEntries = affectsBowling
    ? recomputeAffectedBowlingEntries(db.bowlingEntries ?? [], nextPdfImports, affectedKeys, nowIso)
    : (db.bowlingEntries ?? []);

  return {
    nextDb: {
      ...db,
      players: nextPlayers,
      battingEntries: nextBattingEntries,
      bowlingEntries: nextBowlingEntries,
      pdfImports: nextPdfImports,
    },
    newPlayersCreated: nextPlayers.length - prevPlayers.length,
    savedRecord,
  };
}

/** Safely deletes a PDF import and ONLY its associated statistics without touching other PDFs or manual entries. */
export function deletePdfImportFromDatabase(
  db: FCCDatabase,
  importId: string
): FCCDatabase {
  const existingImports = db.pdfImports ?? [];
  const target = existingImports.find((r) => r.id === importId);
  if (!target) return db;

  const nowIso = new Date().toISOString();
  const nextPdfImports = existingImports.filter((r) => r.id !== importId);
  const category = target.documentCategory ?? target.pdfType;
  if (category === 'other') {
    return {
      ...db,
      pdfImports: nextPdfImports,
    };
  }
  const affectedKeys = new Set<string>();

  if (target.pdfType === 'batting') {
    for (const r of target.battingRows ?? []) {
      if (r.playerId) affectedKeys.add(`${r.playerId}__${target.seasonNumber}__${target.format}`);
    }
    return {
      ...db,
      pdfImports: nextPdfImports,
      battingEntries: recomputeAffectedBattingEntries(
        db.battingEntries ?? [],
        nextPdfImports,
        affectedKeys,
        nowIso
      ),
    };
  }

  for (const r of target.bowlingRows ?? []) {
    if (r.playerId) affectedKeys.add(`${r.playerId}__${target.seasonNumber}__${target.format}`);
  }
  return {
    ...db,
    pdfImports: nextPdfImports,
    bowlingEntries: recomputeAffectedBowlingEntries(
      db.bowlingEntries ?? [],
      nextPdfImports,
      affectedKeys,
      nowIso
    ),
  };
}
