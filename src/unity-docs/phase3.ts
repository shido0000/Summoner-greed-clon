import { UnityPhase } from './types';

export const PHASE_3: UnityPhase = {
  id: 3,
  name: 'Fase 3: Grid 3x3, Combate y Oleadas',
  summary:
    'Cuadrícula táctica con snapping y validación, sinergias elementales, recálculo de tótems Speedy/Mighty en celdas adyacentes, proyectiles, barricadas destructibles, vida del cofre y oleadas infinitas con jefes.',
  notes: [
    'La cuadrícula 3x3 calcula adyacencia ortogonal (arriba, abajo, izquierda, derecha) cada vez que se coloca o retira un monstruo.',
    'Las unidades utilizan rangos visuales mediante LineRenderer para no depender de sprites externos.',
  ],
  files: [
    {
      path: 'Assets/_Project/Scripts/Gameplay/ElementalSynergy.cs',
      title: 'ElementalSynergy.cs',
      language: 'csharp',
      description: 'Cálculo puro de ventajas/desventajas elementales (Fuego > Hielo > Rayo > Fuego).',
      code: `using SummonersGreed.Data;

namespace SummonersGreed.Gameplay
{
    public static class ElementalSynergy
    {
        // Devuelve el multiplicador de daño según afinidad elemental
        public static float GetMultiplier(
            ElementType attacker,
            ElementType defender,
            float strongBase = 1.5f,
            float weakBase = 0.75f,
            float bonusSkillPct = 0f)
        {
            if (attacker == ElementType.Neutral || defender == ElementType.Neutral)
                return 1f;

            bool isStrong =
                (attacker == ElementType.Fire && defender == ElementType.Ice) ||
                (attacker == ElementType.Ice && defender == ElementType.Lightning) ||
                (attacker == ElementType.Lightning && defender == ElementType.Fire);

            if (isStrong) return strongBase + bonusSkillPct;

            bool isWeak =
                (defender == ElementType.Fire && attacker == ElementType.Ice) ||
                (defender == ElementType.Ice && attacker == ElementType.Lightning) ||
                (defender == ElementType.Lightning && attacker == ElementType.Fire);

            return isWeak ? weakBase : 1f;
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Gameplay/GridCell.cs',
      title: 'GridCell.cs',
      language: 'csharp',
      description: 'Representa una celda individual de la cuadrícula 3x3 con feedback visual.',
      code: `using UnityEngine;

namespace SummonersGreed.Gameplay
{
    public class GridCell : MonoBehaviour
    {
        [SerializeField] private int cellIndex;
        [SerializeField] private SpriteRenderer highlightRenderer;
        [SerializeField] private Color normalColor = new Color(1f, 1f, 1f, 0.14f);
        [SerializeField] private Color selectedColor = new Color(0.9f, 0.66f, 0.24f, 0.45f);

        public int CellIndex => cellIndex;
        public MonsterUnit Occupant { get; private set; }
        public bool IsOccupied => Occupant != null;

        public void SetIndex(int index) => cellIndex = index;

        public void AssignUnit(MonsterUnit unit)
        {
            Occupant = unit;
            if (unit != null)
            {
                unit.transform.position = transform.position;
            }
        }

        public void ClearUnit()
        {
            Occupant = null;
        }

        public void SetSelected(bool selected)
        {
            if (highlightRenderer != null)
            {
                highlightRenderer.color = selected ? selectedColor : normalColor;
            }
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Gameplay/DefenseGrid.cs',
      title: 'DefenseGrid.cs',
      language: 'csharp',
      description: 'Gestiona las 9 celdas, colocación con validación, intercambio y recálculo de tótems adyacentes.',
      code: `using System.Collections.Generic;
using UnityEngine;
using SummonersGreed.Core;
using SummonersGreed.Data;

namespace SummonersGreed.Gameplay
{
    public class DefenseGrid : MonoBehaviour
    {
        [SerializeField] private GridCell[] cells = new GridCell[9];
        [SerializeField] private MonsterUnit monsterPrefab;
        [SerializeField] private Transform unitsContainer;

        private void Start()
        {
            RestoreFromSave();
        }

        // Restaura la alineación guardada en JSON
        public void RestoreFromSave()
        {
            var save = GameManager.Instance.Save.Current;
            for (int i = 0; i < 9 && i < cells.Length; i++)
            {
                cells[i].SetIndex(i);
                string monsterId = save.gridSlots[i];
                if (!string.IsNullOrEmpty(monsterId))
                {
                    SpawnUnitInCell(i, monsterId);
                }
            }
            RecalculateTotemBuffs();
        }

        // Coloca o intercambia un monstruo garantizando que no se duplique en dos celdas
        public bool PlaceOrSwapMonster(int targetIndex, string monsterId)
        {
            if (targetIndex < 0 || targetIndex >= cells.Length) return false;
            var save = GameManager.Instance.Save.Current;

            int previousIndex = System.Array.IndexOf(save.gridSlots, monsterId);
            string displacedId = save.gridSlots[targetIndex];

            save.gridSlots[targetIndex] = monsterId;
            if (previousIndex >= 0 && previousIndex != targetIndex)
            {
                save.gridSlots[previousIndex] = displacedId;
            }

            RebuildCellVisual(targetIndex, save.gridSlots[targetIndex]);
            if (previousIndex >= 0 && previousIndex != targetIndex)
            {
                RebuildCellVisual(previousIndex, save.gridSlots[previousIndex]);
            }

            RecalculateTotemBuffs();
            GameManager.Instance.Save.Save();
            EventBus.Publish(new GridChangedEvent { CellIndex = targetIndex });
            return true;
        }

        public void RemoveFromCell(int cellIndex)
        {
            if (cellIndex < 0 || cellIndex >= cells.Length) return;
            var save = GameManager.Instance.Save.Current;
            save.gridSlots[cellIndex] = null;
            RebuildCellVisual(cellIndex, null);
            RecalculateTotemBuffs();
            GameManager.Instance.Save.Save();
            EventBus.Publish(new GridChangedEvent { CellIndex = cellIndex });
        }

        // Aplica los bonos de Speedy y Mighty únicamente a celdas ortogonales adyacentes
        public void RecalculateTotemBuffs()
        {
            for (int i = 0; i < cells.Length; i++)
            {
                if (cells[i].Occupant == null) continue;
                float speedBonus = 0f;
                float damageBonus = 0f;

                foreach (int neighborIndex in GetAdjacentIndices(i))
                {
                    MonsterUnit neighbor = cells[neighborIndex].Occupant;
                    if (neighbor == null || neighbor.Data == null) continue;

                    float scale = 1f + (neighbor.Progress.level - 1) * 0.06f + (neighbor.Progress.evolved ? 0.25f : 0f);
                    if (neighbor.Data.role == MonsterRole.TotemSpeed)
                        speedBonus += neighbor.Data.totemSpeedBonus * scale;
                    else if (neighbor.Data.role == MonsterRole.TotemDamage)
                        damageBonus += neighbor.Data.totemDamageBonus * scale;
                }

                cells[i].Occupant.ApplyTotemBuffs(speedBonus, damageBonus);
            }
        }

        public List<int> GetAdjacentIndices(int index)
        {
            int row = index / 3;
            int col = index % 3;
            var list = new List<int>(4);
            if (row > 0) list.Add((row - 1) * 3 + col);
            if (row < 2) list.Add((row + 1) * 3 + col);
            if (col > 0) list.Add(row * 3 + (col - 1));
            if (col < 2) list.Add(row * 3 + (col + 1));
            return list;
        }

        public GridCell GetCell(int index) => (index >= 0 && index < cells.Length) ? cells[index] : null;

        private void RebuildCellVisual(int index, string monsterId)
        {
            if (cells[index].Occupant != null)
            {
                Destroy(cells[index].Occupant.gameObject);
                cells[index].ClearUnit();
            }
            if (!string.IsNullOrEmpty(monsterId)) SpawnUnitInCell(index, monsterId);
        }

        private void SpawnUnitInCell(int index, string monsterId)
        {
            var data = GameManager.Instance.GetMonsterData(monsterId);
            var progress = GameManager.Instance.Collection.GetOwned(monsterId);
            if (data == null || progress == null || monsterPrefab == null) return;

            MonsterUnit unit = Instantiate(monsterPrefab, cells[index].transform.position, Quaternion.identity, unitsContainer);
            unit.Initialize(data, progress);
            cells[index].AssignUnit(unit);
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Gameplay/MonsterPlacementController.cs',
      title: 'MonsterPlacementController.cs',
      language: 'csharp',
      description: 'Selección táctil/ratón sobre celdas 3x3, snapping y visualización de rango.',
      code: `using UnityEngine;
using UnityEngine.InputSystem;

namespace SummonersGreed.Gameplay
{
    public class MonsterPlacementController : MonoBehaviour
    {
        [SerializeField] private Camera worldCamera;
        [SerializeField] private DefenseGrid defenseGrid;
        [SerializeField] private LineRenderer rangeCircle;
        [SerializeField] private LayerMask cellLayer;

        private int _selectedCellIndex = -1;
        private string _pendingMonsterId;

        public void BeginPlacing(string monsterId)
        {
            _pendingMonsterId = monsterId;
        }

        private void Update()
        {
            if (Pointer.current == null || !Pointer.current.press.wasPressedThisFrame) return;

            Vector2 screenPos = Pointer.current.position.ReadValue();
            Vector2 worldPos = worldCamera.ScreenToWorldPoint(screenPos);
            Collider2D hit = Physics2D.OverlapPoint(worldPos, cellLayer);
            if (hit == null) return;

            GridCell cell = hit.GetComponent<GridCell>();
            if (cell == null) return;

            if (!string.IsNullOrEmpty(_pendingMonsterId))
            {
                defenseGrid.PlaceOrSwapMonster(cell.CellIndex, _pendingMonsterId);
                _pendingMonsterId = null;
            }
            else if (_selectedCellIndex >= 0 && _selectedCellIndex != cell.CellIndex && !cell.IsOccupied)
            {
                var prev = defenseGrid.GetCell(_selectedCellIndex);
                if (prev != null && prev.IsOccupied)
                {
                    defenseGrid.PlaceOrSwapMonster(cell.CellIndex, prev.Occupant.Data.id);
                }
            }

            SelectCell(cell.CellIndex);
        }

        public void SelectCell(int index)
        {
            if (_selectedCellIndex >= 0) defenseGrid.GetCell(_selectedCellIndex)?.SetSelected(false);
            _selectedCellIndex = index;
            GridCell cell = defenseGrid.GetCell(index);
            cell?.SetSelected(true);
            DrawRangeCircle(cell?.Occupant);
        }

        private void DrawRangeCircle(MonsterUnit unit)
        {
            if (rangeCircle == null) return;
            if (unit == null || unit.Data.role != Data.MonsterRole.Attacker)
            {
                rangeCircle.enabled = false;
                return;
            }

            rangeCircle.enabled = true;
            const int segments = 48;
            rangeCircle.positionCount = segments;
            float r = unit.EffectiveRange;
            Vector3 center = unit.transform.position;

            for (int i = 0; i < segments; i++)
            {
                float angle = (Mathf.PI * 2f * i) / segments;
                rangeCircle.SetPosition(i, center + new Vector3(Mathf.Cos(angle) * r, Mathf.Sin(angle) * r, 0f));
            }
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Gameplay/MonsterUnit.cs',
      title: 'MonsterUnit.cs',
      language: 'csharp',
      description: 'Unidad de defensa automática que busca al enemigo más avanzado en rango y dispara proyectiles.',
      code: `using UnityEngine;
using SummonersGreed.Core;
using SummonersGreed.Data;

namespace SummonersGreed.Gameplay
{
    public class MonsterUnit : MonoBehaviour
    {
        [SerializeField] private SpriteRenderer bodyRenderer;
        [SerializeField] private Projectile projectilePrefab;

        public MonsterData Data { get; private set; }
        public OwnedMonsterData Progress { get; private set; }

        public float TotemSpeedBonus { get; private set; }
        public float TotemDamageBonus { get; private set; }
        public float EffectiveDamage { get; private set; }
        public float EffectiveAttackSpeed { get; private set; }
        public float EffectiveRange { get; private set; }

        private float _attackCooldown;

        public void Initialize(MonsterData data, OwnedMonsterData progress)
        {
            Data = data;
            Progress = progress;

            if (bodyRenderer != null)
            {
                bodyRenderer.sprite = data.icon;
                bodyRenderer.color = data.placeholderColor;
            }

            RecalculateStats();
        }

        public void ApplyTotemBuffs(float speedBonus, float damageBonus)
        {
            TotemSpeedBonus = speedBonus;
            TotemDamageBonus = damageBonus;
            RecalculateStats();
        }

        public void RecalculateStats()
        {
            float levelScale = 1f + (Progress.level - 1) * 0.22f;
            float evoScale = Progress.evolved ? Data.evolutionStatMultiplier : 1f;
            float starScale = 1f + (Progress.stars - 1) * 0.18f;
            float skillDamage = Progress.skillPowerRank * 0.12f;
            float skillHaste = Progress.skillHasteRank * 0.08f;

            EffectiveDamage = Data.baseDamage * levelScale * evoScale * starScale * (1f + TotemDamageBonus + skillDamage);
            EffectiveAttackSpeed = Data.baseAttackSpeed * (1f + TotemSpeedBonus + skillHaste);
            EffectiveRange = Data.baseRange + skillHaste * 0.5f;
        }

        private void Update()
        {
            if (Data == null || Data.role != MonsterRole.Attacker) return;

            _attackCooldown -= Time.deltaTime;
            if (_attackCooldown > 0f) return;

            EnemyUnit target = FindBestTarget();
            if (target == null) return;

            _attackCooldown = 1f / Mathf.Max(0.15f, EffectiveAttackSpeed);
            FireProjectile(target);
        }

        private EnemyUnit FindBestTarget()
        {
            EnemyUnit best = null;
            float bestProgress = -1f;

            foreach (EnemyUnit enemy in EnemyUnit.ActiveEnemies)
            {
                if (enemy == null || enemy.IsDead) continue;
                if (Vector2.Distance(transform.position, enemy.transform.position) <= EffectiveRange)
                {
                    if (enemy.PathProgress > bestProgress)
                    {
                        bestProgress = enemy.PathProgress;
                        best = enemy;
                    }
                }
            }
            return best;
        }

        private void FireProjectile(EnemyUnit target)
        {
            if (projectilePrefab == null) return;
            Projectile proj = Instantiate(projectilePrefab, transform.position, Quaternion.identity);
            float elemSkillBonus = Progress.skillElementalRank * 0.10f;
            proj.Setup(target, EffectiveDamage, Data.element, Data.splashRadius, elemSkillBonus);
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Gameplay/Projectile.cs',
      title: 'Projectile.cs',
      language: 'csharp',
      description: 'Proyectil guiado con soporte de área y ventaja elemental.',
      code: `using UnityEngine;
using SummonersGreed.Core;
using SummonersGreed.Data;

namespace SummonersGreed.Gameplay
{
    public class Projectile : MonoBehaviour
    {
        [SerializeField] private float speed = 9f;

        private EnemyUnit _target;
        private float _damage;
        private ElementType _element;
        private float _splashRadius;
        private float _elementalSkillBonus;

        public void Setup(EnemyUnit target, float damage, ElementType element, float splashRadius, float elementalSkillBonus)
        {
            _target = target;
            _damage = damage;
            _element = element;
            _splashRadius = splashRadius;
            _elementalSkillBonus = elementalSkillBonus;
        }

        private void Update()
        {
            if (_target == null || _target.IsDead)
            {
                Destroy(gameObject);
                return;
            }

            Vector3 dir = _target.transform.position - transform.position;
            float step = speed * Time.deltaTime;
            if (dir.magnitude <= step + 0.1f)
            {
                ApplyImpact();
                Destroy(gameObject);
                return;
            }
            transform.position += dir.normalized * step;
        }

        private void ApplyImpact()
        {
            var cfg = GameManager.Instance.Balance;
            if (_splashRadius <= 0f)
            {
                float mult = ElementalSynergy.GetMultiplier(_element, _target.Data.element, cfg.strongElementMultiplier, cfg.weakElementMultiplier, _elementalSkillBonus);
                _target.TakeDamage(_damage * mult, _element == ElementType.Ice ? 0.5f : 0f);
                return;
            }

            foreach (EnemyUnit enemy in EnemyUnit.ActiveEnemies.ToArray())
            {
                if (enemy == null || enemy.IsDead) continue;
                if (Vector2.Distance(enemy.transform.position, _target.transform.position) <= _splashRadius)
                {
                    float mult = ElementalSynergy.GetMultiplier(_element, enemy.Data.element, cfg.strongElementMultiplier, cfg.weakElementMultiplier, _elementalSkillBonus);
                    enemy.TakeDamage(_damage * mult, _element == ElementType.Ice ? 0.5f : 0f);
                }
            }
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Gameplay/EnemyUnit.cs',
      title: 'EnemyUnit.cs',
      language: 'csharp',
      description: 'Héroe enemigo que avanza por waypoints, golpea barricadas y ataca el cofre.',
      code: `using System.Collections.Generic;
using UnityEngine;
using SummonersGreed.Core;
using SummonersGreed.Data;

namespace SummonersGreed.Gameplay
{
    public class EnemyUnit : MonoBehaviour
    {
        public static readonly List<EnemyUnit> ActiveEnemies = new List<EnemyUnit>();

        [SerializeField] private SpriteRenderer bodyRenderer;

        public EnemyData Data { get; private set; }
        public bool IsDead { get; private set; }
        public float PathProgress => _waypointIndex + _segmentT;
        public float CurrentHp => _hp;

        private List<Vector2> _waypoints;
        private int _waypointIndex;
        private float _segmentT;
        private float _hp;
        private int _goldReward;
        private float _freezeTimer;
        private float _attackCooldown;
        private ChestHealth _chest;

        private void OnEnable() => ActiveEnemies.Add(this);
        private void OnDisable() => ActiveEnemies.Remove(this);

        public void Initialize(EnemyData data, List<Vector2> waypoints, float hpScale, float goldScale, ChestHealth chest)
        {
            Data = data;
            _waypoints = waypoints;
            _hp = data.baseHp * hpScale;
            _goldReward = Mathf.RoundToInt(data.goldReward * goldScale);
            _chest = chest;
            transform.position = waypoints[0];

            if (bodyRenderer != null)
            {
                bodyRenderer.sprite = data.sprite;
                bodyRenderer.color = data.placeholderColor;
            }
        }

        public void ApplyFreeze(float seconds) => _freezeTimer = Mathf.Max(_freezeTimer, seconds);

        public void TakeDamage(float amount, float slowDuration = 0f)
        {
            if (IsDead) return;
            _hp -= amount;
            if (slowDuration > 0f) ApplyFreeze(slowDuration);

            if (_hp <= 0f)
            {
                IsDead = true;
                GameManager.Instance.Economy.AddGold(_goldReward);
                if (Random.value < Data.orbDropChance)
                    GameManager.Instance.Economy.AddOrbs(Data.orbDropAmount);
                Destroy(gameObject);
            }
        }

        private void Update()
        {
            if (IsDead) return;
            if (_freezeTimer > 0f)
            {
                _freezeTimer -= Time.deltaTime;
                return;
            }

            Barricade blocker = Barricade.FindBlockingBarricade(transform.position, 0.55f);
            if (blocker != null)
            {
                _attackCooldown -= Time.deltaTime;
                if (_attackCooldown <= 0f)
                {
                    blocker.TakeDamage(Data.barricadeDamage);
                    _attackCooldown = Data.attackInterval;
                }
                return;
            }

            if (_waypointIndex >= _waypoints.Count - 1)
            {
                _chest?.ApplyDamage(Data.chestDamage);
                IsDead = true;
                Destroy(gameObject);
                return;
            }

            Vector2 a = _waypoints[_waypointIndex];
            Vector2 b = _waypoints[_waypointIndex + 1];
            float dist = Mathf.Max(0.01f, Vector2.Distance(a, b));
            _segmentT += (Data.moveSpeed / dist) * Time.deltaTime;

            while (_segmentT >= 1f && _waypointIndex < _waypoints.Count - 1)
            {
                _segmentT -= 1f;
                _waypointIndex++;
            }

            if (_waypointIndex < _waypoints.Count - 1)
                transform.position = Vector2.Lerp(_waypoints[_waypointIndex], _waypoints[_waypointIndex + 1], _segmentT);
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Gameplay/Barricade.cs',
      title: 'Barricade.cs',
      language: 'csharp',
      description: 'Barricada de roca destruible sobre el camino que puede reconstruirse con el hechizo.',
      code: `using System.Collections.Generic;
using UnityEngine;

namespace SummonersGreed.Gameplay
{
    public class Barricade : MonoBehaviour
    {
        public static readonly List<Barricade> AllBarricades = new List<Barricade>();

        [SerializeField] private SpriteRenderer rockRenderer;

        public float MaxHp { get; private set; }
        public float CurrentHp { get; private set; }
        public bool IsAlive => CurrentHp > 0f;

        private void OnEnable() => AllBarricades.Add(this);
        private void OnDisable() => AllBarricades.Remove(this);

        public void Initialize(float maxHp)
        {
            MaxHp = maxHp;
            CurrentHp = maxHp;
            UpdateVisual();
        }

        public void TakeDamage(float dmg)
        {
            if (!IsAlive) return;
            CurrentHp = Mathf.Max(0f, CurrentHp - dmg);
            UpdateVisual();
        }

        public void Rebuild()
        {
            CurrentHp = MaxHp;
            UpdateVisual();
        }

        private void UpdateVisual()
        {
            if (rockRenderer != null)
            {
                rockRenderer.color = IsAlive
                    ? new Color(0.55f, 0.52f, 0.47f, 1f)
                    : new Color(0.3f, 0.28f, 0.25f, 0.28f);
            }
        }

        public static Barricade FindBlockingBarricade(Vector2 position, float radius)
        {
            foreach (var b in AllBarricades)
            {
                if (b != null && b.IsAlive && Vector2.Distance(position, b.transform.position) <= radius)
                    return b;
            }
            return null;
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Gameplay/ChestHealth.cs',
      title: 'ChestHealth.cs',
      language: 'csharp',
      description: 'Vida del cofre robado del Rey y emisión de GameOverEvent.',
      code: `using UnityEngine;
using SummonersGreed.Core;

namespace SummonersGreed.Gameplay
{
    public class ChestHealth : MonoBehaviour
    {
        public int MaxHp { get; private set; }
        public int CurrentHp { get; private set; }

        public void Initialize(int maxHp)
        {
            MaxHp = maxHp;
            CurrentHp = maxHp;
            Publish();
        }

        public void ApplyDamage(int dmg)
        {
            if (CurrentHp <= 0) return;
            CurrentHp = Mathf.Max(0, CurrentHp - dmg);
            Publish();

            if (CurrentHp <= 0)
            {
                var waveMgr = FindObjectOfType<WaveManager>();
                EventBus.Publish(new GameOverEvent
                {
                    ReachedWave = waveMgr != null ? waveMgr.CurrentWave : 1,
                    MapId = GameManager.Instance.Save.Current.selectedMapId
                });
                GameManager.Instance.SetPaused(true);
            }
        }

        public void HealPercent(float pct)
        {
            int heal = Mathf.RoundToInt(MaxHp * pct);
            CurrentHp = Mathf.Min(MaxHp, CurrentHp + heal);
            Publish();
        }

        private void Publish()
        {
            EventBus.Publish(new ChestHpChangedEvent { CurrentHp = CurrentHp, MaxHp = MaxHp });
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Gameplay/WaveManager.cs',
      title: 'WaveManager.cs',
      language: 'csharp',
      description: 'Generador de oleadas infinitas con escalado exponencial, tipos variados y jefes cada N oleadas.',
      code: `using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using SummonersGreed.Core;
using SummonersGreed.Data;

namespace SummonersGreed.Gameplay
{
    public class WaveManager : MonoBehaviour
    {
        [SerializeField] private EnemyUnit enemyPrefab;
        [SerializeField] private Barricade barricadePrefab;
        [SerializeField] private ChestHealth chest;

        public int CurrentWave { get; private set; } = 1;

        private MapData _map;
        private readonly Queue<EnemyData> _spawnQueue = new Queue<EnemyData>();
        private float _spawnTimer;
        private bool _betweenWaves;

        private void Start()
        {
            _map = GameManager.Instance.GetSelectedMap();
            chest.Initialize(GameManager.Instance.Balance.baseChestHp);
            SpawnBarricades();
            PrepareWave(1);
        }

        private void SpawnBarricades()
        {
            foreach (var b in _map.barricades)
            {
                Vector2 p0 = _map.waypoints[b.segmentIndex];
                Vector2 p1 = _map.waypoints[Mathf.Min(b.segmentIndex + 1, _map.waypoints.Count - 1)];
                Barricade instance = Instantiate(barricadePrefab, Vector2.Lerp(p0, p1, b.t), Quaternion.identity);
                instance.Initialize(b.maxHp);
            }
        }

        private void PrepareWave(int wave)
        {
            CurrentWave = wave;
            _spawnQueue.Clear();
            int count = Mathf.Min(28, 6 + Mathf.FloorToInt(wave * 1.45f));

            for (int i = 0; i < count; i++)
            {
                EnemyData pick = _map.enemyPool[Random.Range(0, _map.enemyPool.Count)];
                _spawnQueue.Enqueue(pick);
            }

            if (wave % _map.bossEveryNWaves == 0 && _map.mapBoss != null)
            {
                _spawnQueue.Enqueue(_map.mapBoss);
            }

            _spawnTimer = 0.4f;
            EventBus.Publish(new WaveChangedEvent { WaveNumber = CurrentWave, EnemiesRemaining = _spawnQueue.Count });
        }

        private void Update()
        {
            if (_betweenWaves || _map == null) return;

            if (_spawnQueue.Count > 0)
            {
                _spawnTimer -= Time.deltaTime;
                if (_spawnTimer <= 0f)
                {
                    SpawnNext(_spawnQueue.Dequeue());
                    _spawnTimer = Mathf.Max(0.4f, 1.05f - CurrentWave * 0.03f);
                }
            }
            else if (EnemyUnit.ActiveEnemies.Count == 0)
            {
                StartCoroutine(AdvanceWaveAfterDelay());
            }
        }

        private void SpawnNext(EnemyData data)
        {
            var cfg = GameManager.Instance.Balance;
            float hpScale = Mathf.Pow(cfg.waveHpGrowthFactor, CurrentWave - 1) * _map.difficultyMultiplier;
            float goldScale = _map.goldMultiplier * (1f + (CurrentWave - 1) * cfg.waveGoldGrowthPerWave);

            EnemyUnit unit = Instantiate(enemyPrefab);
            unit.Initialize(data, _map.waypoints, hpScale, goldScale, chest);
        }

        private IEnumerator AdvanceWaveAfterDelay()
        {
            _betweenWaves = true;
            GameManager.Instance.Economy.AddOrbs(_map.orbsPerWaveClear);
            GameManager.Instance.Economy.AddGold(Mathf.RoundToInt(25 * _map.goldMultiplier));
            GameManager.Instance.Collection.UpdateBestWave(_map.id, CurrentWave + 1);
            yield return new WaitForSeconds(1.4f);
            _betweenWaves = false;
            PrepareWave(CurrentWave + 1);
        }
    }
}`,
    },
  ],
};
