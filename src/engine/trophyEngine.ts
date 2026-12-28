import { calculateFCCRankings } from './rankingEngine';
import {
  FCCDatabase,
  RankingFormat,
  StandingPosition,
  Team,
  TeamRankingStats,
  Tournament,
  TournamentFormat,
} from '../types/fcc';
import { Player } from '../types/players';

export interface ChampionshipTitle {
  tournamentId: string;
  tournamentName: string;
  seasonNumber: number;
  seasonLabel: string;
  format: TournamentFormat;
  endDate?: string;
  startDate: string;
  isUndefeated: boolean;
}

export interface RunnerUpFinish {
  tournamentId: string;
  tournamentName: string;
  seasonNumber: number;
  seasonLabel: string;
  format: TournamentFormat;
  endDate?: string;
}

export interface TeamTrophyRecord {
  team: Team;
  bigTitles: ChampionshipTitle[];
  miniTitles: ChampionshipTitle[];
  bigRunnerUps: RunnerUpFinish[];
  miniRunnerUps: RunnerUpFinish[];
  bigCount: number;
  miniCount: number;
  totalTitles: number;
  totalRunnerUps: number;
  undefeatedTitles: number;
}

export interface TeamSquadMember {
  player: Player;
  role: string;
  isCaptain: boolean;
  isCurrentTeam: boolean;
  seasonsPlayedForTeam: number[];
  totalRunsForTeam: number;
  totalWicketsForTeam: number;
  battingInnings: number;
  bowlingInnings: number;
  lastSeasonForTeam: number;
}

export interface TeamProfileSummary {
  team: Team;
  trophy: TeamTrophyRecord;
  combinedStats: TeamRankingStats | undefined;
  bigStats: TeamRankingStats | undefined;
  miniStats: TeamRankingStats | undefined;
  totalRunsScored: number | null;
  hasBattingData: boolean;
  /** These match-level metrics are not stored in the current database schema. */
  highestTeamScore: number | null;
  lowestTeamScore: number | null;
  totalPotmAwards: number | null;
  captainDisplay: {
    name: string | null;
    photoUrl: string | null;
    linkedPlayer: Player | null;
  };
  squad: TeamSquadMember[];
  hasPreviousTeamPlayers: boolean;
}

function resolveStandingPosition(
  tournament: Tournament,
  teamId: string
): { position: StandingPosition | undefined; isUndefeated: boolean; participated: boolean } {
  const st = tournament.standings.find((s) => s.teamId === teamId);
  if (!st || st.participationStatus !== 'participated') {
    return { position: undefined, isUndefeated: false, participated: false };
  }
  if (st.manualEntry) {
    return {
      position: st.manualEntry.finalStanding,
      isUndefeated: st.manualEntry.finalStanding === 'champion' && st.manualEntry.isUndefeated,
      participated: true,
    };
  }
  const position = st.position;
  return {
    position,
    isUndefeated: Boolean(position === 'champion' && st.undefeatedOverride),
    participated: true,
  };
}

/**
 * Computes strictly accurate Trophy Cabinet records for every FCC team
 * directly from completed tournament standings & ranking engine calculations.
 * Never invents trophies or seasons.
 */
