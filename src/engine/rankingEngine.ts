import {
  FCCDatabase,
  MATCH_POINTS,
  MatchRecord,
  PointLedgerEntry,
  RankingCalculationResult,
  RankingFormat,
  STANDING_POINTS_MAP,
  SeasonActivityStatus,
  SeasonParticipationRow,
  SnapshotOption,
  StandingPosition,
  Team,
  TeamRankingStats,
  Tournament,
  TournamentEntryData,
  TournamentFormat,
  TournamentSummaryForTeam,
} from '../types/fcc';

function roundPrecision(n: number): number {
  return Math.round((n + Number.EPSILON) * 10_000) / 10_000;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function round6(n: number): number {
  return Math.round((n + Number.EPSILON) * 1_000_000) / 1_000_000;
}

export function formatLongDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return 'Unknown Date';
  }
  const day = String(date.getDate()).padStart(2, '0');
  const month = date.toLocaleString('en-US', { month: 'long' });
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatSignedPoints(points: number): string {
  const rounded = roundPrecision(points);
  let formatted: string;
  if (Number.isInteger(rounded)) {
    formatted = String(rounded);
  } else {
    const fixed2 = rounded.toFixed(2);
    if (Math.abs(Number.parseFloat(fixed2) - rounded) < 0.0001) {
      formatted = fixed2;
    } else {
      formatted = rounded.toFixed(3).replace(/0+$/, '');
    }
  }
  if (rounded > 0) return `+${formatted}`;
  return formatted;
}

export function formatPointsValue(points: number): string {
  const rounded = roundPrecision(points);
  if (Number.isInteger(rounded)) return String(rounded);
  const fixed2 = rounded.toFixed(2);
  if (Math.abs(Number.parseFloat(fixed2) - rounded) < 0.0001) return fixed2;
  return rounded.toFixed(3).replace(/0+$/, '');
}

export function formatRating(rating: number): string {
  return round2(rating).toFixed(2);
}

/**
 * Pure calculator for a single Tournament Data Entry preview or scoring step.
 */
export function calculateTournamentEntryBreakdown(entry: Omit<TournamentEntryData, 'updatedAt'>) {
  const standingMeta = STANDING_POINTS_MAP[entry.finalStanding];
  const standingPoints = standingMeta.points;
  const undefeatedBonus =
    entry.finalStanding === 'champion' && entry.isUndefeated
      ? MATCH_POINTS.UNDEFEATED_CHAMPION_BONUS
      : 0;
  const qualificationPoints =
    entry.qualificationStatus === 'did_not_qualify'
      ? MATCH_POINTS.DID_NOT_QUALIFY
      : MATCH_POINTS.QUALIFIED;

  const grpWin = Math.max(0, Math.floor(entry.grpWin || 0));
  const knockoutWin = Math.max(0, Math.floor(entry.knockoutWin || 0));
  const grpLose = Math.max(0, Math.floor(entry.grpLose || 0));
  const knockoutLose = Math.max(0, Math.floor(entry.knockoutLose || 0));
  const draw = Math.max(0, Math.floor(entry.draw || 0));
  const totalMatches = grpWin + knockoutWin + grpLose + knockoutLose + draw;

  const matchPoints =
    grpWin * MATCH_POINTS.GROUP_WIN +
    knockoutWin * MATCH_POINTS.KNOCKOUT_WIN +
    grpLose * MATCH_POINTS.GROUP_LOSS +
    knockoutLose * MATCH_POINTS.KNOCKOUT_LOSS +
    draw * MATCH_POINTS.DRAW_OR_NR;

  const streak3Win = Math.max(0, Math.floor(entry.streak3Win || 0));
  const streak3Lose = Math.max(0, Math.floor(entry.streak3Lose || 0));
  const streakWinBonus = streak3Win * MATCH_POINTS.STREAK_3_WIN_BONUS;
  const streakLossPenalty = streak3Lose * MATCH_POINTS.STREAK_3_LOSS_PENALTY;
  const noWinPenalty = entry.noWinEliminated ? MATCH_POINTS.NO_WIN_ELIMINATED_PENALTY : 0;

  const streaksAndBonuses = streakWinBonus + streakLossPenalty + noWinPenalty;
  const finalStandingSubtotal = standingPoints + undefeatedBonus + qualificationPoints;
  const totalPoints = roundPrecision(finalStandingSubtotal + matchPoints + streaksAndBonuses);
  const averageRating = totalMatches > 0 ? round2(totalPoints / totalMatches) : 0;

  return {
    standingPoints,
    undefeatedBonus,
    qualificationPoints,
    finalStandingSubtotal,
    matchPoints,
    totalMatches,
    won: grpWin + knockoutWin,
    lost: grpLose + knockoutLose,
    draw,
    streakWinBonus,
    streakLossPenalty,
    noWinPenalty,
    streaksAndBonuses,
    totalPoints,
    averageRating,
  };
}

export function getCompletedSeasonsForFormat(
  tournaments: Tournament[],
  format: RankingFormat
): number[] {
  const seasons = new Set<number>();
  for (const t of tournaments) {
    if (t.status !== 'completed') continue;
    if (format === 'COMBINED' || t.format === format) {
      seasons.add(t.seasonNumber);
    }
  }
  return Array.from(seasons).sort((a, b) => a - b);
}

export function getSnapshotOptionsForFormat(
  tournaments: Tournament[],
  format: RankingFormat
): SnapshotOption[] {
  const completedSeasons = getCompletedSeasonsForFormat(tournaments, format);
  return [
    { value: 'LATEST', label: 'LATEST', seasonNumber: null },
    ...completedSeasons.map((sn) => ({
      value: `S-${sn}`,
      label: `After S-${sn}`,
      seasonNumber: sn,
    })),
  ];
}

