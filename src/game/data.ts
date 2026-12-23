import {
  ComputedUnitStats,
  ElementType,
  EnemyData,
  EnemyKind,
  MapData,
  MapId,
  MonsterData,
  OwnedMonster,
  Rarity,
  SpellData,
} from './types';

export const RARITY_META: Record<
  Rarity,
  { label: string; color: string; bgSubtle: string; weight: number; order: number }
> = {
  common: {
    label: 'Común',
    color: '#9BA8B4',
    bgSubtle: 'rgba(155,168,180,0.14)',
    weight: 58,
    order: 0,
  },
  rare: {
    label: 'Rara',
    color: '#4DA3E8',
    bgSubtle: 'rgba(77,163,232,0.14)',
    weight: 26,
    order: 1,
  },
  epic: {
    label: 'Épica',
    color: '#B578F0',
    bgSubtle: 'rgba(181,120,240,0.14)',
    weight: 11,
    order: 2,
  },
  legendary: {
    label: 'Legendaria',
    color: '#E5A93C',
    bgSubtle: 'rgba(229,169,60,0.16)',
    weight: 4,
    order: 3,
  },
  mythic: {
    label: 'Mítica',
    color: '#E05D5D',
    bgSubtle: 'rgba(224,93,93,0.16)',
    weight: 1,
    order: 4,
  },
};

export const ELEMENT_META: Record<
  ElementType,
  { label: string; color: string; symbol: string; strongAgainst: ElementType | null }
> = {
  fire: { label: 'Fuego', color: '#E86E3C', symbol: 'F', strongAgainst: 'ice' },
  ice: { label: 'Hielo', color: '#5EC2E6', symbol: 'H', strongAgainst: 'lightning' },
  lightning: { label: 'Rayo', color: '#F0C84D', symbol: 'R', strongAgainst: 'fire' },
  neutral: { label: 'Neutro', color: '#9BA8B4', symbol: 'N', strongAgainst: null },
};

