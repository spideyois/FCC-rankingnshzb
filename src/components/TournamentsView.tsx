import { useMemo, useState } from 'react';
import { Award, Calendar, ChevronDown, ChevronUp, ShieldAlert, Trophy } from 'lucide-react';
import {
  calculateTournamentEntryBreakdown,
  didTeamParticipateInTournament,
  formatSignedPoints,
} from '../engine/rankingEngine';
import {
  FCCDatabase,
  MATCH_POINTS,
  STANDING_POINTS_MAP,
  Tournament,
  TournamentFormat,
} from '../types/fcc';
import { TeamCrest } from './TeamCrest';

interface TournamentsViewProps {
  db: FCCDatabase;
  onSelectTeam: (teamId: string) => void;
}

interface ParticipantRow {
  teamId: string;
  standingLabel: string;
  standingPriority: number;
  isChampion: boolean;
  isUndefeatedChampion: boolean;
  qualificationStatus: 'qualified' | 'did_not_qualify';
  grpWin: number;
  knockoutWin: number;
  grpLose: number;
  knockoutLose: number;
  draw: number;
  streak3Win: number;
  streak3Lose: number;
  noWinEliminated: boolean;
  seasonPoints: number;
}

function buildParticipantStats(db: FCCDatabase, tour: Tournament): ParticipantRow[] {
  const tourMatches = db.matches
    .filter((m) => m.tournamentId === tour.id)
    .sort((a, b) => a.date.localeCompare(b.date) || a.matchNumber - b.matchNumber);

  const participatingStandings = tour.standings.filter((s) =>
    didTeamParticipateInTournament(tour, s.teamId)
  );

  const rows: ParticipantRow[] = participatingStandings.map((st) => {
    if (st.manualEntry) {
      const e = st.manualEntry;
      const b = calculateTournamentEntryBreakdown(e);
      const posMeta = STANDING_POINTS_MAP[e.finalStanding];
      return {
        teamId: st.teamId,
        standingLabel: posMeta?.label ?? e.finalStanding,
        standingPriority: posMeta?.priority ?? 99,
        isChampion: e.finalStanding === 'champion',
        isUndefeatedChampion: e.finalStanding === 'champion' && e.isUndefeated,
        qualificationStatus: e.qualificationStatus,
        grpWin: e.grpWin,
        knockoutWin: e.knockoutWin,
        grpLose: e.grpLose,
        knockoutLose: e.knockoutLose,
        draw: e.draw,
        streak3Win: e.streak3Win,
        streak3Lose: e.streak3Lose,
        noWinEliminated: e.noWinEliminated,
        seasonPoints: b.totalPoints,
      };
    }

    // Match-by-match fallback calculation for this tournament
    let grpWin = 0;
    let knockoutWin = 0;
    let grpLose = 0;
    let knockoutLose = 0;
    let draw = 0;
    const chronoResults: ('W' | 'L' | 'D')[] = [];

    for (const m of tourMatches) {
      if (m.teamAId !== st.teamId && m.teamBId !== st.teamId) continue;
      const isTeamA = m.teamAId === st.teamId;
      const won = (isTeamA && m.outcome === 'teamA') || (!isTeamA && m.outcome === 'teamB');
      const lost = (isTeamA && m.outcome === 'teamB') || (!isTeamA && m.outcome === 'teamA');

      if (won) {
        if (m.stage === 'group') grpWin++;
        else knockoutWin++;
        chronoResults.push('W');
      } else if (lost) {
        if (m.stage === 'group') grpLose++;
        else knockoutLose++;
        chronoResults.push('L');
      } else {
        draw++;
        chronoResults.push('D');
      }
    }

    let streak3Win = 0;
    let streak3Lose = 0;
    let runW = 0;
    let runL = 0;
    for (const r of chronoResults) {
      if (r === 'W') {
        runW++;
        runL = 0;
        if (runW === 3) {
          streak3Win++;
          runW = 0;
        }
      } else if (r === 'L') {
        runL++;
        runW = 0;
        if (runL === 3) {
          streak3Lose++;
          runL = 0;
        }
      } else {
        runW = 0;
        runL = 0;
      }
    }

    const totalPlayed = grpWin + knockoutWin + grpLose + knockoutLose + draw;
    const totalWon = grpWin + knockoutWin;
    const totalLost = grpLose + knockoutLose;
    const noWinEliminated =
      tour.status === 'completed' && totalPlayed > 0 && totalWon === 0;
    const isUndefeatedChampion =
      st.position === 'champion' && totalPlayed > 0 && totalLost === 0 && totalWon > 0;
    const qualificationStatus =
      st.qualificationStatus ?? (st.position === 'did_not_qualify' ? 'did_not_qualify' : 'qualified');

    const posMeta = st.position ? STANDING_POINTS_MAP[st.position] : undefined;
    const standingPts = posMeta?.points ?? 0;
    const qualPts =
      qualificationStatus === 'did_not_qualify' && st.position !== 'did_not_qualify'
        ? MATCH_POINTS.DID_NOT_QUALIFY
        : 0;
    const matchPts =
      grpWin * MATCH_POINTS.GROUP_WIN +
      knockoutWin * MATCH_POINTS.KNOCKOUT_WIN +
      grpLose * MATCH_POINTS.GROUP_LOSS +
      knockoutLose * MATCH_POINTS.KNOCKOUT_LOSS;
    const bonusPts =
      (isUndefeatedChampion ? MATCH_POINTS.UNDEFEATED_CHAMPION_BONUS : 0) +
      streak3Win * MATCH_POINTS.STREAK_3_WIN_BONUS +
      streak3Lose * MATCH_POINTS.STREAK_3_LOSS_PENALTY +
      (noWinEliminated ? MATCH_POINTS.NO_WIN_ELIMINATED_PENALTY : 0);

    return {
      teamId: st.teamId,
      standingLabel: posMeta?.label ?? 'Pending',
      standingPriority: posMeta?.priority ?? 99,
      isChampion: st.position === 'champion',
      isUndefeatedChampion,
      qualificationStatus,
      grpWin,
      knockoutWin,
      grpLose,
      knockoutLose,
      draw,
      streak3Win,
      streak3Lose,
      noWinEliminated,
      seasonPoints: standingPts + qualPts + matchPts + bonusPts,
    };
  });

  return rows.sort((a, b) => {
    if (a.standingPriority !== b.standingPriority) return a.standingPriority - b.standingPriority;
    return b.seasonPoints - a.seasonPoints;
  });
}