export function parseSnapshotSeason(snapshotValue: string): number | null {
  if (!snapshotValue || snapshotValue === 'LATEST') return null;
  const match = /^S-(\d+)$/.exec(snapshotValue);
  if (!match) return null;
  return Number.parseInt(match[1], 10);
}

function sortMatchesChronologically(matches: MatchRecord[]): MatchRecord[] {
  return [...matches].sort((a, b) => {
    const dateDiff = a.date.localeCompare(b.date);
    if (dateDiff !== 0) return dateDiff;
    if (a.matchNumber !== b.matchNumber) return a.matchNumber - b.matchNumber;
    return a.id.localeCompare(b.id);
  });
}

function sortTournamentsChronologically(tournaments: Tournament[]): Tournament[] {
  return [...tournaments].sort((a, b) => {
    if (a.seasonNumber !== b.seasonNumber) return a.seasonNumber - b.seasonNumber;
    const dateDiff = a.startDate.localeCompare(b.startDate);
    if (dateDiff !== 0) return dateDiff;
    if (a.format !== b.format) return a.format === 'BIG' ? -1 : 1;
    return a.id.localeCompare(b.id);
  });
}

export function didTeamParticipateInTournament(
  tournament: Tournament,
  teamId: string
): boolean {
  const entry = tournament.standings.find((s) => s.teamId === teamId);
  if (!entry) return false;
  return entry.participationStatus === 'participated';
}

interface InternalTeamAccumulator {
  team: Team;
  played: number;
  won: number;
  lost: number;
  drawOrNr: number;
  rawEarnedPoints: number;
  points: number;
  matchPoints: number;
  standingPoints: number;
  bonusAndPenaltyPoints: number;
  skippedDeductions: number;
  firstParticipationSeason: number | null;
  currentParticipationStatus: SeasonActivityStatus | 'Not Started';
  lastSeasonStatus: SeasonActivityStatus | null;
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
  highestFinishRank: number;
  highestFinishLabel: string;
  tournamentHistory: TournamentSummaryForTeam[];
  participationHistory: SeasonParticipationRow[];
  ledger: PointLedgerEntry[];
  overallResultsChrono: ('W' | 'L' | 'D')[];
  seasonEndPoints: Map<number, { points: number; played: number }>;
}

function createAccumulator(team: Team): InternalTeamAccumulator {
  return {
    team,
    played: 0,
    won: 0,
    lost: 0,
    drawOrNr: 0,
    rawEarnedPoints: 0,
    points: 0,
    matchPoints: 0,
    standingPoints: 0,
    bonusAndPenaltyPoints: 0,
    skippedDeductions: 0,
    firstParticipationSeason: null,
    currentParticipationStatus: 'Not Started',
    lastSeasonStatus: null,
    tournamentsParticipated: 0,
    seasonsParticipated: 0,
    tournamentsSkipped: 0,
    championships: 0,
    undefeatedChampionships: 0,
    lastChampionSeason: '-',
    runnerUps: 0,
    thirdPlaces: 0,
    fourthPlaces: 0,
    thirdGroupFinishes: 0,
    fourthGroupFinishes: 0,
    fifthGroupFinishes: 0,
    sixthGroupFinishes: 0,
    dnqCount: 0,
    groupWins: 0,
    knockoutWins: 0,
    groupLosses: 0,
    knockoutLosses: 0,
    streak3Wins: 0,
    streak3Losses: 0,
    noWinEliminatedCount: 0,
    highestFinishRank: 999,
    highestFinishLabel: '—',
    tournamentHistory: [],
    participationHistory: [],
    ledger: [],
    overallResultsChrono: [],
    seasonEndPoints: new Map(),
  };
}

function computeTrailingStreaks(results: ('W' | 'L' | 'D')[]): {
  winStreak: number;
  lossStreak: number;
} {
  if (results.length === 0) return { winStreak: 0, lossStreak: 0 };
  const last = results[results.length - 1];
  if (last === 'D') return { winStreak: 0, lossStreak: 0 };

  let count = 0;
  for (let i = results.length - 1; i >= 0; i--) {
    if (results[i] === last) {
      count++;
    } else {
      break;
    }
  }
  return {
    winStreak: last === 'W' ? count : 0,
    lossStreak: last === 'L' ? count : 0,
  };
}

