import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Award, CheckCircle2, FileText, Target, Trophy, X } from 'lucide-react';
import {
  computePlayerAchievements,
  getAllPlayerRankingsSnapshot,
} from '../engine/playerAchievements';
import {
  formatDecimal2,
  formatPointsDisplay,
  formatSignedDecimal,
} from '../engine/playerRankingEngine';
import { FCCDatabase, TournamentFormat } from '../types/fcc';
import {
  BattingPlayerRankingRow,
  BowlingPlayerRankingRow,
  Player,
} from '../types/players';
import { PlayerDocumentsPanel } from './PlayerDocumentsPanel';

type ProfileTab = 'batting' | 'bowling' | 'documents';

type PlayerProfileModalProps =
  | {
      mode: 'batting';
      row: BattingPlayerRankingRow;
      rulesConfigured?: boolean;
      db?: FCCDatabase;
      canEdit?: boolean;
      onUpdateDb?: (nextDb: FCCDatabase) => void;
      onRequestAdminUnlock?: () => void;
      onClose: () => void;
    }
  | {
      mode: 'bowling';
      row: BowlingPlayerRankingRow;
      rulesConfigured: boolean;
      db?: FCCDatabase;
      canEdit?: boolean;
      onUpdateDb?: (nextDb: FCCDatabase) => void;
      onRequestAdminUnlock?: () => void;
      onClose: () => void;
    }
  | {
      mode: 'player';
      player: Player;
      initialFormat?: TournamentFormat;
      initialTab?: ProfileTab;
      db: FCCDatabase;
      canEdit: boolean;
      onUpdateDb: (nextDb: FCCDatabase) => void;
      onRequestAdminUnlock?: () => void;
      onClose: () => void;
    };