export function buildTrophyCabinet(db: FCCDatabase): TeamTrophyRecord[] {
  const bigRankings = calculateFCCRankings(db, 'BIG', 'LATEST');
  const miniRankings = calculateFCCRankings(db, 'MINI', 'LATEST');

  const undefeatedLookup = new Map<string, boolean>();
  for (const row of [...bigRankings.rows, ...miniRankings.rows]) {
    for (const th of row.tournamentHistory) {
      if (th.isUndefeatedChampion) {
        undefeatedLookup.set(`${row.team.id}::${th.tournamentId}`, true);
      }
    }
  }

  const completedTournaments = [...db.tournaments]
    .filter((t) => t.status === 'completed')
    .sort((a, b) => {
      if (a.seasonNumber !== b.seasonNumber) return a.seasonNumber - b.seasonNumber;
      return a.startDate.localeCompare(b.startDate);
    });

  const records: TeamTrophyRecord[] = db.teams.map((team) => {
    const bigTitles: ChampionshipTitle[] = [];
    const miniTitles: ChampionshipTitle[] = [];
    const bigRunnerUps: RunnerUpFinish[] = [];
    const miniRunnerUps: RunnerUpFinish[] = [];

    for (const tour of completedTournaments) {
      const { position, isUndefeated, participated } = resolveStandingPosition(tour, team.id);
      if (!participated || !position) continue;

      const undefeatedFlag =
        isUndefeated || Boolean(undefeatedLookup.get(`${team.id}::${tour.id}`));

      if (position === 'champion') {
        const entry: ChampionshipTitle = {
          tournamentId: tour.id,
          tournamentName: tour.name,
          seasonNumber: tour.seasonNumber,
          seasonLabel: `S-${tour.seasonNumber}`,
          format: tour.format,
          startDate: tour.startDate,
          endDate: tour.endDate,
          isUndefeated: undefeatedFlag,
        };
        if (tour.format === 'BIG') {
          bigTitles.push(entry);
        } else {
          miniTitles.push(entry);
        }
      } else if (position === 'runner_up') {
        const runner: RunnerUpFinish = {
          tournamentId: tour.id,
          tournamentName: tour.name,
          seasonNumber: tour.seasonNumber,
          seasonLabel: `S-${tour.seasonNumber}`,
          format: tour.format,
          endDate: tour.endDate,
        };
        if (tour.format === 'BIG') {
          bigRunnerUps.push(runner);
        } else {
          miniRunnerUps.push(runner);
        }
      }
    }

    const totalTitles = bigTitles.length + miniTitles.length;
    const undefeatedTitles =
      bigTitles.filter((t) => t.isUndefeated).length +
      miniTitles.filter((t) => t.isUndefeated).length;

    return {
      team,
      bigTitles,
      miniTitles,
      bigRunnerUps,
      miniRunnerUps,
      bigCount: bigTitles.length,
      miniCount: miniTitles.length,
      totalTitles,
      totalRunnerUps: bigRunnerUps.length + miniRunnerUps.length,
      undefeatedTitles,
    };
  });

  // Sort by Total Titles desc, Big Titles desc, Mini Titles desc, Runner-ups desc, Team Name asc
  return records.sort((a, b) => {
    if (b.totalTitles !== a.totalTitles) return b.totalTitles - a.totalTitles;
    if (b.bigCount !== a.bigCount) return b.bigCount - a.bigCount;
    if (b.miniCount !== a.miniCount) return b.miniCount - a.miniCount;
    if (b.totalRunnerUps !== a.totalRunnerUps) return b.totalRunnerUps - a.totalRunnerUps;
    return a.team.name.localeCompare(b.team.name);
  });
}

/**
 * Helper to derive honest cricket player role from explicit field or recorded statistics.
 */
function inferPlayerRole(
  player: Player,
  battingInnings: number,
  bowlingInnings: number,
  totalRuns: number,
  totalWickets: number
): string {
  if (player.role && player.role.trim()) return player.role.trim();
  const hasBat = battingInnings > 0 || totalRuns > 0;
  const hasBowl = bowlingInnings > 0 || totalWickets > 0;
  if (hasBat && hasBowl) return 'All-Rounder';
  if (hasBat) return 'Batter';
  if (hasBowl) return 'Bowler';
  return 'Squad Member';
}

/**
 * Builds complete, verified data for a single Premium Team Profile page.
 */