function calculateRawRows(
  db: FCCDatabase,
  format: RankingFormat,
  cutoffSeason: number | null
): {
  rows: TeamRankingStats[];
  tournamentsIncluded: number;
  matchesIncluded: number;
} {
  const isHistoricalSnapshot = cutoffSeason !== null;

  const relevantTournaments = sortTournamentsChronologically(
    db.tournaments.filter((t) => {
      const formatMatches = format === 'COMBINED' || t.format === format;
      if (!formatMatches) return false;
      if (isHistoricalSnapshot) {
        return t.status === 'completed' && t.seasonNumber <= cutoffSeason;
      }
      return true;
    })
  );

  const matchesByTournament = new Map<string, MatchRecord[]>();
  for (const m of db.matches) {
    const arr = matchesByTournament.get(m.tournamentId) ?? [];
    arr.push(m);
    matchesByTournament.set(m.tournamentId, arr);
  }

  const tournamentsBySeason = new Map<number, Tournament[]>();
  for (const t of relevantTournaments) {
    const list = tournamentsBySeason.get(t.seasonNumber) ?? [];
    list.push(t);
    tournamentsBySeason.set(t.seasonNumber, list);
  }

  const seasonNumbers = Array.from(tournamentsBySeason.keys()).sort((a, b) => a - b);

  const accumulators = new Map<string, InternalTeamAccumulator>();
  for (const team of db.teams) {
    accumulators.set(team.id, createAccumulator(team));
  }

  let totalMatchesIncluded = 0;
  for (const t of relevantTournaments) {
    const matchCount = (matchesByTournament.get(t.id) ?? []).length;
    totalMatchesIncluded += matchCount;
  }

  for (const seasonNumber of seasonNumbers) {
    const seasonTournaments = tournamentsBySeason.get(seasonNumber)!;

    const seasonTeamData = new Map<
      string,
      {
        participatedFormats: Set<TournamentFormat>;
        playedInSeason: number;
        earnedInSeason: number;
      }
    >();

    const ensureSeasonTeam = (teamId: string) => {
      let data = seasonTeamData.get(teamId);
      if (!data) {
        data = {
          participatedFormats: new Set<TournamentFormat>(),
          playedInSeason: 0,
          earnedInSeason: 0,
        };
        seasonTeamData.set(teamId, data);
      }
      return data;
    };

    for (const tournament of seasonTournaments) {
      const sortedMatches = sortMatchesChronologically(matchesByTournament.get(tournament.id) ?? []);
      const standingMap = new Map(tournament.standings.map((s) => [s.teamId, s]));

      const perTeamMatches = new Map<
        string,
        {
          played: number;
          won: number;
          lost: number;
          groupWins: number;
          knockoutWins: number;
          groupLosses: number;
          knockoutLosses: number;
          drawOrNr: number;
          matchPoints: number;
          results: ('W' | 'L' | 'D')[];
          matchRecords: { match: MatchRecord; outcome: 'W' | 'L' | 'D'; pts: number }[];
        }
      >();

      const ensureBucket = (teamId: string) => {
        let b = perTeamMatches.get(teamId);
        if (!b) {
          b = {
            played: 0,
            won: 0,
            lost: 0,
            groupWins: 0,
            knockoutWins: 0,
            groupLosses: 0,
            knockoutLosses: 0,
            drawOrNr: 0,
            matchPoints: 0,
            results: [],
            matchRecords: [],
          };
          perTeamMatches.set(teamId, b);
        }
        return b;
      };

      for (const m of sortedMatches) {
        if (!accumulators.has(m.teamAId) || !accumulators.has(m.teamBId)) continue;
        const bA = ensureBucket(m.teamAId);
        const bB = ensureBucket(m.teamBId);
        bA.played++;
        bB.played++;

        const isKO = m.stage === 'knockout';
        const winPts = isKO ? MATCH_POINTS.KNOCKOUT_WIN : MATCH_POINTS.GROUP_WIN;
        const lossPts = isKO ? MATCH_POINTS.KNOCKOUT_LOSS : MATCH_POINTS.GROUP_LOSS;

        if (m.outcome === 'teamA') {
          bA.won++;
          if (isKO) bA.knockoutWins++;
          else bA.groupWins++;
          bA.matchPoints += winPts;
          bA.results.push('W');
          bA.matchRecords.push({ match: m, outcome: 'W', pts: winPts });

          bB.lost++;
          if (isKO) bB.knockoutLosses++;
          else bB.groupLosses++;
          bB.matchPoints += lossPts;
          bB.results.push('L');
          bB.matchRecords.push({ match: m, outcome: 'L', pts: lossPts });
        } else if (m.outcome === 'teamB') {
          bB.won++;
          if (isKO) bB.knockoutWins++;
          else bB.groupWins++;
          bB.matchPoints += winPts;
          bB.results.push('W');
          bB.matchRecords.push({ match: m, outcome: 'W', pts: winPts });

          bA.lost++;
          if (isKO) bA.knockoutLosses++;
          else bA.groupLosses++;
          bA.matchPoints += lossPts;
          bA.results.push('L');
          bA.matchRecords.push({ match: m, outcome: 'L', pts: lossPts });
        } else {
          bA.drawOrNr++;
          bA.results.push('D');
          bA.matchRecords.push({ match: m, outcome: 'D', pts: MATCH_POINTS.DRAW_OR_NR });

          bB.drawOrNr++;
          bB.results.push('D');
          bB.matchRecords.push({ match: m, outcome: 'D', pts: MATCH_POINTS.DRAW_OR_NR });
        }
      }

      for (const team of db.teams) {
        const participated = didTeamParticipateInTournament(tournament, team.id);
        if (!participated) continue;

        const acc = accumulators.get(team.id)!;
        const st = ensureSeasonTeam(team.id);
        st.participatedFormats.add(tournament.format);

        const standingEntry = standingMap.get(team.id)!;
        acc.tournamentsParticipated++;

        // BRANCH A: Direct Tournament Data Entry (`manualEntry`)
        if (standingEntry.manualEntry) {
          const entry = standingEntry.manualEntry;
          const bd = calculateTournamentEntryBreakdown(entry);
          const posMeta = STANDING_POINTS_MAP[entry.finalStanding];

          st.playedInSeason += bd.totalMatches;
          acc.played += bd.totalMatches;
          acc.won += bd.won;
          acc.lost += bd.lost;
          acc.groupWins += Math.max(0, Math.floor(entry.grpWin || 0));
          acc.knockoutWins += Math.max(0, Math.floor(entry.knockoutWin || 0));
          acc.groupLosses += Math.max(0, Math.floor(entry.grpLose || 0));
          acc.knockoutLosses += Math.max(0, Math.floor(entry.knockoutLose || 0));
          acc.drawOrNr += bd.draw;
          acc.streak3Wins += Math.max(0, Math.floor(entry.streak3Win || 0));
          acc.streak3Losses += Math.max(0, Math.floor(entry.streak3Lose || 0));
          if (entry.noWinEliminated) acc.noWinEliminatedCount++;
          if (entry.qualificationStatus === 'did_not_qualify') acc.dnqCount++;
          acc.matchPoints = roundPrecision(acc.matchPoints + bd.matchPoints);
          acc.standingPoints = roundPrecision(
            acc.standingPoints + bd.standingPoints + bd.qualificationPoints
          );
          acc.bonusAndPenaltyPoints = roundPrecision(
            acc.bonusAndPenaltyPoints + bd.undefeatedBonus + bd.streaksAndBonuses
          );

          if (posMeta.priority < acc.highestFinishRank) {
            acc.highestFinishRank = posMeta.priority;
            acc.highestFinishLabel = posMeta.label;
          }

          if (entry.finalStanding === 'champion') {
            acc.championships++;
            acc.lastChampionSeason = `S-${seasonNumber}`;
            if (entry.isUndefeated) acc.undefeatedChampionships++;
          } else if (entry.finalStanding === 'runner_up') {
            acc.runnerUps++;
          } else if (entry.finalStanding === 'third_knockout') {
            acc.thirdPlaces++;
          } else if (entry.finalStanding === 'fourth_knockout') {
            acc.fourthPlaces++;
          } else if (entry.finalStanding === 'third_group') {
            acc.thirdGroupFinishes++;
          } else if (entry.finalStanding === 'fourth_group') {
            acc.fourthGroupFinishes++;
          } else if (entry.finalStanding === 'fifth_group') {
            acc.fifthGroupFinishes++;
          } else if (entry.finalStanding === 'sixth_group') {
            acc.sixthGroupFinishes++;
          }

          const entryDate = tournament.endDate || tournament.startDate;

          acc.ledger.push({
            id: `${tournament.id}-${team.id}-standing`,
            seasonNumber,
            tournamentId: tournament.id,
            tournamentName: tournament.name,
            format: tournament.format,
            date: entryDate,
            category: 'standing',
            label: `Final Standing: ${posMeta.label}`,
            points: bd.standingPoints,
          });

          if (bd.undefeatedBonus > 0) {
            acc.ledger.push({
              id: `${tournament.id}-${team.id}-undefeated`,
              seasonNumber,
              tournamentId: tournament.id,
              tournamentName: tournament.name,
              format: tournament.format,
              date: entryDate,
              category: 'undefeated_bonus',
              label: 'Undefeated Champion Bonus',
              points: bd.undefeatedBonus,
            });
          }

          if (bd.qualificationPoints !== 0) {
            acc.ledger.push({
              id: `${tournament.id}-${team.id}-qual`,
              seasonNumber,
              tournamentId: tournament.id,
              tournamentName: tournament.name,
              format: tournament.format,
              date: entryDate,
              category: 'qualification',
              label: "Qualification Status: Didn't qualify",
              points: bd.qualificationPoints,
            });
          }

          if (bd.totalMatches > 0) {
            acc.ledger.push({
              id: `${tournament.id}-${team.id}-matches`,
              seasonNumber,
              tournamentId: tournament.id,
              tournamentName: tournament.name,
              format: tournament.format,
              date: entryDate,
              category: bd.matchPoints >= 0 ? 'match_win' : 'match_loss',
              label: `Matches (${entry.grpWin} Grp W, ${entry.knockoutWin} KO W, ${entry.grpLose} Grp L, ${entry.knockoutLose} KO L, ${entry.draw} Draw)`,
              points: bd.matchPoints,
            });
          }

          if (bd.streakWinBonus > 0) {
            acc.ledger.push({
              id: `${tournament.id}-${team.id}-wstreak`,
              seasonNumber,
              tournamentId: tournament.id,
              tournamentName: tournament.name,
              format: tournament.format,
              date: entryDate,
              category: 'streak_win',
              label: `3 win in a row × ${entry.streak3Win}`,
              points: bd.streakWinBonus,
            });
          }

          if (bd.streakLossPenalty < 0) {
            acc.ledger.push({
              id: `${tournament.id}-${team.id}-lstreak`,
              seasonNumber,
              tournamentId: tournament.id,
              tournamentName: tournament.name,
              format: tournament.format,
              date: entryDate,
              category: 'streak_loss',
              label: `3 lose in a row × ${entry.streak3Lose}`,
              points: bd.streakLossPenalty,
            });
          }

          if (bd.noWinPenalty < 0) {
            acc.ledger.push({
              id: `${tournament.id}-${team.id}-nowin`,
              seasonNumber,
              tournamentId: tournament.id,
              tournamentName: tournament.name,
              format: tournament.format,
              date: entryDate,
              category: 'no_win_penalty',
              label: 'No Win (eliminated)',
              points: bd.noWinPenalty,
            });
          }

          // Synthetic summary form array for trailing indicators
          const formSummary: ('W' | 'L' | 'D')[] = [
            ...Array<'W'>(bd.won).fill('W'),
            ...Array<'L'>(bd.lost).fill('L'),
            ...Array<'D'>(bd.draw).fill('D'),
          ];
          acc.overallResultsChrono.push(...formSummary);

          st.earnedInSeason = roundPrecision(st.earnedInSeason + bd.totalPoints);

          acc.tournamentHistory.push({
            tournamentId: tournament.id,
            tournamentName: tournament.name,
            seasonNumber,
            format: tournament.format,
            status: tournament.status,
            participationStatus: 'participated',
            position: entry.finalStanding,
            qualificationStatus: entry.qualificationStatus,
            isUndefeatedChampion: entry.finalStanding === 'champion' && entry.isUndefeated,
            played: bd.totalMatches,
            won: bd.won,
            lost: bd.lost,
            drawOrNr: bd.draw,
            matchPoints: bd.matchPoints,
            standingPoints: bd.standingPoints,
            qualificationPoints: bd.qualificationPoints,
            undefeatedBonus: bd.undefeatedBonus,
            streakWinBonus: bd.streakWinBonus,
            streakLossPenalty: bd.streakLossPenalty,
            noWinPenalty: bd.noWinPenalty,
            skippedDeduction: 0,
            totalTournamentPoints: bd.totalPoints,
            form: formSummary,
          });
          continue;
        }

        // BRANCH B: Match-by-Match records
        const matchBucket = perTeamMatches.get(team.id);
        const played = matchBucket?.played ?? 0;
        const won = matchBucket?.won ?? 0;
        const lost = matchBucket?.lost ?? 0;
        const drawOrNr = matchBucket?.drawOrNr ?? 0;
        const matchPts = matchBucket?.matchPoints ?? 0;
        const results = matchBucket?.results ?? [];

        st.playedInSeason += played;

        acc.played += played;
        acc.won += won;
        acc.lost += lost;
        acc.groupWins += matchBucket?.groupWins ?? 0;
        acc.knockoutWins += matchBucket?.knockoutWins ?? 0;
        acc.groupLosses += matchBucket?.groupLosses ?? 0;
        acc.knockoutLosses += matchBucket?.knockoutLosses ?? 0;
        acc.drawOrNr += drawOrNr;
        acc.matchPoints = roundPrecision(acc.matchPoints + matchPts);
        acc.overallResultsChrono.push(...results);

        if (matchBucket) {
          for (const rec of matchBucket.matchRecords) {
            const opponentId = rec.match.teamAId === team.id ? rec.match.teamBId : rec.match.teamAId;
            const opponentName = db.teams.find((t) => t.id === opponentId)?.name ?? 'Opponent';
            const stageName = rec.match.stage === 'knockout' ? 'Knockout' : 'Group';
            const outcomeText =
              rec.outcome === 'W' ? 'Win' : rec.outcome === 'L' ? 'Loss' : 'Draw / NR';
            const category =
              rec.outcome === 'W'
                ? 'match_win'
                : rec.outcome === 'L'
                  ? 'match_loss'
                  : 'match_draw';

            acc.ledger.push({
              id: `${rec.match.id}-${team.id}`,
              seasonNumber,
              tournamentId: tournament.id,
              tournamentName: tournament.name,
              format: tournament.format,
              date: rec.match.date,
              category,
              label: `${stageName} ${outcomeText} vs ${opponentName}${rec.match.stageLabel ? ` (${rec.match.stageLabel})` : ''}`,
              points: rec.pts,
              matchId: rec.match.id,
            });
          }
        }

        let streakWinBonus = 0;
        let streakLossPenalty = 0;
        let consecutiveWins = 0;
        let consecutiveLosses = 0;

        for (let i = 0; i < results.length; i++) {
          const res = results[i];
          const matchObj = matchBucket!.matchRecords[i].match;

          if (res === 'W') {
            consecutiveWins++;
            consecutiveLosses = 0;
            if (consecutiveWins === 3) {
              streakWinBonus += MATCH_POINTS.STREAK_3_WIN_BONUS;
              acc.streak3Wins++;
              consecutiveWins = 0;
              acc.ledger.push({
                id: `${tournament.id}-${team.id}-wstreak-${i}`,
                seasonNumber,
                tournamentId: tournament.id,
                tournamentName: tournament.name,
                format: tournament.format,
                date: matchObj.date,
                category: 'streak_win',
                label: '3 win in a row bonus',
                points: MATCH_POINTS.STREAK_3_WIN_BONUS,
                matchId: matchObj.id,
              });
            }
          } else if (res === 'L') {
            consecutiveLosses++;
            consecutiveWins = 0;
            if (consecutiveLosses === 3) {
              streakLossPenalty += MATCH_POINTS.STREAK_3_LOSS_PENALTY;
              acc.streak3Losses++;
              consecutiveLosses = 0;
              acc.ledger.push({
                id: `${tournament.id}-${team.id}-lstreak-${i}`,
                seasonNumber,
                tournamentId: tournament.id,
                tournamentName: tournament.name,
                format: tournament.format,
                date: matchObj.date,
                category: 'streak_loss',
                label: '3 lose in a row penalty',
                points: MATCH_POINTS.STREAK_3_LOSS_PENALTY,
                matchId: matchObj.id,
              });
            }
          } else {
            consecutiveWins = 0;
            consecutiveLosses = 0;
          }
        }

        acc.bonusAndPenaltyPoints = roundPrecision(
          acc.bonusAndPenaltyPoints + streakWinBonus + streakLossPenalty
        );

        const position: StandingPosition | undefined = standingEntry?.position;
        const qualificationStatus = standingEntry?.qualificationStatus ?? 'qualified';
        let standingPts = 0;
        let qualificationPts = 0;
        let undefeatedBonus = 0;
        let isUndefeatedChampion = false;

        if (position) {
          const meta = STANDING_POINTS_MAP[position];
          standingPts = meta.points;
          acc.standingPoints = roundPrecision(acc.standingPoints + standingPts);

          if (meta.priority < acc.highestFinishRank) {
            acc.highestFinishRank = meta.priority;
            acc.highestFinishLabel = meta.label;
          }

          acc.ledger.push({
            id: `${tournament.id}-${team.id}-standing`,
            seasonNumber,
            tournamentId: tournament.id,
            tournamentName: tournament.name,
            format: tournament.format,
            date: tournament.endDate || tournament.startDate,
            category: 'standing',
            label: `Final Standing: ${meta.label}`,
            points: standingPts,
          });

          if (position === 'champion') {
            acc.championships++;
            acc.lastChampionSeason = `S-${seasonNumber}`;
            if (played > 0 && lost === 0 && won > 0) {
              isUndefeatedChampion = true;
              undefeatedBonus = MATCH_POINTS.UNDEFEATED_CHAMPION_BONUS;
              acc.undefeatedChampionships++;
              acc.bonusAndPenaltyPoints = roundPrecision(
                acc.bonusAndPenaltyPoints + undefeatedBonus
              );

              acc.ledger.push({
                id: `${tournament.id}-${team.id}-undefeated`,
                seasonNumber,
                tournamentId: tournament.id,
                tournamentName: tournament.name,
                format: tournament.format,
                date: tournament.endDate || tournament.startDate,
                category: 'undefeated_bonus',
                label: 'Undefeated Champion Bonus',
                points: undefeatedBonus,
              });
            }
          } else if (position === 'runner_up') {
            acc.runnerUps++;
          } else if (position === 'third_knockout') {
            acc.thirdPlaces++;
          } else if (position === 'fourth_knockout') {
            acc.fourthPlaces++;
          } else if (position === 'third_group') {
            acc.thirdGroupFinishes++;
          } else if (position === 'fourth_group') {
            acc.fourthGroupFinishes++;
          } else if (position === 'fifth_group') {
            acc.fifthGroupFinishes++;
          } else if (position === 'sixth_group') {
            acc.sixthGroupFinishes++;
          } else if (position === 'did_not_qualify') {
            acc.dnqCount++;
          }
        }

        if (qualificationStatus === 'did_not_qualify' && position !== 'did_not_qualify') {
          qualificationPts = MATCH_POINTS.DID_NOT_QUALIFY;
          acc.dnqCount++;
          acc.standingPoints = roundPrecision(acc.standingPoints + qualificationPts);
          acc.ledger.push({
            id: `${tournament.id}-${team.id}-qual`,
            seasonNumber,
            tournamentId: tournament.id,
            tournamentName: tournament.name,
            format: tournament.format,
            date: tournament.endDate || tournament.startDate,
            category: 'qualification',
            label: "Qualification Status: Didn't qualify",
            points: qualificationPts,
          });
        }

        let noWinPenalty = 0;
        const isEliminatedStanding = position !== undefined && position !== 'champion';
        if (played > 0 && won === 0 && (tournament.status === 'completed' || isEliminatedStanding)) {
          noWinPenalty = MATCH_POINTS.NO_WIN_ELIMINATED_PENALTY;
          acc.noWinEliminatedCount++;
          acc.bonusAndPenaltyPoints = roundPrecision(acc.bonusAndPenaltyPoints + noWinPenalty);

          acc.ledger.push({
            id: `${tournament.id}-${team.id}-nowin`,
            seasonNumber,
            tournamentId: tournament.id,
            tournamentName: tournament.name,
            format: tournament.format,
            date: tournament.endDate || tournament.startDate,
            category: 'no_win_penalty',
            label: 'No Win (eliminated)',
            points: noWinPenalty,
          });
        }

        const totalTournamentPoints = roundPrecision(
          matchPts +
            standingPts +
            qualificationPts +
            undefeatedBonus +
            streakWinBonus +
            streakLossPenalty +
            noWinPenalty
        );

        st.earnedInSeason = roundPrecision(st.earnedInSeason + totalTournamentPoints);

        acc.tournamentHistory.push({
          tournamentId: tournament.id,
          tournamentName: tournament.name,
          seasonNumber,
          format: tournament.format,
          status: tournament.status,
          participationStatus: 'participated',
          position,
          qualificationStatus,
          isUndefeatedChampion,
          played,
          won,
          lost,
          drawOrNr,
          matchPoints: matchPts,
          standingPoints: standingPts,
          qualificationPoints: qualificationPts,
          undefeatedBonus,
          streakWinBonus,
          streakLossPenalty,
          noWinPenalty,
          skippedDeduction: 0,
          totalTournamentPoints,
          form: results,
        });
      }
    }

    const seasonEndDate =
      seasonTournaments[seasonTournaments.length - 1]?.endDate ||
      seasonTournaments[seasonTournaments.length - 1]?.startDate ||
      '';

    for (const team of db.teams) {
      const acc = accumulators.get(team.id)!;
      const st = seasonTeamData.get(team.id);
      const participatedThisSeason = st !== undefined && st.participatedFormats.size > 0;

      if (participatedThisSeason) {
        if (acc.firstParticipationSeason === null) {
          acc.firstParticipationSeason = seasonNumber;
        }

        const status: SeasonActivityStatus =
          acc.lastSeasonStatus === 'Skipped' ? 'Returned' : 'Active';
        const prevBalance = acc.points;
        const seasonEarned = roundPrecision(st.earnedInSeason);
        const newAdjustedBalance = roundPrecision(prevBalance + seasonEarned);

        acc.rawEarnedPoints = roundPrecision(acc.rawEarnedPoints + seasonEarned);
        acc.points = newAdjustedBalance;
        acc.seasonsParticipated++;
        acc.lastSeasonStatus = status;
        acc.currentParticipationStatus = status;

        const formatList = Array.from(st.participatedFormats).sort();
        const formatLabel = formatList.length === 2 ? 'BIG + MINI' : formatList[0];

        acc.participationHistory.push({
          seasonNumber,
          label: `S-${seasonNumber}`,
          status,
          formatLabel,
          playedInSeason: st.playedInSeason,
          seasonEarned,
          previousBalance: prevBalance,
          deduction: 0,
          adjustedBalance: newAdjustedBalance,
        });

        acc.seasonEndPoints.set(seasonNumber, {
          points: newAdjustedBalance,
          played: acc.played,
        });
      } else if (acc.firstParticipationSeason !== null) {
        // Automatic Skipped Season Rule: totalPoints -= Math.abs(totalPoints) * 0.20
        const prevBalance = acc.points;
        const deductionAmount = roundPrecision(
          Math.abs(prevBalance) * MATCH_POINTS.SKIPPED_SEASON_DEDUCTION_RATE
        );
        const newAdjustedBalance = roundPrecision(prevBalance - deductionAmount);
        const deduction = roundPrecision(newAdjustedBalance - prevBalance);

        acc.tournamentsSkipped++;
        acc.points = newAdjustedBalance;
        acc.skippedDeductions = roundPrecision(acc.skippedDeductions + deduction);
        acc.lastSeasonStatus = 'Skipped';
        acc.currentParticipationStatus = 'Skipped';

        if (deduction !== 0) {
          acc.ledger.push({
            id: `skip-${format}-s${seasonNumber}-${team.id}`,
            seasonNumber,
            tournamentId: `season-${seasonNumber}`,
            tournamentName: `Season S-${seasonNumber} (${format})`,
            format: format === 'COMBINED' ? 'COMBINED' : format,
            date: seasonEndDate,
            category: 'skipped_deduction',
            label: `Skipped Season S-${seasonNumber} (-20% of |${formatPointsValue(prevBalance)}|)`,
            points: deduction,
          });
        }

        acc.participationHistory.push({
          seasonNumber,
          label: `S-${seasonNumber}`,
          status: 'Skipped',
          formatLabel: '—',
          playedInSeason: 0,
          seasonEarned: 0,
          previousBalance: prevBalance,
          deduction,
          adjustedBalance: newAdjustedBalance,
        });

        acc.seasonEndPoints.set(seasonNumber, {
          points: newAdjustedBalance,
          played: acc.played,
        });
      }
    }
  }

  const statsRows: TeamRankingStats[] = [];
  for (const acc of accumulators.values()) {
    const exactRating = acc.played > 0 ? round6(acc.points / acc.played) : 0;
    const winPercentage = acc.played > 0 ? round2((acc.won / acc.played) * 100) : 0;
    const { winStreak, lossStreak } = computeTrailingStreaks(acc.overallResultsChrono);

    const seasonTrajectory = seasonNumbers
      .filter((sn) => acc.seasonEndPoints.has(sn))
      .map((sn) => {
        const snap = acc.seasonEndPoints.get(sn)!;
        return {
          label: `S-${sn}`,
          seasonNumber: sn,
          points: snap.points,
          played: snap.played,
          rating: snap.played > 0 ? round2(snap.points / snap.played) : 0,
        };
      });

    statsRows.push({
      team: acc.team,
      rank: 0,
      isTied: false,
      rankDelta: null,
      played: acc.played,
      won: acc.won,
      lost: acc.lost,
      drawOrNr: acc.drawOrNr,
      points: roundPrecision(acc.points),
      rawEarnedPoints: roundPrecision(acc.rawEarnedPoints),
      rating: round2(exactRating),
      winPercentage,
      firstParticipationSeason: acc.firstParticipationSeason,
      currentParticipationStatus: acc.currentParticipationStatus,
      tournamentsParticipated: acc.tournamentsParticipated,
      seasonsParticipated: acc.seasonsParticipated,
      tournamentsSkipped: acc.tournamentsSkipped,
      championships: acc.championships,
      undefeatedChampionships: acc.undefeatedChampionships,
      lastChampionSeason: acc.lastChampionSeason,
      runnerUps: acc.runnerUps,
      thirdPlaces: acc.thirdPlaces,
      fourthPlaces: acc.fourthPlaces,
      thirdGroupFinishes: acc.thirdGroupFinishes,
      fourthGroupFinishes: acc.fourthGroupFinishes,
      fifthGroupFinishes: acc.fifthGroupFinishes,
      sixthGroupFinishes: acc.sixthGroupFinishes,
      dnqCount: acc.dnqCount,
      groupWins: acc.groupWins,
      knockoutWins: acc.knockoutWins,
      groupLosses: acc.groupLosses,
      knockoutLosses: acc.knockoutLosses,
      streak3Wins: acc.streak3Wins,
      streak3Losses: acc.streak3Losses,
      noWinEliminatedCount: acc.noWinEliminatedCount,
      highestFinishLabel: acc.highestFinishLabel,
      highestFinishRank: acc.highestFinishRank,
      currentWinStreak: winStreak,
      currentLossStreak: lossStreak,
      matchPoints: roundPrecision(acc.matchPoints),
      standingPoints: roundPrecision(acc.standingPoints),
      bonusAndPenaltyPoints: roundPrecision(acc.bonusAndPenaltyPoints),
      skippedDeductions: roundPrecision(acc.skippedDeductions),
      tournamentHistory: acc.tournamentHistory,
      participationHistory: acc.participationHistory,
      ledger: acc.ledger,
      seasonTrajectory,
    });
  }

  const activeRows = statsRows.filter((r) => r.firstParticipationSeason !== null);
  const rowsToRank = activeRows.length > 0 ? activeRows : [];

  // Sort strictly by Team Rating DESC, then higher Total Points, then more Total Matches Played
  rowsToRank.sort((a, b) => {
    const ratingA = a.played > 0 ? round6(a.points / a.played) : -999999;
    const ratingB = b.played > 0 ? round6(b.points / b.played) : -999999;
    if (ratingB !== ratingA) return ratingB - ratingA;
    if (b.points !== a.points) return b.points - a.points;
    if (b.played !== a.played) return b.played - a.played;
    return a.team.name.localeCompare(b.team.name);
  });

  for (let i = 0; i < rowsToRank.length; i++) {
    const current = rowsToRank[i];
    if (i === 0) {
      current.rank = 1;
      continue;
    }
    const prev = rowsToRank[i - 1];
    const currentExactRating = current.played > 0 ? round6(current.points / current.played) : 0;
    const prevExactRating = prev.played > 0 ? round6(prev.points / prev.played) : 0;
    const isEqual =
      currentExactRating === prevExactRating &&
      current.points === prev.points &&
      current.played === prev.played;

    if (isEqual) {
      current.rank = prev.rank;
      current.isTied = true;
      prev.isTied = true;
    } else {
      current.rank = i + 1;
    }
  }

  return {
    rows: rowsToRank,
    tournamentsIncluded: relevantTournaments.length,
    matchesIncluded: totalMatchesIncluded,
  };
}

