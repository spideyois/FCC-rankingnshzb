import {
  FCCDatabase,
  RankingFormat,
  TeamRankingStats,
  TournamentFormat,
} from '../types/fcc';
import {
  AllRounderPlayerRankingRow,
  BattingPlayerRankingRow,
  BowlingPlayerRankingRow,
} from '../types/players';
import {
  ballsToOversDisplay,
  calculateBowlingRankings,
  calculateBattingRankings,
  calculateEconomyRate,
  calculateStrikeRate,
  formatDecimal2,
  getEffectiveBattingRules,
  getEffectiveBowlingRules,
  oversToBalls,
} from './playerRankingEngine';
import { formatRating, formatSignedPoints } from './rankingEngine';

export interface StatCategoryOption {
  id: string;
  label: string;
  group: string;
  description: string;
  isOfficialDefault?: boolean;
  headingLabel?: string;
}

const HEADING_OVERRIDES: Record<string, string> = {
  best_combined_performance: 'BEST COMBINED PERFORMANCE',
  best_single_tournament_allrounder: 'BEST SINGLE TOURNAMENT AR',
  highest_combined_rating: 'HIGHEST ALL-ROUNDER RATING',
  most_wickets_single_tournament: 'MOST WICKETS IN A TOURNAMENT',
  most_runs_single_tournament: 'MOST RUNS IN A TOURNAMENT',
  most_potm_awards: 'MOST POTM AWARDS',
  most_tournament_appearances: 'MOST APPEARANCES',
  best_avg_team_performance: 'BEST AVG TEAM PERFORMANCE',
  best_overall_team_performance: 'BEST OVERALL TEAM PERFORMANCE',
  most_consecutive_50s: 'MOST CONSECUTIVE 50+ SCORES',
};

export function getStatCategoryHeading(
  officialHeading: string,
  option: StatCategoryOption | undefined
): string {
  if (!option || option.isOfficialDefault) {
    return officialHeading.toUpperCase();
  }
  if (option.headingLabel) {
    return option.headingLabel.toUpperCase();
  }
  if (HEADING_OVERRIDES[option.id]) {
    return HEADING_OVERRIDES[option.id];
  }
  return option.label.toUpperCase();
}

export interface StatRecordRow {
  entityId: string;
  entityName: string;
  entityShortCode?: string;
  subtitle?: string;
  colorHex: string;
  rank: number;
  isTied: boolean;
  primaryValueDisplay: string;
  primaryNumeric: number;
  extraValues: string[];
  teamObj?: TeamRankingStats['team'];
}

export interface StatRecordResult {
  categoryId: string;
  title: string;
  group: string;
  primaryHeader: string;
  extraHeaders: string[];
  description: string;
  requirementNote?: string;
  unavailableReason?: string;
  rows: StatRecordRow[];
}

/* ============================================================================
   1. FCC TEAM RANKING — CATEGORY DEFINITIONS
============================================================================ */
export type TeamStatCategoryId =
  | 'official_ranking'
  // Championship Records
  | 'most_championships'
  | 'most_runner_ups'
  | 'most_finals_reached'
  | 'most_tournament_appearances'
  // Match Records
  | 'most_wins'
  | 'most_losses'
  | 'most_matches_played'
  | 'highest_win_percentage'
  | 'most_consecutive_wins'
  | 'most_consecutive_losses'
  // Performance Records
  | 'highest_total_runs'
  | 'lowest_total_runs'
  | 'highest_team_score'
  | 'lowest_team_score'
  | 'best_avg_team_performance'
  // Other Records
  | 'most_potm_awards'
  | 'most_individual_awards'
  | 'best_overall_team_performance';

export const TEAM_STAT_CATEGORIES: StatCategoryOption[] = [
  {
    id: 'official_ranking',
    label: 'Official FCC Team Ranking',
    group: 'Official Ranking',
    description: 'Points, matches & official rating table',
    isOfficialDefault: true,
  },
  // Championship Records
  { id: 'most_championships', label: 'Most Championships', group: 'Championship Records', description: 'Total tournament titles won' },
  { id: 'most_runner_ups', label: 'Most Runner-ups', group: 'Championship Records', description: 'Total runner-up finishes' },
  { id: 'most_finals_reached', label: 'Most Finals Reached', group: 'Championship Records', description: 'Championships + runner-up finishes' },
  { id: 'most_tournament_appearances', label: 'Most Tournament Appearances', group: 'Championship Records', description: 'Total seasons participated' },
  // Match Records
  { id: 'most_wins', label: 'Most Wins', group: 'Match Records', description: 'Total group & knockout wins' },
  { id: 'most_losses', label: 'Most Losses', group: 'Match Records', description: 'Total group & knockout losses' },
  { id: 'most_matches_played', label: 'Most Matches Played', group: 'Match Records', description: 'Total official matches played' },
  { id: 'highest_win_percentage', label: 'Highest Win Percentage', group: 'Match Records', description: 'Wins ÷ matches played (min 1 match)' },
  { id: 'most_consecutive_wins', label: 'Most Consecutive Wins', group: 'Match Records', description: 'Longest winning streak or 3-win streaks' },
  { id: 'most_consecutive_losses', label: 'Most Consecutive Losses', group: 'Match Records', description: 'Longest losing streak or 3-loss streaks' },
  // Performance Records
  { id: 'highest_total_runs', label: 'Highest Total Runs Scored', group: 'Performance Records', description: 'Cumulative recorded runs by team batters' },
  { id: 'lowest_total_runs', label: 'Lowest Total Runs Scored', group: 'Performance Records', description: 'Lowest cumulative recorded team runs' },
  { id: 'highest_team_score', label: 'Highest Team Score', group: 'Performance Records', description: 'Single-innings team total (match scores)' },
  { id: 'lowest_team_score', label: 'Lowest Team Score', group: 'Performance Records', description: 'Lowest single-innings team total' },
  { id: 'best_avg_team_performance', label: 'Best Average Team Performance', group: 'Performance Records', description: 'FCC Rating (Points ÷ Matches Played)' },
  // Other Records
  { id: 'most_potm_awards', label: 'Most Player of the Match Awards', group: 'Other Records', description: 'Individual match POTM honours' },
  { id: 'most_individual_awards', label: 'Most Individual Awards', group: 'Other Records', description: 'Recorded tournament individual awards' },
  { id: 'best_overall_team_performance', label: 'Best Overall Team Performance', group: 'Other Records', description: 'Total net FCC ranking points' },
];

/* ============================================================================
   2. FCC BATTING RANKING — CATEGORY DEFINITIONS
============================================================================ */
export type BattingStatCategoryId =
  | 'official_ranking'
  // Batting Performance
  | 'most_career_runs'
  | 'highest_batting_average'
  | 'highest_strike_rate'
  | 'most_50s'
  | 'most_100s'
  | 'highest_individual_score'
  | 'most_boundaries'
  | 'most_sixes'
  | 'most_fours'
  // Consistency & Performance
  | 'most_innings_played'
  | 'most_not_outs'
  | 'most_consecutive_50s'
  | 'most_runs_single_tournament'
  | 'best_batting_performance';

