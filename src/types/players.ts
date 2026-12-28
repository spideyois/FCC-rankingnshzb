import { TournamentFormat, TournamentStatus } from './fcc';

export type RankingCategory = 'team' | 'batting' | 'bowling' | 'allrounder';
export type PlayerRankingTheme = 'default' | 'team';

export interface Player {
  id: string;
  name: string;
  createdAt: string;
  notes?: string;
  photoUrl?: string;
  role?: string;
}

export type PlayerParticipationStatus = 'played' | 'skipped';

/** Explicit per-season participation status for a player in a specific format. */
export interface PlayerSeasonParticipation {
  playerId: string;
  seasonNumber: number;
  format: TournamentFormat;
  status: PlayerParticipationStatus;
  updatedAt: string;
}

/** Raw batting statistics for a single player-season-format record. Never stores calculated points/ratings. */
export interface BattingSeasonEntry {
  id: string;
  playerId: string;
  seasonNumber: number;
  format: TournamentFormat;
  teamId: string; // Played For
  innings: number;
  runs: number;
  count30: number; // Regular 30–49
  count50: number; // Regular 50–69
  count70: number; // Regular 70–99
  count100: number; // Regular 100+
  final30: number; // Final 30–49
  final50: number; // Final 50–69
  final70: number; // Final 70–99
  final100: number; // Final 100+
  ducks: number;
  notOuts: number;
  ballsFaced: number;
  updatedAt: string;
  /** Optional IDs of confirmed PDF imports contributing to this combined season record. */
  pdfImportIds?: string[];
  /** Preserved manual entry baseline before PDF imports merged into this player+season+format record. */
  manualBaseline?: BattingNumericStats;
}

export interface BattingNumericStats {
  innings: number;
  runs: number;
  count30: number;
  count50: number;
  count70: number;
  count100: number;
  final30: number;
  final50: number;
  final70: number;
  final100: number;
  ducks: number;
  notOuts: number;
  ballsFaced: number;
}

/** Raw bowling statistics for a single player-season-format record. Never stores calculated points/ratings. */
export interface BowlingSeasonEntry {
  id: string;
  playerId: string;
  seasonNumber: number;
  format: TournamentFormat;
  teamId: string; // Played For
  matches: number;
  innings: number;
  overs: number; // Standard cricket notation e.g. 12.4
  ballsBowled: number; // Exact balls bowled (used for accurate economy rate)
  runsConceded: number;
  wickets: number;
  maidens: number;
  dotBalls: number;
  wides: number;
  noBalls: number;
  count3W: number;
  count4W: number;
  count5W: number;
  final3W?: number; // Final match 3-wicket hauls (replaces normal 3W)
  final4W?: number; // Final match 4-wicket hauls (replaces normal 4W)
  final5W?: number; // Final match 5-wicket hauls (replaces normal 5W)
  hatTricks?: number; // Hat-tricks (+10 each)
  finalWickets: number;
  updatedAt: string;
  /** Optional IDs of confirmed PDF imports contributing to this combined season record. */
  pdfImportIds?: string[];
  /** Preserved manual entry baseline before PDF imports merged into this player+season+format record. */
  manualBaseline?: BowlingNumericStats;
}

export interface BowlingNumericStats {
  matches: number;
  innings: number;
  overs: number;
  ballsBowled: number;
  runsConceded: number;
  wickets: number;
  maidens: number;
  dotBalls: number;
  wides: number;
  noBalls: number;
  count3W: number;
  count4W: number;
  count5W: number;
  final3W?: number;
  final4W?: number;
  final5W?: number;
  hatTricks?: number;
  finalWickets: number;
}

export type PdfStatType = 'batting' | 'bowling';
export type DocumentCategory = 'batting' | 'bowling' | 'other';
export type DocumentKind = 'pdf' | 'image' | 'other';
export type PdfExtractionMethod = 'pdf_text' | 'ocr' | 'mixed' | 'manual';
export type PdfImportStatus = 'confirmed' | 'edited' | 'error';

export interface PdfBattingRow {
  rowId: string;
  playerId: string | null; // null if new player to be registered on save
  playerName: string;
  rawPlayerName: string;
  teamId: string;
  innings: number | null;
  runs: number | null;
  count30: number | null;
  count50: number | null;
  count70: number | null;
  count100: number | null;
  final30: number | null;
  final50: number | null;
  final70: number | null;
  final100: number | null;
  ducks: number | null;
  notOuts: number | null;
  ballsFaced: number | null;
  strikeRatePdf: number | null;
  warnings: string[];
}