export function buildTeamProfileSummary(
  db: FCCDatabase,
  teamId: string
): TeamProfileSummary | null {
  const team = db.teams.find((t) => t.id === teamId);
  if (!team) return null;

  const cabinet = buildTrophyCabinet(db);
  const trophy = cabinet.find((r) => r.team.id === teamId)!;

  const combinedRankings = calculateFCCRankings(db, 'COMBINED', 'LATEST');
  const bigRankings = calculateFCCRankings(db, 'BIG', 'LATEST');
  const miniRankings = calculateFCCRankings(db, 'MINI', 'LATEST');

  const combinedStats = combinedRankings.rows.find((r) => r.team.id === teamId);
  const bigStats = bigRankings.rows.find((r) => r.team.id === teamId);
  const miniStats = miniRankings.rows.find((r) => r.team.id === teamId);

  const battingEntries = db.battingEntries ?? [];
  const bowlingEntries = db.bowlingEntries ?? [];
  const players = db.players ?? [];
  const playerMap = new Map(players.map((p) => [p.id, p]));

  // Sum recorded runs strictly for this team
  const teamBatEntries = battingEntries.filter((e) => e.teamId === teamId);
  const hasBattingData = teamBatEntries.length > 0;
  const totalRunsScored = hasBattingData
    ? teamBatEntries.reduce((sum, e) => sum + (e.runs || 0), 0)
    : null;

  // Determine each player's latest overall recorded team across batting + bowling entries
  const latestPlayerTeam = new Map<string, { season: number; updatedAt: string; teamId: string }>();
  const registerLatest = (playerId: string, season: number, updatedAt: string, tId: string) => {
    const prev = latestPlayerTeam.get(playerId);
    if (
      !prev ||
      season > prev.season ||
      (season === prev.season && (updatedAt || '') > prev.updatedAt)
    ) {
      latestPlayerTeam.set(playerId, { season, updatedAt: updatedAt || '', teamId: tId });
    }
  };

  for (const e of battingEntries) registerLatest(e.playerId, e.seasonNumber, e.updatedAt, e.teamId);
  for (const e of bowlingEntries) registerLatest(e.playerId, e.seasonNumber, e.updatedAt, e.teamId);

  // Aggregate squad members who played for this team
  const squadAgg = new Map<
    string,
    {
      seasons: Set<number>;
      runs: number;
      wickets: number;
      batInn: number;
      bowlInn: number;
      lastSeason: number;
    }
  >();

  const ensureAgg = (playerId: string) => {
    let agg = squadAgg.get(playerId);
    if (!agg) {
      agg = { seasons: new Set<number>(), runs: 0, wickets: 0, batInn: 0, bowlInn: 0, lastSeason: 0 };
      squadAgg.set(playerId, agg);
    }
    return agg;
  };

  for (const e of teamBatEntries) {
    if (!playerMap.has(e.playerId)) continue;
    const agg = ensureAgg(e.playerId);
    agg.seasons.add(e.seasonNumber);
    agg.runs += e.runs || 0;
    agg.batInn += e.innings || 0;
    if (e.seasonNumber > agg.lastSeason) agg.lastSeason = e.seasonNumber;
  }

  for (const e of bowlingEntries) {
    if (e.teamId !== teamId) continue;
    if (!playerMap.has(e.playerId)) continue;
    const agg = ensureAgg(e.playerId);
    agg.seasons.add(e.seasonNumber);
    agg.wickets += e.wickets || 0;
    agg.bowlInn += e.innings || 0;
    if (e.seasonNumber > agg.lastSeason) agg.lastSeason = e.seasonNumber;
  }

  // Always include linked captain even if they have no batting/bowling entries yet
  if (team.captainId && playerMap.has(team.captainId)) {
    ensureAgg(team.captainId);
  }

  const squad: TeamSquadMember[] = [];
  for (const [playerId, agg] of squadAgg.entries()) {
    const player = playerMap.get(playerId);
    if (!player) continue;
    const latest = latestPlayerTeam.get(playerId);
    const isCaptain = team.captainId === playerId;
    const isCurrentTeam = isCaptain || !latest || latest.teamId === teamId;

    squad.push({
      player,
      role: inferPlayerRole(player, agg.batInn, agg.bowlInn, agg.runs, agg.wickets),
      isCaptain,
      isCurrentTeam,
      seasonsPlayedForTeam: Array.from(agg.seasons).sort((a, b) => a - b),
      totalRunsForTeam: agg.runs,
      totalWicketsForTeam: agg.wickets,
      battingInnings: agg.batInn,
      bowlingInnings: agg.bowlInn,
      lastSeasonForTeam: agg.lastSeason,
    });
  }

  squad.sort((a, b) => {
    if (a.isCaptain !== b.isCaptain) return a.isCaptain ? -1 : 1;
    if (a.isCurrentTeam !== b.isCurrentTeam) return a.isCurrentTeam ? -1 : 1;
    if (b.lastSeasonForTeam !== a.lastSeasonForTeam) return b.lastSeasonForTeam - a.lastSeasonForTeam;
    if (b.totalRunsForTeam !== a.totalRunsForTeam) return b.totalRunsForTeam - a.totalRunsForTeam;
    return a.player.name.localeCompare(b.player.name);
  });

  // Resolve captain display information strictly from team / linked player data
  const linkedCaptain = team.captainId ? playerMap.get(team.captainId) ?? null : null;
  const captainName =
    (team.captainName && team.captainName.trim()) ||
    linkedCaptain?.name ||
    null;
  const captainPhotoUrl =
    (team.captainPhotoUrl && team.captainPhotoUrl.trim()) ||
    linkedCaptain?.photoUrl ||
    null;

  return {
    team,
    trophy,
    combinedStats,
    bigStats,
    miniStats,
    totalRunsScored,
    hasBattingData,
    highestTeamScore: null,
    lowestTeamScore: null,
    totalPotmAwards: null,
    captainDisplay: {
      name: captainName,
      photoUrl: captainPhotoUrl,
      linkedPlayer: linkedCaptain,
    },
    squad,
    hasPreviousTeamPlayers: squad.some((s) => !s.isCurrentTeam),
  };
}

export function getRankingStatsForFormat(
  db: FCCDatabase,
  teamId: string,
  format: RankingFormat
): TeamRankingStats | undefined {
  const res = calculateFCCRankings(db, format, 'LATEST');
  return res.rows.find((r) => r.team.id === teamId);
}
