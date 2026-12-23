import { computeUnitStats, MONSTER_MAP, RARITY_META } from './data';
import { IdleReward, OwnedMonster, PullResult, Rarity, SaveData } from './types';

const STORAGE_KEY = 'summoners_greed_unity2d_save_v1';
export const MAX_OFFLINE_SECONDS = 8 * 3600; // Tope máximo: 8 horas
export const PITY_EPIC_THRESHOLD = 15;
export const PITY_LEGENDARY_THRESHOLD = 50;

export function createInitialSave(): SaveData {
  return {
    gold: 260,
    orbs: 110,
    selectedMapId: 'the_king',
    ownedMonsters: {
      slime_verde: {
        monsterId: 'slime_verde',
        level: 2,
        stars: 1,
        duplicates: 0,
        evolved: false,
        skills: { power: 0, haste: 0, elemental: 0 },
      },
      goblin_arquero: {
        monsterId: 'goblin_arquero',
        level: 2,
        stars: 1,
        duplicates: 0,
        evolved: false,
        skills: { power: 0, haste: 0, elemental: 0 },
      },
      chispita: {
        monsterId: 'chispita',
        level: 1,
        stars: 1,
        duplicates: 0,
        evolved: false,
        skills: { power: 0, haste: 0, elemental: 0 },
      },
      totem_speedy: {
        monsterId: 'totem_speedy',
        level: 1,
        stars: 1,
        duplicates: 0,
        evolved: false,
        skills: { power: 0, haste: 0, elemental: 0 },
      },
      totem_mighty: {
        monsterId: 'totem_mighty',
        level: 1,
        stars: 1,
        duplicates: 0,
        evolved: false,
        skills: { power: 0, haste: 0, elemental: 0 },
      },
    },
    // Fila superior con tótems rodeando a Chispita para que las sinergias sean visibles de inmediato
    gridSlots: [
      'totem_speedy', 'chispita', 'totem_mighty',
      'slime_verde', null, 'goblin_arquero',
      null, null, null,
    ],
    bestWaveByMap: {
      the_king: 1,
      ragefist_chieftain: 0,
      joint_revenge: 0,
    },
    pityEpicCounter: 0,
    pityLegendaryCounter: 0,
    totalSummons: 0,
    lastSavedAt: Date.now(),
    muted: false,
    gameSpeed: 1,
  };
}

export function loadSave(): { save: SaveData; idleReward: IdleReward | null } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { save: createInitialSave(), idleReward: null };
    }
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const base = createInitialSave();
    const save: SaveData = {
      ...base,
      ...parsed,
      ownedMonsters: parsed.ownedMonsters && Object.keys(parsed.ownedMonsters).length > 0
        ? parsed.ownedMonsters
        : base.ownedMonsters,
      gridSlots: Array.isArray(parsed.gridSlots) && parsed.gridSlots.length === 9
        ? parsed.gridSlots
        : base.gridSlots,
      bestWaveByMap: {
        ...base.bestWaveByMap,
        ...(parsed.bestWaveByMap ?? {}),
      },
    };
    const elapsedSeconds = Math.floor((Date.now() - (save.lastSavedAt || Date.now())) / 1000);
    const reward = calculateIdleReward(save, elapsedSeconds);
    return { save, idleReward: reward && elapsedSeconds >= 60 ? reward : null };
  } catch {
    return { save: createInitialSave(), idleReward: null };
  }
}

export function persistSave(save: SaveData) {
  try {
    const payload: SaveData = { ...save, lastSavedAt: Date.now() };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Silenciar si el almacenamiento local está lleno o bloqueado
  }
}

export function calculateTeamPower(save: SaveData): number {
  let total = 0;
  save.gridSlots.forEach((id, idx) => {
    if (!id) return;
    const owned = save.ownedMonsters[id];
    if (!owned) return;
    total += computeUnitStats(owned, idx, save.gridSlots, save.ownedMonsters).powerScore;
  });
  return Math.max(40, total);
}

