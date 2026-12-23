import { Clock } from 'lucide-react';
import { IdleReward } from '../game/types';

interface IdleRewardModalProps {
  reward: IdleReward;
  onClaim: () => void;
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h} h ${m} min`;
  return `${Math.max(1, m)} min`;
}

export function IdleRewardModal({ reward, onClaim }: IdleRewardModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-[#0E1318]/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#151C24] border border-[#E5A93C]/60 rounded-xl max-w-sm w-full p-6 animate-reveal">
        <div className="flex items-center gap-2.5 text-[#E5A93C] mb-2">
          <Clock className="w-5 h-5" />
          <span className="text-xs font-medium">Recompensa offline</span>
        </div>
        <h2 className="font-display text-2xl font-bold text-[#EEF1F4]">Botín acumulado</h2>
        <p className="text-xs text-[#9BA8B4] mt-1">
          Tiempo transcurrido: {formatDuration(reward.cappedSeconds)} · Poder del equipo: {reward.teamPower}
        </p>

        <div className="grid grid-cols-2 gap-3 my-5">
          <div className="rounded-lg bg-[#0E1318] border border-[#25303C] p-3 text-center">
            <div className="text-xs text-[#8A99A8]">Oro</div>
            <div className="font-mono tabular-nums text-xl font-semibold text-[#E5A93C] mt-0.5">
              +{reward.goldEarned}
            </div>
          </div>
          <div className="rounded-lg bg-[#0E1318] border border-[#25303C] p-3 text-center">
            <div className="text-xs text-[#8A99A8]">Orbes</div>
            <div className="font-mono tabular-nums text-xl font-semibold text-[#7DD3FC] mt-0.5">
              +{reward.orbsEarned}
            </div>
          </div>
        </div>

        <button
          onClick={onClaim}
          className="w-full py-2.5 rounded-lg bg-[#E5A93C] text-[#0E1318] text-sm font-semibold hover:bg-[#F0B84D] transition-colors cursor-pointer"
        >
          Reclamar recompensa
        </button>
      </div>
    </div>
  );
}
