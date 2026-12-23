import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Flame,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Snowflake,
  Trash2,
  Volume2,
  VolumeX,
  Zap,
  ArrowUpCircle,
} from 'lucide-react';
import {
  computeUnitStats,
  ELEMENT_META,
  ENEMIES,
  getAdjacentCellIndices,
  getElementMultiplier,
  MAP_LOOKUP,
  MONSTER_MAP,
  RARITY_META,
  SPELLS,
} from '../game/data';
import { soundEngine } from '../game/sound';
import {
  ActiveEnemy,
  ActiveProjectile,
  BarricadeState,
  FloatingText,
  Particle,
  SaveData,
  SpellId,
} from '../game/types';
import { MonsterGlyph } from './MonsterGlyph';

interface BattleViewProps {
  save: SaveData;
  onUpdateSave: (updater: (prev: SaveData) => SaveData) => void;
  onSimulateOffline: () => void;
}

const LOGICAL_W = 360;
const LOGICAL_H = 540;

// Posiciones de la cuadrícula 3x3 dentro del pasillo serpenteante
const CELL_CENTERS: { x: number; y: number }[] = [
  // Fila 0 (entre y=0.20 y y=0.50)
  { x: 108, y: 186 },
  { x: 180, y: 186 },
  { x: 252, y: 186 },
  // Fila 1 (justo encima de la segunda franja y=0.50)
  { x: 108, y: 270 },
  { x: 180, y: 270 },
  { x: 252, y: 270 },
  // Fila 2 (entre y=0.50 y y=0.78)
  { x: 108, y: 356 },
  { x: 180, y: 356 },
  { x: 252, y: 356 },
];

// Ajustar posiciones de la cuadrícula 3x3 para que estén en bandas limpias entre los tramos del camino
const GRID_POSITIONS: { x: number; y: number }[] = [
  { x: 108, y: 44 },
  { x: 180, y: 44 },
  { x: 252, y: 44 },
  { x: 108, y: 188 },
  { x: 180, y: 188 },
  { x: 252, y: 188 },
  { x: 108, y: 344 },
  { x: 180, y: 344 },
  { x: 252, y: 344 },
];
void CELL_CENTERS;

const CELL_SIZE = 54;

const SPELL_ICONS: Record<SpellId, React.ReactNode> = {
  fireball: <Flame className="w-4 h-4" />,
  freeze: <Snowflake className="w-4 h-4" />,
  lightning: <Zap className="w-4 h-4" />,
  rebuild: <Shield className="w-4 h-4" />,
};