export const MONSTERS: MonsterData[] = [
  {
    id: 'slime_verde',
    name: 'Slime Ácido',
    rarity: 'common',
    element: 'lightning',
    role: 'attacker',
    shape: 'circle',
    color: '#52B788',
    accentColor: '#95D5B2',
    baseDamage: 24,
    baseAttackSpeed: 1.05,
    baseRange: 1.9,
    baseHp: 120,
    baseUpgradeCost: 15,
    evolutionOrbCost: 30,
    description: 'Gelatina rápida de corto alcance que frena a campesinos.',
  },
  {
    id: 'goblin_arquero',
    name: 'Goblin Arquero',
    rarity: 'common',
    element: 'neutral',
    role: 'attacker',
    shape: 'triangle',
    color: '#7EA16B',
    accentColor: '#C2D8A6',
    baseDamage: 20,
    baseAttackSpeed: 1.45,
    baseRange: 2.8,
    baseHp: 90,
    baseUpgradeCost: 15,
    evolutionOrbCost: 30,
    description: 'Francotirador económico con amplio alcance en diagonal.',
  },
  {
    id: 'chispita',
    name: 'Chispita Ígnea',
    rarity: 'common',
    element: 'fire',
    role: 'attacker',
    shape: 'diamond',
    color: '#E06D3B',
    accentColor: '#F4A261',
    baseDamage: 30,
    baseAttackSpeed: 0.95,
    baseRange: 2.1,
    baseHp: 100,
    baseUpgradeCost: 18,
    evolutionOrbCost: 35,
    description: 'Espíritu menor de fuego efectivo contra magos de hielo.',
  },
  {
    id: 'totem_speedy',
    name: 'Tótem Speedy',
    rarity: 'common',
    element: 'neutral',
    role: 'totem_speed',
    shape: 'square',
    color: '#3CAEA3',
    accentColor: '#9BE5DE',
    baseDamage: 0,
    baseAttackSpeed: 0,
    baseRange: 1.05,
    baseHp: 150,
    baseUpgradeCost: 25,
    evolutionOrbCost: 40,
    totemSpeedBonus: 0.35,
    description: 'Acelera la velocidad de ataque de los monstruos adyacentes.',
  },
  {
    id: 'totem_mighty',
    name: 'Tótem Mighty',
    rarity: 'common',
    element: 'fire',
    role: 'totem_damage',
    shape: 'square',
    color: '#D97736',
    accentColor: '#F3C196',
    baseDamage: 0,
    baseAttackSpeed: 0,
    baseRange: 1.05,
    baseHp: 160,
    baseUpgradeCost: 25,
    evolutionOrbCost: 40,
    totemDamageBonus: 0.45,
    description: 'Incrementa el daño de ataque de las celdas adyacentes.',
  },
  {
    id: 'lobo_helado',
    name: 'Lobo Helado',
    rarity: 'rare',
    element: 'ice',
    role: 'attacker',
    shape: 'diamond',
    color: '#4DA3E8',
    accentColor: '#A9D6F5',
    baseDamage: 46,
    baseAttackSpeed: 1.25,
    baseRange: 2.3,
    baseHp: 180,
    baseUpgradeCost: 28,
    evolutionOrbCost: 50,
    description: 'Bestia invernal que ralentiza ligeramente a sus objetivos.',
  },
  {
    id: 'sapo_electrico',
    name: 'Sapo Voltio',
    rarity: 'rare',
    element: 'lightning',
    role: 'attacker',
    shape: 'circle',
    color: '#E5B83B',
    accentColor: '#F8E39A',
    baseDamage: 52,
    baseAttackSpeed: 1.15,
    baseRange: 2.25,
    baseHp: 190,
    baseUpgradeCost: 28,
    evolutionOrbCost: 50,
    description: 'Descarga eléctrica constante con ventaja sobre unidades de fuego.',
  },
  {
    id: 'golem_basalto',
    name: 'Gólem de Basalto',
    rarity: 'rare',
    element: 'fire',
    role: 'attacker',
    shape: 'hex',
    color: '#B8543F',
    accentColor: '#E8927B',
    baseDamage: 68,
    baseAttackSpeed: 0.72,
    baseRange: 2.0,
    baseHp: 320,
    baseUpgradeCost: 30,
    evolutionOrbCost: 50,
    description: 'Golpe pesado en área pequeña ideal junto a tótems Speedy.',
  },
  {
    id: 'bruja_escarcha',
    name: 'Bruja Escarcha',
    rarity: 'epic',
    element: 'ice',
    role: 'attacker',
    shape: 'hex',
    color: '#6CA6EB',
    accentColor: '#CFE4FC',
    baseDamage: 88,
    baseAttackSpeed: 1.1,
    baseRange: 2.75,
    baseHp: 240,
    baseUpgradeCost: 42,
    evolutionOrbCost: 75,
    description: 'Lanza esquirlas de hielo en área con alto alcance táctico.',
  },
  {
    id: 'draco_igneo',
    name: 'Draco Ígneo',
    rarity: 'epic',
    element: 'fire',
    role: 'attacker',
    shape: 'triangle',
    color: '#DE5B3B',
    accentColor: '#F7AC8F',
    baseDamage: 108,
    baseAttackSpeed: 0.92,
    baseRange: 2.6,
    baseHp: 280,
    baseUpgradeCost: 45,
    evolutionOrbCost: 75,
    description: 'Aliento de fuego explosivo con daño de salpicadura amplio.',
  },
  {
    id: 'rey_rayo',
    name: 'Rey Rayo',
    rarity: 'legendary',
    element: 'lightning',
    role: 'attacker',
    shape: 'hex',
    color: '#E5A93C',
    accentColor: '#FCE6A4',
    baseDamage: 165,
    baseAttackSpeed: 1.28,
    baseRange: 3.1,
    baseHp: 380,
    baseUpgradeCost: 65,
    evolutionOrbCost: 110,
    description: 'Soberano de tormenta con alcance casi global sobre la fortaleza.',
  },
  {
    id: 'serafin_vacio',
    name: 'Serafín Ceniza',
    rarity: 'mythic',
    element: 'fire',
    role: 'attacker',
    shape: 'diamond',
    color: '#D94848',
    accentColor: '#F7A8A8',
    baseDamage: 245,
    baseAttackSpeed: 1.35,
    baseRange: 3.3,
    baseHp: 500,
    baseUpgradeCost: 90,
    evolutionOrbCost: 150,
    description: 'Entidad mítica de daño explosivo devastador frente a jefes.',
  },
];

export const MONSTER_MAP: Record<string, MonsterData> = Object.fromEntries(
  MONSTERS.map((m) => [m.id, m])
);

export const ENEMIES: Record<EnemyKind, EnemyData> = {
  peasant: {
    kind: 'peasant',
    name: 'Campesino',
    element: 'neutral',
    baseHp: 72,
    baseSpeed: 0.095,
    chestDamage: 5,
    goldReward: 8,
    orbChance: 0.08,
    color: '#8D99AE',
    radius: 11,
  },
  lumberjack: {
    kind: 'lumberjack',
    name: 'Leñador',
    element: 'fire',
    baseHp: 135,
    baseSpeed: 0.075,
    chestDamage: 9,
    goldReward: 13,
    orbChance: 0.14,
    color: '#D96B43',
    radius: 13,
  },
  ice_mage: {
    kind: 'ice_mage',
    name: 'Mago de Hielo',
    element: 'ice',
    baseHp: 110,
    baseSpeed: 0.088,
    chestDamage: 8,
    goldReward: 15,
    orbChance: 0.18,
    color: '#52B2E0',
    radius: 12,
  },
  elite_knight: {
    kind: 'elite_knight',
    name: 'Caballero de Élite',
    element: 'lightning',
    baseHp: 260,
    baseSpeed: 0.064,
    chestDamage: 16,
    goldReward: 26,
    orbChance: 0.25,
    color: '#E0B84C',
    radius: 15,
  },
  boss: {
    kind: 'boss',
    name: 'Jefe del Reino',
    element: 'neutral',
    baseHp: 780,
    baseSpeed: 0.048,
    chestDamage: 35,
    goldReward: 85,
    orbChance: 1.0,
    color: '#D94343',
    radius: 20,
  },
};

