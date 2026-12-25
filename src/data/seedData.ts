import { FCCDatabase } from '../types/fcc';

export const MIGHTY_AVENGERS_CREST = '/src/assets/images/mighty_avengers_crest_1798187970939.jpg';
export const STADIUM_HERO_IMAGE = '/src/assets/images/hero_cricket_stadium_1798187971381.jpg';

/**
 * Rich, realistic FCC multi-season dataset (S-1, S-2, S-3 across BIG & MINI).
 * Every ranking, rating, streak bonus, undefeated bonus, no-win penalty,
 * and skipped-season deduction is computed dynamically from these raw records.
 */
export function createSeedDatabase(): FCCDatabase {
  return {
    version: 1,
    lastUpdated: new Date().toISOString(),
    teams: [
      {
        id: 'team-mighty-avengers',
        name: 'Mighty Avengers',
        shortCode: 'MA',
        primaryColor: '#DC2626',
        secondaryColor: '#0A0A0B',
        logoUrl: MIGHTY_AVENGERS_CREST,
        joinedSeason: 1,
        isFeatured: true,
      },
      {
        id: 'team-royal-strikers',
        name: 'Royal Strikers',
        shortCode: 'RS',
        primaryColor: '#18181B',
        secondaryColor: '#DC2626',
        joinedSeason: 1,
      },
      {
        id: 'team-thunder-kings',
        name: 'Thunder Kings',
        shortCode: 'TK',
        primaryColor: '#991B1B',
        secondaryColor: '#FFFFFF',
        joinedSeason: 1,
      },
      {
        id: 'team-iron-titans',
        name: 'Iron Titans',
        shortCode: 'IT',
        primaryColor: '#27272A',
        secondaryColor: '#71717A',
        joinedSeason: 1,
      },
      {
        id: 'team-blazing-hawks',
        name: 'Blazing Hawks',
        shortCode: 'BH',
        primaryColor: '#B91C1C',
        secondaryColor: '#18181B',
        joinedSeason: 1,
      },
      {
        id: 'team-shadow-warriors',
        name: 'Shadow Warriors',
        shortCode: 'SW',
        primaryColor: '#09090B',
        secondaryColor: '#52525B',
        joinedSeason: 2,
      },
    ],
    tournaments: [
      // S-1 BIG (Completed) — Mighty Avengers win Undefeated Championship (+80 +10)!
      {
        id: 't-s1-big',
        name: 'FCC Premier Cup S-1',
        seasonNumber: 1,
        format: 'BIG',
        status: 'completed',
        startDate: '2025-01-10',
        endDate: '2025-02-02',
        notes: 'Inaugural FCC Big Tournament. Mighty Avengers completed an undefeated run.',
        standings: [
          { teamId: 'team-mighty-avengers', participationStatus: 'participated', position: 'champion' },
          { teamId: 'team-royal-strikers', participationStatus: 'participated', position: 'runner_up' },
          { teamId: 'team-thunder-kings', participationStatus: 'participated', position: 'third_knockout' },
          { teamId: 'team-iron-titans', participationStatus: 'participated', position: 'fourth_knockout' },
          { teamId: 'team-blazing-hawks', participationStatus: 'participated', position: 'fifth_group' },
          { teamId: 'team-shadow-warriors', participationStatus: 'not_registered' },
        ],
      },
      // S-1 MINI (Completed) — Thunder Kings Champion, Iron Titans Runner-up
      {
        id: 't-s1-mini',
        name: 'FCC Blitz Mini S-1',
        seasonNumber: 1,
        format: 'MINI',
        status: 'completed',
        startDate: '2025-02-15',
        endDate: '2025-02-28',
        notes: 'Fast-paced 8-over Mini Tournament.',
        standings: [
          { teamId: 'team-thunder-kings', participationStatus: 'participated', position: 'champion' },
          { teamId: 'team-iron-titans', participationStatus: 'participated', position: 'runner_up' },
          { teamId: 'team-mighty-avengers', participationStatus: 'participated', position: 'third_knockout' },
          { teamId: 'team-royal-strikers', participationStatus: 'participated', position: 'fourth_group' },
          { teamId: 'team-blazing-hawks', participationStatus: 'participated', position: 'did_not_qualify' },
          { teamId: 'team-shadow-warriors', participationStatus: 'not_registered' },
        ],
      },
      // S-2 BIG (Completed) — Royal Strikers Champion, Shadow Warriors debuts! Blazing Hawks skipped (-20%)
      {
        id: 't-s2-big',
        name: 'FCC Champions Shield S-2',
        seasonNumber: 2,
        format: 'BIG',
        status: 'completed',
        startDate: '2025-04-05',
        endDate: '2025-05-01',
        notes: 'Shadow Warriors entered FCC. Blazing Hawks skipped S-2 after joining.',
        standings: [
          { teamId: 'team-royal-strikers', participationStatus: 'participated', position: 'champion' },
          { teamId: 'team-mighty-avengers', participationStatus: 'participated', position: 'runner_up' },
          { teamId: 'team-shadow-warriors', participationStatus: 'participated', position: 'third_knockout' },
          { teamId: 'team-thunder-kings', participationStatus: 'participated', position: 'fourth_knockout' },
          { teamId: 'team-iron-titans', participationStatus: 'participated', position: 'fifth_group' },
          { teamId: 'team-blazing-hawks', participationStatus: 'skipped' },
        ],
      },
      // S-2 MINI (Completed) — Mighty Avengers Champion!
      {
        id: 't-s2-mini',
        name: 'FCC Knockout Sprint S-2',
        seasonNumber: 2,
        format: 'MINI',
        status: 'completed',
        startDate: '2025-06-10',
        endDate: '2025-06-22',
        notes: 'Mighty Avengers claimed their first Mini trophy.',
        standings: [
          { teamId: 'team-mighty-avengers', participationStatus: 'participated', position: 'champion' },
          { teamId: 'team-shadow-warriors', participationStatus: 'participated', position: 'runner_up' },
          { teamId: 'team-royal-strikers', participationStatus: 'participated', position: 'third_knockout' },
          { teamId: 'team-thunder-kings', participationStatus: 'participated', position: 'fourth_knockout' },
          { teamId: 'team-iron-titans', participationStatus: 'participated', position: 'fifth_group' },
          { teamId: 'team-blazing-hawks', participationStatus: 'participated', position: 'sixth_group' },
        ],
      },
      // S-3 BIG (Completed) — Mighty Avengers reclaim Big crown! Iron Titans go winless (-10).
      {
        id: 't-s3-big',
        name: 'FCC Grand Trophy S-3',
        seasonNumber: 3,
        format: 'BIG',
        status: 'completed',
        startDate: '2025-08-12',
        endDate: '2025-09-07',
        notes: 'Intense 6-team Big league with knockouts.',
        standings: [
          { teamId: 'team-mighty-avengers', participationStatus: 'participated', position: 'champion' },
          { teamId: 'team-thunder-kings', participationStatus: 'participated', position: 'runner_up' },
          { teamId: 'team-royal-strikers', participationStatus: 'participated', position: 'third_knockout' },
          { teamId: 'team-shadow-warriors', participationStatus: 'participated', position: 'fourth_knockout' },
          { teamId: 'team-blazing-hawks', participationStatus: 'participated', position: 'fifth_group' },
          { teamId: 'team-iron-titans', participationStatus: 'participated', position: 'sixth_group' },
        ],
      },
      // S-3 MINI (Completed) — Royal Strikers Champion (Undefeated!)
      {
        id: 't-s3-mini',
        name: 'FCC Super Sixes S-3',
        seasonNumber: 3,
        format: 'MINI',
        status: 'completed',
        startDate: '2025-10-03',
        endDate: '2025-10-16',
        notes: 'Short-format championship swept by Royal Strikers.',
        standings: [
          { teamId: 'team-royal-strikers', participationStatus: 'participated', position: 'champion' },
          { teamId: 'team-mighty-avengers', participationStatus: 'participated', position: 'runner_up' },
          { teamId: 'team-blazing-hawks', participationStatus: 'participated', position: 'third_knockout' },
          { teamId: 'team-thunder-kings', participationStatus: 'participated', position: 'fourth_knockout' },
          { teamId: 'team-shadow-warriors', participationStatus: 'participated', position: 'fifth_group' },
          { teamId: 'team-iron-titans', participationStatus: 'skipped' },
        ],
      },
    ],
    matches: [
      // ================= S-1 BIG =================
      { id: 'm-s1b-1', tournamentId: 't-s1-big', matchNumber: 1, date: '2025-01-10', stage: 'group', stageLabel: 'League M1', teamAId: 'team-mighty-avengers', teamBId: 'team-royal-strikers', outcome: 'teamA', venue: 'Central Oval', margin: 'by 24 runs' },
      { id: 'm-s1b-2', tournamentId: 't-s1-big', matchNumber: 2, date: '2025-01-12', stage: 'group', stageLabel: 'League M2', teamAId: 'team-thunder-kings', teamBId: 'team-blazing-hawks', outcome: 'teamA', venue: 'North Turf', margin: 'by 5 wickets' },
      { id: 'm-s1b-3', tournamentId: 't-s1-big', matchNumber: 3, date: '2025-01-14', stage: 'group', stageLabel: 'League M3', teamAId: 'team-iron-titans', teamBId: 'team-blazing-hawks', outcome: 'teamA', venue: 'Central Oval', margin: 'by 14 runs' },
      { id: 'm-s1b-4', tournamentId: 't-s1-big', matchNumber: 4, date: '2025-01-16', stage: 'group', stageLabel: 'League M4', teamAId: 'team-mighty-avengers', teamBId: 'team-thunder-kings', outcome: 'teamA', venue: 'Central Oval', margin: 'by 6 wickets' },
      { id: 'm-s1b-5', tournamentId: 't-s1-big', matchNumber: 5, date: '2025-01-18', stage: 'group', stageLabel: 'League M5', teamAId: 'team-royal-strikers', teamBId: 'team-iron-titans', outcome: 'teamA', venue: 'East Arena', margin: 'by 31 runs' },
      { id: 'm-s1b-6', tournamentId: 't-s1-big', matchNumber: 6, date: '2025-01-20', stage: 'group', stageLabel: 'League M6', teamAId: 'team-mighty-avengers', teamBId: 'team-iron-titans', outcome: 'teamA', venue: 'Central Oval', margin: 'by 8 wickets' },
      { id: 'm-s1b-7', tournamentId: 't-s1-big', matchNumber: 7, date: '2025-01-22', stage: 'group', stageLabel: 'League M7', teamAId: 'team-royal-strikers', teamBId: 'team-blazing-hawks', outcome: 'teamA', venue: 'North Turf', margin: 'by 42 runs' },
      { id: 'm-s1b-8', tournamentId: 't-s1-big', matchNumber: 8, date: '2025-01-24', stage: 'group', stageLabel: 'League M8', teamAId: 'team-thunder-kings', teamBId: 'team-iron-titans', outcome: 'teamA', venue: 'East Arena', margin: 'by 3 wickets' },
      { id: 'm-s1b-9', tournamentId: 't-s1-big', matchNumber: 9, date: '2025-01-26', stage: 'knockout', stageLabel: 'Semi-Final 1', teamAId: 'team-mighty-avengers', teamBId: 'team-iron-titans', outcome: 'teamA', venue: 'Central Oval', margin: 'by 38 runs' },
      { id: 'm-s1b-10', tournamentId: 't-s1-big', matchNumber: 10, date: '2025-01-28', stage: 'knockout', stageLabel: 'Semi-Final 2', teamAId: 'team-royal-strikers', teamBId: 'team-thunder-kings', outcome: 'teamA', venue: 'Central Oval', margin: 'by 4 wickets' },
      { id: 'm-s1b-11', tournamentId: 't-s1-big', matchNumber: 11, date: '2025-01-31', stage: 'knockout', stageLabel: '3rd Place Playoff', teamAId: 'team-thunder-kings', teamBId: 'team-iron-titans', outcome: 'teamA', venue: 'North Turf', margin: 'by 19 runs' },
      { id: 'm-s1b-12', tournamentId: 't-s1-big', matchNumber: 12, date: '2025-02-02', stage: 'knockout', stageLabel: 'Final', teamAId: 'team-mighty-avengers', teamBId: 'team-royal-strikers', outcome: 'teamA', venue: 'Central Oval', margin: 'by 21 runs' },

      // ================= S-1 MINI =================
      { id: 'm-s1m-1', tournamentId: 't-s1-mini', matchNumber: 1, date: '2025-02-15', stage: 'group', stageLabel: 'Group M1', teamAId: 'team-thunder-kings', teamBId: 'team-mighty-avengers', outcome: 'teamA', venue: 'West Box', margin: 'by 9 runs' },
      { id: 'm-s1m-2', tournamentId: 't-s1-mini', matchNumber: 2, date: '2025-02-17', stage: 'group', stageLabel: 'Group M2', teamAId: 'team-iron-titans', teamBId: 'team-royal-strikers', outcome: 'teamA', venue: 'West Box', margin: 'by 2 wickets' },
      { id: 'm-s1m-3', tournamentId: 't-s1-mini', matchNumber: 3, date: '2025-02-19', stage: 'group', stageLabel: 'Group M3', teamAId: 'team-mighty-avengers', teamBId: 'team-blazing-hawks', outcome: 'teamA', venue: 'West Box', margin: 'by 27 runs' },
      { id: 'm-s1m-4', tournamentId: 't-s1-mini', matchNumber: 4, date: '2025-02-21', stage: 'group', stageLabel: 'Group M4', teamAId: 'team-thunder-kings', teamBId: 'team-royal-strikers', outcome: 'teamA', venue: 'West Box', margin: 'by 16 runs' },
      { id: 'm-s1m-5', tournamentId: 't-s1-mini', matchNumber: 5, date: '2025-02-23', stage: 'group', stageLabel: 'Group M5', teamAId: 'team-iron-titans', teamBId: 'team-blazing-hawks', outcome: 'draw', venue: 'West Box', margin: 'Tie' },
      { id: 'm-s1m-6', tournamentId: 't-s1-mini', matchNumber: 6, date: '2025-02-25', stage: 'knockout', stageLabel: 'Semi-Final 1', teamAId: 'team-thunder-kings', teamBId: 'team-mighty-avengers', outcome: 'teamA', venue: 'West Box', margin: 'by 6 runs' },
      { id: 'm-s1m-7', tournamentId: 't-s1-mini', matchNumber: 7, date: '2025-02-28', stage: 'knockout', stageLabel: 'Final', teamAId: 'team-thunder-kings', teamBId: 'team-iron-titans', outcome: 'teamA', venue: 'West Box', margin: 'by 5 wickets' },

      // ================= S-2 BIG =================
      { id: 'm-s2b-1', tournamentId: 't-s2-big', matchNumber: 1, date: '2025-04-05', stage: 'group', stageLabel: 'League M1', teamAId: 'team-royal-strikers', teamBId: 'team-mighty-avengers', outcome: 'teamA', venue: 'Central Oval', margin: 'by 12 runs' },
      { id: 'm-s2b-2', tournamentId: 't-s2-big', matchNumber: 2, date: '2025-04-08', stage: 'group', stageLabel: 'League M2', teamAId: 'team-shadow-warriors', teamBId: 'team-iron-titans', outcome: 'teamA', venue: 'East Arena', margin: 'by 7 wickets' },
      { id: 'm-s2b-3', tournamentId: 't-s2-big', matchNumber: 3, date: '2025-04-11', stage: 'group', stageLabel: 'League M3', teamAId: 'team-mighty-avengers', teamBId: 'team-thunder-kings', outcome: 'teamA', venue: 'Central Oval', margin: 'by 29 runs' },
      { id: 'm-s2b-4', tournamentId: 't-s2-big', matchNumber: 4, date: '2025-04-14', stage: 'group', stageLabel: 'League M4', teamAId: 'team-royal-strikers', teamBId: 'team-shadow-warriors', outcome: 'teamA', venue: 'North Turf', margin: 'by 4 wickets' },
      { id: 'm-s2b-5', tournamentId: 't-s2-big', matchNumber: 5, date: '2025-04-17', stage: 'group', stageLabel: 'League M5', teamAId: 'team-shadow-warriors', teamBId: 'team-thunder-kings', outcome: 'teamA', venue: 'East Arena', margin: 'by 18 runs' },
      { id: 'm-s2b-6', tournamentId: 't-s2-big', matchNumber: 6, date: '2025-04-20', stage: 'group', stageLabel: 'League M6', teamAId: 'team-thunder-kings', teamBId: 'team-iron-titans', outcome: 'teamA', venue: 'North Turf', margin: 'by 5 wickets' },
      { id: 'm-s2b-7', tournamentId: 't-s2-big', matchNumber: 7, date: '2025-04-24', stage: 'knockout', stageLabel: 'Semi-Final 1', teamAId: 'team-royal-strikers', teamBId: 'team-thunder-kings', outcome: 'teamA', venue: 'Central Oval', margin: 'by 33 runs' },
      { id: 'm-s2b-8', tournamentId: 't-s2-big', matchNumber: 8, date: '2025-04-26', stage: 'knockout', stageLabel: 'Semi-Final 2', teamAId: 'team-mighty-avengers', teamBId: 'team-shadow-warriors', outcome: 'teamA', venue: 'Central Oval', margin: 'by 6 wickets' },
      { id: 'm-s2b-9', tournamentId: 't-s2-big', matchNumber: 9, date: '2025-04-28', stage: 'knockout', stageLabel: '3rd Place Playoff', teamAId: 'team-shadow-warriors', teamBId: 'team-thunder-kings', outcome: 'teamA', venue: 'North Turf', margin: 'by 22 runs' },
      { id: 'm-s2b-10', tournamentId: 't-s2-big', matchNumber: 10, date: '2025-05-01', stage: 'knockout', stageLabel: 'Final', teamAId: 'team-royal-strikers', teamBId: 'team-mighty-avengers', outcome: 'teamA', venue: 'Central Oval', margin: 'by 11 runs' },

      // ================= S-2 MINI =================
      { id: 'm-s2m-1', tournamentId: 't-s2-mini', matchNumber: 1, date: '2025-06-10', stage: 'group', stageLabel: 'Group M1', teamAId: 'team-mighty-avengers', teamBId: 'team-blazing-hawks', outcome: 'teamA', venue: 'West Box', margin: 'by 34 runs' },
      { id: 'm-s2m-2', tournamentId: 't-s2-mini', matchNumber: 2, date: '2025-06-12', stage: 'group', stageLabel: 'Group M2', teamAId: 'team-shadow-warriors', teamBId: 'team-iron-titans', outcome: 'teamA', venue: 'West Box', margin: 'by 6 wickets' },
      { id: 'm-s2m-3', tournamentId: 't-s2-mini', matchNumber: 3, date: '2025-06-14', stage: 'group', stageLabel: 'Group M3', teamAId: 'team-royal-strikers', teamBId: 'team-thunder-kings', outcome: 'teamA', venue: 'West Box', margin: 'by 8 runs' },
      { id: 'm-s2m-4', tournamentId: 't-s2-mini', matchNumber: 4, date: '2025-06-16', stage: 'group', stageLabel: 'Group M4', teamAId: 'team-mighty-avengers', teamBId: 'team-iron-titans', outcome: 'teamA', venue: 'West Box', margin: 'by 7 wickets' },
      { id: 'm-s2m-5', tournamentId: 't-s2-mini', matchNumber: 5, date: '2025-06-18', stage: 'knockout', stageLabel: 'Semi-Final 1', teamAId: 'team-mighty-avengers', teamBId: 'team-royal-strikers', outcome: 'teamA', venue: 'West Box', margin: 'by 15 runs' },
      { id: 'm-s2m-6', tournamentId: 't-s2-mini', matchNumber: 6, date: '2025-06-20', stage: 'knockout', stageLabel: 'Semi-Final 2', teamAId: 'team-shadow-warriors', teamBId: 'team-thunder-kings', outcome: 'teamA', venue: 'West Box', margin: 'by 3 wickets' },
      { id: 'm-s2m-7', tournamentId: 't-s2-mini', matchNumber: 7, date: '2025-06-22', stage: 'knockout', stageLabel: 'Final', teamAId: 'team-mighty-avengers', teamBId: 'team-shadow-warriors', outcome: 'teamA', venue: 'West Box', margin: 'by 19 runs' },

      // ================= S-3 BIG =================
      { id: 'm-s3b-1', tournamentId: 't-s3-big', matchNumber: 1, date: '2025-08-12', stage: 'group', stageLabel: 'League M1', teamAId: 'team-mighty-avengers', teamBId: 'team-iron-titans', outcome: 'teamA', venue: 'Central Oval', margin: 'by 52 runs' },
      { id: 'm-s3b-2', tournamentId: 't-s3-big', matchNumber: 2, date: '2025-08-15', stage: 'group', stageLabel: 'League M2', teamAId: 'team-thunder-kings', teamBId: 'team-royal-strikers', outcome: 'teamA', venue: 'North Turf', margin: 'by 4 wickets' },
      { id: 'm-s3b-3', tournamentId: 't-s3-big', matchNumber: 3, date: '2025-08-18', stage: 'group', stageLabel: 'League M3', teamAId: 'team-blazing-hawks', teamBId: 'team-iron-titans', outcome: 'teamA', venue: 'East Arena', margin: 'by 17 runs' },
      { id: 'm-s3b-4', tournamentId: 't-s3-big', matchNumber: 4, date: '2025-08-21', stage: 'group', stageLabel: 'League M4', teamAId: 'team-shadow-warriors', teamBId: 'team-iron-titans', outcome: 'teamA', venue: 'Central Oval', margin: 'by 6 wickets' },
      { id: 'm-s3b-5', tournamentId: 't-s3-big', matchNumber: 5, date: '2025-08-24', stage: 'group', stageLabel: 'League M5', teamAId: 'team-mighty-avengers', teamBId: 'team-blazing-hawks', outcome: 'teamA', venue: 'Central Oval', margin: 'by 31 runs' },
      { id: 'm-s3b-6', tournamentId: 't-s3-big', matchNumber: 6, date: '2025-08-27', stage: 'group', stageLabel: 'League M6', teamAId: 'team-royal-strikers', teamBId: 'team-shadow-warriors', outcome: 'teamA', venue: 'North Turf', margin: 'by 9 runs' },
      { id: 'm-s3b-7', tournamentId: 't-s3-big', matchNumber: 7, date: '2025-08-30', stage: 'group', stageLabel: 'League M7', teamAId: 'team-thunder-kings', teamBId: 'team-mighty-avengers', outcome: 'teamA', venue: 'Central Oval', margin: 'by 2 wickets' },
      { id: 'm-s3b-8', tournamentId: 't-s3-big', matchNumber: 8, date: '2025-09-02', stage: 'knockout', stageLabel: 'Semi-Final 1', teamAId: 'team-mighty-avengers', teamBId: 'team-royal-strikers', outcome: 'teamA', venue: 'Central Oval', margin: 'by 28 runs' },
      { id: 'm-s3b-9', tournamentId: 't-s3-big', matchNumber: 9, date: '2025-09-04', stage: 'knockout', stageLabel: 'Semi-Final 2', teamAId: 'team-thunder-kings', teamBId: 'team-shadow-warriors', outcome: 'teamA', venue: 'Central Oval', margin: 'by 5 wickets' },
      { id: 'm-s3b-10', tournamentId: 't-s3-big', matchNumber: 10, date: '2025-09-07', stage: 'knockout', stageLabel: 'Final', teamAId: 'team-mighty-avengers', teamBId: 'team-thunder-kings', outcome: 'teamA', venue: 'Central Oval', margin: 'by 36 runs' },

      // ================= S-3 MINI =================
      { id: 'm-s3m-1', tournamentId: 't-s3-mini', matchNumber: 1, date: '2025-10-03', stage: 'group', stageLabel: 'Group M1', teamAId: 'team-royal-strikers', teamBId: 'team-mighty-avengers', outcome: 'teamA', venue: 'West Box', margin: 'by 14 runs' },
      { id: 'm-s3m-2', tournamentId: 't-s3-mini', matchNumber: 2, date: '2025-10-05', stage: 'group', stageLabel: 'Group M2', teamAId: 'team-blazing-hawks', teamBId: 'team-shadow-warriors', outcome: 'teamA', venue: 'West Box', margin: 'by 4 wickets' },
      { id: 'm-s3m-3', tournamentId: 't-s3-mini', matchNumber: 3, date: '2025-10-08', stage: 'group', stageLabel: 'Group M3', teamAId: 'team-royal-strikers', teamBId: 'team-thunder-kings', outcome: 'teamA', venue: 'West Box', margin: 'by 20 runs' },
      { id: 'm-s3m-4', tournamentId: 't-s3-mini', matchNumber: 4, date: '2025-10-10', stage: 'group', stageLabel: 'Group M4', teamAId: 'team-mighty-avengers', teamBId: 'team-shadow-warriors', outcome: 'teamA', venue: 'West Box', margin: 'by 8 wickets' },
      { id: 'm-s3m-5', tournamentId: 't-s3-mini', matchNumber: 5, date: '2025-10-12', stage: 'knockout', stageLabel: 'Semi-Final 1', teamAId: 'team-royal-strikers', teamBId: 'team-blazing-hawks', outcome: 'teamA', venue: 'West Box', margin: 'by 11 runs' },
      { id: 'm-s3m-6', tournamentId: 't-s3-mini', matchNumber: 6, date: '2025-10-14', stage: 'knockout', stageLabel: 'Semi-Final 2', teamAId: 'team-mighty-avengers', teamBId: 'team-thunder-kings', outcome: 'teamA', venue: 'West Box', margin: 'by 6 wickets' },
      { id: 'm-s3m-7', tournamentId: 't-s3-mini', matchNumber: 7, date: '2025-10-16', stage: 'knockout', stageLabel: 'Final', teamAId: 'team-royal-strikers', teamBId: 'team-mighty-avengers', outcome: 'teamA', venue: 'West Box', margin: 'by 7 runs' },
    ],
  };
}