export interface PdfBowlingRow {
  rowId: string;
  playerId: string | null;
  playerName: string;
  rawPlayerName: string;
  teamId: string;
  matches: number | null;
  innings: number | null;
  overs: number | null;
  ballsBowled: number | null;
  runsConceded: number | null;
  wickets: number | null;
  maidens: number | null;
  dotBalls: number | null;
  wides: number | null;
  noBalls: number | null;
  count3W: number | null;
  count4W: number | null;
  count5W: number | null;
  final3W?: number | null;
  final4W?: number | null;
  final5W?: number | null;
  hatTricks?: number | null;
  finalWickets: number | null;
  economyPdf: number | null;
  warnings: string[];
}

export interface PdfImportRecord {
  id: string;
  fileName: string;
  fileSize: number;
  fileHash: string;
  seasonNumber: number;
  format: TournamentFormat;
  teamId: string;
  pdfType: PdfStatType;
  /** Category chosen during upload; 'other' documents are stored as reference only without affecting rankings. */
  documentCategory?: DocumentCategory;
  /** Physical file type uploaded. */
  documentKind?: DocumentKind;
  mimeType?: string;
  /** 'team' for bulk Admin PDF Statistics Upload; 'individual' for single-player profile upload. */
  uploadScope?: 'team' | 'individual';
  /** Linked FCC Player ID for individual player documents. */
  targetPlayerId?: string;
  targetPlayerName?: string;
  /** Whether Admin explicitly verified the extracted player name matches the target profile. */
  identityVerified?: boolean;
  notes?: string;
  /** Compressed preview image data URL for uploaded scorecard photos (<= 300KB). */
  previewDataUrl?: string;
  /** Optional short raw extracted text preview for audit/verification. */
  extractedRawText?: string;
  extractionMethod: PdfExtractionMethod;
  status: PdfImportStatus;
  uploadedAt: string;
  updatedAt: string;
  detectedColumns: string[];
  warnings: string[];
  battingRows?: PdfBattingRow[];
  bowlingRows?: PdfBowlingRow[];
  /** Stored only for small PDFs (<= 350KB) to enable one-click offline reprocessing. */
  storedPdfBase64?: string;
}

/** Official FCC Batting Ranking point rules (editable in Admin Panel). */
export interface BattingRulesConfig {
  runPoint: number;
  regular30: number;
  regular50: number;
  regular70: number;
  regular100: number;
  final30: number;
  final50: number;
  final70: number;
  final100: number;
  duckPenalty: number;
  notOutBonus: number;
  srMinBalls: number;
  srBelow100: number;
  sr100to129: number;
  sr130to149: number;
  sr150to169: number;
  sr170to199: number;
  sr200Plus: number;
  skippedDecayRate: number; // 0.20 = 20% reduction once per skipped season
}

export const DEFAULT_BATTING_RULES: BattingRulesConfig = {
  runPoint: 1,
  regular30: 5,
  regular50: 10,
  regular70: 15,
  regular100: 25,
  final30: 10,
  final50: 15,
  final70: 20,
  final100: 30,
  duckPenalty: -5,
  notOutBonus: 3,
  srMinBalls: 15,
  srBelow100: -2,
  sr100to129: 0,
  sr130to149: 2,
  sr150to169: 4,
  sr170to199: 6,
  sr200Plus: 8,
  skippedDecayRate: 0.2,
};

export interface BowlingEconomyTier {
  id: string;
  label: string;
  minEconomy: number;
  maxEconomy: number | null; // null = no upper limit (e.g. 10.00+)
  points: number;
}

/**
 * Official FCC Bowling Ranking rules (Big Format).
 * Pre-configured with the official Big Format scoring values and career economy tiers.
 */
export interface BowlingRulesConfig {
  configured: boolean;
  wicketPoint: number;
  finalWicketBonus: number;
  maidenPoint: number;
  hatTrickPoint: number;
  dotBallPoint: number;
  runConcededPenalty: number;
  widePenalty: number;
  noBallPenalty: number;
  bonus3W: number;
  bonus4W: number;
  bonus5W: number;
  final3WBonus: number;
  final4WBonus: number;
  final5WBonus: number;
  economyMinBalls: number;
  economyTiers: BowlingEconomyTier[];
  skippedDecayRate: number;
  updatedAt?: string;
}

export const OFFICIAL_BIG_FORMAT_ECONOMY_TIERS: BowlingEconomyTier[] = [
  { id: 'eco-lte-6', label: '≤ 6.00', minEconomy: 0, maxEconomy: 6.0, points: 10 },
  { id: 'eco-601-799', label: '6.01 – 7.99', minEconomy: 6.01, maxEconomy: 7.99, points: 7 },
  { id: 'eco-800-999', label: '8.00 – 9.99', minEconomy: 8.0, maxEconomy: 9.99, points: 3 },
  { id: 'eco-1000-1500', label: '10.00 – 15.00', minEconomy: 10.0, maxEconomy: 15.0, points: -3 },
  { id: 'eco-gt-1500', label: '> 15.00', minEconomy: 15.01, maxEconomy: null, points: -5 },
];