export const BATTING_STAT_CATEGORIES: StatCategoryOption[] = [
  {
    id: 'official_ranking',
    label: 'Official FCC Batting Ranking',
    group: 'Official Ranking',
    description: 'Run points, milestones, SR & ratings',
    isOfficialDefault: true,
  },
  // Batting Performance
  { id: 'most_career_runs', label: 'Most Career Runs', group: 'Batting Performance', description: 'Cumulative runs scored' },
  { id: 'highest_batting_average', label: 'Highest Batting Average', group: 'Batting Performance', description: 'Runs ÷ dismissals (min 3 innings)' },
  { id: 'highest_strike_rate', label: 'Highest Strike Rate', group: 'Batting Performance', description: 'Runs per 100 balls faced' },
  { id: 'most_50s', label: 'Most 50s', group: 'Batting Performance', description: 'Half-centuries (regular + final 50–69)' },
  { id: 'most_100s', label: 'Most 100s', group: 'Batting Performance', description: 'Centuries (regular + final 100+)' },
  { id: 'highest_individual_score', label: 'Highest Individual Score', group: 'Batting Performance', description: 'Top single-innings score' },
  { id: 'most_boundaries', label: 'Most Boundaries', group: 'Batting Performance', description: 'Combined fours & sixes' },
  { id: 'most_sixes', label: 'Most Sixes', group: 'Batting Performance', description: 'Career maximums hit' },
  { id: 'most_fours', label: 'Most Fours', group: 'Batting Performance', description: 'Career boundaries (4s)' },
  // Consistency & Performance
  { id: 'most_innings_played', label: 'Most Innings Played', group: 'Consistency & Performance', description: 'Total batting innings recorded' },
  { id: 'most_not_outs', label: 'Most Not Outs', group: 'Consistency & Performance', description: 'Total unbeaten innings' },
  { id: 'most_consecutive_50s', label: 'Most Consecutive 50+ Scores', group: 'Consistency & Performance', description: 'Consecutive innings with 50+' },
  { id: 'most_runs_single_tournament', label: 'Most Runs in a Single Tournament', group: 'Consistency & Performance', description: 'Highest single-season run tally' },
  { id: 'best_batting_performance', label: 'Best Batting Performance', group: 'Consistency & Performance', description: 'Top single-season FCC batting rating' },
];

/* ============================================================================
   3. FCC BOWLING RANKING — CATEGORY DEFINITIONS
============================================================================ */
export type BowlingStatCategoryId =
  | 'official_ranking'
  // Bowling Performance
  | 'most_career_wickets'
  | 'best_bowling_figures'
  | 'best_bowling_average'
  | 'best_economy_rate'
  | 'best_bowling_strike_rate'
  | 'most_five_wicket_hauls'
  | 'most_four_wicket_hauls'
  // Consistency & Performance
  | 'most_innings_bowled'
  | 'most_overs_bowled'
  | 'most_maiden_overs'
  | 'most_runs_conceded'
  | 'most_wickets_single_tournament'
  | 'best_bowling_performance';

export const BOWLING_STAT_CATEGORIES: StatCategoryOption[] = [
  {
    id: 'official_ranking',
    label: 'Official FCC Bowling Ranking',
    group: 'Official Ranking',
    description: 'Wickets, economy & career ratings',
    isOfficialDefault: true,
  },
  // Bowling Performance
  { id: 'most_career_wickets', label: 'Most Career Wickets', group: 'Bowling Performance', description: 'Cumulative wickets taken' },
  { id: 'best_bowling_figures', label: 'Best Bowling Figures', group: 'Bowling Performance', description: 'Best single-innings match figures' },
  { id: 'best_bowling_average', label: 'Best Bowling Average', group: 'Bowling Performance', description: 'Runs conceded per wicket' },
  { id: 'best_economy_rate', label: 'Best Economy Rate', group: 'Bowling Performance', description: 'Runs conceded per over' },
  { id: 'best_bowling_strike_rate', label: 'Best Bowling Strike Rate', group: 'Bowling Performance', description: 'Balls bowled per wicket' },
  { id: 'most_five_wicket_hauls', label: 'Most Five-Wicket Hauls', group: 'Bowling Performance', description: '5W hauls (regular + final)' },
  { id: 'most_four_wicket_hauls', label: 'Most Four-Wicket Hauls', group: 'Bowling Performance', description: '4W hauls (regular + final)' },
  // Consistency & Performance
  { id: 'most_innings_bowled', label: 'Most Innings Bowled', group: 'Consistency & Performance', description: 'Total bowling innings recorded' },
  { id: 'most_overs_bowled', label: 'Most Overs Bowled', group: 'Consistency & Performance', description: 'Total overs bowled' },
  { id: 'most_maiden_overs', label: 'Most Maiden Overs', group: 'Consistency & Performance', description: 'Total maiden overs bowled' },
  { id: 'most_runs_conceded', label: 'Most Runs Conceded', group: 'Consistency & Performance', description: 'Cumulative runs conceded' },
  { id: 'most_wickets_single_tournament', label: 'Most Wickets in a Single Tournament', group: 'Consistency & Performance', description: 'Highest single-season wicket tally' },
  { id: 'best_bowling_performance', label: 'Best Bowling Performance', group: 'Consistency & Performance', description: 'Top single-season FCC bowling rating' },
];

/* ============================================================================
   4. FCC ALL-ROUNDER RANKING — CATEGORY DEFINITIONS
============================================================================ */
export type AllRounderStatCategoryId =
  | 'official_ranking'
  | 'most_career_runs'
  | 'most_career_wickets'
  | 'most_50s'
  | 'most_five_wicket_hauls'
  | 'best_combined_performance'
  | 'most_allrounder_awards'
  | 'highest_combined_rating'
  | 'most_consistent_allrounder'
  | 'best_single_tournament_allrounder';

export const ALLROUNDER_STAT_CATEGORIES: StatCategoryOption[] = [
  {
    id: 'official_ranking',
    label: 'Official FCC All-Rounder Ranking',
    group: 'Official Ranking',
    description: 'Batting Rating × Bowling Rating (combined innings)',
    isOfficialDefault: true,
  },
  { id: 'most_career_runs', label: 'Most Career Runs', group: 'Batting & Bowling Totals', description: 'Runs by players with bat & bowl records' },
  { id: 'most_career_wickets', label: 'Most Career Wickets', group: 'Batting & Bowling Totals', description: 'Wickets by players with bat & bowl records' },
  { id: 'most_50s', label: 'Most 50s', group: 'Milestones', description: 'Half-centuries by all-rounders' },
  { id: 'most_five_wicket_hauls', label: 'Most Five-Wicket Hauls', group: 'Milestones', description: '5W hauls by all-rounders' },
  { id: 'best_combined_performance', label: 'Best Combined Batting & Bowling Performance', group: 'Combined Performance', description: 'Existing Batting + Bowling Effective Points' },
  { id: 'most_allrounder_awards', label: 'Most All-Rounder Awards', group: 'Combined Performance', description: 'Recorded all-rounder honours' },
  { id: 'highest_combined_rating', label: 'Highest Combined All-Rounder Rating', group: 'Combined Performance', description: 'Batting Rating × Bowling Rating (qualified)' },
  { id: 'most_consistent_allrounder', label: 'Most Consistent All-Rounder', group: 'Consistency', description: 'Seasons with both batting & bowling innings' },
  { id: 'best_single_tournament_allrounder', label: 'Best Single Tournament All-Rounder Performance', group: 'Consistency', description: 'Highest single-season Bat × Bowl rating' },
];

