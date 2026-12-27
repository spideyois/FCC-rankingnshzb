import { FCCDatabase, TournamentFormat } from '../types/fcc';
import {
  AllRounderPlayerRankingRow,
  AllRounderRankingResult,
  AllRounderSelectionMode,
  BattingPlayerRankingRow,
  BattingRankingResult,
  BattingRulesConfig,
  BattingSeasonBreakdown,
  BattingSeasonEntry,
  BowlingPlayerRankingRow,
  BowlingRankingResult,
  BowlingRulesConfig,
  BowlingSeasonBreakdown,
  BowlingSeasonEntry,
  CategoryEligibilityConfig,
  DEFAULT_BATTING_RULES,
  DEFAULT_BOWLING_RULES,
  DEFAULT_ELIGIBILITY_RULES,
  EligibilityRulesConfig,
  ManagedSeason,
  PlayerParticipationHistoryRow,
  PointBreakdownLine,
} from '../types/players';

export function getEffectiveBattingRules(db: FCCDatabase): BattingRulesConfig {
  return { ...DEFAULT_BATTING_RULES, ...(db.battingRules ?? {}) };
}

export function getEffectiveBowlingRules(db: FCCDatabase): BowlingRulesConfig {
  const saved = db.bowlingRules;
  if (!saved || !saved.configured) {
    return {
      ...DEFAULT_BOWLING_RULES,
      economyTiers: DEFAULT_BOWLING_RULES.economyTiers.map((t) => ({ ...t })),
    };
  }
  return {
    ...DEFAULT_BOWLING_RULES,
    ...saved,
    economyTiers: saved.economyTiers ?? DEFAULT_BOWLING_RULES.economyTiers.map((t) => ({ ...t })),
  };
}

export function getEffectiveEligibilityRules(db: FCCDatabase): EligibilityRulesConfig {
  return {
    batting: {
      BIG: { ...DEFAULT_ELIGIBILITY_RULES.batting.BIG, ...(db.eligibilityRules?.batting?.BIG ?? {}) },
      MINI: { ...DEFAULT_ELIGIBILITY_RULES.batting.MINI, ...(db.eligibilityRules?.batting?.MINI ?? {}) },
    },
    bowling: {
      BIG: { ...DEFAULT_ELIGIBILITY_RULES.bowling.BIG, ...(db.eligibilityRules?.bowling?.BIG ?? {}) },
      MINI: { ...DEFAULT_ELIGIBILITY_RULES.bowling.MINI, ...(db.eligibilityRules?.bowling?.MINI ?? {}) },
    },
  };
}

/** Converts standard cricket overs notation (e.g. 12.4) to exact balls (76). */
export function oversToBalls(overs: number): number {
  if (!Number.isFinite(overs) || overs <= 0) return 0;
  const wholeOvers = Math.floor(overs);
  const partialBalls = Math.round((overs - wholeOvers) * 10);
  const safeBalls = Math.min(5, Math.max(0, partialBalls));
  return wholeOvers * 6 + safeBalls;
}

/** Converts exact balls bowled back to cricket overs notation (e.g. 76 -> "12.4"). */
export function ballsToOversDisplay(balls: number): string {
  if (!Number.isFinite(balls) || balls <= 0) return '0.0';
  const whole = Math.floor(balls / 6);
  const rem = balls % 6;
  return `${whole}.${rem}`;
}

export function calculateStrikeRate(runs: number, ballsFaced: number): number {
  if (!Number.isFinite(ballsFaced) || ballsFaced <= 0) return 0;
  return (runs / ballsFaced) * 100;
}

export function calculateEconomyRate(runsConceded: number, ballsBowled: number): number {
  if (!Number.isFinite(ballsBowled) || ballsBowled <= 0) return 0;
  return (runsConceded / ballsBowled) * 6;
}

/** Returns unified managed seasons for a specific format combining tournaments, seasonMetadata, and player entries. */
export function getUnifiedSeasonsForFormat(
  db: FCCDatabase,
  format: TournamentFormat
): { seasonNumber: number; name: string; status: 'active' | 'completed'; startDate: string }[] {
  const map = new Map<
    number,
    { seasonNumber: number; name: string; status: 'active' | 'completed'; startDate: string }
  >();

  // 1. Existing tournament seasons
  for (const tour of db.tournaments) {
    if (tour.format !== format) continue;
    const existing = map.get(tour.seasonNumber);
    if (!existing) {
      map.set(tour.seasonNumber, {
        seasonNumber: tour.seasonNumber,
        name: tour.name || `Season ${tour.seasonNumber}`,
        status: tour.status,
        startDate: tour.startDate || '',
      });
    } else if (tour.status === 'completed') {
      existing.status = 'completed';
    }
  }

  // 2. Explicit Season Management overrides/additions
  for (const meta of db.seasonMetadata ?? []) {
    if (meta.format !== format) continue;
    map.set(meta.seasonNumber, {
      seasonNumber: meta.seasonNumber,
      name: meta.name || `Season ${meta.seasonNumber}`,
      status: meta.status,
      startDate: meta.startDate || '',
    });
  }

  // 3. Any season referenced by player entries/participation
  const ensureSeason = (num: number) => {
    if (!map.has(num)) {
      map.set(num, {
        seasonNumber: num,
        name: `Season ${num}`,
        status: 'active',
        startDate: '',
      });
    }
  };
  for (const e of db.battingEntries ?? []) {
    if (e.format === format) ensureSeason(e.seasonNumber);
  }
  for (const e of db.bowlingEntries ?? []) {
    if (e.format === format) ensureSeason(e.seasonNumber);
  }
  for (const p of db.playerParticipation ?? []) {
    if (p.format === format) ensureSeason(p.seasonNumber);
  }

  return Array.from(map.values()).sort((a, b) => a.seasonNumber - b.seasonNumber);
}

export function getCompletedSeasonNumbersForFormat(
  db: FCCDatabase,
  format: TournamentFormat,
  cutoffSeason: number | null = null
): number[] {
  return getUnifiedSeasonsForFormat(db, format)
    .filter((s) => s.status === 'completed' && (cutoffSeason === null || s.seasonNumber <= cutoffSeason))
    .map((s) => s.seasonNumber);
}

/**
 * Official FCC Batting & Bowling minimum innings eligibility rule by season:
 * - Season-1: Minimum 3 innings
 * - Season-2 to Season-7: Minimum 5 innings
 * - Season-8 onwards (after Season-7): Minimum 10 innings
 * - No season data entered yet (<= 0): 0
 */
export function getMinInningsForSeason(seasonNumber: number): number {
  if (!Number.isFinite(seasonNumber) || seasonNumber <= 0) return 0;
  if (seasonNumber === 1) return 3;
  if (seasonNumber <= 7) return 5;
  return 10;
}

/**
 * Resolves minimum innings requirement dynamically for the active/selected season:
 * - Season-1: 3 innings (BIG & MINI)
 * - Season-2 to Season-7: 5 innings default (BIG & MINI; respects explicit admin numeric override for S2–S6)
 * - Season-8 onwards (> 7): 10 innings (BIG & MINI)
 */
