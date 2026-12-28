import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Calendar,
  ChevronRight,
  Crown,
  History,
  Shield,
  TrendingUp,
  User,
  Users,
} from 'lucide-react';
import {
  calculateFCCRankings,
  formatPointsValue,
  formatRating,
  formatSignedPoints,
} from '../engine/rankingEngine';
import { buildTeamProfileSummary, TeamSquadMember } from '../engine/trophyEngine';
import { hexToRgba } from '../storage/themePrefs';
import { FCCDatabase, RankingFormat, STANDING_POINTS_MAP } from '../types/fcc';
import { Player } from '../types/players';
import { PlayerProfileModal } from './PlayerProfileModal';
import { TeamCrest } from './TeamCrest';
import { TEAM_HERO_STAGE_IMAGE, TrophyIcon } from './TrophyIcon';

interface TeamProfileViewProps {
  db: FCCDatabase;
  teamId: string;
  initialFormat: RankingFormat;
  canEdit: boolean;
  onUpdateDb: (nextDb: FCCDatabase) => void;
  onRequestAdminUnlock: () => void;
  onBack: () => void;
  backLabel?: string;
}

type HistoryTab = 'trajectory' | 'tournaments' | 'participation' | 'ledger';

export function TeamProfileView({
  db,
  teamId,
  initialFormat,
  canEdit,
  onUpdateDb,
  onRequestAdminUnlock,
  onBack,
  backLabel = 'Back',
}: TeamProfileViewProps) {
  const [stageFailed, setStageFailed] = useState(false);
  const [heroLogoFailed, setHeroLogoFailed] = useState(false);
  const [captainImgFailed, setCaptainImgFailed] = useState(false);
  const [historyFormat, setHistoryFormat] = useState<RankingFormat>(initialFormat);
  const [historyTab, setHistoryTab] = useState<HistoryTab>('trajectory');
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);

  const summary = useMemo(
    () => buildTeamProfileSummary(db, teamId),
    [db, teamId]
  );

  const historyRanking = useMemo(
    () => calculateFCCRankings(db, historyFormat, 'LATEST'),
    [db, historyFormat]
  );

  const historyStats = useMemo(
    () => historyRanking.rows.find((r) => r.team.id === teamId),
    [historyRanking.rows, teamId]
  );

  if (!summary) {
    return (
      <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#0B0A10] p-12 text-center space-y-4">
        <Shield className="w-10 h-10 text-[#D4AF37]/60 mx-auto" />
        <p className="text-base font-semibold text-white">Team profile not found.</p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold uppercase tracking-wider rounded-lg bg-[#D4AF37] text-black hover:bg-[#F5D76E] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{backLabel}</span>
        </button>
      </div>
    );
  }

  const {
    team,
    trophy,
    combinedStats,
    bigStats,
    miniStats,
    totalRunsScored,
    captainDisplay,
    squad,
  } = summary;

  // Dynamic team-specific palette — every team automatically uses its own identity
  const primary = team.primaryColor || '#D4AF37';
  const secondary = team.secondaryColor || '#1C1917';
  const hasRealCaptainPhoto = Boolean(captainDisplay.photoUrl && !captainImgFailed);
  const hasHeroLogo = Boolean(team.logoUrl && !heroLogoFailed);

  // Trajectory SVG math
  const trajectory = historyStats?.seasonTrajectory ?? [];
  const chartWidth = 680;
  const chartHeight = 190;
  const padX = 46;
  const padY = 28;
  const minRating = trajectory.length > 0 ? Math.min(0, ...trajectory.map((p) => p.rating)) : 0;
  const maxRating = trajectory.length > 0 ? Math.max(10, ...trajectory.map((p) => p.rating)) : 10;
  const range = Math.max(1, maxRating - minRating);
  const getX = (idx: number) =>
    trajectory.length <= 1 ? chartWidth / 2 : padX + (idx / (trajectory.length - 1)) * (chartWidth - padX * 2);
  const getY = (val: number) =>
    chartHeight - padY - ((val - minRating) / range) * (chartHeight - padY * 2);
  const polylinePoints = trajectory.map((p, idx) => `${getX(idx)},${getY(p.rating)}`).join(' ');

  return (
    <div className="space-y-8">
      {/* Top Back Navigation */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-white/15 bg-[#0E0D13] text-zinc-200 hover:text-white hover:border-white/35 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{backLabel}</span>
        </button>
        <div className="text-xs text-zinc-400 font-mono">
          {team.shortCode}
          {combinedStats ? ` · Combined Rank #${combinedStats.rank}` : ''}
        </div>
      </div>

      {/* ====================================================================
          2.1 CINEMATIC TEAM HERO SECTION
          - Large 3D-style team logo in the background
          - Captain portrait in foreground throne frame (ONLY when real photo exists)
          - Otherwise a regal 3D logo centerpiece hero (no random stock person)
      ==================================================================== */}
      <section
        className="relative overflow-hidden rounded-3xl border shadow-2xl"
        style={{
          backgroundColor: '#070609',
          borderColor: hexToRgba(primary, 0.55),
          boxShadow: `0 32px 90px -28px ${hexToRgba(primary, 0.52)}, 0 12px 34px -20px ${hexToRgba(secondary, 0.45)}`,
        }}
      >
        {/* Dramatic Broadcast Stage Backdrop */}
        {!stageFailed && (
          <img
            src={TEAM_HERO_STAGE_IMAGE}
            alt={`${team.name} franchise stage`}
            referrerPolicy="no-referrer"
            onError={() => setStageFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
          />
        )}

        {/* Team-Specific Primary & Secondary Color Atmospheric Lighting */}
        <div
          className="absolute inset-0"
          style={{
            background: `
              radial-gradient(ellipse 64% 68% at 50% 24%, ${hexToRgba(primary, 0.48)} 0%, transparent 62%),
              radial-gradient(ellipse 52% 60% at 15% 90%, ${hexToRgba(primary, 0.3)} 0%, transparent 60%),
              radial-gradient(ellipse 55% 60% at 88% 85%, ${hexToRgba(secondary, 0.38)} 0%, transparent 60%),
              linear-gradient(180deg, rgba(7,6,9,0.42) 0%, rgba(7,6,9,0.68) 65%, rgba(7,6,9,0.96) 100%)
            `,
          }}
        />

        {/* Metallic Hairline Rim Accent */}
        <div
          className="absolute top-0 inset-x-0 h-[2px]"
          style={{
            background: `linear-gradient(90deg, transparent 5%, ${primary} 35%, #F5D76E 50%, ${primary} 65%, transparent 95%)`,
          }}
        />

        {/* Layered Content Stage */}
        <div className="relative px-5 sm:px-10 pt-10 sm:pt-14 pb-8 sm:pb-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end min-h-[420px] sm:min-h-[480px]">
          {/* Left Identity Copy */}
          <div className="lg:col-span-5 space-y-4 order-2 lg:order-1 z-20">
            <div className="flex items-center gap-3">
              <TeamCrest team={team} size="lg" />
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-[#F5D76E]">
                FCC Franchise
              </div>
            </div>

            <h1
              className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[0.98]"
              style={{
                textWrap: 'balance',
                textShadow: `0 6px 28px ${hexToRgba(primary, 0.55)}`,
              }}
            >
              {team.name}
            </h1>

            {team.description && (
              <p className="text-sm text-zinc-200/85 max-w-md leading-relaxed">
                {team.description}
              </p>
            )}

            {/* Captain & Debut Inline Metadata */}
            <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-zinc-200 tabular-nums">
              <span>
                Captain:{' '}
                <strong className="text-white font-semibold">
                  {captainDisplay.name ?? 'Not Assigned'}
                </strong>
              </span>
              <span aria-hidden="true" className="text-zinc-500">·</span>
              <span>
                Debut:{' '}
                <strong className="font-mono text-[#F5D76E]">
                  {combinedStats?.firstParticipationSeason !== null &&
                  combinedStats?.firstParticipationSeason !== undefined
                    ? `S-${combinedStats.firstParticipationSeason}`
                    : '—'}
                </strong>
              </span>
              <span aria-hidden="true" className="text-zinc-500">·</span>
              <span>
                <strong className="font-mono text-[#F5D76E]">{trophy.totalTitles}</strong>{' '}
                {trophy.totalTitles === 1 ? 'Championship' : 'Championships'}
              </span>
            </div>

            {/* Compact Big & Mini Rank Strip */}
            <div className="pt-3 flex flex-wrap items-center gap-5 border-t border-white/12 tabular-nums">
              <div>
                <div className="text-[11px] text-zinc-400">BIG Format</div>
                <div className="font-mono text-base font-extrabold text-blue-300">
                  {bigStats && bigStats.played > 0
                    ? `#${bigStats.rank} · ${formatRating(bigStats.rating)}`
                    : 'Unranked'}
                </div>
              </div>
              <div className="h-8 w-px bg-white/12" />
              <div>
                <div className="text-[11px] text-zinc-400">MINI Format</div>
                <div className="font-mono text-base font-extrabold text-rose-300">
                  {miniStats && miniStats.played > 0
                    ? `#${miniStats.rank} · ${formatRating(miniStats.rating)}`
                    : 'Unranked'}
                </div>
              </div>
              <div className="h-8 w-px bg-white/12" />
              <div>
                <div className="text-[11px] text-zinc-400">Combined</div>
                <div className="font-mono text-base font-extrabold text-[#F5D76E]">
                  {combinedStats && combinedStats.played > 0
                    ? `#${combinedStats.rank} · ${formatRating(combinedStats.rating)}`
                    : 'Unranked'}
                </div>
              </div>
            </div>
          </div>

          {/* Right/Center 3D Layered Logo + Captain Throne Spotlight */}
          <div className="lg:col-span-7 relative flex items-center justify-center min-h-[280px] sm:min-h-[360px] order-1 lg:order-2">
            {/* Large 3D-Style Background Team Logo with Perspective Depth */}
            <div
              className="absolute inset-0 flex items-center justify-center pointer-events-none select-none"
              style={{ perspective: '1000px' }}
              aria-hidden="true"
            >
              <div
                className="relative transition-transform duration-500"
                style={{
                  transform: hasRealCaptainPhoto
                    ? 'translateY(-18px) rotateX(8deg) rotateY(-6deg) scale(1.04)'
                    : 'translateY(-6px) rotateX(6deg) rotateY(-5deg) scale(1.02)',
                  filter: `drop-shadow(0 30px 60px ${hexToRgba(primary, 0.72)}) drop-shadow(0 14px 24px rgba(0,0,0,0.85))`,
                }}
              >
                {hasHeroLogo ? (
                  <div
                    className={`rounded-3xl overflow-hidden border-2 bg-black/75 ${
                      hasRealCaptainPhoto
                        ? 'w-56 h-56 sm:w-72 sm:h-72 lg:w-80 lg:h-80 opacity-55'
                        : 'w-52 h-52 sm:w-64 sm:h-64 lg:w-72 lg:h-72 opacity-100'
                    }`}
                    style={{
                      borderColor: hexToRgba('#F5D76E', hasRealCaptainPhoto ? 0.45 : 0.7),
                      boxShadow: `0 0 80px -10px ${hexToRgba(primary, 0.7)}, inset 0 1px 0 rgba(245,215,110,0.45)`,
                    }}
                  >
                    <img
                      src={team.logoUrl}
                      alt={`${team.name} 3D emblem`}
                      referrerPolicy="no-referrer"
                      onError={() => setHeroLogoFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div
                    className={`flex items-center justify-center ${
                      hasRealCaptainPhoto
                        ? 'w-56 h-56 sm:w-72 sm:h-72 opacity-60'
                        : 'w-52 h-52 sm:w-64 sm:h-64 lg:w-72 lg:h-72 opacity-100'
                    }`}
                  >
                    <svg viewBox="0 0 160 176" className="w-full h-full">
                      <defs>
                        <linearGradient id={`shield-${team.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor={primary} />
                          <stop offset="100%" stopColor={secondary} />
                        </linearGradient>
                      </defs>
                      {/* Layered 3D Extrusion Shadow */}
                      <path
                        d="M80 10 L146 36 V90 C146 128 118 154 80 168 C42 154 14 128 14 90 V36 Z"
                        fill="rgba(0,0,0,0.65)"
                        transform="translate(8,10)"
                      />
                      <path
                        d="M80 10 L146 36 V90 C146 128 118 154 80 168 C42 154 14 128 14 90 V36 Z"
                        fill={`url(#shield-${team.id})`}
                        stroke="#F5D76E"
                        strokeWidth="4"
                      />
                      <path
                        d="M80 24 L132 45 V89 C132 120 109 141 80 153 C51 141 28 120 28 89 V45 Z"
                        fill="none"
                        stroke="#F5D76E"
                        strokeWidth="1.5"
                        strokeOpacity="0.6"
                      />
                      <text
                        x="80"
                        y="102"
                        textAnchor="middle"
                        className="font-display font-extrabold fill-white"
                        style={{ fontSize: '46px', letterSpacing: '3px' }}
                      >
                        {team.shortCode.toUpperCase().slice(0, 4)}
                      </text>
                    </svg>
                  </div>
                )}
              </div>
            </div>

            {/* Foreground Captain Throne Portrait — Rendered ONLY when real photo exists */}
            {hasRealCaptainPhoto ? (
              <div className="relative z-10 flex flex-col items-center">
                <div
                  className="relative w-52 sm:w-64 h-64 sm:h-80 rounded-t-[32px] rounded-b-xl overflow-hidden border-2 shadow-2xl"
                  style={{
                    borderColor: '#D4AF37',
                    boxShadow: `0 24px 60px -12px rgba(0,0,0,0.9), 0 0 42px -12px ${hexToRgba(primary, 0.75)}`,
                  }}
                >
                  <img
                    src={captainDisplay.photoUrl!}
                    alt={`${captainDisplay.name || team.name} captain`}
                    referrerPolicy="no-referrer"
                    onError={() => setCaptainImgFailed(true)}
                    className="w-full h-full object-cover object-top"
                  />
                  {/* Lower contrast scrim for clean caption */}
                  <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/95 via-black/55 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3.5 text-center">
                    <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#F5D76E]">
                      <Crown className="w-3 h-3" />
                      <span>Team Captain</span>
                    </div>
                    <div className="font-display text-lg font-extrabold text-white leading-tight truncate">
                      {captainDisplay.name || 'Captain'}
                    </div>
                  </div>
                </div>
                {/* Grounded brass throne base accent */}
                <div
                  className="h-2.5 w-60 sm:w-72 rounded-b-lg -mt-0.5"
                  style={{
                    background: `linear-gradient(90deg, ${secondary}, #D4AF37, ${secondary})`,
                    boxShadow: '0 8px 24px rgba(0,0,0,0.75)',
                  }}
                />
              </div>
            ) : (
              <div className="relative z-10 mt-auto self-end sm:self-center pt-56 sm:pt-72 text-center">
                <div className="text-[11px] uppercase tracking-[0.18em] text-[#F5D76E]/85 font-semibold">
                  {trophy.totalTitles > 0
                    ? `${trophy.bigCount} Big · ${trophy.miniCount} Mini Championship${trophy.totalTitles > 1 ? 's' : ''}`
                    : 'Official Franchise Profile'}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ====================================================================
          2.2 TEAM INFORMATION — Compact Stat Cards
      ==================================================================== */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          Team Information
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 tabular-nums">
          <InfoCard label="Team Name" value={team.name} accent={primary} isText />
          <InfoCard label="Captain" value={captainDisplay.name ?? 'Not Assigned'} accent={primary} isText />
          <InfoCard
            label="Total Championships"
            value={String(trophy.totalTitles)}
            accent="#D4AF37"
            highlight={trophy.totalTitles > 0}
          />
          <InfoCard
            label="Big Format Titles"
            value={String(trophy.bigCount)}
            accent="#3B82F6"
            highlight={trophy.bigCount > 0}
          />
          <InfoCard
            label="Mini Format Titles"
            value={String(trophy.miniCount)}
            accent="#A855F7"
            highlight={trophy.miniCount > 0}
          />
          <InfoCard
            label="Runner-up Finishes"
            value={String(trophy.totalRunnerUps)}
            accent={primary}
          />
          <InfoCard
            label="Matches Played"
            value={String(combinedStats?.played ?? 0)}
            accent={primary}
          />
          <InfoCard
            label="Wins"
            value={String(combinedStats?.won ?? 0)}
            accent="#10B981"
          />
          <InfoCard
            label="Losses"
            value={String(combinedStats?.lost ?? 0)}
            accent="#F43F5E"
          />
          <InfoCard
            label="Win Percentage"
            value={combinedStats && combinedStats.played > 0 ? `${combinedStats.winPercentage.toFixed(1)}%` : '0.0%'}
            accent={primary}
            highlight={Boolean(combinedStats && combinedStats.winPercentage >= 50)}
          />
        </div>
      </section>

      {/* ====================================================================
          2.3 CHAMPIONSHIP COLLECTION — Separate Big & Mini Display Cases
      ==================================================================== */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Championship Collection
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">
              Official completed tournament titles won by {team.name}.
            </p>
          </div>
          <div className="text-xs text-zinc-400 tabular-nums">
            <strong className="font-mono text-[#F5D76E]">{trophy.totalTitles}</strong> Total Titles
            {trophy.undefeatedTitles > 0 && (
              <>
                {' · '}
                <strong className="font-mono text-[#F5D76E]">{trophy.undefeatedTitles}</strong> Undefeated
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Big Format Case */}
          <div
            className="rounded-2xl border border-[#D4AF37]/30 p-5 sm:p-6 space-y-5"
            style={{
              background:
                'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(212, 175, 55, 0.16), transparent 65%), #0B0812',
            }}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#D4AF37]/20 pb-3">
              <div>
                <h3 className="font-display text-xl font-extrabold tracking-wide text-[#F5D76E]">
                  Big Format Championships
                </h3>
                <p className="text-xs text-zinc-400">Grand league &amp; knockout cups</p>
              </div>
              <span className="font-mono text-2xl font-extrabold text-[#F5D76E] tabular-nums">
                {trophy.bigCount}
              </span>
            </div>

            {trophy.bigTitles.length === 0 ? (
              <div className="py-10 text-center text-xs sm:text-sm text-zinc-500">
                No Big Format championships won yet.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {trophy.bigTitles.map((t) => (
                  <div
                    key={t.tournamentId}
                    className="rounded-xl border border-[#D4AF37]/25 bg-[#120D1A]/80 p-3.5 flex flex-col items-center text-center gap-2"
                  >
                    <TrophyIcon format="BIG" size="lg" title={t.tournamentName} />
                    <div className="space-y-0.5">
                      <div className="font-mono text-xs font-extrabold text-[#F5D76E] tabular-nums">
                        {t.seasonLabel}
                        {t.isUndefeated ? ' ★' : ''}
                      </div>
                      <div className="text-[11px] text-zinc-200 font-medium leading-snug line-clamp-2">
                        {t.tournamentName}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Mini Format Case */}
          <div
            className="rounded-2xl border border-[#A855F7]/30 p-5 sm:p-6 space-y-5"
            style={{
              background:
                'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(147, 51, 234, 0.2), transparent 65%), #0B0814',
            }}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#A855F7]/20 pb-3">
              <div>
                <h3 className="font-display text-xl font-extrabold tracking-wide text-[#D8B4FE]">
                  Mini Format Championships
                </h3>
                <p className="text-xs text-zinc-400">Sprint format titles</p>
              </div>
              <span className="font-mono text-2xl font-extrabold text-[#D8B4FE] tabular-nums">
                {trophy.miniCount}
              </span>
            </div>

            {trophy.miniTitles.length === 0 ? (
              <div className="py-10 text-center text-xs sm:text-sm text-zinc-500">
                No Mini Format championships won yet.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {trophy.miniTitles.map((t) => (
                  <div
                    key={t.tournamentId}
                    className="rounded-xl border border-[#A855F7]/28 bg-[#120D1F]/80 p-3.5 flex flex-col items-center text-center gap-2"
                  >
                    <TrophyIcon format="MINI" size="lg" title={t.tournamentName} />
                    <div className="space-y-0.5">
                      <div className="font-mono text-xs font-extrabold text-[#D8B4FE] tabular-nums">
                        {t.seasonLabel}
                        {t.isUndefeated ? ' ★' : ''}
                      </div>
                      <div className="text-[11px] text-zinc-200 font-medium leading-snug line-clamp-2">
                        {t.tournamentName}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ====================================================================
          2.4 TEAM PERFORMANCE & HISTORICAL RECORD
      ==================================================================== */}
      <section className="space-y-5">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Team Statistics &amp; Performance
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">
            Derived strictly from recorded tournament and scorecard entries. Missing match-level fields are shown honestly as unavailable.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 tabular-nums">
          <StatCard label="Total Matches" value={String(combinedStats?.played ?? 0)} primary={primary} />
          <StatCard label="Total Wins" value={String(combinedStats?.won ?? 0)} primary={primary} valueClass="text-emerald-400" />
          <StatCard label="Total Losses" value={String(combinedStats?.lost ?? 0)} primary={primary} valueClass="text-rose-400" />
          <StatCard
            label="Total Runs Scored"
            value={totalRunsScored !== null ? totalRunsScored.toLocaleString() : '—'}
            note={totalRunsScored !== null ? 'From batting scorecards' : 'No batting entries recorded'}
            primary={primary}
          />
          <StatCard
            label="Highest Team Score"
            value="—"
            note="Not recorded in match log"
            primary={primary}
            muted
          />
          <StatCard
            label="Lowest Team Score"
            value="—"
            note="Not recorded in match log"
            primary={primary}
            muted
          />
          <StatCard
            label="Player of the Match Awards"
            value="—"
            note="Not recorded in match log"
            primary={primary}
            muted
          />
          <StatCard
            label="Combined FCC Rating"
            value={combinedStats && combinedStats.played > 0 ? formatRating(combinedStats.rating) : '0.00'}
            note={combinedStats ? `${formatSignedPoints(combinedStats.points)} pts` : 'No matches yet'}
            primary={primary}
            valueClass="text-[#F5D76E]"
          />
        </div>

        {/* Historical Ranking Inspector (Trajectory, Tournaments, Participation, Ledger) */}
        <div
          className="rounded-2xl border overflow-hidden bg-[#0B0A10]"
          style={{ borderColor: hexToRgba(primary, 0.3) }}
        >
          <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-[#100E16]">
            <div className="inline-flex items-center p-0.5 rounded-lg bg-[#08070B] border border-white/10">
              {(['BIG', 'MINI', 'COMBINED'] as RankingFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setHistoryFormat(fmt)}
                  className={`px-3 py-1.5 text-xs font-bold tracking-wider rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    historyFormat === fmt
                      ? 'bg-[#D4AF37] text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-4 text-xs font-semibold overflow-x-auto">
              {(
                [
                  { id: 'trajectory', label: 'Rating Trend', icon: TrendingUp },
                  { id: 'tournaments', label: 'Tournaments', icon: Calendar },
                  { id: 'participation', label: 'Participation', icon: History },
                  { id: 'ledger', label: 'Points Ledger', icon: Award },
                ] as { id: HistoryTab; label: string; icon: typeof TrendingUp }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setHistoryTab(t.id)}
                  className={`inline-flex items-center gap-1.5 pb-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    historyTab === t.id
                      ? 'border-[#D4AF37] text-[#F5D76E]'
                      : 'border-transparent text-zinc-400 hover:text-white'
                  }`}
                >
                  <t.icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 sm:p-6">
            {!historyStats || historyStats.firstParticipationSeason === null ? (
              <div className="py-10 text-center text-sm text-zinc-400">
                {team.name} has not participated in any {historyFormat} tournament yet.
              </div>
            ) : historyTab === 'trajectory' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Cumulative Rating Trajectory ({historyFormat})</span>
                  <span className="tabular-nums">
                    {trajectory.length} {trajectory.length === 1 ? 'Season' : 'Seasons'}
                  </span>
                </div>
                <svg
                  viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                  className="w-full h-48 overflow-visible"
                  role="img"
                  aria-label={`Cumulative rating trajectory for ${team.name}`}
                >
                  {[0, 0.5, 1].map((t) => {
                    const val = minRating + t * range;
                    const y = getY(val);
                    return (
                      <g key={t}>
                        <line x1={padX} y1={y} x2={chartWidth - padX} y2={y} stroke="rgba(255,255,255,0.08)" strokeDasharray="4 4" />
                        <text x={padX - 8} y={y + 4} textAnchor="end" className="fill-zinc-500 font-mono text-[10px]">
                          {val.toFixed(1)}
                        </text>
                      </g>
                    );
                  })}
                  {trajectory.length > 1 && (
                    <polyline
                      fill="none"
                      stroke={primary}
                      strokeWidth="3"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={polylinePoints}
                    />
                  )}
                  {trajectory.map((pt, idx) => {
                    const cx = getX(idx);
                    const cy = getY(pt.rating);
                    return (
                      <g key={pt.seasonNumber}>
                        <circle cx={cx} cy={cy} r="5.5" fill="#F5D76E" stroke="#0B0A10" strokeWidth="2" />
                        <text x={cx} y={cy - 12} textAnchor="middle" className="fill-[#F5D76E] font-mono text-[11px] font-bold">
                          {pt.rating.toFixed(2)}
                        </text>
                        <text x={cx} y={chartHeight - 6} textAnchor="middle" className="fill-zinc-300 font-mono text-[11px]">
                          {pt.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            ) : historyTab === 'tournaments' ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[580px] text-left text-sm tabular-nums">
                  <thead>
                    <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-zinc-400">
                      <th className="py-2.5 px-3">Tournament</th>
                      <th className="py-2.5 px-3">Format</th>
                      <th className="py-2.5 px-3">Finish</th>
                      <th className="py-2.5 px-3 text-right">P / W / L</th>
                      <th className="py-2.5 px-3 text-right">Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {historyStats.tournamentHistory.map((th) => (
                      <tr key={th.tournamentId} className="hover:bg-white/[0.03]">
                        <td className="py-3 px-3">
                          <div className="font-semibold text-white">{th.tournamentName}</div>
                          <div className="text-xs text-zinc-400">S-{th.seasonNumber}</div>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-zinc-300">{th.format}</td>
                        <td className="py-3 px-3 text-zinc-200">
                          {th.position ? (
                            <span>
                              {STANDING_POINTS_MAP[th.position].shortLabel}
                              {th.isUndefeatedChampion && (
                                <span className="text-[#F5D76E] text-xs font-semibold ml-1.5">· Undefeated</span>
                              )}
                            </span>
                          ) : (
                            <span className="text-zinc-500 text-xs">Pending</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-zinc-300">
                          {th.played} / {th.won} / {th.lost}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono font-bold ${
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
            ) : historyTab === 'participation' ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-left text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-zinc-400">
                      <th className="py-2.5 px-3">Season</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Format</th>
                      <th className="py-2.5 px-3 text-right">Earned</th>
                      <th className="py-2.5 px-3 text-right">Skip Decay</th>
                      <th className="py-2.5 px-3 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {historyStats.participationHistory.map((r) => (
                      <tr key={r.seasonNumber}>
                        <td className="py-2.5 px-3 font-mono font-bold text-white">{r.label}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={
                              r.status === 'Active'
                                ? 'text-emerald-400 font-semibold'
                                : r.status === 'Returned'
                                  ? 'text-[#F5D76E] font-semibold'
                                  : 'text-rose-400 font-semibold'
                            }
                          >
                            {r.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-zinc-300">{r.formatLabel}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-zinc-200">
                          {r.status === 'Skipped' ? '—' : formatSignedPoints(r.seasonEarned)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-rose-400">
                          {r.deduction !== 0 ? formatSignedPoints(r.deduction) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-[#F5D76E]">
                          {formatPointsValue(r.adjustedBalance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="divide-y divide-white/5 max-h-[360px] overflow-y-auto">
                {[...historyStats.ledger].reverse().map((entry) => (
                  <div key={entry.id} className="py-2.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-white truncate">{entry.label}</div>
                      <div className="text-xs text-zinc-400 truncate">
                        {entry.tournamentName} · {entry.format} · {entry.date}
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
            )}
          </div>
        </div>
      </section>

      {/* ====================================================================
          2.5 TEAM SQUAD — Click Any Player to Open Existing Player Profile
      ==================================================================== */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Team Squad
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">
              Players linked to {team.name} from recorded tournament scorecards. Select any player to open their full career profile.
            </p>
          </div>
          <span className="text-xs text-zinc-400 tabular-nums inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" style={{ color: primary }} />
            {squad.length} {squad.length === 1 ? 'Player' : 'Players'}
          </span>
        </div>

        {squad.length === 0 ? (
          <div
            className="rounded-2xl border border-dashed p-10 text-center space-y-2 bg-[#0B0A10]"
            style={{ borderColor: hexToRgba(primary, 0.35) }}
          >
            <User className="w-8 h-8 text-zinc-500 mx-auto" />
            <p className="text-sm font-semibold text-white">No squad players recorded yet</p>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Once batting or bowling scorecard entries are added for {team.name}, every player will appear here automatically with direct links to their profile.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {squad.map((member) => (
              <SquadPlayerCard
                key={member.player.id}
                member={member}
                primaryColor={primary}
                secondaryColor={secondary}
                onOpen={() => setSelectedPlayer(member.player)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Existing Individual Player Profile Modal */}
      {selectedPlayer && (
        <PlayerProfileModal
          mode="player"
          player={selectedPlayer}
          initialFormat={historyFormat === 'MINI' ? 'MINI' : 'BIG'}
          db={db}
          canEdit={canEdit}
          onUpdateDb={onUpdateDb}
          onRequestAdminUnlock={onRequestAdminUnlock}
          onClose={() => setSelectedPlayer(null)}
        />
      )}
    </div>
  );
}

function InfoCard({
  label,
  value,
  accent,
  highlight = false,
  isText = false,
}: {
  label: string;
  value: string;
  accent: string;
  highlight?: boolean;
  isText?: boolean;
}) {
  return (
    <div
      className="rounded-xl border p-4 bg-[#0D0B12] transition-colors"
      style={{
        borderColor: highlight ? hexToRgba(accent, 0.5) : 'rgba(255,255,255,0.1)',
      }}
    >
      <div className="text-[11px] text-zinc-400 font-medium">{label}</div>
      <div
        className={`mt-1 leading-tight truncate ${
          isText ? 'text-base sm:text-lg font-bold text-white' : 'font-mono text-2xl font-extrabold'
        }`}
        style={!isText && highlight ? { color: accent } : !isText ? { color: '#FAFAFA' } : undefined}
        title={value}
      >
        {value}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  note,
  primary,
  valueClass = 'text-white',
  muted = false,
}: {
  label: string;
  value: string;
  note?: string;
  primary: string;
  valueClass?: string;
  muted?: boolean;
}) {
  return (
    <div
      className="rounded-xl border p-4 bg-[#0D0B12]"
      style={{
        borderColor: muted ? 'rgba(255,255,255,0.08)' : hexToRgba(primary, 0.32),
      }}
    >
      <div className="text-[11px] text-zinc-400 font-medium">{label}</div>
      <div className={`font-mono text-2xl font-extrabold mt-1 ${muted ? 'text-zinc-500' : valueClass}`}>
        {value}
      </div>
      {note && <div className="text-[11px] text-zinc-500 mt-1">{note}</div>}
    </div>
  );
}

function SquadPlayerCard({
  member,
  primaryColor,
  secondaryColor,
  onOpen,
}: {
  member: TeamSquadMember;
  primaryColor: string;
  secondaryColor: string;
  onOpen: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const initials = member.player.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group rounded-2xl border p-4 bg-[#0D0B12] hover:bg-[#14111C] text-left transition-all duration-150 flex flex-col justify-between gap-4 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5D76E]"
      style={{
        borderColor: member.isCaptain
          ? '#D4AF37'
          : hexToRgba(primaryColor, 0.28),
      }}
    >
      <div className="flex items-center gap-3.5 min-w-0">
        {member.player.photoUrl && !imgFailed ? (
          <div
            className="w-14 h-14 rounded-xl overflow-hidden shrink-0 border"
            style={{ borderColor: member.isCaptain ? '#D4AF37' : hexToRgba(primaryColor, 0.6) }}
          >
            <img
              src={member.player.photoUrl}
              alt={member.player.name}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-top"
            />
          </div>
        ) : (
          <div
            className="w-14 h-14 rounded-xl shrink-0 flex items-center justify-center font-display text-lg font-extrabold text-white border"
            style={{
              background: `linear-gradient(135deg, ${primaryColor} 0%, ${secondaryColor} 100%)`,
              borderColor: member.isCaptain ? '#D4AF37' : 'rgba(255,255,255,0.2)',
            }}
          >
            {initials || 'FC'}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="font-semibold text-base text-white group-hover:text-[#F5D76E] transition-colors truncate">
            {member.player.name}
          </div>
          <div className="text-xs text-zinc-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
            <span>{member.role}</span>
            {member.isCaptain && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#F5D76E] font-semibold inline-flex items-center gap-0.5">
                  <Crown className="w-3 h-3" />
                  Captain
                </span>
              </>
            )}
            {!member.isCurrentTeam && !member.isCaptain && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-zinc-500">Former</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-white/8 flex items-center justify-between gap-2 text-xs tabular-nums">
        <div className="flex items-center gap-3 text-zinc-300">
          {member.battingInnings > 0 && (
            <span>
              <strong className="font-mono text-white">{member.totalRunsForTeam}</strong> Runs
            </span>
          )}
          {member.bowlingInnings > 0 && (
            <span>
              <strong className="font-mono text-white">{member.totalWicketsForTeam}</strong> Wkts
            </span>
          )}
          {member.battingInnings === 0 && member.bowlingInnings === 0 && (
            <span className="text-zinc-500">Squad Member</span>
          )}
        </div>
        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#F5D76E] group-hover:translate-x-0.5 transition-transform shrink-0">
          Profile
          <ChevronRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </button>
  );
}