export const DEFAULT_BOWLING_RULES: BowlingRulesConfig = {
  configured: true,
  wicketPoint: 10,
  finalWicketBonus: 0,
  maidenPoint: 3,
  hatTrickPoint: 10,
  dotBallPoint: 0,
  runConcededPenalty: 0,
  widePenalty: 0,
  noBallPenalty: 0,
  bonus3W: 5,
  bonus4W: 10,
  bonus5W: 20,
  final3WBonus: 10,
  final4WBonus: 15,
  final5WBonus: 25,
  economyMinBalls: 18, // 3.0 overs minimum across entire career
  economyTiers: OFFICIAL_BIG_FORMAT_ECONOMY_TIERS,
  skippedDecayRate: 0.2,
};

export interface FormatMidSeasonEligibility {
  season2: number | null;
  season3: number | null;
  season4: number | null;
  season5: number | null;
  season6: number | null;
}

export interface CategoryEligibilityConfig {
  BIG: FormatMidSeasonEligibility;
  MINI: FormatMidSeasonEligibility;
}

export interface EligibilityRulesConfig {
  batting: CategoryEligibilityConfig;
  bowling: CategoryEligibilityConfig;
}

export const DEFAULT_ELIGIBILITY_RULES: EligibilityRulesConfig = {
  batting: {
    BIG: { season2: 5, season3: 5, season4: 5, season5: 5, season6: 5 },
    MINI: { season2: 5, season3: 5, season4: 5, season5: 5, season6: 5 },
  },
  bowling: {
    BIG: { season2: 5, season3: 5, season4: 5, season5: 5, season6: 5 },
    MINI: { season2: 5, season3: 5, season4: 5, season5: 5, season6: 5 },
  },
};

export interface ManagedSeason {
  id: string;
  seasonNumber: number;
  name: string;
  format: TournamentFormat;
  status: TournamentStatus;
  startDate: string;
  endDate?: string;
}

export interface PointBreakdownLine {
  key: string;
  category: string;
  statistic: string;
  points: number;
}

export interface BattingSeasonBreakdown {
  entryId: string;
  seasonNumber: number;
  teamId: string;
  teamName: string;
  innings: number;
  runs: number;
  ballsFaced: number;
  strikeRate: number;
  count30: number;
  count50: number;
  count70: number;
  count100: number;
  final30: number;
  final50: number;
  final70: number;
  final100: number;
  ducks: number;
  notOuts: number;
  runPoints: number;
  regular30Points: number;
  regular50Points: number;
  regular70Points: number;
  regular100Points: number;
  final30Points: number;
  final50Points: number;
  final70Points: number;
  final100Points: number;
  duckPenaltyPoints: number;
  notOutBonusPoints: number;
  strikeRatePoints: number;
  totalPoints: number;
  rating: number;
}

export interface PlayerParticipationHistoryRow {
  seasonNumber: number;
  label: string;
  status: 'Active' | 'Skipped' | 'Returned';
  teamName: string;
  inningsInSeason: number;
  seasonEarned: number | null;
  previousBalance: number;
  deduction: number;
  effectiveBalance: number;
}

export interface BattingPlayerRankingRow {
  player: Player;
  rank: number | null; // null when ineligible
  isTied: boolean;
  rankDelta?: number | null;
  isEligible: boolean;
  minInningsRequired: number;
  format: TournamentFormat;
  primaryTeamId: string;
  primaryTeamName: string;
  latestTeamName: string;
  latestTeamColor: string | null;
  totalInnings: number;
  totalRuns: number;
  totalBallsFaced: number;
  overallStrikeRate: number;
  total30: number;
  total50: number;
  total70: number;
  total100: number;
  totalFinal30: number;
  totalFinal50: number;
  totalFinal70: number;
  totalFinal100: number;
  totalDucks: number;
  totalNotOuts: number;
  sumRunPoints: number;
  sumRegular30Points: number;
  sumRegular50Points: number;
  sumRegular70Points: number;
  sumRegular100Points: number;
  sumFinal30Points: number;
  sumFinal50Points: number;
  sumFinal70Points: number;
  sumFinal100Points: number;
  sumDuckPenaltyPoints: number;
  sumNotOutBonusPoints: number;
  sumStrikeRatePoints: number;
  rawEarnedPoints: number;
  totalSkipDeduction: number;
  effectivePoints: number; // Full precision internal -> rounded only for display
  rating: number; // effectivePoints / totalInnings
  firstParticipationSeason: number;
  seasonsPlayed: number;
  seasonsSkipped: number;
  breakdown: PointBreakdownLine[];
  seasonHistory: BattingSeasonBreakdown[];
  participationHistory: PlayerParticipationHistoryRow[];
}

