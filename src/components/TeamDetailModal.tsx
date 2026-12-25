import { useMemo, useState } from 'react';
import { Award, Calendar, Flame, History, ShieldAlert, TrendingUp, Trophy, X } from 'lucide-react';
import {
  calculateFCCRankings,
  formatPointsValue,
  formatRating,
  formatSignedPoints,
} from '../engine/rankingEngine';
import {
  FCCDatabase,
  RankingFormat,
  STANDING_POINTS_MAP,
  TeamRankingStats,
} from '../types/fcc';
import { TeamCrest } from './TeamCrest';

interface TeamDetailModalProps {
  db: FCCDatabase;
  teamId: string;
  initialFormat: RankingFormat;
  snapshotValue: string;
  onClose: () => void;
}

export function TeamDetailModal({
  db,
  teamId,
  initialFormat,
  snapshotValue,
  onClose,
}: TeamDetailModalProps) {
  const [format, setFormat] = useState<RankingFormat>(initialFormat);
  const [tab, setTab] = useState<'overview' | 'participation' | 'tournaments' | 'ledger'>('overview');

  const rankingResult = useMemo(
    () => calculateFCCRankings(db, format, snapshotValue),
    [db, format, snapshotValue]
  );

  const stats: TeamRankingStats | undefined = rankingResult.rows.find(
    (r) => r.team.id === teamId
  );

  const team = db.teams.find((t) => t.id === teamId);
  if (!team) return null;

  const trajectory = stats?.seasonTrajectory ?? [];
  const chartWidth = 520;
  const chartHeight = 160;
  const padX = 40;
  const padY = 24;

  const minRating = trajectory.length > 0 ? Math.min(0, ...trajectory.map((p) => p.rating)) : 0;
  const maxRating = trajectory.length > 0 ? Math.max(10, ...trajectory.map((p) => p.rating)) : 10;
  const range = Math.max(1, maxRating - minRating);

  const getX = (idx: number) => {
    if (trajectory.length <= 1) return chartWidth / 2;
    return padX + (idx / (trajectory.length - 1)) * (chartWidth - padX * 2);
  };
  const getY = (val: number) =>
    chartHeight - padY - ((val - minRating) / range) * (chartHeight - padY * 2);

  const polylinePoints = trajectory.map((p, idx) => `${getX(idx)},${getY(p.rating)}`).join(' ');

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${team.name} ranking details`}
    >
      <div
        className="w-full max-w-3xl h-full bg-[#0C0C0E] border-l border-[#4A3B17] flex flex-col shadow-2xl overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header accented subtly with team's chosen secondary colour */}
        <div
          className="bg-[#12100B] px-6 py-5 border-b shrink-0"
          style={{ borderBottomColor: team.secondaryColor || '#3D3214' }}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <TeamCrest team={team} size="xl" />
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-zinc-400 flex-wrap">
                  <span className="font-mono text-zinc-300">{team.shortCode}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    First Season:{' '}
                    <span className="text-[#F0D27A] font-mono">
                      {stats?.firstParticipationSeason !== null && stats?.firstParticipationSeason !== undefined
                        ? `S-${stats.firstParticipationSeason}`
                        : '—'}
                    </span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#D4AF37]">{rankingResult.snapshotLabel}</span>
                </div>
                <h2 className="font-display text-3xl font-extrabold tracking-tight text-white uppercase leading-tight mt-0.5">
                  {team.name}
                </h2>
                {team.description && (
                  <p className="text-xs text-zinc-400 mt-1">{team.description}</p>
                )}
                {stats && (
                  <div className="flex flex-wrap items-center gap-3 text-sm mt-1.5 text-zinc-300 tabular-nums">
                    <span>
                      Rank <strong className="text-[#F0D27A] font-mono">#{stats.rank}</strong>
                    </span>
                    <span aria-hidden="true" className="text-zinc-600">·</span>
                    <span>
                      Rating{' '}
                      <strong className="text-[#F0D27A] font-mono">
                        {formatRating(stats.rating)}
                      </strong>
                    </span>
                    <span aria-hidden="true" className="text-zinc-600">·</span>
                    <span>
                      Adjusted Pts{' '}
                      <strong className="text-white font-mono">
                        {formatSignedPoints(stats.points)}
                      </strong>
                    </span>
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-zinc-400 hover:text-[#F0D27A] hover:bg-[#1E190E] rounded-md transition-colors shrink-0"
              aria-label="Close team details"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center p-0.5 bg-[#0A0A0C] border border-[#3D3214] rounded-md">
              {(['BIG', 'MINI', 'COMBINED'] as RankingFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormat(fmt)}
                  className={`px-3.5 py-1.5 text-xs font-bold tracking-wider rounded transition-colors whitespace-nowrap shrink-0 ${
                    format === fmt
                      ? 'bg-[#D4AF37] text-black'
                      : 'text-zinc-400 hover:text-[#F0D27A]'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-4 text-xs font-semibold overflow-x-auto">
              {(['overview', 'participation', 'tournaments', 'ledger'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`pb-1 border-b-2 transition-colors capitalize whitespace-nowrap shrink-0 ${
                    tab === t
                      ? 'border-[#D4AF37] text-[#F0D27A]'
                      : 'border-transparent text-zinc-400 hover:text-white'
                  }`}
                >
                  {t === 'ledger' ? 'Points Ledger' : t}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8 bg-[#0C0C0E]">
          {!stats || stats.firstParticipationSeason === null ? (
            <div className="text-center py-14 border border-[#3D3214] rounded-lg bg-[#111113]">
              <ShieldAlert className="w-8 h-8 text-[#D4AF37]/60 mx-auto mb-2" />
              <p className="text-sm font-medium text-white">
                {team.name} has not participated in any {format} tournament up to {rankingResult.snapshotLabel}.
              </p>
              <p className="text-xs text-zinc-400 mt-1">
                No skipped-season penalties apply before a team's first participation season.
              </p>
            </div>
          ) : tab === 'overview' ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-[#3D3214] border border-[#3D3214] rounded-lg overflow-hidden">
                <div className="bg-[#111113] p-4">
                  <div className="text-xs text-zinc-400">Team Rating</div>
                  <div className="font-mono text-2xl font-bold text-[#F0D27A] tabular-nums mt-1">
                    {formatRating(stats.rating)}
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                    {formatPointsValue(stats.points)} ÷ {stats.played} matches
                  </div>
                </div>
                <div className="bg-[#111113] p-4">
                  <div className="text-xs text-zinc-400">Win Percentage</div>
                  <div className="font-mono text-2xl font-bold text-white tabular-nums mt-1">
                    {stats.winPercentage.toFixed(1)}%
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                    {stats.won}W · {stats.lost}L · {stats.drawOrNr}D
                  </div>
                </div>
                <div className="bg-[#111113] p-4">
                  <div className="text-xs text-zinc-400">Highest Finish</div>
                  <div className="text-base font-bold text-white mt-2 leading-snug">
                    {stats.highestFinishLabel}
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                    {stats.championships} {stats.championships === 1 ? 'Championship' : 'Championships'}
                  </div>
                </div>
                <div className="bg-[#111113] p-4">
                  <div className="text-xs text-zinc-400">Current Streak</div>
                  <div className="font-mono text-xl font-bold mt-1.5 flex items-center gap-1.5 tabular-nums">
                    {stats.currentWinStreak > 0 ? (
                      <span className="text-emerald-400 inline-flex items-center gap-1">
                        <Flame className="w-4 h-4" />
                        {stats.currentWinStreak}W
                      </span>
                    ) : stats.currentLossStreak > 0 ? (
                      <span className="text-rose-400">{stats.currentLossStreak}L</span>
                    ) : (
                      <span className="text-zinc-500">—</span>
                    )}
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">Active trailing form</div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-[#D4AF37]" />
                    Cumulative Rating Trajectory ({format})
                  </h3>
                  <span className="text-xs text-zinc-400 tabular-nums">
                    {trajectory.length} {trajectory.length === 1 ? 'Season' : 'Seasons'}
                  </span>
                </div>
                <div className="border border-[#3D3214] rounded-lg p-4 bg-[#111113]">
                  <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-44 overflow-visible" role="img" aria-label={`Cumulative rating chart for ${team.name}`}>
                    {[0, 0.5, 1].map((t) => {
                      const val = minRating + t * range;
                      const y = getY(val);
                      return (
                        <g key={t}>
                          <line x1={padX} y1={y} x2={chartWidth - padX} y2={y} stroke="#2A2416" strokeDasharray="3 3" />
                          <text x={padX - 8} y={y + 4} textAnchor="end" className="fill-zinc-500 font-mono text-[10px]">
                            {val.toFixed(1)}
                          </text>
                        </g>
                      );
                    })}
                    {minRating < 0 && (
                      <line x1={padX} y1={getY(0)} x2={chartWidth - padX} y2={getY(0)} stroke="#5C4A1E" strokeWidth="1" />
                    )}
                    {trajectory.length > 1 && (
                      <polyline fill="none" stroke="#D4AF37" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={polylinePoints} />
                    )}
                    {trajectory.map((pt, idx) => {
                      const cx = getX(idx);
                      const cy = getY(pt.rating);
                      return (
                        <g key={pt.seasonNumber}>
                          <circle cx={cx} cy={cy} r="5" fill="#D4AF37" stroke="#0C0C0E" strokeWidth="2" />
                          <text x={cx} y={cy - 10} textAnchor="middle" className="fill-[#F0D27A] font-mono text-[11px] font-bold">
                            {pt.rating.toFixed(2)}
                          </text>
                          <text x={cx} y={chartHeight - 4} textAnchor="middle" className="fill-zinc-400 font-mono text-[11px]">
                            {pt.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#D4AF37]" />
                  Complete Career Statistics ({format})
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-4 border-t border-b border-[#3D3214] py-5">
                  <StatItem label="Tournaments Played" value={String(stats.tournamentsParticipated)} />
                  <StatItem label="Championships" value={String(stats.championships)} highlight={stats.championships > 0} />
                  <StatItem label="Undefeated Titles" value={String(stats.undefeatedChampionships)} highlight={stats.undefeatedChampionships > 0} />
                  <StatItem label="Runner-up Finishes" value={String(stats.runnerUps)} />
                  <StatItem label="3rd Place (KO)" value={String(stats.thirdPlaces)} />
                  <StatItem label="4th Place (KO)" value={String(stats.fourthPlaces)} />
                  <StatItem label="Matches Played" value={String(stats.played)} />
                  <StatItem label="Total Wins" value={String(stats.won)} />
                  <StatItem label="Total Losses" value={String(stats.lost)} />
                  <StatItem label="Draws / No Results" value={String(stats.drawOrNr)} />
                  <StatItem label="Adjusted Points" value={formatSignedPoints(stats.points)} highlight />
                  <StatItem label="Team Rating" value={formatRating(stats.rating)} highlight />
                  <StatItem label="Win Percentage" value={`${stats.winPercentage.toFixed(1)}%`} />
                  <StatItem label="Highest Finish" value={stats.highestFinishLabel} isText />
                  <StatItem label="Current Win Streak" value={String(stats.currentWinStreak)} />
                  <StatItem label="Current Loss Streak" value={String(stats.currentLossStreak)} />
                </div>

                {(() => {
                  const tourIds = new Set(stats.tournamentHistory.map((h) => h.tournamentId));
                  let gW = 0;
                  let gL = 0;
                  let kW = 0;
                  let kL = 0;
                  for (const tour of db.tournaments) {
                    if (!tourIds.has(tour.id)) continue;
                    const st = tour.standings.find((s) => s.teamId === team.id);
                    if (st?.manualEntry) {
                      gW += st.manualEntry.grpWin;
                      gL += st.manualEntry.grpLose;
                      kW += st.manualEntry.knockoutWin;
                      kL += st.manualEntry.knockoutLose;
                    } else {
                      for (const m of db.matches) {
                        if (m.tournamentId !== tour.id) continue;
                        if (m.teamAId !== team.id && m.teamBId !== team.id) continue;
                        const isA = m.teamAId === team.id;
                        const won = (isA && m.outcome === 'teamA') || (!isA && m.outcome === 'teamB');
                        const lost = (isA && m.outcome === 'teamB') || (!isA && m.outcome === 'teamA');
                        if (m.stage === 'group') {
                          if (won) gW++;
                          else if (lost) gL++;
                        } else {
                          if (won) kW++;
                          else if (lost) kL++;
                        }
                      }
                    }
                  }
                  return (
                    <div className="grid grid-cols-2 gap-3 mt-4">
                      <div className="border border-[#3D3214] rounded-md px-4 py-3 bg-[#111113] flex items-center justify-between gap-3">
                        <span className="text-xs text-zinc-400">Group Stage Split</span>
                        <span className="font-mono text-sm font-bold text-white tabular-nums">
                          {gW}W - {gL}L
                        </span>
                      </div>
                      <div className="border border-[#3D3214] rounded-md px-4 py-3 bg-[#111113] flex items-center justify-between gap-3">
                        <span className="text-xs text-zinc-400">Knockout Stage Split</span>
                        <span className="font-mono text-sm font-bold text-[#F0D27A] tabular-nums">
                          {kW}W - {kL}L
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#D4AF37]" />
                  Original Earned Points vs. Compounding Adjustments
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <BreakdownCard label="Match Points" value={stats.matchPoints} />
                  <BreakdownCard label="Final Standings" value={stats.standingPoints} />
                  <BreakdownCard label="Raw Earned Total" value={stats.rawEarnedPoints} />
                  <BreakdownCard label="Skip Deductions" value={stats.skippedDeductions} />
                </div>
              </div>
            </>
          ) : tab === 'participation' ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <History className="w-4 h-4 text-[#D4AF37]" />
                  Auto-Detected Season Participation History ({format})
                </h3>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="border border-[#3D3214] rounded-md p-3.5 bg-[#111113]">
                  <div className="text-xs text-zinc-400">First Participation</div>
                  <div className="font-mono text-lg font-bold text-[#F0D27A] mt-1">
                    {stats.firstParticipationSeason !== null ? `S-${stats.firstParticipationSeason}` : '—'}
                  </div>
                </div>
                <div className="border border-[#3D3214] rounded-md p-3.5 bg-[#111113]">
                  <div className="text-xs text-zinc-400">Seasons Active / Skipped</div>
                  <div className="font-mono text-lg font-bold text-white mt-1 tabular-nums">
                    {stats.seasonsParticipated} <span className="text-zinc-500 text-sm">/</span>{' '}
                    <span className="text-rose-400">{stats.tournamentsSkipped}</span>
                  </div>
                </div>
                <div className="border border-[#3D3214] rounded-md p-3.5 bg-[#111113]">
                  <div className="text-xs text-zinc-400">Total Deducted (-20% Compounding)</div>
                  <div className="font-mono text-lg font-bold text-rose-400 mt-1 tabular-nums">
                    {formatSignedPoints(stats.skippedDeductions)}
                  </div>
                </div>
              </div>

              <div className="border border-[#3D3214] rounded-lg overflow-hidden bg-[#111113]">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left min-w-[580px]">
                    <thead>
                      <tr className="bg-[#15130E] text-[#D4AF37] uppercase tracking-wider border-b border-[#3D3214]">
                        <th className="py-3 px-4">Season</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-3">Format</th>
                        <th className="py-3 px-3 text-right">Earned</th>
                        <th className="py-3 px-3 text-right">Deduction</th>
                        <th className="py-3 px-4 text-right">Adjusted Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#251F11] tabular-nums">
                      {stats.participationHistory.map((r) => (
                        <tr key={r.seasonNumber} className="hover:bg-[#17140D]">
                          <td className="py-3 px-4 font-mono font-semibold text-white">{r.label}</td>
                          <td className="py-3 px-3 font-semibold">
                            <span className={r.status === 'Active' ? 'text-emerald-400' : r.status === 'Returned' ? 'text-[#F0D27A]' : 'text-rose-400'}>
                              {r.status}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono text-zinc-300">{r.formatLabel}</td>
                          <td className="py-3 px-3 text-right font-mono text-zinc-200">
                            {r.status === 'Skipped' ? '—' : formatSignedPoints(r.seasonEarned)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-rose-400">
                            {r.deduction !== 0 ? formatSignedPoints(r.deduction) : '—'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-[#F0D27A]">
                            {formatPointsValue(r.adjustedBalance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <p className="text-xs text-zinc-400">
                Each skipped season compounds sequentially: <span className="font-mono text-white">Points After Skip = Previous Adjusted Points × 0.80</span>. Original earned points are never overwritten.
              </p>
            </div>
          ) : tab === 'tournaments' ? (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#D4AF37]" />
                Tournament-by-Tournament Record ({format})
              </h3>
              <div className="border border-[#3D3214] rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[600px] text-sm">
                    <thead>
                      <tr className="bg-[#15130E] text-[#D4AF37] text-xs uppercase tracking-wider border-b border-[#3D3214]">
                        <th className="py-3 px-4">Tournament</th>
                        <th className="py-3 px-3">Format</th>
                        <th className="py-3 px-3">Finish</th>
                        <th className="py-3 px-3 text-right">P / W / L</th>
                        <th className="py-3 px-3 text-right">Form</th>
                        <th className="py-3 px-4 text-right">Pts</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#251F11]">
                      {stats.tournamentHistory.map((th) => (
                        <tr key={th.tournamentId} className="hover:bg-[#17140D]">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-white">{th.tournamentName}</div>
                            <div className="text-xs text-zinc-400">
                              S-{th.seasonNumber} · {th.status === 'completed' ? 'Completed' : 'In Progress'}
                            </div>
                          </td>
                          <td className="py-3 px-3 font-mono text-xs text-zinc-300">{th.format}</td>
                          <td className="py-3 px-3 text-zinc-200">
                            {th.position ? (
                              <span>
                                {STANDING_POINTS_MAP[th.position].shortLabel}
                                {th.isUndefeatedChampion && (
                                  <span className="text-[#F0D27A] text-xs font-medium ml-1.5">· Undefeated</span>
                                )}
                              </span>
                            ) : (
                              <span className="text-zinc-500 text-xs">Pending</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-zinc-300">
                            {th.played} / {th.won} / {th.lost}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              {th.form.length === 0 ? (
                                <span className="text-xs text-zinc-500">—</span>
                              ) : (
                                th.form.map((res, i) => (
                                  <span
                                    key={i}
                                    className={`w-5 h-5 rounded-sm font-mono text-[10px] font-bold inline-flex items-center justify-center ${
                                      res === 'W'
                                        ? 'bg-[#D4AF37] text-black'
                                        : res === 'L'
                                          ? 'bg-rose-900/80 text-rose-200'
                                          : 'bg-zinc-700 text-zinc-200'
                                    }`}
                                  >
                                    {res}
                                  </span>
                                ))
                              )}
                            </div>
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                              th.totalTournamentPoints > 0
                                ? 'text-emerald-400'
                                : th.totalTournamentPoints < 0
                                  ? 'text-rose-400'
                                  : 'text-zinc-400'
                            }`}
                          >
                            {formatSignedPoints(th.totalTournamentPoints)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Chronological Points Transaction Ledger</h3>
                <span className="text-xs text-zinc-400 tabular-nums">{stats.ledger.length} entries</span>
              </div>
              <div className="border border-[#3D3214] rounded-lg divide-y divide-[#251F11] bg-[#111113]">
                {[...stats.ledger].reverse().map((entry) => (
                  <div key={entry.id} className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-[#17140D]">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-white">{entry.label}</div>
                      <div className="text-xs text-zinc-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span>{entry.tournamentName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.format}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{entry.date}</span>
                      </div>
                    </div>
                    <span
                      className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                        entry.points > 0
                          ? 'text-emerald-400'
                          : entry.points < 0
                            ? 'text-rose-400'
                            : 'text-zinc-400'
                      }`}
                    >
                      {formatSignedPoints(entry.points)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatItem({ label, value, highlight = false, isText = false }: { label: string; value: string; highlight?: boolean; isText?: boolean }) {
  return (
    <div>
      <div className="text-xs text-zinc-400">{label}</div>
      <div className={`mt-1 ${isText ? 'text-sm font-semibold' : 'font-mono text-lg font-bold tabular-nums'} ${highlight ? 'text-[#F0D27A]' : 'text-white'}`}>
        {value}
      </div>
    </div>
  );
}

function BreakdownCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="border border-[#3D3214] rounded-md p-3.5 bg-[#111113]">
      <div className="text-xs text-zinc-400">{label}</div>
      <div className={`font-mono text-lg font-bold tabular-nums mt-1 ${value > 0 ? 'text-emerald-400' : value < 0 ? 'text-rose-400' : 'text-zinc-300'}`}>
        {formatSignedPoints(value)}
      </div>
    </div>
  );
}
