import { Clock } from 'lucide-react';
import { MAPS } from '../game/data';
import { soundEngine } from '../game/sound';
import { calculateTeamPower, MAX_OFFLINE_SECONDS } from '../game/storage';
import { MapId, SaveData } from '../game/types';

interface MapSelectViewProps {
  save: SaveData;
  onSelectMap: (mapId: MapId) => void;
  onSimulateOffline: () => void;
}

export function MapSelectView({ save, onSelectMap, onSimulateOffline }: MapSelectViewProps) {
  const teamPower = calculateTeamPower(save);
  const estGoldPerHour = Math.round(60 * (2.5 + teamPower * 0.045));

  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-8 flex flex-col gap-8">
      <div>
        <div className="text-xs text-[#9BA8B4]">Campaña de defensa del cofre · 3 escenarios con dificultad creciente</div>
        <h1 className="font-display text-3xl font-bold text-[#EEF1F4] mt-1">Mapas y misiones</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {MAPS.map((m) => {
          const isCurrent = save.selectedMapId === m.id;
          const bestWave = save.bestWaveByMap[m.id] || 0;
          return (
            <article
              key={m.id}
              className={`rounded-xl overflow-hidden border flex flex-col bg-[#151C24] transition-colors ${
                isCurrent ? 'border-[#E5A93C]' : 'border-[#25303C]'
              }`}
            >
              <div className="relative aspect-[4/3] bg-[#0E1318] overflow-hidden">
                <img
                  src={m.imagePath}
                  alt={`Escenario ${m.name}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#151C24] via-transparent to-transparent" />
                {/* Mini diagrama de waypoints */}
                <svg
                  viewBox="0 0 100 100"
                  className="absolute bottom-3 right-3 w-14 h-14 rounded-md bg-[#0E1318]/80 border border-white/10 p-1.5"
                  aria-label="Esquema del camino"
                >
                  <polyline
                    points={m.waypoints.map((wp) => `${wp.x * 100},${wp.y * 100}`).join(' ')}
                    fill="none"
                    stroke={m.accentColor}
                    strokeWidth={5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <div className="p-5 flex-1 flex flex-col gap-3">
                <div>
                  <div className="text-xs text-[#9BA8B4]">
                    {m.subtitle} · Dificultad {m.difficultyLabel}
                  </div>
                  <h2 className="font-display text-xl font-bold text-[#EEF1F4] mt-0.5">{m.name}</h2>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums pt-3 border-t border-[#222C37]">
                  <div>
                    <div className="text-[#8A99A8] font-sans">Jefe final</div>
                    <div className="text-[#EEF1F4] font-sans font-medium">{m.bossName}</div>
                  </div>
                  <div>
                    <div className="text-[#8A99A8] font-sans">Mejor oleada</div>
                    <div className="text-[#E5A93C] font-semibold">{bestWave || 'Sin jugar'}</div>
                  </div>
                  <div>
                    <div className="text-[#8A99A8] font-sans">Mult. oro</div>
                    <div className="text-[#EEF1F4]">x{m.goldMultiplier}</div>
                  </div>
                  <div>
                    <div className="text-[#8A99A8] font-sans">Orbes / oleada</div>
                    <div className="text-[#7DD3FC]">+{m.orbBonus}</div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onSelectMap(m.id);
                  }}
                  className={`mt-auto w-full py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[#E5A93C] text-[#0E1318] hover:bg-[#F0B84D]'
                      : 'bg-[#263241] text-[#EEF1F4] hover:bg-[#334457]'
                  }`}
                >
                  {isCurrent ? 'Continuar batalla' : 'Jugar mapa'}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Progresión Idle / Offline */}
      <div className="bg-[#151C24] border border-[#25303C] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <Clock className="w-5 h-5 text-[#E5A93C] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-semibold text-[#EEF1F4]">Progresión idle / offline</h2>
            <p className="text-xs text-[#9BA8B4] mt-1 max-w-2xl">
              Mientras la aplicación está cerrada, el equipo genera oro y orbes automáticamente según su poder total ({teamPower}) hasta un tope de {MAX_OFFLINE_SECONDS / 3600} horas.
              Estimación actual: <span className="font-mono text-[#E5A93C] tabular-nums">{estGoldPerHour} oro/hora</span>.
            </p>
          </div>
        </div>
        <button
          onClick={onSimulateOffline}
          className="px-4 py-2.5 rounded-lg border border-[#E5A93C]/60 bg-[#241F13] text-xs font-semibold text-[#E5A93C] hover:border-[#E5A93C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Simular 2 h offline
        </button>
      </div>
    </div>
  );
}
