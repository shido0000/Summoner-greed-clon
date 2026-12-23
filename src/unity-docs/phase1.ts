import { UnityPhase } from './types';

export const PHASE_1: UnityPhase = {
  id: 1,
  name: 'Fase 1: Arquitectura y ScriptableObjects',
  summary:
    'Estructura completa de carpetas, 6 escenas, recomendación UGUI vs UI Toolkit, diagramas de clases y todos los ScriptableObjects configurables en el Inspector.',
  notes: [
    'Recomendación UI: UGUI + TextMeshPro. Para juegos móviles 2D en Unity 2022 LTS (API 24+), UGUI ofrece integración madura con Animator, Canvas Scaler (1080x1920 Match 0.5), Safe Area, ParticleSystem en Canvas y mejor soporte de rendimiento en dispositivos Android modestos frente a UI Toolkit runtime.',
    'Todos los datos de balance residen en ScriptableObjects para editar enemigos, mapas, banners de gacha y hechizos sin recompilar código.',
  ],
  files: [
    {
      path: 'Docs/01_Estructura_y_Escenas.md',
      title: 'Estructura de carpetas y escenas',
      language: 'markdown',
      description: 'Árbol recomendado bajo Assets/_Project, 6 escenas en Build Settings y decisión UGUI vs UI Toolkit.',
      code: `# Estructura del Proyecto Unity 2D (URP 2D, API 24+)

\`\`\`
Assets/
└── _Project/
    ├── Art/
    │   ├── Placeholders/          # Cuadrados, círculos y hexágonos 128x128
    │   ├── Monsters/              # Sprites finales por rareza/elemento
    │   ├── Enemies/               # Sprite sheets de héroes del reino
    │   └── Maps/                  # Fondos 1080x1920 por escenario
    ├── Audio/
    │   ├── SFX/                   # Disparos, golpes, hechizos, invocación
    │   └── Music/                 # Loops de menú y batalla
    ├── Data/
    │   ├── Config/                # GameBalanceConfig.asset
    │   ├── Monsters/              # MonsterData (.asset)
    │   ├── Enemies/               # EnemyData (.asset)
    │   ├── Waves/                 # WaveData (.asset)
    │   ├── Spells/                # SpellData (.asset)
    │   ├── Maps/                  # MapData (.asset)
    │   └── Gacha/                 # GachaBannerData (.asset)
    ├── Prefabs/
    │   ├── Units/                 # MonsterUnit, EnemyUnit, Projectile, Barricade
    │   └── UI/                    # MonsterCardUI, SpellButtonUI, IdleRewardPopup
    ├── Scenes/
    │   ├── 00_Boot.unity          # Inicialización, servicios persistentes y carga
    │   ├── 01_MainMenu.unity      # Menú principal y acceso a secciones
    │   ├── 02_Battle.unity        # Arena 3x3, camino, cofre, HUD y hechizos
    │   ├── 03_Collection.unity    # Inventario, subida de nivel, evolución y skills
    │   ├── 04_Portal.unity        # Invocación gacha y animación de resultados
    │   └── 05_MapSelect.unity     # Selección de mapa, dificultad y botín offline
    └── Scripts/
        ├── Data/                  # Enumeraciones y ScriptableObjects
        ├── Core/                  # EventBus, GameManager, Save, Economy, Audio, Idle
        ├── Gameplay/              # Grid 3x3, combate, proyectiles, oleadas, sinergias
        ├── Progression/           # GachaService, CollectionService, SpellManager
        └── UI/                    # Controladores UGUI + TextMeshPro
\`\`\`

## Decisión técnica: UGUI vs UI Toolkit
| Criterio | UGUI + TextMeshPro (Recomendado) | UI Toolkit |
|---|---|---|
| Madurez en Unity 2022 LTS | Alta, estándar de producción móvil | En evolución para runtime de juegos |
| VFX / Partículas sobre UI | Nativo y sencillo | Requiere RenderTextures |
| Animaciones de gacha/popups | Animator / corrutinas directas | Transiciones USS limitadas |
| Escalado 1080x1920 + SafeArea | Canvas Scaler muy estable | Funciona bien con PanelSettings |

## Comunicación desacoplada
- **EventBus** estático ligero basado en structs de evento (\`IGameEvent\`).
- Ningún controlador de UI guarda referencias directas a \`WaveManager\` o \`EnemyUnit\`.
- Los servicios persistentes viven en \`00_Boot\` bajo \`DontDestroyOnLoad\` y se registran en \`GameManager\`.`,
    },
    {
      path: 'Docs/02_Diagramas_Clases.mmd',
      title: 'Diagramas de clases (Mermaid)',
      language: 'mermaid',
      description: 'Relación entre ScriptableObjects, servicios centrales, combate 3x3 y sistemas de progresión.',
      code: `classDiagram
    %% === CAPA DE DATOS ===
    class MonsterData {
        +string id
        +string displayName
        +Rarity rarity
        +ElementType element
        +MonsterRole role
        +float baseDamage
        +float baseAttackSpeed
        +float baseRange
        +float totemSpeedBonus
        +float totemDamageBonus
    }
    class EnemyData {
        +string id
        +EnemyKind kind
        +ElementType element
        +float baseHp
        +float moveSpeed
        +int goldReward
    }
    class MapData {
        +string id
        +string mapName
        +float difficultyMultiplier
        +Vector2[] waypoints
        +BarricadeSpawn[] barricades
    }
    class SpellData {
        +SpellId spellId
        +float cooldown
        +ElementType element
        +float basePower
    }

    %% === SERVICIOS PERSISTENTES ===
    class GameManager {
        +SaveService Save
        +EconomyService Economy
        +AudioService Audio
        +IdleRewardService Idle
        +GachaService Gacha
        +CollectionService Collection
        +LoadScene(SceneName)
    }
    class EventBus {
        +Subscribe~T~(Action~T~)
        +Unsubscribe~T~(Action~T~)
        +Publish~T~(T)
    }
    class SaveService {
        +SaveData Current
        +Save()
        +Load()
    }

    %% === LÓGICA DE BATALLA ===
    class DefenseGrid {
        +GridCell[] cells
        +PlaceMonster(int index, string id)
        +RecalculateTotemBuffs()
    }
    class MonsterUnit {
        +MonsterData data
        +OwnedMonsterData progress
        +float speedBuffPct
        +float damageBuffPct
        +AttackTarget()
    }
    class WaveManager {
        +int currentWave
        +StartNextWave()
        +SpawnEnemy(EnemyData)
    }
    class SpellManager {
        +CastSpell(SpellId)
        +GetRemainingCooldown(SpellId)
    }

    GameManager --> SaveService
    GameManager --> EconomyService
    GameManager --> IdleRewardService
    DefenseGrid "1" --> "9" GridCell
    GridCell --> MonsterUnit
    MonsterUnit --> MonsterData
    WaveManager --> MapData
    WaveManager --> EnemyData
    SpellManager --> SpellData
    DefenseGrid ..> EventBus : publishes
    WaveManager ..> EventBus : publishes
    EconomyService ..> EventBus : publishes`,
    },
    {
      path: 'Assets/_Project/Scripts/Data/GameEnums.cs',
      title: 'GameEnums.cs',
      language: 'csharp',
      description: 'Enumeraciones globales compartidas por datos, lógica y UI.',
      code: `namespace SummonersGreed.Data
{
    // Rarezas del sistema de invocación (gacha)
    public enum Rarity
    {
        Common = 0,
        Rare = 1,
        Epic = 2,
        Legendary = 3,
        Mythic = 4
    }

    // Elementos con ventaja cíclica: Fire > Ice > Lightning > Fire
    public enum ElementType
    {
        Neutral = 0,
        Fire = 1,
        Ice = 2,
        Lightning = 3
    }

    // Rol táctico dentro de la cuadrícula 3x3
    public enum MonsterRole
    {
        Attacker = 0,
        TotemSpeed = 1,
        TotemDamage = 2
    }

    // Tipos de enemigos que atacan el cofre
    public enum EnemyKind
    {
        Peasant = 0,
        Lumberjack = 1,
        IceMage = 2,
        EliteKnight = 3,
        Boss = 4
    }

    // Identificadores de hechizos activos del jugador
    public enum SpellId
    {
        Fireball = 0,
        Freeze = 1,
        Lightning = 2,
        RebuildBarricades = 3
    }

    // Nombres exactos de las escenas en Build Settings
    public enum SceneName
    {
        Boot = 0,
        MainMenu = 1,
        Battle = 2,
        Collection = 3,
        Portal = 4,
        MapSelect = 5
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Data/MonsterData.cs',
      title: 'MonsterData.cs',
      language: 'csharp',
      description: 'ScriptableObject que define estadísticas base, evolución y bonos de tótem.',
      code: `using UnityEngine;

namespace SummonersGreed.Data
{
    [CreateAssetMenu(fileName = "Monster_", menuName = "SummonersGreed/Data/Monster Data")]
    public class MonsterData : ScriptableObject
    {
        [Header("Identidad")]
        public string id;
        public string displayName;
        [TextArea(2, 3)] public string description;
        public Sprite icon;
        public Color placeholderColor = Color.white;
        public Rarity rarity = Rarity.Common;
        public ElementType element = ElementType.Neutral;
        public MonsterRole role = MonsterRole.Attacker;

        [Header("Estadísticas Base")]
        [Min(0f)] public float baseDamage = 25f;
        [Min(0.1f)] public float baseAttackSpeed = 1.0f; // Ataques por segundo
        [Min(0.5f)] public float baseRange = 2.2f;       // Unidades de mundo
        [Min(10f)] public float baseHp = 120f;
        [Min(0f)] public float splashRadius = 0f;        // 0 = objetivo único

        [Header("Progresión y Evolución")]
        [Min(1)] public int baseUpgradeCost = 15;
        [Min(1.05f)] public float upgradeCostGrowth = 1.24f;
        [Min(1)] public int evolutionLevelRequired = 5;
        [Min(1)] public int evolutionOrbCost = 40;
        [Min(1.1f)] public float evolutionStatMultiplier = 1.5f;

        [Header("Configuración de Tótems (si aplica)")]
        [Range(0f, 2f)] public float totemSpeedBonus = 0.35f;  // +35% velocidad ataque
        [Range(0f, 2f)] public float totemDamageBonus = 0.45f; // +45% daño

        // Calcula el coste de oro para subir desde currentLevel a currentLevel + 1
        public int GetUpgradeCost(int currentLevel)
        {
            return Mathf.RoundToInt(baseUpgradeCost * Mathf.Pow(upgradeCostGrowth, currentLevel - 1));
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Data/EnemyData.cs',
      title: 'EnemyData.cs',
      language: 'csharp',
      description: 'ScriptableObject para héroes enemigos del reino (campesino, leñador, mago, caballero y jefe).',
      code: `using UnityEngine;

namespace SummonersGreed.Data
{
    [CreateAssetMenu(fileName = "Enemy_", menuName = "SummonersGreed/Data/Enemy Data")]
    public class EnemyData : ScriptableObject
    {
        [Header("Identidad")]
        public string id;
        public string displayName;
        public EnemyKind kind = EnemyKind.Peasant;
        public ElementType element = ElementType.Neutral;
        public Sprite sprite;
        public Color placeholderColor = Color.gray;

        [Header("Atributos de Combate")]
        [Min(1f)] public float baseHp = 80f;
        [Min(0.2f)] public float moveSpeed = 1.4f;
        [Min(1)] public int chestDamage = 5;
        [Min(1)] public int barricadeDamage = 18;
        [Min(0.2f)] public float attackInterval = 0.9f;

        [Header("Recompensas")]
        [Min(1)] public int goldReward = 8;
        [Range(0f, 1f)] public float orbDropChance = 0.12f;
        [Min(1)] public int orbDropAmount = 1;
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Data/WaveData.cs',
      title: 'WaveData.cs',
      language: 'csharp',
      description: 'ScriptableObject para definir composiciones de oleadas y jefes periódicos.',
      code: `using System;
using System.Collections.Generic;
using UnityEngine;

namespace SummonersGreed.Data
{
    [Serializable]
    public struct WaveSpawnEntry
    {
        public EnemyData enemy;
        [Min(1)] public int count;
        [Min(0.15f)] public float spawnInterval;
    }

    [CreateAssetMenu(fileName = "Wave_", menuName = "SummonersGreed/Data/Wave Data")]
    public class WaveData : ScriptableObject
    {
        public int waveNumber = 1;
        public List<WaveSpawnEntry> entries = new List<WaveSpawnEntry>();
        public EnemyData bossOverride;
        public int bonusGoldOnClear = 25;
        public int bonusOrbsOnClear = 2;
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Data/SpellData.cs',
      title: 'SpellData.cs',
      language: 'csharp',
      description: 'ScriptableObject de los 4 hechizos activos del jugador con cooldown y área.',
      code: `using UnityEngine;

namespace SummonersGreed.Data
{
    [CreateAssetMenu(fileName = "Spell_", menuName = "SummonersGreed/Data/Spell Data")]
    public class SpellData : ScriptableObject
    {
        public SpellId spellId;
        public string displayName;
        [TextArea(2, 3)] public string description;
        public Sprite icon;
        public ElementType element = ElementType.Neutral;

        [Header("Balance del Hechizo")]
        [Min(1f)] public float cooldown = 10f;
        [Min(0f)] public float basePower = 150f;
        [Min(0f)] public float radius = 2.0f;
        [Min(0f)] public float duration = 3.5f;   // Útil para congelación
        [Min(1)] public int maxTargets = 3;       // Útil para rayo
        [Range(0f, 1f)] public float chestHealPct = 0.12f; // Útil para reconstruir barricadas
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Data/MapData.cs',
      title: 'MapData.cs',
      language: 'csharp',
      description: 'ScriptableObject que define waypoints, dificultad, barricadas y jefe final por mapa.',
      code: `using System;
using System.Collections.Generic;
using UnityEngine;

namespace SummonersGreed.Data
{
    [Serializable]
    public struct BarricadeSpawnData
    {
        public int barricadeId;
        public int segmentIndex;
        [Range(0.1f, 0.9f)] public float t;
        public float maxHp;
    }

    [CreateAssetMenu(fileName = "Map_", menuName = "SummonersGreed/Data/Map Data")]
    public class MapData : ScriptableObject
    {
        [Header("Información General")]
        public string id;
        public string mapName;         // The King, Ragefist Chieftain, Joint Revenge
        public string difficultyLabel; // Fácil, Media, Difícil
        public Sprite previewImage;
        public Color themeTint = Color.white;

        [Header("Dificultad y Recompensas")]
        [Min(0.5f)] public float difficultyMultiplier = 1.0f;
        [Min(0.5f)] public float goldMultiplier = 1.0f;
        [Min(1)] public int orbsPerWaveClear = 1;
        [Min(1)] public int bossEveryNWaves = 5;
        public EnemyData mapBoss;

        [Header("Recorrido y Obstáculos")]
        public List<Vector2> waypoints = new List<Vector2>();
        public List<BarricadeSpawnData> barricades = new List<BarricadeSpawnData>();

        [Header("Pool de Enemigos Base")]
        public List<EnemyData> enemyPool = new List<EnemyData>();
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Data/GachaBannerData.cs',
      title: 'GachaBannerData.cs',
      language: 'csharp',
      description: 'ScriptableObject configurable para probabilidades ponderadas y sistema de pity.',
      code: `using System;
using System.Collections.Generic;
using UnityEngine;

namespace SummonersGreed.Data
{
    [Serializable]
    public struct RarityWeight
    {
        public Rarity rarity;
        [Range(0f, 100f)] public float weight;
    }

    [CreateAssetMenu(fileName = "Banner_", menuName = "SummonersGreed/Data/Gacha Banner Data")]
    public class GachaBannerData : ScriptableObject
    {
        public string bannerId = "standard_portal";
        public string bannerName = "Portal Estándar";
        public int singlePullOrbCost = 10;
        public int tenPullOrbCost = 90;

        [Header("Pity System")]
        public bool enablePity = true;
        public int epicPityThreshold = 15;
        public int legendaryPityThreshold = 50;

        [Header("Pesos por Rareza")]
        public List<RarityWeight> rarityWeights = new List<RarityWeight>
        {
            new RarityWeight { rarity = Rarity.Common, weight = 58f },
            new RarityWeight { rarity = Rarity.Rare, weight = 26f },
            new RarityWeight { rarity = Rarity.Epic, weight = 11f },
            new RarityWeight { rarity = Rarity.Legendary, weight = 4f },
            new RarityWeight { rarity = Rarity.Mythic, weight = 1f },
        };

        public List<MonsterData> monsterPool = new List<MonsterData>();
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Data/GameBalanceConfig.cs',
      title: 'GameBalanceConfig.cs',
      language: 'csharp',
      description: 'Configuración global de sinergias, recompensas offline y escalado infinito de oleadas.',
      code: `using UnityEngine;

namespace SummonersGreed.Data
{
    [CreateAssetMenu(fileName = "GameBalanceConfig", menuName = "SummonersGreed/Config/Game Balance Config")]
    public class GameBalanceConfig : ScriptableObject
    {
        [Header("Sinergias Elementales")]
        public float strongElementMultiplier = 1.5f;
        public float weakElementMultiplier = 0.75f;

        [Header("Progresión Idle / Offline")]
        public int minOfflineSeconds = 60;
        public int maxOfflineSeconds = 8 * 3600; // Tope: 8 horas
        public float baseGoldPerMinute = 2.5f;
        public float goldPerPowerPerMinute = 0.045f;
        public float minutesPerOfflineOrb = 18f;

        [Header("Escalado de Oleadas Infinitas")]
        public float waveHpGrowthFactor = 1.16f;
        public float waveGoldGrowthPerWave = 0.12f;
        public int baseChestHp = 100;
    }
}`,
    },
  ],
};
