export type ElementType = 'fire' | 'ice' | 'lightning' | 'neutral';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type MonsterRole = 'attacker' | 'totem_speed' | 'totem_damage';

export type EnemyKind = 'peasant' | 'lumberjack' | 'ice_mage' | 'elite_knight' | 'boss';

export type SpellId = 'fireball' | 'freeze' | 'lightning' | 'rebuild';

export type MapId = 'the_king' | 'ragefist_chieftain' | 'joint_revenge';

export type AppRoute = 'battle' | 'portal' | 'collection' | 'maps' | 'unity';

export interface SkillNodeLevels {
  power: number;     // +12% daño por nivel (máx 5)
  haste: number;     // +8% velocidad de ataque y alcance por nivel (máx 5)
  elemental: number; // +10% ventaja elemental por nivel (máx 5)
}

export interface MonsterData {
  id: string;
  name: string;
  rarity: Rarity;
  element: ElementType;
  role: MonsterRole;
  shape: 'circle' | 'diamond' | 'hex' | 'triangle' | 'square';
  color: string;
  accentColor: string;
  baseDamage: number;
  baseAttackSpeed: number; // ataques por segundo
  baseRange: number;       // en unidades de celda (1.0 = ancho de una celda)
  baseHp: number;
  baseUpgradeCost: number;
  evolutionOrbCost: number;
  totemSpeedBonus?: number;  // ej. 0.40 = +40% vel ataque
  totemDamageBonus?: number; // ej. 0.50 = +50% daño
  description: string;
}

export interface OwnedMonster {
  monsterId: string;
  level: number;
  stars: number;        // 1 a 3 (evoluciones / estrellas por duplicados)
  duplicates: number;
  evolved: boolean;
  skills: SkillNodeLevels;
}

export interface EnemyData {
  kind: EnemyKind;
  name: string;
  element: ElementType;
  baseHp: number;
  baseSpeed: number;      // unidades normalizadas del camino por segundo
  chestDamage: number;
  goldReward: number;
  orbChance: number;
  color: string;
  radius: number;
}

export interface SpellData {
  id: SpellId;
  name: string;
  hotkey: string;
  cooldown: number;
  element: ElementType;
  description: string;
}

export interface MapData {
  id: MapId;
  name: string;
  subtitle: string;
  difficultyLabel: string;
  difficultyMultiplier: number;
  bossName: string;
  goldMultiplier: number;
  orbBonus: number;
  imagePath: string;
  pathTint: string;
  accentColor: string;
  groundColor: string;
  gridColor: string;
  /** Coordenadas normalizadas (0..1) en el espacio del canvas 360x540 */
  waypoints: { x: number; y: number }[];
  /** Posiciones de barricadas de roca sobre el camino */
  barricades: { id: number; waypointIndex: number; t: number; maxHp: number }[];
}

export interface PullResult {
  monsterId: string;
  rarity: Rarity;
  isNew: boolean;
  goldRefund: number;
}

export interface IdleReward {
  elapsedSeconds: number;
  cappedSeconds: number;
  goldEarned: number;
  orbsEarned: number;
  teamPower: number;
}

export interface SaveData {
  gold: number;
  orbs: number;
  selectedMapId: MapId;
  ownedMonsters: Record<string, OwnedMonster>;
  gridSlots: (string | null)[]; // 9 celdas (fila 0..2, col 0..2)
  bestWaveByMap: Record<MapId, number>;
  pityEpicCounter: number;
  pityLegendaryCounter: number;
  totalSummons: number;
  lastSavedAt: number;
  muted: boolean;
  gameSpeed: 1 | 2;
}

export interface ActiveEnemy {
  uid: number;
  kind: EnemyKind;
  name: string;
  element: ElementType;
  hp: number;
  maxHp: number;
  speed: number;
  baseSpeed: number;
  chestDamage: number;
  goldReward: number;
  orbChance: number;
  color: string;
  radius: number;
  waypointIndex: number;
  progressOnSegment: number;
  x: number;
  y: number;
  freezeTimer: number;
  hitFlashTimer: number;
  blockedByBarricadeId: number | null;
  attackCooldown: number;
}

export interface ActiveProjectile {
  uid: number;
  x: number;
  y: number;
  targetUid: number;
  speed: number;
  damage: number;
  element: ElementType;
  color: string;
  splashRadius: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  large?: boolean;
}

export interface BarricadeState {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
}

export interface ComputedUnitStats {
  damage: number;
  attackSpeed: number;
  rangeCells: number;
  hp: number;
  speedBonusPct: number;
  damageBonusPct: number;
  elementalBonusPct: number;
  upgradeCost: number;
  powerScore: number;
}