export function resolveMinInningsRequirement(
  categoryConfig: CategoryEligibilityConfig,
  seasonNumber: number,
  format: TournamentFormat
): { minInnings: number | null; configured: boolean } {
  if (seasonNumber <= 0) {
    return { minInnings: 0, configured: true };
  }
  if (seasonNumber === 1) {
    return { minInnings: 3, configured: true };
  }
  if (seasonNumber >= 8) {
    return { minInnings: 10, configured: true };
  }

  // Seasons 2–6: respect explicit numeric admin override if present, otherwise official default 5
  if (seasonNumber >= 2 && seasonNumber <= 6) {
    const mid = categoryConfig[format];
    const key = `season${seasonNumber}` as keyof typeof mid;
    const val = mid[key];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
      return { minInnings: Math.floor(val), configured: true };
    }
  }
  return { minInnings: 5, configured: true };
}

export function getStrikeRatePoints(
  runs: number,
  ballsFaced: number,
  rules: BattingRulesConfig
): number {
  if (ballsFaced < rules.srMinBalls) return 0;
  const sr = calculateStrikeRate(runs, ballsFaced);
  if (sr < 100) return rules.srBelow100;
  if (sr < 130) return rules.sr100to129;
  if (sr < 150) return rules.sr130to149;
  if (sr < 170) return rules.sr150to169;
  if (sr < 200) return rules.sr170to199;
  return rules.sr200Plus;
}

export function calculateBattingEntryBreakdown(
  entry: BattingSeasonEntry,
  rules: BattingRulesConfig,
  teamName: string
): BattingSeasonBreakdown {
  const runPoints = entry.runs * rules.runPoint;
  const regular30Points = entry.count30 * rules.regular30;
  const regular50Points = entry.count50 * rules.regular50;
  const regular70Points = entry.count70 * rules.regular70;
  const regular100Points = entry.count100 * rules.regular100;
  const final30Points = entry.final30 * rules.final30;
  const final50Points = entry.final50 * rules.final50;
  const final70Points = entry.final70 * rules.final70;
  const final100Points = entry.final100 * rules.final100;
  const duckPenaltyPoints = entry.ducks * rules.duckPenalty;
  const notOutBonusPoints = entry.notOuts * rules.notOutBonus;
  const strikeRate = calculateStrikeRate(entry.runs, entry.ballsFaced);
  const strikeRatePoints = getStrikeRatePoints(entry.runs, entry.ballsFaced, rules);

  const totalPoints =
    runPoints +
    regular30Points +
    regular50Points +
    regular70Points +
    regular100Points +
    final30Points +
    final50Points +
    final70Points +
    final100Points +
    duckPenaltyPoints +
    notOutBonusPoints +
    strikeRatePoints;

  const rating = entry.innings > 0 ? totalPoints / entry.innings : 0;

  return {
    entryId: entry.id,
    seasonNumber: entry.seasonNumber,
    teamId: entry.teamId,
    teamName,
    innings: entry.innings,
    runs: entry.runs,
    ballsFaced: entry.ballsFaced,
    strikeRate,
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
    runPoints,
    regular30Points,
    regular50Points,
    regular70Points,
    regular100Points,
    final30Points,
    final50Points,
    final70Points,
    final100Points,
    duckPenaltyPoints,
    notOutBonusPoints,
    strikeRatePoints,
    totalPoints,
    rating,
  };
}

export function formatDecimal2(value: number): string {
  if (!Number.isFinite(value)) return '0.00';
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? '0.00' : rounded.toFixed(2);
}

export function formatSignedDecimal(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  const safe = Object.is(rounded, -0) ? 0 : rounded;
  const str = Number.isInteger(safe) ? String(safe) : safe.toFixed(2).replace(/\.?0+$/, '');
  return safe > 0 ? `+${str}` : str;
}

export function formatPointsDisplay(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  const safe = Object.is(rounded, -0) ? 0 : rounded;
  return Number.isInteger(safe) ? String(safe) : safe.toFixed(2);
}

function getTeamNameMap(db: FCCDatabase): Map<string, string> {
  return new Map(db.teams.map((t) => [t.id, t.name]));
}

function getTeamColorMap(db: FCCDatabase): Map<string, string> {
  const map = new Map<string, string>();
  for (const t of db.teams) {
    const color = (t.primaryColor || '').trim();
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color)) {
      map.set(t.id, color);
    }
  }
  return map;
}

