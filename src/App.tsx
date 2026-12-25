import { useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronDown, Lock, Menu, Palette, Shield, X } from 'lucide-react';
import { AdminLockGate } from './components/AdminLockGate';
import { AdminPanel, AdminTab } from './components/AdminPanel';
import { RankingTable } from './components/RankingTable';
import { RulesView } from './components/RulesView';
import { TeamDetailModal } from './components/TeamDetailModal';
import { TeamRankingInsights } from './components/TeamRankingInsights';
import { TeamsDirectory } from './components/TeamsDirectory';
import { TournamentEntryForm } from './components/TournamentEntryForm';
import { TournamentsView } from './components/TournamentsView';
import { calculateFCCRankings, formatLongDate } from './engine/rankingEngine';
import {
  hasConfiguredPin,
  isAdminSessionUnlocked,
  setAdminSessionUnlocked,
} from './storage/adminAuth';
import { loadDatabase, saveDatabase } from './storage/fccStorage';
import {
  loadRankingBoxTheme,
  loadSiteTheme,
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

type AppView = 'rankings' | 'entry' | 'tournaments' | 'teams' | 'rules' | 'admin';

export default function App() {
  const [db, setDb] = useState<FCCDatabase>(() => loadDatabase());
  const [activeView, setActiveView] = useState<AppView>('rankings');
  const [adminTab, setAdminTab] = useState<AdminTab>('entry');
  const [format, setFormat] = useState<RankingFormat>('BIG');
  const [snapshotValue, setSnapshotValue] = useState<string>('LATEST');
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [siteTheme, setSiteTheme] = useState<SiteTheme>(() => loadSiteTheme());
  const [rankingBoxTheme, setRankingBoxTheme] = useState<RankingBoxTheme>(() =>
    loadRankingBoxTheme()
  );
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
  }, [siteTheme]);

  useEffect(() => {
    saveRankingBoxTheme(rankingBoxTheme);
  }, [rankingBoxTheme]);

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
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAdmin = (tab: AdminTab = 'entry') => {
    setAdminTab(tab);
    handleNavigate('admin');
  };

  const lastUpdatedText = formatLongDate(db.lastUpdated);

  const isLightTheme = siteTheme === 'editorial_light';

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
            Mighty Avengers
          </button>

          {/* Zone 2: Single-line nav links (exact order) */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
            {(
              [
                { id: 'rankings', label: 'Ranking' },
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
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                  activeView === item.id
                    ? 'border-[var(--site-accent)] text-[var(--site-accent-bright)] font-semibold'
                    : 'border-transparent text-[var(--site-text-muted)] hover:text-[var(--site-text)]'
                }`}
              >
                {item.id === 'entry' && pinConfigured && !adminUnlocked && (
                  <Lock className="w-3 h-3 text-[var(--site-accent)]" />
                )}
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Compact Website Theme Switcher (ALWAYS visible incl. 360px mobile) + ADMIN + Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 min-w-0">
            <div className="flex items-center relative shrink-0">
              <Palette className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[var(--site-accent-bright)] pointer-events-none absolute left-2 sm:left-2.5 top-1/2 -translate-y-1/2" />
              <select
                aria-label="Website theme"
                value={siteTheme}
                onChange={(e) => setSiteTheme(e.target.value as SiteTheme)}
                className="theme-control appearance-none h-8 sm:h-9 w-[102px] min-[400px]:w-[118px] sm:w-auto sm:max-w-[205px] pl-6 sm:pl-8 pr-5 sm:pr-7 text-[11px] sm:text-xs font-semibold truncate focus:outline-none focus:ring-2 focus:ring-[var(--site-accent)] cursor-pointer transition-colors"
              >
                {SITE_THEME_OPTIONS.map((t) => (
                  <option
                    key={t.id}
                    value={t.id}
                    className={
                      isLightTheme
                        ? 'bg-white text-slate-900'
                        : 'bg-[#0B0B0D] text-white'
                    }
                  >
                    {t.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[var(--site-accent)] pointer-events-none absolute right-1.5 sm:right-2 top-1/2 -translate-y-1/2" />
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
                    : 'text-[var(--site-text-secondary)] hover:bg-[var(--site-row-hover)] hover:text-[var(--site-text)]'
                }`}
              >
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
            {/* Clean Minimal Ranking Header + Compact Controls */}
            <section className="space-y-5">
              <div className="flex flex-col gap-5 border-b border-[var(--site-border)] pb-6">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
                  {/* Title & Actual Calculation Date */}
                  <div>
                    <div className="flex items-center gap-3 flex-wrap">
                      <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-[var(--site-text)] leading-none">
                        FCC Team's Ranking
                      </h1>
                      {rankingResult.isLatest && (
                        <span className="theme-btn theme-active-accent px-2.5 py-0.5 text-[11px] font-bold tracking-wider uppercase whitespace-nowrap">
                          LATEST
                        </span>
                      )}
                    </div>
                    <p className="mt-2.5 text-sm text-[var(--site-text-muted)] flex items-center gap-2 tabular-nums">
                      <Calendar className="w-4 h-4 text-[var(--site-accent)] shrink-0" />
                      <span>Last Updated: {lastUpdatedText}</span>
                      {!rankingResult.isLatest && (
                        <>
                          <span aria-hidden="true" className="opacity-50">·</span>
                          <span className="text-[var(--site-accent-bright)] font-medium">
                            {rankingResult.snapshotLabel}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* Ranking Box Theme Selector (Split Mode vs Team Theme Color) */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--site-text-muted)]">Ranking Box Theme:</span>
                    <div
                      className="theme-tablist inline-flex items-center"
                      role="radiogroup"
                      aria-label="Ranking box theme"
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={rankingBoxTheme === 'split'}
                        onClick={() => setRankingBoxTheme('split')}
                        className={`theme-tab px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                          rankingBoxTheme === 'split'
                            ? 'bg-gradient-to-r from-[#2563EB] to-[#B91C3C] text-white theme-tab-active'
                            : 'text-[var(--site-text-muted)] hover:text-[var(--site-text)]'
                        }`}
                      >
                        Split Mode (Big Blue / Mini Red)
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={rankingBoxTheme === 'team'}
                        onClick={() => setRankingBoxTheme('team')}
                        className={`theme-tab px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                          rankingBoxTheme === 'team'
                            ? 'theme-active-accent theme-tab-active'
                            : 'text-[var(--site-text-muted)] hover:text-[var(--site-text)]'
                        }`}
                      >
                        Team Theme Color
                      </button>
                    </div>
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
                          style={{
                            background: `linear-gradient(135deg, ${opt.swatchBg} 45%, ${opt.swatchPrimary} 55%)`,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Primary Focus: Main Ranking Table with Short (default) | Full Toggle */}
              <RankingTable
                rows={rankingResult.rows}
                format={format}
                onFormatChange={setFormat}
                snapshotValue={snapshotValue}
                availableSnapshots={rankingResult.availableSnapshots}
                onSnapshotChange={setSnapshotValue}
                isLightTheme={isLightTheme}
                boxTheme={rankingBoxTheme}
                viewMode={rankingViewMode}
                onViewModeChange={setRankingViewMode}
                onSelectTeam={(id) => setSelectedTeamId(id)}
                showDelta={true}
                emptyActionLabel="Open Admin Panel"
                onEmptyAction={() => handleOpenAdmin('entry')}
              />
            </section>

            {/* Separate Additional Information Section */}
            <TeamRankingInsights
              rows={rankingResult.rows}
              formatLabel={format}
              snapshotLabel={rankingResult.snapshotLabel}
              onSelectTeam={(id) => setSelectedTeamId(id)}
            />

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

        {activeView === 'tournaments' && (
          <TournamentsView db={db} onSelectTeam={(id) => setSelectedTeamId(id)} />
        )}

        {activeView === 'teams' && (
          <TeamsDirectory db={db} onSelectTeam={(id) => setSelectedTeamId(id)} />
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
              onClick={() => handleNavigate('rules')}
              className="hover:text-[var(--site-accent-bright)] transition-colors"
            >
              Scoring Rules
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('tournaments')}
              className="hover:text-[var(--site-accent-bright)] transition-colors"
            >
              Tournaments
            </button>
            <button
              type="button"
              onClick={() => handleOpenAdmin('entry')}
              className="hover:text-[var(--site-accent-bright)] transition-colors font-medium text-[var(--site-text-secondary)]"
            >
              Admin Panel
            </button>
          </div>
        </div>
      </footer>

      {/* ====================================================================
          TEAM DETAIL & HISTORY DRAWER
      ==================================================================== */}
      {selectedTeamId && (
        <TeamDetailModal
          db={db}
          teamId={selectedTeamId}
          initialFormat={format}
          snapshotValue={snapshotValue}
          onClose={() => setSelectedTeamId(null)}
        />
      )}
    </div>
  );
}