/* ============================================================================
   RANK ASSIGNMENT HELPER (handles ties consistently)
============================================================================ */
function assignStatRanks(
  items: Omit<StatRecordRow, 'rank' | 'isTied'>[],
  direction: 'desc' | 'asc',
  secondaryTieBreaker?: (a: Omit<StatRecordRow, 'rank' | 'isTied'>, b: Omit<StatRecordRow, 'rank' | 'isTied'>) => number
): StatRecordRow[] {
  const sorted = [...items].sort((a, b) => {
    const diff =
      direction === 'desc'
        ? b.primaryNumeric - a.primaryNumeric
        : a.primaryNumeric - b.primaryNumeric;
    if (Math.abs(diff) > 1e-9) return diff;
    if (secondaryTieBreaker) {
      const tb = secondaryTieBreaker(a, b);
      if (tb !== 0) return tb;
    }
    return a.entityName.localeCompare(b.entityName);
  });

  const valueCounts = new Map<string, number>();
  for (const row of sorted) {
    const key = row.primaryNumeric.toFixed(6);
    valueCounts.set(key, (valueCounts.get(key) ?? 0) + 1);
  }

  let currentRank = 1;
  return sorted.map((row, idx) => {
    if (idx > 0 && Math.abs(row.primaryNumeric - sorted[idx - 1].primaryNumeric) > 1e-9) {
      currentRank = idx + 1;
    }
    const key = row.primaryNumeric.toFixed(6);
    return {
      ...row,
      rank: currentRank,
      isTied: (valueCounts.get(key) ?? 0) > 1,
    };
  });
}

function computeMaxTeamStreakFromMatches(
  db: FCCDatabase,
  teamId: string,
  format: RankingFormat,
  cutoffSeason: number | null,
  target: 'win' | 'loss'
): { maxStreak: number; matchesChecked: number } {
  const allowedTourIds = new Set(
    db.tournaments
      .filter(
        (t) =>
          (format === 'COMBINED' || t.format === format) &&
          (cutoffSeason === null || t.seasonNumber <= cutoffSeason)
      )
      .map((t) => t.id)
  );
  const teamMatches = db.matches
    .filter(
      (m) =>
        allowedTourIds.has(m.tournamentId) &&
        (m.teamAId === teamId || m.teamBId === teamId)
    )
    .sort((a, b) => {
      const d = a.date.localeCompare(b.date);
      if (d !== 0) return d;
      return a.matchNumber - b.matchNumber;
    });

  let maxStreak = 0;
  let cur = 0;
  for (const m of teamMatches) {
    const isTeamA = m.teamAId === teamId;
    const isWin =
      (isTeamA && m.outcome === 'teamA') || (!isTeamA && m.outcome === 'teamB');
    const isLoss =
      (isTeamA && m.outcome === 'teamB') || (!isTeamA && m.outcome === 'teamA');
    if ((target === 'win' && isWin) || (target === 'loss' && isLoss)) {
      cur++;
      if (cur > maxStreak) maxStreak = cur;
    } else {
      cur = 0;
    }
  }
  return { maxStreak, matchesChecked: teamMatches.length };
}