export function calculateBattingRankings(
  db: FCCDatabase,
  format: TournamentFormat,
  snapshotSeason: number | null = null,
  includeDelta = true
): BattingRankingResult {
  const rules = getEffectiveBattingRules(db);
  const eligibilityConfig = getEffectiveEligibilityRules(db).batting;
  const teamNames = getTeamNameMap(db);
  const teamColors = getTeamColorMap(db);
  const players = db.players ?? [];

  const allEntries = (db.battingEntries ?? []).filter((e) => e.format === format);
  const allParticipations = (db.playerParticipation ?? []).filter((p) => p.format === format);

  const unifiedSeasons = getUnifiedSeasonsForFormat(db, format);
  const availableSeasons = unifiedSeasons.map((s) => s.seasonNumber);

  const filteredEntries = allEntries.filter(
    (e) => snapshotSeason === null || e.seasonNumber <= snapshotSeason
  );
  const filteredParticipations = allParticipations.filter(
    (p) => snapshotSeason === null || p.seasonNumber <= snapshotSeason
  );

  // Determine the active season strictly from entered data up to the selected snapshot
  // (never require innings from future seasons without entered data)
  const enteredSeasons = Array.from(new Set(filteredEntries.map((e) => e.seasonNumber))).sort(
    (a, b) => a - b
  );
  const effectiveSeason =
    enteredSeasons.length > 0
      ? enteredSeasons[enteredSeasons.length - 1]
      : (snapshotSeason ?? 0);

  const { minInnings, configured } = resolveMinInningsRequirement(
    eligibilityConfig,
    effectiveSeason,
    format
  );
  const effectiveMinInnings = minInnings ?? 0;

  // Group entries and skipped participation records by player
  const entriesByPlayer = new Map<string, BattingSeasonEntry[]>();
  for (const e of filteredEntries) {
    const list = entriesByPlayer.get(e.playerId) ?? [];
    list.push(e);
    entriesByPlayer.set(e.playerId, list);
  }

  const skippedSeasonsByPlayer = new Map<string, Set<number>>();
  for (const p of filteredParticipations) {
    if (p.status !== 'skipped') continue;
    const set = skippedSeasonsByPlayer.get(p.playerId) ?? new Set<number>();
    set.add(p.seasonNumber);
    skippedSeasonsByPlayer.set(p.playerId, set);
  }

  const allRows: BattingPlayerRankingRow[] = [];

  for (const player of players) {
    const pEntries = (entriesByPlayer.get(player.id) ?? []).sort(
      (a, b) => a.seasonNumber - b.seasonNumber
    );
    if (pEntries.length === 0) continue; // Player has not participated in this format

    const firstSeason = pEntries[0].seasonNumber;
    const entryMapBySeason = new Map<number, BattingSeasonEntry>();
    for (const e of pEntries) entryMapBySeason.set(e.seasonNumber, e);

    // Unique skipped seasons strictly AFTER first participation and NOT overlapping a played entry
    const skippedSet = new Set<number>();
    for (const sNum of skippedSeasonsByPlayer.get(player.id) ?? []) {
      if (sNum > firstSeason && !entryMapBySeason.has(sNum)) {
        skippedSet.add(sNum);
      }
    }

    const timelineSeasons = Array.from(
      new Set([...entryMapBySeason.keys(), ...skippedSet])
    ).sort((a, b) => a - b);

    let effectivePoints = 0; // Full precision internally!
    let rawEarnedPoints = 0;
    let totalSkipDeduction = 0;
    let totalInnings = 0;
    let totalRuns = 0;
    let totalBallsFaced = 0;
    let total30 = 0;
    let total50 = 0;
    let total70 = 0;
    let total100 = 0;
    let totalFinal30 = 0;
    let totalFinal50 = 0;
    let totalFinal70 = 0;
    let totalFinal100 = 0;
    let totalDucks = 0;
    let totalNotOuts = 0;
    let sumRunPts = 0;
    let sumReg30Pts = 0;
    let sumReg50Pts = 0;
    let sumReg70Pts = 0;
    let sumReg100Pts = 0;
    let sumFin30Pts = 0;
    let sumFin50Pts = 0;
    let sumFin70Pts = 0;
    let sumFin100Pts = 0;
    let sumDuckPts = 0;
    let sumNotOutPts = 0;
    let sumSrPts = 0;
    let seasonsPlayed = 0;
    let seasonsSkipped = 0;
    let hadSkippedBefore = false;

    const seasonHistory: BattingSeasonBreakdown[] = [];
    const participationHistory: PlayerParticipationHistoryRow[] = [];

    for (const sNum of timelineSeasons) {
      const entry = entryMapBySeason.get(sNum);
      if (entry) {
        const teamName = teamNames.get(entry.teamId) ?? 'Unknown Team';
        const bd = calculateBattingEntryBreakdown(entry, rules, teamName);
        const prevBalance = effectivePoints;

        rawEarnedPoints += bd.totalPoints;
        effectivePoints += bd.totalPoints;

        totalInnings += entry.innings;
        totalRuns += entry.runs;
        totalBallsFaced += entry.ballsFaced;
        total30 += entry.count30;
        total50 += entry.count50;
        total70 += entry.count70;
        total100 += entry.count100;
        totalFinal30 += entry.final30;
        totalFinal50 += entry.final50;
        totalFinal70 += entry.final70;
        totalFinal100 += entry.final100;
        totalDucks += entry.ducks;
        totalNotOuts += entry.notOuts;

        sumRunPts += bd.runPoints;
        sumReg30Pts += bd.regular30Points;
        sumReg50Pts += bd.regular50Points;
        sumReg70Pts += bd.regular70Points;
        sumReg100Pts += bd.regular100Points;
        sumFin30Pts += bd.final30Points;
        sumFin50Pts += bd.final50Points;
        sumFin70Pts += bd.final70Points;
        sumFin100Pts += bd.final100Points;
        sumDuckPts += bd.duckPenaltyPoints;
        sumNotOutPts += bd.notOutBonusPoints;
        sumSrPts += bd.strikeRatePoints;

        seasonsPlayed += 1;
        seasonHistory.push(bd);
        participationHistory.push({
          seasonNumber: sNum,
          label: `S-${sNum}`,
          status: hadSkippedBefore ? 'Returned' : 'Active',
          teamName,
          inningsInSeason: entry.innings,
          seasonEarned: bd.totalPoints,
          previousBalance: prevBalance,
          deduction: 0,
          effectiveBalance: effectivePoints,
        });
        hadSkippedBefore = false;
      } else if (skippedSet.has(sNum)) {
        // Apply 20% reduction once for this skipped season (do NOT touch innings or historical stats!)
        const prevBalance = effectivePoints;
        const decayRate = Math.min(1, Math.max(0, rules.skippedDecayRate));
        const deduction = -(effectivePoints * decayRate);
        effectivePoints += deduction;
        totalSkipDeduction += deduction;
        seasonsSkipped += 1;
        hadSkippedBefore = true;

        participationHistory.push({
          seasonNumber: sNum,
          label: `S-${sNum}`,
          status: 'Skipped',
          teamName: '—',
          inningsInSeason: 0,
          seasonEarned: null,
          previousBalance: prevBalance,
          deduction,
          effectiveBalance: effectivePoints,
        });
      }
    }

    const latestEntry = pEntries[pEntries.length - 1];
    const latestTeamName = teamNames.get(latestEntry.teamId) ?? 'Unknown Team';
    const latestTeamColor = teamColors.get(latestEntry.teamId) ?? null;
    const overallStrikeRate = calculateStrikeRate(totalRuns, totalBallsFaced);
    const rating = totalInnings > 0 ? effectivePoints / totalInnings : 0;
    const isEligible = !configured ? true : totalInnings >= effectiveMinInnings;

    // Complete Point Breakdown Table (ALWAYS show every category, even if 0!)
    const breakdown: PointBreakdownLine[] = [
      { key: 'runs', category: 'Run Points', statistic: `${totalRuns} runs`, points: sumRunPts },
      { key: 'r30', category: '30+ Bonus', statistic: `${total30}`, points: sumReg30Pts },
      { key: 'r50', category: '50+ Bonus', statistic: `${total50}`, points: sumReg50Pts },
      { key: 'r70', category: '70+ Bonus', statistic: `${total70}`, points: sumReg70Pts },
      { key: 'r100', category: '100+ Bonus', statistic: `${total100}`, points: sumReg100Pts },
      { key: 'f30', category: 'Final 30+', statistic: `${totalFinal30}`, points: sumFin30Pts },
      { key: 'f50', category: 'Final 50+', statistic: `${totalFinal50}`, points: sumFin50Pts },
      { key: 'f70', category: 'Final 70+', statistic: `${totalFinal70}`, points: sumFin70Pts },
      { key: 'f100', category: 'Final 100+', statistic: `${totalFinal100}`, points: sumFin100Pts },
      { key: 'ducks', category: 'Duck Penalty', statistic: `${totalDucks}`, points: sumDuckPts },
      { key: 'notout', category: 'Not Out Bonus', statistic: `${totalNotOuts}`, points: sumNotOutPts },
      {
        key: 'sr',
        category: 'Strike Rate Points',
        statistic: totalBallsFaced > 0 ? `SR ${formatDecimal2(overallStrikeRate)}` : 'SR 0.00',
        points: sumSrPts,
      },
      {
        key: 'skip',
        category: 'Season Skip Decay (-20%)',
        statistic: `${seasonsSkipped} skipped`,
        points: totalSkipDeduction,
      },
    ];

    allRows.push({
      player,
      rank: null,
      isTied: false,
      rankDelta: null,
      isEligible,
      minInningsRequired: effectiveMinInnings,
      format,
      primaryTeamId: latestEntry.teamId,
      primaryTeamName: latestTeamName,
      latestTeamName,
      latestTeamColor,
      totalInnings,
      totalRuns,
      totalBallsFaced,
      overallStrikeRate,
      total30,
      total50,
      total70,
      total100,
      totalFinal30,
      totalFinal50,
      totalFinal70,
      totalFinal100,
      totalDucks,
      totalNotOuts,
      sumRunPoints: sumRunPts,
      sumRegular30Points: sumReg30Pts,
      sumRegular50Points: sumReg50Pts,
      sumRegular70Points: sumReg70Pts,
      sumRegular100Points: sumReg100Pts,
      sumFinal30Points: sumFin30Pts,
      sumFinal50Points: sumFin50Pts,
      sumFinal70Points: sumFin70Pts,
      sumFinal100Points: sumFin100Pts,
      sumDuckPenaltyPoints: sumDuckPts,
      sumNotOutBonusPoints: sumNotOutPts,
      sumStrikeRatePoints: sumSrPts,
      rawEarnedPoints,
      totalSkipDeduction,
      effectivePoints,
      rating,
      firstParticipationSeason: firstSeason,
      seasonsPlayed,
      seasonsSkipped,
      breakdown,
      seasonHistory,
      participationHistory,
    });
  }

  const sortRows = (list: BattingPlayerRankingRow[]) =>
    list.sort((a, b) => {
      if (b.rating !== a.rating) return b.rating - a.rating;
      if (b.effectivePoints !== a.effectivePoints) return b.effectivePoints - a.effectivePoints;
      if (b.totalRuns !== a.totalRuns) return b.totalRuns - a.totalRuns;
      if (b.totalInnings !== a.totalInnings) return b.totalInnings - a.totalInnings;
      return a.player.name.localeCompare(b.player.name);
    });

  const eligibleRows = sortRows(allRows.filter((r) => r.isEligible));
  const ineligibleRows = sortRows(allRows.filter((r) => !r.isEligible));

  // Competition ranking on eligible players
  for (let i = 0; i < eligibleRows.length; i++) {
    const cur = eligibleRows[i];
    if (i === 0) {
      cur.rank = 1;
      continue;
    }
    const prev = eligibleRows[i - 1];
    const isEqual =
      Math.round(cur.rating * 1e6) === Math.round(prev.rating * 1e6) &&
      Math.round(cur.effectivePoints * 1e6) === Math.round(prev.effectivePoints * 1e6) &&
      cur.totalInnings === prev.totalInnings;
    if (isEqual) {
      cur.rank = prev.rank;
      cur.isTied = true;
      prev.isTied = true;
    } else {
      cur.rank = i + 1;
    }
  }

  // Season-by-season rank movement (compare up to previous season vs current/selected season)
  if (includeDelta && enteredSeasons.length >= 2) {
    const prevSeason = enteredSeasons[enteredSeasons.length - 2];
    const prevResult = calculateBattingRankings(db, format, prevSeason, false);
    const prevRankMap = new Map<string, number>();
    for (const pr of prevResult.eligibleRows) {
      if (pr.rank !== null) prevRankMap.set(pr.player.id, pr.rank);
    }
    for (const cur of eligibleRows) {
      const prevRank = prevRankMap.get(cur.player.id);
      if (prevRank !== undefined && cur.rank !== null) {
        cur.rankDelta = prevRank - cur.rank;
      } else {
        cur.rankDelta = null;
      }
    }
  }

  return {
    format,
    snapshotSeason,
    availableSeasons,
    completedSeasonsCount: enteredSeasons.length,
    minInningsRequired: minInnings,
    eligibilityConfigured: configured,
    eligibleRows,
    ineligibleRows,
    allRows: [...eligibleRows, ...ineligibleRows],
  };
}

