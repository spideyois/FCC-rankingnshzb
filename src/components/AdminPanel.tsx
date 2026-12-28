import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Database,
  Download,
  Edit3,
  Lock,
  Plus,
  RotateCcw,
  Shield,
  Trash2,
  Trophy,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  clearAdminPin,
  hasConfiguredPin,
  setAdminPin,
} from '../storage/adminAuth';
import {
  didTeamParticipateInTournament,
  formatPointsValue,
  formatSignedPoints,
  getTeamParticipationSummary,
} from '../engine/rankingEngine';
import {
  createEmptyDatabase,
  exportDatabaseJson,
  generateId,
  parseAndValidateImportJson,
  resetToSampleDatabase,
} from '../storage/fccStorage';
import {
  FCCDatabase,
  MatchOutcome,
  MatchRecord,
  MatchStage,
  STANDING_POINTS_MAP,
  StandingPosition,
  Team,
  Tournament,
  TournamentFormat,
  TournamentStanding,
  TournamentStatus,
} from '../types/fcc';
import { TeamCrest } from './TeamCrest';
import { TournamentEntryForm } from './TournamentEntryForm';
import { PlayerBattingEntryPanel } from './admin/PlayerBattingEntryPanel';
import { PlayerBowlingEntryPanel } from './admin/PlayerBowlingEntryPanel';
import { PlayerParticipationPanel } from './admin/PlayerParticipationPanel';
import { RankingRulesPanel } from './admin/RankingRulesPanel';
import { EligibilityPanel } from './admin/EligibilityPanel';
import { SeasonManagementPanel } from './admin/SeasonManagementPanel';
import { PdfStatsUploadPanel } from './admin/PdfStatsUploadPanel';

interface AdminPanelProps {
  db: FCCDatabase;
  onUpdateDb: (nextDb: FCCDatabase) => void;
  onBackToRankings: () => void;
  initialTab?: AdminTab;
  initialRulesSubTab?: 'batting' | 'bowling';
  pinConfigured?: boolean;
  onLock?: () => void;
  onPinStateChange?: () => void;
}

export type AdminTab =
  | 'entry'
  | 'teams'
  | 'tournaments'
  | 'matches'
  | 'data'
  | 'batting'
  | 'bowling'
  | 'participation'
  | 'rules'
  | 'eligibility'
  | 'seasons'
  | 'pdf_upload';

const STANDING_OPTIONS: StandingPosition[] = [
  'champion',
  'runner_up',
  'third_knockout',
  'fourth_knockout',
  'third_group',
  'fourth_group',
  'fifth_group',
  'sixth_group',
  'did_not_qualify',
];

const INPUT_CLASS =
  'w-full h-10 px-3 text-sm bg-[#0B0B0D] text-white border border-[#4A3B17] rounded-md placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]';

/**
 * Resizes an uploaded logo image client-side so localStorage stays lean and fast.
 */
async function processLogoFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload a valid image file (PNG, JPG, WebP, or SVG).');
  }
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  // For SVGs under 100KB, keep directly
  if (file.type === 'image/svg+xml' && rawDataUrl.length < 120_000) {
    return rawDataUrl;
  }

  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 220;
      let width = img.naturalWidth || maxDim;
      let height = img.naturalHeight || maxDim;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/png', 0.9));
    };
    img.onerror = () => reject(new Error('Could not decode uploaded image.'));
    img.src = rawDataUrl;
  });
}

