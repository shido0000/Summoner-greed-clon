import { useState } from 'react';
import { MONSTER_MAP, RARITY_META } from '../game/data';
import { soundEngine } from '../game/sound';
import {
  PITY_EPIC_THRESHOLD,
  PITY_LEGENDARY_THRESHOLD,
  rollSummon,
} from '../game/storage';
import { PullResult, Rarity, SaveData } from '../game/types';
import { MonsterGlyph } from './MonsterGlyph';

interface PortalViewProps {
  save: SaveData;
  onUpdateSave: (updater: (prev: SaveData) => SaveData) => void;
}

const PORTAL_IMAGE = '/src/assets/images/summon_portal_altar_1797988362239.jpg';

export function PortalView({ save, onUpdateSave }: PortalViewProps) {
  const [results, setResults] = useState<PullResult[]>([]);
  const [animKey, setAnimKey] = useState(0);
  const [summoning, setSummoning] = useState(false);

  const handleSummon = (count: 1 | 10) => {
    const cost = count === 1 ? 10 : 90;
    if (save.orbs < cost || summoning) return;
    setSummoning(true);
    const { nextSave, results: pulls } = rollSummon(save, count);
    const hasHigh = pulls.some((p) => p.rarity === 'epic' || p.rarity === 'legendary' || p.rarity === 'mythic');
    soundEngine.playSummon(hasHigh);

    onUpdateSave(() => nextSave);
    setTimeout(() => {
      setResults(pulls);
      setAnimKey((k) => k + 1);
      setSummoning(false);
    }, 180);
  };

  const rarities: Rarity[] = ['common', 'rare', 'epic', 'legendary', 'mythic'];

  return (
    <div className="max-w-[1100px] mx-auto px-4 md:px-6 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-[400px_1fr] gap-8 items-start">
        {/* Altar del portal */}
        <div className="flex flex-col gap-4">
          <div className="relative rounded-xl overflow-hidden border border-[#25303C] bg-[#0E1318] aspect-square">
            <img
              src={PORTAL_IMAGE}
              alt="Altar del Portal de Invocación"
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover transition-transform duration-300 ${
                summoning ? 'scale-105 brightness-125' : 'scale-100'
              }`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0E1318]/90 via-transparent to-[#0E1318]/25" />
            <div className="absolute bottom-4 inset-x-4 flex items-end justify-between">
              <div>
                <div className="text-xs text-[#E5A93C]">Portal estándar</div>
                <h1 className="font-display text-2xl font-bold text-[#EEF1F4]">Invocación</h1>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-[11px] text-[#9BA8B4]">Orbes mágicos</div>
                <div className="text-lg font-semibold text-[#7DD3FC]">{save.orbs}</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => handleSummon(1)}
              disabled={save.orbs < 10 || summoning}
              className={`py-3 px-4 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                save.orbs >= 10 && !summoning
                  ? 'bg-[#1D2631] border border-[#38495C] text-[#EEF1F4] hover:border-[#E5A93C]'
                  : 'bg-[#121820] border border-[#1E2732] text-[#5B6B7C] cursor-not-allowed'
              }`}
            >
              Invocar x1 · 10
            </button>
            <button
              onClick={() => handleSummon(10)}
              disabled={save.orbs < 90 || summoning}
              className={`py-3 px-4 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                save.orbs >= 90 && !summoning
                  ? 'bg-[#E5A93C] text-[#0E1318] hover:bg-[#F0B84D]'
                  : 'bg-[#1D2631] text-[#64748B] cursor-not-allowed'
              }`}
            >
              Invocar x10 · 90
            </button>
          </div>
        </div>

        {/* Probabilidades, pity y resultados */}
        <div className="flex flex-col gap-6">
          <div className="bg-[#151C24] border border-[#25303C] rounded-xl p-5">
            <h2 className="text-sm font-semibold text-[#EEF1F4] mb-4">Garantía de invocación (Pity System)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-[#CBD5E1]">Épica o superior garantizada</span>
                  <span className="font-mono tabular-nums text-[#B578F0]">
                    {save.pityEpicCounter} / {PITY_EPIC_THRESHOLD}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#0E1318] overflow-hidden">
                  <div
                    className="h-full bg-[#B578F0] transition-all duration-200"
                    style={{ width: `${Math.min(100, (save.pityEpicCounter / PITY_EPIC_THRESHOLD) * 100)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-[#CBD5E1]">Legendaria o superior garantizada</span>
                  <span className="font-mono tabular-nums text-[#E5A93C]">
                    {save.pityLegendaryCounter} / {PITY_LEGENDARY_THRESHOLD}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#0E1318] overflow-hidden">
                  <div
                    className="h-full bg-[#E5A93C] transition-all duration-200"
                    style={{ width: `${Math.min(100, (save.pityLegendaryCounter / PITY_LEGENDARY_THRESHOLD) * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-[#222C37] grid grid-cols-5 gap-2 text-center">
              {rarities.map((r) => (
                <div key={r} className="text-xs">
                  <div className="font-medium" style={{ color: RARITY_META[r].color }}>
                    {RARITY_META[r].label}
                  </div>
                  <div className="font-mono tabular-nums text-[#CBD5E1] mt-0.5">{RARITY_META[r].weight}%</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#151C24] border border-[#25303C] rounded-xl p-5 min-h-[240px]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-[#EEF1F4]">Resultado de invocación</h2>
              <span className="text-xs text-[#8A99A8] font-mono tabular-nums">
                Total tiradas: {save.totalSummons}
              </span>
            </div>

            {results.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#8A99A8]">
                Gasta orbes mágicos en el portal para invocar nuevos monstruos o conseguir estrellas con duplicados.
              </div>
            ) : (
              <div
                key={animKey}
                className={`grid gap-3 ${results.length === 1 ? 'grid-cols-1 max-w-[260px]' : 'grid-cols-2 sm:grid-cols-5'}`}
              >
                {results.map((res, idx) => {
                  const def = MONSTER_MAP[res.monsterId];
                  const rm = RARITY_META[res.rarity];
                  return (
                    <div
                      key={`${res.monsterId}-${idx}`}
                      className="animate-reveal rounded-lg border p-3 flex flex-col items-center text-center gap-2"
                      style={{
                        borderColor: rm.color,
                        backgroundColor: rm.bgSubtle,
                        animationDelay: `${idx * 35}ms`,
                      }}
                    >
                      <MonsterGlyph monster={def} size={46} />
                      <div>
                        <div className="text-xs font-semibold text-[#EEF1F4] leading-tight">{def.name}</div>
                        <div className="text-[11px] font-medium mt-0.5" style={{ color: rm.color }}>
                          {rm.label}
                        </div>
                        <div className="text-[10px] text-[#CBD5E1] mt-0.5">
                          {res.isNew
                            ? 'Nuevo'
                            : res.goldRefund > 0
                            ? `+${res.goldRefund} oro`
                            : 'Duplicado (+★)'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
