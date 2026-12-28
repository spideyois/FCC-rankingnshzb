import { useEffect, useMemo, useState } from 'react';
import { Award, Calendar, ChevronRight, X } from 'lucide-react';
import { formatLongDate } from '../engine/rankingEngine';
import { buildTrophyCabinet, TeamTrophyRecord } from '../engine/trophyEngine';
import { hexToRgba } from '../storage/themePrefs';
import { FCCDatabase } from '../types/fcc';
import { TeamCrest } from './TeamCrest';
import { TROPHY_CABINET_BACKDROP, TrophyIcon } from './TrophyIcon';

interface TrophyCabinetViewProps {
  db: FCCDatabase;
  onSelectTeam: (teamId: string) => void;
}

export function TrophyCabinetView({ db, onSelectTeam }: TrophyCabinetViewProps) {
  const [selectedRecord, setSelectedRecord] = useState<TeamTrophyRecord | null>(null);
  const [backdropFailed, setBackdropFailed] = useState(false);

  const records = useMemo(() => buildTrophyCabinet(db), [db]);

  const totals = useMemo(() => {
    const big = records.reduce((s, r) => s + r.bigCount, 0);
    const mini = records.reduce((s, r) => s + r.miniCount, 0);
    const teamsWithTitles = records.filter((r) => r.totalTitles > 0).length;
    return { big, mini, total: big + mini, teamsWithTitles };
  }, [records]);

  useEffect(() => {
    if (!selectedRecord) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedRecord(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedRecord]);

  return (
    <div className="space-y-8">
      {/* ====================================================================
          HERO BANNER — Dark Obsidian with Elegant Gold & Royal Purple Lighting
      ==================================================================== */}
      <section className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/35 bg-[#08050E] shadow-[0_28px_80px_-28px_rgba(124,58,237,0.42),0_18px_50px_-30px_rgba(212,175,55,0.45)]">
        {!backdropFailed && (
          <img
            src={TROPHY_CABINET_BACKDROP}
            alt="FCC Trophy Gallery"
            referrerPolicy="no-referrer"
            onError={() => setBackdropFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-50"
          />
        )}
        {/* Gold & Royal Purple Atmospheric Vignette */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 80% at 18% 0%, rgba(212, 175, 55, 0.22), transparent 58%), radial-gradient(ellipse 65% 85% at 86% 100%, rgba(126, 34, 206, 0.34), transparent 60%), linear-gradient(180deg, rgba(8, 5, 14, 0.62) 0%, rgba(8, 5, 14, 0.86) 65%, rgba(8, 5, 14, 0.96) 100%)',
          }}
        />

        <div className="relative px-5 sm:px-9 py-10 sm:py-14 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="space-y-3 max-w-2xl">
            <h1
              className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-[#FFF3C4] via-[#F5D76E] to-[#B8860B] leading-none"
              style={{ textWrap: 'balance' }}
            >
              FCC TROPHY CABINET
            </h1>
            <p className="text-base sm:text-lg text-[#E9DDFB]/90 font-medium tracking-wide">
              Team Championship Collection
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#CBBCE3] tabular-nums">
              <span>
                <strong className="font-mono text-[#F5D76E] font-bold">{totals.total}</strong>{' '}
                Championships
              </span>
              <span aria-hidden="true" className="text-[#9333EA]/80">·</span>
              <span>
                <strong className="font-mono text-[#F5D76E] font-bold">{totals.big}</strong>{' '}
                Big Format
              </span>
              <span aria-hidden="true" className="text-[#9333EA]/80">·</span>
              <span>
                <strong className="font-mono text-[#D8B4FE] font-bold">{totals.mini}</strong>{' '}
                Mini Format
              </span>
              <span aria-hidden="true" className="text-[#9333EA]/80">·</span>
              <span>
                <strong className="font-mono text-white font-bold">{totals.teamsWithTitles}</strong>{' '}
                Champion Teams
              </span>
            </div>
          </div>

          {/* Visual Legend Showing Distinct Big vs Mini Format Trophies */}
          <div className="flex items-center gap-5 sm:gap-7 shrink-0 pt-2 lg:pt-0">
            <div className="flex items-center gap-3">
              <TrophyIcon format="BIG" size="md" title="Big Format Championship Cup" />
              <div className="text-left">
                <div className="font-display text-sm sm:text-base font-extrabold tracking-wider text-[#F5D76E]">
                  TITLE (BIG)
                </div>
                <div className="text-[11px] text-[#CBBCE3]/85">Grand Format Cup</div>
              </div>
            </div>
            <div className="h-12 w-px bg-gradient-to-b from-transparent via-[#D4AF37]/40 to-transparent" />
            <div className="flex items-center gap-3">
              <TrophyIcon format="MINI" size="md" title="Mini Format Championship Trophy" />
              <div className="text-left">
                <div className="font-display text-sm sm:text-base font-extrabold tracking-wider text-[#D8B4FE]">
                  TITLE (MINI)
                </div>
                <div className="text-[11px] text-[#CBBCE3]/85">Sprint Format Trophy</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          TROPHY COLLECTION TABLE — Exact 3 Columns: TEAM | TITLE (BIG) | TITLE (MINI)
      ==================================================================== */}
      <section className="relative rounded-2xl overflow-hidden border border-[#D4AF37]/30 bg-[#0A0712] shadow-[0_30px_90px_-30px_rgba(126,34,206,0.35),0_12px_40px_-24px_rgba(212,175,55,0.35)]">
        {/* Ambient corner light washes */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 12% 10%, rgba(212, 175, 55, 0.11), transparent 36%), radial-gradient(circle at 90% 85%, rgba(147, 51, 234, 0.16), transparent 42%)',
          }}
        />

        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr
                className="border-b border-[#D4AF37]/35"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(28, 20, 12, 0.96) 0%, rgba(26, 15, 44, 0.96) 55%, rgba(28, 16, 48, 0.96) 100%)',
                }}
              >
                <th className="py-4 px-5 sm:px-7 w-[28%] font-display text-sm sm:text-base font-extrabold tracking-[0.14em] text-[#F5D76E]">
                  TEAM
                </th>
                <th className="py-4 px-4 sm:px-6 w-[36%] font-display text-sm sm:text-base font-extrabold tracking-[0.14em] text-[#F5D76E] border-l border-[#D4AF37]/15">
                  TITLE (BIG)
                </th>
                <th className="py-4 px-4 sm:px-6 w-[36%] font-display text-sm sm:text-base font-extrabold tracking-[0.14em] text-[#D8B4FE] border-l border-[#A855F7]/20">
                  TITLE (MINI)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4AF37]/15">
              {records.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className="py-16 px-6 text-center text-sm text-[#CBBCE3]/80"
                  >
                    No teams registered yet. Add teams and completed tournaments to display championship trophies.
                  </td>
                </tr>
              ) : (
                records.map((rec) => {
                  const accent = rec.team.primaryColor || '#D4AF37';
                  const hasAnyTrophy = rec.totalTitles > 0;
                  return (
                    <tr
                      key={rec.team.id}
                      className="group transition-colors duration-200 hover:bg-[#171124]/80"
                      style={{
                        background: hasAnyTrophy
                          ? `linear-gradient(90deg, ${hexToRgba(accent, 0.14)} 0%, rgba(12, 8, 22, 0.72) 28%, rgba(10, 7, 18, 0.65) 100%)`
                          : 'rgba(10, 7, 18, 0.55)',
                      }}
                    >
                      {/* Column 1: TEAM (logo + name -> opens Premium Team Profile) */}
                      <td className="py-5 px-5 sm:px-7 align-middle">
                        <button
                          type="button"
                          onClick={() => onSelectTeam(rec.team.id)}
                          className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 text-left group/team focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5D76E] rounded-lg cursor-pointer"
                          aria-label={`Open ${rec.team.name} team profile`}
                        >
                          <div
                            className="relative p-1 rounded-xl shrink-0 transition-transform duration-200 group-hover/team:scale-105"
                            style={{
                              background: `linear-gradient(145deg, ${hexToRgba(accent, 0.4)}, rgba(10,7,18,0.9))`,
                              boxShadow: `0 0 22px -10px ${hexToRgba(accent, 0.85)}`,
                            }}
                          >
                            <TeamCrest team={rec.team} size="lg" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-display text-lg sm:text-xl font-extrabold text-[#FAF6EC] group-hover/team:text-[#F5D76E] transition-colors leading-tight">
                              {rec.team.name}
                            </div>
                            <div className="text-[11px] sm:text-xs text-[#CBBCE3]/80 mt-0.5 tabular-nums">
                              {rec.totalTitles}{' '}
                              {rec.totalTitles === 1 ? 'Title' : 'Titles'}
                              {rec.totalRunnerUps > 0 && (
                                <>
                                  {' · '}
                                  {rec.totalRunnerUps} Runner-up
                                </>
                              )}
                            </div>
                          </div>
                        </button>
                      </td>

                      {/* Column 2: TITLE (BIG) — clickable to inspect Trophy Details */}
                      <td className="py-5 px-4 sm:px-6 align-middle border-l border-[#D4AF37]/12">
                        <button
                          type="button"
                          onClick={() => setSelectedRecord(rec)}
                          className="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5D76E] rounded-xl p-1 -m-1 transition-transform duration-200 hover:bg-[#D4AF37]/[0.06] cursor-pointer"
                          aria-label={`Inspect ${rec.team.name} Big Format trophy collection`}
                        >
                          {rec.bigTitles.length === 0 ? (
                            <span className="text-sm text-[#7D6E96] font-mono select-none pl-1">
                              —
                            </span>
                          ) : (
                            <div className="flex flex-wrap items-end gap-3 sm:gap-4">
                              {rec.bigTitles.map((title) => (
                                <div
                                  key={title.tournamentId}
                                  className="flex flex-col items-center gap-1 group/cup"
                                  title={`${title.tournamentName} (${title.seasonLabel})${title.isUndefeated ? ' · Undefeated Champion' : ''}`}
                                >
                                  <div className="relative rounded-xl px-1.5 pt-1 pb-0.5 transition-transform duration-200 group-hover/cup:-translate-y-1">
                                    <div
                                      className="pointer-events-none absolute inset-x-1 bottom-0 h-5 rounded-full blur-md opacity-60"
                                      style={{ background: 'rgba(212, 175, 55, 0.55)' }}
                                    />
                                    <TrophyIcon
                                      format="BIG"
                                      size="md"
                                      className="relative"
                                      title={`${title.tournamentName} · ${title.seasonLabel}`}
                                    />
                                  </div>
                                  <span className="font-mono text-[11px] font-bold text-[#F5D76E] tracking-wide tabular-nums leading-none">
                                    {title.seasonLabel}
                                    {title.isUndefeated ? ' ★' : ''}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </button>
                      </td>

                      {/* Column 3: TITLE (MINI) — clickable to inspect Trophy Details */}
                      <td className="py-5 px-4 sm:px-6 align-middle border-l border-[#A855F7]/15">
                        <button
                          type="button"
                          onClick={() => setSelectedRecord(rec)}
                          className="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C084FC] rounded-xl p-1 -m-1 transition-transform duration-200 hover:bg-[#9333EA]/[0.08] cursor-pointer"
                          aria-label={`Inspect ${rec.team.name} Mini Format trophy collection`}
                        >
                          {rec.miniTitles.length === 0 ? (
                            <span className="text-sm text-[#7D6E96] font-mono select-none pl-1">
                              —
                            </span>
                          ) : (
                            <div className="flex flex-wrap items-end gap-3 sm:gap-4">
                              {rec.miniTitles.map((title) => (
                                <div
                                  key={title.tournamentId}
                                  className="flex flex-col items-center gap-1 group/cup"
                                  title={`${title.tournamentName} (${title.seasonLabel})${title.isUndefeated ? ' · Undefeated Champion' : ''}`}
                                >
                                  <div className="relative rounded-xl px-1.5 pt-1 pb-0.5 transition-transform duration-200 group-hover/cup:-translate-y-1">
                                    <div
                                      className="pointer-events-none absolute inset-x-1 bottom-0 h-5 rounded-full blur-md opacity-60"
                                      style={{ background: 'rgba(168, 85, 247, 0.55)' }}
                                    />
                                    <TrophyIcon
                                      format="MINI"
                                      size="md"
                                      className="relative"
                                      title={`${title.tournamentName} · ${title.seasonLabel}`}
                                    />
                                  </div>
                                  <span className="font-mono text-[11px] font-bold text-[#E9D5FF] tracking-wide tabular-nums leading-none">
                                    {title.seasonLabel}
                                    {title.isUndefeated ? ' ★' : ''}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Quiet Footer Hint */}
        <div className="relative px-5 sm:px-7 py-3.5 border-t border-[#D4AF37]/15 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-[#B4A3CF]">
          <span>Click any trophy row to inspect full championship season history.</span>
          <span className="tabular-nums">★ Undefeated championship run</span>
        </div>
      </section>

      {/* ====================================================================
          TROPHY DETAILS MODAL — Full Championship Season History
      ==================================================================== */}
      {selectedRecord && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          onClick={() => setSelectedRecord(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedRecord.team.name} trophy collection details`}
        >
          <div
            className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto my-auto rounded-2xl border border-[#D4AF37]/45 bg-[#0C0816] text-[#FAF6EC] shadow-[0_32px_90px_-20px_rgba(147,51,234,0.45),0_18px_50px_-20px_rgba(212,175,55,0.4)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              className="sticky top-0 z-10 px-5 sm:px-7 py-5 border-b border-[#D4AF37]/25 flex items-start justify-between gap-4 backdrop-blur-md"
              style={{
                background: `linear-gradient(110deg, ${hexToRgba(selectedRecord.team.primaryColor || '#D4AF37', 0.25)} 0%, rgba(12, 8, 22, 0.94) 55%, rgba(28, 12, 48, 0.94) 100%)`,
              }}
            >
              <div className="flex items-center gap-4 min-w-0">
                <TeamCrest team={selectedRecord.team} size="lg" />
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-widest text-[#F5D76E]">
                    Trophy Collection
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight truncate">
                    {selectedRecord.team.name}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                aria-label="Close trophy details"
                className="p-2 rounded-lg border border-[#D4AF37]/30 text-[#D9D0BE] hover:text-[#F5D76E] hover:border-[#F5D76E] transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-7 space-y-6">
              {/* Summary Totals */}
              <div className="grid grid-cols-3 gap-3 sm:gap-4 tabular-nums">
                <div className="rounded-xl border border-[#D4AF37]/30 bg-[#140E21] p-4 text-center">
                  <div className="text-[11px] uppercase tracking-wider text-[#F5D76E]/85 font-semibold">
                    Big Format
                  </div>
                  <div className="font-mono text-2xl sm:text-3xl font-extrabold text-[#F5D76E] mt-1">
                    {selectedRecord.bigCount}
                  </div>
                </div>
                <div className="rounded-xl border border-[#A855F7]/35 bg-[#150E24] p-4 text-center">
                  <div className="text-[11px] uppercase tracking-wider text-[#D8B4FE]/90 font-semibold">
                    Mini Format
                  </div>
                  <div className="font-mono text-2xl sm:text-3xl font-extrabold text-[#D8B4FE] mt-1">
                    {selectedRecord.miniCount}
                  </div>
                </div>
                <div className="rounded-xl border border-[#D4AF37]/45 bg-gradient-to-b from-[#231A0B] to-[#120C1F] p-4 text-center">
                  <div className="text-[11px] uppercase tracking-wider text-[#FAF6EC]/85 font-semibold">
                    Total Titles
                  </div>
                  <div className="font-mono text-2xl sm:text-3xl font-extrabold text-white mt-1">
                    {selectedRecord.totalTitles}
                  </div>
                </div>
              </div>

              {/* Season-by-Season History */}
              {selectedRecord.totalTitles === 0 ? (
                <div className="rounded-xl border border-[#D4AF37]/20 bg-[#110C1D] px-6 py-10 text-center space-y-2">
                  <Award className="w-7 h-7 text-[#9C88B8] mx-auto" />
                  <p className="text-sm font-semibold text-[#FAF6EC]">
                    No championships won yet
                  </p>
                  <p className="text-xs text-[#B4A3CF]">
                    Completed tournament championships for {selectedRecord.team.name} will appear here automatically.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {selectedRecord.bigTitles.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="font-display text-sm font-extrabold tracking-[0.14em] uppercase text-[#F5D76E]">
                        Big Format Championships ({selectedRecord.bigCount})
                      </h3>
                      <div className="space-y-2.5">
                        {selectedRecord.bigTitles.map((t) => (
                          <div
                            key={t.tournamentId}
                            className="flex items-center gap-4 rounded-xl border border-[#D4AF37]/28 bg-[#130E1D] px-4 py-3"
                          >
                            <TrophyIcon format="BIG" size="sm" title={t.tournamentName} />
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold text-sm sm:text-base text-white truncate">
                                {t.tournamentName}
                              </div>
                              <div className="text-xs text-[#CBBCE3]/85 flex flex-wrap items-center gap-2 mt-0.5 tabular-nums">
                                <span className="font-mono font-bold text-[#F5D76E]">
                                  Season {t.seasonNumber} ({t.seasonLabel})
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="w-3 h-3" />
                                  {formatLongDate(t.endDate || t.startDate)}
                                </span>
                                {t.isUndefeated && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-[#F5D76E] font-semibold">
                                      Undefeated Run
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedRecord.miniTitles.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="font-display text-sm font-extrabold tracking-[0.14em] uppercase text-[#D8B4FE]">
                        Mini Format Championships ({selectedRecord.miniCount})
                      </h3>
                      <div className="space-y-2.5">
                        {selectedRecord.miniTitles.map((t) => (
                          <div
                            key={t.tournamentId}
                            className="flex items-center gap-4 rounded-xl border border-[#A855F7]/30 bg-[#140E22] px-4 py-3"
                          >
                            <TrophyIcon format="MINI" size="sm" title={t.tournamentName} />
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold text-sm sm:text-base text-white truncate">
                                {t.tournamentName}
                              </div>
                              <div className="text-xs text-[#CBBCE3]/85 flex flex-wrap items-center gap-2 mt-0.5 tabular-nums">
                                <span className="font-mono font-bold text-[#D8B4FE]">
                                  Season {t.seasonNumber} ({t.seasonLabel})
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="w-3 h-3" />
                                  {formatLongDate(t.endDate || t.startDate)}
                                </span>
                                {t.isUndefeated && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-[#F5D76E] font-semibold">
                                      Undefeated Run
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="pt-2 border-t border-[#D4AF37]/15 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#D4AF37]/25 text-[#D9D0BE] hover:text-white hover:border-[#D4AF37]/50 transition-colors cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = selectedRecord.team.id;
                    setSelectedRecord(null);
                    onSelectTeam(id);
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold uppercase tracking-wider rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F5D76E] text-[#090806] hover:brightness-105 transition-all cursor-pointer"
                >
                  <span>Open Team Profile</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
