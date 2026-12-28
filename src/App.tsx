import { useEffect, useMemo, useState } from 'react';
import { Award, Calendar, ChevronDown, Lock, Menu, Palette, Shield, Target, Trophy, X } from 'lucide-react';
import { AdminLockGate } from './components/AdminLockGate';
import { AdminPanel, AdminTab } from './components/AdminPanel';
import { AllRounderRankingView } from './components/AllRounderRankingView';
import { BattingRankingView } from './components/BattingRankingView';
import { BowlingRankingView } from './components/BowlingRankingView';
import { PlayersDirectory } from './components/PlayersDirectory';
import { RankingTable } from './components/RankingTable';
import { RulesView } from './components/RulesView';
import { TeamProfileView } from './components/TeamProfileView';
import { TeamRankingInsights } from './components/TeamRankingInsights';
import { TeamsDirectory } from './components/TeamsDirectory';
import { TournamentEntryForm } from './components/TournamentEntryForm';
import { TournamentsView } from './components/TournamentsView';
import { TrophyCabinetView } from './components/TrophyCabinetView';
import type { PlayerRankingTheme, RankingCategory } from './types/players';
import { calculateFCCRankings, formatLongDate } from './engine/rankingEngine';
import {
  hasConfiguredPin,
  isAdminSessionUnlocked,
  setAdminSessionUnlocked,
} from './storage/adminAuth';
import { loadDatabase, saveDatabase } from './storage/fccStorage';
import {
  loadSiteTheme,
  savePlayerRankingTheme,
  saveRankingBoxTheme,
  saveSiteTheme,
  SITE_THEME_OPTIONS,
} from './storage/themePrefs';
import {
  FCCDatabase,
  RankingBoxTheme,
  RankingFormat,
  RankingViewMode,
  SiteTheme,
} from './types/fcc';

type AppView =
  | 'rankings'
  | 'trophy_cabinet'
  | 'players'
  | 'entry'
  | 'tournaments'
  | 'teams'
  | 'rules'
  | 'admin'
  | 'team_profile';