export function PlayerProfileModal(props: PlayerProfileModalProps) {
  const { onClose, db, canEdit = false, onUpdateDb, onRequestAdminUnlock } = props;

  const initialFormat: TournamentFormat =
    props.mode === 'player' ? (props.initialFormat ?? 'BIG') : props.row.format;
  const initialTab: ProfileTab =
    props.mode === 'player' ? (props.initialTab ?? 'batting') : props.mode;

  const [activeFormat, setActiveFormat] = useState<TournamentFormat>(initialFormat);
  const [activeTab, setActiveTab] = useState<ProfileTab>(initialTab);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const targetPlayer: Player =
    props.mode === 'player' ? props.player : props.row.player;

  // Live recalculated snapshot when db is provided (so confirming a PDF/photo immediately updates the profile!)
  const snapshot = useMemo(() => {
    if (!db) return null;
    return getAllPlayerRankingsSnapshot(db);
  }, [db]);

  const liveBatRow: BattingPlayerRankingRow | undefined = snapshot
    ? (activeFormat === 'BIG' ? snapshot.bigBat : snapshot.miniBat).allRows.find(
        (r) => r.player.id === targetPlayer.id
      )
    : props.mode === 'batting'
      ? props.row
      : undefined;

  const liveBowlRow: BowlingPlayerRankingRow | undefined = snapshot
    ? (activeFormat === 'BIG' ? snapshot.bigBowl : snapshot.miniBowl).allRows.find(
        (r) => r.player.id === targetPlayer.id
      )
    : props.mode === 'bowling'
      ? props.row
      : undefined;

  const bowlRulesConfigured = snapshot
    ? (activeFormat === 'BIG' ? snapshot.bigBowl : snapshot.miniBowl).rulesConfigured
    : props.mode === 'bowling'
      ? props.rulesConfigured
      : false;

  const achievements = useMemo(() => {
    if (!snapshot) return [];
    const bigBat = snapshot.bigBat.allRows.find((r) => r.player.id === targetPlayer.id);
    const miniBat = snapshot.miniBat.allRows.find((r) => r.player.id === targetPlayer.id);
    const bigBowl = snapshot.bigBowl.allRows.find((r) => r.player.id === targetPlayer.id);
    const miniBowl = snapshot.miniBowl.allRows.find((r) => r.player.id === targetPlayer.id);
    return computePlayerAchievements(bigBat, miniBat, bigBowl, miniBowl);
  }, [snapshot, targetPlayer.id]);

  const activeRowMeta =
    activeTab === 'batting'
      ? liveBatRow
      : activeTab === 'bowling'
        ? liveBowlRow
        : liveBatRow ?? liveBowlRow;

  const defaultTeamId =
    liveBatRow?.primaryTeamId ||
    liveBowlRow?.primaryTeamId ||
    db?.teams[0]?.id;

  const formatBadgeClass =
    activeFormat === 'BIG'
      ? 'bg-[#2563EB] text-white'
      : 'bg-[#B91C3C] text-white';

  const tierClass = (tier: 'gold' | 'blue' | 'emerald' | 'rose') => {
    if (tier === 'gold') return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
    if (tier === 'emerald') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
    if (tier === 'rose') return 'bg-rose-500/15 text-rose-300 border-rose-500/40';
    return 'bg-blue-500/15 text-blue-300 border-blue-500/40';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${targetPlayer.name} profile`}
    >
      <div
        className="theme-card w-full max-w-4xl max-h-[92vh] overflow-y-auto my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="sticky top-0 z-10 px-4 sm:px-6 py-4 bg-[var(--site-surface-solid)] border-b border-[var(--site-border)] space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-[4px] ${formatBadgeClass}`}>
                  {activeFormat} Format
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--site-accent-bright)]">
                  {activeTab === 'batting' ? (
                    <Award className="w-3.5 h-3.5" />
                  ) : activeTab === 'bowling' ? (
                    <Target className="w-3.5 h-3.5" />
                  ) : (
                    <FileText className="w-3.5 h-3.5" />
                  )}
                  {activeTab === 'batting'
                    ? 'Batting Profile'
                    : activeTab === 'bowling'
                      ? 'Bowling Profile'
                      : 'Documents & Upload'}
                </span>
                {activeRowMeta && (
                  activeRowMeta.isEligible ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase rounded-[4px] bg-emerald-500/15 text-emerald-400 border border-emerald-500/35">
                      <CheckCircle2 className="w-3 h-3" />
                      Eligible
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase rounded-[4px] bg-amber-500/15 text-amber-400 border border-amber-500/35">
                      <AlertTriangle className="w-3 h-3" />
                      Ineligible (Min {activeRowMeta.minInningsRequired} Inn)
                    </span>
                  )
                )}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--site-text)] truncate">
                {targetPlayer.name}
              </h2>
              <p className="text-xs text-[var(--site-text-muted)] mt-0.5">
                Player ID: <span className="font-mono text-[var(--site-accent-bright)]">{targetPlayer.id}</span>
                {activeRowMeta && (
                  <>
                    {' · '}Latest Team: <span className="text-[var(--site-text-secondary)] font-semibold">{activeRowMeta.latestTeamName}</span>
                    {' · '}First Season: <span className="font-mono text-[var(--site-accent-bright)]">S-{activeRowMeta.firstParticipationSeason}</span>
                    {' · '}Played: {activeRowMeta.seasonsPlayed} | Skipped: {activeRowMeta.seasonsSkipped}
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close player profile"
              className="p-2 rounded-md border border-[var(--site-border)] text-[var(--site-text-muted)] hover:text-[var(--site-text)] hover:border-[var(--site-accent)] shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Profile Navigation Tabs + Format Switcher when db is connected */}
          {db && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="inline-flex items-center gap-1 p-0.5 rounded-[4px] bg-[var(--site-bg)] border border-[var(--site-border)]">
                {(
                  [
                    { id: 'batting', label: 'Batting' },
                    { id: 'bowling', label: 'Bowling' },
                    { id: 'documents', label: 'Documents & Upload' },
                  ] as { id: ProfileTab; label: string }[]
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-[3px] transition-colors cursor-pointer whitespace-nowrap ${
                      activeTab === t.id
                        ? 'bg-[var(--site-accent)] text-black'
                        : 'text-[var(--site-text-muted)] hover:text-[var(--site-text)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {activeTab !== 'documents' && (
                <div className="inline-flex items-center gap-1 p-0.5 rounded-[4px] bg-[var(--site-bg)] border border-[var(--site-border)]">
                  {(['BIG', 'MINI'] as TournamentFormat[]).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setActiveFormat(fmt)}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-[3px] cursor-pointer ${
                        activeFormat === fmt
                          ? fmt === 'BIG'
                            ? 'bg-[#2563EB] text-white'
                            : 'bg-[#B91C3C] text-white'
                          : 'text-[var(--site-text-muted)] hover:text-[var(--site-text)]'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-4 sm:p-6 space-y-6">
          {/* Live Career Achievements Strip */}
          {achievements.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--site-accent-bright)] flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" />
                Career Achievements
              </h3>
              <div className="flex flex-wrap gap-2">
                {achievements.map((a) => (
                  <span
                    key={a.id}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] border text-[11px] font-bold ${tierClass(a.tier)}`}
                    title={a.detail}
                  >
                    <Award className="w-3 h-3 shrink-0" />
                    <span>{a.label}</span>
                    <span className="opacity-75 font-medium">({a.detail})</span>
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* BATTING VIEW */}
          {activeTab === 'batting' && (
            liveBatRow ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <SummaryBox label="Official Rank" value={liveBatRow.rank !== null ? (liveBatRow.isTied ? `= (#${liveBatRow.rank})` : `#${liveBatRow.rank}`) : 'NR'} highlight />
                  <SummaryBox label="Career Rating" value={formatDecimal2(liveBatRow.rating)} highlight />
                  <SummaryBox label="Effective Pts" value={formatPointsDisplay(liveBatRow.effectivePoints)} />
                  <SummaryBox label="Raw Earned" value={formatPointsDisplay(liveBatRow.rawEarnedPoints)} />
                  <SummaryBox label="Total Runs" value={String(liveBatRow.totalRuns)} />
                  <SummaryBox label="Total Innings" value={String(liveBatRow.totalInnings)} />
                </div>

                <section className="space-y-2.5">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--site-accent-bright)]">
                    Complete Point Breakdown
                  </h3>
                  <div className="border border-[var(--site-border)] rounded-md overflow-hidden">
                    <table className="w-full text-xs sm:text-sm text-left">
                      <thead>
                        <tr className="bg-[var(--site-surface-alt)] text-[var(--site-text-muted)] border-b border-[var(--site-border)] text-[11px] uppercase tracking-wider">
                          <th className="py-2.5 px-3 sm:px-4">Category</th>
                          <th className="py-2.5 px-3 sm:px-4 text-center">Statistics</th>
                          <th className="py-2.5 px-3 sm:px-4 text-right">Points</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--site-border-subtle)] tabular-nums">
                        {liveBatRow.breakdown.map((line) => (
                          <tr key={line.key} className="hover:bg-[var(--site-row-hover)]">
                            <td className="py-2 px-3 sm:px-4 font-medium text-[var(--site-text)]">{line.category}</td>
                            <td className="py-2 px-3 sm:px-4 text-center text-[var(--site-text-secondary)]">{line.statistic}</td>
                            <td
                              className={`py-2 px-3 sm:px-4 text-right font-mono font-semibold ${
                                line.points > 0
                                  ? 'text-emerald-400'
                                  : line.points < 0
                                    ? 'text-rose-400'
                                    : 'text-[var(--site-text-muted)]'
                              }`}
                            >
                              {formatSignedDecimal(line.points)}
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-[var(--site-surface-alt)] font-bold border-t border-[var(--site-border)]">
                          <td className="py-2.5 px-3 sm:px-4 text-[var(--site-text)]">TOTAL POINTS</td>
                          <td className="py-2.5 px-3 sm:px-4 text-center text-[var(--site-text-muted)]">Effective Cumulative</td>
                          <td className="py-2.5 px-3 sm:px-4 text-right font-mono text-[var(--site-text)]">
                            {formatPointsDisplay(liveBatRow.effectivePoints)}
                          </td>
                        </tr>
                        <tr className="bg-[var(--site-surface-alt)] font-bold">
                          <td className="py-2.5 px-3 sm:px-4 text-[var(--site-text)]">TOTAL INNINGS</td>
                          <td className="py-2.5 px-3 sm:px-4 text-center text-[var(--site-text)]">{liveBatRow.totalInnings}</td>
                          <td className="py-2.5 px-3 sm:px-4 text-right text-[var(--site-text-muted)]">—</td>
                        </tr>
                        <tr className="bg-[var(--site-accent-soft)] font-extrabold">
                          <td className="py-2.5 px-3 sm:px-4 text-[var(--site-accent-bright)]">FINAL RATING</td>
                          <td className="py-2.5 px-3 sm:px-4 text-center text-[var(--site-text-muted)] text-[11px] font-medium">
                            Total Points ÷ Total Innings
                          </td>
                          <td className="py-2.5 px-3 sm:px-4 text-right font-mono text-base text-[var(--site-accent-bright)]">
                            {formatDecimal2(liveBatRow.rating)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="space-y-2.5">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--site-accent-bright)]">
                    Season-wise Batting Statistics
                  </h3>
                  <div className="border border-[var(--site-border)] rounded-md overflow-x-auto">
                    <table className="w-full text-xs text-left min-w-[780px] tabular-nums">
                      <thead>
                        <tr className="bg-[var(--site-surface-alt)] text-[var(--site-text-muted)] border-b border-[var(--site-border)] text-[10.5px] uppercase">
                          <th className="py-2 px-3">Season</th>
                          <th className="py-2 px-3">Team</th>
                          <th className="py-2 px-2 text-center">Inn</th>
                          <th className="py-2 px-2 text-center">Runs</th>
                          <th className="py-2 px-2 text-center">Balls</th>
                          <th className="py-2 px-2 text-center">SR</th>
                          <th className="py-2 px-2 text-center">30/50/70/100</th>
                          <th className="py-2 px-2 text-center">F30/50/70/100</th>
                          <th className="py-2 px-2 text-center">Duck</th>
                          <th className="py-2 px-2 text-center">NO</th>
                          <th className="py-2 px-3 text-right">Pts</th>
                          <th className="py-2 px-3 text-right">Rating</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--site-border-subtle)]">
                        {liveBatRow.seasonHistory.map((s) => (
                          <tr key={s.entryId} className="hover:bg-[var(--site-row-hover)]">
                            <td className="py-2 px-3 font-mono font-bold text-[var(--site-accent-bright)]">S-{s.seasonNumber}</td>
                            <td className="py-2 px-3 text-[var(--site-text)]">{s.teamName}</td>
                            <td className="py-2 px-2 text-center">{s.innings}</td>
                            <td className="py-2 px-2 text-center font-semibold text-[var(--site-text)]">{s.runs}</td>
                            <td className="py-2 px-2 text-center">{s.ballsFaced}</td>
                            <td className="py-2 px-2 text-center font-mono">{formatDecimal2(s.strikeRate)}</td>
                            <td className="py-2 px-2 text-center font-mono">{s.count30}/{s.count50}/{s.count70}/{s.count100}</td>
                            <td className="py-2 px-2 text-center font-mono">{s.final30}/{s.final50}/{s.final70}/{s.final100}</td>
                            <td className="py-2 px-2 text-center">{s.ducks}</td>
                            <td className="py-2 px-2 text-center">{s.notOuts}</td>
                            <td className="py-2 px-3 text-right font-mono font-semibold text-[var(--site-text)]">{formatPointsDisplay(s.totalPoints)}</td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-[var(--site-accent-bright)]">{formatDecimal2(s.rating)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <ParticipationSection
                  history={liveBatRow.participationHistory}
                  rulesConfigured={true}
                />
              </>
            ) : (
              <div className="p-6 rounded-md border border-[var(--site-border-subtle)] bg-[var(--site-surface-alt)] text-center text-xs text-[var(--site-text-muted)]">
                No {activeFormat} batting statistics recorded for {targetPlayer.name} yet. Upload a batting scorecard PDF or photo below to add them automatically.
              </div>
            )
          )}

          {/* BOWLING VIEW */}
          {activeTab === 'bowling' && (
            liveBowlRow ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <SummaryBox
                    label="Official Rank"
                    value={bowlRulesConfigured && liveBowlRow.rank !== null ? (liveBowlRow.isTied ? `= (#${liveBowlRow.rank})` : `#${liveBowlRow.rank}`) : '—'}
                    highlight
                  />
                  <SummaryBox
                    label="Career Rating"
                    value={bowlRulesConfigured && liveBowlRow.rating !== null ? formatDecimal2(liveBowlRow.rating) : 'Pending'}
                    highlight
                  />
                  <SummaryBox
                    label="Effective Pts"
                    value={bowlRulesConfigured && liveBowlRow.effectivePoints !== null ? formatPointsDisplay(liveBowlRow.effectivePoints) : 'Pending'}
                  />
                  <SummaryBox label="Wickets" value={String(liveBowlRow.totalWickets)} />
                  <SummaryBox label="Overs" value={liveBowlRow.totalOversDisplay} />
                  <SummaryBox label="Economy" value={formatDecimal2(liveBowlRow.overallEconomy)} />
                </div>

                <section className="space-y-2.5">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--site-accent-bright)]">
                    Complete Point Breakdown
                  </h3>
                  {!bowlRulesConfigured ? (
                    <div className="p-4 rounded-md border border-amber-500/35 bg-amber-500/10 text-xs text-amber-200">
                      Official FCC Bowling scoring rules have not been configured yet. Configure them in Admin Panel → Ranking Rules to calculate bowling points and ratings.
                    </div>
                  ) : (
                    <div className="border border-[var(--site-border)] rounded-md overflow-hidden">
                      <table className="w-full text-xs sm:text-sm text-left">
                        <thead>
                          <tr className="bg-[var(--site-surface-alt)] text-[var(--site-text-muted)] border-b border-[var(--site-border)] text-[11px] uppercase tracking-wider">
                            <th className="py-2.5 px-3 sm:px-4">Category</th>
                            <th className="py-2.5 px-3 sm:px-4 text-center">Statistics</th>
                            <th className="py-2.5 px-3 sm:px-4 text-right">Points</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--site-border-subtle)] tabular-nums">
                          {liveBowlRow.breakdown.map((line) => (
                            <tr key={line.key} className="hover:bg-[var(--site-row-hover)]">
                              <td className="py-2 px-3 sm:px-4 font-medium text-[var(--site-text)]">{line.category}</td>
                              <td className="py-2 px-3 sm:px-4 text-center text-[var(--site-text-secondary)]">{line.statistic}</td>
                              <td
                                className={`py-2 px-3 sm:px-4 text-right font-mono font-semibold ${
                                  line.points > 0
                                    ? 'text-emerald-400'
                                    : line.points < 0
                                      ? 'text-rose-400'
                                      : 'text-[var(--site-text-muted)]'
                                }`}
                              >
                                {formatSignedDecimal(line.points)}
                              </td>
                            </tr>
                          ))}
                          <tr className="bg-[var(--site-surface-alt)] font-bold border-t border-[var(--site-border)]">
                            <td className="py-2.5 px-3 sm:px-4 text-[var(--site-text)]">TOTAL POINTS</td>
                            <td className="py-2.5 px-3 sm:px-4 text-center text-[var(--site-text-muted)]">Effective Cumulative</td>
                            <td className="py-2.5 px-3 sm:px-4 text-right font-mono text-[var(--site-text)]">
                              {formatPointsDisplay(liveBowlRow.effectivePoints ?? 0)}
                            </td>
                          </tr>
                          <tr className="bg-[var(--site-surface-alt)] font-bold">
                            <td className="py-2.5 px-3 sm:px-4 text-[var(--site-text)]">TOTAL INNINGS</td>
                            <td className="py-2.5 px-3 sm:px-4 text-center text-[var(--site-text)]">{liveBowlRow.totalInnings}</td>
                            <td className="py-2.5 px-3 sm:px-4 text-right text-[var(--site-text-muted)]">—</td>
                          </tr>
                          <tr className="bg-[var(--site-accent-soft)] font-extrabold">
                            <td className="py-2.5 px-3 sm:px-4 text-[var(--site-accent-bright)]">FINAL RATING</td>
                            <td className="py-2.5 px-3 sm:px-4 text-center text-[var(--site-text-muted)] text-[11px] font-medium">
                              Total Points ÷ Total Innings
                            </td>
                            <td className="py-2.5 px-3 sm:px-4 text-right font-mono text-base text-[var(--site-accent-bright)]">
                              {formatDecimal2(liveBowlRow.rating ?? 0)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <section className="space-y-2.5">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--site-accent-bright)]">
                    Season-wise Bowling Statistics
                  </h3>
                  <div className="border border-[var(--site-border)] rounded-md overflow-x-auto">
                    <table className="w-full text-xs text-left min-w-[740px] tabular-nums">
                      <thead>
                        <tr className="bg-[var(--site-surface-alt)] text-[var(--site-text-muted)] border-b border-[var(--site-border)] text-[10.5px] uppercase">
                          <th className="py-2 px-3">Season</th>
                          <th className="py-2 px-3">Team</th>
                          <th className="py-2 px-2 text-center">Inn</th>
                          <th className="py-2 px-2 text-center">Overs</th>
                          <th className="py-2 px-2 text-center">Wkts</th>
                          <th className="py-2 px-2 text-center">Runs</th>
                          <th className="py-2 px-2 text-center">Mdns</th>
                          <th className="py-2 px-2 text-center">HT</th>
                          <th className="py-2 px-2 text-center">Econ</th>
                          <th className="py-2 px-2 text-center">3W/4W/5W</th>
                          <th className="py-2 px-2 text-center">F3W/4W/5W</th>
                          <th className="py-2 px-3 text-right">Pts</th>
                          <th className="py-2 px-3 text-right">Rating</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--site-border-subtle)]">
                        {liveBowlRow.seasonHistory.map((s) => (
                          <tr key={s.entryId} className="hover:bg-[var(--site-row-hover)]">
                            <td className="py-2 px-3 font-mono font-bold text-[var(--site-accent-bright)]">S-{s.seasonNumber}</td>
                            <td className="py-2 px-3 text-[var(--site-text)]">{s.teamName}</td>
                            <td className="py-2 px-2 text-center">{s.innings}</td>
                            <td className="py-2 px-2 text-center font-mono">{s.overs}</td>
                            <td className="py-2 px-2 text-center font-semibold text-[var(--site-text)]">{s.wickets}</td>
                            <td className="py-2 px-2 text-center">{s.runsConceded}</td>
                            <td className="py-2 px-2 text-center">{s.maidens}</td>
                            <td className="py-2 px-2 text-center">{s.hatTricks}</td>
                            <td className="py-2 px-2 text-center font-mono">{formatDecimal2(s.economyRate)}</td>
                            <td className="py-2 px-2 text-center font-mono">{s.count3W}/{s.count4W}/{s.count5W}</td>
                            <td className="py-2 px-2 text-center font-mono">{s.final3W}/{s.final4W}/{s.final5W}</td>
                            <td className="py-2 px-3 text-right font-mono font-semibold text-[var(--site-text)]">
                              {s.totalPoints !== null ? formatPointsDisplay(s.totalPoints) : '—'}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-[var(--site-accent-bright)]">
                              {s.rating !== null ? formatDecimal2(s.rating) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <ParticipationSection
                  history={liveBowlRow.participationHistory}
                  rulesConfigured={bowlRulesConfigured}
                />
              </>
            ) : (
              <div className="p-6 rounded-md border border-[var(--site-border-subtle)] bg-[var(--site-surface-alt)] text-center text-xs text-[var(--site-text-muted)]">
                No {activeFormat} bowling statistics recorded for {targetPlayer.name} yet. Upload a bowling scorecard PDF or photo below to add them automatically.
              </div>
            )
          )}

          {/* DEDICATED INDIVIDUAL PLAYER DOCUMENTS & STATISTICS UPLOAD SECTION (ALWAYS INSIDE EVERY PLAYER PROFILE) */}
          {db && onUpdateDb && (
            <PlayerDocumentsPanel
              db={db}
              player={targetPlayer}
              defaultFormat={activeFormat}
              defaultTeamId={defaultTeamId}
              canEdit={canEdit}
              onUpdateDb={onUpdateDb}
              onRequestAdminUnlock={onRequestAdminUnlock}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function ParticipationSection({
  history,
  rulesConfigured,
}: {
  history: BattingPlayerRankingRow['participationHistory'];
  rulesConfigured: boolean;
}) {
  return (
    <section className="space-y-2.5">
      <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--site-accent-bright)]">
        Participation &amp; Skip Decay History
      </h3>
      <div className="border border-[var(--site-border)] rounded-md overflow-x-auto">
        <table className="w-full text-xs text-left min-w-[540px] tabular-nums">
          <thead>
            <tr className="bg-[var(--site-surface-alt)] text-[var(--site-text-muted)] border-b border-[var(--site-border)] text-[10.5px] uppercase">
              <th className="py-2 px-3">Season</th>
              <th className="py-2 px-3">Status</th>
              <th className="py-2 px-3">Team</th>
              <th className="py-2 px-3 text-center">Innings</th>
              <th className="py-2 px-3 text-right">Earned</th>
              <th className="py-2 px-3 text-right">Skip Decay (-20%)</th>
              <th className="py-2 px-3 text-right">Effective Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--site-border-subtle)]">
            {history.map((h) => (
              <tr key={h.seasonNumber}>
                <td className="py-2 px-3 font-mono font-bold text-[var(--site-text)]">{h.label}</td>
                <td className="py-2 px-3">
                  <span
                    className={`font-semibold ${
                      h.status === 'Active'
                        ? 'text-emerald-400'
                        : h.status === 'Returned'
                          ? 'text-[var(--site-accent-bright)]'
                          : 'text-rose-400'
                    }`}
                  >
                    {h.status}
                  </span>
                </td>
                <td className="py-2 px-3 text-[var(--site-text-secondary)]">{h.teamName}</td>
                <td className="py-2 px-3 text-center">{h.inningsInSeason}</td>
                <td className="py-2 px-3 text-right font-mono text-[var(--site-text)]">
                  {h.seasonEarned !== null ? formatSignedDecimal(h.seasonEarned) : '—'}
                </td>
                <td className="py-2 px-3 text-right font-mono text-rose-400">
                  {h.deduction !== 0 ? formatSignedDecimal(h.deduction) : '—'}
                </td>
                <td className="py-2 px-3 text-right font-mono font-bold text-[var(--site-accent-bright)]">
                  {rulesConfigured ? formatPointsDisplay(h.effectiveBalance) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function SummaryBox({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="p-3 rounded-md border border-[var(--site-border-subtle)] bg-[var(--site-surface-alt)]">
      <div className="text-[10.5px] font-medium text-[var(--site-text-muted)] uppercase tracking-wide">
        {label}
      </div>
      <div
        className={`font-mono text-lg font-extrabold tabular-nums mt-0.5 ${
          highlight ? 'text-[var(--site-accent-bright)]' : 'text-[var(--site-text)]'
        }`}
      >
        {value}
      </div>
    </div>
  );
}