/* ============================================================================
   1. CALCULATE TEAM STAT CATEGORY
============================================================================ */
export function calculateTeamStatCategory(
  categoryId: Exclude<TeamStatCategoryId, 'official_ranking'>,
  db: FCCDatabase,
  rows: TeamRankingStats[],
  format: RankingFormat,
  snapshotSeason: number | null
): StatRecordResult {
  const meta = TEAM_STAT_CATEGORIES.find((c) => c.id === categoryId)!;
  const base = {
    categoryId,
    title: meta.label,
    group: meta.group,
    description: meta.description,
  };

  if (categoryId === 'highest_team_score' || categoryId === 'lowest_team_score') {
    return {
      ...base,
      primaryHeader: 'Score',
      extraHeaders: ['Matches'],
      unavailableReason:
        'Single-match team innings scores are not stored in the current match records. No values are invented or estimated.',
      rows: [],
    };
  }

  if (categoryId === 'most_potm_awards') {
    return {
      ...base,
      primaryHeader: 'POTM',
      extraHeaders: ['Matches'],
      unavailableReason:
        'Player of the Match (POTM) awards are not recorded in the current match data. No values are invented or estimated.',
      rows: [],
    };
  }

  if (categoryId === 'most_individual_awards') {
    return {
      ...base,
      primaryHeader: 'Awards',
      extraHeaders: ['Matches'],
      unavailableReason:
        'Individual tournament award records are not stored in the current database. No values are invented or estimated.',
      rows: [],
    };
  }

  if (categoryId === 'highest_total_runs' || categoryId === 'lowest_total_runs') {
    const entries = (db.battingEntries ?? []).filter(
      (e) =>
        (format === 'COMBINED' || e.format === format) &&
        (snapshotSeason === null || e.seasonNumber <= snapshotSeason)
    );
    if (entries.length === 0) {
      return {
        ...base,
        primaryHeader: 'Runs',
        extraHeaders: ['Innings', 'Batters'],
        unavailableReason:
          'No batting run entries are recorded for this format/season yet, so team run totals cannot be calculated.',
        rows: [],
      };
    }

    const teamMap = new Map<string, { runs: number; innings: number; players: Set<string> }>();
    for (const e of entries) {
      const prev = teamMap.get(e.teamId) ?? { runs: 0, innings: 0, players: new Set() };
      prev.runs += e.runs;
      prev.innings += e.innings;
      prev.players.add(e.playerId);
      teamMap.set(e.teamId, prev);
    }

    const raw = rows
      .filter((r) => teamMap.has(r.team.id))
      .map((r) => {
        const s = teamMap.get(r.team.id)!;
        return {
          entityId: r.team.id,
          entityName: r.team.name,
          entityShortCode: r.team.shortCode,
          colorHex: r.team.primaryColor || '#D4AF37',
          primaryNumeric: s.runs,
          primaryValueDisplay: String(s.runs),
          extraValues: [String(s.innings), String(s.players.size)],
          teamObj: r.team,
        };
      });

    return {
      ...base,
      primaryHeader: 'Runs',
      extraHeaders: ['Innings', 'Batters'],
      requirementNote: 'Calculated from actual recorded player batting entries grouped by team.',
      rows: assignStatRanks(raw, categoryId === 'highest_total_runs' ? 'desc' : 'asc'),
    };
  }

  if (categoryId === 'most_consecutive_wins' || categoryId === 'most_consecutive_losses') {
    const target = categoryId === 'most_consecutive_wins' ? 'win' : 'loss';
    const matchResults = rows.map((r) => ({
      row: r,
      streakInfo: computeMaxTeamStreakFromMatches(db, r.team.id, format, snapshotSeason, target),
    }));
    const hasMatchRecords = matchResults.some((m) => m.streakInfo.matchesChecked > 0);

    if (hasMatchRecords) {
      const raw = matchResults
        .filter((m) => m.streakInfo.matchesChecked > 0)
        .map((m) => ({
          entityId: m.row.team.id,
          entityName: m.row.team.name,
          entityShortCode: m.row.team.shortCode,
          colorHex: m.row.team.primaryColor || '#D4AF37',
          primaryNumeric: m.streakInfo.maxStreak,
          primaryValueDisplay: String(m.streakInfo.maxStreak),
          extraValues: [
            String(m.row.played),
            String(target === 'win' ? m.row.streak3Wins : m.row.streak3Losses),
          ],
          teamObj: m.row.team,
        }));
      return {
        ...base,
        primaryHeader: 'Max Streak',
        extraHeaders: ['Matches', target === 'win' ? '3W Bonuses' : '3L Streaks'],
        requirementNote: 'Longest consecutive sequence calculated from recorded match results.',
        rows: assignStatRanks(raw, 'desc'),
      };
    }

    // Fallback strictly to real recorded 3-match streak bonus/penalty counts
    const raw = rows.map((r) => {
      const count = target === 'win' ? r.streak3Wins : r.streak3Losses;
      return {
        entityId: r.team.id,
        entityName: r.team.name,
        entityShortCode: r.team.shortCode,
        colorHex: r.team.primaryColor || '#D4AF37',
        primaryNumeric: count,
        primaryValueDisplay: String(count),
        extraValues: [String(r.played), String(target === 'win' ? r.won : r.lost)],
        teamObj: r.team,
      };
    });
    return {
      ...base,
      primaryHeader: target === 'win' ? '3W Streaks' : '3L Streaks',
      extraHeaders: ['Matches', target === 'win' ? 'Wins' : 'Losses'],
      requirementNote:
        'Individual match sequence data is unavailable; ranked using recorded 3-match streak counts.',
      rows: assignStatRanks(raw, 'desc'),
    };
  }

  // Standard direct fields on TeamRankingStats
  const buildFromRows = (
    primaryHeader: string,
    extraHeaders: string[],
    filterFn: (r: TeamRankingStats) => boolean,
    mapper: (r: TeamRankingStats) => { num: number; display: string; extras: string[] },
    requirementNote?: string
  ): StatRecordResult => {
    const raw = rows.filter(filterFn).map((r) => {
      const m = mapper(r);
      return {
        entityId: r.team.id,
        entityName: r.team.name,
        entityShortCode: r.team.shortCode,
        colorHex: r.team.primaryColor || '#D4AF37',
        primaryNumeric: m.num,
        primaryValueDisplay: m.display,
        extraValues: m.extras,
        teamObj: r.team,
      };
    });
    return {
      ...base,
      primaryHeader,
      extraHeaders,
      requirementNote,
      rows: assignStatRanks(raw, 'desc'),
    };
  };

  switch (categoryId) {
    case 'most_championships':
      return buildFromRows(
        'Titles',
        ['Undef', 'RU', 'Apps'],
        () => true,
        (r) => ({
          num: r.championships,
          display: String(r.championships),
          extras: [String(r.undefeatedChampionships), String(r.runnerUps), String(r.tournamentsParticipated)],
        })
      );
    case 'most_runner_ups':
      return buildFromRows(
        'RU',
        ['Titles', 'Finals', 'Apps'],
        () => true,
        (r) => ({
          num: r.runnerUps,
          display: String(r.runnerUps),
          extras: [String(r.championships), String(r.championships + r.runnerUps), String(r.tournamentsParticipated)],
        })
      );
    case 'most_finals_reached':
      return buildFromRows(
        'Finals',
        ['Titles', 'RU', 'Apps'],
        () => true,
        (r) => ({
          num: r.championships + r.runnerUps,
          display: String(r.championships + r.runnerUps),
          extras: [String(r.championships), String(r.runnerUps), String(r.tournamentsParticipated)],
        })
      );
    case 'most_tournament_appearances':
      return buildFromRows(
        'Apps',
        ['Matches', 'Titles', 'Skipped'],
        () => true,
        (r) => ({
          num: r.tournamentsParticipated,
          display: String(r.tournamentsParticipated),
          extras: [String(r.played), String(r.championships), String(r.tournamentsSkipped)],
        })
      );
    case 'most_wins':
      return buildFromRows(
        'Wins',
        ['Grp W', 'KO W', 'Matches'],
        () => true,
        (r) => ({
          num: r.won,
          display: String(r.won),
          extras: [String(r.groupWins), String(r.knockoutWins), String(r.played)],
        })
      );
    case 'most_losses':
      return buildFromRows(
        'Losses',
        ['Grp L', 'KO L', 'Matches'],
        () => true,
        (r) => ({
          num: r.lost,
          display: String(r.lost),
          extras: [String(r.groupLosses), String(r.knockoutLosses), String(r.played)],
        })
      );
    case 'most_matches_played':
      return buildFromRows(
        'Matches',
        ['Wins', 'Losses', 'Draw'],
        () => true,
        (r) => ({
          num: r.played,
          display: String(r.played),
          extras: [String(r.won), String(r.lost), String(r.drawOrNr)],
        })
      );
    case 'highest_win_percentage':
      return buildFromRows(
        'Win %',
        ['Wins', 'Losses', 'Matches'],
        (r) => r.played > 0,
        (r) => ({
          num: r.winPercentage,
          display: `${formatDecimal2(r.winPercentage)}%`,
          extras: [String(r.won), String(r.lost), String(r.played)],
        }),
        'Minimum 1 official match played.'
      );
    case 'best_avg_team_performance':
      return buildFromRows(
        'Rating',
        ['Points', 'Matches', 'Win %'],
        (r) => r.played > 0,
        (r) => {
          const rating = r.points / r.played;
          return {
            num: rating,
            display: formatRating(rating),
            extras: [formatSignedPoints(r.points), String(r.played), `${formatDecimal2(r.winPercentage)}%`],
          };
        },
        'FCC Rating = Net Points ÷ Matches Played (min 1 match).'
      );
    case 'best_overall_team_performance':
      return buildFromRows(
        'Points',
        ['Matches', 'Rating', 'Titles'],
        () => true,
        (r) => ({
          num: r.points,
          display: formatSignedPoints(r.points),
          extras: [String(r.played), formatRating(r.played > 0 ? r.points / r.played : 0), String(r.championships)],
        }),
        'Ranked by total net FCC points earned.'
      );
  }
}