export interface BattingRankingResult {
  format: TournamentFormat;
  snapshotSeason: number | null; // null = LATEST
  availableSeasons: number[];
  completedSeasonsCount: number;
  minInningsRequired: number | null; // Resolved dynamically by season (S1=3, S2-S7=5, S8+=10)
  eligibilityConfigured: boolean;
  eligibleRows: BattingPlayerRankingRow[];
  ineligibleRows: BattingPlayerRankingRow[];
  allRows: BattingPlayerRankingRow[];
}

export interface BowlingSeasonBreakdown {
  entryId: string;
  seasonNumber: number;
  teamId: string;
  teamName: string;
  matches: number;
  innings: number;
  overs: number;
  ballsBowled: number;
  runsConceded: number;
  wickets: number;
  maidens: number;
  dotBalls: number;
  wides: number;
  noBalls: number;
  count3W: number;
  count4W: number;
  count5W: number;
  final3W: number;
  final4W: number;
  final5W: number;
  hatTricks: number;
  finalWickets: number;
  economyRate: number;
  totalPoints: number | null;
  rating: number | null;
}

export interface BowlingPlayerRankingRow {
  player: Player;
  rank: number | null;
  isTied: boolean;
  rankDelta?: number | null;
  isEligible: boolean;
  minInningsRequired: number;
  format: TournamentFormat;
  primaryTeamId: string;
  primaryTeamName: string;
  latestTeamName: string;
  latestTeamColor: string | null;
  totalMatches: number;
  totalInnings: number;
  totalBallsBowled: number;
  totalOversDisplay: string;
  totalRunsConceded: number;
  totalWickets: number;
  totalMaidens: number;
  totalDotBalls: number;
  totalWides: number;
  totalNoBalls: number;
  total3W: number;
  total4W: number;
  total5W: number;
  totalFinal3W: number;
  totalFinal4W: number;
  totalFinal5W: number;
  totalHatTricks: number;
  totalFinalWickets: number;
  overallEconomy: number;
  sumWicketPoints: number | null;
  sumFinalWicketPoints: number | null;
  sumMaidenPoints: number | null;
  sumHatTrickPoints: number | null;
  sumDotBallPoints: number | null;
  sumRunConcededPoints: number | null;
  sumWidePoints: number | null;
  sumNoBallPoints: number | null;
  sum3WPoints: number | null;
  sum4WPoints: number | null;
  sum5WPoints: number | null;
  sumFinal3WPoints: number | null;
  sumFinal4WPoints: number | null;
  sumFinal5WPoints: number | null;
  sumEconomyPoints: number | null;
  rawEarnedPoints: number | null;
  totalSkipDeduction: number | null;
  effectivePoints: number | null;
  rating: number | null;
  firstParticipationSeason: number;
  seasonsPlayed: number;
  seasonsSkipped: number;
  breakdown: PointBreakdownLine[];
  seasonHistory: BowlingSeasonBreakdown[];
  participationHistory: PlayerParticipationHistoryRow[];
}

export interface BowlingRankingResult {
  format: TournamentFormat;
  snapshotSeason: number | null;
  availableSeasons: number[];
  completedSeasonsCount: number;
  minInningsRequired: number | null;
  eligibilityConfigured: boolean;
  rulesConfigured: boolean;
  eligibleRows: BowlingPlayerRankingRow[];
  ineligibleRows: BowlingPlayerRankingRow[];
  allRows: BowlingPlayerRankingRow[];
}

export type AllRounderSelectionMode = 'career' | 'after_season' | 'single_season';

export interface AllRounderPlayerRankingRow {
  player: Player;
  rank: number | null;
  isTied: boolean;
  rankDelta?: number | null;
  format: TournamentFormat;
  battingRating: number | null;
  bowlingRating: number | null;
  allRounderRating: number | null;
  battingEffectivePoints: number | null;
  bowlingEffectivePoints: number | null;
  battingInnings: number;
  bowlingInnings: number;
  totalInnings: number;
  minInningsRequired: number;
  battingMinInnings: number;
  bowlingMinInnings: number;
  latestTeamName: string;
  latestTeamColor: string | null;
  isQualified: boolean;
  exclusionReason: string | null;
}

export interface AllRounderRankingResult {
  format: TournamentFormat;
  mode: AllRounderSelectionMode;
  selectedSeason: number | null;
  availableSeasons: number[];
  completedSeasonsCount: number;
  minInningsRequired: number | null;
  bowlingRulesConfigured: boolean;
  eligibleRows: AllRounderPlayerRankingRow[];
  excludedRows: AllRounderPlayerRankingRow[];
  allRows: AllRounderPlayerRankingRow[];
}

