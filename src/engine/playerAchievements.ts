import { FCCDatabase } from '../types/fcc';
import {
  BattingPlayerRankingRow,
  BowlingPlayerRankingRow,
  BattingRankingResult,
  BowlingRankingResult,
} from '../types/players';
import { calculateBattingRankings, calculateBowlingRankings } from './playerRankingEngine';

export interface PlayerAchievement {
  id: string;
  label: string;
  detail: string;
  tier: 'gold' | 'blue' | 'emerald' | 'rose';
}

/**
 * Computes genuine FCC career achievements strictly from a player's live Batting and Bowling
 * ranking rows across BIG and MINI formats. Never invents awards.
 */
export function computePlayerAchievements(
  bigBat: BattingPlayerRankingRow | undefined,
  miniBat: BattingPlayerRankingRow | undefined,
  bigBowl: BowlingPlayerRankingRow | undefined,
  miniBowl: BowlingPlayerRankingRow | undefined
): PlayerAchievement[] {
  const badges: PlayerAchievement[] = [];

  if (bigBat?.isEligible && bigBat.rank === 1) {
    badges.push({
      id: 'no1_big_bat',
      label: '#1 BIG Batter',
      detail: `Rating ${bigBat.rating.toFixed(2)}`,
      tier: 'gold',
    });
  }
  if (miniBat?.isEligible && miniBat.rank === 1) {
    badges.push({
      id: 'no1_mini_bat',
      label: '#1 MINI Batter',
      detail: `Rating ${miniBat.rating.toFixed(2)}`,
      tier: 'gold',
    });
  }
  if (bigBowl?.isEligible && bigBowl.rank === 1 && bigBowl.rating !== null) {
    badges.push({
      id: 'no1_big_bowl',
      label: '#1 BIG Bowler',
      detail: `Rating ${bigBowl.rating.toFixed(2)}`,
      tier: 'gold',
    });
  }
  if (miniBowl?.isEligible && miniBowl.rank === 1 && miniBowl.rating !== null) {
    badges.push({
      id: 'no1_mini_bowl',
      label: '#1 MINI Bowler',
      detail: `Rating ${miniBowl.rating.toFixed(2)}`,
      tier: 'gold',
    });
  }

  const totalRuns = (bigBat?.totalRuns ?? 0) + (miniBat?.totalRuns ?? 0);
  const total100s = (bigBat?.total100 ?? 0) + (miniBat?.total100 ?? 0);
  const totalFinal100s = (bigBat?.totalFinal100 ?? 0) + (miniBat?.totalFinal100 ?? 0);
  const total70s = (bigBat?.total70 ?? 0) + (miniBat?.total70 ?? 0);
  const total50s = (bigBat?.total50 ?? 0) + (miniBat?.total50 ?? 0);
  const totalFinalMilestones =
    (bigBat?.totalFinal30 ?? 0) +
    (bigBat?.totalFinal50 ?? 0) +
    (bigBat?.totalFinal70 ?? 0) +
    (bigBat?.totalFinal100 ?? 0) +
    (miniBat?.totalFinal30 ?? 0) +
    (miniBat?.totalFinal50 ?? 0) +
    (miniBat?.totalFinal70 ?? 0) +
    (miniBat?.totalFinal100 ?? 0);

  if (totalFinal100s > 0) {
    badges.push({
      id: 'final_century',
      label: 'Final Century',
      detail: `${totalFinal100s} Final 100+`,
      tier: 'gold',
    });
  }
  if (total100s > 0) {
    badges.push({
      id: 'century_maker',
      label: 'Century Maker',
      detail: `${total100s} × 100+`,
      tier: 'gold',
    });
  } else if (total70s > 0) {
    badges.push({
      id: 'big_score_70',
      label: '70+ Club',
      detail: `${total70s} × 70+`,
      tier: 'blue',
    });
  } else if (total50s > 0) {
    badges.push({
      id: 'fifty_club',
      label: 'Half-Century Club',
      detail: `${total50s} × 50+`,
      tier: 'blue',
    });
  }

  if (totalRuns >= 1000) {
    badges.push({ id: 'runs_1000', label: '1000+ Runs', detail: `${totalRuns} career runs`, tier: 'gold' });
  } else if (totalRuns >= 500) {
    badges.push({ id: 'runs_500', label: '500+ Runs', detail: `${totalRuns} career runs`, tier: 'emerald' });
  } else if (totalRuns >= 250) {
    badges.push({ id: 'runs_250', label: '250+ Runs', detail: `${totalRuns} career runs`, tier: 'blue' });
  }

  if (totalFinalMilestones >= 1) {
    badges.push({
      id: 'final_specialist',
      label: 'Big-Match Batter',
      detail: `${totalFinalMilestones} Final milestone${totalFinalMilestones > 1 ? 's' : ''}`,
      tier: 'rose',
    });
  }

  const totalWkts = (bigBowl?.totalWickets ?? 0) + (miniBowl?.totalWickets ?? 0);
  const total5W = (bigBowl?.total5W ?? 0) + (miniBowl?.total5W ?? 0);
  const total4W = (bigBowl?.total4W ?? 0) + (miniBowl?.total4W ?? 0);
  const total3W = (bigBowl?.total3W ?? 0) + (miniBowl?.total3W ?? 0);
  const totalFinalWkts = (bigBowl?.totalFinalWickets ?? 0) + (miniBowl?.totalFinalWickets ?? 0);

  if (total5W > 0) {
    badges.push({ id: 'haul_5w', label: '5-Wicket Haul', detail: `${total5W} × 5W`, tier: 'gold' });
  } else if (total4W > 0) {
    badges.push({ id: 'haul_4w', label: '4-Wicket Haul', detail: `${total4W} × 4W`, tier: 'emerald' });
  } else if (total3W > 0) {
    badges.push({ id: 'haul_3w', label: '3-Wicket Haul', detail: `${total3W} × 3W`, tier: 'blue' });
  }

  if (totalWkts >= 50) {
    badges.push({ id: 'wkts_50', label: '50+ Wickets', detail: `${totalWkts} career wkts`, tier: 'gold' });
  } else if (totalWkts >= 20) {
    badges.push({ id: 'wkts_20', label: '20+ Wickets', detail: `${totalWkts} career wkts`, tier: 'emerald' });
  }

  if (totalFinalWkts >= 3) {
    badges.push({
      id: 'final_bowler',
      label: 'Final Strike Bowler',
      detail: `${totalFinalWkts} Final wkts`,
      tier: 'rose',
    });
  }

  const seasonsPlayed = Math.max(
    bigBat?.seasonsPlayed ?? 0,
    miniBat?.seasonsPlayed ?? 0,
    bigBowl?.seasonsPlayed ?? 0,
    miniBowl?.seasonsPlayed ?? 0
  );
  if (seasonsPlayed >= 3) {
    badges.push({
      id: 'veteran',
      label: 'FCC Veteran',
      detail: `${seasonsPlayed} seasons played`,
      tier: 'emerald',
    });
  }

  return badges;
}