export function AdminPanel({
  db,
  onUpdateDb,
  onBackToRankings,
  initialTab = 'entry',
  initialRulesSubTab = 'batting',
  pinConfigured = false,
  onLock,
  onPinStateChange,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const directEntryCount = useMemo(
    () =>
      db.tournaments.reduce(
        (sum, t) => sum + t.standings.filter((s) => Boolean(s.manualEntry)).length,
        0
      ),
    [db.tournaments]
  );

  const showSuccess = (message: string) => setBanner({ type: 'success', message });
  const showError = (message: string) => setBanner({ type: 'error', message });

  const overviewItems: {
    id: AdminTab;
    label: string;
    value: number;
    hint: string;
    icon: typeof Users;
  }[] = [
    {
      id: 'entry',
      label: 'Direct Entries',
      value: directEntryCount,
      hint: 'Tournament Data Entry',
      icon: ClipboardList,
    },
    {
      id: 'teams',
      label: 'Registered Teams',
      value: db.teams.length,
      hint: 'Team Management',
      icon: Users,
    },
    {
      id: 'tournaments',
      label: 'Tournaments',
      value: db.tournaments.length,
      hint: 'Seasons & Participation',
      icon: Trophy,
    },
    {
      id: 'matches',
      label: 'Match Records',
      value: db.matches.length,
      hint: 'Match-by-Match Log',
      icon: Database,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#3D3214] pb-5">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#D4AF37] mb-1">
            <Shield className="w-3.5 h-3.5" />
            Admin Section
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-white">
            Admin Data Console
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Manage teams, enter tournament data, run seasons, log matches, and back up local records.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {pinConfigured && onLock && (
            <button
              type="button"
              onClick={onLock}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold uppercase tracking-wider border border-rose-800/70 bg-rose-950/40 text-rose-200 rounded-md hover:bg-rose-950/70 transition-colors whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              Lock
            </button>
          )}
          <button
            type="button"
            onClick={onBackToRankings}
            className="px-4 py-2 text-xs font-bold uppercase tracking-wider border border-[#5C4A1E] bg-[#111113] text-[#F0D27A] rounded-md hover:border-[#D4AF37] transition-colors whitespace-nowrap"
          >
            View Rankings
          </button>
        </div>
      </div>

      {/* Admin Overview Quick-Switch Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {overviewItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setBanner(null);
              }}
              className={`text-left p-4 rounded-lg border transition-colors ${
                active
                  ? 'bg-[#191408] border-[#D4AF37]'
                  : 'bg-[#0E0E10] border-[#3D3214] hover:border-[#8C6F23]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-400">{item.label}</span>
                <Icon className={`w-4 h-4 ${active ? 'text-[#F0D27A]' : 'text-[#D4AF37]/80'}`} />
              </div>
              <div className="font-mono text-2xl font-extrabold text-white tabular-nums mt-1">
                {item.value}
              </div>
              <div className={`text-[11px] mt-1 ${active ? 'text-[#F0D27A]' : 'text-zinc-500'}`}>
                {item.hint}
              </div>
            </button>
          );
        })}
      </div>

      {banner && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-md border text-sm ${
            banner.type === 'success'
              ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-200'
              : 'bg-rose-950/60 border-rose-700/60 text-rose-200'
          }`}
          role="status"
        >
          <div className="flex items-center gap-2">
            {banner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{banner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs font-medium underline opacity-80 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#111113] border border-[#3D3214] rounded-md w-fit">
          {(
            [
              { id: 'entry', label: 'Tournament Data Entry' },
              { id: 'teams', label: `Team Management (${db.teams.length})` },
              { id: 'tournaments', label: `Tournaments & Participation (${db.tournaments.length})` },
              { id: 'matches', label: `Matches (${db.matches.length})` },
              { id: 'data', label: 'Backup & Data' },
            ] as { id: AdminTab; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setBanner(null);
              }}
              className={`px-3.5 py-2 text-xs font-bold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'bg-[#D4AF37] text-black'
                  : 'text-zinc-300 hover:text-[#F0D27A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#14110B] border border-[#5C4A1E] rounded-md w-fit">
          {(
            [
              { id: 'batting', label: `Batting Data Entry (${(db.battingEntries ?? []).length})` },
              { id: 'bowling', label: `Bowling Data Entry (${(db.bowlingEntries ?? []).length})` },
              { id: 'pdf_upload', label: `PDF Statistics Upload (${(db.pdfImports ?? []).length})` },
              { id: 'participation', label: 'Player Season Participation' },
              { id: 'rules', label: 'Ranking Rules' },
              { id: 'eligibility', label: 'Ranking Eligibility' },
              { id: 'seasons', label: 'Season Management' },
            ] as { id: AdminTab; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setBanner(null);
              }}
              className={`px-3.5 py-2 text-xs font-bold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'bg-[#D4AF37] text-black'
                  : 'text-[#F5D76E]/85 hover:text-[#F5D76E]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'entry' && (
        <TournamentEntryForm db={db} onUpdateDb={onUpdateDb} onSuccess={showSuccess} onError={showError} />
      )}
      {tab === 'teams' && (
        <TeamsManager db={db} onUpdateDb={onUpdateDb} onSuccess={showSuccess} onError={showError} />
      )}
      {tab === 'tournaments' && (
        <TournamentsManager db={db} onUpdateDb={onUpdateDb} onSuccess={showSuccess} onError={showError} />
      )}
      {tab === 'matches' && (
        <MatchesManager db={db} onUpdateDb={onUpdateDb} onSuccess={showSuccess} onError={showError} />
      )}
      {tab === 'data' && (
        <DataBackupManager
          db={db}
          onUpdateDb={onUpdateDb}
          onSuccess={showSuccess}
          onError={showError}
          onPinStateChange={onPinStateChange}
        />
      )}
      {tab === 'batting' && (
        <PlayerBattingEntryPanel db={db} onUpdateDb={onUpdateDb} onSuccess={showSuccess} onError={showError} />
      )}
      {tab === 'bowling' && (
        <PlayerBowlingEntryPanel db={db} onUpdateDb={onUpdateDb} onSuccess={showSuccess} onError={showError} />
      )}
      {tab === 'participation' && (
        <PlayerParticipationPanel
          db={db}
          onUpdateDb={onUpdateDb}
          onSuccess={showSuccess}
          onError={showError}
          onOpenBattingEntry={() => setTab('batting')}
        />
      )}
      {tab === 'rules' && (
        <RankingRulesPanel
          db={db}
          onUpdateDb={onUpdateDb}
          onSuccess={showSuccess}
          initialSubTab={initialRulesSubTab}
        />
      )}
      {tab === 'eligibility' && (
        <EligibilityPanel db={db} onUpdateDb={onUpdateDb} onSuccess={showSuccess} />
      )}
      {tab === 'seasons' && (
        <SeasonManagementPanel db={db} onUpdateDb={onUpdateDb} onSuccess={showSuccess} onError={showError} />
      )}
      {tab === 'pdf_upload' && (
        <PdfStatsUploadPanel db={db} onUpdateDb={onUpdateDb} onSuccess={showSuccess} onError={showError} />
      )}
    </div>
  );
}

/* ============================================================================
   1. TEAM MANAGEMENT (NO Season Joined field! Auto participation history!)
============================================================================ */
function TeamsManager({
  db,
  onUpdateDb,
  onSuccess,
  onError,
}: {
  db: FCCDatabase;
  onUpdateDb: (next: FCCDatabase) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const captainPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [shortCode, setShortCode] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#18181B');
  const [secondaryColor, setSecondaryColor] = useState('#D4AF37');
  const [logoUrl, setLogoUrl] = useState('');
  const [description, setDescription] = useState('');
  const [captainId, setCaptainId] = useState('');
  const [captainName, setCaptainName] = useState('');
  const [captainPhotoUrl, setCaptainPhotoUrl] = useState('');
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setShortCode('');
    setPrimaryColor('#18181B');
    setSecondaryColor('#D4AF37');
    setLogoUrl('');
    setDescription('');
    setCaptainId('');
    setCaptainName('');
    setCaptainPhotoUrl('');
    if (logoInputRef.current) logoInputRef.current.value = '';
    if (captainPhotoInputRef.current) captainPhotoInputRef.current.value = '';
  };

  const handleEdit = (team: Team) => {
    setEditingId(team.id);
    setName(team.name);
    setShortCode(team.shortCode);
    setPrimaryColor(team.primaryColor || '#18181B');
    setSecondaryColor(team.secondaryColor || '#D4AF37');
    setLogoUrl(team.logoUrl ?? '');
    setDescription(team.description ?? '');
    setCaptainId(team.captainId ?? '');
    setCaptainName(team.captainName ?? '');
    setCaptainPhotoUrl(team.captainPhotoUrl ?? '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await processLogoFile(file);
      setLogoUrl(processed);
      onSuccess('Team logo loaded. Save the team to apply changes.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not process logo image.');
    } finally {
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  };

  const handleCaptainPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await processLogoFile(file);
      setCaptainPhotoUrl(processed);
      onSuccess('Captain photo loaded. Save the team to apply changes.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not process captain photo.');
    } finally {
      if (captainPhotoInputRef.current) captainPhotoInputRef.current.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedCode = shortCode.trim().toUpperCase();
    if (!trimmedName) return onError('Team Name is required.');
    if (!trimmedCode || trimmedCode.length > 5) {
      return onError('Short Name must be 1 to 5 characters.');
    }
    if (db.teams.some((t) => t.id !== editingId && t.name.toLowerCase() === trimmedName.toLowerCase())) {
      return onError(`A team named "${trimmedName}" already exists. Duplicate team names are not allowed.`);
    }

    if (editingId) {
      onUpdateDb({
        ...db,
        teams: db.teams.map((t) =>
          t.id === editingId
            ? {
                ...t,
                name: trimmedName,
                shortCode: trimmedCode,
                primaryColor,
                secondaryColor,
                logoUrl: logoUrl.trim() || undefined,
                description: description.trim() || undefined,
                captainId: captainId.trim() || undefined,
                captainName: captainName.trim() || undefined,
                captainPhotoUrl: captainPhotoUrl.trim() || undefined,
              }
            : t
        ),
      });
      onSuccess(`Updated "${trimmedName}". All rankings and team displays updated automatically.`);
      resetForm();
    } else {
      const newTeam: Team = {
        id: generateId('team'),
        name: trimmedName,
        shortCode: trimmedCode,
        primaryColor,
        secondaryColor,
        logoUrl: logoUrl.trim() || undefined,
        description: description.trim() || undefined,
        captainId: captainId.trim() || undefined,
        captainName: captainName.trim() || undefined,
        captainPhotoUrl: captainPhotoUrl.trim() || undefined,
      };
      onUpdateDb({ ...db, teams: [...db.teams, newTeam] });
      onSuccess(`Registered "${trimmedName}". Add it to a tournament in Tournament Management to start automatic participation tracking.`);
      resetForm();
    }
  };

  const handleDelete = (team: Team) => {
    const matchCount = db.matches.filter((m) => m.teamAId === team.id || m.teamBId === team.id).length;
    if (matchCount > 0) {
      setConfirmDeleteId(null);
      return onError(
        `Safeguard: Cannot delete "${team.name}" because ${matchCount} historical match record(s) reference this team. Delete or edit those matches first.`
      );
    }
    const tourCount = db.tournaments.filter((t) => didTeamParticipateInTournament(t, team.id)).length;
    if (tourCount > 0) {
      // Remove from tournament participating lists cleanly after explicit confirmation
      onUpdateDb({
        ...db,
        teams: db.teams.filter((t) => t.id !== team.id),
        tournaments: db.tournaments.map((tour) => ({
          ...tour,
          standings: tour.standings.filter((s) => s.teamId !== team.id),
        })),
      });
    } else {
      onUpdateDb({
        ...db,
        teams: db.teams.filter((t) => t.id !== team.id),
      });
    }
    setConfirmDeleteId(null);
    if (editingId === team.id) resetForm();
    onSuccess(`Deleted team "${team.name}". Participation records and rankings recalculated.`);
  };

  return (
    <div className="space-y-8">
      {/* Add / Edit Team Form — Exact 5 fields, NO Season Joined */}
      <form
        onSubmit={handleSubmit}
        className="border border-[#3D3214] rounded-lg bg-[#111113] p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#F0D27A] flex items-center gap-2">
            {editingId ? <Edit3 className="w-4 h-4 text-[#D4AF37]" /> : <Plus className="w-4 h-4 text-[#D4AF37]" />}
            {editingId ? 'Edit Team Profile' : 'Add New Team'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs underline text-zinc-400 hover:text-white"
            >
              Cancel Editing
            </button>
          )}
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Live Crest Preview */}
          <div className="flex items-center gap-4 lg:flex-col lg:items-center lg:w-36 shrink-0 lg:border-r lg:border-[#2E2614] lg:pr-6">
            <TeamCrest
              team={{
                name: name || 'Team',
                shortCode: shortCode || 'TM',
                primaryColor,
                secondaryColor,
                logoUrl: logoUrl || undefined,
              }}
              size="xl"
            />
            <div className="text-xs text-zinc-400 lg:text-center">
              <div className="text-white font-semibold truncate max-w-[140px]">
                {name || 'Team Preview'}
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">Live crest preview</div>
            </div>
          </div>

          <div className="flex-1 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* 1. Team Name */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  1. Team Name (Official Full Name)
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Phoenix Blazers"
                  className={INPUT_CLASS}
                  required
                />
              </div>

              {/* 2. Short Name */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  2. Short Name
                </label>
                <input
                  type="text"
                  maxLength={5}
                  value={shortCode}
                  onChange={(e) => setShortCode(e.target.value.toUpperCase())}
                  placeholder="PB"
                  className={`${INPUT_CLASS} font-mono`}
                  required
                />
              </div>

              {/* 3. Colour Theme (Primary & Secondary) */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  3. Colour Theme
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center gap-1.5 h-10 px-2 bg-[#0B0B0D] border border-[#4A3B17] rounded-md">
                    <input
                      type="color"
                      aria-label="Primary team color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="w-6 h-6 bg-transparent border-0 cursor-pointer shrink-0"
                    />
                    <span className="text-[11px] text-zinc-400 truncate">Pri</span>
                  </div>
                  <div className="flex items-center gap-1.5 h-10 px-2 bg-[#0B0B0D] border border-[#4A3B17] rounded-md">
                    <input
                      type="color"
                      aria-label="Secondary team color"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="w-6 h-6 bg-transparent border-0 cursor-pointer shrink-0"
                    />
                    <span className="text-[11px] text-zinc-400 truncate">Sec</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* 4. Team Logo (Upload + optional URL) */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  4. Team Logo
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="h-10 px-3.5 text-xs font-semibold bg-[#1B1609] border border-[#5C4A1E] text-[#F0D27A] rounded-md hover:border-[#D4AF37] inline-flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload Logo
                  </button>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                  <input
                    type="text"
                    value={logoUrl.startsWith('data:') ? 'Uploaded image ready' : logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    readOnly={logoUrl.startsWith('data:')}
                    placeholder="Or paste logo image URL"
                    className={INPUT_CLASS}
                  />
                  {logoUrl && (
                    <button
                      type="button"
                      onClick={() => setLogoUrl('')}
                      className="h-10 w-10 shrink-0 inline-flex items-center justify-center rounded-md border border-[#4A3B17] text-zinc-400 hover:text-rose-400 hover:border-rose-700"
                      aria-label="Remove logo"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* 5. Others (Additional Team Info / Description) */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  5. Others (Description / Notes)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Home ground, captain, team motto, or notes"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {/* Optional Captain & Hero Portrait Fields for Premium Team Profile */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-3 border-t border-[#2E2614]">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Captain Player (Optional)
                </label>
                <select
                  value={captainId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setCaptainId(nextId);
                    if (nextId && !captainName.trim()) {
                      const p = (db.players ?? []).find((pl) => pl.id === nextId);
                      if (p) setCaptainName(p.name);
                    }
                  }}
                  className={INPUT_CLASS}
                >
                  <option value="">None linked</option>
                  {(db.players ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Captain Name (Optional)
                </label>
                <input
                  type="text"
                  value={captainName}
                  onChange={(e) => setCaptainName(e.target.value)}
                  placeholder="Displayed on Team Profile hero"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Captain Photo (Optional)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => captainPhotoInputRef.current?.click()}
                    className="h-10 px-3 text-xs font-semibold bg-[#1B1609] border border-[#5C4A1E] text-[#F0D27A] rounded-md hover:border-[#D4AF37] inline-flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload
                  </button>
                  <input
                    ref={captainPhotoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleCaptainPhotoUpload}
                    className="hidden"
                  />
                  <input
                    type="text"
                    value={captainPhotoUrl.startsWith('data:') ? 'Captain photo ready' : captainPhotoUrl}
                    onChange={(e) => setCaptainPhotoUrl(e.target.value)}
                    readOnly={captainPhotoUrl.startsWith('data:')}
                    placeholder="Or paste photo URL"
                    className={INPUT_CLASS}
                  />
                  {captainPhotoUrl && (
                    <button
                      type="button"
                      onClick={() => setCaptainPhotoUrl('')}
                      className="h-10 w-10 shrink-0 inline-flex items-center justify-center rounded-md border border-[#4A3B17] text-zinc-400 hover:text-rose-400 hover:border-rose-700"
                      aria-label="Remove captain photo"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-zinc-400">
                Season participation is detected automatically when you assign this team to a tournament.
              </p>
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-bold bg-[#D4AF37] text-black rounded-md hover:bg-[#F0D27A] transition-colors whitespace-nowrap shrink-0"
              >
                {editingId ? 'Save Team Changes' : 'Register Team'}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Registered Teams List with Automatically Generated Participation History */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-white">
          Registered Teams ({db.teams.length})
        </h3>
        {db.teams.length === 0 ? (
          <div className="border border-[#3D3214] rounded-lg p-8 text-center bg-[#0E0E10] text-sm text-zinc-400">
            No teams registered yet. Use the form above to add your first team.
          </div>
        ) : (
          <div className="space-y-3">
            {db.teams.map((team) => {
              const summary = getTeamParticipationSummary(db, team.id, 'COMBINED');
              const isExpanded = expandedTeamId === team.id;
              const matchCount = db.matches.filter(
                (m) => m.teamAId === team.id || m.teamBId === team.id
              ).length;

              return (
                <div
                  key={team.id}
                  className="border border-[#3D3214] rounded-lg bg-[#0E0E10] overflow-hidden"
                >
                  <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <TeamCrest team={team} size="lg" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="text-base font-bold text-white">{team.name}</span>
                          <span className="font-mono text-xs text-zinc-400">({team.shortCode})</span>
                          <span
                            className="inline-flex items-center gap-1 ml-1"
                            title={`Theme: ${team.primaryColor} / ${team.secondaryColor || '#D4AF37'}`}
                          >
                            <span
                              className="w-3 h-3 rounded-sm border border-zinc-600"
                              style={{ backgroundColor: team.primaryColor }}
                            />
                            <span
                              className="w-3 h-3 rounded-sm border border-zinc-600"
                              style={{ backgroundColor: team.secondaryColor || '#D4AF37' }}
                            />
                          </span>
                        </div>
                        <div className="text-xs text-zinc-400 mt-1 flex items-center gap-2 flex-wrap tabular-nums">
                          <span>
                            First Season:{' '}
                            <strong className="text-[#F0D27A] font-mono">
                              {summary.firstParticipationSeason !== null
                                ? `S-${summary.firstParticipationSeason}`
                                : 'Not yet entered'}
                            </strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            Status:{' '}
                            <strong
                              className={
                                summary.currentStatus === 'Active' || summary.currentStatus === 'Returned'
                                  ? 'text-emerald-400'
                                  : summary.currentStatus === 'Skipped'
                                    ? 'text-rose-400'
                                    : 'text-zinc-300'
                              }
                            >
                              {summary.currentStatus}
                            </strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            Adjusted Pts:{' '}
                            <strong className="text-white font-mono">
                              {formatPointsValue(summary.currentAdjustedPoints)}
                            </strong>
                          </span>
                          {team.description && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-zinc-400">{team.description}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setExpandedTeamId(isExpanded ? null : team.id)}
                        className="h-8 px-3 text-xs font-semibold border border-[#4A3B17] bg-[#15130E] text-[#F0D27A] rounded hover:border-[#D4AF37] inline-flex items-center gap-1.5 transition-colors"
                      >
                        Participation
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEdit(team)}
                        className="p-1.5 text-zinc-400 hover:text-[#F0D27A] rounded hover:bg-[#221D11]"
                        aria-label={`Edit ${team.name}`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(team.id)}
                        className="p-1.5 text-zinc-400 hover:text-rose-400 rounded hover:bg-rose-950/40"
                        aria-label={`Delete ${team.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Delete Safeguard Confirmation */}
                  {confirmDeleteId === team.id && (
                    <div className="px-5 py-3 bg-rose-950/50 border-t border-rose-800/60 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-200">
                      <span>
                        {matchCount > 0
                          ? `Cannot delete "${team.name}" — ${matchCount} historical match(es) depend on it.`
                          : `Permanently delete "${team.name}" and any tournament slots without matches?`}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        {matchCount === 0 && (
                          <button
                            type="button"
                            onClick={() => handleDelete(team)}
                            className="px-3 py-1 bg-rose-600 text-white font-semibold rounded hover:bg-rose-500"
                          >
                            Confirm Delete
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1 text-zinc-300 hover:text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Automatically Generated Participation History */}
                  {isExpanded && (
                    <div className="border-t border-[#3D3214] bg-[#0A0A0C] p-5 space-y-4">
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pb-4 border-b border-[#251F11]">
                        <div>
                          <div className="text-[11px] text-zinc-400">First Participation</div>
                          <div className="font-mono text-sm font-bold text-[#F0D27A] mt-0.5">
                            {summary.firstParticipationSeason !== null
                              ? `S-${summary.firstParticipationSeason}`
                              : '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-zinc-400">Seasons Active</div>
                          <div className="font-mono text-sm font-bold text-white tabular-nums mt-0.5">
                            {summary.seasonsParticipated}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-zinc-400">Skipped Seasons</div>
                          <div className="font-mono text-sm font-bold text-rose-400 tabular-nums mt-0.5">
                            {summary.totalSkippedSeasons}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-zinc-400">Current Status</div>
                          <div className="text-sm font-bold text-white mt-0.5">
                            {summary.currentStatus}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-zinc-400">Total Deducted</div>
                          <div className="font-mono text-sm font-bold text-rose-400 tabular-nums mt-0.5">
                            {formatSignedPoints(summary.totalPointsDeducted)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-zinc-400">Adjusted Points</div>
                          <div className="font-mono text-sm font-bold text-[#F0D27A] tabular-nums mt-0.5">
                            {formatPointsValue(summary.currentAdjustedPoints)}
                          </div>
                        </div>
                      </div>

                      {summary.rows.length === 0 ? (
                        <p className="text-xs text-zinc-400">
                          No participation history yet. Assign this team inside Tournament Management to start automatic tracking.
                        </p>
                      ) : (
                        <div className="border border-[#3D3214] rounded-md overflow-hidden bg-[#111113]">
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left min-w-[560px]">
                              <thead>
                                <tr className="bg-[#15130E] text-[#D4AF37] uppercase tracking-wider border-b border-[#3D3214]">
                                  <th className="py-2.5 px-4">Season</th>
                                  <th className="py-2.5 px-3">Status</th>
                                  <th className="py-2.5 px-3">Format</th>
                                  <th className="py-2.5 px-3 text-right">Season Earned</th>
                                  <th className="py-2.5 px-3 text-right">Skip Deduction (-20%)</th>
                                  <th className="py-2.5 px-4 text-right">Adjusted Balance</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#251F11] tabular-nums">
                                {summary.rows.map((r) => (
                                  <tr key={r.seasonNumber}>
                                    <td className="py-2.5 px-4 font-mono font-semibold text-white">
                                      {r.label}
                                    </td>
                                    <td className="py-2.5 px-3 font-semibold">
                                      <span
                                        className={
                                          r.status === 'Active'
                                            ? 'text-emerald-400'
                                            : r.status === 'Returned'
                                              ? 'text-[#F0D27A]'
                                              : 'text-rose-400'
                                        }
                                      >
                                        {r.status}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3 font-mono text-zinc-300">
                                      {r.formatLabel}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-mono text-zinc-200">
                                      {r.status === 'Skipped' ? '—' : formatSignedPoints(r.seasonEarned)}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-mono text-rose-400">
                                      {r.deduction !== 0 ? formatSignedPoints(r.deduction) : '—'}
                                    </td>
                                    <td className="py-2.5 px-4 text-right font-mono font-bold text-[#F0D27A]">
                                      {formatPointsValue(r.adjustedBalance)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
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
    </div>
  );
}

/* ============================================================================
   2. TOURNAMENTS & PARTICIPATING TEAMS MANAGER
============================================================================ */
function TournamentsManager({
  db,
  onUpdateDb,
  onSuccess,
  onError,
}: {
  db: FCCDatabase;
  onUpdateDb: (next: FCCDatabase) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const maxSeason = db.tournaments.reduce((max, t) => Math.max(max, t.seasonNumber), 0);
  const [name, setName] = useState('');
  const [seasonNumber, setSeasonNumber] = useState(maxSeason + 1);
  const [format, setFormat] = useState<TournamentFormat>('BIG');
  const [status, setStatus] = useState<TournamentStatus>('active');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>(() => db.teams.map((t) => t.id));

  const [selectedTourId, setSelectedTourId] = useState<string>(
    db.tournaments[db.tournaments.length - 1]?.id ?? ''
  );
  const [confirmCompleteId, setConfirmCompleteId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const toggleNewTourTeam = (teamId: string) => {
    setSelectedTeamIds((prev) =>
      prev.includes(teamId) ? prev.filter((id) => id !== teamId) : [...prev, teamId]
    );
  };

  const handleCreateTournament = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return onError('Tournament name is required.');
    if (!Number.isInteger(seasonNumber) || seasonNumber < 1) {
      return onError('Season number must be a positive integer (1, 2, 3, ...).');
    }
    if (selectedTeamIds.length === 0) {
      return onError('Select at least one participating team for this tournament.');
    }

    const uniqueIds = Array.from(new Set(selectedTeamIds));
    const newTour: Tournament = {
      id: generateId('t'),
      name: name.trim(),
      seasonNumber,
      format,
      status,
      startDate,
      endDate: status === 'completed' ? startDate : undefined,
      notes: notes.trim() || undefined,
      standings: uniqueIds.map((teamId) => ({
        teamId,
        participationStatus: 'participated',
      })),
    };

    onUpdateDb({ ...db, tournaments: [...db.tournaments, newTour] });
    setSelectedTourId(newTour.id);
    setName('');
    setNotes('');
    onSuccess(
      `Created "${newTour.name}" (S-${newTour.seasonNumber} ${newTour.format}) with ${uniqueIds.length} participating team(s). Participation & skipped-season penalties recalculated automatically.`
    );
  };

  const selectedTour = db.tournaments.find((t) => t.id === selectedTourId);

  const toggleExistingTeamParticipation = (tourId: string, teamId: string) => {
    const tour = db.tournaments.find((t) => t.id === tourId);
    if (!tour) return;

    const currentlyIn = didTeamParticipateInTournament(tour, teamId);
    if (currentlyIn) {
      // Safeguard: prevent removing a team if matches already exist for them in this tournament
      const playedMatches = db.matches.some(
        (m) => m.tournamentId === tourId && (m.teamAId === teamId || m.teamBId === teamId)
      );
      if (playedMatches) {
        const teamName = db.teams.find((t) => t.id === teamId)?.name ?? 'This team';
        return onError(
          `Cannot remove "${teamName}" from participating teams because match records already exist in ${tour.name}. Delete those matches first.`
        );
      }
    }

    const nextTours = db.tournaments.map((t) => {
      if (t.id !== tourId) return t;
      if (currentlyIn) {
        return {
          ...t,
          standings: t.standings.filter((s) => s.teamId !== teamId),
        };
      }
      return {
        ...t,
        standings: [
          ...t.standings.filter((s) => s.teamId !== teamId),
          { teamId, participationStatus: 'participated' as const },
        ],
      };
    });
    onUpdateDb({ ...db, tournaments: nextTours });
    onSuccess('Participating teams updated. First seasons, skipped penalties, and rankings recalculated automatically.');
  };

  const updateStandingPosition = (
    tourId: string,
    teamId: string,
    position: StandingPosition | undefined
  ) => {
    const nextTours = db.tournaments.map((t) => {
      if (t.id !== tourId) return t;
      return {
        ...t,
        standings: t.standings.map((s) =>
          s.teamId === teamId ? { ...s, participationStatus: 'participated' as const, position } : s
        ),
      };
    });
    onUpdateDb({ ...db, tournaments: nextTours });
    onSuccess('Final standing saved. Rankings and historical snapshots recalculated automatically.');
  };

  const updateTourMeta = (
    tourId: string,
    patch: Partial<Pick<Tournament, 'format' | 'seasonNumber' | 'name'>>
  ) => {
    onUpdateDb({
      ...db,
      tournaments: db.tournaments.map((t) => (t.id === tourId ? { ...t, ...patch } : t)),
    });
    onSuccess('Tournament updated. All participation records and rankings recalculated automatically.');
  };

  const moveTournamentOrder = (tourId: string, direction: 'earlier' | 'later') => {
    const ordered = [...db.tournaments].sort((a, b) => {
      if (a.seasonNumber !== b.seasonNumber) return a.seasonNumber - b.seasonNumber;
      return a.startDate.localeCompare(b.startDate);
    });
    const idx = ordered.findIndex((t) => t.id === tourId);
    if (idx < 0) return;
    const swapIdx = direction === 'earlier' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= ordered.length) return;

    const current = ordered[idx];
    const target = ordered[swapIdx];
    const swappedTours = ordered.map((t) => {
      if (t.id === current.id) {
        return {
          ...t,
          seasonNumber: target.seasonNumber,
          startDate:
            current.seasonNumber === target.seasonNumber ? target.startDate : current.startDate,
        };
      }
      if (t.id === target.id) {
        return {
          ...t,
          seasonNumber: current.seasonNumber,
          startDate:
            current.seasonNumber === target.seasonNumber ? current.startDate : target.startDate,
        };
      }
      return t;
    });
    // Swap array positions too so identical season numbers preserve exact visual order
    const arrCopy = [...swappedTours];
    const iA = arrCopy.findIndex((t) => t.id === current.id);
    const iB = arrCopy.findIndex((t) => t.id === target.id);
    [arrCopy[iA], arrCopy[iB]] = [arrCopy[iB], arrCopy[iA]];
    onUpdateDb({ ...db, tournaments: arrCopy });
    onSuccess(
      `Reordered "${current.name}" ${direction === 'earlier' ? 'earlier' : 'later'}. Skipped seasons recalculated automatically.`
    );
  };

  const setTournamentStatus = (tourId: string, nextStatus: TournamentStatus) => {
    onUpdateDb({
      ...db,
      tournaments: db.tournaments.map((t) =>
        t.id === tourId
          ? {
              ...t,
              status: nextStatus,
              endDate: nextStatus === 'completed' ? t.endDate || new Date().toISOString().slice(0, 10) : t.endDate,
            }
          : t
      ),
    });
    setConfirmCompleteId(null);
    onSuccess(
      nextStatus === 'completed'
        ? 'Tournament marked Completed. Historical season snapshot is now active.'
        : 'Tournament reopened as Active.'
    );
  };

  const handleDeleteTournament = (tourId: string) => {
    const nextTours = db.tournaments.filter((t) => t.id !== tourId);
    onUpdateDb({
      ...db,
      tournaments: nextTours,
      matches: db.matches.filter((m) => m.tournamentId !== tourId),
    });
    setConfirmDeleteId(null);
    if (selectedTourId === tourId) setSelectedTourId(nextTours[0]?.id ?? '');
    onSuccess('Tournament and its matches deleted. Participation history and rankings recalculated.');
  };

  const selectedTourParticipants = selectedTour
    ? db.teams.filter((t) => didTeamParticipateInTournament(selectedTour, t.id))
    : [];

  return (
    <div className="space-y-8">
      {/* Create Tournament Form with Official Participating Teams Selector */}
      <form
        onSubmit={handleCreateTournament}
        className="border border-[#3D3214] rounded-lg bg-[#111113] p-5 sm:p-6 space-y-5"
      >
        <h3 className="text-base font-bold text-[#F0D27A] flex items-center gap-2">
          <Plus className="w-4 h-4 text-[#D4AF37]" />
          Create Tournament & Select Participating Teams
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Tournament Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. FCC Premier Cup S-4" className={INPUT_CLASS} required />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Season # (S-N)</label>
            <input type="number" min={1} value={seasonNumber} onChange={(e) => setSeasonNumber(Number.parseInt(e.target.value, 10) || 1)} className={`${INPUT_CLASS} font-mono`} required />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Format</label>
            <select value={format} onChange={(e) => setFormat(e.target.value as TournamentFormat)} className={INPUT_CLASS}>
              <option value="BIG">BIG</option>
              <option value="MINI">MINI</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Start Date</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={INPUT_CLASS} required />
          </div>
        </div>

        {/* Official Participating Teams Checklist */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-zinc-300">
              Participating Teams ({selectedTeamIds.length} selected)
            </label>
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => setSelectedTeamIds(db.teams.map((t) => t.id))}
                className="text-[#D4AF37] hover:text-[#F0D27A] font-medium"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => setSelectedTeamIds([])}
                className="text-zinc-400 hover:text-white"
              >
                Clear
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {db.teams.map((team) => {
              const checked = selectedTeamIds.includes(team.id);
              return (
                <label
                  key={team.id}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-md border cursor-pointer transition-colors ${
                    checked
                      ? 'bg-[#1B1609] border-[#8C6F23] text-white'
                      : 'bg-[#0B0B0D] border-[#2E2614] text-zinc-400 hover:border-[#4A3B17]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleNewTourTeam(team.id)}
                    className="accent-[#D4AF37] w-4 h-4 shrink-0"
                  />
                  <TeamCrest team={team} size="sm" />
                  <span className="text-sm font-medium truncate">{team.name}</span>
                </label>
              );
            })}
          </div>
          <p className="text-[11px] text-zinc-400">
            Teams unchecked here will automatically be classified as Skipped for S-{seasonNumber} ONLY if they previously participated in an earlier season.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
            <select value={status} onChange={(e) => setStatus(e.target.value as TournamentStatus)} className="h-10 px-3 text-sm bg-[#0B0B0D] text-white border border-[#4A3B17] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D4AF37]">
              <option value="active">Active (In Progress)</option>
              <option value="completed">Completed (Creates Snapshot)</option>
            </select>
            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes" className="h-10 px-3 text-sm bg-[#0B0B0D] text-white border border-[#4A3B17] rounded-md placeholder:text-zinc-500 flex-1 min-w-[200px] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]" />
          </div>
          <button type="submit" className="px-5 py-2.5 text-sm font-bold bg-[#D4AF37] text-black rounded-md hover:bg-[#F0D27A] transition-colors whitespace-nowrap shrink-0">
            Create Tournament
          </button>
        </div>
      </form>

      {/* Edit Existing Tournament Participation & Standings */}
      {db.tournaments.length > 0 && (
        <div className="border border-[#3D3214] rounded-lg bg-[#0E0E10] overflow-hidden">
          <div className="px-5 py-4 bg-[#15130E] border-b border-[#3D3214] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs text-zinc-400">Manage Tournament:</label>
              <select
                value={selectedTourId}
                onChange={(e) => {
                  setSelectedTourId(e.target.value);
                  setConfirmCompleteId(null);
                  setConfirmDeleteId(null);
                }}
                className="h-9 px-3 text-xs font-medium bg-[#0B0B0D] text-[#F0D27A] border border-[#5C4A1E] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
              >
                {db.tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    S-{t.seasonNumber} {t.format} · {t.name} ({t.status})
                  </option>
                ))}
              </select>
            </div>

            {selectedTour && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={selectedTour.name}
                  onChange={(e) => updateTourMeta(selectedTour.id, { name: e.target.value })}
                  className="h-8 px-2.5 text-xs bg-[#0B0B0D] text-white border border-[#4A3B17] rounded w-44"
                  aria-label="Rename tournament"
                  title="Rename tournament"
                />
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <span>S-</span>
                  <input
                    type="number"
                    min={1}
                    value={selectedTour.seasonNumber}
                    onChange={(e) =>
                      updateTourMeta(selectedTour.id, {
                        seasonNumber: Math.max(1, Number.parseInt(e.target.value, 10) || 1),
                      })
                    }
                    className="w-14 h-8 px-2 text-xs font-mono bg-[#0B0B0D] text-white border border-[#4A3B17] rounded"
                    aria-label="Change tournament season"
                  />
                </div>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveTournamentOrder(selectedTour.id, 'earlier')}
                    className="h-8 w-8 inline-flex items-center justify-center rounded border border-[#4A3B17] bg-[#0B0B0D] text-zinc-300 hover:text-[#F0D27A] hover:border-[#D4AF37]"
                    title="Move earlier chronologically"
                    aria-label="Move tournament earlier"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveTournamentOrder(selectedTour.id, 'later')}
                    className="h-8 w-8 inline-flex items-center justify-center rounded border border-[#4A3B17] bg-[#0B0B0D] text-zinc-300 hover:text-[#F0D27A] hover:border-[#D4AF37]"
                    title="Move later chronologically"
                    aria-label="Move tournament later"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
                <select
                  value={selectedTour.format}
                  onChange={(e) =>
                    updateTourMeta(selectedTour.id, { format: e.target.value as TournamentFormat })
                  }
                  className="h-8 px-2.5 text-xs bg-[#0B0B0D] text-white border border-[#4A3B17] rounded"
                  aria-label="Change tournament format"
                >
                  <option value="BIG">Format: BIG</option>
                  <option value="MINI">Format: MINI</option>
                </select>

                {selectedTour.status === 'active' ? (
                  <button type="button" onClick={() => setConfirmCompleteId(selectedTour.id)} className="h-8 px-3 text-xs font-bold bg-[#D4AF37] text-black rounded hover:bg-[#F0D27A] transition-colors">
                    Mark Completed
                  </button>
                ) : (
                  <button type="button" onClick={() => setTournamentStatus(selectedTour.id, 'active')} className="h-8 px-3 text-xs font-medium bg-[#221D11] text-[#F0D27A] border border-[#4A3B17] rounded hover:bg-[#2E2716] transition-colors">
                    Reopen Active
                  </button>
                )}

                <button type="button" onClick={() => setConfirmDeleteId(selectedTour.id)} className="h-8 px-2.5 text-xs text-zinc-400 hover:text-rose-400 rounded hover:bg-rose-950/40" aria-label="Delete tournament">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {selectedTour && confirmCompleteId === selectedTour.id && (
            <div className="px-5 py-3 bg-[#241C0A] border-b border-[#5C4A1E] flex flex-wrap items-center justify-between gap-3 text-sm text-[#FCE9A8]">
              <span>
                Confirm completing <strong>{selectedTour.name}</strong> (S-{selectedTour.seasonNumber})? This publishes the <strong>After S-{selectedTour.seasonNumber}</strong> snapshot.
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button type="button" onClick={() => setTournamentStatus(selectedTour.id, 'completed')} className="px-3 py-1.5 text-xs font-bold bg-[#D4AF37] text-black rounded hover:bg-[#F0D27A]">
                  Confirm & Publish
                </button>
                <button type="button" onClick={() => setConfirmCompleteId(null)} className="px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white">
                  Cancel
                </button>
              </div>
            </div>
          )}

          {selectedTour && confirmDeleteId === selectedTour.id && (
            <div className="px-5 py-3 bg-rose-950/60 border-b border-rose-800/60 flex flex-wrap items-center justify-between gap-3 text-sm text-rose-200">
              <span>Delete <strong>{selectedTour.name}</strong> and all matches belonging to it?</span>
              <div className="flex items-center gap-2 shrink-0">
                <button type="button" onClick={() => handleDeleteTournament(selectedTour.id)} className="px-3 py-1.5 text-xs font-semibold bg-rose-600 text-white rounded hover:bg-rose-500">
                  Delete Permanently
                </button>
                <button type="button" onClick={() => setConfirmDeleteId(null)} className="px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white">
                  Cancel
                </button>
              </div>
            </div>
          )}

          {selectedTour && (
            <div className="p-5 space-y-6">
              {/* Toggle Participating Teams */}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37] mb-3">
                  Official Participating Teams ({selectedTourParticipants.length} of {db.teams.length})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {db.teams.map((team) => {
                    const participating = didTeamParticipateInTournament(selectedTour, team.id);
                    return (
                      <label
                        key={team.id}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-md border cursor-pointer transition-colors ${
                          participating
                            ? 'bg-[#1B1609] border-[#8C6F23] text-white'
                            : 'bg-[#0B0B0D] border-[#251F11] text-zinc-400 hover:border-[#4A3B17]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={participating}
                          onChange={() => toggleExistingTeamParticipation(selectedTour.id, team.id)}
                          className="accent-[#D4AF37] w-4 h-4 shrink-0"
                        />
                        <TeamCrest team={team} size="sm" />
                        <span className="text-sm font-medium truncate">{team.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Final Standings for Participating Teams */}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37] mb-3">
                  Final Standings (Participating Teams Only)
                </div>
                {selectedTourParticipants.length === 0 ? (
                  <p className="text-xs text-zinc-400">Select participating teams above to assign final standings.</p>
                ) : (
                  <div className="border border-[#3D3214] rounded-md overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left min-w-[540px]">
                        <thead>
                          <tr className="border-b border-[#3D3214] bg-[#15130E] text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                            <th className="py-3 px-4">Team</th>
                            <th className="py-3 px-3">Final Standing Position</th>
                            <th className="py-3 px-4 text-right">Standing Pts</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#251F11]">
                          {selectedTourParticipants.map((team) => {
                            const existing = selectedTour.standings.find((s) => s.teamId === team.id);
                            const pos = existing?.position ?? '';
                            const pts = existing?.position ? STANDING_POINTS_MAP[existing.position].points : null;

                            return (
                              <tr key={team.id} className="hover:bg-[#17140D]">
                                <td className="py-3 px-4">
                                  <div className="flex items-center gap-3">
                                    <TeamCrest team={team} size="sm" />
                                    <span className="font-semibold text-white whitespace-nowrap">{team.name}</span>
                                  </div>
                                </td>
                                <td className="py-3 px-3">
                                  <select
                                    value={pos}
                                    onChange={(e) =>
                                      updateStandingPosition(
                                        selectedTour.id,
                                        team.id,
                                        (e.target.value || undefined) as StandingPosition | undefined
                                      )
                                    }
                                    className="h-9 px-2.5 text-xs bg-[#0B0B0D] text-white border border-[#4A3B17] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                                  >
                                    <option value="">No Final Position Yet</option>
                                    {STANDING_OPTIONS.map((opt) => (
                                      <option key={opt} value={opt}>
                                        {STANDING_POINTS_MAP[opt].label} (
                                        {STANDING_POINTS_MAP[opt].points > 0
                                          ? `+${STANDING_POINTS_MAP[opt].points}`
                                          : STANDING_POINTS_MAP[opt].points}
                                        )
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td className="py-3 px-4 text-right font-mono text-xs font-bold tabular-nums">
                                  {pts !== null ? (
                                    <span className={pts > 0 ? 'text-emerald-400' : pts < 0 ? 'text-rose-400' : 'text-zinc-500'}>
                                      {pts > 0 ? `+${pts}` : pts}
                                    </span>
                                  ) : (
                                    <span className="text-zinc-600">—</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   3. MATCHES MANAGER
============================================================================ */
function MatchesManager({
  db,
  onUpdateDb,
  onSuccess,
  onError,
}: {
  db: FCCDatabase;
  onUpdateDb: (next: FCCDatabase) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const defaultTourId = db.tournaments[db.tournaments.length - 1]?.id ?? '';
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterTourId, setFilterTourId] = useState<string>('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [tournamentId, setTournamentId] = useState(defaultTourId);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [stage, setStage] = useState<MatchStage>('group');
  const [stageLabel, setStageLabel] = useState('');
  const [teamAId, setTeamAId] = useState(db.teams[0]?.id ?? '');
  const [teamBId, setTeamBId] = useState(db.teams[1]?.id ?? '');
  const [outcome, setOutcome] = useState<MatchOutcome>('teamA');
  const [margin, setMargin] = useState('');
  const [venue, setVenue] = useState('');

  const teamsMap = useMemo(() => new Map(db.teams.map((t) => [t.id, t])), [db.teams]);
  const tourMap = useMemo(() => new Map(db.tournaments.map((t) => [t.id, t])), [db.tournaments]);

  const activeTournament = tourMap.get(tournamentId);
  const selectableTeams = useMemo(() => {
    if (!activeTournament) return db.teams;
    const participating = db.teams.filter((t) => didTeamParticipateInTournament(activeTournament, t.id));
    return participating.length >= 2 ? participating : db.teams;
  }, [activeTournament, db.teams]);

  const resetForm = () => {
    setEditingId(null);
    setStageLabel('');
    setMargin('');
    setVenue('');
    setOutcome('teamA');
    setStage('group');
  };

  const handleEdit = (m: MatchRecord) => {
    setEditingId(m.id);
    setTournamentId(m.tournamentId);
    setDate(m.date);
    setStage(m.stage);
    setStageLabel(m.stageLabel ?? '');
    setTeamAId(m.teamAId);
    setTeamBId(m.teamBId);
    setOutcome(m.outcome);
    setMargin(m.margin ?? '');
    setVenue(m.venue ?? '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tournamentId || !tourMap.has(tournamentId)) {
      return onError('Please select a valid tournament.');
    }
    if (!date) return onError('Match date is required.');
    if (!teamAId || !teamBId) return onError('Please select both Team A and Team B.');
    if (teamAId === teamBId) return onError('Team A and Team B must be different teams.');

    const duplicate = db.matches.find((m) => {
      if (editingId && m.id === editingId) return false;
      if (m.tournamentId !== tournamentId) return false;
      if (m.date !== date) return false;
      if (m.stage !== stage) return false;
      const samePair =
        (m.teamAId === teamAId && m.teamBId === teamBId) ||
        (m.teamAId === teamBId && m.teamBId === teamAId);
      const sameLabel = (m.stageLabel ?? '').trim().toLowerCase() === stageLabel.trim().toLowerCase();
      return samePair && sameLabel;
    });

    if (duplicate) {
      return onError(
        'Duplicate match detected for this tournament, date, teams, and stage label. Change the stage label or edit the existing match.'
      );
    }

    // Keep official participating-team list synchronized if a match is added
    const nextTournaments = db.tournaments.map((t) => {
      if (t.id !== tournamentId) return t;
      const updatedStandings = [...t.standings];
      for (const tid of [teamAId, teamBId]) {
        const idx = updatedStandings.findIndex((s) => s.teamId === tid);
        if (idx === -1) {
          updatedStandings.push({ teamId: tid, participationStatus: 'participated' });
        } else if (updatedStandings[idx].participationStatus !== 'participated') {
          updatedStandings[idx] = { ...updatedStandings[idx], participationStatus: 'participated' };
        }
      }
      return { ...t, standings: updatedStandings };
    });

    if (editingId) {
      onUpdateDb({
        ...db,
        tournaments: nextTournaments,
        matches: db.matches.map((m) =>
          m.id === editingId
            ? {
                ...m,
                tournamentId,
                date,
                stage,
                stageLabel: stageLabel.trim() || undefined,
                teamAId,
                teamBId,
                outcome,
                margin: margin.trim() || undefined,
                venue: venue.trim() || undefined,
              }
            : m
        ),
      });
      onSuccess('Match updated. Rankings and historical snapshots recalculated automatically.');
      resetForm();
    } else {
      const tourMatches = db.matches.filter((m) => m.tournamentId === tournamentId);
      const maxMatchNum = tourMatches.reduce((max, m) => Math.max(max, m.matchNumber), 0);
      const newMatch: MatchRecord = {
        id: generateId('m'),
        tournamentId,
        matchNumber: maxMatchNum + 1,
        date,
        stage,
        stageLabel: stageLabel.trim() || undefined,
        teamAId,
        teamBId,
        outcome,
        margin: margin.trim() || undefined,
        venue: venue.trim() || undefined,
      };
      onUpdateDb({ ...db, tournaments: nextTournaments, matches: [...db.matches, newMatch] });
      onSuccess('Match added. BIG, MINI, and COMBINED rankings recalculated automatically.');
      resetForm();
    }
  };

  const handleDelete = (id: string) => {
    onUpdateDb({ ...db, matches: db.matches.filter((m) => m.id !== id) });
    setConfirmDeleteId(null);
    if (editingId === id) resetForm();
    onSuccess('Match deleted. All affected rankings and streaks recalculated automatically.');
  };

  const filteredMatches = useMemo(() => {
    return [...db.matches]
      .filter((m) => filterTourId === 'ALL' || m.tournamentId === filterTourId)
      .sort((a, b) => {
        const d = b.date.localeCompare(a.date);
        if (d !== 0) return d;
        return b.matchNumber - a.matchNumber;
      });
  }, [db.matches, filterTourId]);

  const teamAName = teamsMap.get(teamAId)?.name ?? 'Team A';
  const teamBName = teamsMap.get(teamBId)?.name ?? 'Team B';

  return (
    <div className="space-y-8">
      <form onSubmit={handleSubmit} className="border border-[#3D3214] rounded-lg bg-[#111113] p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#F0D27A] flex items-center gap-2">
            {editingId ? <Edit3 className="w-4 h-4 text-[#D4AF37]" /> : <Plus className="w-4 h-4 text-[#D4AF37]" />}
            {editingId ? 'Edit Match Record' : 'Add New Match'}
          </h3>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs font-medium text-zinc-400 hover:text-white underline">
              Cancel Editing
            </button>
          )}
        </div>

        {db.tournaments.length === 0 || db.teams.length < 2 ? (
          <p className="text-sm text-rose-400">
            Create at least 2 teams and 1 tournament before recording matches.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Tournament</label>
                <select value={tournamentId} onChange={(e) => setTournamentId(e.target.value)} className={INPUT_CLASS}>
                  {db.tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      S-{t.seasonNumber} {t.format} · {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Match Date</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={INPUT_CLASS} required />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Stage</label>
                <select value={stage} onChange={(e) => setStage(e.target.value as MatchStage)} className={INPUT_CLASS}>
                  <option value="group">Group Stage (+5 Win / -3 Loss)</option>
                  <option value="knockout">Knockout (+10 Win / -3 Loss)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Stage Label (Optional)</label>
                <input type="text" value={stageLabel} onChange={(e) => setStageLabel(e.target.value)} placeholder="e.g. Semi-Final 1, Final" className={INPUT_CLASS} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Team A</label>
                <select value={teamAId} onChange={(e) => setTeamAId(e.target.value)} className={INPUT_CLASS}>
                  {selectableTeams.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Team B</label>
                <select value={teamBId} onChange={(e) => setTeamBId(e.target.value)} className={INPUT_CLASS}>
                  {selectableTeams.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Result</label>
                <select value={outcome} onChange={(e) => setOutcome(e.target.value as MatchOutcome)} className={INPUT_CLASS}>
                  <option value="teamA">{teamAName} Won</option>
                  <option value="teamB">{teamBName} Won</option>
                  <option value="draw">Draw</option>
                  <option value="no_result">No Result</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Margin (Optional)</label>
                <input type="text" value={margin} onChange={(e) => setMargin(e.target.value)} placeholder="e.g. by 18 runs" className={INPUT_CLASS} />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="Venue (optional)"
                className="h-10 px-3 text-sm bg-[#0B0B0D] text-white border border-[#4A3B17] rounded-md placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] w-full sm:w-64"
              />
              <button type="submit" className="px-5 py-2.5 text-sm font-bold bg-[#D4AF37] text-black rounded-md hover:bg-[#F0D27A] transition-colors whitespace-nowrap shrink-0">
                {editingId ? 'Save Changes' : 'Add Match'}
              </button>
            </div>
          </>
        )}
      </form>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-white">Saved Match Records ({filteredMatches.length})</h3>
          <select
            value={filterTourId}
            onChange={(e) => setFilterTourId(e.target.value)}
            className="h-9 px-3 text-xs bg-[#111113] text-[#F0D27A] border border-[#4A3B17] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
          >
            <option value="ALL">All Tournaments</option>
            {db.tournaments.map((t) => (
              <option key={t.id} value={t.id}>S-{t.seasonNumber} {t.format} · {t.name}</option>
            ))}
          </select>
        </div>

        <div className="border border-[#3D3214] rounded-lg overflow-hidden bg-[#0E0E10]">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[700px]">
              <thead>
                <tr className="bg-[#15130E] text-[#D4AF37] text-xs uppercase tracking-wider border-b border-[#3D3214]">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-3">Tournament</th>
                  <th className="py-3 px-3">Matchup</th>
                  <th className="py-3 px-3">Stage</th>
                  <th className="py-3 px-3">Result</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#251F11]">
                {filteredMatches.map((m) => {
                  const tour = tourMap.get(m.tournamentId);
                  const teamA = teamsMap.get(m.teamAId);
                  const teamB = teamsMap.get(m.teamBId);
                  const resultLabel =
                    m.outcome === 'teamA'
                      ? `${teamA?.shortCode ?? 'A'} Won`
                      : m.outcome === 'teamB'
                        ? `${teamB?.shortCode ?? 'B'} Won`
                        : m.outcome === 'draw'
                          ? 'Draw'
                          : 'No Result';

                  return (
                    <tr key={m.id} className="hover:bg-[#17140D]">
                      <td className="py-3 px-4 font-mono text-xs text-zinc-400 whitespace-nowrap">{m.date}</td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-white text-xs">{tour?.name ?? 'Unknown'}</div>
                        <div className="text-[11px] text-zinc-400">S-{tour?.seasonNumber} · {tour?.format}</div>
                      </td>
                      <td className="py-3 px-3 text-xs text-white font-medium">
                        {teamA?.name ?? '?'} <span className="text-zinc-500">vs</span> {teamB?.name ?? '?'}
                      </td>
                      <td className="py-3 px-3 text-xs text-zinc-300 capitalize">
                        {m.stage}{m.stageLabel ? ` · ${m.stageLabel}` : ''}
                      </td>
                      <td className="py-3 px-3 text-xs font-mono font-semibold text-[#F0D27A]">{resultLabel}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {confirmDeleteId === m.id ? (
                          <span className="inline-flex items-center gap-2 text-xs">
                            <button type="button" onClick={() => handleDelete(m.id)} className="px-2.5 py-1 bg-rose-600 text-white rounded font-medium hover:bg-rose-500">
                              Confirm
                            </button>
                            <button type="button" onClick={() => setConfirmDeleteId(null)} className="px-2 py-1 text-zinc-400 hover:text-white">
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-2">
                            <button type="button" onClick={() => handleEdit(m)} className="p-1.5 text-zinc-400 hover:text-[#F0D27A] rounded hover:bg-[#221D11]" aria-label="Edit match">
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button type="button" onClick={() => setConfirmDeleteId(m.id)} className="p-1.5 text-zinc-400 hover:text-rose-400 rounded hover:bg-rose-950/50" aria-label="Delete match">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   4. DATA & BACKUP MANAGER
============================================================================ */
function DataBackupManager({
  db,
  onUpdateDb,
  onSuccess,
  onError,
  onPinStateChange,
}: {
  db: FCCDatabase;
  onUpdateDb: (next: FCCDatabase) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
  onPinStateChange?: () => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [pinDraft, setPinDraft] = useState('');
  const [pinExists, setPinExists] = useState(() => hasConfiguredPin());

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinDraft.trim();
    if (cleaned.length < 4) {
      return onError('Admin PIN must be at least 4 characters or digits.');
    }
    await setAdminPin(cleaned);
    setPinDraft('');
    setPinExists(true);
    onPinStateChange?.();
    onSuccess('Admin PIN saved locally. Data Entry and Admin Panel are now PIN-protected.');
  };

  const handleRemovePin = () => {
    clearAdminPin();
    setPinExists(false);
    onPinStateChange?.();
    onSuccess('Admin PIN removed. Data Entry and Admin Panel are now unlocked.');
  };

  const handleExport = () => {
    const json = exportDatabaseJson(db);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fcc-ranking-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onSuccess('Backup JSON exported successfully.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseAndValidateImportJson(text);
      if (result.ok) {
        onUpdateDb(result.database);
        onSuccess('Backup imported and all rankings recalculated.');
      } else {
        onError(result.error);
      }
    } catch {
      onError('Could not read the selected file.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="border border-[#3D3214] rounded-lg p-6 bg-[#111113] space-y-4">
        <h3 className="text-base font-bold text-[#F0D27A]">Export & Import Database</h3>
        <p className="text-sm text-zinc-400">
          All data persists automatically in browser storage across refreshes. Export a JSON backup anytime to transfer or safeguard records.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <button type="button" onClick={handleExport} className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold bg-[#D4AF37] text-black rounded-md hover:bg-[#F0D27A] transition-colors">
            <Download className="w-4 h-4" />
            Export JSON Backup
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold border border-[#5C4A1E] bg-[#0B0B0D] text-[#F0D27A] rounded-md hover:border-[#D4AF37] transition-colors">
            <Upload className="w-4 h-4" />
            Import JSON Backup
          </button>
          <input ref={fileRef} type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
        </div>
      </div>

      <div className="border border-[#3D3214] rounded-lg p-6 bg-[#111113] space-y-4">
        <h3 className="text-base font-bold text-[#F0D27A]">Reset / Sample Seasons</h3>
        <p className="text-sm text-zinc-400">
          Restore the default multi-season FCC dataset (S-1 to S-3 across BIG & MINI) or wipe all records to enter your own seasons from scratch.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              onUpdateDb(resetToSampleDatabase());
              setConfirmClear(false);
              onSuccess('Restored sample S-1 through S-3 dataset.');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold border border-[#5C4A1E] bg-[#0B0B0D] text-white rounded-md hover:border-[#D4AF37] transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Restore Sample Data
          </button>
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-rose-300 border border-rose-800/70 bg-rose-950/40 rounded-md hover:bg-rose-950/70 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Clear All Data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onUpdateDb(createEmptyDatabase());
                  setConfirmClear(false);
                  onSuccess('All records cleared.');
                }}
                className="px-3.5 py-2 text-xs font-semibold bg-rose-600 text-white rounded-md hover:bg-rose-500"
              >
                Confirm Clear
              </button>
              <button type="button" onClick={() => setConfirmClear(false)} className="px-2.5 py-2 text-xs text-zinc-400 hover:text-white">
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Admin PIN Protection Card */}
      <div className="md:col-span-2 border border-[#3D3214] rounded-lg p-6 bg-[#111113] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#F0D27A] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#D4AF37]" />
              Admin PIN Protection (Local Browser Lock)
            </h3>
            <p className="text-sm text-zinc-400 mt-1">
              {pinExists
                ? 'A local admin PIN is active and protects Data Entry and the Admin Panel. You can change or remove it below.'
                : 'Set a PIN (4+ characters) to lock Data Entry and the Admin Panel against accidental edits.'}
            </p>
          </div>
          {pinExists && (
            <button
              type="button"
              onClick={handleRemovePin}
              className="px-3.5 py-2 text-xs font-semibold text-rose-300 border border-rose-800/70 bg-rose-950/40 rounded-md hover:bg-rose-950/70 transition-colors"
            >
              Remove PIN
            </button>
          )}
        </div>
        <form onSubmit={handleSavePin} className="flex flex-wrap items-center gap-3">
          <input
            type="password"
            value={pinDraft}
            onChange={(e) => setPinDraft(e.target.value)}
            placeholder={pinExists ? 'Enter new PIN (4+ chars)' : 'Create admin PIN (4+ chars)'}
            className={`${INPUT_CLASS} sm:w-64`}
          />
          <button
            type="submit"
            className="px-4 py-2 h-10 text-xs font-bold uppercase tracking-wider bg-[#D4AF37] text-black rounded-md hover:bg-[#F0D27A] transition-colors"
          >
            {pinExists ? 'Update PIN' : 'Enable PIN Lock'}
          </button>
        </form>
      </div>
    </div>
  );
}