interface SimulationRef {
  wave: number;
  waveActive: boolean;
  spawnQueue: { kind: keyof typeof ENEMIES; delay: number }[];
  spawnTimer: number;
  waveClearCooldown: number;
  chestHp: number;
  chestMaxHp: number;
  enemies: ActiveEnemy[];
  projectiles: ActiveProjectile[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  barricades: BarricadeState[];
  attackTimers: number[];
  spellCooldowns: Record<SpellId, number>;
  freezeOverlayTimer: number;
  lightningFlash: { x1: number; y1: number; x2: number; y2: number; life: number }[];
  nextUid: number;
  gameOver: boolean;
  killsThisRun: number;
}

function getPointOnSegment(
  waypoints: { x: number; y: number }[],
  segmentIndex: number,
  t: number
): { x: number; y: number } {
  const a = waypoints[Math.min(segmentIndex, waypoints.length - 1)];
  const b = waypoints[Math.min(segmentIndex + 1, waypoints.length - 1)];
  return {
    x: (a.x + (b.x - a.x) * t) * LOGICAL_W,
    y: (a.y + (b.y - a.y) * t) * LOGICAL_H,
  };
}

export function BattleView({ save, onUpdateSave, onSimulateOffline }: BattleViewProps) {
  const map = MAP_LOOKUP[save.selectedMapId];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [paused, setPaused] = useState(false);
  const [selectedCell, setSelectedCell] = useState<number | null>(1);
  const [placingMonsterId, setPlacingMonsterId] = useState<string | null>(null);

  // Estado reactivo ligero sincronizado desde el loop a ~6Hz para no re-renderizar en cada frame
  const [hud, setHud] = useState({
    wave: 1,
    chestHp: 100,
    chestMaxHp: 100,
    enemiesLeft: 0,
    waveActive: true,
    gameOver: false,
    kills: 0,
    spellCooldowns: { fireball: 0, freeze: 0, lightning: 0, rebuild: 0 } as Record<SpellId, number>,
  });

  const saveRef = useRef(save);
  saveRef.current = save;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const selectedCellRef = useRef(selectedCell);
  selectedCellRef.current = selectedCell;
  const onUpdateSaveRef = useRef(onUpdateSave);
  onUpdateSaveRef.current = onUpdateSave;

  const buildWaveQueue = useCallback((waveNumber: number) => {
    const queue: { kind: keyof typeof ENEMIES; delay: number }[] = [];
    const baseCount = Math.min(26, 6 + Math.floor(waveNumber * 1.45));
    for (let i = 0; i < baseCount; i++) {
      let kind: keyof typeof ENEMIES = 'peasant';
      const r = Math.random();
      if (waveNumber >= 4 && r > 0.78) kind = 'elite_knight';
      else if (waveNumber >= 3 && r > 0.56) kind = 'ice_mage';
      else if (waveNumber >= 2 && r > 0.36) kind = 'lumberjack';
      queue.push({ kind, delay: Math.max(0.42, 1.05 - waveNumber * 0.03) });
    }
    if (waveNumber % 5 === 0) {
      queue.push({ kind: 'boss', delay: 1.4 });
    }
    return queue;
  }, []);

  const createInitialSim = useCallback((): SimulationRef => {
    const currentMap = MAP_LOOKUP[saveRef.current.selectedMapId];
    return {
      wave: 1,
      waveActive: true,
      spawnQueue: buildWaveQueue(1),
      spawnTimer: 0.4,
      waveClearCooldown: 0,
      chestHp: 100,
      chestMaxHp: 100,
      enemies: [],
      projectiles: [],
      particles: [],
      floatingTexts: [],
      barricades: currentMap.barricades.map((b) => {
        const pt = getPointOnSegment(currentMap.waypoints, b.waypointIndex, b.t);
        return {
          id: b.id,
          x: pt.x,
          y: pt.y,
          hp: b.maxHp,
          maxHp: b.maxHp,
          hitFlash: 0,
        };
      }),
      attackTimers: Array(9).fill(0),
      spellCooldowns: { fireball: 0, freeze: 0, lightning: 0, rebuild: 0 },
      freezeOverlayTimer: 0,
      lightningFlash: [],
      nextUid: 1,
      gameOver: false,
      killsThisRun: 0,
    };
  }, [buildWaveQueue]);

  const simRef = useRef<SimulationRef>(createInitialSim());

  const resetBattle = useCallback(() => {
    simRef.current = createInitialSim();
    setPaused(false);
    setHud({
      wave: 1,
      chestHp: 100,
      chestMaxHp: 100,
      enemiesLeft: simRef.current.spawnQueue.length,
      waveActive: true,
      gameOver: false,
      kills: 0,
      spellCooldowns: { fireball: 0, freeze: 0, lightning: 0, rebuild: 0 },
    });
    soundEngine.playClick();
  }, [createInitialSim]);

  // Reiniciar al cambiar de mapa
  useEffect(() => {
    resetBattle();
  }, [save.selectedMapId, resetBattle]);

  const spawnBurst = (sim: SimulationRef, x: number, y: number, color: string, count = 8, speed = 80) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.7);
      sim.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.35 + Math.random() * 0.2,
        maxLife: 0.55,
        size: 2.5 + Math.random() * 2.5,
        color,
      });
    }
  };

  const triggerSpell = useCallback((spellId: SpellId) => {
    const sim = simRef.current;
    if (sim.gameOver) return;
    const def = SPELLS.find((s) => s.id === spellId);
    if (!def || sim.spellCooldowns[spellId] > 0) return;

    sim.spellCooldowns[spellId] = def.cooldown;
    soundEngine.playSpell(spellId);

    const currentMap = MAP_LOOKUP[saveRef.current.selectedMapId];
    const waveScale = 1 + (sim.wave - 1) * 0.28;

    if (spellId === 'fireball') {
      const target = [...sim.enemies].sort(
        (a, b) => b.waypointIndex + b.progressOnSegment - (a.waypointIndex + a.progressOnSegment)
      )[0];
      const cx = target ? target.x : LOGICAL_W / 2;
      const cy = target ? target.y : LOGICAL_H * 0.45;
      const dmg = Math.round(145 * waveScale);
      spawnBurst(sim, cx, cy, '#E86E3C', 24, 145);
      sim.floatingTexts.push({ x: cx, y: cy - 16, text: `-${dmg} AoE`, color: '#F59E0B', life: 0.8, maxLife: 0.8, large: true });
      for (const e of sim.enemies) {
        if (Math.hypot(e.x - cx, e.y - cy) <= 78) {
          const { multiplier } = getElementMultiplier('fire', e.element);
          e.hp -= Math.round(dmg * multiplier);
          e.hitFlashTimer = 0.2;
        }
      }
    } else if (spellId === 'freeze') {
      sim.freezeOverlayTimer = 3.5;
      for (const e of sim.enemies) {
        e.freezeTimer = Math.max(e.freezeTimer, 3.5);
        spawnBurst(sim, e.x, e.y, '#7DD3FC', 6, 48);
      }
      sim.floatingTexts.push({ x: LOGICAL_W / 2, y: 120, text: 'CONGELADOS', color: '#7DD3FC', life: 1.0, maxLife: 1.0, large: true });
    } else if (spellId === 'lightning') {
      const sorted = [...sim.enemies]
        .sort((a, b) => b.hp - a.hp)
        .slice(0, 3);
      const dmg = Math.round(210 * waveScale);
      for (const e of sorted) {
        const { multiplier } = getElementMultiplier('lightning', e.element);
        const finalDmg = Math.round(dmg * multiplier);
        e.hp -= finalDmg;
        e.hitFlashTimer = 0.25;
        sim.lightningFlash.push({ x1: e.x + (Math.random() - 0.5) * 28, y1: 0, x2: e.x, y2: e.y, life: 0.35 });
        spawnBurst(sim, e.x, e.y, '#FDE047', 12, 95);
        sim.floatingTexts.push({ x: e.x, y: e.y - 12, text: `-${finalDmg}`, color: '#FDE047', life: 0.7, maxLife: 0.7 });
      }
      if (sorted.length === 0) {
        sim.lightningFlash.push({ x1: LOGICAL_W / 2, y1: 0, x2: LOGICAL_W / 2, y2: 260, life: 0.3 });
      }
    } else if (spellId === 'rebuild') {
      for (const b of sim.barricades) {
        b.hp = b.maxHp;
        spawnBurst(sim, b.x, b.y, '#D4A359', 12, 70);
      }
      const heal = Math.round(sim.chestMaxHp * 0.12);
      sim.chestHp = Math.min(sim.chestMaxHp, sim.chestHp + heal);
      sim.floatingTexts.push({
        x: LOGICAL_W / 2,
        y: LOGICAL_H * 0.86,
        text: `+${heal} HP · Rocas`,
        color: '#86EFAC',
        life: 0.95,
        maxLife: 0.95,
      });
      void currentMap;
    }
  }, []);

  // Atajos de teclado 1–4 para hechizos y Espacio para pausa
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === '1') triggerSpell('fireball');
      else if (e.key === '2') triggerSpell('freeze');
      else if (e.key === '3') triggerSpell('lightning');
      else if (e.key === '4') triggerSpell('rebuild');
      else if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [triggerSpell]);

  // Bucle principal de simulación + render en Canvas 2D
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_W * dpr;
    canvas.height = LOGICAL_H * dpr;

    let rafId = 0;
    let lastTime = performance.now();
    let uiSyncTimer = 0;

    const drawFrame = (sim: SimulationRef) => {
      const currentSave = saveRef.current;
      const currentMap = MAP_LOOKUP[currentSave.selectedMapId];

      ctx.save();
      ctx.scale(dpr, dpr);

      // Fondo del terreno
      ctx.fillStyle = currentMap.groundColor;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Textura de losas muy sutil
      ctx.strokeStyle = 'rgba(255,255,255,0.03)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= LOGICAL_W; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, LOGICAL_H);
        ctx.stroke();
      }
      for (let y = 0; y <= LOGICAL_H; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(LOGICAL_W, y);
        ctx.stroke();
      }

      // Camino de enemigos
      const drawPath = (strokeWidth: number, color: string) => {
        ctx.beginPath();
        currentMap.waypoints.forEach((wp, i) => {
          const px = wp.x * LOGICAL_W;
          const py = wp.y * LOGICAL_H;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.strokeStyle = color;
        ctx.lineWidth = strokeWidth;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.stroke();
      };
      drawPath(44, 'rgba(0,0,0,0.38)');
      drawPath(38, currentMap.pathTint);
      drawPath(2, 'rgba(255,255,255,0.08)');

      // Entrada de enemigos (flecha superior sutil)
      const entry = currentMap.waypoints[0];
      ctx.fillStyle = '#DC4C4C';
      ctx.beginPath();
      ctx.moveTo(entry.x * LOGICAL_W - 8, 8);
      ctx.lineTo(entry.x * LOGICAL_W + 8, 8);
      ctx.lineTo(entry.x * LOGICAL_W, 20);
      ctx.closePath();
      ctx.fill();

      // Barricadas de roca sobre el camino
      for (const b of sim.barricades) {
        if (b.hp <= 0) {
          // Ruinas
          ctx.fillStyle = 'rgba(120,115,105,0.3)';
          ctx.beginPath();
          ctx.arc(b.x, b.y, 10, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        ctx.fillStyle = b.hitFlash > 0 ? '#E8C49A' : '#6A655D';
        ctx.strokeStyle = '#332F2A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(b.x - 16, b.y - 12, 32, 24, 5);
        ctx.fill();
        ctx.stroke();

        // Barra vida barricada
        const ratio = Math.max(0, b.hp / b.maxHp);
        ctx.fillStyle = '#0E1318';
        ctx.fillRect(b.x - 15, b.y + 15, 30, 4);
        ctx.fillStyle = ratio > 0.4 ? '#D4A359' : '#DC4C4C';
        ctx.fillRect(b.x - 15, b.y + 15, 30 * ratio, 4);
      }

      // Enlaces visuales de sinergia de Tótems Speedy / Mighty
      for (let i = 0; i < 9; i++) {
        const id = currentSave.gridSlots[i];
        if (!id) continue;
        const def = MONSTER_MAP[id];
        if (!def || def.role === 'attacker') continue;
        const from = GRID_POSITIONS[i];
        const adj = getAdjacentCellIndices(i);
        for (const ni of adj) {
          const nid = currentSave.gridSlots[ni];
          if (!nid || MONSTER_MAP[nid]?.role !== 'attacker') continue;
          const to = GRID_POSITIONS[ni];
          ctx.strokeStyle = def.role === 'totem_speed' ? 'rgba(60, 174, 163, 0.55)' : 'rgba(217, 119, 54, 0.55)';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(from.x, from.y);
          ctx.lineTo(to.x, to.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // Círculo de rango para la celda seleccionada
      const sel = selectedCellRef.current;
      if (sel !== null) {
        const selId = currentSave.gridSlots[sel];
        const pos = GRID_POSITIONS[sel];
        if (selId && currentSave.ownedMonsters[selId]) {
          const def = MONSTER_MAP[selId];
          if (def.role === 'attacker') {
            const stats = computeUnitStats(
              currentSave.ownedMonsters[selId],
              sel,
              currentSave.gridSlots,
              currentSave.ownedMonsters
            );
            const radiusPx = stats.rangeCells * CELL_SIZE;
            ctx.fillStyle = `${def.color}18`;
            ctx.strokeStyle = `${def.color}88`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, radiusPx, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
      }

      // Cuadrícula 3x3 de defensa
      for (let i = 0; i < 9; i++) {
        const pos = GRID_POSITIONS[i];
        const isSelected = sel === i;
        ctx.fillStyle = isSelected ? 'rgba(229,169,60,0.16)' : 'rgba(14,19,24,0.68)';
        ctx.strokeStyle = isSelected ? '#E5A93C' : currentMap.gridColor;
        ctx.lineWidth = isSelected ? 2 : 1.25;
        ctx.beginPath();
        ctx.roundRect(pos.x - CELL_SIZE / 2, pos.y - CELL_SIZE / 2, CELL_SIZE, CELL_SIZE, 8);
        ctx.fill();
        ctx.stroke();

        const monsterId = currentSave.gridSlots[i];
        if (monsterId && currentSave.ownedMonsters[monsterId]) {
          const def = MONSTER_MAP[monsterId];
          const owned = currentSave.ownedMonsters[monsterId];
          const rColor = RARITY_META[def.rarity].color;

          // Sombra de base
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.beginPath();
          ctx.ellipse(pos.x, pos.y + 13, 14, 6, 0, 0, Math.PI * 2);
          ctx.fill();

          // Anillo de evolución
          if (owned.evolved) {
            ctx.strokeStyle = '#E5A93C';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, 20, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Forma geométrica placeholder del monstruo
          ctx.fillStyle = def.color;
          ctx.strokeStyle = rColor;
          ctx.lineWidth = 2;
          const r = 14;
          if (def.shape === 'circle') {
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else if (def.shape === 'square') {
            ctx.beginPath();
            ctx.roundRect(pos.x - 13, pos.y - 13, 26, 26, 4);
            ctx.fill();
            ctx.stroke();
          } else if (def.shape === 'diamond') {
            ctx.beginPath();
            ctx.moveTo(pos.x, pos.y - r - 2);
            ctx.lineTo(pos.x + r + 1, pos.y);
            ctx.lineTo(pos.x, pos.y + r + 2);
            ctx.lineTo(pos.x - r - 1, pos.y);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (def.shape === 'triangle') {
            ctx.beginPath();
            ctx.moveTo(pos.x, pos.y - r - 1);
            ctx.lineTo(pos.x + r + 2, pos.y + r - 1);
            ctx.lineTo(pos.x - r - 2, pos.y + r - 1);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.beginPath();
            for (let k = 0; k < 6; k++) {
              const a = (Math.PI / 3) * k - Math.PI / 6;
              const px = pos.x + Math.cos(a) * (r + 1);
              const py = pos.y + Math.sin(a) * (r + 1);
              if (k === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }

          // Indicador de nivel
          ctx.fillStyle = '#0E1318';
          ctx.fillRect(pos.x - 10, pos.y + 13, 20, 12);
          ctx.fillStyle = '#EEF1F4';
          ctx.font = '600 9px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`L${owned.level}`, pos.x, pos.y + 19);

          // Marca breve de tótem
          if (def.role !== 'attacker') {
            ctx.fillStyle = '#0E1318';
            ctx.font = '700 8px "JetBrains Mono", monospace';
            ctx.fillText(def.role === 'totem_speed' ? 'SPD' : 'DMG', pos.x, pos.y);
          }
        }
      }

      // Cofre del tesoro (objetivo a defender)
      const chestX = LOGICAL_W * 0.5;
      const chestY = LOGICAL_H * 0.91;
      ctx.fillStyle = '#8C5B23';
      ctx.strokeStyle = '#E5A93C';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(chestX - 24, chestY - 16, 48, 30, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E5A93C';
      ctx.fillRect(chestX - 24, chestY - 3, 48, 4);
      ctx.fillRect(chestX - 5, chestY - 7, 10, 10);

      // Enemigos
      for (const e of sim.enemies) {
        // Sombra
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + e.radius - 2, e.radius * 0.9, e.radius * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Cuerpo
        ctx.fillStyle = e.hitFlashTimer > 0 ? '#FFFFFF' : e.freezeTimer > 0 ? '#7DD3FC' : e.color;
        ctx.strokeStyle = e.kind === 'boss' ? '#FDE047' : '#0E1318';
        ctx.lineWidth = e.kind === 'boss' ? 2.5 : 1.6;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Barra de vida enemigo
        const bw = e.kind === 'boss' ? 40 : 24;
        const hpRatio = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = '#0E1318';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 8, bw, 4);
        ctx.fillStyle = e.kind === 'boss' ? '#F59E0B' : '#DC4C4C';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 8, bw * hpRatio, 4);
      }

      // Proyectiles
      for (const p of sim.projectiles) {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rayos activos
      for (const lf of sim.lightningFlash) {
        ctx.strokeStyle = `rgba(253, 224, 71, ${Math.min(1, lf.life * 3)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(lf.x1, lf.y1);
        ctx.lineTo((lf.x1 + lf.x2) / 2 - 10, (lf.y1 + lf.y2) / 2);
        ctx.lineTo(lf.x2, lf.y2);
        ctx.stroke();
      }

      // Partículas
      for (const pt of sim.particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Velo sutil de congelación
      if (sim.freezeOverlayTimer > 0) {
        ctx.fillStyle = `rgba(94, 194, 230, ${Math.min(0.14, sim.freezeOverlayTimer * 0.05)})`;
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      }

      // Textos flotantes de daño / recompensas
      ctx.textAlign = 'center';
      for (const ft of sim.floatingTexts) {
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.font = ft.large ? '700 13px "JetBrains Mono", monospace' : '600 11px "JetBrains Mono", monospace';
        ctx.fillStyle = '#0E1318';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore();
    };

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const sim = simRef.current;
      const currentSave = saveRef.current;
      const currentMap = MAP_LOOKUP[currentSave.selectedMapId];

      if (!pausedRef.current && !sim.gameOver) {
        const dt = rawDt * currentSave.gameSpeed;

        // Cooldowns de hechizos
        for (const k of Object.keys(sim.spellCooldowns) as SpellId[]) {
          if (sim.spellCooldowns[k] > 0) {
            sim.spellCooldowns[k] = Math.max(0, sim.spellCooldowns[k] - dt);
          }
        }
        if (sim.freezeOverlayTimer > 0) {
          sim.freezeOverlayTimer = Math.max(0, sim.freezeOverlayTimer - dt);
        }

        // Oleadas / spawn de enemigos
        if (sim.spawnQueue.length > 0) {
          sim.spawnTimer -= dt;
          if (sim.spawnTimer <= 0) {
            const next = sim.spawnQueue.shift()!;
            const tpl = ENEMIES[next.kind];
            const waveScale = Math.pow(1.16, sim.wave - 1) * currentMap.difficultyMultiplier;
            const start = currentMap.waypoints[0];
            sim.enemies.push({
              uid: sim.nextUid++,
              kind: tpl.kind,
              name: tpl.kind === 'boss' ? currentMap.bossName : tpl.name,
              element: tpl.element,
              hp: Math.round(tpl.baseHp * waveScale),
              maxHp: Math.round(tpl.baseHp * waveScale),
              speed: tpl.baseSpeed,
              baseSpeed: tpl.baseSpeed,
              chestDamage: tpl.chestDamage,
              goldReward: Math.round(tpl.goldReward * currentMap.goldMultiplier * (1 + (sim.wave - 1) * 0.12)),
              orbChance: tpl.orbChance,
              color: tpl.color,
              radius: tpl.radius,
              waypointIndex: 0,
              progressOnSegment: 0,
              x: start.x * LOGICAL_W,
              y: start.y * LOGICAL_H,
              freezeTimer: 0,
              hitFlashTimer: 0,
              blockedByBarricadeId: null,
              attackCooldown: 0,
            });
            if (tpl.kind === 'boss') {
              soundEngine.playBossHorn();
              sim.floatingTexts.push({
                x: LOGICAL_W / 2,
                y: 86,
                text: `JEFE: ${currentMap.bossName}`,
                color: '#F59E0B',
                life: 1.5,
                maxLife: 1.5,
                large: true,
              });
            }
            sim.spawnTimer = next.delay;
          }
        } else if (sim.enemies.length === 0) {
          sim.waveClearCooldown += dt;
          if (sim.waveClearCooldown >= 1.4) {
            sim.waveClearCooldown = 0;
            const clearedWave = sim.wave;
            sim.wave += 1;
            sim.spawnQueue = buildWaveQueue(sim.wave);
            const bonusOrbs = currentMap.orbBonus + (clearedWave % 5 === 0 ? 5 : 0);
            const bonusGold = Math.round(25 * currentMap.goldMultiplier);
            onUpdateSaveRef.current((prev) => ({
              ...prev,
              gold: prev.gold + bonusGold,
              orbs: prev.orbs + bonusOrbs,
              bestWaveByMap: {
                ...prev.bestWaveByMap,
                [prev.selectedMapId]: Math.max(prev.bestWaveByMap[prev.selectedMapId] || 0, sim.wave),
              },
            }));
            sim.floatingTexts.push({
              x: LOGICAL_W / 2,
              y: 120,
              text: `OLEADA ${sim.wave} (+${bonusOrbs} orbes)`,
              color: '#E5A93C',
              life: 1.3,
              maxLife: 1.3,
              large: true,
            });
          }
        }

        // Ataques de monstruos en la cuadrícula 3x3
        for (let i = 0; i < 9; i++) {
          const monsterId = currentSave.gridSlots[i];
          if (!monsterId) continue;
          const owned = currentSave.ownedMonsters[monsterId];
          const def = MONSTER_MAP[monsterId];
          if (!owned || !def || def.role !== 'attacker') continue;

          const stats = computeUnitStats(owned, i, currentSave.gridSlots, currentSave.ownedMonsters);
          sim.attackTimers[i] -= dt;
          if (sim.attackTimers[i] > 0) continue;

          const pos = GRID_POSITIONS[i];
          const rangePx = stats.rangeCells * CELL_SIZE;

          let bestTarget: ActiveEnemy | null = null;
          let bestProgress = -1;
          for (const e of sim.enemies) {
            if (e.hp <= 0) continue;
            if (Math.hypot(e.x - pos.x, e.y - pos.y) <= rangePx) {
              const prog = e.waypointIndex + e.progressOnSegment;
              if (prog > bestProgress) {
                bestProgress = prog;
                bestTarget = e;
              }
            }
          }

          if (bestTarget) {
            sim.attackTimers[i] = 1 / Math.max(0.2, stats.attackSpeed);
            const splash = def.id === 'draco_igneo' || def.id === 'golem_basalto' || def.id === 'bruja_escarcha' ? 42 : 0;
            sim.projectiles.push({
              uid: sim.nextUid++,
              x: pos.x,
              y: pos.y,
              targetUid: bestTarget.uid,
              speed: 310,
              damage: stats.damage,
              element: def.element,
              color: ELEMENT_META[def.element].color,
              splashRadius: splash,
            });
            soundEngine.playShoot();
          }
        }

        // Actualizar proyectiles
        for (let i = sim.projectiles.length - 1; i >= 0; i--) {
          const p = sim.projectiles[i];
          const target = sim.enemies.find((e) => e.uid === p.targetUid && e.hp > 0);
          if (!target) {
            sim.projectiles.splice(i, 1);
            continue;
          }
          const dx = target.x - p.x;
          const dy = target.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= p.speed * dt + 8) {
            const hitList =
              p.splashRadius > 0
                ? sim.enemies.filter((e) => Math.hypot(e.x - target.x, e.y - target.y) <= p.splashRadius)
                : [target];

            for (const h of hitList) {
              const { multiplier, relation } = getElementMultiplier(p.element, h.element);
              const dmg = Math.max(1, Math.round(p.damage * multiplier));
              h.hp -= dmg;
              h.hitFlashTimer = 0.1;
              if (p.element === 'ice') {
                h.freezeTimer = Math.max(h.freezeTimer, 0.55);
              }
              sim.floatingTexts.push({
                x: h.x + (Math.random() - 0.5) * 14,
                y: h.y - 10,
                text: `${dmg}${relation === 'strong' ? '!' : ''}`,
                color: relation === 'strong' ? '#FDE047' : relation === 'weak' ? '#9BA8B4' : '#EEF1F4',
                life: 0.45,
                maxLife: 0.45,
              });
            }
            spawnBurst(sim, target.x, target.y, p.color, p.splashRadius > 0 ? 10 : 4, 65);
            soundEngine.playHit();
            sim.projectiles.splice(i, 1);
          } else {
            p.x += (dx / dist) * p.speed * dt;
            p.y += (dy / dist) * p.speed * dt;
          }
        }

        // Actualizar enemigos y bajas
        let goldGain = 0;
        let orbGain = 0;

        for (let i = sim.enemies.length - 1; i >= 0; i--) {
          const e = sim.enemies[i];
          if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
          if (e.freezeTimer > 0) e.freezeTimer = Math.max(0, e.freezeTimer - dt);

          if (e.hp <= 0) {
            goldGain += e.goldReward;
            if (Math.random() < e.orbChance) {
              orbGain += e.kind === 'boss' ? 4 : 1;
            }
            sim.killsThisRun += 1;
            spawnBurst(sim, e.x, e.y, e.color, e.kind === 'boss' ? 24 : 9, 95);
            soundEngine.playKill();
            sim.enemies.splice(i, 1);
            continue;
          }

          if (e.freezeTimer > 0) continue;

          // Comprobar si está bloqueado por una barricada viva
          const blocking = sim.barricades.find(
            (b) => b.hp > 0 && Math.hypot(e.x - b.x, e.y - b.y) < 22
          );
          if (blocking) {
            e.attackCooldown -= dt;
            if (e.attackCooldown <= 0) {
              blocking.hp = Math.max(0, blocking.hp - (e.kind === 'boss' ? 45 : 18));
              blocking.hitFlash = 0.14;
              e.attackCooldown = 0.9;
            }
            continue;
          }

          // Avanzar por waypoints
          const a = currentMap.waypoints[e.waypointIndex];
          const b = currentMap.waypoints[e.waypointIndex + 1];
          if (!a || !b) {
            // Llegó al cofre
            sim.chestHp = Math.max(0, sim.chestHp - e.chestDamage);
            spawnBurst(sim, e.x, e.y, '#DC4C4C', 14, 90);
            sim.floatingTexts.push({
              x: LOGICAL_W * 0.5,
              y: LOGICAL_H * 0.85,
              text: `-${e.chestDamage} HP`,
              color: '#DC4C4C',
              life: 0.75,
              maxLife: 0.75,
            });
            sim.enemies.splice(i, 1);
            if (sim.chestHp <= 0) {
              sim.gameOver = true;
            }
            continue;
          }

          const segLen = Math.max(0.01, Math.hypot(b.x - a.x, b.y - a.y));
          e.progressOnSegment += (e.baseSpeed / segLen) * dt;
          while (e.progressOnSegment >= 1 && e.waypointIndex < currentMap.waypoints.length - 1) {
            e.progressOnSegment -= 1;
            e.waypointIndex += 1;
          }
          const pt = getPointOnSegment(currentMap.waypoints, e.waypointIndex, e.progressOnSegment);
          e.x = pt.x;
          e.y = pt.y;
        }

        if (goldGain > 0 || orbGain > 0) {
          onUpdateSaveRef.current((prev) => ({
            ...prev,
            gold: prev.gold + goldGain,
            orbs: prev.orbs + orbGain,
          }));
        }

        // Barricade flashes
        for (const b of sim.barricades) {
          if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
        }

        // Partículas y textos flotantes
        for (let i = sim.particles.length - 1; i >= 0; i--) {
          const pt = sim.particles[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= dt;
          if (pt.life <= 0) sim.particles.splice(i, 1);
        }
        for (let i = sim.floatingTexts.length - 1; i >= 0; i--) {
          const ft = sim.floatingTexts[i];
          ft.y -= 26 * dt;
          ft.life -= dt;
          if (ft.life <= 0) sim.floatingTexts.splice(i, 1);
        }
        for (let i = sim.lightningFlash.length - 1; i >= 0; i--) {
          sim.lightningFlash[i].life -= dt;
          if (sim.lightningFlash[i].life <= 0) sim.lightningFlash.splice(i, 1);
        }
      }

      drawFrame(sim);

      uiSyncTimer += rawDt;
      if (uiSyncTimer >= 0.14) {
        uiSyncTimer = 0;
        setHud({
          wave: sim.wave,
          chestHp: sim.chestHp,
          chestMaxHp: sim.chestMaxHp,
          enemiesLeft: sim.enemies.length + sim.spawnQueue.length,
          waveActive: sim.waveActive,
          gameOver: sim.gameOver,
          kills: sim.killsThisRun,
          spellCooldowns: { ...sim.spellCooldowns },
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [buildWaveQueue]);

  // Manejo de clic en el canvas para seleccionar / colocar / intercambiar en la cuadrícula 3x3
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * LOGICAL_W;
    const y = ((e.clientY - rect.top) / rect.height) * LOGICAL_H;

    let hitCell: number | null = null;
    for (let i = 0; i < 9; i++) {
      const p = GRID_POSITIONS[i];
      if (Math.abs(x - p.x) <= CELL_SIZE / 2 + 4 && Math.abs(y - p.y) <= CELL_SIZE / 2 + 4) {
        hitCell = i;
        break;
      }
    }
    if (hitCell === null) return;

    soundEngine.playClick();

    // Si el usuario eligió un monstruo del banco para colocarlo
    if (placingMonsterId) {
      onUpdateSave((prev) => {
        const nextSlots = [...prev.gridSlots];
        const prevIdx = nextSlots.indexOf(placingMonsterId);
        const occupant = nextSlots[hitCell!];
        nextSlots[hitCell!] = placingMonsterId;
        if (prevIdx !== -1 && prevIdx !== hitCell) {
          nextSlots[prevIdx] = occupant;
        }
        return { ...prev, gridSlots: nextSlots };
      });
      setSelectedCell(hitCell);
      setPlacingMonsterId(null);
      return;
    }

    // Si ya había una celda seleccionada y pulsa otra, permitir intercambiar fácilmente
    if (selectedCell !== null && selectedCell !== hitCell && save.gridSlots[selectedCell] && !save.gridSlots[hitCell]) {
      onUpdateSave((prev) => {
        const nextSlots = [...prev.gridSlots];
        nextSlots[hitCell!] = nextSlots[selectedCell];
        nextSlots[selectedCell] = null;
        return { ...prev, gridSlots: nextSlots };
      });
      setSelectedCell(hitCell);
      return;
    }

    setSelectedCell(hitCell);
  };

  const selectedMonsterId = selectedCell !== null ? save.gridSlots[selectedCell] : null;
  const selectedOwned = selectedMonsterId ? save.ownedMonsters[selectedMonsterId] : null;
  const selectedDef = selectedMonsterId ? MONSTER_MAP[selectedMonsterId] : null;
  const selectedStats =
    selectedOwned && selectedCell !== null
      ? computeUnitStats(selectedOwned, selectedCell, save.gridSlots, save.ownedMonsters)
      : null;

  const ownedList = useMemo(
    () =>
      Object.values(save.ownedMonsters)
        .map((o) => ({ owned: o, def: MONSTER_MAP[o.monsterId] }))
        .filter((x) => Boolean(x.def))
        .sort((a, b) => RARITY_META[b.def.rarity].order - RARITY_META[a.def.rarity].order),
    [save.ownedMonsters]
  );

  const handleUpgradeSelected = () => {
    if (!selectedOwned || !selectedStats || save.gold < selectedStats.upgradeCost) return;
    soundEngine.playUpgrade();
    onUpdateSave((prev) => ({
      ...prev,
      gold: prev.gold - selectedStats.upgradeCost,
      ownedMonsters: {
        ...prev.ownedMonsters,
        [selectedOwned.monsterId]: {
          ...prev.ownedMonsters[selectedOwned.monsterId],
          level: prev.ownedMonsters[selectedOwned.monsterId].level + 1,
        },
      },
    }));
  };

  const handleRemoveFromCell = () => {
    if (selectedCell === null) return;
    soundEngine.playClick();
    onUpdateSave((prev) => {
      const next = [...prev.gridSlots];
      next[selectedCell] = null;
      return { ...prev, gridSlots: next };
    });
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-6">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,440px)_1fr] gap-6 items-start">
        {/* Columna izquierda: Arena Portrait 3x3 + HUD + Hechizos */}
        <div className="flex flex-col gap-3">
          {/* HUD superior compacto */}
          <div className="flex items-center justify-between gap-2 bg-[#151C24] border border-[#25303C] rounded-xl px-4 py-2.5">
            <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
              <div>
                <div className="text-[10px] text-[#8A99A8] font-sans">Oro</div>
                <div className="text-sm font-semibold text-[#E5A93C]">{save.gold}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#8A99A8] font-sans">Orbes</div>
                <div className="text-sm font-semibold text-[#7DD3FC]">{save.orbs}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#8A99A8] font-sans">Oleada</div>
                <div className="text-sm font-semibold text-[#EEF1F4]">{hud.wave}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#8A99A8] font-sans">Cofre</div>
                <div className="text-sm font-semibold text-[#DC6868]">
                  {hud.chestHp}/{hud.chestMaxHp}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onUpdateSave((prev) => ({ ...prev, gameSpeed: prev.gameSpeed === 1 ? 2 : 1 }));
                }}
                className={`px-2.5 py-1.5 text-xs font-mono font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  save.gameSpeed === 2
                    ? 'bg-[#E5A93C] text-[#0E1318] border-[#E5A93C]'
                    : 'bg-[#0E1318] text-[#CBD5E1] border-[#2C3745] hover:border-[#475569]'
                }`}
                title="Cambiar velocidad de juego"
              >
                x{save.gameSpeed}
              </button>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setPaused((p) => !p);
                }}
                className="p-1.5 rounded-md border border-[#2C3745] bg-[#0E1318] text-[#CBD5E1] hover:border-[#475569] cursor-pointer"
                aria-label={paused ? 'Reanudar partida' : 'Pausar partida'}
              >
                {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>
              <button
                onClick={() => {
                  const nextMuted = !save.muted;
                  soundEngine.muted = nextMuted;
                  onUpdateSave((prev) => ({ ...prev, muted: nextMuted }));
                }}
                className="p-1.5 rounded-md border border-[#2C3745] bg-[#0E1318] text-[#CBD5E1] hover:border-[#475569] cursor-pointer"
                aria-label={save.muted ? 'Activar sonido' : 'Silenciar'}
              >
                {save.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Canvas principal */}
          <div className="relative rounded-xl overflow-hidden border border-[#25303C] bg-[#0E1318] shadow-lg mx-auto w-full max-w-[440px]">
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              className="block w-full h-auto cursor-pointer touch-manipulation"
              style={{ aspectRatio: `${LOGICAL_W} / ${LOGICAL_H}` }}
            />

            {placingMonsterId && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-[#0E1318]/92 border border-[#E5A93C] px-3 py-1.5 rounded-md text-xs text-[#F3D18E] whitespace-nowrap">
                Toca una celda 3x3 para colocar a {MONSTER_MAP[placingMonsterId]?.name}
              </div>
            )}

            {paused && !hud.gameOver && (
              <div className="absolute inset-0 bg-[#0E1318]/65 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3">
                <div className="font-display text-2xl font-bold text-[#EEF1F4]">Partida en pausa</div>
                <button
                  onClick={() => setPaused(false)}
                  className="px-5 py-2 rounded-lg bg-[#E5A93C] text-[#0E1318] text-sm font-semibold hover:bg-[#F0B84D] transition-colors cursor-pointer"
                >
                  Reanudar
                </button>
              </div>
            )}

            {hud.gameOver && (
              <div className="absolute inset-0 bg-[#0E1318]/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-6 text-center">
                <div className="font-display text-2xl font-bold text-[#E05D5D]">Cofre destruido</div>
                <div className="text-sm text-[#CBD5E1] font-mono tabular-nums">
                  Oleada alcanzada: {hud.wave} · Bajas: {hud.kills}
                </div>
                <button
                  onClick={resetBattle}
                  className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E5A93C] text-[#0E1318] text-sm font-semibold hover:bg-[#F0B84D] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Jugar de nuevo
                </button>
              </div>
            )}
          </div>

          {/* Barra de 4 hechizos activos con cooldown */}
          <div className="grid grid-cols-4 gap-2">
            {SPELLS.map((spell) => {
              const cd = hud.spellCooldowns[spell.id] || 0;
              const pct = Math.min(100, (cd / spell.cooldown) * 100);
              const ready = cd <= 0 && !hud.gameOver;
              return (
                <button
                  key={spell.id}
                  onClick={() => triggerSpell(spell.id)}
                  disabled={!ready}
                  className={`relative overflow-hidden rounded-lg border px-2 py-2.5 text-left transition-colors cursor-pointer ${
                    ready
                      ? 'bg-[#151C24] border-[#2D3947] hover:border-[#E5A93C] text-[#EEF1F4]'
                      : 'bg-[#10161D] border-[#1F2833] text-[#738396] cursor-not-allowed'
                  }`}
                >
                  {pct > 0 && (
                    <div
                      className="absolute inset-x-0 bottom-0 bg-[#E5A93C]/18 pointer-events-none"
                      style={{ height: `${pct}%` }}
                    />
                  )}
                  <div className="relative flex items-center justify-between mb-1">
                    <span style={{ color: ready ? ELEMENT_META[spell.element].color : '#64748B' }}>
                      {SPELL_ICONS[spell.id]}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-[#8A99A8]">
                      {cd > 0 ? `${Math.ceil(cd)}s` : spell.hotkey}
                    </span>
                  </div>
                  <div className="relative text-[11px] font-medium truncate">{spell.name}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Columna derecha: Panel táctico */}
        <div className="flex flex-col gap-5">
          {/* Información del mapa actual */}
          <div className="bg-[#151C24] border border-[#25303C] rounded-xl p-5 flex items-center justify-between gap-4">
            <div>
              <div className="text-xs text-[#8A99A8]">
                {map.subtitle} · Dificultad {map.difficultyLabel} · Jefe cada 5 oleadas: {map.bossName}
              </div>
              <h1 className="font-display text-2xl font-bold text-[#EEF1F4] mt-1">{map.name}</h1>
              <div className="text-xs text-[#9BA8B4] font-mono tabular-nums mt-1">
                Enemigos restantes: {hud.enemiesLeft} · Récord: Oleada {save.bestWaveByMap[save.selectedMapId] || 1}
              </div>
            </div>
            <div className="flex flex-col gap-2 shrink-0">
              <button
                onClick={resetBattle}
                className="px-3.5 py-2 rounded-lg border border-[#2C3745] bg-[#0E1318] text-xs font-medium text-[#CBD5E1] hover:border-[#475569] transition-colors whitespace-nowrap cursor-pointer"
              >
                Reiniciar oleada
              </button>
              <button
                onClick={onSimulateOffline}
                className="px-3.5 py-2 rounded-lg border border-[#3B3322] bg-[#1D1A12] text-xs font-medium text-[#E5A93C] hover:border-[#E5A93C] transition-colors whitespace-nowrap cursor-pointer"
              >
                Probar idle (2 h)
              </button>
            </div>
          </div>

          {/* Inspector de celda seleccionada */}
          <div className="bg-[#151C24] border border-[#25303C] rounded-xl p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-sm font-semibold text-[#EEF1F4]">
                Celda seleccionada {selectedCell !== null ? `#${selectedCell + 1}` : ''}
              </h2>
              {selectedDef && (
                <button
                  onClick={handleRemoveFromCell}
                  className="inline-flex items-center gap-1.5 text-xs text-[#DC6868] hover:text-[#EF8A8A] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Retirar
                </button>
              )}
            </div>

            {selectedDef && selectedOwned && selectedStats ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-4">
                  <MonsterGlyph monster={selectedDef} size={56} evolved={selectedOwned.evolved} level={selectedOwned.level} />
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-semibold text-[#EEF1F4]">{selectedDef.name}</div>
                    <div className="text-xs text-[#9BA8B4] mt-0.5">
                      {RARITY_META[selectedDef.rarity].label} · {ELEMENT_META[selectedDef.element].label} ·{' '}
                      {selectedDef.role === 'attacker' ? 'Atacante' : selectedDef.role === 'totem_speed' ? 'Tótem Velocidad' : 'Tótem Daño'}
                    </div>
                    <div className="text-xs text-[#8A99A8] mt-1">{selectedDef.description}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#222C37] text-xs font-mono tabular-nums">
                  <div>
                    <div className="text-[#8A99A8] font-sans">Daño</div>
                    <div className="text-sm font-semibold text-[#EEF1F4]">
                      {selectedDef.role === 'attacker' ? selectedStats.damage : '—'}
                    </div>
                    {selectedStats.damageBonusPct > 0 && selectedDef.role === 'attacker' && (
                      <div className="text-[11px] text-[#E88D4F]">+{selectedStats.damageBonusPct}%</div>
                    )}
                  </div>
                  <div>
                    <div className="text-[#8A99A8] font-sans">Vel. ataque</div>
                    <div className="text-sm font-semibold text-[#EEF1F4]">
                      {selectedDef.role === 'attacker' ? `${selectedStats.attackSpeed}/s` : '—'}
                    </div>
                    {selectedStats.speedBonusPct > 0 && selectedDef.role === 'attacker' && (
                      <div className="text-[11px] text-[#4CC3B8]">+{selectedStats.speedBonusPct}%</div>
                    )}
                  </div>
                  <div>
                    <div className="text-[#8A99A8] font-sans">Alcance</div>
                    <div className="text-sm font-semibold text-[#EEF1F4]">{selectedStats.rangeCells} celdas</div>
                  </div>
                  <div>
                    <div className="text-[#8A99A8] font-sans">Nivel</div>
                    <div className="text-sm font-semibold text-[#EEF1F4]">
                      {selectedOwned.level} · {'★'.repeat(selectedOwned.stars)}
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleUpgradeSelected}
                  disabled={save.gold < selectedStats.upgradeCost}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                    save.gold >= selectedStats.upgradeCost
                      ? 'bg-[#E5A93C] text-[#0E1318] hover:bg-[#F0B84D]'
                      : 'bg-[#1D2631] text-[#64748B] cursor-not-allowed'
                  }`}
                >
                  <ArrowUpCircle className="w-4 h-4" />
                  Subir nivel ({selectedStats.upgradeCost} oro)
                </button>
              </div>
            ) : (
              <div className="text-sm text-[#8A99A8] py-3">
                Celda vacía. Selecciona un monstruo del banquillo inferior para colocarlo aquí o mover otro ya desplegado.
              </div>
            )}
          </div>

          {/* Banco de monstruos para colocar */}
          <div className="bg-[#151C24] border border-[#25303C] rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-semibold text-[#EEF1F4]">Colocar o intercambiar monstruo</h2>
              {placingMonsterId && (
                <button
                  onClick={() => setPlacingMonsterId(null)}
                  className="text-xs text-[#9BA8B4] hover:text-[#EEF1F4] cursor-pointer"
                >
                  Cancelar
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ownedList.map(({ owned, def }) => {
                const deployedIndex = save.gridSlots.indexOf(def.id);
                const isPicking = placingMonsterId === def.id;
                return (
                  <button
                    key={def.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setPlacingMonsterId(isPicking ? null : def.id);
                    }}
                    className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      isPicking
                        ? 'bg-[#2A2416] border-[#E5A93C]'
                        : deployedIndex !== -1
                        ? 'bg-[#11171F] border-[#2C3B4D] hover:border-[#475569]'
                        : 'bg-[#0E1318] border-[#222C37] hover:border-[#3D4E61]'
                    }`}
                  >
                    <MonsterGlyph monster={def} size={34} evolved={owned.evolved} level={owned.level} />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#EEF1F4] truncate">{def.name}</div>
                      <div className="text-[11px] text-[#8A99A8] font-mono tabular-nums">
                        {deployedIndex !== -1 ? `Celda ${deployedIndex + 1}` : 'En banco'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Referencia rápida de sinergias elementales */}
          <div className="border-t border-[#222C37] pt-4 text-xs text-[#9BA8B4] flex flex-wrap items-center justify-between gap-2">
            <span>Sinergia elemental (x1.5 ventaja / x0.75 desventaja): Fuego vence a Hielo · Hielo vence a Rayo · Rayo vence a Fuego.</span>
            <span className="font-mono text-[#738396]">Teclas 1–4 hechizos · Espacio pausa</span>
          </div>
        </div>
      </div>
    </div>
  );
}
