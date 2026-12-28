import type {
  BattingRulesConfig,
  BattingSeasonEntry,
  BowlingRulesConfig,
  BowlingSeasonEntry,
  EligibilityRulesConfig,
  ManagedSeason,
  PdfImportRecord,
  Player,
  PlayerSeasonParticipation,
} from './players';

export type RankingFormat = 'BIG' | 'MINI' | 'COMBINED';
export type SiteTheme =
  | 'general'
  | 'golden_luxury'
  | 'cyber_grid'
  | 'brutalist_carbon'
  | 'frosted_glass'
  | 'editorial_light'
  | 'pure_solid';
export type RankingBoxTheme = 'split' | 'team';
export type RankingViewMode = 'short' | 'full';
export type TournamentFormat = 'BIG' | 'MINI';
export type TournamentStatus = 'active' | 'completed';
export type MatchStage = 'group' | 'knockout';
export type MatchOutcome = 'teamA' | 'teamB' | 'draw' | 'no_result';
export type ParticipationStatus = 'participated' | 'skipped' | 'not_registered';
export type SeasonActivityStatus = 'Active' | 'Skipped' | 'Returned';
export type QualificationStatus = 'qualified' | 'did_not_qualify';

export type StandingPosition =
  | 'champion'
  | 'runner_up'
  | 'third_knockout'
  | 'fourth_knockout'
  | 'third_group'
  | 'fourth_group'
  | 'fifth_group'
  | 'sixth_group'
  | 'did_not_qualify';

/** Options available in the Final Standing selector (Qualification Status is independent). */
export type FinalStandingOption =
  | 'champion'
  | 'runner_up'
  | 'third_knockout'
  | 'fourth_knockout'
  | 'third_group'
  | 'fourth_group'
  | 'fifth_group'
  | 'sixth_group';

/** Direct summary entry saved from the Tournament Data Entry form. */
export interface TournamentEntryData {
  finalStanding: FinalStandingOption;
  isUndefeated: boolean; // Only counts (+10) when finalStanding === 'champion'
  qualificationStatus: QualificationStatus; // Independent: 'qualified' (0) or 'did_not_qualify' (-5)
  grpWin: number;
  knockoutWin: number;
  grpLose: number;
  knockoutLose: number;
  draw: number;
  streak3Win: number;
  streak3Lose: number;
  noWinEliminated: boolean;
  entryOrder?: number;
  updatedAt: string;
}

export interface Team {
  id: string;
  name: string;
  shortCode: string;
  primaryColor: string;
  secondaryColor?: string;
  logoUrl?: string;
  description?: string;
  /** @deprecated Auto-detected strictly from Tournament participation records. */
  joinedSeason?: number;
  isFeatured?: boolean;
  /** Optional captain assignment & photo for Premium Team Profile hero */
  captainId?: string;
  captainName?: string;
  captainPhotoUrl?: string;
}

export interface TournamentStanding {
  teamId: string;
  participationStatus: ParticipationStatus;
  position?: StandingPosition;
  qualificationStatus?: QualificationStatus;
  undefeatedOverride?: boolean;
  manualEntry?: TournamentEntryData;
}

export interface Tournament {
  id: string;
  name: string;
  seasonNumber: number; // 1, 2, 3, ... maps to S-1, S-2, S-3
  format: TournamentFormat;
  status: TournamentStatus;
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  standings: TournamentStanding[];
  notes?: string;
}

export interface MatchRecord {
  id: string;
  tournamentId: string;
  matchNumber: number;
  date: string; // YYYY-MM-DD
  stage: MatchStage;
  stageLabel?: string;
  teamAId: string;
  teamBId: string;
  outcome: MatchOutcome;
  venue?: string;
  margin?: string;
}

export interface FCCDatabase {
  version: number;
  lastUpdated: string;
  teams: Team[];
  tournaments: Tournament[];
  matches: MatchRecord[];
  // Optional player ranking collections (backward compatible with existing backups)
  players?: Player[];
  battingEntries?: BattingSeasonEntry[];
  bowlingEntries?: BowlingSeasonEntry[];
  playerParticipation?: PlayerSeasonParticipation[];
  battingRules?: BattingRulesConfig;
  bowlingRules?: BowlingRulesConfig;
  eligibilityRules?: EligibilityRulesConfig;
  seasonMetadata?: ManagedSeason[];
  pdfImports?: PdfImportRecord[];
}

export type PointCategory =
  | 'match_win'
  | 'match_loss'
  | 'match_draw'
  | 'standing'
  | 'qualification'
  | 'undefeated_bonus'
  | 'streak_win'
  | 'streak_loss'
  | 'no_win_penalty'
  | 'skipped_deduction';

export interface PointLedgerEntry {
  id: string;
  seasonNumber: number;
  tournamentId: string;
  tournamentName: string;
  format: TournamentFormat | 'COMBINED';
  date: string;
  category: PointCategory;
  label: string;
  points: number;
  matchId?: string;
}

export interface SeasonParticipationRow {
  seasonNumber: number;
  label: string;
  status: SeasonActivityStatus;
  formatLabel: string;
  playedInSeason: number;
  seasonEarned: number;
  previousBalance: number;
  deduction: number;
  adjustedBalance: number;
}

