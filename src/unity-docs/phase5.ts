import { UnityPhase } from './types';

export const PHASE_5: UnityPhase = {
  id: 5,
  name: 'Fase 5: UI y Navegación (1080x1920)',
  summary:
    'Jerarquía completa de Canvas UGUI escalado a 1080x1920 portrait + TextMeshPro y scripts desacoplados para Boot, MainMenu, BattleHUD, SpellButtonUI, PortalUI, CollectionUI, MapSelectUI e IdleRewardPopupUI.',
  notes: [
    'Todos los Canvas usan Canvas Scaler: Scale With Screen Size · Reference Resolution 1080x1920 · Match 0.5.',
    'Añadir un componente SafeAreaPanel en el contenedor raíz de cada pantalla para evitar recortes por notch o barra gestual Android.',
  ],
  files: [
    {
      path: 'Docs/05_Jerarquia_Canvas_Escenas.md',
      title: 'Jerarquía de Canvas y escenas',
      language: 'markdown',
      description: 'Estructura recomendada de GameObjects en cada una de las 6 escenas.',
      code: `# Jerarquía de Escenas y Canvas (UGUI · 1080x1920 Portrait)

## 00_Boot
\`\`\`
- GameManager (DontDestroyOnLoad)
  - AudioService (SFX AudioSource + Music AudioSource)
- BootLoader (redirige automáticamente a MainMenu)
- Canvas (Loading TextMeshPro)
\`\`\`

## 01_MainMenu
\`\`\`
- Canvas [Scale With Screen Size: 1080x1920, Match 0.5]
  - SafeArea
    - TitleTMP ("SUMMONER'S GREED")
    - ResourceBar (GoldTMP, OrbsTMP)
    - ButtonColumn
      - PlayBattleBtn
      - PortalBtn
      - CollectionBtn
      - MapSelectBtn
    - IdleRewardPopup (inactivo por defecto)
\`\`\`

## 02_Battle
\`\`\`
- Main Camera (Orthographic, Size 6.5)
- GameplayRoot
  - DefenseGrid (9 GridCell con BoxCollider2D en capa "GridCell")
  - MonsterPlacementController (LineRenderer para círculo de rango)
  - WaveManager
  - ChestHealth (Sprite placeholder dorado + Collider)
  - SpellManager (4 ParticleSystem hijos)
- Canvas [1080x1920]
  - SafeArea
    - TopHUD (GoldTMP, OrbsTMP, WaveTMP, ChestHpTMP, SpeedBtn, PauseBtn, BackBtn)
    - BottomSpellBar
      - SpellBtn_Fireball (CooldownFill Image Radial360 + CooldownTMP)
      - SpellBtn_Freeze
      - SpellBtn_Lightning
      - SpellBtn_Rebuild
    - GameOverPanel (WaveReachedTMP + RetryBtn + MenuBtn)
\`\`\`

## 03_Collection
\`\`\`
- Canvas [1080x1920]
  - SafeArea
    - Header (BackBtn, GoldTMP, OrbsTMP)
    - ScrollView_Roster (GridLayoutGroup 3 cols -> prefabs MonsterCardUI)
    - InspectorPanel (NameTMP, StatsTMP, LevelUpBtn, EvolveBtn, SkillButtons x3)
\`\`\`

## 04_Portal
\`\`\`
- Canvas [1080x1920]
  - SafeArea
    - Header (BackBtn, OrbsTMP)
    - AltarImage + PityBars (EpicSlider, LegendarySlider)
    - PullButtons (Summon1Btn, Summon10Btn)
    - ResultGrid (GridLayoutGroup 5 cols)
\`\`\`

## 05_MapSelect
\`\`\`
- Canvas [1080x1920]
  - SafeArea
    - Header (BackBtn)
    - MapList (3 tarjetas: The King, Ragefist Chieftain, Joint Revenge)
\`\`\``,
    },
    {
      path: 'Assets/_Project/Scripts/UI/BootLoader.cs',
      title: 'BootLoader.cs',
      language: 'csharp',
      description: 'Transición inicial desde Boot hacia MainMenu una vez inicializado GameManager.',
      code: `using System.Collections;
using UnityEngine;
using SummonersGreed.Core;
using SummonersGreed.Data;

namespace SummonersGreed.UI
{
    public class BootLoader : MonoBehaviour
    {
        [SerializeField] private float minSplashSeconds = 0.4f;

        private IEnumerator Start()
        {
            yield return new WaitForSecondsRealtime(minSplashSeconds);
            GameManager.Instance.LoadScene(SceneName.MainMenu);
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/UI/MainMenuUI.cs',
      title: 'MainMenuUI.cs',
      language: 'csharp',
      description: 'Navegación principal hacia Batalla, Portal, Colección y Mapas.',
      code: `using TMPro;
using UnityEngine;
using UnityEngine.UI;
using SummonersGreed.Core;
using SummonersGreed.Data;

namespace SummonersGreed.UI
{
    public class MainMenuUI : MonoBehaviour
    {
        [SerializeField] private TMP_Text goldText;
        [SerializeField] private TMP_Text orbsText;
        [SerializeField] private Button playBattleButton;
        [SerializeField] private Button portalButton;
        [SerializeField] private Button collectionButton;
        [SerializeField] private Button mapSelectButton;

        private void OnEnable()
        {
            EventBus.Subscribe<CurrencyChangedEvent>(OnCurrencyChanged);
        }

        private void OnDisable()
        {
            EventBus.Unsubscribe<CurrencyChangedEvent>(OnCurrencyChanged);
        }

        private void Start()
        {
            playBattleButton.onClick.AddListener(() => GameManager.Instance.LoadScene(SceneName.Battle));
            portalButton.onClick.AddListener(() => GameManager.Instance.LoadScene(SceneName.Portal));
            collectionButton.onClick.AddListener(() => GameManager.Instance.LoadScene(SceneName.Collection));
            mapSelectButton.onClick.AddListener(() => GameManager.Instance.LoadScene(SceneName.MapSelect));

            var eco = GameManager.Instance.Economy;
            UpdateCurrency(eco.Gold, eco.Orbs);
        }

        private void OnCurrencyChanged(CurrencyChangedEvent evt) => UpdateCurrency(evt.Gold, evt.Orbs);

        private void UpdateCurrency(int gold, int orbs)
        {
            if (goldText != null) goldText.text = gold.ToString();
            if (orbsText != null) orbsText.text = orbs.ToString();
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/UI/BattleHUD.cs',
      title: 'BattleHUD.cs',
      language: 'csharp',
      description: 'HUD desacoplado de Batalla escuchando EventBus (oro, orbes, oleada, cofre, velocidad x1/x2 y pausa).',
      code: `using TMPro;
using UnityEngine;
using UnityEngine.UI;
using SummonersGreed.Core;
using SummonersGreed.Data;

namespace SummonersGreed.UI
{
    public class BattleHUD : MonoBehaviour
    {
        [Header("Textos")]
        [SerializeField] private TMP_Text goldText;
        [SerializeField] private TMP_Text orbsText;
        [SerializeField] private TMP_Text waveText;
        [SerializeField] private TMP_Text chestHpText;
        [SerializeField] private TMP_Text speedLabel;

        [Header("Botones")]
        [SerializeField] private Button speedButton;
        [SerializeField] private Button pauseButton;
        [SerializeField] private Button menuButton;

        [Header("Game Over")]
        [SerializeField] private GameObject gameOverPanel;
        [SerializeField] private TMP_Text gameOverWaveText;
        [SerializeField] private Button retryButton;

        private void OnEnable()
        {
            EventBus.Subscribe<CurrencyChangedEvent>(OnCurrency);
            EventBus.Subscribe<WaveChangedEvent>(OnWave);
            EventBus.Subscribe<ChestHpChangedEvent>(OnChestHp);
            EventBus.Subscribe<GameSpeedChangedEvent>(OnSpeedChanged);
            EventBus.Subscribe<GameOverEvent>(OnGameOver);
        }

        private void OnDisable()
        {
            EventBus.Unsubscribe<CurrencyChangedEvent>(OnCurrency);
            EventBus.Unsubscribe<WaveChangedEvent>(OnWave);
            EventBus.Unsubscribe<ChestHpChangedEvent>(OnChestHp);
            EventBus.Unsubscribe<GameSpeedChangedEvent>(OnSpeedChanged);
            EventBus.Unsubscribe<GameOverEvent>(OnGameOver);
        }

        private void Start()
        {
            speedButton.onClick.AddListener(() => GameManager.Instance.ToggleSpeed());
            pauseButton.onClick.AddListener(() => GameManager.Instance.SetPaused(!GameManager.Instance.IsPaused));
            menuButton.onClick.AddListener(() => GameManager.Instance.LoadScene(SceneName.MainMenu));
            retryButton.onClick.AddListener(() => GameManager.Instance.LoadScene(SceneName.Battle));

            if (gameOverPanel != null) gameOverPanel.SetActive(false);
            goldText.text = GameManager.Instance.Economy.Gold.ToString();
            orbsText.text = GameManager.Instance.Economy.Orbs.ToString();
            speedLabel.text = $"x{GameManager.Instance.SpeedMultiplier:0}";
        }

        private void OnCurrency(CurrencyChangedEvent e) { goldText.text = e.Gold.ToString(); orbsText.text = e.Orbs.ToString(); }
        private void OnWave(WaveChangedEvent e) { waveText.text = $"Oleada {e.WaveNumber}"; }
        private void OnChestHp(ChestHpChangedEvent e) { chestHpText.text = $"{e.CurrentHp}/{e.MaxHp}"; }
        private void OnSpeedChanged(GameSpeedChangedEvent e) { speedLabel.text = e.IsPaused ? "Pausa" : $"x{e.SpeedMultiplier:0}"; }

        private void OnGameOver(GameOverEvent e)
        {
            if (gameOverPanel != null) gameOverPanel.SetActive(true);
            if (gameOverWaveText != null) gameOverWaveText.text = $"Oleada alcanzada: {e.ReachedWave}";
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/UI/SpellButtonUI.cs',
      title: 'SpellButtonUI.cs',
      language: 'csharp',
      description: 'Botón reutilizable de hechizo con relleno radial de cooldown y texto en segundos.',
      code: `using TMPro;
using UnityEngine;
using UnityEngine.UI;
using SummonersGreed.Core;
using SummonersGreed.Data;
using SummonersGreed.Progression;

namespace SummonersGreed.UI
{
    public class SpellButtonUI : MonoBehaviour
    {
        [SerializeField] private SpellId spellId;
        [SerializeField] private SpellManager spellManager;
        [SerializeField] private Button button;
        [SerializeField] private Image cooldownFillImage;
        [SerializeField] private TMP_Text cooldownText;

        private void OnEnable()
        {
            EventBus.Subscribe<SpellCooldownEvent>(OnCooldownChanged);
        }

        private void OnDisable()
        {
            EventBus.Unsubscribe<SpellCooldownEvent>(OnCooldownChanged);
        }

        private void Start()
        {
            button.onClick.AddListener(() => spellManager?.CastSpell(spellId));
            SetReady();
        }

        private void OnCooldownChanged(SpellCooldownEvent evt)
        {
            if (evt.SpellId != spellId) return;
            if (evt.RemainingSeconds <= 0.01f)
            {
                SetReady();
                return;
            }

            button.interactable = false;
            if (cooldownFillImage != null)
                cooldownFillImage.fillAmount = Mathf.Clamp01(evt.RemainingSeconds / evt.MaxCooldown);
            if (cooldownText != null)
                cooldownText.text = $"{Mathf.CeilToInt(evt.RemainingSeconds)}s";
        }

        private void SetReady()
        {
            button.interactable = true;
            if (cooldownFillImage != null) cooldownFillImage.fillAmount = 0f;
            if (cooldownText != null) cooldownText.text = string.Empty;
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/UI/PortalUI.cs',
      title: 'PortalUI.cs',
      language: 'csharp',
      description: 'Pantalla de Invocación (Portal) con tiradas x1 / x10, barras de pity y cuadrícula de resultados.',
      code: `using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.UI;
using SummonersGreed.Core;
using SummonersGreed.Data;
using SummonersGreed.Progression;

namespace SummonersGreed.UI
{
    public class PortalUI : MonoBehaviour
    {
        [SerializeField] private TMP_Text orbsText;
        [SerializeField] private Slider epicPitySlider;
        [SerializeField] private Slider legendaryPitySlider;
        [SerializeField] private Button summonOneButton;
        [SerializeField] private Button summonTenButton;
        [SerializeField] private Button backButton;
        [SerializeField] private Transform resultsContainer;
        [SerializeField] private MonsterCardUI resultCardPrefab;

        private void Start()
        {
            summonOneButton.onClick.AddListener(() => PerformSummon(1));
            summonTenButton.onClick.AddListener(() => PerformSummon(10));
            backButton.onClick.AddListener(() => GameManager.Instance.LoadScene(SceneName.MainMenu));
            RefreshHeader();
        }

        private void PerformSummon(int count)
        {
            List<GachaPullResult> results = GameManager.Instance.Gacha.Pull(count);
            if (results.Count == 0) return;

            foreach (Transform child in resultsContainer) Destroy(child.gameObject);
            foreach (var r in results)
            {
                var card = Instantiate(resultCardPrefab, resultsContainer);
                card.Setup(r.Monster, GameManager.Instance.Collection.GetOwned(r.Monster.id));
            }
            RefreshHeader();
        }

        private void RefreshHeader()
        {
            var save = GameManager.Instance.Save.Current;
            var banner = GameManager.Instance.Gacha.Banner;
            orbsText.text = save.orbs.ToString();

            if (epicPitySlider != null && banner != null)
                epicPitySlider.value = (float)save.pityEpicCounter / banner.epicPityThreshold;
            if (legendaryPitySlider != null && banner != null)
                legendaryPitySlider.value = (float)save.pityLegendaryCounter / banner.legendaryPityThreshold;
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/UI/MonsterCardUI.cs',
      title: 'MonsterCardUI.cs',
      language: 'csharp',
      description: 'Tarjeta de monstruo reutilizable para Colección y resultados del Portal.',
      code: `using System;
using TMPro;
using UnityEngine;
using UnityEngine.UI;
using SummonersGreed.Core;
using SummonersGreed.Data;

namespace SummonersGreed.UI
{
    public class MonsterCardUI : MonoBehaviour
    {
        [SerializeField] private Image iconImage;
        [SerializeField] private TMP_Text nameText;
        [SerializeField] private TMP_Text levelText;
        [SerializeField] private Button selectButton;

        public void Setup(MonsterData data, OwnedMonsterData owned, Action<MonsterData> onClick = null)
        {
            if (iconImage != null)
            {
                iconImage.sprite = data.icon;
                iconImage.color = data.placeholderColor;
            }
            if (nameText != null) nameText.text = data.displayName;
            if (levelText != null) levelText.text = owned != null ? $"Nv. {owned.level}" : "Bloqueado";

            if (selectButton != null)
            {
                selectButton.onClick.RemoveAllListeners();
                selectButton.onClick.AddListener(() => onClick?.Invoke(data));
            }
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/UI/CollectionUI.cs',
      title: 'CollectionUI.cs',
      language: 'csharp',
      description: 'Pantalla de Colección con lista de monstruos, detalle, subida de nivel y evolución.',
      code: `using TMPro;
using UnityEngine;
using UnityEngine.UI;
using SummonersGreed.Core;
using SummonersGreed.Data;

namespace SummonersGreed.UI
{
    public class CollectionUI : MonoBehaviour
    {
        [SerializeField] private Transform rosterContainer;
        [SerializeField] private MonsterCardUI cardPrefab;
        [SerializeField] private TMP_Text selectedNameText;
        [SerializeField] private TMP_Text selectedStatsText;
        [SerializeField] private Button levelUpButton;
        [SerializeField] private Button evolveButton;
        [SerializeField] private Button backButton;

        private MonsterData _selectedMonster;

        private void Start()
        {
            backButton.onClick.AddListener(() => GameManager.Instance.LoadScene(SceneName.MainMenu));
            levelUpButton.onClick.AddListener(OnLevelUpClicked);
            evolveButton.onClick.AddListener(OnEvolveClicked);
            PopulateRoster();
        }

        private void PopulateRoster()
        {
            foreach (Transform child in rosterContainer) Destroy(child.gameObject);
            foreach (var monster in GameManager.Instance.AllMonsters)
            {
                var card = Instantiate(cardPrefab, rosterContainer);
                card.Setup(monster, GameManager.Instance.Collection.GetOwned(monster.id), SelectMonster);
            }
            if (GameManager.Instance.AllMonsters.Count > 0) SelectMonster(GameManager.Instance.AllMonsters[0]);
        }

        private void SelectMonster(MonsterData data)
        {
            _selectedMonster = data;
            var owned = GameManager.Instance.Collection.GetOwned(data.id);
            selectedNameText.text = data.displayName;

            if (owned == null)
            {
                selectedStatsText.text = "No desbloqueado. Invoca en el Portal.";
                levelUpButton.interactable = false;
                evolveButton.interactable = false;
                return;
            }

            selectedStatsText.text = $"Nivel {owned.level} | Rareza: {data.rarity}\\nDaño base: {data.baseDamage} | Alcance: {data.baseRange}";
            levelUpButton.interactable = GameManager.Instance.Economy.Gold >= data.GetUpgradeCost(owned.level);
            evolveButton.interactable = !owned.evolved && owned.level >= data.evolutionLevelRequired && GameManager.Instance.Economy.Orbs >= data.evolutionOrbCost;
        }

        private void OnLevelUpClicked()
        {
            if (_selectedMonster == null) return;
            if (GameManager.Instance.Collection.LevelUpMonster(_selectedMonster.id))
            {
                PopulateRoster();
                SelectMonster(_selectedMonster);
            }
        }

        private void OnEvolveClicked()
        {
            if (_selectedMonster == null) return;
            if (GameManager.Instance.Collection.EvolveMonster(_selectedMonster.id))
            {
                PopulateRoster();
                SelectMonster(_selectedMonster);
            }
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/UI/MapSelectUI.cs',
      title: 'MapSelectUI.cs',
      language: 'csharp',
      description: 'Selector de mapas ("The King", "Ragefist Chieftain", "Joint Revenge").',
      code: `using TMPro;
using UnityEngine;
using UnityEngine.UI;
using SummonersGreed.Core;
using SummonersGreed.Data;

namespace SummonersGreed.UI
{
    public class MapSelectUI : MonoBehaviour
    {
        [SerializeField] private Button backButton;
        [SerializeField] private Button theKingButton;
        [SerializeField] private Button ragefistButton;
        [SerializeField] private Button jointRevengeButton;
        [SerializeField] private TMP_Text statusText;

        private void Start()
        {
            backButton.onClick.AddListener(() => GameManager.Instance.LoadScene(SceneName.MainMenu));
            theKingButton.onClick.AddListener(() => ChooseMap("the_king"));
            ragefistButton.onClick.AddListener(() => ChooseMap("ragefist_chieftain"));
            jointRevengeButton.onClick.AddListener(() => ChooseMap("joint_revenge"));
        }

        private void ChooseMap(string mapId)
        {
            GameManager.Instance.Save.Current.selectedMapId = mapId;
            GameManager.Instance.Save.Save();
            if (statusText != null) statusText.text = $"Mapa seleccionado: {mapId}";
            GameManager.Instance.LoadScene(SceneName.Battle);
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/UI/IdleRewardPopupUI.cs',
      title: 'IdleRewardPopupUI.cs',
      language: 'csharp',
      description: 'Popup modal que muestra y reclama el oro y orbes acumulados offline.',
      code: `using TMPro;
using UnityEngine;
using UnityEngine.UI;
using SummonersGreed.Core;

namespace SummonersGreed.UI
{
    public class IdleRewardPopupUI : MonoBehaviour
    {
        [SerializeField] private GameObject rootPanel;
        [SerializeField] private TMP_Text summaryText;
        [SerializeField] private Button claimButton;

        private void OnEnable()
        {
            EventBus.Subscribe<IdleRewardReadyEvent>(ShowPopup);
        }

        private void OnDisable()
        {
            EventBus.Unsubscribe<IdleRewardReadyEvent>(ShowPopup);
        }

        private void Start()
        {
            claimButton.onClick.AddListener(OnClaim);
            if (GameManager.Instance.Idle.PendingReward.HasValue)
                ShowPopup(GameManager.Instance.Idle.PendingReward.Value);
            else
                rootPanel.SetActive(false);
        }

        private void ShowPopup(IdleRewardReadyEvent reward)
        {
            int mins = Mathf.Max(1, reward.ElapsedSeconds / 60);
            summaryText.text = $"Tiempo offline: {mins} min\\n+{reward.GoldEarned} Oro  |  +{reward.OrbsEarned} Orbes";
            rootPanel.SetActive(true);
        }

        private void OnClaim()
        {
            GameManager.Instance.Idle.ClaimPendingReward();
            rootPanel.SetActive(false);
        }
    }
}`,
    },
  ],
};