export function calculateIdleReward(save: SaveData, elapsedSeconds: number): IdleReward | null {
  if (elapsedSeconds < 30) return null;
  const cappedSeconds = Math.min(elapsedSeconds, MAX_OFFLINE_SECONDS);
  const teamPower = calculateTeamPower(save);
  const minutes = cappedSeconds / 60;
  const goldEarned = Math.max(10, Math.round(minutes * (2.5 + teamPower * 0.045)));
  const orbsEarned = Math.max(1, Math.floor(minutes / 18) + (teamPower > 450 && minutes >= 60 ? 2 : 0));
  return {
    elapsedSeconds,
    cappedSeconds,
    goldEarned,
    orbsEarned,
    teamPower,
  };
}

/** Tirada ponderada con sistema de Pity (15 Épica+, 50 Legendaria+) */
export function rollSummon(save: SaveData, count: 1 | 10): { nextSave: SaveData; results: PullResult[] } {
  const cost = count === 1 ? 10 : 90;
  if (save.orbs < cost) {
    return { nextSave: save, results: [] };
  }

  let pityEpic = save.pityEpicCounter;
  let pityLeg = save.pityLegendaryCounter;
  let gold = save.gold;
  const ownedMonsters: Record<string, OwnedMonster> = { ...save.ownedMonsters };
  const results: PullResult[] = [];

  const allRarities: Rarity[] = ['common', 'rare', 'epic', 'legendary', 'mythic'];
  const pickRarity = (): Rarity => {
    if (pityLeg + 1 >= PITY_LEGENDARY_THRESHOLD) {
      return Math.random() < 0.2 ? 'mythic' : 'legendary';
    }
    if (pityEpic + 1 >= PITY_EPIC_THRESHOLD) {
      const r = Math.random() * 100;
      if (r < 6) return 'mythic';
      if (r < 28) return 'legendary';
      return 'epic';
    }
    const totalWeight = allRarities.reduce((acc, r) => acc + RARITY_META[r].weight, 0);
    let roll = Math.random() * totalWeight;
    for (const r of allRarities) {
      roll -= RARITY_META[r].weight;
      if (roll <= 0) return r;
    }
    return 'common';
  };

  const monsterValues = Object.values(MONSTER_MAP);

  for (let i = 0; i < count; i++) {
    const rarity = pickRarity();
    const pool = monsterValues.filter((m) => m.rarity === rarity);
    const chosen = pool[Math.floor(Math.random() * pool.length)];

    pityEpic += 1;
    pityLeg += 1;
    if (rarity === 'epic') pityEpic = 0;
    if (rarity === 'legendary' || rarity === 'mythic') {
      pityEpic = 0;
      pityLeg = 0;
    }

    const existing = ownedMonsters[chosen.id];
    if (!existing) {
      ownedMonsters[chosen.id] = {
        monsterId: chosen.id,
        level: 1,
        stars: 1,
        duplicates: 0,
        evolved: false,
        skills: { power: 0, haste: 0, elemental: 0 },
      };
      results.push({ monsterId: chosen.id, rarity, isNew: true, goldRefund: 0 });
    } else {
      const nextDup = existing.duplicates + 1;
      let nextStars = existing.stars;
      let goldRefund = 0;
      if (existing.stars === 1 && nextDup >= 2) {
        nextStars = 2;
      } else if (existing.stars === 2 && nextDup >= 5) {
        nextStars = 3;
      } else if (existing.stars >= 3) {
        goldRefund = 40 + RARITY_META[rarity].order * 45;
        gold += goldRefund;
      }
      ownedMonsters[chosen.id] = {
        ...existing,
        duplicates: nextDup,
        stars: nextStars,
      };
      results.push({ monsterId: chosen.id, rarity, isNew: false, goldRefund });
    }
  }

  return {
    nextSave: {
      ...save,
      orbs: save.orbs - cost,
      gold,
      ownedMonsters,
      pityEpicCounter: pityEpic,
      pityLegendaryCounter: pityLeg,
      totalSummons: save.totalSummons + count,
    },
    results,
  };
}