export function calculateFCCRankings(
  db: FCCDatabase,
  format: RankingFormat,
  snapshotValue: string = 'LATEST'
): RankingCalculationResult {
  const completedSeasons = getCompletedSeasonsForFormat(db.tournaments, format);
  const availableSnapshots = getSnapshotOptionsForFormat(db.tournaments, format);

  const validSnapshot = availableSnapshots.some((o) => o.value === snapshotValue)
    ? snapshotValue
    : 'LATEST';
  const cutoffSeason = parseSnapshotSeason(validSnapshot);
  const isLatest = cutoffSeason === null;

  const { rows, tournamentsIncluded, matchesIncluded } = calculateRawRows(
    db,
    format,
    cutoffSeason
  );

  const matchTournamentIds = new Set(db.matches.map((m) => m.tournamentId));
  const seasonSet = new Set<number>();

  for (const tour of db.tournaments) {
    if (format !== 'COMBINED' && tour.format !== format) continue;
    if (cutoffSeason !== null && (tour.status !== 'completed' || tour.seasonNumber > cutoffSeason)) {
      continue;
    }
    const hasRecordedEntries =
      tour.standings.some((st) => st.participationStatus === 'participated') ||
      matchTournamentIds.has(tour.id);
    if (hasRecordedEntries) {
      seasonSet.add(tour.seasonNumber);
    }
  }

  const orderedSeasons = Array.from(seasonSet).sort((a, b) => a - b);

  if (orderedSeasons.length < 2) {
    for (const row of rows) {
      row.rankDelta = null;
    }
  } else {
    const prevSeason = orderedSeasons[orderedSeasons.length - 2];
    const prevDb: FCCDatabase = {
      ...db,
      tournaments: db.tournaments.filter((t) => {
        if (format !== 'COMBINED' && t.format !== format) return true;
        return t.seasonNumber <= prevSeason;
      }),
    };

    const prevRows = calculateRawRows(prevDb, format, isLatest ? null : prevSeason).rows;
    const prevRankMap = new Map(prevRows.map((r) => [r.team.id, r.rank]));
    for (const row of rows) {
      const oldRank = prevRankMap.get(row.team.id);
      row.rankDelta = oldRank !== undefined ? oldRank - row.rank : null;
    }
  }

  return {
    format,
    snapshotValue: validSnapshot,
    snapshotLabel: isLatest ? 'LATEST' : `After S-${cutoffSeason}`,
    isLatest,
    rows,
    completedSeasons,
    availableSnapshots,
    tournamentsIncluded,
    matchesIncluded,
    calculatedAt: db.lastUpdated,
  };
}

