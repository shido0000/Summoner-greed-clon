import { useCallback, useEffect, useState } from 'react';
import { BattleView } from './components/BattleView';
import { CollectionView } from './components/CollectionView';
import { IdleRewardModal } from './components/IdleRewardModal';
import { MapSelectView } from './components/MapSelectView';
import { PortalView } from './components/PortalView';
import { UnityExplorerView } from './components/UnityExplorerView';
import { soundEngine } from './game/sound';
import { calculateIdleReward, loadSave, persistSave } from './game/storage';
import { AppRoute, IdleReward, MapId, SaveData } from './game/types';
import { ALL_UNITY_FILES } from './unity-docs';
import { buildZipBlob, triggerDownload } from './unity-docs/zipBuilder';

const NAV_ITEMS: { id: AppRoute; label: string }[] = [
  { id: 'battle', label: 'Batalla' },
  { id: 'portal', label: 'Portal' },
  { id: 'collection', label: 'Colección' },
  { id: 'maps', label: 'Mapas' },
  { id: 'unity', label: 'Código Unity' },
];

export default function App() {
  const [initial] = useState(() => loadSave());
  const [save, setSave] = useState<SaveData>(initial.save);
  const [pendingIdle, setPendingIdle] = useState<IdleReward | null>(initial.idleReward);
  const [route, setRoute] = useState<AppRoute>('battle');

  useEffect(() => {
    soundEngine.muted = save.muted;
  }, [save.muted]);

  // Guardado automático en localStorage cuando cambia el progreso
  useEffect(() => {
    const timer = window.setTimeout(() => persistSave(save), 350);
    return () => window.clearTimeout(timer);
  }, [save]);

  const handleUpdateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => updater(prev));
  }, []);

  const handleSelectMap = useCallback((mapId: MapId) => {
    setSave((prev) => ({ ...prev, selectedMapId: mapId }));
    setRoute('battle');
  }, []);

  const handleSimulateOffline = useCallback(() => {
    const reward = calculateIdleReward(save, 2 * 3600); // 2 horas simuladas
    if (reward) setPendingIdle(reward);
  }, [save]);

  const handleClaimIdle = useCallback(() => {
    if (!pendingIdle) return;
    soundEngine.playSummon(false);
    setSave((prev) => ({
      ...prev,
      gold: prev.gold + pendingIdle.goldEarned,
      orbs: prev.orbs + pendingIdle.orbsEarned,
      lastSavedAt: Date.now(),
    }));
    setPendingIdle(null);
  }, [pendingIdle]);

  const handleDownloadUnityZip = useCallback(() => {
    const files = ALL_UNITY_FILES.map((f) => ({
      path: f.path,
      content: f.code,
    }));
    const blob = buildZipBlob(files);
    triggerDownload(blob, 'SummonersGreed_Unity2D.zip');
  }, []);

  return (
    <div className="min-h-screen bg-[#0E1318] text-[#EEF1F4] flex flex-col">
      {/* Barra superior estricta de 3 zonas */}
      <header className="sticky top-0 z-40 bg-[#0E1318]/92 backdrop-blur-md border-b border-[#1E2732]">
        <div className="max-w-[1280px] mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-8">
          <button
            onClick={() => setRoute('battle')}
            className="font-display text-lg font-bold tracking-wide text-[#EEF1F4] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Summoner's Greed
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {NAV_ITEMS.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setRoute(item.id);
                  }}
                  className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#EEF1F4] border-[#E5A93C]'
                      : 'text-[#8A99A8] border-transparent hover:text-[#CBD5E1]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            onClick={handleDownloadUnityZip}
            className="px-4 py-2 rounded-lg bg-[#E5A93C] text-[#0E1318] text-xs font-semibold hover:bg-[#F0B84D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Descargar Unity
          </button>
        </div>

        {/* Navegación móvil compacta */}
        <nav className="flex md:hidden items-center justify-between px-3 pb-2 gap-1 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const active = route === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  soundEngine.playClick();
                  setRoute(item.id);
                }}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-[#1D2530] text-[#E5A93C]' : 'text-[#8A99A8]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Contenido principal */}
      <main className="flex-1">
        {route === 'battle' && (
          <BattleView
            save={save}
            onUpdateSave={handleUpdateSave}
            onSimulateOffline={handleSimulateOffline}
          />
        )}
        {route === 'portal' && (
          <PortalView save={save} onUpdateSave={handleUpdateSave} />
        )}
        {route === 'collection' && (
          <CollectionView save={save} onUpdateSave={handleUpdateSave} />
        )}
        {route === 'maps' && (
          <MapSelectView
            save={save}
            onSelectMap={handleSelectMap}
            onSimulateOffline={handleSimulateOffline}
          />
        )}
        {route === 'unity' && (
          <UnityExplorerView onDownloadZip={handleDownloadUnityZip} />
        )}
      </main>

      {pendingIdle && (
        <IdleRewardModal reward={pendingIdle} onClaim={handleClaimIdle} />
      )}
    </div>
  );
}