/* ============================================================================
   2. CALCULATE BATTING STAT CATEGORY
============================================================================ */
export function calculateBattingStatCategory(
  categoryId: Exclude<BattingStatCategoryId, 'official_ranking'>,
  db: FCCDatabase,
  allRows: BattingPlayerRankingRow[]
): StatRecordResult {
  const meta = BATTING_STAT_CATEGORIES.find((c) => c.id === categoryId)!;
  const rules = getEffectiveBattingRules(db);
  const base = {
    categoryId,
    title: meta.label,
    group: meta.group,
    description: meta.description,
  };

  if (
    categoryId === 'highest_individual_score' ||
    categoryId === 'most_boundaries' ||
    categoryId === 'most_sixes' ||
    categoryId === 'most_fours' ||
    categoryId === 'most_consecutive_50s'
  ) {
    const labelMap: Record<string, string> = {
      highest_individual_score: 'High Score',
      most_boundaries: 'Boundaries',
      most_sixes: 'Sixes',
      most_fours: 'Fours',
      most_consecutive_50s: 'Streak',
    };
    const reasonMap: Record<string, string> = {
      highest_individual_score: 'Individual single-innings highest scores are not stored in season-level batting entries. No values are invented.',
      most_boundaries: 'Boundary counts (fours & sixes) are not stored in the current batting data. No values are invented.',
      most_sixes: 'Individual sixes counts are not stored in the current batting data. No values are invented.',
      most_fours: 'Individual fours counts are not stored in the current batting data. No values are invented.',
      most_consecutive_50s: 'Match-by-match innings sequence is not stored in season-level batting entries. No values are invented.',
    };
    return {
      ...base,
      primaryHeader: labelMap[categoryId] ?? 'Stat',
      extraHeaders: ['Innings', 'Runs'],
      unavailableReason: reasonMap[categoryId],
      rows: [],
    };
  }

  const mkRow = (
    r: BattingPlayerRankingRow,
    num: number,
    display: string,
    extras: string[],
    subtitle?: string
  ): Omit<StatRecordRow, 'rank' | 'isTied'> => ({
    entityId: r.player.id,
    entityName: r.player.name,
    subtitle: subtitle ?? (r.latestTeamName || undefined),
    colorHex: r.latestTeamColor || '#D4AF37',
    primaryNumeric: num,
    primaryValueDisplay: display,
    extraValues: extras,
  });

  switch (categoryId) {
    case 'most_career_runs':
      return {
        ...base,
        primaryHeader: 'Runs',
        extraHeaders: ['Inn', 'NO', 'SR'],
        rows: assignStatRanks(
          allRows
            .filter((r) => r.totalInnings > 0)
            .map((r) =>
              mkRow(r, r.totalRuns, String(r.totalRuns), [
                String(r.totalInnings),
                String(r.totalNotOuts),
                r.totalBallsFaced > 0 ? formatDecimal2(r.overallStrikeRate) : '—',
              ])
            ),
          'desc'
        ),
      };
    case 'highest_batting_average': {
      const minInn = 3;
      const qualified = allRows
        .filter((r) => r.totalInnings >= minInn && r.totalInnings - r.totalNotOuts > 0)
        .map((r) => {
          const outs = r.totalInnings - r.totalNotOuts;
          const avg = r.totalRuns / outs;
          return mkRow(r, avg, formatDecimal2(avg), [
            String(r.totalRuns),
            String(r.totalInnings),
            String(r.totalNotOuts),
          ]);
        });
      return {
        ...base,
        primaryHeader: 'Avg',
        extraHeaders: ['Runs', 'Inn', 'NO'],
        requirementNote: `Minimum ${minInn} innings and at least 1 dismissal required.`,
        rows: assignStatRanks(qualified, 'desc'),
      };
    }
    case 'highest_strike_rate': {
      const minBalls = rules.srMinBalls;
      const qualified = allRows
        .filter((r) => r.totalBallsFaced >= minBalls)
        .map((r) => {
          const sr = calculateStrikeRate(r.totalRuns, r.totalBallsFaced);
          return mkRow(r, sr, formatDecimal2(sr), [
            String(r.totalRuns),
            String(r.totalBallsFaced),
            String(r.totalInnings),
          ]);
        });
      return {
        ...base,
        primaryHeader: 'SR',
        extraHeaders: ['Runs', 'Balls', 'Inn'],
        requirementNote: `Minimum ${minBalls} balls faced required (matching official SR rule).`,
        rows: assignStatRanks(qualified, 'desc'),
      };
    }
    case 'most_50s':
      return {
        ...base,
        primaryHeader: '50s',
        extraHeaders: ['70s', '100s', 'Inn'],
        requirementNote: 'Counts regular + final 50–69 scores recorded.',
        rows: assignStatRanks(
          allRows
            .filter((r) => r.totalInnings > 0)
            .map((r) => {
              const fifties = r.total50 + r.totalFinal50;
              const seventies = r.total70 + r.totalFinal70;
              const hundreds = r.total100 + r.totalFinal100;
              return mkRow(r, fifties, String(fifties), [
                String(seventies),
                String(hundreds),
                String(r.totalInnings),
              ]);
            }),
          'desc'
        ),
      };
    case 'most_100s':
      return {
        ...base,
        primaryHeader: '100s',
        extraHeaders: ['Runs', '50s', 'Inn'],
        requirementNote: 'Counts regular + final 100+ centuries recorded.',
        rows: assignStatRanks(
          allRows
            .filter((r) => r.totalInnings > 0)
            .map((r) => {
              const hundreds = r.total100 + r.totalFinal100;
              const fifties = r.total50 + r.totalFinal50;
              return mkRow(r, hundreds, String(hundreds), [
                String(r.totalRuns),
                String(fifties),
                String(r.totalInnings),
              ]);
            }),
          'desc'
        ),
      };
    case 'most_innings_played':
      return {
        ...base,
        primaryHeader: 'Inn',
        extraHeaders: ['Runs', 'NO', 'Seasons'],
        rows: assignStatRanks(
          allRows
            .filter((r) => r.totalInnings > 0)
            .map((r) =>
              mkRow(r, r.totalInnings, String(r.totalInnings), [
                String(r.totalRuns),
                String(r.totalNotOuts),
                String(r.seasonsPlayed),
              ])
            ),
          'desc'
        ),
      };
    case 'most_not_outs':
      return {
        ...base,
        primaryHeader: 'NO',
        extraHeaders: ['Inn', 'Runs', 'Ducks'],
        rows: assignStatRanks(
          allRows
            .filter((r) => r.totalInnings > 0)
            .map((r) =>
              mkRow(r, r.totalNotOuts, String(r.totalNotOuts), [
                String(r.totalInnings),
                String(r.totalRuns),
                String(r.totalDucks),
              ])
            ),
          'desc'
        ),
      };
    case 'most_runs_single_tournament': {
      const items: Omit<StatRecordRow, 'rank' | 'isTied'>[] = [];
      for (const r of allRows) {
        if (r.seasonHistory.length === 0) continue;
        const best = r.seasonHistory.reduce((acc, cur) => (cur.runs > acc.runs ? cur : acc));
        items.push(
          mkRow(
            r,
            best.runs,
            String(best.runs),
            [`S-${best.seasonNumber}`, String(best.innings), best.ballsFaced > 0 ? formatDecimal2(best.strikeRate) : '—'],
            `${best.teamName} · S-${best.seasonNumber}`
          )
        );
      }
      return {
        ...base,
        primaryHeader: 'Runs',
        extraHeaders: ['Season', 'Inn', 'SR'],
        requirementNote: 'Best single-season run tally per player.',
        rows: assignStatRanks(items, 'desc'),
      };
    }
    case 'best_batting_performance': {
      const items: Omit<StatRecordRow, 'rank' | 'isTied'>[] = [];
      for (const r of allRows) {
        const valid = r.seasonHistory.filter((s) => s.innings > 0);
        if (valid.length === 0) continue;
        const best = valid.reduce((acc, cur) => (cur.rating > acc.rating ? cur : acc));
        items.push(
          mkRow(
            r,
            best.rating,
            formatDecimal2(best.rating),
            [`S-${best.seasonNumber}`, String(best.runs), String(best.innings)],
            `${best.teamName} · S-${best.seasonNumber}`
          )
        );
      }
      return {
        ...base,
        primaryHeader: 'Rating',
        extraHeaders: ['Season', 'Runs', 'Inn'],
        requirementNote: 'Highest single-season official FCC batting rating per player.',
        rows: assignStatRanks(items, 'desc'),
      };
    }
  }
}