export function getTeamParticipationSummary(
  db: FCCDatabase,
  teamId: string,
  format: RankingFormat = 'COMBINED'
): {
  firstParticipationSeason: number | null;
  seasonsParticipated: number;
  totalSkippedSeasons: number;
  currentStatus: SeasonActivityStatus | 'Not Started';
  totalPointsDeducted: number;
  rawEarnedPoints: number;
  currentAdjustedPoints: number;
  rows: SeasonParticipationRow[];
} {
  const result = calculateRawRows(db, format, null);
  const found = result.rows.find((r) => r.team.id === teamId);
  if (!found) {
    return {
      firstParticipationSeason: null,
      seasonsParticipated: 0,
      totalSkippedSeasons: 0,
      currentStatus: 'Not Started',
      totalPointsDeducted: 0,
      rawEarnedPoints: 0,
      currentAdjustedPoints: 0,
      rows: [],
    };
  }
  return {
    firstParticipationSeason: found.firstParticipationSeason,
    seasonsParticipated: found.seasonsParticipated,
    totalSkippedSeasons: found.tournamentsSkipped,
    currentStatus: found.currentParticipationStatus,
    totalPointsDeducted: found.skippedDeductions,
    rawEarnedPoints: found.rawEarnedPoints,
    currentAdjustedPoints: found.points,
    rows: found.participationHistory,
  };
}