export default function App() {
  const [db, setDb] = useState<FCCDatabase>(() => loadDatabase());
  const [activeView, setActiveView] = useState<AppView>('rankings');
  const [previousView, setPreviousView] = useState<AppView>('rankings');
  const [rankingCategory, setRankingCategory] = useState<RankingCategory>('team');
  const [adminTab, setAdminTab] = useState<AdminTab>('entry');
  const [adminRulesSubTab, setAdminRulesSubTab] = useState<'batting' | 'bowling'>('batting');
  const [format, setFormat] = useState<RankingFormat>('BIG');
  const [snapshotValue, setSnapshotValue] = useState<string>('LATEST');
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [siteTheme, setSiteTheme] = useState<SiteTheme>(() => loadSiteTheme());
  const [rankingViewMode, setRankingViewMode] = useState<RankingViewMode>('short');
  const [pinConfigured, setPinConfigured] = useState<boolean>(() => hasConfiguredPin());
  const [adminUnlocked, setAdminUnlocked] = useState<boolean>(() => isAdminSessionUnlocked());

  const refreshPinState = () => {
    setPinConfigured(hasConfiguredPin());
    setAdminUnlocked(isAdminSessionUnlocked());
  };

  const handleLockAdmin = () => {
    setAdminSessionUnlocked(false);
    setAdminUnlocked(false);
  };

  // Sync chosen full-site theme to document root & localStorage
  useEffect(() => {
    saveSiteTheme(siteTheme);
    const derivedBox: RankingBoxTheme = siteTheme === 'general' ? 'split' : 'team';
    const derivedPlayer: PlayerRankingTheme = siteTheme === 'general' ? 'default' : 'team';
    saveRankingBoxTheme(derivedBox);
    savePlayerRankingTheme(derivedPlayer);
  }, [siteTheme]);

  // Recalculate active format rankings instantaneously from raw source records
  const rankingResult = useMemo(
    () => calculateFCCRankings(db, format, snapshotValue),
    [db, format, snapshotValue]
  );

  // Ensure snapshotValue stays valid if a format switch or deletion removes a completed season
  useEffect(() => {
    const valid = rankingResult.availableSnapshots.some((o) => o.value === snapshotValue);
    if (!valid) {
      setSnapshotValue('LATEST');
    }
  }, [rankingResult.availableSnapshots, snapshotValue]);

  // Persist every admin database update immediately with a fresh calculation timestamp
  const handleUpdateDb = (nextDb: FCCDatabase) => {
    const saved = saveDatabase(nextDb, true);
    setDb(saved);
  };

  const handleNavigate = (view: AppView) => {
    setActiveView(view);
    if (view !== 'team_profile') {
      setSelectedTeamId(null);
    }
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenTeamProfile = (teamId: string) => {
    if (activeView !== 'team_profile') {
      setPreviousView(activeView);
    }
    setSelectedTeamId(teamId);
    setActiveView('team_profile');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackFromTeamProfile = () => {
    setActiveView(previousView === 'team_profile' ? 'teams' : previousView);
    setSelectedTeamId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const backLabelForView = (v: AppView): string => {
    if (v === 'trophy_cabinet') return 'Back to Trophy Cabinet';
    if (v === 'teams') return 'Back to Teams';
    if (v === 'tournaments') return 'Back to Tournaments';
    if (v === 'rankings') return 'Back to Rankings';
    return 'Back';
  };

  const handleOpenAdmin = (tab: AdminTab = 'entry', rulesSubTab: 'batting' | 'bowling' = 'batting') => {
    setAdminTab(tab);
    setAdminRulesSubTab(rulesSubTab);
    handleNavigate('admin');
  };

  const effectiveBoxTheme: RankingBoxTheme = siteTheme === 'general' ? 'split' : 'team';
  const effectivePlayerTheme: PlayerRankingTheme = siteTheme === 'general' ? 'default' : 'team';

  const lastUpdatedText = formatLongDate(db.lastUpdated);

  const isLightTheme = siteTheme === 'editorial_light';
  const isPureSolidTheme = siteTheme === 'pure_solid';

  return (
    <div className="min-h-screen flex flex-col bg-[var(--site-bg)] text-[var(--site-text)] transition-colors duration-200">
      {/* ====================================================================
          TOP BAR: Wordmark — Nav Links — Theme Switcher & Admin CTA
      ==================================================================== */}
      <header className="sticky top-0 z-40 theme-header text-[var(--site-text)]">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-5">
          {/* Zone 1: Wordmark */}
          <button
            type="button"
            onClick={() => handleNavigate('rankings')}
            className="font-display text-[15px] min-[400px]:text-base sm:text-2xl font-extrabold tracking-normal sm:tracking-wide uppercase text-[var(--site-text)] hover:text-[var(--site-accent-bright)] transition-colors whitespace-nowrap shrink-0"
          >
            FCC RANKINGS
          </button>

          {/* Zone 2: Single-line nav links (exact order) */}
          <nav className="hidden lg:flex items-center gap-3 xl:gap-5 text-[12px] xl:text-sm font-medium min-w-0">
            {(
              [
                { id: 'rankings', label: 'Ranking' },
                { id: 'trophy_cabinet', label: 'TROPHY CABINET' },
                { id: 'players', label: 'Players' },
                { id: 'teams', label: 'Teams' },
                { id: 'tournaments', label: 'Tournament' },
                { id: 'rules', label: 'Rules' },
                { id: 'entry', label: 'Data Entry' },
              ] as { id: AppView; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 cursor-pointer ${
                  activeView === item.id
                    ? item.id === 'trophy_cabinet'
                      ? 'border-[#D4AF37] text-[#F5D76E] font-bold'
                      : 'border-[var(--site-accent)] text-[var(--site-accent-bright)] font-semibold'
                    : item.id === 'trophy_cabinet'
                      ? 'border-transparent text-[#F5D76E]/85 hover:text-[#F5D76E] font-semibold'
                      : 'border-transparent text-[var(--site-text-muted)] hover:text-[var(--site-text)]'
                }`}
              >
                {item.id === 'trophy_cabinet' && (
                  <Trophy className="w-3.5 h-3.5 text-[#D4AF37]" />
                )}
                {item.id === 'entry' && pinConfigured && !adminUnlocked && (
                  <Lock className="w-3 h-3 text-[var(--site-accent)]" />
                )}
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Compact Premium Golden Theme Dropdown (includes General) + ADMIN + Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 min-w-0">
            <div className="flex items-center relative shrink-0">
              <Palette className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#F5D76E] pointer-events-none absolute left-2 sm:left-2.5 top-1/2 -translate-y-1/2" />
              <select
                aria-label="Website theme"
                value={siteTheme}
                onChange={(e) => setSiteTheme(e.target.value as SiteTheme)}
                className="appearance-none h-8 sm:h-9 w-[108px] min-[400px]:w-[126px] sm:w-auto sm:max-w-[155px] xl:max-w-[205px] rounded-[7px] border border-[#D4AF37]/55 bg-gradient-to-b from-[#1E1910] to-[#0D0B07] text-[#FEF3C7] shadow-[inset_0_1px_0_rgba(245,215,110,0.28),0_0_14px_-6px_rgba(212,175,55,0.5)] hover:border-[#F5D76E]/85 pl-6 sm:pl-8 pr-5 sm:pr-7 text-[11px] sm:text-xs font-semibold truncate focus:outline-none focus:ring-2 focus:ring-[#D4AF37] cursor-pointer transition-all"
              >
                {SITE_THEME_OPTIONS.map((t) => (
                  <option
                    key={t.id}
                    value={t.id}
                    className="bg-[#0B0B0D] text-[#FAF6EC]"
                  >
                    {t.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#F5D76E] pointer-events-none absolute right-1.5 sm:right-2 top-1/2 -translate-y-1/2" />
            </div>

            <button
              type="button"
              onClick={() => handleOpenAdmin('entry')}
              className={`theme-btn inline-flex items-center gap-1 h-8 sm:h-9 px-2 min-[400px]:px-2.5 sm:px-4 text-[11px] sm:text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'admin'
                  ? isLightTheme
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-white text-black'
                  : 'theme-active-accent hover:opacity-90'
              }`}
            >
              <Shield className="hidden min-[410px]:inline-block w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>ADMIN</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-1.5 sm:p-2 text-[var(--site-text-secondary)] hover:text-[var(--site-accent-bright)] rounded-md hover:bg-[var(--site-surface)] shrink-0"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Drawer Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-[var(--site-surface-solid)] border-t border-[var(--site-border)] px-4 py-4 space-y-2">
            {(
              [
                { id: 'rankings', label: 'Ranking' },
                { id: 'trophy_cabinet', label: 'TROPHY CABINET' },
                { id: 'players', label: 'Players' },
                { id: 'teams', label: 'Teams' },
                { id: 'tournaments', label: 'Tournament' },
                { id: 'rules', label: 'Rules' },
                { id: 'entry', label: 'Data Entry' },
              ] as { id: AppView; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex items-center gap-2 w-full text-left px-3 py-2.5 rounded-md text-sm font-medium ${
                  activeView === item.id
                    ? 'bg-[var(--site-accent-soft)] text-[var(--site-accent-bright)] font-semibold'
                    : item.id === 'trophy_cabinet'
                      ? 'text-[#F5D76E] hover:bg-[var(--site-row-hover)] font-semibold'
                      : 'text-[var(--site-text-secondary)] hover:bg-[var(--site-row-hover)] hover:text-[var(--site-text)]'
                }`}
              >
                {item.id === 'trophy_cabinet' && (
                  <Trophy className="w-3.5 h-3.5 text-[#D4AF37]" />
                )}
                {item.id === 'entry' && pinConfigured && !adminUnlocked && (
                  <Lock className="w-3.5 h-3.5 text-[var(--site-accent)]" />
                )}
                {item.label}
              </button>
            ))}

            {/* Website Theme Switcher on mobile */}
            <div className="pt-2 border-t border-[var(--site-border-subtle)]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--site-text-muted)] px-1 mb-2">
                Website Theme &amp; Layout
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {SITE_THEME_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSiteTheme(t.id)}
                    className={`theme-btn flex items-center gap-2.5 px-3 py-2 border text-xs font-semibold transition-colors ${
                      siteTheme === t.id
                        ? 'border-[var(--site-accent)] bg-[var(--site-accent-soft)] text-[var(--site-text)]'
                        : 'border-[var(--site-border-subtle)] bg-[var(--site-bg)] text-[var(--site-text-secondary)]'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/20"
                      style={{ background: `linear-gradient(135deg, ${t.swatchBg} 45%, ${t.swatchPrimary} 55%)` }}
                    />
                    <span className="truncate">{t.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleOpenAdmin('entry')}
              className="theme-btn theme-active-accent block w-full text-center mt-2 px-4 py-2.5 text-xs font-bold uppercase tracking-wider"
            >
              Admin Panel
            </button>
          </div>
        )}
      </header>

      {/* ====================================================================
          MAIN CONTENT VIEWPORT
      ==================================================================== */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {activeView === 'rankings' && (
          <div className="space-y-10">
            {/* Compact Controls + Single Unified Ranking Box */}
            <section className="space-y-4">
              {/* Restored Main Page Heading & Dynamic Last Updated Line */}
              <div className="space-y-2 pb-1">
                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                  <h1 className="font-display text-[32px] min-[390px]:text-4xl sm:text-5xl font-extrabold tracking-tight leading-none text-[var(--site-accent-bright)]">
                    FCC Rankings • FPL
                  </h1>
                  <span className="inline-flex items-center px-2.5 py-1 rounded-[4px] border border-[var(--site-accent)]/55 bg-[var(--site-accent-soft)] text-[var(--site-accent-bright)] text-[10px] sm:text-xs font-extrabold uppercase tracking-wider leading-none">
                    {rankingCategory === 'team' && !rankingResult.isLatest
                      ? rankingResult.snapshotLabel
                      : 'LATEST'}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[var(--site-text-muted)] flex items-center gap-1.5 tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-[var(--site-accent)] shrink-0" />
                  <span>Last Updated: {lastUpdatedText}</span>
                </p>
              </div>

              <div className="flex flex-col gap-3">
                {/* Compact 4-Box Ranking Category Selector (Blue & Gold) */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div
                    className="grid grid-cols-4 gap-2 sm:gap-3 w-full max-w-[460px]"
                    role="tablist"
                    aria-label="Ranking category selector"
                  >
                    {(
                      [
                        { id: 'team', label: 'TEAM', icon: Shield },
                        { id: 'batting', label: 'BAT', icon: Award },
                        { id: 'bowling', label: 'BOWL', icon: Target },
                        { id: 'allrounder', label: 'ALL-ROUNDER', icon: Trophy },
                      ] as { id: RankingCategory; label: string; icon: typeof Shield }[]
                    ).map((cat) => {
                      const Icon = cat.icon;
                      const isActive = rankingCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => setRankingCategory(cat.id)}
                          className={`group flex flex-col items-center justify-center gap-1.5 h-[66px] sm:h-[74px] rounded-[8px] px-1 border transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#F5D76E] ${
                            isActive
                              ? 'bg-gradient-to-b from-[#1D4ED8]/60 via-[#153485]/70 to-[#0B1C47]/90 border-[#F5D76E] text-[#FEF3C7] shadow-[0_0_20px_-4px_rgba(212,175,55,0.6),0_0_16px_-6px_rgba(59,130,246,0.75),inset_0_1px_0_rgba(254,243,199,0.4)]'
                              : 'bg-[#091224]/90 border-[#1E3A8A]/55 text-blue-100/75 hover:border-[#D4AF37]/70 hover:text-[#F5D76E] hover:bg-[#0F1F3E]'
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0 transition-transform duration-200 ${
                              isActive
                                ? 'text-[#F5D76E] scale-110'
                                : 'text-[#60A5FA]/80 group-hover:text-[#F5D76E]'
                            }`}
                          />
                          <span
                            className={`font-sans font-extrabold tracking-wide leading-none text-center whitespace-nowrap ${
                              cat.id === 'allrounder'
                                ? 'text-[8.5px] min-[390px]:text-[9.5px] sm:text-[10.5px]'
                                : 'text-[10px] min-[390px]:text-[11px] sm:text-xs'
                            }`}
                          >
                            {cat.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick Website Theme Swatches for desktop discovery */}
                  <div className="hidden md:flex items-center gap-2">
                    <span className="text-[11px] text-[var(--site-text-muted)]">Style:</span>
                    <div className="flex items-center gap-1.5">
                      {SITE_THEME_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSiteTheme(opt.id)}
                          title={opt.label}
                          aria-label={`Switch to ${opt.label} theme`}
                          className={`w-5 h-5 rounded-full border transition-transform ${
                            siteTheme === opt.id
                              ? 'scale-110 ring-2 ring-[var(--site-accent)] border-[var(--site-text)]'
                              : 'border-[var(--site-border)] hover:scale-105'
                          }`}
                          style={
                            opt.id === 'pure_solid'
                              ? { backgroundColor: opt.swatchPrimary }
                              : {
                                  background: `linear-gradient(135deg, ${opt.swatchBg} 45%, ${opt.swatchPrimary} 55%)`,
                                }
                          }
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {rankingCategory === 'team' && (
                <RankingTable
                  db={db}
                  rows={rankingResult.rows}
                  format={format}
                  onFormatChange={setFormat}
                  snapshotValue={snapshotValue}
                  availableSnapshots={rankingResult.availableSnapshots}
                  onSnapshotChange={setSnapshotValue}
                  isLightTheme={isLightTheme}
                  isPureSolidTheme={isPureSolidTheme}
                  boxTheme={effectiveBoxTheme}
                  viewMode={rankingViewMode}
                  onViewModeChange={setRankingViewMode}
                  onSelectTeam={handleOpenTeamProfile}
                  showDelta={true}
                  emptyActionLabel="Open Admin Panel"
                  onEmptyAction={() => handleOpenAdmin('entry')}
                />
              )}

              {rankingCategory === 'batting' && (
                <BattingRankingView
                  db={db}
                  playerTheme={effectivePlayerTheme}
                  isLightTheme={isLightTheme}
                  isPureSolidTheme={isPureSolidTheme}
                  canEdit={!pinConfigured || adminUnlocked}
                  onUpdateDb={handleUpdateDb}
                  onRequestAdminUnlock={() => handleOpenAdmin('pdf_upload')}
                  onOpenAdminBatting={() => handleOpenAdmin('batting')}
                />
              )}

              {rankingCategory === 'bowling' && (
                <BowlingRankingView
                  db={db}
                  playerTheme={effectivePlayerTheme}
                  isLightTheme={isLightTheme}
                  isPureSolidTheme={isPureSolidTheme}
                  canEdit={!pinConfigured || adminUnlocked}
                  onUpdateDb={handleUpdateDb}
                  onRequestAdminUnlock={() => handleOpenAdmin('pdf_upload')}
                  onOpenAdminBowlingRules={() => handleOpenAdmin('rules', 'bowling')}
                  onOpenAdminBowlingEntry={() => handleOpenAdmin('bowling')}
                />
              )}

              {rankingCategory === 'allrounder' && (
                <AllRounderRankingView
                  db={db}
                  playerTheme={effectivePlayerTheme}
                  isLightTheme={isLightTheme}
                  isPureSolidTheme={isPureSolidTheme}
                  canEdit={!pinConfigured || adminUnlocked}
                  onUpdateDb={handleUpdateDb}
                  onRequestAdminUnlock={() => handleOpenAdmin('pdf_upload')}
                />
              )}

            </section>

            {/* Separate Additional Information Section (Team Ranking only) */}
            {rankingCategory === 'team' && (
              <TeamRankingInsights
                rows={rankingResult.rows}
                formatLabel={format}
                snapshotLabel={rankingResult.snapshotLabel}
                onSelectTeam={handleOpenTeamProfile}
              />
            )}

            {/* Dedicated Admin Section Quick-Access Bar */}
            <section
              aria-labelledby="admin-section-heading"
              className="theme-card px-5 sm:px-6 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
            >
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--site-accent-bright)]">
                  <Shield className="w-3.5 h-3.5" />
                  Admin Section
                </div>
                <h2
                  id="admin-section-heading"
                  className="font-display text-2xl font-extrabold text-[var(--site-text)] mt-0.5"
                >
                  League Management Console
                </h2>
                <p className="text-xs sm:text-sm text-[var(--site-text-muted)] mt-1">
                  Enter tournament results, register teams, create new seasons, log matches, or export local backups.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleOpenAdmin('entry')}
                  className="theme-btn theme-active-accent px-4 py-2 text-xs font-bold uppercase tracking-wider hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  Data Entry
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenAdmin('teams')}
                  className="theme-btn px-3.5 py-2 text-xs font-semibold border border-[var(--site-border)] bg-[var(--site-surface-alt)] text-[var(--site-text)] hover:border-[var(--site-accent)] transition-colors whitespace-nowrap"
                >
                  Teams
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenAdmin('tournaments')}
                  className="theme-btn px-3.5 py-2 text-xs font-semibold border border-[var(--site-border)] bg-[var(--site-surface-alt)] text-[var(--site-text)] hover:border-[var(--site-accent)] transition-colors whitespace-nowrap"
                >
                  Tournaments
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenAdmin('matches')}
                  className="theme-btn px-3.5 py-2 text-xs font-semibold border border-[var(--site-border)] bg-[var(--site-surface-alt)] text-[var(--site-text)] hover:border-[var(--site-accent)] transition-colors whitespace-nowrap"
                >
                  Matches
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenAdmin('data')}
                  className="theme-btn px-3.5 py-2 text-xs font-semibold border border-[var(--site-border)] bg-[var(--site-surface-alt)] text-[var(--site-text-secondary)] hover:border-[var(--site-accent)] hover:text-[var(--site-text)] transition-colors whitespace-nowrap"
                >
                  Backup
                </button>
              </div>
            </section>
          </div>
        )}

        {activeView === 'entry' &&
          (pinConfigured && !adminUnlocked ? (
            <AdminLockGate
              sectionLabel="Data Entry"
              onUnlock={() => setAdminUnlocked(true)}
            />
          ) : (
            <TournamentEntryForm db={db} onUpdateDb={handleUpdateDb} />
          ))}

        {activeView === 'trophy_cabinet' && (
          <TrophyCabinetView db={db} onSelectTeam={handleOpenTeamProfile} />
        )}

        {activeView === 'team_profile' && selectedTeamId && (
          <TeamProfileView
            db={db}
            teamId={selectedTeamId}
            initialFormat={format}
            canEdit={!pinConfigured || adminUnlocked}
            onUpdateDb={handleUpdateDb}
            onRequestAdminUnlock={() => handleOpenAdmin('pdf_upload')}
            onBack={handleBackFromTeamProfile}
            backLabel={backLabelForView(previousView)}
          />
        )}

        {activeView === 'tournaments' && (
          <TournamentsView db={db} onSelectTeam={handleOpenTeamProfile} />
        )}

        {activeView === 'players' && (
          <PlayersDirectory
            db={db}
            canEdit={!pinConfigured || adminUnlocked}
            onUpdateDb={handleUpdateDb}
            onRequestAdminUnlock={() => handleOpenAdmin('pdf_upload')}
          />
        )}

        {activeView === 'teams' && (
          <TeamsDirectory db={db} onSelectTeam={handleOpenTeamProfile} />
        )}

        {activeView === 'rules' && <RulesView />}

        {activeView === 'admin' &&
          (pinConfigured && !adminUnlocked ? (
            <AdminLockGate
              sectionLabel="Admin Panel"
              onUnlock={() => setAdminUnlocked(true)}
            />
          ) : (
            <AdminPanel
              db={db}
              initialTab={adminTab}
              initialRulesSubTab={adminRulesSubTab}
              onUpdateDb={handleUpdateDb}
              onBackToRankings={() => handleNavigate('rankings')}
              pinConfigured={pinConfigured}
              onLock={handleLockAdmin}
              onPinStateChange={refreshPinState}
            />
          ))}
      </main>

      {/* ====================================================================
          FOOTER
      ==================================================================== */}
      <footer className="border-t border-[var(--site-border)] bg-[var(--site-bg)] mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--site-text-muted)]">
          <div className="flex items-center gap-2">
            <span className="font-display font-bold text-sm uppercase text-[var(--site-accent-bright)] tracking-wide">
              Mighty Avengers
            </span>
            <span aria-hidden="true" className="opacity-50">·</span>
            <span>Official FCC Team Ranking System</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate('trophy_cabinet')}
              className="hover:text-[#F5D76E] transition-colors cursor-pointer"
            >
              Trophy Cabinet
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('rules')}
              className="hover:text-[var(--site-accent-bright)] transition-colors cursor-pointer"
            >
              Scoring Rules
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('tournaments')}
              className="hover:text-[var(--site-accent-bright)] transition-colors cursor-pointer"
            >
              Tournaments
            </button>
            <button
              type="button"
              onClick={() => handleOpenAdmin('entry')}
              className="hover:text-[var(--site-accent-bright)] transition-colors font-medium text-[var(--site-text-secondary)] cursor-pointer"
            >
              Admin Panel
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