/* ============================================================================
   3. CALCULATE BOWLING STAT CATEGORY
============================================================================ */
export function calculateBowlingStatCategory(
  categoryId: Exclude<BowlingStatCategoryId, 'official_ranking'>,
  db: FCCDatabase,
  allRows: BowlingPlayerRankingRow[]
): StatRecordResult {
  const meta = BOWLING_STAT_CATEGORIES.find((c) => c.id === categoryId)!;
  const rules = getEffectiveBowlingRules(db);
  const base = {
    categoryId,
    title: meta.label,
    group: meta.group,
    description: meta.description,
  };

  if (categoryId === 'best_bowling_figures') {
    return {
      ...base,
      primaryHeader: 'Figures',
      extraHeaders: ['Wkts', 'Inn'],
      unavailableReason:
        'Single-match bowling figures (wickets/runs in one innings) are not stored in season-level bowling entries. No values are invented.',
      rows: [],
    };
  }

  const mkRow = (
    r: BowlingPlayerRankingRow,
    num: number,
    display: string,
    extras: string[],
    subtitle?: string
  ): Omit<StatRecordRow, 'rank' | 'isTied'> => ({
    entityId: r.player.id,
    entityName: r.player.name,
    subtitle: subtitle ?? (r.latestTeamName || undefined),
    colorHex: r.latestTeamColor || '#D4AF37',
    primaryNumeric: num,
    primaryValueDisplay: display,
    extraValues: extras,
  });

  const minBalls = Math.max(18, rules.economyMinBalls);

  switch (categoryId) {
    case 'most_career_wickets':
      return {
        ...base,
        primaryHeader: 'Wkts',
        extraHeaders: ['Inn', 'Overs', 'Econ'],
        rows: assignStatRanks(
          allRows
            .filter((r) => r.totalInnings > 0)
            .map((r) =>
              mkRow(r, r.totalWickets, String(r.totalWickets), [
                String(r.totalInnings),
                r.totalOversDisplay,
                r.totalBallsBowled > 0 ? formatDecimal2(r.overallEconomy) : '—',
              ])
            ),
          'desc'
        ),
      };
    case 'best_bowling_average': {
      const items = allRows
        .filter((r) => r.totalWickets > 0 && r.totalBallsBowled >= minBalls)
        .map((r) => {
          const avg = r.totalRunsConceded / r.totalWickets;
          return mkRow(r, avg, formatDecimal2(avg), [
            String(r.totalWickets),
            String(r.totalRunsConceded),
            r.totalOversDisplay,
          ]);
        });
      return {
        ...base,
        primaryHeader: 'Avg',
        extraHeaders: ['Wkts', 'Runs', 'Overs'],
        requirementNote: `Minimum ${ballsToOversDisplay(minBalls)} overs bowled and at least 1 wicket required.`,
        rows: assignStatRanks(items, 'asc'),
      };
    }
    case 'best_economy_rate': {
      const items = allRows
        .filter((r) => r.totalBallsBowled >= rules.economyMinBalls && r.totalBallsBowled > 0)
        .map((r) => {
          const econ = calculateEconomyRate(r.totalRunsConceded, r.totalBallsBowled);
          return mkRow(r, econ, formatDecimal2(econ), [
            r.totalOversDisplay,
            String(r.totalRunsConceded),
            String(r.totalWickets),
          ]);
        });
      return {
        ...base,
        primaryHeader: 'Econ',
        extraHeaders: ['Overs', 'Runs', 'Wkts'],
        requirementNote: `Minimum ${ballsToOversDisplay(rules.economyMinBalls)} overs bowled required (matching official economy rule).`,
        rows: assignStatRanks(items, 'asc'),
      };
    }
    case 'best_bowling_strike_rate': {
      const items = allRows
        .filter((r) => r.totalWickets > 0 && r.totalBallsBowled >= minBalls)
        .map((r) => {
          const sr = r.totalBallsBowled / r.totalWickets;
          return mkRow(r, sr, formatDecimal2(sr), [
            String(r.totalWickets),
            r.totalOversDisplay,
            String(r.totalInnings),
          ]);
        });
      return {
        ...base,
        primaryHeader: 'SR',
        extraHeaders: ['Wkts', 'Overs', 'Inn'],
        requirementNote: `Minimum ${ballsToOversDisplay(minBalls)} overs bowled and at least 1 wicket required.`,
        rows: assignStatRanks(items, 'asc'),
      };
    }
    case 'most_five_wicket_hauls':
      return {
        ...base,
        primaryHeader: '5W',
        extraHeaders: ['4W', 'Wkts', 'Inn'],
        requirementNote: 'Counts regular + final 5-wicket hauls recorded.',
        rows: assignStatRanks(
          allRows
            .filter((r) => r.totalInnings > 0)
            .map((r) => {
              const w5 = r.total5W + r.totalFinal5W;
              const w4 = r.total4W + r.totalFinal4W;
              return mkRow(r, w5, String(w5), [String(w4), String(r.totalWickets), String(r.totalInnings)]);
            }),
          'desc'
        ),
      };
    case 'most_four_wicket_hauls':
      return {
        ...base,
        primaryHeader: '4W',
        extraHeaders: ['5W', 'Wkts', 'Inn'],
        requirementNote: 'Counts regular + final 4-wicket hauls recorded.',
        rows: assignStatRanks(
          allRows
            .filter((r) => r.totalInnings > 0)
            .map((r) => {
              const w4 = r.total4W + r.totalFinal4W;
              const w5 = r.total5W + r.totalFinal5W;
              return mkRow(r, w4, String(w4), [String(w5), String(r.totalWickets), String(r.totalInnings)]);
            }),
          'desc'
        ),
      };
    case 'most_innings_bowled':
      return {
        ...base,
        primaryHeader: 'Inn',
        extraHeaders: ['Overs', 'Wkts', 'Seasons'],
        rows: assignStatRanks(
          allRows
            .filter((r) => r.totalInnings > 0)
            .map((r) =>
              mkRow(r, r.totalInnings, String(r.totalInnings), [
                r.totalOversDisplay,
                String(r.totalWickets),
                String(r.seasonsPlayed),
              ])
            ),
          'desc'
        ),
      };
    case 'most_overs_bowled':
      return {
        ...base,
        primaryHeader: 'Overs',
        extraHeaders: ['Inn', 'Wkts', 'Mdns'],
        rows: assignStatRanks(
          allRows
            .filter((r) => r.totalBallsBowled > 0)
            .map((r) =>
              mkRow(r, r.totalBallsBowled, r.totalOversDisplay, [
                String(r.totalInnings),
                String(r.totalWickets),
                String(r.totalMaidens),
              ])
            ),
          'desc'
        ),
      };
    case 'most_maiden_overs':
      return {
        ...base,
        primaryHeader: 'Mdns',
        extraHeaders: ['Overs', 'Econ', 'Wkts'],
        rows: assignStatRanks(
          allRows
            .filter((r) => r.totalInnings > 0)
            .map((r) =>
              mkRow(r, r.totalMaidens, String(r.totalMaidens), [
                r.totalOversDisplay,
                r.totalBallsBowled > 0 ? formatDecimal2(r.overallEconomy) : '—',
                String(r.totalWickets),
              ])
            ),
          'desc'
        ),
      };
    case 'most_runs_conceded':
      return {
        ...base,
        primaryHeader: 'Runs',
        extraHeaders: ['Overs', 'Wkts', 'Econ'],
        rows: assignStatRanks(
          allRows
            .filter((r) => r.totalBallsBowled > 0 || r.totalRunsConceded > 0)
            .map((r) =>
              mkRow(r, r.totalRunsConceded, String(r.totalRunsConceded), [
                r.totalOversDisplay,
                String(r.totalWickets),
                r.totalBallsBowled > 0 ? formatDecimal2(r.overallEconomy) : '—',
              ])
            ),
          'desc'
        ),
      };
    case 'most_wickets_single_tournament': {
      const items: Omit<StatRecordRow, 'rank' | 'isTied'>[] = [];
      for (const r of allRows) {
        if (r.seasonHistory.length === 0) continue;
        const best = r.seasonHistory.reduce((acc, cur) => (cur.wickets > acc.wickets ? cur : acc));
        const bBalls = best.ballsBowled || oversToBalls(best.overs);
        items.push(
          mkRow(
            r,
            best.wickets,
            String(best.wickets),
            [`S-${best.seasonNumber}`, ballsToOversDisplay(bBalls), bBalls > 0 ? formatDecimal2(best.economyRate) : '—'],
            `${best.teamName} · S-${best.seasonNumber}`
          )
        );
      }
      return {
        ...base,
        primaryHeader: 'Wkts',
        extraHeaders: ['Season', 'Overs', 'Econ'],
        requirementNote: 'Highest single-season wicket tally per player.',
        rows: assignStatRanks(items, 'desc'),
      };
    }
    case 'best_bowling_performance': {
      const items: Omit<StatRecordRow, 'rank' | 'isTied'>[] = [];
      for (const r of allRows) {
        const valid = r.seasonHistory.filter((s) => s.innings > 0 && s.rating !== null);
        if (valid.length === 0) continue;
        const best = valid.reduce((acc, cur) => ((cur.rating ?? -Infinity) > (acc.rating ?? -Infinity) ? cur : acc));
        items.push(
          mkRow(
            r,
            best.rating ?? 0,
            formatDecimal2(best.rating ?? 0),
            [`S-${best.seasonNumber}`, String(best.wickets), String(best.innings)],
            `${best.teamName} · S-${best.seasonNumber}`
          )
        );
      }
      return {
        ...base,
        primaryHeader: 'Rating',
        extraHeaders: ['Season', 'Wkts', 'Inn'],
        requirementNote: 'Highest single-season official FCC bowling rating per player.',
        rows: assignStatRanks(items, 'desc'),
      };
    }
  }
}