export interface HallOfFameLeader {
  label: string;
  playerId: string;
  playerName: string;
  valueText: string;
  subText: string;
}

export function computeHallOfFameLeaders(
  bigBat: BattingRankingResult,
  miniBat: BattingRankingResult,
  bigBowl: BowlingRankingResult,
  miniBowl: BowlingRankingResult,
  db: FCCDatabase
): HallOfFameLeader[] {
  const leaders: HallOfFameLeader[] = [];

  const allBat = [...bigBat.allRows, ...miniBat.allRows];
  const runsByPlayer = new Map<string, { name: string; runs: number; inns: number }>();
  for (const r of allBat) {
    const prev = runsByPlayer.get(r.player.id) ?? { name: r.player.name, runs: 0, inns: 0 };
    prev.runs += r.totalRuns;
    prev.inns += r.totalInnings;
    runsByPlayer.set(r.player.id, prev);
  }
  const topRuns = Array.from(runsByPlayer.entries()).sort((a, b) => b[1].runs - a[1].runs)[0];
  if (topRuns && topRuns[1].runs > 0) {
    leaders.push({
      label: 'Most Career Runs',
      playerId: topRuns[0],
      playerName: topRuns[1].name,
      valueText: `${topRuns[1].runs}`,
      subText: `${topRuns[1].inns} total inns`,
    });
  }

  const topBatRated = [...bigBat.eligibleRows, ...miniBat.eligibleRows].sort(
    (a, b) => b.rating - a.rating
  )[0];
  if (topBatRated) {
    leaders.push({
      label: 'Highest Bat Rating',
      playerId: topBatRated.player.id,
      playerName: topBatRated.player.name,
      valueText: topBatRated.rating.toFixed(2),
      subText: `${topBatRated.format} Format`,
    });
  }

  const wktsByPlayer = new Map<string, { name: string; wkts: number; inns: number }>();
  for (const r of [...bigBowl.allRows, ...miniBowl.allRows]) {
    const prev = wktsByPlayer.get(r.player.id) ?? { name: r.player.name, wkts: 0, inns: 0 };
    prev.wkts += r.totalWickets;
    prev.inns += r.totalInnings;
    wktsByPlayer.set(r.player.id, prev);
  }
  const topWkts = Array.from(wktsByPlayer.entries()).sort((a, b) => b[1].wkts - a[1].wkts)[0];
  if (topWkts && topWkts[1].wkts > 0) {
    leaders.push({
      label: 'Most Career Wickets',
      playerId: topWkts[0],
      playerName: topWkts[1].name,
      valueText: `${topWkts[1].wkts}`,
      subText: `${topWkts[1].inns} total inns`,
    });
  }

  const topBowlRated = [...bigBowl.eligibleRows, ...miniBowl.eligibleRows]
    .filter((r) => r.rating !== null)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))[0];
  if (topBowlRated && topBowlRated.rating !== null) {
    leaders.push({
      label: 'Highest Bowl Rating',
      playerId: topBowlRated.player.id,
      playerName: topBowlRated.player.name,
      valueText: topBowlRated.rating.toFixed(2),
      subText: `${topBowlRated.format} Format`,
    });
  }

  const docCount = (db.pdfImports ?? []).length;
  if (leaders.length === 0 && docCount === 0) return [];
  return leaders;
}

export function getAllPlayerRankingsSnapshot(db: FCCDatabase) {
  return {
    bigBat: calculateBattingRankings(db, 'BIG', null),
    miniBat: calculateBattingRankings(db, 'MINI', null),
    bigBowl: calculateBowlingRankings(db, 'BIG', null),
    miniBowl: calculateBowlingRankings(db, 'MINI', null),
  };
}