export interface TournamentSummaryForTeam {
  tournamentId: string;
  tournamentName: string;
  seasonNumber: number;
  format: TournamentFormat;
  status: TournamentStatus;
  participationStatus: ParticipationStatus;
  position?: StandingPosition;
  qualificationStatus?: QualificationStatus;
  isUndefeatedChampion: boolean;
  played: number;
  won: number;
  lost: number;
  drawOrNr: number;
  matchPoints: number;
  standingPoints: number;
  qualificationPoints: number;
  undefeatedBonus: number;
  streakWinBonus: number;
  streakLossPenalty: number;
  noWinPenalty: number;
  skippedDeduction: number;
  totalTournamentPoints: number;
  form: ('W' | 'L' | 'D')[];
}

export interface TeamRankingStats {
  team: Team;
  rank: number;
  isTied: boolean;
  rankDelta?: number | null;
  played: number;
  won: number;
  lost: number;
  drawOrNr: number;
  points: number;
  rawEarnedPoints: number;
  rating: number;
  winPercentage: number;
  firstParticipationSeason: number | null;
  currentParticipationStatus: SeasonActivityStatus | 'Not Started';
  tournamentsParticipated: number;
  seasonsParticipated: number;
  tournamentsSkipped: number;
  championships: number;
  undefeatedChampionships: number;
  lastChampionSeason: string;
  runnerUps: number;
  thirdPlaces: number;
  fourthPlaces: number;
  thirdGroupFinishes: number;
  fourthGroupFinishes: number;
  fifthGroupFinishes: number;
  sixthGroupFinishes: number;
  dnqCount: number;
  groupWins: number;
  knockoutWins: number;
  groupLosses: number;
  knockoutLosses: number;
  streak3Wins: number;
  streak3Losses: number;
  noWinEliminatedCount: number;
  highestFinishLabel: string;
  highestFinishRank: number;
  currentWinStreak: number;
  currentLossStreak: number;
  matchPoints: number;
  standingPoints: number;
  bonusAndPenaltyPoints: number;
  skippedDeductions: number;
  tournamentHistory: TournamentSummaryForTeam[];
  participationHistory: SeasonParticipationRow[];
  ledger: PointLedgerEntry[];
  seasonTrajectory: {
    label: string;
    seasonNumber: number;
    rating: number;
    points: number;
    played: number;
  }[];
}

export interface SnapshotOption {
  value: string;
  label: string;
  seasonNumber: number | null;
}

export interface RankingCalculationResult {
  format: RankingFormat;
  snapshotValue: string;
  snapshotLabel: string;
  isLatest: boolean;
  rows: TeamRankingStats[];
  completedSeasons: number[];
  availableSnapshots: SnapshotOption[];
  tournamentsIncluded: number;
  matchesIncluded: number;
  calculatedAt: string;
}

export const FINAL_STANDING_OPTIONS: {
  value: FinalStandingOption;
  label: string;
  shortLabel: string;
  points: number;
  priority: number;
}[] = [
  { value: 'champion', label: 'Champion', shortLabel: 'Champion', points: 80, priority: 1 },
  { value: 'runner_up', label: 'Runner-up', shortLabel: 'Runner-up', points: 50, priority: 2 },
  { value: 'third_knockout', label: '3rd (Knockout)', shortLabel: '3rd (KO)', points: 30, priority: 3 },
  { value: 'fourth_knockout', label: '4th (Knockout)', shortLabel: '4th (KO)', points: 20, priority: 4 },
  { value: 'third_group', label: '3rd (Last in group)', shortLabel: '3rd (Grp)', points: 0, priority: 5 },
  { value: 'fourth_group', label: '4th (Last in group)', shortLabel: '4th (Grp)', points: 0, priority: 6 },
  { value: 'fifth_group', label: '5th (Last in group)', shortLabel: '5th (Grp)', points: -5, priority: 7 },
  { value: 'sixth_group', label: '6th (last in grp)', shortLabel: '6th (Grp)', points: -7, priority: 8 },
];

export const STANDING_POINTS_MAP: Record<
  StandingPosition,
  { label: string; shortLabel: string; points: number; priority: number }
> = {
  champion: { label: 'Champion', shortLabel: 'Champion', points: 80, priority: 1 },
  runner_up: { label: 'Runner-up', shortLabel: 'Runner-up', points: 50, priority: 2 },
  third_knockout: { label: '3rd (Knockout)', shortLabel: '3rd (KO)', points: 30, priority: 3 },
  fourth_knockout: { label: '4th (Knockout)', shortLabel: '4th (KO)', points: 20, priority: 4 },
  third_group: { label: '3rd (Last in group)', shortLabel: '3rd (Grp)', points: 0, priority: 5 },
  fourth_group: { label: '4th (Last in group)', shortLabel: '4th (Grp)', points: 0, priority: 6 },
  fifth_group: { label: '5th (Last in group)', shortLabel: '5th (Grp)', points: -5, priority: 7 },
  sixth_group: { label: '6th (last in grp)', shortLabel: '6th (Grp)', points: -7, priority: 8 },
  did_not_qualify: { label: "Didn't qualify", shortLabel: 'DNQ', points: -5, priority: 9 },
};

export const MATCH_POINTS = {
  GROUP_WIN: 5,
  KNOCKOUT_WIN: 10,
  GROUP_LOSS: -3,
  KNOCKOUT_LOSS: -3,
  DRAW_OR_NR: 0,
  QUALIFIED: 0,
  DID_NOT_QUALIFY: -5,
  UNDEFEATED_CHAMPION_BONUS: 10,
  STREAK_3_WIN_BONUS: 3,
  STREAK_3_LOSS_PENALTY: -3,
  NO_WIN_ELIMINATED_PENALTY: -10,
  SKIPPED_SEASON_DEDUCTION_RATE: 0.2,
} as const;