export function TournamentsView({ db, onSelectTeam }: TournamentsViewProps) {
  const [formatFilter, setFormatFilter] = useState<'ALL' | TournamentFormat>('ALL');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [expandedId, setExpandedId] = useState<string | null>(() => {
    const sorted = [...db.tournaments].sort((a, b) => b.seasonNumber - a.seasonNumber);
    return sorted[0]?.id ?? null;
  });

  const teamsMap = useMemo(() => new Map(db.teams.map((t) => [t.id, t])), [db.teams]);

  // Compute each team's first recorded season globally and per format so we can detect Skipped Seasons per tournament
  const skippedByTournament = useMemo(() => {
    const map = new Map<string, string[]>();
    const chronoTours = [...db.tournaments].sort((a, b) => {
      if (a.seasonNumber !== b.seasonNumber) return a.seasonNumber - b.seasonNumber;
      return a.startDate.localeCompare(b.startDate);
    });

    const firstSeasonByFormat: Record<TournamentFormat, Map<string, number>> = {
      BIG: new Map(),
      MINI: new Map(),
    };

    for (const tour of chronoTours) {
      const fmtFirst = firstSeasonByFormat[tour.format];
      const skippedTeamIds: string[] = [];

      for (const team of db.teams) {
        const joinedAt = fmtFirst.get(team.id);
        const played = didTeamParticipateInTournament(tour, team.id);
        if (played) {
          if (joinedAt === undefined) fmtFirst.set(team.id, tour.seasonNumber);
        } else if (joinedAt !== undefined && joinedAt < tour.seasonNumber) {
          skippedTeamIds.push(team.id);
        }
      }
      map.set(tour.id, skippedTeamIds);
    }
    return map;
  }, [db.tournaments, db.teams]);

  const sortedTournaments = useMemo(() => {
    return [...db.tournaments]
      .filter((t) => formatFilter === 'ALL' || t.format === formatFilter)
      .sort((a, b) => {
        const diff = a.seasonNumber - b.seasonNumber;
        if (diff !== 0) return sortOrder === 'newest' ? -diff : diff;
        return sortOrder === 'newest'
          ? b.startDate.localeCompare(a.startDate)
          : a.startDate.localeCompare(b.startDate);
      });
  }, [db.tournaments, formatFilter, sortOrder]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--site-border)] pb-5">
        <div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[var(--site-text)]">
            Tournament
          </h2>
          <p className="text-sm text-[var(--site-text-muted)] mt-1">
            Chronological season breakdown including Champion, Runner-up, full match/streak stats, and auto-detected Skipped Seasons (-20%).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="theme-tablist inline-flex items-center">
            {(['ALL', 'BIG', 'MINI'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`theme-tab px-3 py-1.5 text-xs font-bold tracking-wider transition-colors whitespace-nowrap ${
                  formatFilter === fmt
                    ? fmt === 'BIG'
                      ? 'bg-[#2563EB] text-white theme-tab-active'
                      : fmt === 'MINI'
                        ? 'bg-[#E11D48] text-white theme-tab-active'
                        : 'bg-[var(--site-accent)] text-[var(--site-on-accent)] theme-tab-active'
                    : 'text-[var(--site-text-muted)] hover:text-[var(--site-text)]'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          <div className="theme-tablist inline-flex items-center">
            {(['newest', 'oldest'] as const).map((ord) => (
              <button
                key={ord}
                type="button"
                onClick={() => setSortOrder(ord)}
                className={`theme-tab px-3 py-1.5 text-xs font-bold capitalize transition-colors whitespace-nowrap ${
                  sortOrder === ord
                    ? 'bg-[var(--site-accent)] text-[var(--site-on-accent)] theme-tab-active'
                    : 'text-[var(--site-text-muted)] hover:text-[var(--site-text)]'
                }`}
              >
                {ord === 'newest' ? 'Newest First' : 'Oldest First'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {sortedTournaments.length === 0 ? (
        <div className="theme-card p-12 text-center">
          <Calendar className="w-8 h-8 text-[var(--site-accent)]/70 mx-auto mb-2" />
          <p className="text-sm font-medium text-[var(--site-text)]">No tournaments found for this filter.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {sortedTournaments.map((tour) => {
            const isOpen = expandedId === tour.id;
            const participantRows = buildParticipantStats(db, tour);
            const championRow = participantRows.find((r) => r.isChampion);
            const runnerUpRow = participantRows.find((r) => r.standingLabel === 'Runner-up');
            const championTeam = championRow ? teamsMap.get(championRow.teamId) : null;
            const runnerUpTeam = runnerUpRow ? teamsMap.get(runnerUpRow.teamId) : null;
            const skippedIds = skippedByTournament.get(tour.id) ?? [];

            return (
              <div
                key={tour.id}
                className={`theme-card overflow-hidden ${
                  tour.format === 'BIG'
                    ? '!border-[#2563EB]/60'
                    : '!border-[#E11D48]/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : tour.id)}
                  className="w-full px-5 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-[var(--site-row-hover)] transition-colors text-left"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-[var(--site-text-muted)] flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[11px] font-bold ${
                          tour.format === 'BIG'
                            ? 'bg-[#2563EB]/15 text-[#2563EB]'
                            : 'bg-[#E11D48]/15 text-[#E11D48]'
                        }`}
                      >
                        S-{tour.seasonNumber} · {tour.format}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{tour.status === 'completed' ? 'Completed' : 'In Progress'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{tour.startDate}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {participantRows.length} Teams
                      </span>
                      {skippedIds.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-rose-500 font-semibold">
                            {skippedIds.length} Skipped
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-[var(--site-text)] mt-1">{tour.name}</h3>
                    {/* Champion & Runner-up summary visible even when collapsed */}
                    <div className="mt-2 flex flex-wrap items-center gap-4 text-xs">
                      {championTeam && (
                        <span className="inline-flex items-center gap-1.5 text-[var(--site-accent-bright)] font-semibold">
                          <Trophy className="w-3.5 h-3.5 text-[var(--site-accent)]" />
                          Champion: {championTeam.name}
                          {championRow?.isUndefeatedChampion && (
                            <span className="ml-1 px-1.5 py-0.5 text-[10px] font-bold uppercase bg-[var(--site-accent)] text-[var(--site-on-accent)] rounded-sm">
                              Undefeated
                            </span>
                          )}
                        </span>
                      )}
                      {runnerUpTeam && (
                        <span className="inline-flex items-center gap-1.5 text-[var(--site-text-secondary)] font-medium">
                          <Award className="w-3.5 h-3.5 text-[var(--site-text-muted)]" />
                          Runner-up: {runnerUpTeam.name}
                        </span>
                      )}
                    </div>
                  </div>

                  {isOpen ? (
                    <ChevronUp className="w-5 h-5 text-[var(--site-accent)] shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-[var(--site-text-muted)] shrink-0" />
                  )}
                </button>

                {isOpen && (
                  <div className="border-t border-[var(--site-border-subtle)] p-4 sm:p-5 bg-[var(--site-surface-alt)] space-y-5">
                    {tour.notes && <p className="text-sm text-[var(--site-text-muted)]">{tour.notes}</p>}

                    {/* Full Participant Table */}
                    <div className="border border-[var(--site-border-subtle)] rounded-lg overflow-hidden bg-[var(--site-surface-solid)]">
                      <div className="overflow-x-auto">
                        <table className="theme-ranking-table w-full text-xs text-left min-w-[820px]">
                          <thead>
                            <tr className="bg-[var(--site-surface-alt)] text-[var(--site-accent-bright)] uppercase tracking-wider border-b border-[var(--site-border)]">
                              <th className="py-3 px-4">Team</th>
                              <th className="py-3 px-3">Final Standing</th>
                              <th className="py-3 px-2 text-center">Qual.</th>
                              <th className="py-3 px-2 text-right">Grp Win</th>
                              <th className="py-3 px-2 text-right">KO Win</th>
                              <th className="py-3 px-2 text-right">Grp Lose</th>
                              <th className="py-3 px-2 text-right">KO Lose</th>
                              <th className="py-3 px-2 text-right">Draw</th>
                              <th className="py-3 px-3">Streaks / Bonus</th>
                              <th className="py-3 px-4 text-right">Season Pts</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--site-border-subtle)] tabular-nums">
                            {participantRows.map((row) => {
                              const team = teamsMap.get(row.teamId);
                              if (!team) return null;
                              const streakBadges: string[] = [];
                              if (row.streak3Win > 0) streakBadges.push(`${row.streak3Win}× 3W (+${row.streak3Win * 3})`);
                              if (row.streak3Lose > 0) streakBadges.push(`${row.streak3Lose}× 3L (${row.streak3Lose * -3})`);
                              if (row.noWinEliminated) streakBadges.push('No Win (-10)');
                              if (row.isUndefeatedChampion) streakBadges.push('Undefeated (+10)');

                              return (
                                <tr key={row.teamId} className="hover:bg-[var(--site-row-hover)]">
                                  <td className="py-3 px-4 whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => onSelectTeam(team.id)}
                                      className="flex items-center gap-2.5 font-semibold text-[var(--site-text)] hover:text-[var(--site-accent-bright)] transition-colors"
                                    >
                                      <TeamCrest team={team} size="sm" />
                                      <span>{team.name}</span>
                                    </button>
                                  </td>
                                  <td className="py-3 px-3 text-[var(--site-text-secondary)] whitespace-nowrap font-medium">
                                    {row.standingLabel}
                                  </td>
                                  <td className="py-3 px-2 text-center whitespace-nowrap">
                                    <span
                                      className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                        row.qualificationStatus === 'did_not_qualify'
                                          ? 'bg-rose-500/15 text-rose-500 border border-rose-500/30'
                                          : 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                                      }`}
                                    >
                                      {row.qualificationStatus === 'did_not_qualify'
                                        ? "Didn't qualify"
                                        : 'Qualified'}
                                    </span>
                                  </td>
                                  <td className="py-3 px-2 text-right font-mono text-[var(--site-text-secondary)]">{row.grpWin}</td>
                                  <td className="py-3 px-2 text-right font-mono text-[var(--site-text-secondary)]">{row.knockoutWin}</td>
                                  <td className="py-3 px-2 text-right font-mono text-[var(--site-text-muted)]">{row.grpLose}</td>
                                  <td className="py-3 px-2 text-right font-mono text-[var(--site-text-muted)]">{row.knockoutLose}</td>
                                  <td className="py-3 px-2 text-right font-mono text-[var(--site-text-muted)]">{row.draw}</td>
                                  <td className="py-3 px-3 text-[11px] text-[var(--site-text-secondary)] whitespace-nowrap">
                                    {streakBadges.length > 0 ? streakBadges.join(' · ') : '—'}
                                  </td>
                                  <td
                                    className={`py-3 px-4 text-right font-mono font-bold whitespace-nowrap ${
                                      row.seasonPoints > 0
                                        ? 'text-emerald-500'
                                        : row.seasonPoints < 0
                                          ? 'text-rose-500'
                                          : 'text-[var(--site-text-muted)]'
                                    }`}
                                  >
                                    {formatSignedPoints(row.seasonPoints)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Auto-detected Skipped Season Teams */}
                    {skippedIds.length > 0 && (
                      <div className="border border-rose-500/40 bg-rose-500/10 rounded-lg p-4 space-y-2.5">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-500">
                          <ShieldAlert className="w-4 h-4" />
                          Auto-Detected Skipped Season (-20% pts)
                        </div>
                        <div className="flex flex-wrap gap-2.5">
                          {skippedIds.map((id) => {
                            const team = teamsMap.get(id);
                            if (!team) return null;
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() => onSelectTeam(id)}
                                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[var(--site-surface-solid)] border border-rose-500/40 hover:border-rose-500 text-xs text-[var(--site-text)] transition-colors"
                              >
                                <TeamCrest team={team} size="sm" />
                                <span className="font-semibold">{team.name}</span>
                                <span className="font-mono text-rose-500">Skipped Season (-20% pts)</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
