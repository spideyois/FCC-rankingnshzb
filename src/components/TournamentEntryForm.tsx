import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  calculateTournamentEntryBreakdown,
  formatRating,
  formatSignedPoints,
} from '../engine/rankingEngine';
import { generateId, getNextEntryOrder } from '../storage/fccStorage';
import {
  FCCDatabase,
  FINAL_STANDING_OPTIONS,
  FinalStandingOption,
  QualificationStatus,
  Team,
  Tournament,
  TournamentEntryData,
  TournamentFormat,
} from '../types/fcc';
import { TeamCrest } from './TeamCrest';

interface TournamentEntryFormProps {
  db: FCCDatabase;
  onUpdateDb: (nextDb: FCCDatabase) => void;
  onSuccess?: (msg: string) => void;
  onError?: (msg: string) => void;
}

const INPUT_CLASS =
  'w-full h-10 px-3 text-sm bg-[#0B0B0D] text-white border border-[#4A3B17] rounded-md placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]';

function toNonNegInt(val: string): number {
  const n = Number.parseInt(val, 10);
  if (Number.isNaN(n) || n < 0) return 0;
  return n;
}

export function TournamentEntryForm({
  db,
  onUpdateDb,
  onSuccess,
  onError,
}: TournamentEntryFormProps) {
  // Local feedback if used standalone outside AdminPanel
  const [localBanner, setLocalBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const notifySuccess = (msg: string) => {
    if (onSuccess) onSuccess(msg);
    else setLocalBanner({ type: 'success', message: msg });
  };
  const notifyError = (msg: string) => {
    if (onError) onError(msg);
    else setLocalBanner({ type: 'error', message: msg });
  };

  // Tournament / Season selection or inline creation
  const [creatingNewSeason, setCreatingNewSeason] = useState(db.tournaments.length === 0);
  const [tournamentId, setTournamentId] = useState<string>(
    db.tournaments[db.tournaments.length - 1]?.id ?? ''
  );
  const nextSeasonNum = db.tournaments.reduce((max, t) => Math.max(max, t.seasonNumber), 0) + 1;
  const [newSeasonName, setNewSeasonName] = useState('');
  const [newSeasonNumber, setNewSeasonNumber] = useState(nextSeasonNum);
  const [newSeasonFormat, setNewSeasonFormat] = useState<TournamentFormat>('BIG');

  // Team selection or quick inline add
  const [addingNewTeam, setAddingNewTeam] = useState(db.teams.length === 0);
  const [teamId, setTeamId] = useState<string>(db.teams[0]?.id ?? '');
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamShort, setNewTeamShort] = useState('');
  const [newTeamColor, setNewTeamColor] = useState('#18181B');

  // 1. Final Standings Points
  const [finalStanding, setFinalStanding] = useState<FinalStandingOption>('champion');
  const [isUndefeated, setIsUndefeated] = useState<boolean>(false);
  const [qualificationStatus, setQualificationStatus] =
    useState<QualificationStatus>('qualified');

  // 2. Match Results Points
  const [grpWin, setGrpWin] = useState<number>(0);
  const [knockoutWin, setKnockoutWin] = useState<number>(0);
  const [grpLose, setGrpLose] = useState<number>(0);
  const [knockoutLose, setKnockoutLose] = useState<number>(0);
  const [draw, setDraw] = useState<number>(0);

  // 3. Streaks & Bonuses
  const [streak3Win, setStreak3Win] = useState<number>(0);
  const [streak3Lose, setStreak3Lose] = useState<number>(0);
  const [noWinEliminated, setNoWinEliminated] = useState<boolean>(false);

  // Editing indicator
  const [editingKey, setEditingKey] = useState<{ tournamentId: string; teamId: string } | null>(
    null
  );
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<{
    tournamentId: string;
    teamId: string;
  } | null>(null);

  // Live Point Preview calculation
  const preview = useMemo(
    () =>
      calculateTournamentEntryBreakdown({
        finalStanding,
        isUndefeated: finalStanding === 'champion' ? isUndefeated : false,
        qualificationStatus,
        grpWin,
        knockoutWin,
        grpLose,
        knockoutLose,
        draw,
        streak3Win,
        streak3Lose,
        noWinEliminated,
      }),
    [
      finalStanding,
      isUndefeated,
      qualificationStatus,
      grpWin,
      knockoutWin,
      grpLose,
      knockoutLose,
      draw,
      streak3Win,
      streak3Lose,
      noWinEliminated,
    ]
  );

  // List all existing manual tournament entries sorted newest season first
  const existingEntries = useMemo(() => {
    const teamsMap = new Map(db.teams.map((t) => [t.id, t]));
    const list: {
      tournament: Tournament;
      team: Team;
      entry: TournamentEntryData;
      breakdown: ReturnType<typeof calculateTournamentEntryBreakdown>;
    }[] = [];

    for (const tour of db.tournaments) {
      for (const st of tour.standings) {
        if (!st.manualEntry) continue;
        const team = teamsMap.get(st.teamId);
        if (!team) continue;
        list.push({
          tournament: tour,
          team,
          entry: st.manualEntry,
          breakdown: calculateTournamentEntryBreakdown(st.manualEntry),
        });
      }
    }

    return list.sort((a, b) => {
      if (b.tournament.seasonNumber !== a.tournament.seasonNumber) {
        return b.tournament.seasonNumber - a.tournament.seasonNumber;
      }
      return a.team.name.localeCompare(b.team.name);
    });
  }, [db.tournaments, db.teams]);

  const resetEntryInputs = () => {
    setFinalStanding('champion');
    setIsUndefeated(false);
    setQualificationStatus('qualified');
    setGrpWin(0);
    setKnockoutWin(0);
    setGrpLose(0);
    setKnockoutLose(0);
    setDraw(0);
    setStreak3Win(0);
    setStreak3Lose(0);
    setNoWinEliminated(false);
    setEditingKey(null);
  };

  const handleLoadEdit = (
    tourId: string,
    tId: string,
    entry: TournamentEntryData
  ) => {
    setCreatingNewSeason(false);
    setAddingNewTeam(false);
    setTournamentId(tourId);
    setTeamId(tId);
    setFinalStanding(entry.finalStanding);
    setIsUndefeated(entry.finalStanding === 'champion' && entry.isUndefeated);
    setQualificationStatus(entry.qualificationStatus);
    setGrpWin(entry.grpWin);
    setKnockoutWin(entry.knockoutWin);
    setGrpLose(entry.grpLose);
    setKnockoutLose(entry.knockoutLose);
    setDraw(entry.draw);
    setStreak3Win(entry.streak3Win);
    setStreak3Lose(entry.streak3Lose);
    setNoWinEliminated(entry.noWinEliminated);
    setEditingKey({ tournamentId: tourId, teamId: tId });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickAddTeam = () => {
    const trimmed = newTeamName.trim();
    const short = (newTeamShort.trim() || trimmed.slice(0, 2)).toUpperCase().slice(0, 5);
    if (!trimmed) return notifyError('Enter a Team Name to add a new team.');
    if (db.teams.some((t) => t.name.toLowerCase() === trimmed.toLowerCase())) {
      return notifyError(`Team "${trimmed}" already exists.`);
    }
    const created: Team = {
      id: generateId('team'),
      name: trimmed,
      shortCode: short,
      primaryColor: newTeamColor,
      secondaryColor: '#D4AF37',
    };
    onUpdateDb({ ...db, teams: [...db.teams, created] });
    setTeamId(created.id);
    setNewTeamName('');
    setNewTeamShort('');
    setAddingNewTeam(false);
    notifySuccess(`Added team "${created.name}".`);
  };

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    let targetTournamentId = tournamentId;
    let nextTournaments = [...db.tournaments];
    let targetTeamId = teamId;
    let nextTeams = [...db.teams];

    // Inline create team if toggled open and filled
    if (addingNewTeam) {
      const trimmed = newTeamName.trim();
      if (!trimmed) return notifyError('Please enter a Team Name.');
      if (nextTeams.some((t) => t.name.toLowerCase() === trimmed.toLowerCase())) {
        return notifyError(`Team "${trimmed}" already exists.`);
      }
      const createdTeam: Team = {
        id: generateId('team'),
        name: trimmed,
        shortCode: (newTeamShort.trim() || trimmed.slice(0, 2)).toUpperCase().slice(0, 5),
        primaryColor: newTeamColor,
        secondaryColor: '#D4AF37',
      };
      nextTeams.push(createdTeam);
      targetTeamId = createdTeam.id;
      setTeamId(createdTeam.id);
      setNewTeamName('');
      setNewTeamShort('');
      setAddingNewTeam(false);
    }

    if (!targetTeamId || !nextTeams.some((t) => t.id === targetTeamId)) {
      return notifyError('Please select or create a valid team.');
    }

    // Inline create new season/tournament if selected
    if (creatingNewSeason) {
      const trimmedName = newSeasonName.trim();
      if (!trimmedName) return notifyError('Please enter a Tournament / Season name.');
      if (!Number.isInteger(newSeasonNumber) || newSeasonNumber < 1) {
        return notifyError('Season number must be a positive integer.');
      }
      const createdTour: Tournament = {
        id: generateId('t'),
        name: trimmedName,
        seasonNumber: newSeasonNumber,
        format: newSeasonFormat,
        status: 'completed',
        startDate: new Date().toISOString().slice(0, 10),
        endDate: new Date().toISOString().slice(0, 10),
        standings: [],
      };
      nextTournaments.push(createdTour);
      targetTournamentId = createdTour.id;
      setTournamentId(createdTour.id);
      setNewSeasonName('');
      setNewSeasonNumber(newSeasonNumber + 1);
      setCreatingNewSeason(false);
    }

    if (!targetTournamentId || !nextTournaments.some((t) => t.id === targetTournamentId)) {
      return notifyError('Please select or create a valid Tournament / Season.');
    }

    let entryOrder: number;
    if (editingKey) {
      const existingTour = db.tournaments.find((t) => t.id === editingKey.tournamentId);
      const existingStanding = existingTour?.standings.find((s) => s.teamId === editingKey.teamId);
      const existingOrder = existingStanding?.manualEntry?.entryOrder;
      entryOrder =
        typeof existingOrder === 'number' && Number.isFinite(existingOrder)
          ? existingOrder
          : getNextEntryOrder(db);
    } else {
      entryOrder = getNextEntryOrder(db);
    }

    const entryData: TournamentEntryData = {
      finalStanding,
      isUndefeated: finalStanding === 'champion' ? isUndefeated : false,
      qualificationStatus,
      grpWin,
      knockoutWin,
      grpLose,
      knockoutLose,
      draw,
      streak3Win,
      streak3Lose,
      noWinEliminated,
      entryOrder,
      updatedAt: new Date().toISOString(),
    };

    nextTournaments = nextTournaments.map((t) => {
      let standings = t.standings;
      if (
        editingKey &&
        t.id === editingKey.tournamentId &&
        (editingKey.tournamentId !== targetTournamentId || editingKey.teamId !== targetTeamId)
      ) {
        standings = standings.filter((s) => s.teamId !== editingKey.teamId);
      }
      if (t.id !== targetTournamentId) {
        return standings === t.standings ? t : { ...t, standings };
      }
      const existingIdx = standings.findIndex((s) => s.teamId === targetTeamId);
      const updatedStanding = {
        teamId: targetTeamId,
        participationStatus: 'participated' as const,
        position: entryData.finalStanding,
        qualificationStatus: entryData.qualificationStatus,
        manualEntry: entryData,
      };
      if (existingIdx >= 0) {
        const copy = [...standings];
        copy[existingIdx] = updatedStanding;
        return { ...t, standings: copy };
      }
      return { ...t, standings: [...standings, updatedStanding] };
    });

    // Clear individual match records only if conflicting? No — branch A in engine takes precedence for this team in this tournament, preserving original records safely.
    onUpdateDb({ ...db, teams: nextTeams, tournaments: nextTournaments });

    const teamName = nextTeams.find((t) => t.id === targetTeamId)?.name ?? 'Team';
    const tourName = nextTournaments.find((t) => t.id === targetTournamentId)?.name ?? 'Season';
    notifySuccess(
      `${editingKey ? 'Updated' : 'Saved'} entry for ${teamName} in ${tourName} (${formatSignedPoints(preview.totalPoints)} pts / ${preview.totalMatches} matches). Leaderboard recalculated automatically.`
    );
    resetEntryInputs();
  };

  const handleDeleteEntry = (tourId: string, tId: string) => {
    const nextTournaments = db.tournaments.map((t) => {
      if (t.id !== tourId) return t;
      return {
        ...t,
        standings: t.standings.filter((s) => s.teamId !== tId),
      };
    });
    onUpdateDb({ ...db, tournaments: nextTournaments });
    setConfirmDeleteKey(null);
    if (editingKey?.tournamentId === tourId && editingKey?.teamId === tId) {
      resetEntryInputs();
    }
    notifySuccess('Tournament entry deleted. Skipped-season deductions and rankings recalculated.');
  };

  return (
    <div className="space-y-8">
      {localBanner && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-md border text-sm ${
            localBanner.type === 'success'
              ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-200'
              : 'bg-rose-950/60 border-rose-700/60 text-rose-200'
          }`}
          role="status"
        >
          <div className="flex items-center gap-2">
            {localBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{localBanner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setLocalBanner(null)}
            className="text-xs font-medium underline opacity-80 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      <form
        onSubmit={handleSaveEntry}
        className="border border-[#4A3B17] rounded-lg bg-[#0E0E10] overflow-hidden"
      >
        {/* Form Header */}
        <div className="px-6 py-4 bg-[#15130E] border-b border-[#3D3214] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight text-[#F0D27A]">
              {editingKey ? 'Edit Tournament Entry' : 'Tournament Data Entry'}
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Missing future seasons after a team joins are detected automatically as Skipped Seasons (-20%).
            </p>
          </div>
          {editingKey && (
            <button
              type="button"
              onClick={resetEntryInputs}
              className="text-xs font-semibold text-zinc-300 hover:text-[#F0D27A] underline"
            >
              Cancel Editing
            </button>
          )}
        </div>

        <div className="p-6 space-y-8">
          {/* Tournament / Season & Team Selection */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-6 border-b border-[#251F11]">
            {/* Season / Tournament Selector */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                  Tournament / Season
                </label>
                <button
                  type="button"
                  onClick={() => setCreatingNewSeason((v) => !v)}
                  className="text-xs font-semibold text-[#F0D27A] hover:underline"
                >
                  {creatingNewSeason ? 'Choose Existing' : '+ New Season'}
                </button>
              </div>
              {creatingNewSeason ? (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <input
                    type="text"
                    value={newSeasonName}
                    onChange={(e) => setNewSeasonName(e.target.value)}
                    placeholder="e.g. FCC Cup S-4"
                    className={`${INPUT_CLASS} sm:col-span-2`}
                    required
                  />
                  <input
                    type="number"
                    min={1}
                    value={newSeasonNumber}
                    onChange={(e) => setNewSeasonNumber(Math.max(1, toNonNegInt(e.target.value)))}
                    placeholder="S-#"
                    className={`${INPUT_CLASS} font-mono`}
                    aria-label="Season Number"
                    required
                  />
                  <select
                    value={newSeasonFormat}
                    onChange={(e) => setNewSeasonFormat(e.target.value as TournamentFormat)}
                    className={INPUT_CLASS}
                    aria-label="Tournament Format"
                  >
                    <option value="BIG">BIG</option>
                    <option value="MINI">MINI</option>
                  </select>
                </div>
              ) : (
                <select
                  value={tournamentId}
                  onChange={(e) => setTournamentId(e.target.value)}
                  className={INPUT_CLASS}
                  aria-label="Select Tournament or Season"
                >
                  {db.tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      S-{t.seasonNumber} {t.format} · {t.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Team Selector */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                  Team
                </label>
                <button
                  type="button"
                  onClick={() => setAddingNewTeam((v) => !v)}
                  className="text-xs font-semibold text-[#F0D27A] hover:underline"
                >
                  {addingNewTeam ? 'Choose Existing' : '+ Add New Team'}
                </button>
              </div>
              {addingNewTeam ? (
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <input
                    type="text"
                    value={newTeamName}
                    onChange={(e) => setNewTeamName(e.target.value)}
                    placeholder="Team Name"
                    className={`${INPUT_CLASS} flex-1 min-w-[140px]`}
                  />
                  <input
                    type="text"
                    maxLength={5}
                    value={newTeamShort}
                    onChange={(e) => setNewTeamShort(e.target.value.toUpperCase())}
                    placeholder="Code"
                    className={`${INPUT_CLASS} w-20 font-mono`}
                  />
                  <input
                    type="color"
                    value={newTeamColor}
                    onChange={(e) => setNewTeamColor(e.target.value)}
                    className="h-10 w-10 p-1 bg-[#0B0B0D] border border-[#4A3B17] rounded-md cursor-pointer shrink-0"
                    aria-label="Team color"
                  />
                  <button
                    type="button"
                    onClick={handleQuickAddTeam}
                    className="h-10 px-3 text-xs font-bold bg-[#1B1609] border border-[#5C4A1E] text-[#F0D27A] rounded-md hover:border-[#D4AF37] shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <select
                    value={teamId}
                    onChange={(e) => setTeamId(e.target.value)}
                    className={`${INPUT_CLASS} flex-1 min-w-0`}
                    aria-label="Select Team"
                  >
                    {db.teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.shortCode})
                      </option>
                    ))}
                  </select>
                  {(() => {
                    const selectedTeam = db.teams.find((t) => t.id === teamId);
                    if (!selectedTeam) return null;
                    return (
                      <input
                        type="color"
                        value={selectedTeam.primaryColor || '#D4AF37'}
                        onChange={(e) => {
                          const nextColor = e.target.value;
                          onUpdateDb({
                            ...db,
                            teams: db.teams.map((t) =>
                              t.id === selectedTeam.id ? { ...t, primaryColor: nextColor } : t
                            ),
                          });
                        }}
                        className="h-10 w-10 p-1 bg-[#0B0B0D] border border-[#4A3B17] rounded-md cursor-pointer shrink-0"
                        title={`Team Theme Color for ${selectedTeam.name}`}
                        aria-label={`Team Theme Color for ${selectedTeam.name}`}
                      />
                    );
                  })()}
                </div>
              )}
            </div>
          </div>

          {/* 1. Final Standings Points */}
          <fieldset className="space-y-4">
            <legend className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <span className="text-[#D4AF37] font-mono">01</span>
              Final Standings Points
            </legend>

            {/* First Button / Selector: Final Standing */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-zinc-400">Final Standing</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {FINAL_STANDING_OPTIONS.map((opt) => {
                  const active = finalStanding === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setFinalStanding(opt.value);
                        if (opt.value !== 'champion') setIsUndefeated(false);
                      }}
                      className={`px-3.5 py-2.5 rounded-md border text-left transition-colors ${
                        active
                          ? 'bg-[#D4AF37] border-[#F0D27A] text-black'
                          : 'bg-[#111113] border-[#3D3214] text-zinc-200 hover:border-[#8C6F23]'
                      }`}
                    >
                      <div className="text-xs sm:text-sm font-bold leading-snug">
                        {opt.label}
                      </div>
                      <div
                        className={`font-mono text-[11px] font-semibold tabular-nums mt-0.5 ${
                          active
                            ? 'text-black/80'
                            : opt.points > 0
                              ? 'text-emerald-400'
                              : opt.points < 0
                                ? 'text-rose-400'
                                : 'text-zinc-400'
                        }`}
                      >
                        {formatSignedPoints(opt.points)} pts
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Conditional nested toggle shown ONLY when Champion is selected */}
            {finalStanding === 'champion' && (
              <div className="p-4 rounded-md bg-[#1A1508] border border-[#6E561C] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[#F0D27A]">
                    Champion Bonus Option
                  </div>
                  <div className="text-[11px] text-zinc-300">
                    Select whether the champion completed the tournament undefeated.
                  </div>
                </div>
                <div className="inline-flex items-center p-1 bg-[#0B0B0D] border border-[#4A3B17] rounded-md">
                  <button
                    type="button"
                    onClick={() => setIsUndefeated(true)}
                    className={`px-3.5 py-1.5 text-xs font-bold rounded transition-colors ${
                      isUndefeated
                        ? 'bg-[#D4AF37] text-black'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    Undefeated (+10 pts)
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsUndefeated(false)}
                    className={`px-3.5 py-1.5 text-xs font-bold rounded transition-colors ${
                      !isUndefeated
                        ? 'bg-zinc-700 text-white'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    Not Undefeated (+0 pts)
                  </button>
                </div>
              </div>
            )}

            {/* Second Independent Button / Toggle: Qualification Status */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-zinc-300">Qualification Status</div>
                <div className="text-[11px] text-zinc-500">
                  Independent from Final Standing — both point values stack when applicable.
                </div>
              </div>
              <div className="inline-flex items-center p-1 bg-[#111113] border border-[#3D3214] rounded-md">
                <button
                  type="button"
                  onClick={() => setQualificationStatus('qualified')}
                  className={`px-4 py-1.5 text-xs font-bold rounded transition-colors ${
                    qualificationStatus === 'qualified'
                      ? 'bg-emerald-600 text-white'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  Qualified (0 pts)
                </button>
                <button
                  type="button"
                  onClick={() => setQualificationStatus('did_not_qualify')}
                  className={`px-4 py-1.5 text-xs font-bold rounded transition-colors ${
                    qualificationStatus === 'did_not_qualify'
                      ? 'bg-rose-600 text-white'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  Didn't qualify (-5 pts)
                </button>
              </div>
            </div>
          </fieldset>

          {/* 2. Match Results Points */}
          <fieldset className="space-y-4 pt-6 border-t border-[#251F11]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <legend className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <span className="text-[#D4AF37] font-mono">02</span>
                Match Results Points
              </legend>
              <div className="text-xs text-zinc-400">
                Total Matches:{' '}
                <span className="font-mono text-sm font-bold text-[#F0D27A] tabular-nums ml-1">
                  {preview.totalMatches}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
              <NumericField label="Grp Win" hint="+5 pts each" value={grpWin} onChange={setGrpWin} />
              <NumericField
                label="Knockout win"
                hint="+10 pts each"
                value={knockoutWin}
                onChange={setKnockoutWin}
              />
              <NumericField label="Grp lose" hint="-3 pts each" value={grpLose} onChange={setGrpLose} />
              <NumericField
                label="Knockout lose"
                hint="-3 pts each"
                value={knockoutLose}
                onChange={setKnockoutLose}
              />
              <NumericField label="Draw" hint="0 pts each" value={draw} onChange={setDraw} />
              <div>
                <label className="block text-xs font-semibold text-[#D4AF37] mb-1">
                  Total Matches
                </label>
                <div className="text-[11px] text-zinc-500 mb-1.5">Auto sum</div>
                <input
                  type="text"
                  readOnly
                  value={String(preview.totalMatches)}
                  className="w-full h-10 px-3 text-sm font-mono font-bold bg-[#18150C] text-[#F0D27A] border border-[#6E561C] rounded-md tabular-nums cursor-default"
                />
              </div>
            </div>
          </fieldset>

          {/* 3. Streaks & Bonuses */}
          <fieldset className="space-y-4 pt-6 border-t border-[#251F11]">
            <legend className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <span className="text-[#D4AF37] font-mono">03</span>
              Streaks & Bonuses
            </legend>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <NumericField
                label="3 win in a row"
                hint="+3 pts each"
                value={streak3Win}
                onChange={setStreak3Win}
              />
              <NumericField
                label="3 lose in a row"
                hint="-3 pts each"
                value={streak3Lose}
                onChange={setStreak3Lose}
              />
              <label
                className={`h-12 px-4 rounded-md border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                  noWinEliminated
                    ? 'bg-rose-950/50 border-rose-600 text-white'
                    : 'bg-[#111113] border-[#3D3214] text-zinc-200 hover:border-[#8C6F23]'
                }`}
              >
                <span className="flex items-center gap-2.5 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={noWinEliminated}
                    onChange={(e) => setNoWinEliminated(e.target.checked)}
                    className="accent-rose-500 w-4 h-4 shrink-0"
                  />
                  No Win (eliminated)
                </span>
                <span className="font-mono text-xs font-bold text-rose-400 tabular-nums shrink-0">
                  -10 pts
                </span>
              </label>
            </div>
          </fieldset>

          {/* Live Point Preview Card + Save Action */}
          <div className="rounded-lg border border-[#6E561C] bg-[#14110A] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3D3214] pb-3">
              <div className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                Live Point Preview
              </div>
              <div className="text-xs text-zinc-400 tabular-nums">
                Tournament Rating:{' '}
                <strong className="font-mono text-[#F0D27A] text-sm">
                  {formatRating(preview.averageRating)}
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 tabular-nums">
              <div>
                <div className="text-[11px] text-zinc-400">Standings + Qual</div>
                <div className="font-mono text-base font-bold text-white mt-0.5">
                  {formatSignedPoints(preview.finalStandingSubtotal)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400">Match Results</div>
                <div className="font-mono text-base font-bold text-white mt-0.5">
                  {formatSignedPoints(preview.matchPoints)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400">Streaks & Bonuses</div>
                <div className="font-mono text-base font-bold text-white mt-0.5">
                  {formatSignedPoints(preview.streaksAndBonuses)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#D4AF37]">Entry Total</div>
                <div
                  className={`font-mono text-2xl font-extrabold leading-none mt-0.5 ${
                    preview.totalPoints > 0
                      ? 'text-emerald-400'
                      : preview.totalPoints < 0
                        ? 'text-rose-400'
                        : 'text-white'
                  }`}
                >
                  {formatSignedPoints(preview.totalPoints)} pts
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-xs text-zinc-400 tabular-nums">
                {preview.totalMatches} total matches ({preview.won}W · {preview.lost}L · {preview.draw}D)
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={resetEntryInputs}
                  className="px-4 py-2 text-xs font-semibold border border-[#4A3B17] text-zinc-300 rounded-md hover:text-white hover:border-[#8C6F23] transition-colors"
                >
                  Reset Form
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 text-sm font-bold bg-[#D4AF37] text-black rounded-md hover:bg-[#F0D27A] transition-colors whitespace-nowrap shrink-0"
                >
                  {editingKey ? 'Update Entry' : 'Save Entry'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>

      {/* Saved Direct Tournament Entries Table */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-white">
          Saved Tournament Data Entries ({existingEntries.length})
        </h3>
        {existingEntries.length === 0 ? (
          <div className="border border-[#3D3214] rounded-lg p-8 text-center bg-[#0E0E10] text-sm text-zinc-400">
            No direct form entries saved yet. Fill out the form above and click Save Entry — existing match-by-match tournaments also remain active in the ranking table.
          </div>
        ) : (
          <div className="border border-[#3D3214] rounded-lg overflow-hidden bg-[#0E0E10]">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left min-w-[760px]">
                <thead>
                  <tr className="bg-[#15130E] text-[#D4AF37] text-xs uppercase tracking-wider border-b border-[#3D3214]">
                    <th className="py-3 px-4">Season</th>
                    <th className="py-3 px-3">Team</th>
                    <th className="py-3 px-3">Standing</th>
                    <th className="py-3 px-3">Qual.</th>
                    <th className="py-3 px-3 text-right">Matches</th>
                    <th className="py-3 px-3 text-right">Pts</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#251F11] tabular-nums">
                  {existingEntries.map(({ tournament, team, entry, breakdown }) => {
                    const isDeleting =
                      confirmDeleteKey?.tournamentId === tournament.id &&
                      confirmDeleteKey?.teamId === team.id;
                    const standingLabel =
                      FINAL_STANDING_OPTIONS.find((o) => o.value === entry.finalStanding)?.label ??
                      entry.finalStanding;

                    return (
                      <tr key={`${tournament.id}-${team.id}`} className="hover:bg-[#17140D]">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-mono text-xs font-semibold text-[#F0D27A]">
                            S-{tournament.seasonNumber} · {tournament.format}
                          </div>
                          <div className="text-[11px] text-zinc-400">{tournament.name}</div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <TeamCrest team={team} size="sm" />
                            <span className="font-semibold text-white">{team.name}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs text-zinc-200 whitespace-nowrap">
                          {standingLabel}
                          {entry.finalStanding === 'champion' && entry.isUndefeated && (
                            <span className="text-[#F0D27A] ml-1.5 font-medium">· Undefeated</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-xs whitespace-nowrap">
                          <span
                            className={
                              entry.qualificationStatus === 'did_not_qualify'
                                ? 'text-rose-400 font-medium'
                                : 'text-zinc-300'
                            }
                          >
                            {entry.qualificationStatus === 'did_not_qualify'
                              ? "Didn't qualify"
                              : 'Qualified'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-zinc-300">
                          {breakdown.totalMatches}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono text-xs font-bold ${
                            breakdown.totalPoints > 0
                              ? 'text-emerald-400'
                              : breakdown.totalPoints < 0
                                ? 'text-rose-400'
                                : 'text-zinc-400'
                          }`}
                        >
                          {formatSignedPoints(breakdown.totalPoints)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isDeleting ? (
                            <span className="inline-flex items-center gap-2 text-xs">
                              <button
                                type="button"
                                onClick={() => handleDeleteEntry(tournament.id, team.id)}
                                className="px-2.5 py-1 bg-rose-600 text-white rounded font-medium hover:bg-rose-500"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(null)}
                                className="px-2 py-1 text-zinc-400 hover:text-white"
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleLoadEdit(tournament.id, team.id, entry)}
                                className="p-1.5 text-zinc-400 hover:text-[#F0D27A] rounded hover:bg-[#221D11]"
                                aria-label={`Edit entry for ${team.name}`}
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDeleteKey({ tournamentId: tournament.id, teamId: team.id })
                                }
                                className="p-1.5 text-zinc-400 hover:text-rose-400 rounded hover:bg-rose-950/40"
                                aria-label={`Delete entry for ${team.name}`}
                              >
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
        )}
      </div>
    </div>
  );
}

function NumericField({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-zinc-200 mb-1">{label}</label>
      <div className="text-[11px] text-zinc-500 mb-1.5">{hint}</div>
      <input
        type="number"
        min={0}
        step={1}
        value={value}
        onChange={(e) => onChange(toNonNegInt(e.target.value))}
        className={`${INPUT_CLASS} font-mono tabular-nums`}
      />
    </div>
  );
}
