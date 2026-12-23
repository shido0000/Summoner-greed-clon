import { useMemo, useState } from 'react';
import { ArrowUpCircle, Star } from 'lucide-react';
import {
  computeUnitStats,
  ELEMENT_META,
  MONSTERS,
  MONSTER_MAP,
  RARITY_META,
} from '../game/data';
import { soundEngine } from '../game/sound';
import { Rarity, SaveData, SkillNodeLevels } from '../game/types';
import { MonsterGlyph } from './MonsterGlyph';

interface CollectionViewProps {
  save: SaveData;
  onUpdateSave: (updater: (prev: SaveData) => SaveData) => void;
}

const SKILL_META: { key: keyof SkillNodeLevels; title: string; effect: string; baseCost: number }[] = [
  { key: 'power', title: 'Poder Bruto', effect: '+12% daño base por rango', baseCost: 40 },
  { key: 'haste', title: 'Celeridad', effect: '+8% velocidad y alcance por rango', baseCost: 45 },
  { key: 'elemental', title: 'Maestría Elemental', effect: '+10% daño con ventaja elemental', baseCost: 50 },
];

export function CollectionView({ save, onUpdateSave }: CollectionViewProps) {
  const [filter, setFilter] = useState<'all' | Rarity>('all');
  const [selectedId, setSelectedId] = useState<string>('chispita');

  const filtered = useMemo(
    () =>
      MONSTERS.filter((m) => (filter === 'all' ? true : m.rarity === filter)).sort(
        (a, b) => RARITY_META[b.rarity].order - RARITY_META[a.rarity].order
      ),
    [filter]
  );

  const activeDef = MONSTER_MAP[selectedId] ?? MONSTERS[0];
  const activeOwned = save.ownedMonsters[activeDef.id] ?? null;
  const cellIndex = save.gridSlots.indexOf(activeDef.id);
  const stats = activeOwned
    ? computeUnitStats(activeOwned, cellIndex === -1 ? null : cellIndex, save.gridSlots, save.ownedMonsters)
    : null;

  const canEvolve = Boolean(
    activeOwned && !activeOwned.evolved && activeOwned.level >= 5 && save.orbs >= activeDef.evolutionOrbCost
  );

  const handleLevelUp = () => {
    if (!activeOwned || !stats || save.gold < stats.upgradeCost) return;
    soundEngine.playUpgrade();
    onUpdateSave((prev) => ({
      ...prev,
      gold: prev.gold - stats.upgradeCost,
      ownedMonsters: {
        ...prev.ownedMonsters,
        [activeDef.id]: {
          ...prev.ownedMonsters[activeDef.id],
          level: prev.ownedMonsters[activeDef.id].level + 1,
        },
      },
    }));
  };

  const handleEvolve = () => {
    if (!canEvolve) return;
    soundEngine.playSummon(true);
    onUpdateSave((prev) => ({
      ...prev,
      orbs: prev.orbs - activeDef.evolutionOrbCost,
      ownedMonsters: {
        ...prev.ownedMonsters,
        [activeDef.id]: {
          ...prev.ownedMonsters[activeDef.id],
          evolved: true,
        },
      },
    }));
  };

  const handleSkillUpgrade = (key: keyof SkillNodeLevels, cost: number) => {
    if (!activeOwned || activeOwned.skills[key] >= 5 || save.gold < cost) return;
    soundEngine.playUpgrade();
    onUpdateSave((prev) => {
      const current = prev.ownedMonsters[activeDef.id];
      return {
        ...prev,
        gold: prev.gold - cost,
        ownedMonsters: {
          ...prev.ownedMonsters,
          [activeDef.id]: {
            ...current,
            skills: {
              ...current.skills,
              [key]: current.skills[key] + 1,
            },
          },
        },
      };
    });
  };

  const ownedCount = Object.keys(save.ownedMonsters).length;

  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <div className="text-xs text-[#9BA8B4] font-mono tabular-nums">
            Descubiertos: {ownedCount} / {MONSTERS.length} · Oro: {save.gold} · Orbes: {save.orbs}
          </div>
          <h1 className="font-display text-3xl font-bold text-[#EEF1F4] mt-1">Colección y mejoras</h1>
        </div>

        {/* Filtro por rareza */}
        <div className="flex items-center gap-1 p-1 bg-[#151C24] border border-[#25303C] rounded-lg overflow-x-auto">
          {(['all', 'common', 'rare', 'epic', 'legendary', 'mythic'] as const).map((key) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === key
                  ? 'bg-[#263241] text-[#EEF1F4]'
                  : 'text-[#8A99A8] hover:text-[#CBD5E1]'
              }`}
            >
              {key === 'all' ? 'Todos' : RARITY_META[key].label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 items-start">
        {/* Cuadrícula de monstruos */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {filtered.map((m) => {
            const owned = save.ownedMonsters[m.id];
            const isSelected = m.id === activeDef.id;
            const rm = RARITY_META[m.rarity];
            return (
              <button
                key={m.id}
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedId(m.id);
                }}
                className={`rounded-xl border p-4 flex flex-col items-center text-center gap-2 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#1D2530] border-[#E5A93C]'
                    : owned
                    ? 'bg-[#151C24] border-[#25303C] hover:border-[#3D4E61]'
                    : 'bg-[#10151B] border-[#1B232D] opacity-55 hover:opacity-80'
                }`}
              >
                <MonsterGlyph monster={m} size={50} evolved={owned?.evolved} level={owned?.level} />
                <div>
                  <div className="text-xs font-semibold text-[#EEF1F4]">{m.name}</div>
                  <div className="text-[11px] mt-0.5" style={{ color: rm.color }}>
                    {rm.label} · {ELEMENT_META[m.element].label}
                  </div>
                  <div className="text-[10px] font-mono tabular-nums text-[#8A99A8] mt-1">
                    {owned ? `Nivel ${owned.level} · ${'★'.repeat(owned.stars)}` : 'Bloqueado'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Panel de detalle, evolución y árbol de habilidades */}
        <div className="bg-[#151C24] border border-[#25303C] rounded-xl p-5 flex flex-col gap-5 sticky top-20">
          <div className="flex items-center gap-4">
            <MonsterGlyph
              monster={activeDef}
              size={64}
              evolved={activeOwned?.evolved}
              level={activeOwned?.level}
            />
            <div>
              <h2 className="font-display text-xl font-bold text-[#EEF1F4]">{activeDef.name}</h2>
              <div className="text-xs text-[#9BA8B4] mt-0.5">
                {RARITY_META[activeDef.rarity].label} · {ELEMENT_META[activeDef.element].label}
              </div>
              {activeOwned?.evolved && (
                <div className="text-xs font-medium text-[#E5A93C] mt-0.5">Evolución despertada (x1.5)</div>
              )}
            </div>
          </div>

          <p className="text-xs text-[#CBD5E1] leading-relaxed">{activeDef.description}</p>

          {activeOwned && stats ? (
            <>
              <div className="grid grid-cols-2 gap-3 border-t border-[#222C37] pt-4 text-xs font-mono tabular-nums">
                <div>
                  <div className="text-[#8A99A8] font-sans">Daño efectivo</div>
                  <div className="text-base font-semibold text-[#EEF1F4]">
                    {activeDef.role === 'attacker' ? stats.damage : 'Soporte'}
                  </div>
                </div>
                <div>
                  <div className="text-[#8A99A8] font-sans">Vel. ataque</div>
                  <div className="text-base font-semibold text-[#EEF1F4]">
                    {activeDef.role === 'attacker' ? `${stats.attackSpeed}/s` : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[#8A99A8] font-sans">Alcance</div>
                  <div className="text-base font-semibold text-[#EEF1F4]">{stats.rangeCells} celdas</div>
                </div>
                <div>
                  <div className="text-[#8A99A8] font-sans">Poder total</div>
                  <div className="text-base font-semibold text-[#E5A93C]">{stats.powerScore}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={handleLevelUp}
                  disabled={save.gold < stats.upgradeCost}
                  className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    save.gold >= stats.upgradeCost
                      ? 'bg-[#E5A93C] text-[#0E1318] hover:bg-[#F0B84D]'
                      : 'bg-[#1D2631] text-[#64748B] cursor-not-allowed'
                  }`}
                >
                  <ArrowUpCircle className="w-3.5 h-3.5" />
                  Nivel +1 ({stats.upgradeCost})
                </button>
                <button
                  onClick={handleEvolve}
                  disabled={!canEvolve}
                  className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    canEvolve
                      ? 'bg-[#2A2416] border-[#E5A93C] text-[#E5A93C] hover:bg-[#38301B]'
                      : 'bg-[#10161D] border-[#1F2833] text-[#64748B] cursor-not-allowed'
                  }`}
                >
                  <Star className="w-3.5 h-3.5" />
                  {activeOwned.evolved
                    ? 'Evolucionado'
                    : activeOwned.level < 5
                    ? 'Req. Nivel 5'
                    : `Evolucionar (${activeDef.evolutionOrbCost})`}
                </button>
              </div>

              {/* Árbol de habilidades simple */}
              <div className="border-t border-[#222C37] pt-4">
                <h3 className="text-xs font-semibold text-[#EEF1F4] mb-3">Árbol de habilidades</h3>
                <div className="flex flex-col gap-2.5">
                  {SKILL_META.map((node) => {
                    const rank = activeOwned.skills[node.key];
                    const cost = node.baseCost * (rank + 1);
                    const maxed = rank >= 5;
                    const affordable = !maxed && save.gold >= cost;
                    return (
                      <div
                        key={node.key}
                        className="flex items-center justify-between gap-3 rounded-lg bg-[#0E1318] border border-[#222C37] px-3 py-2.5"
                      >
                        <div>
                          <div className="text-xs font-medium text-[#EEF1F4]">
                            {node.title} <span className="font-mono text-[#E5A93C]">{rank}/5</span>
                          </div>
                          <div className="text-[11px] text-[#8A99A8]">{node.effect}</div>
                        </div>
                        <button
                          onClick={() => handleSkillUpgrade(node.key, cost)}
                          disabled={!affordable}
                          className={`px-2.5 py-1.5 rounded-md text-xs font-mono font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                            maxed
                              ? 'bg-[#1B242E] text-[#738396] cursor-default'
                              : affordable
                              ? 'bg-[#263241] text-[#EEF1F4] hover:bg-[#334457]'
                              : 'bg-[#151C24] text-[#5B6B7C] cursor-not-allowed'
                          }`}
                        >
                          {maxed ? 'Máx' : `${cost} oro`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="border-t border-[#222C37] pt-4 text-sm text-[#8A99A8]">
              Aún no posees este monstruo. Invoca en el Portal para desbloquearlo y mejorar sus habilidades.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