export const SPELLS: SpellData[] = [
  {
    id: 'fireball',
    name: 'Bola de Fuego',
    hotkey: '1',
    cooldown: 10,
    element: 'fire',
    description: 'Impacto en área sobre el enemigo más avanzado.',
  },
  {
    id: 'freeze',
    name: 'Congelar',
    hotkey: '2',
    cooldown: 14,
    element: 'ice',
    description: 'Inmoviliza a todos los enemigos durante 3.5 segundos.',
  },
  {
    id: 'lightning',
    name: 'Rayo',
    hotkey: '3',
    cooldown: 12,
    element: 'lightning',
    description: 'Descarga de alto daño sobre hasta 3 objetivos.',
  },
  {
    id: 'rebuild',
    name: 'Barricadas',
    hotkey: '4',
    cooldown: 18,
    element: 'neutral',
    description: 'Reconstruye las rocas al 100% y restaura 10% del cofre.',
  },
];

export const MAPS: MapData[] = [
  {
    id: 'the_king',
    name: 'The King',
    subtitle: 'Patio Real',
    difficultyLabel: 'Fácil',
    difficultyMultiplier: 1.0,
    bossName: 'Rey Aldric',
    goldMultiplier: 1.0,
    orbBonus: 1,
    imagePath: '/src/assets/images/map_the_king_1797988361991.jpg',
    pathTint: '#4A4338',
    accentColor: '#E5A93C',
    groundColor: '#16211B',
    gridColor: 'rgba(130, 170, 145, 0.22)',
    waypoints: [
      { x: 0.14, y: -0.04 },
      { x: 0.14, y: 0.2 },
      { x: 0.86, y: 0.2 },
      { x: 0.86, y: 0.5 },
      { x: 0.14, y: 0.5 },
      { x: 0.14, y: 0.78 },
      { x: 0.5, y: 0.78 },
      { x: 0.5, y: 0.91 },
    ],
    barricades: [
      { id: 1, waypointIndex: 1, t: 0.5, maxHp: 180 },
      { id: 2, waypointIndex: 3, t: 0.5, maxHp: 210 },
    ],
  },
  {
    id: 'ragefist_chieftain',
    name: 'Ragefist Chieftain',
    subtitle: 'Grieta Basáltica',
    difficultyLabel: 'Media',
    difficultyMultiplier: 1.65,
    bossName: 'Cacique Furia',
    goldMultiplier: 1.45,
    orbBonus: 2,
    imagePath: '/src/assets/images/map_ragefist_chieftain_1797988362444.jpg',
    pathTint: '#3D312E',
    accentColor: '#E86E3C',
    groundColor: '#1E1715',
    gridColor: 'rgba(232, 110, 60, 0.22)',
    waypoints: [
      { x: 0.86, y: -0.04 },
      { x: 0.86, y: 0.2 },
      { x: 0.14, y: 0.2 },
      { x: 0.14, y: 0.5 },
      { x: 0.86, y: 0.5 },
      { x: 0.86, y: 0.78 },
      { x: 0.5, y: 0.78 },
      { x: 0.5, y: 0.91 },
    ],
    barricades: [
      { id: 1, waypointIndex: 1, t: 0.5, maxHp: 230 },
      { id: 2, waypointIndex: 3, t: 0.5, maxHp: 270 },
    ],
  },
  {
    id: 'joint_revenge',
    name: 'Joint Revenge',
    subtitle: 'Ciudadela Arcana',
    difficultyLabel: 'Difícil',
    difficultyMultiplier: 2.5,
    bossName: 'Archimago Vengador',
    goldMultiplier: 2.1,
    orbBonus: 4,
    imagePath: '/src/assets/images/map_joint_revenge_1797988361594.jpg',
    pathTint: '#2E3642',
    accentColor: '#6CA6EB',
    groundColor: '#121820',
    gridColor: 'rgba(108, 166, 235, 0.24)',
    waypoints: [
      { x: 0.14, y: -0.04 },
      { x: 0.14, y: 0.2 },
      { x: 0.86, y: 0.2 },
      { x: 0.86, y: 0.5 },
      { x: 0.14, y: 0.5 },
      { x: 0.14, y: 0.78 },
      { x: 0.5, y: 0.78 },
      { x: 0.5, y: 0.91 },
    ],
    barricades: [
      { id: 1, waypointIndex: 1, t: 0.35, maxHp: 300 },
      { id: 2, waypointIndex: 1, t: 0.65, maxHp: 300 },
      { id: 3, waypointIndex: 3, t: 0.5, maxHp: 340 },
    ],
  },
];

