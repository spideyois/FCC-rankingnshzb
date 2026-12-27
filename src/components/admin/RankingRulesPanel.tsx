import { useState } from 'react';
import { Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import {
  getEffectiveBattingRules,
  getEffectiveBowlingRules,
} from '../../engine/playerRankingEngine';
import { generateId } from '../../storage/fccStorage';
import { FCCDatabase } from '../../types/fcc';
import {
  BattingRulesConfig,
  BowlingEconomyTier,
  BowlingRulesConfig,
  DEFAULT_BATTING_RULES,
  DEFAULT_BOWLING_RULES,
} from '../../types/players';

interface RankingRulesPanelProps {
  db: FCCDatabase;
  onUpdateDb: (nextDb: FCCDatabase) => void;
  onSuccess: (msg: string) => void;
  initialSubTab?: 'batting' | 'bowling';
}

const INPUT_CLASS =
  'w-full h-9 px-2.5 text-xs sm:text-sm bg-[#0B0B0D] text-white border border-[#4A3B17] rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-[#D4AF37]';

const LABEL_CLASS = 'block text-[11px] font-semibold text-zinc-300 mb-1';

export function RankingRulesPanel({
  db,
  onUpdateDb,
  onSuccess,
  initialSubTab = 'batting',
}: RankingRulesPanelProps) {
  const [subTab, setSubTab] = useState<'batting' | 'bowling'>(initialSubTab);
  const [batting, setBatting] = useState<BattingRulesConfig>(() => getEffectiveBattingRules(db));
  const [bowling, setBowling] = useState<BowlingRulesConfig>(() => getEffectiveBowlingRules(db));

  const setBatField = (key: keyof BattingRulesConfig, val: string) => {
    const num = Number(val);
    setBatting((prev) => ({ ...prev, [key]: Number.isFinite(num) ? num : 0 }));
  };

  const setBowlField = (key: keyof BowlingRulesConfig, val: string) => {
    const num = Number(val);
    setBowling((prev) => ({ ...prev, [key]: Number.isFinite(num) ? num : 0 }));
  };

  const handleSaveBatting = () => {
    onUpdateDb({ ...db, battingRules: batting });
    onSuccess('Saved FCC Batting Ranking rules. All batting points and ratings recalculated automatically.');
  };

  const handleResetBatting = () => {
    setBatting(DEFAULT_BATTING_RULES);
    onUpdateDb({ ...db, battingRules: DEFAULT_BATTING_RULES });
    onSuccess('Reset Batting Rules to official FCC defaults.');
  };

  const handleResetBowling = () => {
    const fresh: BowlingRulesConfig = {
      ...DEFAULT_BOWLING_RULES,
      economyTiers: DEFAULT_BOWLING_RULES.economyTiers.map((t) => ({ ...t })),
      updatedAt: new Date().toISOString(),
    };
    setBowling(fresh);
    onUpdateDb({ ...db, bowlingRules: fresh });
    onSuccess('Reset Bowling Rules to official FCC Big Format defaults.');
  };

  const handleAddEconomyTier = () => {
    const newTier: BowlingEconomyTier = {
      id: generateId('econ'),
      label: 'New Tier',
      minEconomy: 0,
      maxEconomy: 6,
      points: 0,
    };
    setBowling((prev) => ({ ...prev, economyTiers: [...prev.economyTiers, newTier] }));
  };

  const handleUpdateTier = (id: string, patch: Partial<BowlingEconomyTier>) => {
    setBowling((prev) => ({
      ...prev,
      economyTiers: prev.economyTiers.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  };

  const handleRemoveTier = (id: string) => {
    setBowling((prev) => ({
      ...prev,
      economyTiers: prev.economyTiers.filter((t) => t.id !== id),
    }));
  };

  const handleSaveBowling = (activate: boolean) => {
    const next: BowlingRulesConfig = {
      ...bowling,
      configured: activate,
      updatedAt: new Date().toISOString(),
    };
    setBowling(next);
    onUpdateDb({ ...db, bowlingRules: next });
    onSuccess(
      activate
        ? 'Official FCC Bowling Ranking rules saved and activated! Bowling ratings are now live.'
        : 'Bowling rules saved as inactive draft.'
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 p-1 bg-[#111113] border border-[#3D3214] rounded-md w-fit">
        <button
          type="button"
          onClick={() => setSubTab('batting')}
          className={`px-4 py-1.5 text-xs font-bold rounded cursor-pointer ${
            subTab === 'batting' ? 'bg-[#D4AF37] text-black' : 'text-zinc-300 hover:text-white'
          }`}
        >
          Batting Rules (Official)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('bowling')}
          className={`px-4 py-1.5 text-xs font-bold rounded cursor-pointer ${
            subTab === 'bowling' ? 'bg-[#D4AF37] text-black' : 'text-zinc-300 hover:text-white'
          }`}
        >
          Bowling Rules {bowling.configured ? '(Official)' : '(Unconfigured)'}
        </button>
      </div>

      {subTab === 'batting' ? (
        <div className="border border-[#3D3214] rounded-lg bg-[#111113] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#F0D27A]">Official FCC Batting Scoring Rules</h3>
              <p className="text-xs text-zinc-400">
                Pre-loaded with the official FCC batting rules. Changes apply instantly to all players.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetBatting}
              className="px-3 py-1.5 text-xs font-semibold border border-[#4A3B17] text-zinc-300 rounded hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Official Defaults
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div><label className={LABEL_CLASS}>Run Point (per run)</label><input type="number" step="0.5" value={batting.runPoint} onChange={(e) => setBatField('runPoint', e.target.value)} className={INPUT_CLASS} /></div>
            <div><label className={LABEL_CLASS}>Duck Penalty</label><input type="number" step="0.5" value={batting.duckPenalty} onChange={(e) => setBatField('duckPenalty', e.target.value)} className={INPUT_CLASS} /></div>
            <div><label className={LABEL_CLASS}>Not Out Bonus</label><input type="number" step="0.5" value={batting.notOutBonus} onChange={(e) => setBatField('notOutBonus', e.target.value)} className={INPUT_CLASS} /></div>
            <div><label className={LABEL_CLASS}>Skip Decay Rate (0.20 = 20%)</label><input type="number" step="0.01" min={0} max={1} value={batting.skippedDecayRate} onChange={(e) => setBatField('skippedDecayRate', e.target.value)} className={INPUT_CLASS} /></div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded border border-[#3D3214] bg-[#0D0D0F] space-y-3">
              <div className="text-xs font-bold uppercase text-zinc-300">Regular Milestone Bonus</div>
              <div className="grid grid-cols-4 gap-2.5">
                <div><label className={LABEL_CLASS}>30–49</label><input type="number" value={batting.regular30} onChange={(e) => setBatField('regular30', e.target.value)} className={INPUT_CLASS} /></div>
                <div><label className={LABEL_CLASS}>50–69</label><input type="number" value={batting.regular50} onChange={(e) => setBatField('regular50', e.target.value)} className={INPUT_CLASS} /></div>
                <div><label className={LABEL_CLASS}>70–99</label><input type="number" value={batting.regular70} onChange={(e) => setBatField('regular70', e.target.value)} className={INPUT_CLASS} /></div>
                <div><label className={LABEL_CLASS}>100+</label><input type="number" value={batting.regular100} onChange={(e) => setBatField('regular100', e.target.value)} className={INPUT_CLASS} /></div>
              </div>
            </div>

            <div className="p-4 rounded border border-[#5C4A1E] bg-[#141008] space-y-3">
              <div className="text-xs font-bold uppercase text-[#F5D76E]">Final Milestone Bonus (Separate)</div>
              <div className="grid grid-cols-4 gap-2.5">
                <div><label className={LABEL_CLASS}>30–49</label><input type="number" value={batting.final30} onChange={(e) => setBatField('final30', e.target.value)} className={INPUT_CLASS} /></div>
                <div><label className={LABEL_CLASS}>50–69</label><input type="number" value={batting.final50} onChange={(e) => setBatField('final50', e.target.value)} className={INPUT_CLASS} /></div>
                <div><label className={LABEL_CLASS}>70–99</label><input type="number" value={batting.final70} onChange={(e) => setBatField('final70', e.target.value)} className={INPUT_CLASS} /></div>
                <div><label className={LABEL_CLASS}>100+</label><input type="number" value={batting.final100} onChange={(e) => setBatField('final100', e.target.value)} className={INPUT_CLASS} /></div>
              </div>
            </div>
          </div>

          <div className="p-4 rounded border border-[#3D3214] bg-[#0D0D0F] space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="text-xs font-bold uppercase text-zinc-300">Strike Rate Points</div>
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <span>Minimum Balls:</span>
                <input
                  type="number"
                  min={0}
                  value={batting.srMinBalls}
                  onChange={(e) => setBatField('srMinBalls', e.target.value)}
                  className="h-8 w-16 px-2 bg-[#0B0B0D] text-white border border-[#4A3B17] rounded font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <div><label className={LABEL_CLASS}>&lt; 100</label><input type="number" value={batting.srBelow100} onChange={(e) => setBatField('srBelow100', e.target.value)} className={INPUT_CLASS} /></div>
              <div><label className={LABEL_CLASS}>100–129</label><input type="number" value={batting.sr100to129} onChange={(e) => setBatField('sr100to129', e.target.value)} className={INPUT_CLASS} /></div>
              <div><label className={LABEL_CLASS}>130–149</label><input type="number" value={batting.sr130to149} onChange={(e) => setBatField('sr130to149', e.target.value)} className={INPUT_CLASS} /></div>
              <div><label className={LABEL_CLASS}>150–169</label><input type="number" value={batting.sr150to169} onChange={(e) => setBatField('sr150to169', e.target.value)} className={INPUT_CLASS} /></div>
              <div><label className={LABEL_CLASS}>170–199</label><input type="number" value={batting.sr170to199} onChange={(e) => setBatField('sr170to199', e.target.value)} className={INPUT_CLASS} /></div>
              <div><label className={LABEL_CLASS}>200+</label><input type="number" value={batting.sr200Plus} onChange={(e) => setBatField('sr200Plus', e.target.value)} className={INPUT_CLASS} /></div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveBatting}
              className="px-5 py-2 text-xs sm:text-sm font-bold rounded-md bg-[#D4AF37] text-black hover:bg-[#F5D76E] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Save Batting Rules
            </button>
          </div>
        </div>
      ) : (
        <div className="border border-[#3D3214] rounded-lg bg-[#111113] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#F0D27A]">Official FCC Bowling Scoring Rules (Big Format)</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Status:{' '}
                <strong className={bowling.configured ? 'text-emerald-400' : 'text-amber-400'}>
                  {bowling.configured ? 'Active & Calculating' : 'Not Configured Yet'}
                </strong>
                {' · '}Eligibility automatically mirrors Batting Ranking rules.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetBowling}
              className="px-3 py-1.5 text-xs font-semibold border border-[#4A3B17] text-zinc-300 rounded hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Official Defaults
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            <div><label className={LABEL_CLASS}>Wicket Point</label><input type="number" step="0.5" value={bowling.wicketPoint} onChange={(e) => setBowlField('wicketPoint', e.target.value)} className={INPUT_CLASS} /></div>
            <div><label className={LABEL_CLASS}>Maiden Over Bonus</label><input type="number" step="0.5" value={bowling.maidenPoint} onChange={(e) => setBowlField('maidenPoint', e.target.value)} className={INPUT_CLASS} /></div>
            <div><label className={LABEL_CLASS}>Hat-trick Bonus</label><input type="number" step="0.5" value={bowling.hatTrickPoint} onChange={(e) => setBowlField('hatTrickPoint', e.target.value)} className={INPUT_CLASS} /></div>
            <div><label className={LABEL_CLASS}>Econ Min Balls (18 = 3 ov)</label><input type="number" min={0} value={bowling.economyMinBalls} onChange={(e) => setBowlField('economyMinBalls', e.target.value)} className={INPUT_CLASS} /></div>
            <div><label className={LABEL_CLASS}>Skip Decay Rate (0.20 = 20%)</label><input type="number" step="0.01" min={0} max={1} value={bowling.skippedDecayRate} onChange={(e) => setBowlField('skippedDecayRate', e.target.value)} className={INPUT_CLASS} /></div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded border border-[#3D3214] bg-[#0D0D0F] space-y-3">
              <div className="text-xs font-bold uppercase text-zinc-300">Normal Match Milestones (Excluding Final)</div>
              <div className="grid grid-cols-3 gap-2.5">
                <div><label className={LABEL_CLASS}>3 Wkts</label><input type="number" step="0.5" value={bowling.bonus3W} onChange={(e) => setBowlField('bonus3W', e.target.value)} className={INPUT_CLASS} /></div>
                <div><label className={LABEL_CLASS}>4 Wkts</label><input type="number" step="0.5" value={bowling.bonus4W} onChange={(e) => setBowlField('bonus4W', e.target.value)} className={INPUT_CLASS} /></div>
                <div><label className={LABEL_CLASS}>5 Wkts</label><input type="number" step="0.5" value={bowling.bonus5W} onChange={(e) => setBowlField('bonus5W', e.target.value)} className={INPUT_CLASS} /></div>
              </div>
            </div>

            <div className="p-4 rounded border border-[#5C4A1E] bg-[#141008] space-y-3">
              <div className="text-xs font-bold uppercase text-[#F5D76E]">Final Match Milestones (Replaces Normal)</div>
              <div className="grid grid-cols-3 gap-2.5">
                <div><label className={LABEL_CLASS}>Final 3W</label><input type="number" step="0.5" value={bowling.final3WBonus} onChange={(e) => setBowlField('final3WBonus', e.target.value)} className={INPUT_CLASS} /></div>
                <div><label className={LABEL_CLASS}>Final 4W</label><input type="number" step="0.5" value={bowling.final4WBonus} onChange={(e) => setBowlField('final4WBonus', e.target.value)} className={INPUT_CLASS} /></div>
                <div><label className={LABEL_CLASS}>Final 5W</label><input type="number" step="0.5" value={bowling.final5WBonus} onChange={(e) => setBowlField('final5WBonus', e.target.value)} className={INPUT_CLASS} /></div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
            <div><label className={LABEL_CLASS}>Final Wkt Bonus (Legacy)</label><input type="number" step="0.5" value={bowling.finalWicketBonus} onChange={(e) => setBowlField('finalWicketBonus', e.target.value)} className={INPUT_CLASS} /></div>
            <div><label className={LABEL_CLASS}>Dot Ball Point (Legacy)</label><input type="number" step="0.5" value={bowling.dotBallPoint} onChange={(e) => setBowlField('dotBallPoint', e.target.value)} className={INPUT_CLASS} /></div>
            <div><label className={LABEL_CLASS}>Run Conceded (Legacy)</label><input type="number" step="0.5" value={bowling.runConcededPenalty} onChange={(e) => setBowlField('runConcededPenalty', e.target.value)} className={INPUT_CLASS} /></div>
            <div><label className={LABEL_CLASS}>Wide Penalty (Legacy)</label><input type="number" step="0.5" value={bowling.widePenalty} onChange={(e) => setBowlField('widePenalty', e.target.value)} className={INPUT_CLASS} /></div>
            <div><label className={LABEL_CLASS}>No Ball Penalty (Legacy)</label><input type="number" step="0.5" value={bowling.noBallPenalty} onChange={(e) => setBowlField('noBallPenalty', e.target.value)} className={INPUT_CLASS} /></div>
          </div>

          <div className="p-4 rounded border border-[#3D3214] bg-[#0D0D0F] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase text-zinc-300">Economy Rate Tiers</div>
              <button
                type="button"
                onClick={handleAddEconomyTier}
                className="px-2.5 py-1 text-[11px] font-bold rounded border border-[#D4AF37]/60 text-[#F5D76E] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Add Tier
              </button>
            </div>
            {bowling.economyTiers.length === 0 ? (
              <p className="text-xs text-zinc-500">No economy rate tiers defined yet.</p>
            ) : (
              <div className="space-y-2">
                {bowling.economyTiers.map((tier) => (
                  <div key={tier.id} className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center">
                    <input
                      type="text"
                      value={tier.label}
                      onChange={(e) => handleUpdateTier(tier.id, { label: e.target.value })}
                      placeholder="Label"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={tier.minEconomy}
                      onChange={(e) => handleUpdateTier(tier.id, { minEconomy: Number(e.target.value) || 0 })}
                      placeholder="Min Econ"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={tier.maxEconomy ?? ''}
                      onChange={(e) =>
                        handleUpdateTier(tier.id, {
                          maxEconomy: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      placeholder="Max (blank = ∞)"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="number"
                      step="0.5"
                      value={tier.points}
                      onChange={(e) => handleUpdateTier(tier.id, { points: Number(e.target.value) || 0 })}
                      placeholder="Points"
                      className={INPUT_CLASS}
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveTier(tier.id)}
                      className="h-9 px-2.5 text-rose-400 hover:bg-rose-950/50 rounded border border-rose-900/60 inline-flex items-center justify-center cursor-pointer"
                      aria-label="Remove tier"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2.5">
            {bowling.configured && (
              <button
                type="button"
                onClick={() => handleSaveBowling(false)}
                className="px-4 py-2 text-xs font-bold rounded-md border border-[#5C4A1E] text-zinc-300 hover:text-white cursor-pointer"
              >
                Save as Inactive
              </button>
            )}
            <button
              type="button"
              onClick={() => handleSaveBowling(true)}
              className="px-5 py-2 text-xs sm:text-sm font-bold rounded-md bg-[#D4AF37] text-black hover:bg-[#F5D76E] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Save &amp; Activate Bowling Rules
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
