import { useState } from 'react';
import { Save } from 'lucide-react';
import {
  getCompletedSeasonNumbersForFormat,
  getEffectiveEligibilityRules,
} from '../../engine/playerRankingEngine';
import { FCCDatabase, TournamentFormat } from '../../types/fcc';
import { EligibilityRulesConfig, FormatMidSeasonEligibility } from '../../types/players';

interface EligibilityPanelProps {
  db: FCCDatabase;
  onUpdateDb: (nextDb: FCCDatabase) => void;
  onSuccess: (msg: string) => void;
}

const SEASON_KEYS: { key: keyof FormatMidSeasonEligibility; label: string }[] = [
  { key: 'season2', label: 'Season 2' },
  { key: 'season3', label: 'Season 3' },
  { key: 'season4', label: 'Season 4' },
  { key: 'season5', label: 'Season 5' },
  { key: 'season6', label: 'Season 6' },
];

export function EligibilityPanel({ db, onUpdateDb, onSuccess }: EligibilityPanelProps) {
  const [config, setConfig] = useState<EligibilityRulesConfig>(() =>
    getEffectiveEligibilityRules(db)
  );

  const bigCompleted = getCompletedSeasonNumbersForFormat(db, 'BIG').length;
  const miniCompleted = getCompletedSeasonNumbersForFormat(db, 'MINI').length;

  const updateCell = (
    category: 'batting' | 'bowling',
    format: TournamentFormat,
    key: keyof FormatMidSeasonEligibility,
    raw: string
  ) => {
    const val = raw.trim() === '' ? null : Math.max(0, Math.floor(Number(raw) || 0));
    setConfig((prev) => ({
      ...prev,
      [category]: {
        ...prev[category],
        [format]: {
          ...prev[category][format],
          [key]: val,
        },
      },
    }));
  };

  const handleSave = () => {
    onUpdateDb({ ...db, eligibilityRules: config });
    onSuccess('Ranking eligibility rules saved. Leaderboards updated immediately.');
  };

  const renderMatrix = (category: 'batting' | 'bowling', title: string) => (
    <div className="border border-[#3D3214] rounded-lg bg-[#111113] p-5 space-y-4">
      <h4 className="text-sm font-bold text-[#F0D27A] uppercase tracking-wider">{title}</h4>
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left min-w-[460px]">
          <thead>
            <tr className="bg-[#15130E] text-[#D4AF37] uppercase border-b border-[#3D3214]">
              <th className="py-2.5 px-3">Season</th>
              <th className="py-2.5 px-3 text-center">BIG Min Innings</th>
              <th className="py-2.5 px-3 text-center">MINI Min Innings</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#251F11]">
            <tr className="bg-[#0D0D0F]/70">
              <td className="py-2.5 px-3 font-semibold text-zinc-200">Season 1 (Official Fixed)</td>
              <td className="py-2.5 px-3 text-center font-mono font-bold text-white">3</td>
              <td className="py-2.5 px-3 text-center font-mono font-bold text-white">3</td>
            </tr>
            {SEASON_KEYS.map(({ key, label }) => (
              <tr key={key}>
                <td className="py-2 px-3 text-zinc-300">{label} (Default: 5)</td>
                <td className="py-2 px-3 text-center">
                  <input
                    type="number"
                    min={0}
                    placeholder="5"
                    value={config[category].BIG[key] ?? 5}
                    onChange={(e) => updateCell(category, 'BIG', key, e.target.value)}
                    className="h-8 w-24 text-center px-2 bg-[#0B0B0D] text-white border border-[#4A3B17] rounded font-mono focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                  />
                </td>
                <td className="py-2 px-3 text-center">
                  <input
                    type="number"
                    min={0}
                    placeholder="5"
                    value={config[category].MINI[key] ?? 5}
                    onChange={(e) => updateCell(category, 'MINI', key, e.target.value)}
                    className="h-8 w-24 text-center px-2 bg-[#0B0B0D] text-white border border-[#4A3B17] rounded font-mono focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                  />
                </td>
              </tr>
            ))}
            <tr className="bg-[#0D0D0F]/70">
              <td className="py-2.5 px-3 font-semibold text-zinc-200">Season 7 (Official Fixed)</td>
              <td className="py-2.5 px-3 text-center font-mono font-bold text-white">5</td>
              <td className="py-2.5 px-3 text-center font-mono font-bold text-white">5</td>
            </tr>
            <tr className="bg-[#0D0D0F]/70">
              <td className="py-2.5 px-3 font-semibold text-zinc-200">Season 8+ (Official Fixed)</td>
              <td className="py-2.5 px-3 text-center font-mono font-bold text-white">10</td>
              <td className="py-2.5 px-3 text-center font-mono font-bold text-white">10</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="border border-[#3D3214] rounded-lg bg-[#111113] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-[#F0D27A]">Ranking Eligibility Rules</h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Official rules apply dynamically by entered season: Season 1 = 3 innings, Seasons 2–7 = 5 innings, Season 8 onwards = 10 innings.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs tabular-nums">
          <span className="px-3 py-1.5 rounded bg-blue-950/60 border border-blue-800/60 text-blue-200">
            BIG Completed: <strong>{bigCompleted}</strong>
          </span>
          <span className="px-3 py-1.5 rounded bg-rose-950/60 border border-rose-800/60 text-rose-200">
            MINI Completed: <strong>{miniCompleted}</strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {renderMatrix('batting', 'Batting Minimum Innings')}
        {renderMatrix('bowling', 'Bowling Minimum Innings')}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          className="px-5 py-2 text-xs sm:text-sm font-bold rounded-md bg-[#D4AF37] text-black hover:bg-[#F5D76E] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          Save Eligibility Rules
        </button>
      </div>
    </div>
  );
}
