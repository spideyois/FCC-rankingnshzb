import { generateId } from '../storage/fccStorage';
import {
  PdfBattingRow,
  PdfBowlingRow,
  PdfStatType,
  Player,
} from '../types/players';
import { cleanExtractedPlayerName, matchPlayerByName } from './pdfImportManager';
import { calculateEconomyRate, calculateStrikeRate, oversToBalls } from './playerRankingEngine';

/** Normalized positioned text token from either PDF.js text layer or Tesseract OCR words. */
export interface PositionedToken {
  text: string;
  x: number; // left X
  endX: number; // right X
  y: number; // top-down Y (0 = top of page)
  height: number;
  page: number;
}

export type BattingField =
  | 'playerName'
  | 'innings'
  | 'runs'
  | 'count30'
  | 'count50'
  | 'count70'
  | 'count100'
  | 'final30'
  | 'final50'
  | 'final70'
  | 'final100'
  | 'ducks'
  | 'notOuts'
  | 'ballsFaced'
  | 'strikeRatePdf';

export type BowlingField =
  | 'playerName'
  | 'matches'
  | 'innings'
  | 'overs'
  | 'ballsBowled'
  | 'runsConceded'
  | 'wickets'
  | 'maidens'
  | 'dotBalls'
  | 'wides'
  | 'noBalls'
  | 'count3W'
  | 'count4W'
  | 'count5W'
  | 'final3W'
  | 'final4W'
  | 'final5W'
  | 'hatTricks'
  | 'finalWickets'
  | 'economyPdf';

type AnyField = BattingField | BowlingField | 'rank' | 'ignore';

export interface ParsedTableResult {
  detectedColumns: string[];
  headerFound: boolean;
  warnings: string[];
  battingRows: PdfBattingRow[];
  bowlingRows: PdfBowlingRow[];
}

const SKIP_ROW_RE = /^(total|totals|team total|grand total|extras|sub\s*total|average|avg|summary|page\s+\d+|note|notes|legend|generated|fpl\s+season|fcc|team\s*:|season\s*:)/i;
const SUMMARY_WORD_RE = /\b(grand\s*total|team\s*total|sub\s*total)\b/i;

function normalizeHeader(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\u2013|\u2014|\u2212/g, '-') // normalize dashes
    .replace(/\s+/g, ' ')
    .replace(/[._]/g, '')
    .trim();
}