export const MAP_LOOKUP: Record<MapId, MapData> = Object.fromEntries(
  MAPS.map((m) => [m.id, m])
) as Record<MapId, MapData>;

/** Multiplicador de ventaja elemental: Fuego > Hielo > Rayo > Fuego */
export function getElementMultiplier(
  attacker: ElementType,
  defender: ElementType,
  elementalSkillBonusPct = 0
): { multiplier: number; relation: 'strong' | 'weak' | 'neutral' } {
  if (attacker === 'neutral' || defender === 'neutral') {
    return { multiplier: 1.0, relation: 'neutral' };
  }
  if (ELEMENT_META[attacker].strongAgainst === defender) {
    return { multiplier: 1.5 + elementalSkillBonusPct, relation: 'strong' };
  }
  if (ELEMENT_META[defender].strongAgainst === attacker) {
    return { multiplier: 0.75, relation: 'weak' };
  }
  return { multiplier: 1.0, relation: 'neutral' };
}

/** Obtiene los índices de celdas adyacentes (ortogonales) en una cuadrícula 3x3 */
export function getAdjacentCellIndices(index: number): number[] {
  const row = Math.floor(index / 3);
  const col = index % 3;
  const result: number[] = [];
  if (row > 0) result.push((row - 1) * 3 + col);
  if (row < 2) result.push((row + 1) * 3 + col);
  if (col > 0) result.push(row * 3 + (col - 1));
  if (col < 2) result.push(row * 3 + (col + 1));
  return result;
}

/** Calcula estadísticas finales de un monstruo incluyendo nivel, evolución, habilidades y tótems adyacentes */
export function computeUnitStats(
  owned: OwnedMonster,
  cellIndex: number | null,
  gridSlots: (string | null)[],
  ownedMonsters: Record<string, OwnedMonster>
): ComputedUnitStats {
  const def = MONSTER_MAP[owned.monsterId];
  const levelScale = 1 + (owned.level - 1) * 0.22;
  const evoScale = owned.evolved ? 1.5 : 1.0;
  const starScale = 1 + (owned.stars - 1) * 0.18;

  let speedBonusPct = owned.skills.haste * 0.08;
  let damageBonusPct = owned.skills.power * 0.12;
  const elementalBonusPct = owned.skills.elemental * 0.1;

  if (cellIndex !== null && def.role === 'attacker') {
    const neighbors = getAdjacentCellIndices(cellIndex);
    for (const ni of neighbors) {
      const nId = gridSlots[ni];
      if (!nId) continue;
      const nDef = MONSTER_MAP[nId];
      const nOwned = ownedMonsters[nId];
      if (!nDef || !nOwned) continue;
      const totemScale = 1 + (nOwned.level - 1) * 0.06 + (nOwned.evolved ? 0.25 : 0);
      if (nDef.role === 'totem_speed' && nDef.totemSpeedBonus) {
        speedBonusPct += nDef.totemSpeedBonus * totemScale;
      }
      if (nDef.role === 'totem_damage' && nDef.totemDamageBonus) {
        damageBonusPct += nDef.totemDamageBonus * totemScale;
      }
    }
  }

  const damage =
    def.role === 'attacker'
      ? Math.round(def.baseDamage * levelScale * evoScale * starScale * (1 + damageBonusPct))
      : 0;
  const attackSpeed =
    def.role === 'attacker'
      ? Number((def.baseAttackSpeed * (1 + speedBonusPct)).toFixed(2))
      : 0;
  const rangeCells =
    def.role === 'attacker'
      ? Number((def.baseRange + owned.skills.haste * 0.08).toFixed(2))
      : def.baseRange;
  const hp = Math.round(def.baseHp * levelScale * evoScale * starScale);
  const upgradeCost = Math.round(def.baseUpgradeCost * Math.pow(1.24, owned.level - 1));
  const powerScore =
    def.role === 'attacker'
      ? Math.round(damage * attackSpeed * 1.4)
      : Math.round((def.baseHp * levelScale * evoScale) * 0.4);

  return {
    damage,
    attackSpeed,
    rangeCells,
    hp,
    speedBonusPct: Math.round(speedBonusPct * 100),
    damageBonusPct: Math.round(damageBonusPct * 100),
    elementalBonusPct: Math.round(elementalBonusPct * 100),
    upgradeCost,
    powerScore,
  };
}
