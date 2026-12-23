import { UnityPhase } from './types';

export const PHASE_4: UnityPhase = {
  id: 4,
  name: 'Fase 4: Gacha, Colección y Hechizos',
  summary:
    'Servicio de invocación ponderado con sistema de pity (15 Épica+ / 50 Legendaria+), gestión de colección con evolución y árbol de habilidades, y SpellManager con los 4 hechizos activos.',
  notes: [
    'Los duplicados suman estrellas (1★ → 2★ → 3★) y cuando un monstruo alcanza el máximo convierten copias sobrantes en oro.',
    'Cada hechizo está encapsulado como estrategia independiente invocada por SpellManager.',
  ],
  files: [
    {
      path: 'Assets/_Project/Scripts/Progression/CollectionService.cs',
      title: 'CollectionService.cs',
      language: 'csharp',
      description: 'Inventario, subida de nivel, evolución, árbol de habilidades, cálculo de poder y récord por mapa.',
      code: `using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using SummonersGreed.Core;
using SummonersGreed.Data;

namespace SummonersGreed.Progression
{
    public enum SkillNodeType { Power, Haste, Elemental }

    public class CollectionService
    {
        private readonly SaveService _save;
        private readonly EconomyService _economy;
        private readonly Dictionary<string, MonsterData> _db;

        public CollectionService(SaveService save, EconomyService economy, Dictionary<string, MonsterData> db)
        {
            _save = save;
            _economy = economy;
            _db = db;
        }

        public OwnedMonsterData GetOwned(string monsterId)
        {
            return _save.Current.ownedMonsters.FirstOrDefault(m => m.monsterId == monsterId);
        }

        // Devuelve true si es un monstruo nuevo
        public (bool isNew, int goldRefund) GrantMonster(string monsterId, Rarity rarity)
        {
            var existing = GetOwned(monsterId);
            if (existing == null)
            {
                _save.Current.ownedMonsters.Add(new OwnedMonsterData
                {
                    monsterId = monsterId,
                    level = 1,
                    stars = 1,
                    duplicates = 0,
                    evolved = false
                });
                return (true, 0);
            }

            existing.duplicates++;
            if (existing.stars == 1 && existing.duplicates >= 2)
            {
                existing.stars = 2;
                return (false, 0);
            }
            if (existing.stars == 2 && existing.duplicates >= 5)
            {
                existing.stars = 3;
                return (false, 0);
            }

            int refund = 40 + (int)rarity * 45;
            _economy.AddGold(refund);
            return (false, refund);
        }

        public bool LevelUpMonster(string monsterId)
        {
            var owned = GetOwned(monsterId);
            if (owned == null || !_db.TryGetValue(monsterId, out var data)) return false;

            int cost = data.GetUpgradeCost(owned.level);
            if (!_economy.SpendGold(cost)) return false;

            owned.level++;
            _save.Save();
            EventBus.Publish(new MonsterUpgradedEvent { MonsterId = monsterId, NewLevel = owned.level, Evolved = owned.evolved });
            return true;
        }

        public bool EvolveMonster(string monsterId)
        {
            var owned = GetOwned(monsterId);
            if (owned == null || owned.evolved || !_db.TryGetValue(monsterId, out var data)) return false;
            if (owned.level < data.evolutionLevelRequired) return false;
            if (!_economy.SpendOrbs(data.evolutionOrbCost)) return false;

            owned.evolved = true;
            _save.Save();
            EventBus.Publish(new MonsterUpgradedEvent { MonsterId = monsterId, NewLevel = owned.level, Evolved = true });
            return true;
        }

        public bool UpgradeSkillNode(string monsterId, SkillNodeType node, int goldCost)
        {
            var owned = GetOwned(monsterId);
            if (owned == null) return false;

            int currentRank = node switch
            {
                SkillNodeType.Power => owned.skillPowerRank,
                SkillNodeType.Haste => owned.skillHasteRank,
                SkillNodeType.Elemental => owned.skillElementalRank,
                _ => 5
            };
            if (currentRank >= 5 || !_economy.SpendGold(goldCost)) return false;

            switch (node)
            {
                case SkillNodeType.Power: owned.skillPowerRank++; break;
                case SkillNodeType.Haste: owned.skillHasteRank++; break;
                case SkillNodeType.Elemental: owned.skillElementalRank++; break;
            }

            _save.Save();
            EventBus.Publish(new MonsterUpgradedEvent { MonsterId = monsterId, NewLevel = owned.level, Evolved = owned.evolved });
            return true;
        }

        public float CalculateTeamPower()
        {
            float power = 0f;
            foreach (string id in _save.Current.gridSlots)
            {
                if (string.IsNullOrEmpty(id)) continue;
                var owned = GetOwned(id);
                if (owned == null || !_db.TryGetValue(id, out var data)) continue;
                float scale = (1f + (owned.level - 1) * 0.22f) * (owned.evolved ? data.evolutionStatMultiplier : 1f);
                power += data.role == MonsterRole.Attacker
                    ? data.baseDamage * scale * data.baseAttackSpeed * 1.4f
                    : data.baseHp * scale * 0.4f;
            }
            return Mathf.Max(40f, power);
        }

        public int GetBestWave(string mapId)
        {
            var entry = _save.Current.mapProgress.FirstOrDefault(e => e.mapId == mapId);
            return entry != null ? entry.bestWave : 0;
        }

        public void UpdateBestWave(string mapId, int wave)
        {
            var entry = _save.Current.mapProgress.FirstOrDefault(e => e.mapId == mapId);
            if (entry == null)
            {
                _save.Current.mapProgress.Add(new MapProgressEntry { mapId = mapId, bestWave = wave });
            }
            else if (wave > entry.bestWave)
            {
                entry.bestWave = wave;
            }
            _save.Save();
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Progression/GachaService.cs',
      title: 'GachaService.cs',
      language: 'csharp',
      description: 'Tiradas ponderadas por rareza con pity system configurable en GachaBannerData.',
      code: `using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using SummonersGreed.Core;
using SummonersGreed.Data;

namespace SummonersGreed.Progression
{
    public struct GachaPullResult
    {
        public MonsterData Monster;
        public Rarity Rarity;
        public bool IsNew;
        public int GoldRefund;
    }

    public class GachaService
    {
        private readonly SaveService _save;
        private readonly EconomyService _economy;
        private readonly CollectionService _collection;
        private readonly GachaBannerData _banner;

        public GachaBannerData Banner => _banner;

        public GachaService(SaveService save, EconomyService economy, CollectionService collection, GachaBannerData banner)
        {
            _save = save;
            _economy = economy;
            _collection = collection;
            _banner = banner;
        }

        public List<GachaPullResult> Pull(int count)
        {
            var results = new List<GachaPullResult>();
            if (_banner == null) return results;

            int cost = count >= 10 ? _banner.tenPullOrbCost : _banner.singlePullOrbCost * count;
            if (!_economy.SpendOrbs(cost)) return results;

            for (int i = 0; i < count; i++)
            {
                Rarity rolledRarity = RollRarityWithPity();
                var pool = _banner.monsterPool.Where(m => m.rarity == rolledRarity).ToList();
                if (pool.Count == 0) pool = _banner.monsterPool;

                MonsterData chosen = pool[Random.Range(0, pool.Count)];
                UpdatePityCounters(rolledRarity);

                var (isNew, refund) = _collection.GrantMonster(chosen.id, rolledRarity);
                results.Add(new GachaPullResult
                {
                    Monster = chosen,
                    Rarity = rolledRarity,
                    IsNew = isNew,
                    GoldRefund = refund
                });
            }

            _save.Current.totalSummons += count;
            _save.Save();
            return results;
        }

        private Rarity RollRarityWithPity()
        {
            if (_banner.enablePity)
            {
                if (_save.Current.pityLegendaryCounter + 1 >= _banner.legendaryPityThreshold)
                    return Random.value < 0.2f ? Rarity.Mythic : Rarity.Legendary;

                if (_save.Current.pityEpicCounter + 1 >= _banner.epicPityThreshold)
                {
                    float r = Random.Range(0f, 100f);
                    if (r < 6f) return Rarity.Mythic;
                    if (r < 28f) return Rarity.Legendary;
                    return Rarity.Epic;
                }
            }

            float totalWeight = _banner.rarityWeights.Sum(w => w.weight);
            float roll = Random.Range(0f, totalWeight);
            foreach (var w in _banner.rarityWeights)
            {
                roll -= w.weight;
                if (roll <= 0f) return w.rarity;
            }
            return Rarity.Common;
        }

        private void UpdatePityCounters(Rarity rarity)
        {
            _save.Current.pityEpicCounter++;
            _save.Current.pityLegendaryCounter++;

            if (rarity == Rarity.Epic)
            {
                _save.Current.pityEpicCounter = 0;
            }
            else if (rarity == Rarity.Legendary || rarity == Rarity.Mythic)
            {
                _save.Current.pityEpicCounter = 0;
                _save.Current.pityLegendaryCounter = 0;
            }
        }
    }
}`,
    },
    {
      path: 'Assets/_Project/Scripts/Progression/SpellManager.cs',
      title: 'SpellManager.cs',
      language: 'csharp',
      description: 'Controlador de los 4 hechizos activos (Bola de Fuego, Congelar, Rayo, Reconstruir) con cooldown y eventos para UI.',
      code: `using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using SummonersGreed.Core;
using SummonersGreed.Data;
using SummonersGreed.Gameplay;

namespace SummonersGreed.Progression
{
    public class SpellManager : MonoBehaviour
    {
        [SerializeField] private List<SpellData> spells = new List<SpellData>();
        [SerializeField] private ChestHealth chestHealth;
        [SerializeField] private WaveManager waveManager;

        [Header("VFX Placeholder (Particle Systems)")]
        [SerializeField] private ParticleSystem fireballVfx;
        [SerializeField] private ParticleSystem freezeVfx;
        [SerializeField] private ParticleSystem lightningVfx;
        [SerializeField] private ParticleSystem rebuildVfx;

        private readonly Dictionary<SpellId, float> _cooldowns = new Dictionary<SpellId, float>();

        private void Awake()
        {
            foreach (var s in spells)
                if (s != null) _cooldowns[s.spellId] = 0f;
        }

        private void Update()
        {
            foreach (var s in spells)
            {
                if (s == null) continue;
                if (_cooldowns[s.spellId] > 0f)
                {
                    _cooldowns[s.spellId] = Mathf.Max(0f, _cooldowns[s.spellId] - Time.deltaTime);
                    EventBus.Publish(new SpellCooldownEvent
                    {
                        SpellId = s.spellId,
                        RemainingSeconds = _cooldowns[s.spellId],
                        MaxCooldown = s.cooldown
                    });
                }
            }
        }

        public bool CastSpell(SpellId id)
        {
            SpellData data = spells.FirstOrDefault(s => s != null && s.spellId == id);
            if (data == null || _cooldowns[id] > 0f) return false;

            _cooldowns[id] = data.cooldown;
            float waveScale = 1f + ((waveManager != null ? waveManager.CurrentWave : 1) - 1) * 0.28f;

            switch (id)
            {
                case SpellId.Fireball: CastFireball(data, waveScale); break;
                case SpellId.Freeze: CastFreeze(data); break;
                case SpellId.Lightning: CastLightning(data, waveScale); break;
                case SpellId.RebuildBarricades: CastRebuild(data); break;
            }
            return true;
        }

        private void CastFireball(SpellData data, float waveScale)
        {
            EnemyUnit lead = EnemyUnit.ActiveEnemies.OrderByDescending(e => e.PathProgress).FirstOrDefault();
            Vector3 center = lead != null ? lead.transform.position : Vector3.zero;
            if (fireballVfx != null) { fireballVfx.transform.position = center; fireballVfx.Play(); }

            var cfg = GameManager.Instance.Balance;
            foreach (var enemy in EnemyUnit.ActiveEnemies.ToArray())
            {
                if (enemy == null || enemy.IsDead) continue;
                if (Vector2.Distance(enemy.transform.position, center) <= data.radius)
                {
                    float mult = ElementalSynergy.GetMultiplier(ElementType.Fire, enemy.Data.element, cfg.strongElementMultiplier, cfg.weakElementMultiplier);
                    enemy.TakeDamage(data.basePower * waveScale * mult);
                }
            }
        }

        private void CastFreeze(SpellData data)
        {
            if (freezeVfx != null) freezeVfx.Play();
            foreach (var enemy in EnemyUnit.ActiveEnemies)
            {
                if (enemy != null && !enemy.IsDead) enemy.ApplyFreeze(data.duration);
            }
        }

        private void CastLightning(SpellData data, float waveScale)
        {
            var targets = EnemyUnit.ActiveEnemies.Where(e => e != null && !e.IsDead)
                .OrderByDescending(e => e.CurrentHp).Take(data.maxTargets).ToList();

            var cfg = GameManager.Instance.Balance;
            foreach (var enemy in targets)
            {
                if (lightningVfx != null) { lightningVfx.transform.position = enemy.transform.position; lightningVfx.Play(); }
                float mult = ElementalSynergy.GetMultiplier(ElementType.Lightning, enemy.Data.element, cfg.strongElementMultiplier, cfg.weakElementMultiplier);
                enemy.TakeDamage(data.basePower * waveScale * mult);
            }
        }

        private void CastRebuild(SpellData data)
        {
            foreach (var barricade in Barricade.AllBarricades)
            {
                if (barricade == null) continue;
                barricade.Rebuild();
                if (rebuildVfx != null) { rebuildVfx.transform.position = barricade.transform.position; rebuildVfx.Play(); }
            }
            chestHealth?.HealPercent(data.chestHealPct);
        }
    }
}`,
    },
  ],
};