function getBowlingEconomyPoints(
  runsConceded: number,
  ballsBowled: number,
  rules: BowlingRulesConfig
): number {
  if (!rules.configured || ballsBowled < rules.economyMinBalls || rules.economyTiers.length === 0) {
    return 0;
  }
  // Round to 2 decimal places so exact boundaries (e.g. 6.00 vs 6.01, 7.99 vs 8.00, 15.00 vs 15.01) never fall into gaps.
  const econ = Math.round(calculateEconomyRate(runsConceded, ballsBowled) * 100) / 100;
  for (const tier of rules.economyTiers) {
    const minOk = econ >= tier.minEconomy;
    const maxOk = tier.maxEconomy === null || econ <= tier.maxEconomy;
    if (minOk && maxOk) return tier.points;
  }
  return 0;
}

/** Calculates all bowling points for a single entry EXCLUDING economy rate points (economy is evaluated cumulatively over career). */
export function calculateBowlingEntryBasePoints(
  entry: BowlingSeasonEntry,
  rules: BowlingRulesConfig
): number | null {
  if (!rules.configured) return null;
  return (
    entry.wickets * rules.wicketPoint +
    entry.finalWickets * rules.finalWicketBonus +
    entry.maidens * rules.maidenPoint +
    (entry.hatTricks ?? 0) * rules.hatTrickPoint +
    entry.dotBalls * rules.dotBallPoint +
    entry.runsConceded * rules.runConcededPenalty +
    entry.wides * rules.widePenalty +
    entry.noBalls * rules.noBallPenalty +
    entry.count3W * rules.bonus3W +
    entry.count4W * rules.bonus4W +
    entry.count5W * rules.bonus5W +
    (entry.final3W ?? 0) * rules.final3WBonus +
    (entry.final4W ?? 0) * rules.final4WBonus +
    (entry.final5W ?? 0) * rules.final5WBonus
  );
}

/** Calculates standalone points for a single bowling entry (includes economy check on this entry's own overs). */
export function calculateBowlingEntryPoints(
  entry: BowlingSeasonEntry,
  rules: BowlingRulesConfig
): number | null {
  const base = calculateBowlingEntryBasePoints(entry, rules);
  if (base === null) return null;
  const balls = entry.ballsBowled > 0 ? entry.ballsBowled : oversToBalls(entry.overs);
  const econPts = getBowlingEconomyPoints(entry.runsConceded, balls, rules);
  return base + econPts;
}