function mapBattingHeading(raw: string): AnyField | null {
  const h = normalizeHeader(raw);
  if (!h) return null;

  if (/^(#|sl|sr\.?\s*no|s\.?\s*no|sno|no|rank|pos|#\s*)$/.test(h)) return 'rank';
  if (/(player|batter|batsman|name)/.test(h)) return 'playerName';

  // Final milestones MUST be checked BEFORE regular milestones!
  if (/^(f\s*-?\s*100\+?s?|final\s*100\+?s?|f100\+?)$/.test(h) || /^f100/.test(h) || /final.*100/.test(h)) return 'final100';
  if (/^(f\s*-?\s*70\+?s?|final\s*70\+?s?|f70\+?)$/.test(h) || /^f70/.test(h) || /final.*70/.test(h)) return 'final70';
  if (/^(f\s*-?\s*50\+?s?|final\s*50\+?s?|f50\+?)$/.test(h) || /^f50/.test(h) || /final.*50/.test(h)) return 'final50';
  if (/^(f\s*-?\s*30\+?s?|final\s*30\+?s?|f30\+?)$/.test(h) || /^f30/.test(h) || /final.*30/.test(h)) return 'final30';

  if (/^(100\+?s?|100s\+?|centuries|100s?)$/.test(h)) return 'count100';
  if (/^(70\+?s?|70-99|70s\+?|70s?)$/.test(h)) return 'count70';
  if (/^(50\+?s?|50-69|50s\+?|fifties|50s?)$/.test(h)) return 'count50';
  if (/^(30\+?s?|30-49|30s\+?|thirties|30s?)$/.test(h)) return 'count30';

  if (/^(inns?|innings|inngs?|i)$/.test(h) || /^inn/.test(h)) return 'innings';
  if (/^(runs?|r|total\s*runs?)$/.test(h)) return 'runs';
  if (/^(ducks?|0s|dck)$/.test(h) || /duck/.test(h)) return 'ducks';
  if (/^(not\s*outs?|n\/?o|notouts?)$/.test(h)) return 'notOuts';
  if (/^(balls?\s*faced|balls?|bf|b)$/.test(h)) return 'ballsFaced';
  if (/^(s\/?r|strike\s*rate|str\s*rate)$/.test(h)) return 'strikeRatePdf';
  if (/^(team|club|squad|hs|high|avg|average|4s|6s|pts|points|rating|rank|mat|matches|m)$/.test(h)) return 'ignore';
  return null;
}

function mapBowlingHeading(raw: string): AnyField | null {
  const h = normalizeHeader(raw);
  if (!h) return null;

  if (/^(#|sl|s\.?\s*no|sno|rank|pos)$/.test(h)) return 'rank';
  if (/(player|bowler|name)/.test(h)) return 'playerName';

  // Final bowling milestones MUST be checked BEFORE regular milestones!
  if (/^(f\s*-?\s*5\s*-?\s*w\+?i?|final\s*5\s*-?\s*w\+?i?|f5w|final\s*5\s*wkts?)$/.test(h) || /final.*5\s*w/.test(h)) return 'final5W';
  if (/^(f\s*-?\s*4\s*-?\s*w\+?i?|final\s*4\s*-?\s*w\+?i?|f4w|final\s*4\s*wkts?)$/.test(h) || /final.*4\s*w/.test(h)) return 'final4W';
  if (/^(f\s*-?\s*3\s*-?\s*w\+?i?|final\s*3\s*-?\s*w\+?i?|f3w|final\s*3\s*wkts?)$/.test(h) || /final.*3\s*w/.test(h)) return 'final3W';
  if (/^(ht|hat\s*-?\s*tricks?|hattricks?)$/.test(h) || /hat\s*-?\s*trick/.test(h)) return 'hatTricks';
  if (/^(f\s*-?\s*wkts?|final\s*wkts?|final\s*wickets?|fw|fwkt)/.test(h)) return 'finalWickets';
  if (/^(3\s*-?\s*w\+?i?|3wkts?)$/.test(h)) return 'count3W';
  if (/^(4\s*-?\s*w\+?i?|4wkts?)$/.test(h)) return 'count4W';
  if (/^(5\s*-?\s*w\+?i?|5wkts?)$/.test(h)) return 'count5W';
  if (/^(mat|matches|match)$/.test(h)) return 'matches';
  if (/^(inns?|innings|inngs?|i)$/.test(h) || /^inn/.test(h)) return 'innings';
  if (/^(overs?|ov|o)$/.test(h)) return 'overs';
  if (/^(balls?\s*bowled|balls?|bb|b)$/.test(h)) return 'ballsBowled';
  if (/^(runs?\s*conceded|runs?\s*given|runs?|rc|r)$/.test(h)) return 'runsConceded';
  if (/^(wkts?|wickets?|wkt|w)$/.test(h)) return 'wickets';
  if (/^(mdns?|maidens?|maiden)$/.test(h)) return 'maidens';
  if (/^(dots?|dot\s*balls?|db|0s)$/.test(h)) return 'dotBalls';
  if (/^(wds?|wides?|wide)$/.test(h)) return 'wides';
  if (/^(nbs?|n\/?b|no\s*balls?)$/.test(h)) return 'noBalls';
  if (/^(econ?|eco|er|economy|economy\s*rate)$/.test(h)) return 'economyPdf';
  if (/^(team|club|squad|avg|average|sr|bbi|pts|points|rating)$/.test(h)) return 'ignore';
  return null;
}

interface RowCluster {
  page: number;
  y: number;
  tokens: PositionedToken[];
}

/** Groups tokens on the same horizontal visual line using adaptive Y tolerance. */
function clusterTokensByRow(tokens: PositionedToken[]): RowCluster[] {
  const byPage = new Map<number, PositionedToken[]>();
  for (const t of tokens) {
    if (!t.text.trim()) continue;
    const list = byPage.get(t.page) ?? [];
    list.push(t);
    byPage.set(t.page, list);
  }

  const allRows: RowCluster[] = [];

  for (const [page, pageTokens] of Array.from(byPage.entries()).sort((a, b) => a[0] - b[0])) {
    const sorted = [...pageTokens].sort((a, b) => a.y - b.y || a.x - b.x);
    const heights = sorted.map((t) => t.height || 10).sort((a, b) => a - b);
    const medianH = heights[Math.floor(heights.length / 2)] || 10;
    const yTol = Math.max(4, medianH * 0.65);

    const rows: RowCluster[] = [];
    for (const tok of sorted) {
      let best: RowCluster | null = null;
      let bestDist = Infinity;
      for (const r of rows) {
        const d = Math.abs(r.y - tok.y);
        if (d <= yTol && d < bestDist) {
          best = r;
          bestDist = d;
        }
      }
      if (best) {
        best.tokens.push(tok);
        // keep running average y
        best.y = best.tokens.reduce((s, t) => s + t.y, 0) / best.tokens.length;
      } else {
        rows.push({ page, y: tok.y, tokens: [tok] });
      }
    }

    for (const r of rows) {
      r.tokens.sort((a, b) => a.x - b.x);
      allRows.push(r);
    }
  }

  return allRows;
}

/** Merges tightly spaced tokens inside a single table cell (e.g. "Mighty" + "Avengers" or "Not" + "Out"). */
function mergeAdjacentTokens(tokens: PositionedToken[], gapFactor = 1.2): PositionedToken[] {
  if (tokens.length <= 1) return tokens;
  const sorted = [...tokens].sort((a, b) => a.x - b.x);
  const heights = sorted.map((t) => t.height || 10).sort((a, b) => a - b);
  const medianH = heights[Math.floor(heights.length / 2)] || 10;
  const maxGap = Math.max(6, medianH * gapFactor);

  const merged: PositionedToken[] = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    const cur = sorted[i];
    const gap = cur.x - prev.endX;
    if (gap <= maxGap) {
      prev.text = `${prev.text} ${cur.text}`.replace(/\s+/g, ' ').trim();
      prev.endX = Math.max(prev.endX, cur.endX);
      prev.height = Math.max(prev.height, cur.height);
    } else {
      merged.push({ ...cur });
    }
  }
  return merged;
}

interface ColumnSpec {
  field: AnyField;
  label: string;
  centerX: number;
  startX: number;
  endX: number;
}

function buildColumnsFromHeader(
  rowTokens: PositionedToken[],
  pdfType: PdfStatType
): { cols: ColumnSpec[]; matchedCount: number } {
  const mapper = pdfType === 'batting' ? mapBattingHeading : mapBowlingHeading;

  // First pass: merge obvious multi-word headings like "Not Out", "Balls Faced", "Final 30+"
  const merged = mergeAdjacentTokens(rowTokens, 0.9);
  const candidates: { tok: PositionedToken; field: AnyField }[] = [];

  for (let i = 0; i < merged.length; i++) {
    const single = merged[i];
    const mappedSingle = mapper(single.text);
    if (mappedSingle) {
      candidates.push({ tok: single, field: mappedSingle });
      continue;
    }

    // Try combining two adjacent tokens (e.g. "Not" + "Out", "F" + "30+", "Balls" + "Faced", "Strike" + "Rate")
    if (i + 1 < merged.length) {
      const pairText = `${single.text} ${merged[i + 1].text}`;
      const mappedPair = mapper(pairText);
      if (mappedPair) {
        candidates.push({
          tok: {
            text: pairText,
            x: single.x,
            endX: merged[i + 1].endX,
            y: single.y,
            height: Math.max(single.height, merged[i + 1].height),
            page: single.page,
          },
          field: mappedPair,
        });
        i += 1;
        continue;
      }
    }

    // Also try splitting a tightly-merged heading token like "Inns Runs 30+"
    const parts = single.text.split(/\s+/).filter(Boolean);
    if (parts.length > 1) {
      const estW = Math.max(1, single.endX - single.x) / parts.length;
      for (let p = 0; p < parts.length; p++) {
        const mf = mapper(parts[p]);
        if (mf) {
          candidates.push({
            tok: {
              text: parts[p],
              x: single.x + estW * p,
              endX: single.x + estW * (p + 1),
              y: single.y,
              height: single.height,
              page: single.page,
            },
            field: mf,
          });
        }
      }
    }
  }

  // Deduplicate keeping first valid hit per non-ignore field
  const seenFields = new Set<AnyField>();
  const unique = candidates
    .filter((c) => {
      if (c.field === 'ignore' || c.field === 'rank') return true;
      if (seenFields.has(c.field)) return false;
      seenFields.add(c.field);
      return true;
    })
    .sort((a, b) => a.tok.x - b.tok.x);

  const cols: ColumnSpec[] = unique.map((c, idx) => {
    const center = (c.tok.x + c.tok.endX) / 2;
    const prevCenter =
      idx > 0 ? (unique[idx - 1].tok.x + unique[idx - 1].tok.endX) / 2 : -Infinity;
    const nextCenter =
      idx + 1 < unique.length
        ? (unique[idx + 1].tok.x + unique[idx + 1].tok.endX) / 2
        : Infinity;
    return {
      field: c.field,
      label: c.tok.text,
      centerX: center,
      startX: prevCenter === -Infinity ? -Infinity : (prevCenter + center) / 2,
      endX: nextCenter === Infinity ? Infinity : (center + nextCenter) / 2,
    };
  });

  const matchedCount = cols.filter((c) => c.field !== 'ignore' && c.field !== 'rank').length;
  return { cols, matchedCount };
}

/** Parses a raw PDF cell into a strict number or null (NEVER guesses unreadable strings!). */
function parseStrictNumber(raw: string | undefined): { value: number | null; unreadable: boolean } {
  if (raw === undefined) return { value: null, unreadable: false };
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return { value: null, unreadable: false };
  if (/^[-–—]+$/.test(cleaned)) return { value: 0, unreadable: false };
  // Fix common OCR confusion ONLY if surrounded purely by numeric patterns (e.g. "0" vs "O" standalone)
  const numericCandidate = cleaned.replace(/^[Oo]$/, '0').replace(/%$/, '');
  if (/^-?\d+(\.\d+)?$/.test(numericCandidate)) {
    const n = Number(numericCandidate);
    return Number.isFinite(n) ? { value: n, unreadable: false } : { value: null, unreadable: true };
  }
  return { value: null, unreadable: true };
}

function assignRowToColumns(tokens: PositionedToken[], cols: ColumnSpec[]): Map<AnyField, string> {
  const buckets = new Map<AnyField, PositionedToken[]>();
  for (const tok of tokens) {
    const center = (tok.x + tok.endX) / 2;
    let chosen: ColumnSpec | null = null;
    for (const c of cols) {
      if (center >= c.startX && center < c.endX) {
        chosen = c;
        break;
      }
    }
    if (!chosen) continue;
    if (chosen.field === 'ignore' || chosen.field === 'rank') continue;
    const list = buckets.get(chosen.field) ?? [];
    list.push(tok);
    buckets.set(chosen.field, list);
  }

  const out = new Map<AnyField, string>();
  for (const [field, list] of buckets.entries()) {
    list.sort((a, b) => a.x - b.x);
    out.set(field, list.map((t) => t.text).join(' ').replace(/\s+/g, ' ').trim());
  }
  return out;
}

/**
 * Dynamically extracts structured Batting or Bowling statistics from positioned tokens
 * (works identically for digital PDF text layers AND Tesseract OCR word bounding boxes).
 * Never assumes fixed column order — columns are mapped purely from detected headings.
 */
export function parsePositionedTokensToStats(
  tokens: PositionedToken[],
  pdfType: PdfStatType,
  registeredPlayers: Player[],
  teamId: string
): ParsedTableResult {
  const rows = clusterTokensByRow(tokens);
  const warnings: string[] = [];

  // Find the strongest header row across pages (highest matched heading count >= 3)
  let bestHeaderIdx = -1;
  let bestCols: ColumnSpec[] = [];
  let bestScore = 0;

  for (let i = 0; i < rows.length; i++) {
    const { cols, matchedCount } = buildColumnsFromHeader(rows[i].tokens, pdfType);
    const hasName = cols.some((c) => c.field === 'playerName');
    const score = matchedCount + (hasName ? 2 : 0);
    if (matchedCount >= 3 && score > bestScore) {
      bestScore = score;
      bestHeaderIdx = i;
      bestCols = cols;
    }
  }

  if (bestHeaderIdx === -1) {
    warnings.push(
      `Could not detect a clear ${pdfType} table header row automatically. Make sure the PDF contains readable headings such as Player, Inns, Runs (or Wkts, Overs).`
    );
    return {
      detectedColumns: [],
      headerFound: false,
      warnings,
      battingRows: [],
      bowlingRows: [],
    };
  }

  // Handle possible 2-line wrapped header immediately beneath the primary header (e.g. "Balls" / "Faced")
  let dataStartIdx = bestHeaderIdx + 1;
  if (dataStartIdx < rows.length && rows[dataStartIdx].page === rows[bestHeaderIdx].page) {
    const nextRowText = rows[dataStartIdx].tokens.map((t) => t.text).join(' ');
    const alphaWords = nextRowText.match(/[a-zA-Z]+/g)?.length ?? 0;
    const digitCount = (nextRowText.match(/\d/g) ?? []).length;
    if (alphaWords >= 2 && digitCount === 0 && !SUMMARY_WORD_RE.test(nextRowText)) {
      const combined = [...rows[bestHeaderIdx].tokens, ...rows[dataStartIdx].tokens];
      const merged = buildColumnsFromHeader(combined, pdfType);
      if (merged.matchedCount > bestCols.filter((c) => c.field !== 'ignore' && c.field !== 'rank').length) {
        bestCols = merged.cols;
      }
      dataStartIdx += 1;
    }
  }

  const detectedColumns = bestCols
    .filter((c) => c.field !== 'ignore' && c.field !== 'rank')
    .map((c) => c.label);

  const hasNameCol = bestCols.some((c) => c.field === 'playerName');
  if (!hasNameCol) {
    warnings.push('No explicit Player/Name heading was found — attempting leftmost text column.');
  }

  const battingRows: PdfBattingRow[] = [];
  const bowlingRows: PdfBowlingRow[] = [];

  for (let i = dataStartIdx; i < rows.length; i++) {
    const r = rows[i];
    const fullLineText = r.tokens.map((t) => t.text).join(' ').replace(/\s+/g, ' ').trim();
    if (!fullLineText) continue;

    // Skip repeated header rows on subsequent pages
    const checkHeader = buildColumnsFromHeader(r.tokens, pdfType);
    if (checkHeader.matchedCount >= 4 && !/\d/.test(fullLineText.replace(/30|50|70|100|3w|4w|5w/gi, ''))) {
      continue;
    }

    // Skip totals, notes, footers
    if (SKIP_ROW_RE.test(fullLineText) || SUMMARY_WORD_RE.test(fullLineText)) {
      continue;
    }

    const cellMap = assignRowToColumns(r.tokens, bestCols);
    const rawName = (cellMap.get('playerName') ?? '').trim();
    const cleanedName = cleanExtractedPlayerName(rawName);

    // Must contain letters (avoid pure numeric footer rows)
    if (!cleanedName || !/[a-zA-Z]{2,}/.test(cleanedName)) continue;
    // Skip accidental summary names
    if (SKIP_ROW_RE.test(cleanedName)) continue;

    // Require at least 1 numeric stat cell in the row so headings/titles aren't treated as players
    const matched = matchPlayerByName(cleanedName, registeredPlayers);

    if (pdfType === 'batting') {
      const rowWarnings: string[] = [];
      const readField = (field: BattingField): number | null => {
        const hasCol = bestCols.some((c) => c.field === field);
        if (!hasCol) return null;
        const parsed = parseStrictNumber(cellMap.get(field));
        if (parsed.unreadable) {
          rowWarnings.push(`Unreadable ${field} value: "${cellMap.get(field)}"`);
        }
        return parsed.value;
      };

      const innings = readField('innings');
      const runs = readField('runs');
      const count30 = readField('count30');
      const count50 = readField('count50');
      const count70 = readField('count70');
      const count100 = readField('count100');
      const final30 = readField('final30');
      const final50 = readField('final50');
      const final70 = readField('final70');
      const final100 = readField('final100');
      const ducks = readField('ducks');
      const notOuts = readField('notOuts');
      const ballsFaced = readField('ballsFaced');
      const strikeRatePdf = readField('strikeRatePdf');

      const numericValues = [
        innings,
        runs,
        count30,
        count50,
        count70,
        count100,
        final30,
        final50,
        final70,
        final100,
        ducks,
        notOuts,
        ballsFaced,
      ];
      if (numericValues.every((v) => v === null)) continue;

      if (innings === null) rowWarnings.push('Missing Innings');
      if (runs === null) rowWarnings.push('Missing Runs');
      if (ballsFaced === null) rowWarnings.push('Missing Balls Faced');

      if (
        strikeRatePdf !== null &&
        runs !== null &&
        ballsFaced !== null &&
        ballsFaced > 0
      ) {
        const calcSr = calculateStrikeRate(runs, ballsFaced);
        if (Math.abs(calcSr - strikeRatePdf) > 1.5) {
          rowWarnings.push(
            `SR check: PDF ${strikeRatePdf.toFixed(2)} vs calc ${calcSr.toFixed(2)}`
          );
        }
      }

      battingRows.push({
        rowId: generateId('pbr'),
        playerId: matched?.id ?? null,
        playerName: matched?.name ?? cleanedName,
        rawPlayerName: rawName,
        teamId,
        innings,
        runs,
        count30,
        count50,
        count70,
        count100,
        final30,
        final50,
        final70,
        final100,
        ducks,
        notOuts,
        ballsFaced,
        strikeRatePdf,
        warnings: rowWarnings,
      });
    } else {
      const rowWarnings: string[] = [];
      const readField = (field: BowlingField): number | null => {
        const hasCol = bestCols.some((c) => c.field === field);
        if (!hasCol) return null;
        const parsed = parseStrictNumber(cellMap.get(field));
        if (parsed.unreadable) {
          rowWarnings.push(`Unreadable ${field} value: "${cellMap.get(field)}"`);
        }
        return parsed.value;
      };

      const matches = readField('matches');
      const innings = readField('innings');
      const overs = readField('overs');
      const ballsRaw = readField('ballsBowled');
      const runsConceded = readField('runsConceded');
      const wickets = readField('wickets');
      const maidens = readField('maidens');
      const dotBalls = readField('dotBalls');
      const wides = readField('wides');
      const noBalls = readField('noBalls');
      const count3W = readField('count3W');
      const count4W = readField('count4W');
      const count5W = readField('count5W');
      const final3W = readField('final3W');
      const final4W = readField('final4W');
      const final5W = readField('final5W');
      const hatTricks = readField('hatTricks');
      const finalWickets = readField('finalWickets');
      const economyPdf = readField('economyPdf');

      const numericValues = [
        matches,
        innings,
        overs,
        ballsRaw,
        runsConceded,
        wickets,
        maidens,
        dotBalls,
        wides,
        noBalls,
        count3W,
        count4W,
        count5W,
        final3W,
        final4W,
        final5W,
        hatTricks,
        finalWickets,
      ];
      if (numericValues.every((v) => v === null)) continue;

      const ballsBowled =
        ballsRaw !== null ? ballsRaw : overs !== null ? oversToBalls(overs) : null;

      if (innings === null) rowWarnings.push('Missing Innings');
      if (wickets === null) rowWarnings.push('Missing Wickets');

      if (
        economyPdf !== null &&
        runsConceded !== null &&
        ballsBowled !== null &&
        ballsBowled > 0
      ) {
        const calcEco = calculateEconomyRate(runsConceded, ballsBowled);
        if (Math.abs(calcEco - economyPdf) > 0.35) {
          rowWarnings.push(
            `Econ check: PDF ${economyPdf.toFixed(2)} vs calc ${calcEco.toFixed(2)}`
          );
        }
      }

      bowlingRows.push({
        rowId: generateId('pwr'),
        playerId: matched?.id ?? null,
        playerName: matched?.name ?? cleanedName,
        rawPlayerName: rawName,
        teamId,
        matches,
        innings,
        overs,
        ballsBowled,
        runsConceded,
        wickets,
        maidens,
        dotBalls,
        wides,
        noBalls,
        count3W,
        count4W,
        count5W,
        final3W,
        final4W,
        final5W,
        hatTricks,
        finalWickets,
        economyPdf,
        warnings: rowWarnings,
      });
    }
  }

  const rowCount = pdfType === 'batting' ? battingRows.length : bowlingRows.length;
  if (rowCount === 0) {
    warnings.push('Table header was detected, but no valid player data rows could be extracted.');
  }

  return {
    detectedColumns,
    headerFound: true,
    warnings,
    battingRows,
    bowlingRows,
  };
}

/**
 * Fallback parser for single-player vertical/card-layout scorecard photos or PDFs
 * (e.g. "Player: Shakib Hasan", "Inns: 4", "Runs: 140", "Balls Faced: 95", "SR: 147.37").
 * Never guesses missing values — leaves absent fields as null.
 */
export function parseKeyValueScorecardText(
  rawText: string,
  pdfType: PdfStatType,
  targetPlayerName: string,
  targetPlayerId: string,
  teamId: string
): ParsedTableResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  // Also try extracting player name explicitly if present in "Name: ..." / "Player: ..."
  let detectedName = '';
  for (const line of lines) {
    const nm = /^(?:player|batter|batsman|bowler|name)\s*[:\-–=]\s*(.+)$/i.exec(line);
    if (nm && nm[1]) {
      detectedName = cleanExtractedPlayerName(nm[1]);
      break;
    }
  }
  if (!detectedName) {
    // Check if the target player's name appears anywhere in the raw text
    const normRaw = rawText.toLowerCase();
    if (targetPlayerName && normRaw.includes(targetPlayerName.toLowerCase())) {
      detectedName = targetPlayerName;
    }
  }

  const readPattern = (regex: RegExp): number | null => {
    for (const line of lines) {
      const m = regex.exec(line);
      if (m && m[1] !== undefined) {
        const cleaned = m[1].replace(/,/g, '').replace(/%$/, '').trim();
        if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
          const n = Number(cleaned);
          if (Number.isFinite(n)) return n;
        }
      }
    }
    return null;
  };

  const detectedColumns: string[] = [];
  const warnings: string[] = [];

  if (pdfType === 'batting') {
    const innings = readPattern(/\b(?:inns?|innings|inngs?)\b\s*[:\-–=]?\s*(\d+)/i);
    const runs = readPattern(/\b(?:total\s*)?(?:runs?)\b\s*[:\-–=]?\s*(\d+)/i);
    const ballsFaced = readPattern(/\b(?:balls?\s*faced|balls?|bf)\b\s*[:\-–=]?\s*(\d+)/i);
    const strikeRatePdf = readPattern(/\b(?:strike\s*rate|s\/?r)\b\s*[:\-–=]?\s*(\d+(?:\.\d+)?)/i);
    const count30 = readPattern(/(?<!final\s|f\s*)\b30\+s?\s*[:\-–=]?\s*(\d+)/i);
    const count50 = readPattern(/(?<!final\s|f\s*)\b(?:50\+s?|fifties)\s*[:\-–=]?\s*(\d+)/i);
    const count70 = readPattern(/(?<!final\s|f\s*)\b70\+s?\s*[:\-–=]?\s*(\d+)/i);
    const count100 = readPattern(/(?<!final\s|f\s*)\b(?:100\+s?|centuries)\s*[:\-–=]?\s*(\d+)/i);
    const final30 = readPattern(/\b(?:final\s*30\+?|f\s*-?\s*30\+?)\s*[:\-–=]?\s*(\d+)/i);
    const final50 = readPattern(/\b(?:final\s*50\+?|f\s*-?\s*50\+?)\s*[:\-–=]?\s*(\d+)/i);
    const final70 = readPattern(/\b(?:final\s*70\+?|f\s*-?\s*70\+?)\s*[:\-–=]?\s*(\d+)/i);
    const final100 = readPattern(/\b(?:final\s*100\+?|f\s*-?\s*100\+?)\s*[:\-–=]?\s*(\d+)/i);
    const ducks = readPattern(/\b(?:ducks?|0s)\b\s*[:\-–=]?\s*(\d+)/i);
    const notOuts = readPattern(/\b(?:not\s*outs?|n\/?o)\b\s*[:\-–=]?\s*(\d+)/i);

    const pairs: [string, number | null][] = [
      ['Inns', innings],
      ['Runs', runs],
      ['Balls', ballsFaced],
      ['SR', strikeRatePdf],
      ['30+', count30],
      ['50+', count50],
      ['70+', count70],
      ['100+', count100],
      ['F30+', final30],
      ['F50+', final50],
      ['F70+', final70],
      ['F100+', final100],
      ['Duck', ducks],
      ['Not Out', notOuts],
    ];
    for (const [lbl, val] of pairs) {
      if (val !== null) detectedColumns.push(lbl);
    }

    if (detectedColumns.length < 2) {
      return {
        detectedColumns: [],
        headerFound: false,
        warnings: ['Could not detect a batting scorecard table or key-value stats automatically.'],
        battingRows: [],
        bowlingRows: [],
      };
    }

    const rowWarnings: string[] = ['Extracted from scorecard card/key-value layout — please verify every number carefully.'];
    if (innings === null) rowWarnings.push('Missing Innings');
    if (runs === null) rowWarnings.push('Missing Runs');
    if (ballsFaced === null) rowWarnings.push('Missing Balls Faced');
    if (strikeRatePdf !== null && runs !== null && ballsFaced !== null && ballsFaced > 0) {
      const calcSr = calculateStrikeRate(runs, ballsFaced);
      if (Math.abs(calcSr - strikeRatePdf) > 1.5) {
        rowWarnings.push(`SR check: doc ${strikeRatePdf.toFixed(2)} vs calc ${calcSr.toFixed(2)}`);
      }
    }

    return {
      detectedColumns,
      headerFound: true,
      warnings,
      battingRows: [
        {
          rowId: generateId('pbr'),
          playerId: detectedName ? targetPlayerId : null,
          playerName: detectedName || targetPlayerName,
          rawPlayerName: detectedName || '(Unlabeled scorecard)',
          teamId,
          innings,
          runs,
          count30,
          count50,
          count70,
          count100,
          final30,
          final50,
          final70,
          final100,
          ducks,
          notOuts,
          ballsFaced,
          strikeRatePdf,
          warnings: rowWarnings,
        },
      ],
      bowlingRows: [],
    };
  }

  // Bowling key-value fallback
  const matches = readPattern(/\b(?:mat|matches|match)\b\s*[:\-–=]?\s*(\d+)/i);
  const innings = readPattern(/\b(?:inns?|innings|inngs?)\b\s*[:\-–=]?\s*(\d+)/i);
  const overs = readPattern(/\b(?:overs?|ov)\b\s*[:\-–=]?\s*(\d+(?:\.\d+)?)/i);
  const ballsRaw = readPattern(/(?<!dot\s|no\s)\b(?:balls?\s*bowled|balls?)\b\s*[:\-–=]?\s*(\d+)/i);
  const runsConceded = readPattern(/\b(?:runs?\s*conceded|runs?\s*given|runs?)\b\s*[:\-–=]?\s*(\d+)/i);
  const wickets = readPattern(/(?<!final\s|f\s*)\b(?:wkts?|wickets?)\b\s*[:\-–=]?\s*(\d+)/i);
  const finalWickets = readPattern(/\b(?:final\s*wkts?|final\s*wickets?|f\s*-?\s*wkts?|fwkt)\b\s*[:\-–=]?\s*(\d+)/i);
  const maidens = readPattern(/\b(?:mdns?|maidens?)\b\s*[:\-–=]?\s*(\d+)/i);
  const dotBalls = readPattern(/\b(?:dot\s*balls?|dots?)\b\s*[:\-–=]?\s*(\d+)/i);
  const wides = readPattern(/\b(?:wds?|wides?)\b\s*[:\-–=]?\s*(\d+)/i);
  const noBalls = readPattern(/\b(?:nbs?|no\s*balls?|n\/?b)\b\s*[:\-–=]?\s*(\d+)/i);
  const count3W = readPattern(/(?<!final\s|f\s*)\b3\s*-?\s*w(?:kts?)?\b\s*[:\-–=]?\s*(\d+)/i);
  const count4W = readPattern(/(?<!final\s|f\s*)\b4\s*-?\s*w(?:kts?)?\b\s*[:\-–=]?\s*(\d+)/i);
  const count5W = readPattern(/(?<!final\s|f\s*)\b5\s*-?\s*w(?:kts?)?\b\s*[:\-–=]?\s*(\d+)/i);
  const final3W = readPattern(/\b(?:final\s*3\s*-?\s*w(?:kts?)?|f\s*-?\s*3\s*w)\b\s*[:\-–=]?\s*(\d+)/i);
  const final4W = readPattern(/\b(?:final\s*4\s*-?\s*w(?:kts?)?|f\s*-?\s*4\s*w)\b\s*[:\-–=]?\s*(\d+)/i);
  const final5W = readPattern(/\b(?:final\s*5\s*-?\s*w(?:kts?)?|f\s*-?\s*5\s*w)\b\s*[:\-–=]?\s*(\d+)/i);
  const hatTricks = readPattern(/\b(?:hat\s*-?\s*tricks?|hattricks?|ht)\b\s*[:\-–=]?\s*(\d+)/i);
  const economyPdf = readPattern(/\b(?:econ?|eco|economy(?:\s*rate)?)\b\s*[:\-–=]?\s*(\d+(?:\.\d+)?)/i);

  const bPairs: [string, number | null][] = [
    ['Mat', matches],
    ['Inns', innings],
    ['Overs', overs],
    ['Balls', ballsRaw],
    ['Runs', runsConceded],
    ['Wkts', wickets],
    ['FWkt', finalWickets],
    ['Mdns', maidens],
    ['HT', hatTricks],
    ['Dots', dotBalls],
    ['Wd', wides],
    ['NB', noBalls],
    ['3W', count3W],
    ['4W', count4W],
    ['5W', count5W],
    ['F3W', final3W],
    ['F4W', final4W],
    ['F5W', final5W],
    ['Econ', economyPdf],
  ];
  for (const [lbl, val] of bPairs) {
    if (val !== null) detectedColumns.push(lbl);
  }

  if (detectedColumns.length < 2) {
    return {
      detectedColumns: [],
      headerFound: false,
      warnings: ['Could not detect a bowling scorecard table or key-value stats automatically.'],
      battingRows: [],
      bowlingRows: [],
    };
  }

  const ballsBowled = ballsRaw !== null ? ballsRaw : overs !== null ? oversToBalls(overs) : null;
  const rowWarnings: string[] = ['Extracted from scorecard card/key-value layout — please verify every number carefully.'];
  if (innings === null) rowWarnings.push('Missing Innings');
  if (wickets === null) rowWarnings.push('Missing Wickets');
  if (economyPdf !== null && runsConceded !== null && ballsBowled !== null && ballsBowled > 0) {
    const calcEco = calculateEconomyRate(runsConceded, ballsBowled);
    if (Math.abs(calcEco - economyPdf) > 0.35) {
      rowWarnings.push(`Econ check: doc ${economyPdf.toFixed(2)} vs calc ${calcEco.toFixed(2)}`);
    }
  }

  return {
    detectedColumns,
    headerFound: true,
    warnings,
    battingRows: [],
    bowlingRows: [
      {
        rowId: generateId('pwr'),
        playerId: detectedName ? targetPlayerId : null,
        playerName: detectedName || targetPlayerName,
        rawPlayerName: detectedName || '(Unlabeled scorecard)',
        teamId,
        matches,
        innings,
        overs,
        ballsBowled,
        runsConceded,
        wickets,
        maidens,
        dotBalls,
        wides,
        noBalls,
        count3W,
        count4W,
        count5W,
        final3W,
        final4W,
        final5W,
        hatTricks,
        finalWickets,
        economyPdf,
        warnings: rowWarnings,
      },
    ],
  };
}
