import { UnityPhase } from './types';

export const PHASE_2: UnityPhase = {
  id: 2,
  name: 'Fase 2: Sistemas Centrales y Servicios',
  summary:
    'EventBus desacoplado, eventos globales, GameManager persistente (DontDestroyOnLoad), guardado local JSON en Application.persistentDataPath, economía, audio y recompensas offline.',
  notes: [
    'Todos los servicios persisten entre escenas y no dependen de referencias en el Inspector de cada escena.',
    'El guardado JSON se serializa de forma segura en Application.persistentDataPath/savegame.json y registra el timestamp Unix UTC para calcular progresión offline fiable.',
  ],
  files: [
    {
      path: 'Assets/_Project/Scripts/Core/EventBus.cs',
      title: 'EventBus.cs',
      language: 'csharp',
      description: 'Bus de eventos estático y ligero con structs para evitar acoplamiento rígido.',
      code: `using System;
using System.Collections.Generic;

namespace SummonersGreed.Core
{
    // Interfaz marcadora para todos los eventos del juego
    public interface IGameEvent { }

    // Bus de eventos ligero basado en genéricos sin asignaciones innecesarias
    public static class EventBus
    {
        private static readonly Dictionary<Type, Delegate> Subscribers = new Dictionary<Type, Delegate>();

        public static void Subscribe<T>(Action<T> handler) where T : struct, IGameEvent
        {
            Type type = typeof(T);
            if (Subscribers.TryGetValue(type, out Delegate existing))
            {
                Subscribers[type] = Delegate.Combine(existing, handler);
            }
            else
            {
                Subscribers[type] = handler;
            }
        }

        public static void Unsubscribe<T>(Action<T> handler) where T : struct, IGameEvent
        {
            Type type = typeof(T);
            if (!Subscribers.TryGetValue(type, out Delegate existing)) return;

            Delegate updated = Delegate.Remove(existing, handler);
            if (updated == null) Subscribers.Remove(type);
            else Subscribers[type] = updated;
        }

        public static void Publish<T>(T evt) where T : struct, IGameEvent
        {
            if (Subscribers.TryGetValue(typeof(T), out Delegate existing) && existing is Action<T> callback)
            {
                callback.Invoke(evt);
            }
        }

        public static void ClearAll()
        {
            Subscribers.Clear();
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Core/GameEvents.cs',
      title: 'GameEvents.cs',
      language: 'csharp',
      description: 'Definición centralizada de eventos del ciclo de batalla, economía, gacha y UI.',
      code: `using SummonersGreed.Data;

namespace SummonersGreed.Core
{
    public struct CurrencyChangedEvent : IGameEvent
    {
        public int Gold;
        public int Orbs;
    }

    public struct WaveChangedEvent : IGameEvent
    {
        public int WaveNumber;
        public int EnemiesRemaining;
    }

    public struct ChestHpChangedEvent : IGameEvent
    {
        public int CurrentHp;
        public int MaxHp;
    }

    public struct GameOverEvent : IGameEvent
    {
        public int ReachedWave;
        public string MapId;
    }

    public struct GridChangedEvent : IGameEvent
    {
        public int CellIndex;
    }

    public struct MonsterUpgradedEvent : IGameEvent
    {
        public string MonsterId;
        public int NewLevel;
        public bool Evolved;
    }

    public struct SpellCooldownEvent : IGameEvent
    {
        public SpellId SpellId;
        public float RemainingSeconds;
        public float MaxCooldown;
    }

    public struct IdleRewardReadyEvent : IGameEvent
    {
        public int ElapsedSeconds;
        public int GoldEarned;
        public int OrbsEarned;
    }

    public struct GameSpeedChangedEvent : IGameEvent
    {
        public float SpeedMultiplier;
        public bool IsPaused;
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Core/SaveData.cs',
      title: 'SaveData.cs',
      language: 'csharp',
      description: 'Estructura serializable con JsonUtility para guardar progreso local.',
      code: `using System;
using System.Collections.Generic;

namespace SummonersGreed.Core
{
    [Serializable]
    public class OwnedMonsterData
    {
        public string monsterId;
        public int level = 1;
        public int stars = 1;
        public int duplicates = 0;
        public bool evolved = false;

        // Árbol de habilidades simple (0..5 cada nodo)
        public int skillPowerRank = 0;
        public int skillHasteRank = 0;
        public int skillElementalRank = 0;
    }

    [Serializable]
    public class MapProgressEntry
    {
        public string mapId;
        public int bestWave = 0;
    }

    [Serializable]
    public class SaveData
    {
        public int gold = 250;
        public int orbs = 100;
        public string selectedMapId = "the_king";

        // Lista plana compatible con UnityEngine.JsonUtility
        public List<OwnedMonsterData> ownedMonsters = new List<OwnedMonsterData>();
        public string[] gridSlots = new string[9]; // Índices 0..8 de la cuadrícula 3x3
        public List<MapProgressEntry> mapProgress = new List<MapProgressEntry>();

        public int pityEpicCounter = 0;
        public int pityLegendaryCounter = 0;
        public int totalSummons = 0;

        public long lastSavedUnixUtc = 0;
        public bool isMuted = false;
        public float preferredGameSpeed = 1f;
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Core/SaveService.cs',
      title: 'SaveService.cs',
      language: 'csharp',
      description: 'Servicio de guardado/carga en JSON local con escritura atómica.',
      code: `using System;
using System.IO;
using UnityEngine;

namespace SummonersGreed.Core
{
    public class SaveService
    {
        private const string FileName = "savegame.json";
        private readonly string _filePath;

        public SaveData Current { get; private set; }

        public SaveService()
        {
            _filePath = Path.Combine(Application.persistentDataPath, FileName);
        }

        public void Load()
        {
            try
            {
                if (!File.Exists(_filePath))
                {
                    Current = CreateDefaultSave();
                    Save();
                    return;
                }

                string json = File.ReadAllText(_filePath);
                Current = JsonUtility.FromJson<SaveData>(json) ?? CreateDefaultSave();

                if (Current.gridSlots == null || Current.gridSlots.Length != 9)
                {
                    Current.gridSlots = new string[9];
                }
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[SaveService] Error leyendo guardado: {ex.Message}. Se crea uno nuevo.");
                Current = CreateDefaultSave();
            }
        }

        public void Save()
        {
            try
            {
                Current.lastSavedUnixUtc = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
                string json = JsonUtility.ToJson(Current, true);
                string tempPath = _filePath + ".tmp";
                File.WriteAllText(tempPath, json);

                if (File.Exists(_filePath)) File.Delete(_filePath);
                File.Move(tempPath, _filePath);
            }
            catch (Exception ex)
            {
                Debug.LogError($"[SaveService] Error guardando partida: {ex.Message}");
            }
        }

        private SaveData CreateDefaultSave()
        {
            var data = new SaveData
            {
                gold = 260,
                orbs = 110,
                selectedMapId = "the_king",
                lastSavedUnixUtc = DateTimeOffset.UtcNow.ToUnixTimeSeconds()
            };

            data.ownedMonsters.Add(new OwnedMonsterData { monsterId = "slime_verde", level = 2 });
            data.ownedMonsters.Add(new OwnedMonsterData { monsterId = "goblin_arquero", level = 2 });
            data.ownedMonsters.Add(new OwnedMonsterData { monsterId = "chispita", level = 1 });
            data.ownedMonsters.Add(new OwnedMonsterData { monsterId = "totem_speedy", level = 1 });
            data.ownedMonsters.Add(new OwnedMonsterData { monsterId = "totem_mighty", level = 1 });

            data.gridSlots[0] = "totem_speedy";
            data.gridSlots[1] = "chispita";
            data.gridSlots[2] = "totem_mighty";
            data.gridSlots[3] = "slime_verde";
            data.gridSlots[5] = "goblin_arquero";

            return data;
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Core/EconomyService.cs',
      title: 'EconomyService.cs',
      language: 'csharp',
      description: 'Gestión segura de oro y orbes mágicos con publicación de eventos.',
      code: `using UnityEngine;

namespace SummonersGreed.Core
{
    public class EconomyService
    {
        private readonly SaveService _save;

        public int Gold => _save.Current.gold;
        public int Orbs => _save.Current.orbs;

        public EconomyService(SaveService save)
        {
            _save = save;
        }

        public void AddGold(int amount)
        {
            if (amount <= 0) return;
            _save.Current.gold += amount;
            PublishCurrency();
        }

        public bool SpendGold(int amount)
        {
            if (amount < 0 || _save.Current.gold < amount) return false;
            _save.Current.gold -= amount;
            PublishCurrency();
            return true;
        }

        public void AddOrbs(int amount)
        {
            if (amount <= 0) return;
            _save.Current.orbs += amount;
            PublishCurrency();
        }

        public bool SpendOrbs(int amount)
        {
            if (amount < 0 || _save.Current.orbs < amount) return false;
            _save.Current.orbs -= amount;
            PublishCurrency();
            return true;
        }

        public void PublishCurrency()
        {
            EventBus.Publish(new CurrencyChangedEvent
            {
                Gold = _save.Current.gold,
                Orbs = _save.Current.orbs
            });
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Core/AudioService.cs',
      title: 'AudioService.cs',
      language: 'csharp',
      description: 'Reproductor ligero de SFX y música persistente con soporte de silencio.',
      code: `using UnityEngine;

namespace SummonersGreed.Core
{
    public class AudioService : MonoBehaviour
    {
        [SerializeField] private AudioSource sfxSource;
        [SerializeField] private AudioSource musicSource;

        private SaveService _save;

        public bool IsMuted => _save != null && _save.Current.isMuted;

        public void Initialize(SaveService save)
        {
            _save = save;
            ApplyMuteState();
        }

        public void PlaySfx(AudioClip clip, float volume = 0.8f)
        {
            if (clip == null || IsMuted || sfxSource == null) return;
            sfxSource.PlayOneShot(clip, volume);
        }

        public void PlayMusic(AudioClip clip, float volume = 0.35f)
        {
            if (clip == null || musicSource == null) return;
            if (musicSource.clip == clip && musicSource.isPlaying) return;
            musicSource.clip = clip;
            musicSource.volume = volume;
            musicSource.loop = true;
            musicSource.Play();
            ApplyMuteState();
        }

        public void ToggleMute()
        {
            if (_save == null) return;
            _save.Current.isMuted = !_save.Current.isMuted;
            ApplyMuteState();
            _save.Save();
        }

        private void ApplyMuteState()
        {
            bool muted = IsMuted;
            if (sfxSource != null) sfxSource.mute = muted;
            if (musicSource != null) musicSource.mute = muted;
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Core/IdleRewardService.cs',
      title: 'IdleRewardService.cs',
      language: 'csharp',
      description: 'Cálculo de oro y orbes ganados mientras la app estuvo cerrada, con tope máximo configurable.',
      code: `using System;
using UnityEngine;
using SummonersGreed.Data;

namespace SummonersGreed.Core
{
    public class IdleRewardService
    {
        private readonly SaveService _save;
        private readonly EconomyService _economy;
        private readonly GameBalanceConfig _config;

        public IdleRewardReadyEvent? PendingReward { get; private set; }

        public IdleRewardService(SaveService save, EconomyService economy, GameBalanceConfig config)
        {
            _save = save;
            _economy = economy;
            _config = config;
        }

        // Debe ejecutarse al iniciar Boot tras cargar SaveService
        public void EvaluateOfflineProgress(float currentTeamPower)
        {
            long now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            long last = _save.Current.lastSavedUnixUtc;
            if (last <= 0) return;

            int elapsed = (int)Math.Max(0, now - last);
            if (elapsed < _config.minOfflineSeconds) return;

            int capped = Mathf.Min(elapsed, _config.maxOfflineSeconds);
            float minutes = capped / 60f;
            int goldEarned = Mathf.Max(10, Mathf.RoundToInt(minutes * (_config.baseGoldPerMinute + currentTeamPower * _config.goldPerPowerPerMinute)));
            int orbsEarned = Mathf.Max(1, Mathf.FloorToInt(minutes / _config.minutesPerOfflineOrb));

            PendingReward = new IdleRewardReadyEvent
            {
                ElapsedSeconds = capped,
                GoldEarned = goldEarned,
                OrbsEarned = orbsEarned
            };

            EventBus.Publish(PendingReward.Value);
        }

        public void ClaimPendingReward()
        {
            if (!PendingReward.HasValue) return;
            IdleRewardReadyEvent reward = PendingReward.Value;
            PendingReward = null;

            _economy.AddGold(reward.GoldEarned);
            _economy.AddOrbs(reward.OrbsEarned);
            _save.Save();
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Core/GameManager.cs',
      title: 'GameManager.cs',
      language: 'csharp',
      description: 'Orquestador persistente DontDestroyOnLoad: servicios, velocidad x1/x2, pausa y cambios de escena.',
      code: `using System.Collections.Generic;
using UnityEngine;
using UnityEngine.SceneManagement;
using SummonersGreed.Data;
using SummonersGreed.Progression;

namespace SummonersGreed.Core
{
    public class GameManager : MonoBehaviour
    {
        public static GameManager Instance { get; private set; }

        [Header("Configuración y Bases de Datos")]
        [SerializeField] private GameBalanceConfig balanceConfig;
        [SerializeField] private GachaBannerData defaultBanner;
        [SerializeField] private List<MonsterData> monsterDatabase = new List<MonsterData>();
        [SerializeField] private List<MapData> mapDatabase = new List<MapData>();
        [SerializeField] private AudioService audioService;

        public GameBalanceConfig Balance => balanceConfig;
        public SaveService Save { get; private set; }
        public EconomyService Economy { get; private set; }
        public IdleRewardService Idle { get; private set; }
        public CollectionService Collection { get; private set; }
        public GachaService Gacha { get; private set; }
        public AudioService Audio => audioService;

        public bool IsPaused { get; private set; }
        public float SpeedMultiplier { get; private set; } = 1f;

        private readonly Dictionary<string, MonsterData> _monsterLookup = new Dictionary<string, MonsterData>();
        private readonly Dictionary<string, MapData> _mapLookup = new Dictionary<string, MapData>();

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }

            Instance = this;
            DontDestroyOnLoad(gameObject);

            IndexDatabases();
            InitializeServices();
        }

        private void IndexDatabases()
        {
            _monsterLookup.Clear();
            foreach (var m in monsterDatabase)
                if (m != null && !string.IsNullOrEmpty(m.id)) _monsterLookup[m.id] = m;

            _mapLookup.Clear();
            foreach (var map in mapDatabase)
                if (map != null && !string.IsNullOrEmpty(map.id)) _mapLookup[map.id] = map;
        }

        private void InitializeServices()
        {
            Save = new SaveService();
            Save.Load();

            Economy = new EconomyService(Save);
            Collection = new CollectionService(Save, Economy, _monsterLookup);
            Gacha = new GachaService(Save, Economy, Collection, defaultBanner);
            Idle = new IdleRewardService(Save, Economy, balanceConfig);

            if (audioService != null) audioService.Initialize(Save);

            SpeedMultiplier = Save.Current.preferredGameSpeed >= 2f ? 2f : 1f;
            Time.timeScale = SpeedMultiplier;

            float teamPower = Collection.CalculateTeamPower();
            Idle.EvaluateOfflineProgress(teamPower);
        }

        public MonsterData GetMonsterData(string id) => _monsterLookup.TryGetValue(id, out var d) ? d : null;
        public MapData GetMapData(string id) => _mapLookup.TryGetValue(id, out var d) ? d : null;
        public MapData GetSelectedMap() => GetMapData(Save.Current.selectedMapId) ?? (mapDatabase.Count > 0 ? mapDatabase[0] : null);
        public IReadOnlyList<MapData> AllMaps => mapDatabase;
        public IReadOnlyList<MonsterData> AllMonsters => monsterDatabase;

        public void ToggleSpeed()
        {
            SpeedMultiplier = SpeedMultiplier >= 2f ? 1f : 2f;
            Save.Current.preferredGameSpeed = SpeedMultiplier;
            if (!IsPaused) Time.timeScale = SpeedMultiplier;
            EventBus.Publish(new GameSpeedChangedEvent { SpeedMultiplier = SpeedMultiplier, IsPaused = IsPaused });
            Save.Save();
        }

        public void SetPaused(bool paused)
        {
            IsPaused = paused;
            Time.timeScale = paused ? 0f : SpeedMultiplier;
            EventBus.Publish(new GameSpeedChangedEvent { SpeedMultiplier = SpeedMultiplier, IsPaused = IsPaused });
        }

        public void LoadScene(SceneName scene)
        {
            SetPaused(false);
            Save.Save();
            SceneManager.LoadScene(scene.ToString());
        }

        private void OnApplicationPause(bool pauseStatus)
        {
            if (pauseStatus) Save?.Save();
        }

        private void OnApplicationQuit()
        {
            Save?.Save();
        }
    }
}`,
    },
  ],
};