export function calculateBowlingRankings(
  db: FCCDatabase,
  format: TournamentFormat,
  snapshotSeason: number | null = null,
  includeDelta = true
): BowlingRankingResult {
  const rules = getEffectiveBowlingRules(db);
  // Official FCC rule: Bowling minimum innings requirement strictly mirrors Batting Ranking eligibility.
  const eligibilityConfig = getEffectiveEligibilityRules(db).batting;
  const teamNames = getTeamNameMap(db);
  const teamColors = getTeamColorMap(db);
  const players = db.players ?? [];

  const allEntries = (db.bowlingEntries ?? []).filter((e) => e.format === format);
  const allParticipations = (db.playerParticipation ?? []).filter((p) => p.format === format);

  const unifiedSeasons = getUnifiedSeasonsForFormat(db, format);
  const availableSeasons = unifiedSeasons.map((s) => s.seasonNumber);

  const filteredEntries = allEntries.filter(
    (e) => snapshotSeason === null || e.seasonNumber <= snapshotSeason
  );
  const filteredParticipations = allParticipations.filter(
    (p) => snapshotSeason === null || p.seasonNumber <= snapshotSeason
  );

  // Determine the active season strictly from entered data up to the selected snapshot
  // (never require innings from future seasons without entered data)
  const enteredSeasons = Array.from(new Set(filteredEntries.map((e) => e.seasonNumber))).sort(
    (a, b) => a - b
  );
  const effectiveSeason =
    enteredSeasons.length > 0
      ? enteredSeasons[enteredSeasons.length - 1]
      : (snapshotSeason ?? 0);

  const { minInnings, configured: eligibilityConfigured } = resolveMinInningsRequirement(
    eligibilityConfig,
    effectiveSeason,
    format
  );
  const effectiveMinInnings = minInnings ?? 0;

  const entriesByPlayer = new Map<string, BowlingSeasonEntry[]>();
  for (const e of filteredEntries) {
    const list = entriesByPlayer.get(e.playerId) ?? [];
    list.push(e);
    entriesByPlayer.set(e.playerId, list);
  }

  const skippedSeasonsByPlayer = new Map<string, Set<number>>();
  for (const p of filteredParticipations) {
    if (p.status !== 'skipped') continue;
    const set = skippedSeasonsByPlayer.get(p.playerId) ?? new Set<number>();
    set.add(p.seasonNumber);
    skippedSeasonsByPlayer.set(p.playerId, set);
  }

  const allRows: BowlingPlayerRankingRow[] = [];

  for (const player of players) {
    const pEntries = (entriesByPlayer.get(player.id) ?? []).sort(
      (a, b) => a.seasonNumber - b.seasonNumber
    );
    if (pEntries.length === 0) continue;

    const firstSeason = pEntries[0].seasonNumber;
    const entryMapBySeason = new Map<number, BowlingSeasonEntry>();
    for (const e of pEntries) entryMapBySeason.set(e.seasonNumber, e);

    const skippedSet = new Set<number>();
    for (const sNum of skippedSeasonsByPlayer.get(player.id) ?? []) {
      if (sNum > firstSeason && !entryMapBySeason.has(sNum)) {
        skippedSet.add(sNum);
      }
    }

    const timelineSeasons = Array.from(
      new Set([...entryMapBySeason.keys(), ...skippedSet])
    ).sort((a, b) => a - b);

    let effectivePoints = 0;
    let rawEarnedPoints = 0;
    let totalSkipDeduction = 0;
    let totalMatches = 0;
    let totalInnings = 0;
    let totalBalls = 0;
    let totalRuns = 0;
    let totalWickets = 0;
    let totalMaidens = 0;
    let totalHatTricks = 0;
    let totalDotBalls = 0;
    let totalWides = 0;
    let totalNoBalls = 0;
    let total3W = 0;
    let total4W = 0;
    let total5W = 0;
    let totalFinal3W = 0;
    let totalFinal4W = 0;
    let totalFinal5W = 0;
    let totalFinalWickets = 0;
    let appliedEconPts = 0;
    let seasonsPlayed = 0;
    let seasonsSkipped = 0;
    let hadSkippedBefore = false;

    const seasonHistory: BowlingSeasonBreakdown[] = [];
    const participationHistory: PlayerParticipationHistoryRow[] = [];

    for (const sNum of timelineSeasons) {
      const entry = entryMapBySeason.get(sNum);
      if (entry) {
        const teamName = teamNames.get(entry.teamId) ?? 'Unknown Team';
        const balls = entry.ballsBowled > 0 ? entry.ballsBowled : oversToBalls(entry.overs);
        const econ = calculateEconomyRate(entry.runsConceded, balls);
        const entryBasePts = calculateBowlingEntryBasePoints(entry, rules);
        const prevBalance = effectivePoints;

        totalMatches += entry.matches;
        totalInnings += entry.innings;
        totalBalls += balls;
        totalRuns += entry.runsConceded;
        totalWickets += entry.wickets;
        totalMaidens += entry.maidens;
        totalHatTricks += entry.hatTricks ?? 0;
        totalDotBalls += entry.dotBalls;
        totalWides += entry.wides;
        totalNoBalls += entry.noBalls;
        total3W += entry.count3W;
        total4W += entry.count4W;
        total5W += entry.count5W;
        totalFinal3W += entry.final3W ?? 0;
        totalFinal4W += entry.final4W ?? 0;
        totalFinal5W += entry.final5W ?? 0;
        totalFinalWickets += entry.finalWickets;
        seasonsPlayed += 1;

        // Evaluate economy rate strictly on cumulative career overs & runs (minimum 3 overs = 18 balls).
        // Applying only the delta ensures career economy points are awarded once and never double-counted.
        let seasonTotalPts: number | null = null;
        if (entryBasePts !== null) {
          const nextCareerEconPts = getBowlingEconomyPoints(totalRuns, totalBalls, rules);
          const econDelta = nextCareerEconPts - appliedEconPts;
          appliedEconPts = nextCareerEconPts;
          seasonTotalPts = entryBasePts + econDelta;
          rawEarnedPoints += seasonTotalPts;
          effectivePoints += seasonTotalPts;
        }

        seasonHistory.push({
          entryId: entry.id,
          seasonNumber: sNum,
          teamId: entry.teamId,
          teamName,
          matches: entry.matches,
          innings: entry.innings,
          overs: entry.overs,
          ballsBowled: balls,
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
          economyRate: econ,
          totalPoints: seasonTotalPts,
          rating: seasonTotalPts !== null && entry.innings > 0 ? seasonTotalPts / entry.innings : null,
        });

        participationHistory.push({
          seasonNumber: sNum,
          label: `S-${sNum}`,
          status: hadSkippedBefore ? 'Returned' : 'Active',
          teamName,
          inningsInSeason: entry.innings,
          seasonEarned: seasonTotalPts,
          previousBalance: prevBalance,
          deduction: 0,
          effectiveBalance: effectivePoints,
        });
        hadSkippedBefore = false;
      } else if (skippedSet.has(sNum)) {
        const prevBalance = effectivePoints;
        let deduction = 0;
        if (rules.configured) {
          const decayRate = Math.min(1, Math.max(0, rules.skippedDecayRate));
          deduction = -(effectivePoints * decayRate);
          effectivePoints += deduction;
          totalSkipDeduction += deduction;
        }
        seasonsSkipped += 1;
        hadSkippedBefore = true;

        participationHistory.push({
          seasonNumber: sNum,
          label: `S-${sNum}`,
          status: 'Skipped',
          teamName: '—',
          inningsInSeason: 0,
          seasonEarned: null,
          previousBalance: prevBalance,
          deduction,
          effectiveBalance: effectivePoints,
        });
      }
    }

    const latestEntry = pEntries[pEntries.length - 1];
    const latestTeamName = teamNames.get(latestEntry.teamId) ?? 'Unknown Team';
    const latestTeamColor = teamColors.get(latestEntry.teamId) ?? null;
    const overallEconomy = calculateEconomyRate(totalRuns, totalBalls);
    const isEligible = !eligibilityConfigured ? true : totalInnings >= effectiveMinInnings;

    const sumWicketPoints = rules.configured ? totalWickets * rules.wicketPoint : null;
    const sumFinalWicketPoints = rules.configured ? totalFinalWickets * rules.finalWicketBonus : null;
    const sumMaidenPoints = rules.configured ? totalMaidens * rules.maidenPoint : null;
    const sumHatTrickPoints = rules.configured ? totalHatTricks * rules.hatTrickPoint : null;
    const sumDotBallPoints = rules.configured ? totalDotBalls * rules.dotBallPoint : null;
    const sumRunConcededPoints = rules.configured ? totalRuns * rules.runConcededPenalty : null;
    const sumWidePoints = rules.configured ? totalWides * rules.widePenalty : null;
    const sumNoBallPoints = rules.configured ? totalNoBalls * rules.noBallPenalty : null;
    const sum3WPoints = rules.configured ? total3W * rules.bonus3W : null;
    const sum4WPoints = rules.configured ? total4W * rules.bonus4W : null;
    const sum5WPoints = rules.configured ? total5W * rules.bonus5W : null;
    const sumFinal3WPoints = rules.configured ? totalFinal3W * rules.final3WBonus : null;
    const sumFinal4WPoints = rules.configured ? totalFinal4W * rules.final4WBonus : null;
    const sumFinal5WPoints = rules.configured ? totalFinal5W * rules.final5WBonus : null;
    const sumEconomyPoints = rules.configured ? appliedEconPts : null;

    const minOvers = rules.economyMinBalls / 6;
    const econQualified = totalBalls >= rules.economyMinBalls;
    const breakdown: PointBreakdownLine[] = rules.configured
      ? [
          { key: 'wkt', category: `Wickets (+${rules.wicketPoint})`, statistic: `${totalWickets}`, points: sumWicketPoints ?? 0 },
          {
            key: 'econ',
            category: 'Career Economy Rate',
            statistic: econQualified
              ? `${formatDecimal2(overallEconomy)} (${ballsToOversDisplay(totalBalls)} ov)`
              : `${ballsToOversDisplay(totalBalls)} ov (Min ${Number.isInteger(minOvers) ? minOvers : minOvers.toFixed(1)} ov)`,
            points: sumEconomyPoints ?? 0,
          },
          { key: '3w', category: `Normal 3W Haul (+${rules.bonus3W})`, statistic: `${total3W}`, points: sum3WPoints ?? 0 },
          { key: '4w', category: `Normal 4W Haul (+${rules.bonus4W})`, statistic: `${total4W}`, points: sum4WPoints ?? 0 },
          { key: '5w', category: `Normal 5W Haul (+${rules.bonus5W})`, statistic: `${total5W}`, points: sum5WPoints ?? 0 },
          { key: 'f3w', category: `Final 3W Haul (+${rules.final3WBonus})`, statistic: `${totalFinal3W}`, points: sumFinal3WPoints ?? 0 },
          { key: 'f4w', category: `Final 4W Haul (+${rules.final4WBonus})`, statistic: `${totalFinal4W}`, points: sumFinal4WPoints ?? 0 },
          { key: 'f5w', category: `Final 5W Haul (+${rules.final5WBonus})`, statistic: `${totalFinal5W}`, points: sumFinal5WPoints ?? 0 },
          { key: 'ht', category: `Hat-tricks (+${rules.hatTrickPoint})`, statistic: `${totalHatTricks}`, points: sumHatTrickPoints ?? 0 },
          { key: 'm', category: `Maiden Overs (+${rules.maidenPoint})`, statistic: `${totalMaidens}`, points: sumMaidenPoints ?? 0 },
          ...(rules.finalWicketBonus !== 0
            ? [{ key: 'fwkt', category: 'Final Wicket Bonus', statistic: `${totalFinalWickets}`, points: sumFinalWicketPoints ?? 0 }]
            : []),
          ...(rules.dotBallPoint !== 0
            ? [{ key: 'dots', category: 'Dot Balls', statistic: `${totalDotBalls}`, points: sumDotBallPoints ?? 0 }]
            : []),
          ...(rules.runConcededPenalty !== 0
            ? [{ key: 'runs', category: 'Runs Conceded', statistic: `${totalRuns}`, points: sumRunConcededPoints ?? 0 }]
            : []),
          ...(rules.widePenalty !== 0
            ? [{ key: 'wd', category: 'Wides', statistic: `${totalWides}`, points: sumWidePoints ?? 0 }]
            : []),
          ...(rules.noBallPenalty !== 0
            ? [{ key: 'nb', category: 'No Balls', statistic: `${totalNoBalls}`, points: sumNoBallPoints ?? 0 }]
            : []),
          {
            key: 'skip',
            category: `Season Skip Decay (-${Math.round(rules.skippedDecayRate * 100)}%)`,
            statistic: `${seasonsSkipped} skipped`,
            points: totalSkipDeduction,
          },
        ]
      : [];

    allRows.push({
      player,
      rank: null,
      isTied: false,
      rankDelta: null,
      isEligible,
      minInningsRequired: effectiveMinInnings,
      format,
      primaryTeamId: latestEntry.teamId,
      primaryTeamName: latestTeamName,
      latestTeamName,
      latestTeamColor,
      totalMatches,
      totalInnings,
      totalBallsBowled: totalBalls,
      totalOversDisplay: ballsToOversDisplay(totalBalls),
      totalRunsConceded: totalRuns,
      totalWickets,
      totalMaidens,
      totalDotBalls,
      totalWides,
      totalNoBalls,
      total3W,
      total4W,
      total5W,
      totalFinal3W,
      totalFinal4W,
      totalFinal5W,
      totalHatTricks,
      totalFinalWickets,
      overallEconomy,
      sumWicketPoints,
      sumFinalWicketPoints,
      sumMaidenPoints,
      sumHatTrickPoints,
      sumDotBallPoints,
      sumRunConcededPoints,
      sumWidePoints,
      sumNoBallPoints,
      sum3WPoints,
      sum4WPoints,
      sum5WPoints,
      sumFinal3WPoints,
      sumFinal4WPoints,
      sumFinal5WPoints,
      sumEconomyPoints,
      rawEarnedPoints: rules.configured ? rawEarnedPoints : null,
      totalSkipDeduction: rules.configured ? totalSkipDeduction : null,
      effectivePoints: rules.configured ? effectivePoints : null,
      rating: rules.configured && totalInnings > 0 ? effectivePoints / totalInnings : null,
      firstParticipationSeason: firstSeason,
      seasonsPlayed,
      seasonsSkipped,
      breakdown,
      seasonHistory,
      participationHistory,
    });
  }

  const sortRows = (list: BowlingPlayerRankingRow[]) =>
    list.sort((a, b) => {
      if (rules.configured) {
        const ra = a.rating ?? -999999;
        const rb = b.rating ?? -999999;
        if (rb !== ra) return rb - ra;
        const pa = a.effectivePoints ?? -999999;
        const pb = b.effectivePoints ?? -999999;
        if (pb !== pa) return pb - pa;
      }
      if (b.totalWickets !== a.totalWickets) return b.totalWickets - a.totalWickets;
      if (a.overallEconomy !== b.overallEconomy) return a.overallEconomy - b.overallEconomy;
      return a.player.name.localeCompare(b.player.name);
    });

  const eligibleRows = sortRows(allRows.filter((r) => r.isEligible));
  const ineligibleRows = sortRows(allRows.filter((r) => !r.isEligible));

  if (rules.configured) {
    for (let i = 0; i < eligibleRows.length; i++) {
      const cur = eligibleRows[i];
      if (i === 0) {
        cur.rank = 1;
        continue;
      }
      const prev = eligibleRows[i - 1];
      const isEqual =
        Math.round((cur.rating ?? 0) * 1e6) === Math.round((prev.rating ?? 0) * 1e6) &&
        Math.round((cur.effectivePoints ?? 0) * 1e6) === Math.round((prev.effectivePoints ?? 0) * 1e6) &&
        cur.totalInnings === prev.totalInnings;
      if (isEqual) {
        cur.rank = prev.rank;
        cur.isTied = true;
        prev.isTied = true;
      } else {
        cur.rank = i + 1;
      }
    }

    // Season-by-season rank movement (compare up to previous season vs current/selected season)
    if (includeDelta && enteredSeasons.length >= 2) {
      const prevSeason = enteredSeasons[enteredSeasons.length - 2];
      const prevResult = calculateBowlingRankings(db, format, prevSeason, false);
      const prevRankMap = new Map<string, number>();
      for (const pr of prevResult.eligibleRows) {
        if (pr.rank !== null) prevRankMap.set(pr.player.id, pr.rank);
      }
      for (const cur of eligibleRows) {
        const prevRank = prevRankMap.get(cur.player.id);
        if (prevRank !== undefined && cur.rank !== null) {
          cur.rankDelta = prevRank - cur.rank;
        } else {
          cur.rankDelta = null;
        }
      }
    }
  }

  return {
    format,
    snapshotSeason,
    availableSeasons,
    completedSeasonsCount: enteredSeasons.length,
    minInningsRequired: minInnings,
    eligibilityConfigured,
    rulesConfigured: rules.configured,
    eligibleRows,
    ineligibleRows,
    allRows: [...eligibleRows, ...ineligibleRows],
  };
}