/* ============================================================================
   4. CALCULATE ALL-ROUNDER STAT CATEGORY
============================================================================ */
export function calculateAllRounderStatCategory(
  categoryId: Exclude<AllRounderStatCategoryId, 'official_ranking'>,
  db: FCCDatabase,
  format: TournamentFormat,
  cutoffSeason: number | null,
  allRounderRows: AllRounderPlayerRankingRow[],
  eligibleAllRounderRows: AllRounderPlayerRankingRow[]
): StatRecordResult {
  const meta = ALLROUNDER_STAT_CATEGORIES.find((c) => c.id === categoryId)!;
  const base = {
    categoryId,
    title: meta.label,
    group: meta.group,
    description: meta.description,
  };

  if (categoryId === 'most_allrounder_awards') {
    return {
      ...base,
      primaryHeader: 'Awards',
      extraHeaders: ['Total Inn'],
      unavailableReason:
        'Individual All-Rounder award records are not stored in the current database. No values are invented.',
      rows: [],
    };
  }

  const batResult = calculateBattingRankings(db, format, cutoffSeason);
  const bowlResult = calculateBowlingRankings(db, format, cutoffSeason);
  const batMap = new Map(batResult.allRows.map((r) => [r.player.id, r]));
  const bowlMap = new Map(bowlResult.allRows.map((r) => [r.player.id, r]));

  const dualPlayerIds = new Set<string>();
  for (const r of allRounderRows) {
    if (r.battingInnings > 0 && r.bowlingInnings > 0) {
      dualPlayerIds.add(r.player.id);
    }
  }

  const mkRow = (
    r: AllRounderPlayerRankingRow,
    num: number,
    display: string,
    extras: string[],
    subtitle?: string
  ): Omit<StatRecordRow, 'rank' | 'isTied'> => ({
    entityId: r.player.id,
    entityName: r.player.name,
    subtitle: subtitle ?? (r.latestTeamName || undefined),
    colorHex: r.latestTeamColor || '#D4AF37',
    primaryNumeric: num,
    primaryValueDisplay: display,
    extraValues: extras,
  });

  switch (categoryId) {
    case 'highest_combined_rating':
      return {
        ...base,
        primaryHeader: 'AR Rating',
        extraHeaders: ['Bat', 'Bowl', 'Tot Inn'],
        requirementNote: 'Qualified all-rounders using existing Batting × Bowling Rating formula and combined innings requirement.',
        rows: assignStatRanks(
          eligibleAllRounderRows
            .filter((r) => r.allRounderRating !== null)
            .map((r) =>
              mkRow(r, r.allRounderRating!, formatDecimal2(r.allRounderRating!), [
                r.battingRating !== null ? formatDecimal2(r.battingRating) : '—',
                r.bowlingRating !== null ? formatDecimal2(r.bowlingRating) : '—',
                String(r.totalInnings),
              ])
            ),
          'desc'
        ),
      };
    case 'best_combined_performance': {
      const items = allRounderRows
        .filter(
          (r) =>
            dualPlayerIds.has(r.player.id) &&
            r.battingEffectivePoints !== null &&
            r.bowlingEffectivePoints !== null
        )
        .map((r) => {
          const totalPts = (r.battingEffectivePoints ?? 0) + (r.bowlingEffectivePoints ?? 0);
          return mkRow(r, totalPts, formatDecimal2(totalPts), [
            formatDecimal2(r.battingEffectivePoints ?? 0),
            formatDecimal2(r.bowlingEffectivePoints ?? 0),
            String(r.totalInnings),
          ]);
        });
      return {
        ...base,
        primaryHeader: 'Total Pts',
        extraHeaders: ['Bat Pts', 'Bowl Pts', 'Tot Inn'],
        requirementNote: 'Sum of existing Batting + Bowling Effective Points for dual-discipline players.',
        rows: assignStatRanks(items, 'desc'),
      };
    }
    case 'most_career_runs': {
      const items = allRounderRows
        .filter((r) => dualPlayerIds.has(r.player.id) && batMap.has(r.player.id))
        .map((r) => {
          const b = batMap.get(r.player.id)!;
          const bw = bowlMap.get(r.player.id);
          return mkRow(r, b.totalRuns, String(b.totalRuns), [
            String(bw?.totalWickets ?? 0),
            String(r.totalInnings),
            r.allRounderRating !== null ? formatDecimal2(r.allRounderRating) : '—',
          ]);
        });
      return {
        ...base,
        primaryHeader: 'Runs',
        extraHeaders: ['Wkts', 'Tot Inn', 'AR Rating'],
        requirementNote: 'Players with both batting and bowling records.',
        rows: assignStatRanks(items, 'desc'),
      };
    }
    case 'most_career_wickets': {
      const items = allRounderRows
        .filter((r) => dualPlayerIds.has(r.player.id) && bowlMap.has(r.player.id))
        .map((r) => {
          const b = batMap.get(r.player.id);
          const bw = bowlMap.get(r.player.id)!;
          return mkRow(r, bw.totalWickets, String(bw.totalWickets), [
            String(b?.totalRuns ?? 0),
            String(r.totalInnings),
            r.allRounderRating !== null ? formatDecimal2(r.allRounderRating) : '—',
          ]);
        });
      return {
        ...base,
        primaryHeader: 'Wkts',
        extraHeaders: ['Runs', 'Tot Inn', 'AR Rating'],
        requirementNote: 'Players with both batting and bowling records.',
        rows: assignStatRanks(items, 'desc'),
      };
    }
    case 'most_50s': {
      const items = allRounderRows
        .filter((r) => dualPlayerIds.has(r.player.id) && batMap.has(r.player.id))
        .map((r) => {
          const b = batMap.get(r.player.id)!;
          const fifties = b.total50 + b.totalFinal50;
          const bw = bowlMap.get(r.player.id);
          return mkRow(r, fifties, String(fifties), [
            String(b.totalRuns),
            String(bw?.totalWickets ?? 0),
            String(r.totalInnings),
          ]);
        });
      return {
        ...base,
        primaryHeader: '50s',
        extraHeaders: ['Runs', 'Wkts', 'Tot Inn'],
        requirementNote: 'Half-centuries (50–69) scored by players with both batting & bowling records.',
        rows: assignStatRanks(items, 'desc'),
      };
    }
    case 'most_five_wicket_hauls': {
      const items = allRounderRows
        .filter((r) => dualPlayerIds.has(r.player.id) && bowlMap.has(r.player.id))
        .map((r) => {
          const bw = bowlMap.get(r.player.id)!;
          const w5 = bw.total5W + bw.totalFinal5W;
          const b = batMap.get(r.player.id);
          return mkRow(r, w5, String(w5), [
            String(bw.totalWickets),
            String(b?.totalRuns ?? 0),
            String(r.totalInnings),
          ]);
        });
      return {
        ...base,
        primaryHeader: '5W',
        extraHeaders: ['Wkts', 'Runs', 'Tot Inn'],
        requirementNote: '5-wicket hauls taken by players with both batting & bowling records.',
        rows: assignStatRanks(items, 'desc'),
      };
    }
    case 'most_consistent_allrounder': {
      const items: Omit<StatRecordRow, 'rank' | 'isTied'>[] = [];
      for (const r of allRounderRows) {
        const b = batMap.get(r.player.id);
        const bw = bowlMap.get(r.player.id);
        if (!b || !bw) continue;
        const batSeasons = new Set(b.seasonHistory.filter((s) => s.innings > 0).map((s) => s.seasonNumber));
        const bothSeasons = bw.seasonHistory.filter((s) => s.innings > 0 && batSeasons.has(s.seasonNumber)).length;
        if (bothSeasons === 0) continue;
        items.push(
          mkRow(r, bothSeasons, `${bothSeasons} ${bothSeasons === 1 ? 'Season' : 'Seasons'}`, [
            String(r.battingInnings),
            String(r.bowlingInnings),
            String(r.totalInnings),
          ])
        );
      }
      return {
        ...base,
        primaryHeader: 'Dual Seasons',
        extraHeaders: ['Bat Inn', 'Bowl Inn', 'Tot Inn'],
        requirementNote: 'Count of seasons where the player recorded both batting and bowling innings.',
        rows: assignStatRanks(items, 'desc'),
      };
    }
    case 'best_single_tournament_allrounder': {
      const items: Omit<StatRecordRow, 'rank' | 'isTied'>[] = [];
      for (const r of allRounderRows) {
        const b = batMap.get(r.player.id);
        const bw = bowlMap.get(r.player.id);
        if (!b || !bw) continue;
        const batBySeason = new Map(b.seasonHistory.filter((s) => s.innings > 0).map((s) => [s.seasonNumber, s]));
        let bestScore: { season: number; team: string; batR: number; bowlR: number; arR: number } | null = null;
        for (const bs of bw.seasonHistory) {
          if (bs.innings <= 0 || bs.rating === null || bs.rating <= 0) continue;
          const bt = batBySeason.get(bs.seasonNumber);
          if (!bt || bt.rating <= 0) continue;
          const arR = bt.rating * bs.rating;
          if (!bestScore || arR > bestScore.arR) {
            bestScore = {
              season: bs.seasonNumber,
              team: bt.teamName || bs.teamName,
              batR: bt.rating,
              bowlR: bs.rating,
              arR,
            };
          }
        }
        if (!bestScore) continue;
        items.push(
          mkRow(
            r,
            bestScore.arR,
            formatDecimal2(bestScore.arR),
            [`S-${bestScore.season}`, formatDecimal2(bestScore.batR), formatDecimal2(bestScore.bowlR)],
            `${bestScore.team} · S-${bestScore.season}`
          )
        );
      }
      return {
        ...base,
        primaryHeader: 'AR Rating',
        extraHeaders: ['Season', 'Bat', 'Bowl'],
        requirementNote: 'Highest single-season Batting Rating × Bowling Rating in the same tournament.',
        rows: assignStatRanks(items, 'desc'),
      };
    }
  }
}