/**
 * Official FCC All-rounder Ranking engine.
 * Strictly reuses existing Batting Rating and Bowling Rating:
 *   All-rounder Rating = Batting Rating × Bowling Rating
 * Supports both Career/Cumulative ('career', 'after_season') and Season-wise ('single_season') modes.
 */
export function calculateAllRounderRankings(
  db: FCCDatabase,
  format: TournamentFormat,
  selection: { mode: AllRounderSelectionMode; season: number | null } = {
    mode: 'career',
    season: null,
  },
  includeDelta = true
): AllRounderRankingResult {
  const { mode, season: selectedSeason } = selection;
  const players = db.players ?? [];
  const teamNames = getTeamNameMap(db);
  const teamColors = getTeamColorMap(db);
  const unifiedSeasons = getUnifiedSeasonsForFormat(db, format);
  const availableSeasons = unifiedSeasons.map((s) => s.seasonNumber);

  const batAllForFormat = (db.battingEntries ?? []).filter((e) => e.format === format);
  const bowlAllForFormat = (db.bowlingEntries ?? []).filter((e) => e.format === format);
  const bowlingRules = getEffectiveBowlingRules(db);
  const battingRules = getEffectiveBattingRules(db);
  const eligibilityConfig = getEffectiveEligibilityRules(db).batting;

  const allEnteredSeasons = Array.from(
    new Set([
      ...batAllForFormat.map((e) => e.seasonNumber),
      ...bowlAllForFormat.map((e) => e.seasonNumber),
    ])
  ).sort((a, b) => a - b);

  const qualified: AllRounderPlayerRankingRow[] = [];
  const excluded: AllRounderPlayerRankingRow[] = [];
  let minInningsRequired: number | null = null;
  let completedSeasonsCount = allEnteredSeasons.length;

  if (mode === 'single_season' && selectedSeason !== null) {
    completedSeasonsCount = 1;
    const { minInnings } = resolveMinInningsRequirement(
      eligibilityConfig,
      selectedSeason,
      format
    );
    const reqMin = minInnings ?? 0;
    minInningsRequired = reqMin;

    const batByPlayer = new Map<string, BattingSeasonEntry>();
    for (const e of batAllForFormat) {
      if (e.seasonNumber === selectedSeason) batByPlayer.set(e.playerId, e);
    }
    const bowlByPlayer = new Map<string, BowlingSeasonEntry>();
    for (const e of bowlAllForFormat) {
      if (e.seasonNumber === selectedSeason) bowlByPlayer.set(e.playerId, e);
    }

    for (const player of players) {
      const batEntry = batByPlayer.get(player.id);
      const bowlEntry = bowlByPlayer.get(player.id);
      if (!batEntry && !bowlEntry) continue;

      const latestTeamId = batEntry?.teamId ?? bowlEntry?.teamId ?? '';
      const latestTeamName = teamNames.get(latestTeamId) ?? 'Unknown Team';
      const latestTeamColor = teamColors.get(latestTeamId) ?? null;

      const batBd = batEntry
        ? calculateBattingEntryBreakdown(
            batEntry,
            battingRules,
            teamNames.get(batEntry.teamId) ?? 'Unknown Team'
          )
        : null;
      const batRating = batBd ? batBd.rating : null;
      const batPoints = batBd ? batBd.totalPoints : null;
      const batInnings = batEntry?.innings ?? 0;

      const bowlPoints = bowlEntry ? calculateBowlingEntryPoints(bowlEntry, bowlingRules) : null;
      const bowlInnings = bowlEntry?.innings ?? 0;
      const totalInnings = batInnings + bowlInnings;
      const bowlRating =
        bowlPoints !== null && bowlInnings > 0 ? bowlPoints / bowlInnings : null;

      const reasons: string[] = [];
      if (!batEntry) reasons.push('No batting record in season');
      else if (batRating === null || batRating <= 0)
        reasons.push('Batting rating ≤ 0');

      if (!bowlEntry) reasons.push('No bowling record in season');
      else if (!bowlingRules.configured) reasons.push('Bowling rules not configured');
      else if (bowlRating === null || bowlRating <= 0)
        reasons.push('Bowling rating ≤ 0');

      if (totalInnings < reqMin) {
        reasons.push(`Total innings ${totalInnings}/${reqMin} (${batInnings} bat + ${bowlInnings} bowl)`);
      }

      const isQualified = reasons.length === 0 && batRating !== null && bowlRating !== null;
      const allRounderRating =
        isQualified && batRating !== null && bowlRating !== null
          ? batRating * bowlRating
          : null;

      const row: AllRounderPlayerRankingRow = {
        player,
        rank: null,
        isTied: false,
        rankDelta: null,
        format,
        battingRating: batRating,
        bowlingRating: bowlRating,
        allRounderRating,
        battingEffectivePoints: batPoints,
        bowlingEffectivePoints: bowlPoints,
        battingInnings: batInnings,
        bowlingInnings: bowlInnings,
        totalInnings,
        minInningsRequired: reqMin,
        battingMinInnings: reqMin,
        bowlingMinInnings: reqMin,
        latestTeamName,
        latestTeamColor,
        isQualified,
        exclusionReason: isQualified ? null : reasons.join(' · '),
      };

      if (isQualified) qualified.push(row);
      else excluded.push(row);
    }
  } else {
    const snapshotSeason = mode === 'after_season' ? selectedSeason : null;
    const batResult = calculateBattingRankings(db, format, snapshotSeason, false);
    const bowlResult = calculateBowlingRankings(db, format, snapshotSeason, false);

    const seasonsUpToSnapshot = allEnteredSeasons.filter(
      (s) => snapshotSeason === null || s <= snapshotSeason
    );
    completedSeasonsCount = seasonsUpToSnapshot.length;
    const effectiveSeason =
      seasonsUpToSnapshot.length > 0
        ? seasonsUpToSnapshot[seasonsUpToSnapshot.length - 1]
        : (snapshotSeason ?? 0);
    const { minInnings: resolvedMin } = resolveMinInningsRequirement(
      eligibilityConfig,
      effectiveSeason,
      format
    );
    const reqMin = resolvedMin ?? 0;
    minInningsRequired = resolvedMin;

    const batMap = new Map<string, BattingPlayerRankingRow>();
    for (const r of batResult.allRows) batMap.set(r.player.id, r);
    const bowlMap = new Map<string, BowlingPlayerRankingRow>();
    for (const r of bowlResult.allRows) bowlMap.set(r.player.id, r);

    for (const player of players) {
      const batRow = batMap.get(player.id);
      const bowlRow = bowlMap.get(player.id);
      if (!batRow && !bowlRow) continue;

      const batLastSeason =
        batRow && batRow.seasonHistory.length > 0
          ? batRow.seasonHistory[batRow.seasonHistory.length - 1].seasonNumber
          : -1;
      const bowlLastSeason =
        bowlRow && bowlRow.seasonHistory.length > 0
          ? bowlRow.seasonHistory[bowlRow.seasonHistory.length - 1].seasonNumber
          : -1;

      const latestSource =
        batLastSeason >= bowlLastSeason && batRow ? batRow : (bowlRow ?? batRow!);
      const latestTeamName = latestSource.latestTeamName;
      const latestTeamColor = latestSource.latestTeamColor;

      const batRating = batRow ? batRow.rating : null;
      const bowlRating = bowlRow ? bowlRow.rating : null;
      const batInnings = batRow?.totalInnings ?? 0;
      const bowlInnings = bowlRow?.totalInnings ?? 0;
      const totalInnings = batInnings + bowlInnings;
      const batMin = batRow?.minInningsRequired ?? batResult.minInningsRequired ?? 0;
      const bowlMin = bowlRow?.minInningsRequired ?? bowlResult.minInningsRequired ?? 0;

      const reasons: string[] = [];
      if (!batRow) reasons.push('Missing Batting Rating');
      else if (batRow.rating <= 0) reasons.push('Batting rating ≤ 0');

      if (!bowlRow) reasons.push('Missing Bowling Rating');
      else if (!bowlResult.rulesConfigured) reasons.push('Bowling rules not configured');
      else if (bowlRow.rating === null || bowlRow.rating <= 0)
        reasons.push('Bowling rating ≤ 0');

      if (totalInnings < reqMin) {
        reasons.push(`Total innings ${totalInnings}/${reqMin} (${batInnings} bat + ${bowlInnings} bowl)`);
      }

      const isQualified = reasons.length === 0 && batRating !== null && bowlRating !== null;
      const allRounderRating =
        isQualified && batRating !== null && bowlRating !== null
          ? batRating * bowlRating
          : null;

      const row: AllRounderPlayerRankingRow = {
        player,
        rank: null,
        isTied: false,
        rankDelta: null,
        format,
        battingRating: batRating,
        bowlingRating: bowlRating,
        allRounderRating,
        battingEffectivePoints: batRow ? batRow.effectivePoints : null,
        bowlingEffectivePoints: bowlRow ? bowlRow.effectivePoints : null,
        battingInnings: batInnings,
        bowlingInnings: bowlInnings,
        totalInnings,
        minInningsRequired: reqMin,
        battingMinInnings: batMin,
        bowlingMinInnings: bowlMin,
        latestTeamName,
        latestTeamColor,
        isQualified,
        exclusionReason: isQualified ? null : reasons.join(' · '),
      };

      if (isQualified) qualified.push(row);
      else excluded.push(row);
    }
  }

  // Deterministic descending sort by All-rounder Rating with consistent tie-breakers
  qualified.sort((a, b) => {
    const arDiff =
      Math.round((b.allRounderRating ?? -999999) * 1e6) -
      Math.round((a.allRounderRating ?? -999999) * 1e6);
    if (arDiff !== 0) return arDiff;

    const sumRatingA = (a.battingRating ?? 0) + (a.bowlingRating ?? 0);
    const sumRatingB = (b.battingRating ?? 0) + (b.bowlingRating ?? 0);
    const sumRatingDiff = Math.round(sumRatingB * 1e6) - Math.round(sumRatingA * 1e6);
    if (sumRatingDiff !== 0) return sumRatingDiff;

    const sumPtsA = (a.battingEffectivePoints ?? 0) + (a.bowlingEffectivePoints ?? 0);
    const sumPtsB = (b.battingEffectivePoints ?? 0) + (b.bowlingEffectivePoints ?? 0);
    const sumPtsDiff = Math.round(sumPtsB * 1e6) - Math.round(sumPtsA * 1e6);
    if (sumPtsDiff !== 0) return sumPtsDiff;

    return a.player.name.localeCompare(b.player.name);
  });

  // Sort excluded players nicely (those with partial computed values first, then alphabetical)
  excluded.sort((a, b) => {
    const hasBothA = a.battingRating !== null && a.bowlingRating !== null ? 1 : 0;
    const hasBothB = b.battingRating !== null && b.bowlingRating !== null ? 1 : 0;
    if (hasBothB !== hasBothA) return hasBothB - hasBothA;
    const prodA =
      a.battingRating !== null && a.bowlingRating !== null
        ? a.battingRating * a.bowlingRating
        : -999999;
    const prodB =
      b.battingRating !== null && b.bowlingRating !== null
        ? b.battingRating * b.bowlingRating
        : -999999;
    if (prodB !== prodA) return prodB - prodA;
    return a.player.name.localeCompare(b.player.name);
  });

  // Competition ranking (1, 1, 3) when all numeric tie-breakers are identical
  for (let i = 0; i < qualified.length; i++) {
    const cur = qualified[i];
    if (i === 0) {
      cur.rank = 1;
      continue;
    }
    const prev = qualified[i - 1];
    const isEqual =
      Math.round((cur.allRounderRating ?? 0) * 1e6) ===
        Math.round((prev.allRounderRating ?? 0) * 1e6) &&
      Math.round(((cur.battingRating ?? 0) + (cur.bowlingRating ?? 0)) * 1e6) ===
        Math.round(((prev.battingRating ?? 0) + (prev.bowlingRating ?? 0)) * 1e6) &&
      Math.round(((cur.battingEffectivePoints ?? 0) + (cur.bowlingEffectivePoints ?? 0)) * 1e6) ===
        Math.round(((prev.battingEffectivePoints ?? 0) + (prev.bowlingEffectivePoints ?? 0)) * 1e6);
    if (isEqual) {
      cur.rank = prev.rank;
      cur.isTied = true;
      prev.isTied = true;
    } else {
      cur.rank = i + 1;
    }
  }

  // Movement (rankDelta) compared against previous season
  if (includeDelta && qualified.length > 0) {
    let prevSelection: { mode: AllRounderSelectionMode; season: number | null } | null = null;

    if (mode === 'single_season' && selectedSeason !== null) {
      const prevSeasons = allEnteredSeasons.filter((s) => s < selectedSeason);
      if (prevSeasons.length > 0) {
        prevSelection = {
          mode: 'single_season',
          season: prevSeasons[prevSeasons.length - 1],
        };
      }
    } else {
      const snapshotSeason = mode === 'after_season' ? selectedSeason : null;
      const seasonsUpToSnapshot = allEnteredSeasons.filter(
        (s) => snapshotSeason === null || s <= snapshotSeason
      );
      if (seasonsUpToSnapshot.length >= 2) {
        prevSelection = {
          mode: 'after_season',
          season: seasonsUpToSnapshot[seasonsUpToSnapshot.length - 2],
        };
      }
    }

    if (prevSelection) {
      const prevResult = calculateAllRounderRankings(db, format, prevSelection, false);
      const prevRankMap = new Map<string, number>();
      for (const pr of prevResult.eligibleRows) {
        if (pr.rank !== null) prevRankMap.set(pr.player.id, pr.rank);
      }
      for (const cur of qualified) {
        const prevRank = prevRankMap.get(cur.player.id);
        if (prevRank !== undefined && cur.rank !== null) {
          cur.rankDelta = prevRank - cur.rank;
        } else {
          cur.rankDelta = null;
        }
      }
    }
  }

  return {
    format,
    mode,
    selectedSeason: mode === 'career' ? null : selectedSeason,
    availableSeasons,
    completedSeasonsCount,
    minInningsRequired,
    bowlingRulesConfigured: bowlingRules.configured,
    eligibleRows: qualified,
    excludedRows: excluded,
    allRows: [...qualified, ...excluded],
  };
}

/** Upserts a managed season record without duplicating seasonNumber+format. */
export function upsertManagedSeason(
  db: FCCDatabase,
  season: ManagedSeason
): FCCDatabase {
  const existing = db.seasonMetadata ?? [];
  const filtered = existing.filter(
    (s) => !(s.seasonNumber === season.seasonNumber && s.format === season.format)
  );
  return {
    ...db,
    seasonMetadata: [...filtered, season].sort((a, b) => a.seasonNumber - b.seasonNumber),
  };
}
