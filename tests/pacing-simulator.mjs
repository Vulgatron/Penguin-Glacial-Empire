import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const Economy = require('../js/economy.js');
const DailySystem = require('../js/daily-system.js');
const GameData = require('../js/game-data.js');
const MilestoneEngine = require('../js/milestone-engine.js');
const PolarSynergy = require('../js/polar-synergy.js');

const SPECIES = GameData.PENGUIN_SPECIES;
const TECH = GameData.GLACIER_TECH;
const PERK_POOL = GameData.AURORA_PERKS_POOL;
const SYNERGIES = GameData.COLONY_SYNERGIES;
const WEATHER_IDS = ['clear', 'light_snow', 'blizzard'];
const MAX_VISIBLE_PER_COLONY = 6;

function createSeededRng(seed = 1337) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createSimState() {
  const penguins = {};
  for (const sp of SPECIES) {
    penguins[sp.id] = { count: sp.id === 'adelie' ? 1 : 0, level: 1 };
  }
  const tech = {};
  for (const t of TECH) {
    tech[t.id] = 0;
  }
  return {
    fish: 0,
    runFish: 0,
    lifetimeFish: 0,
    levelFish: 0,
    glacierLevel: 1,
    iglooTier: 0,
    fishingHolesUnlocked: Economy.MIN_FISHING_HOLES,
    prestigeShards: 0,
    totalRebirths: 0,
    skyEventsCaught: 0,
    paradesWitnessed: 0,
    unlockedHats: ['none'],
    penguins,
    tech,
    weatherIndex: 0,
    weatherTimer: 300,
    hotspotHoleId: null,
    hotspotActiveTimer: 0,
    hotspotCooldownTimer: PolarSynergy.HOTSPOT_COOLDOWN_MIN_SEC,
    hotspotSurgeTimer: 0,
    paradeBoostTimer: 0,
    auroraTimer: Economy.AURORA_BASE_INTERVAL_SEC,
    // Perk multipliers matching index.html GameState fields
    perkCatchMult: 1.0,
    perkWalkSpeedMult: 1.0,
    perkSlideSpeedMult: 1.0,
    diveSpeedMult: 1.0,
    clickMult: 1.0,
    emperorBoost: 0,
    frenzyTimer: 0,
    supernovaTimer: 0,
    polarSurgeTimer: 0,
    slushDebuffTimer: 0,
    goldenFishTimer: 0,
    collectedPerks: [],
    lastAuroraCardIds: [],
    // Daily streak state
    dailyStreak: {
      streakCount: 0,
      bestStreak: 0,
      lastStreakDateKey: '',
      permanentFishBonusPct: 0
    },
    completedPermanentMilestones: [],
    completedRunMilestones: [],
    skippedMilestones: [],
    unlockedTabs: ['penguins', 'stats', 'settings'],
    // Helper methods needed by GameData perk grant(state) callbacks
    addFish(amount) {
      addFish(this, amount);
    },
    calculatePersistentOfflineDPS() {
      return calcPersistentBaselineDps(this);
    },
    getFishPerClick() {
      return calcFishPerClick(this);
    }
  };
}

function getTotalPenguins(s) {
  return SPECIES.reduce((acc, sp) => acc + (s.penguins[sp.id]?.count || 0), 0);
}

function getColonyCap(s) {
  return Economy.calculateColonyCap(s.glacierLevel, s.totalRebirths);
}

function getRemainingCapSlots(s) {
  return Math.max(0, getColonyCap(s) - getTotalPenguins(s));
}

function getColonySynergies(s) {
  const agg = { walkSlideMult: 1.0, diveSpeedMult: 1.0, catchYieldMult: 1.0, allFishMult: 1.0, activeCount: 0 };
  for (const syn of SYNERGIES) {
    if (syn.check(s)) {
      agg.activeCount += 1;
      syn.apply(agg);
    }
  }
  return agg;
}

function getDailyStreakMult(s) {
  return 1 + Math.max(0, s.dailyStreak?.permanentFishBonusPct || 0) / 100;
}

function getRebirthFx(s) {
  return Economy.getRebirthMilestoneEffects(s.totalRebirths || 0);
}

function calcFishPerClick(s) {
  const krillLv = Math.max(0, Math.floor(s.tech.bioluminescent_krill || 0));
  const prestige = Economy.calculatePrestigeMultiplier(s.prestigeShards);
  const levelMult = Economy.calculateGlacierLevelMultiplier(s.glacierLevel, GameData.GLACIER_LEVEL_BONUS_RATE);
  const streakMult = getDailyStreakMult(s);
  const syn = getColonySynergies(s);
  const rbFx = getRebirthFx(s);
  const rawClick = (1 + krillLv * 0.5) * prestige * levelMult * streakMult * syn.allFishMult * rbFx.allFishMult * s.clickMult;
  const krillDpsBonus = Economy.calculateKrillTapDpsBonus(krillLv, calcPersistentBaselineDps(s));
  return Math.max(1, Math.floor(rawClick + krillDpsBonus));
}

function calcPersistentBaselineDps(s) {
  const prestige = Economy.calculatePrestigeMultiplier(s.prestigeShards);
  const levelMult = Economy.calculateGlacierLevelMultiplier(s.glacierLevel, GameData.GLACIER_LEVEL_BONUS_RATE);
  const streakMult = getDailyStreakMult(s);
  const syn = getColonySynergies(s);
  const rbFx = getRebirthFx(s);
  const cryoBonus = 1 + (s.tech.cryo_storage || 0) * 0.2;
  const lineBonus = 1 + (s.tech.reinforced_line || 0) * 0.25;
  const walkBonus = 1 + (s.tech.thermal_parkas || 0) * 0.15;
  const slideBonus = 1 + (s.tech.smooth_ice || 0) * 0.3;
  const expansionHoleMult = Economy.calculateExpansionHoleYieldMultiplier(s.fishingHolesUnlocked);
  const rebirthSpeedMult = Economy.calculateRebirthSpeedMultiplier(s.totalRebirths);
  const visibleColonyCount = Math.max(
    1,
    SPECIES.reduce((acc, sp) => acc + Math.min(MAX_VISIBLE_PER_COLONY, s.penguins[sp.id]?.count || 0), 0)
  );

  let totalDps = 0;
  for (const sp of SPECIES) {
    const pData = s.penguins[sp.id];
    if (!pData || pData.count <= 0) continue;
    const lvl = Math.max(1, Math.floor(1 + pData.count / 10));
    const emperorMult = (sp.id === 'emperor' && s.emperorBoost > 0) ? (1 + s.emperorBoost) : 1;
    const baseCatch = sp.baseYield * (1 + (lvl - 1) * GameData.COLONY_SIZE_BONUS_RATE) * lineBonus * s.perkCatchMult * emperorMult * syn.catchYieldMult * rbFx.catchYieldMult * expansionHoleMult;
    const perTrip = baseCatch * prestige * levelMult * streakMult * cryoBonus * syn.allFishMult * rbFx.allFishMult;
    const walkSpeed = Math.max(10, sp.baseSpeed * 40 * Economy.COLLECTION_SPEED_SCALE * rebirthSpeedMult * walkBonus * s.perkWalkSpeedMult * syn.walkSlideMult);
    const slideChance = sp.id === 'gentoo' ? 1.0 : 0.35;
    const slideFactor = 1.8 * s.perkSlideSpeedMult * slideBonus;
    const legDist = 175;
    const expectedLeg = (1 - slideChance) * (legDist / walkSpeed) + slideChance * (legDist / (walkSpeed * slideFactor));
    const diveRate = s.diveSpeedMult * rebirthSpeedMult * syn.diveSpeedMult * (sp.diveTime > 1 ? 1.2 : 1.0);
    const diveSec = Math.max(0.75, (sp.diveTime * Economy.DIVE_TIME_SCALE) / Math.max(0.1, diveRate));
    const tripSec = Math.max(2.2, expectedLeg * 2 + 0.5 + diveSec + 0.6);
    const sleepDuty = Economy.calculateSleepDutyFactor({ tripSeconds: tripSec, lazyFraction: 0.125, visibleColonyCount });
    totalDps += (perTrip / tripSec) * pData.count * sleepDuty;
  }
  return totalDps;
}

function calcLiveDps(s) {
  const weatherId = WEATHER_IDS[s.weatherIndex] || 'clear';
  const prestige = Economy.calculatePrestigeMultiplier(s.prestigeShards);
  const levelMult = Economy.calculateGlacierLevelMultiplier(s.glacierLevel, GameData.GLACIER_LEVEL_BONUS_RATE);
  const streakMult = getDailyStreakMult(s);
  const syn = getColonySynergies(s);
  const rbFx = getRebirthFx(s);
  const cryoBonus = 1 + (s.tech.cryo_storage || 0) * 0.2;
  const lineBonus = 1 + (s.tech.reinforced_line || 0) * 0.25;
  const walkBonus = 1 + (s.tech.thermal_parkas || 0) * 0.15;
  const slideBonus = 1 + (s.tech.smooth_ice || 0) * 0.3;
  const expansionHoleMult = Economy.calculateExpansionHoleYieldMultiplier(s.fishingHolesUnlocked);
  const rebirthSpeedMult = Economy.calculateRebirthSpeedMultiplier(s.totalRebirths);
  const paradeActive = s.paradeBoostTimer > 0;
  const transientMult = (paradeActive ? 2 : 1) * (s.frenzyTimer > 0 ? 2 : 1) * (s.supernovaTimer > 0 ? 2.5 : 1) * (s.polarSurgeTimer > 0 ? 2 : 1);

  const hotspotActive = s.hotspotHoleId != null && s.hotspotActiveTimer > 0;
  const hotspotShare = hotspotActive ? Math.min(1, 1 / Math.max(1, s.fishingHolesUnlocked)) : 0;

  let totalDps = 0;
  for (const sp of SPECIES) {
    const pData = s.penguins[sp.id];
    if (!pData || pData.count <= 0) continue;
    const lvl = Math.max(1, Math.floor(1 + pData.count / 10));
    const emperorMult = (sp.id === 'emperor' && s.emperorBoost > 0) ? (1 + s.emperorBoost) : 1;
    const baseCatch = sp.baseYield * (1 + (lvl - 1) * GameData.COLONY_SIZE_BONUS_RATE) * lineBonus * s.perkCatchMult * emperorMult * syn.catchYieldMult * rbFx.catchYieldMult * expansionHoleMult;

    const nonHotspotYield = PolarSynergy.calculateEffectiveYield({
      baseCatch, weatherId, speciesId: sp.id, paradeActive, isAtHotspot: false, hotspotSurgeTimer: 0
    }).effectiveCatch;

    const hotspotYield = hotspotActive
      ? PolarSynergy.calculateEffectiveYield({
          baseCatch, weatherId, speciesId: sp.id, paradeActive, isAtHotspot: true, hotspotSurgeTimer: s.hotspotSurgeTimer
        }).effectiveCatch
      : nonHotspotYield;

    const blendedCatch = nonHotspotYield * (1 - hotspotShare) + hotspotYield * hotspotShare;
    const spSyn = PolarSynergy.getSpeciesSynergy(sp.id, weatherId, paradeActive);

    const perTrip = blendedCatch * prestige * levelMult * streakMult * cryoBonus * syn.allFishMult * rbFx.allFishMult * transientMult;
    let walkSpeed = sp.baseSpeed * 40 * Economy.COLLECTION_SPEED_SCALE * rebirthSpeedMult * walkBonus * s.perkWalkSpeedMult * syn.walkSlideMult * spSyn.speedMult;
    if (s.slushDebuffTimer > 0) walkSpeed *= 0.92;
    if (s.supernovaTimer > 0) walkSpeed *= 2.0;
    walkSpeed = Math.max(10, walkSpeed);

    const slideChance = sp.id === 'gentoo' ? 1.0 : 0.35;
    const slideFactor = 1.8 * s.perkSlideSpeedMult * slideBonus;
    const legDist = 175;
    const expectedLeg = (1 - slideChance) * (legDist / walkSpeed) + slideChance * (legDist / (walkSpeed * slideFactor));
    const diveRate = s.diveSpeedMult * rebirthSpeedMult * syn.diveSpeedMult * spSyn.diveSpeedMult * (sp.diveTime > 1 ? 1.2 : 1.0);
    const diveSec = Math.max(0.75, (sp.diveTime * Economy.DIVE_TIME_SCALE) / Math.max(0.1, diveRate));
    const tripSec = Math.max(2.2, expectedLeg * 2 + 0.5 + diveSec + 0.6);
    totalDps += (perTrip / tripSec) * pData.count;
  }
  return totalDps;
}

function addFish(s, amount) {
  if (!(amount > 0) || !Number.isFinite(amount)) return;
  const rbFx = getRebirthFx(s);
  s.fish = Economy.safeAddResource(s.fish, amount);
  s.runFish = Economy.safeAddResource(s.runFish, amount);
  s.lifetimeFish = Economy.safeAddResource(s.lifetimeFish, amount);
  s.levelFish = Economy.safeAddResource(s.levelFish, amount * (rbFx.levelXpMult || 1));
  while (true) {
    const req = Economy.calculateLevelRequirement(s.glacierLevel);
    if (s.levelFish >= req && s.glacierLevel < Economy.MAX_GLACIER_LEVEL) {
      s.levelFish -= req;
      s.glacierLevel += 1;
    } else {
      break;
    }
  }
}

function advanceWeather(s, sec) {
  let rem = s.weatherTimer - sec;
  if (rem <= 0) {
    const steps = Math.floor((-rem) / 300) + 1;
    s.weatherIndex = (s.weatherIndex + steps) % WEATHER_IDS.length;
    s.weatherTimer = 300 - ((-rem) % 300);
  } else {
    s.weatherTimer = rem;
  }
}

function stepHotspot(s, dt, rng) {
  const holeIds = Array.from({ length: s.fishingHolesUnlocked }, (_, i) => i + 1);
  const res = PolarSynergy.stepHotspotLifecycle(
    {
      holeId: s.hotspotHoleId,
      activeTimer: s.hotspotActiveTimer,
      cooldownTimer: s.hotspotCooldownTimer,
      surgeTimer: s.hotspotSurgeTimer,
      rotationEpoch: s.weatherIndex
    },
    dt,
    {
      weatherId: WEATHER_IDS[s.weatherIndex] || 'clear',
      unlockedHoleIds: holeIds,
      rng
    }
  );
  s.hotspotHoleId = res.holeId;
  s.hotspotActiveTimer = res.activeTimer;
  s.hotspotCooldownTimer = res.cooldownTimer;
  s.hotspotSurgeTimer = res.surgeTimer;
}

function clearTransientForOffline(s, offlineGapSec) {
  s.hotspotHoleId = null;
  s.hotspotActiveTimer = 0;
  s.hotspotSurgeTimer = 0;
  s.paradeBoostTimer = Math.max(0, s.paradeBoostTimer - offlineGapSec);
  s.frenzyTimer = Math.max(0, s.frenzyTimer - offlineGapSec);
  s.supernovaTimer = Math.max(0, s.supernovaTimer - offlineGapSec);
  s.polarSurgeTimer = Math.max(0, s.polarSurgeTimer - offlineGapSec);
  s.slushDebuffTimer = Math.max(0, s.slushDebuffTimer - offlineGapSec);
  s.goldenFishTimer = Math.max(0, s.goldenFishTimer - offlineGapSec);
}

function isCappedPerkOwned(s, perk) {
  if (!GameData.isCappedPerkRarity(perk.rarity)) return false;
  return s.collectedPerks.some(p => p.id === perk.id && (p.count || 1) >= 1);
}

function rollAndClaimAuroraPerk(s, rng) {
  const rbFx = getRebirthFx(s);
  const oddsBonus = Math.max(0, Math.min(10, Math.floor(rbFx.rarePerkOddsBonus || 0)));
  const legBonus = Math.ceil(oddsBonus * 0.6);
  const mythicBonus = Math.max(0, oddsBonus - legBonus);
  const weights = [
    { rarity: 'trivial', weight: Math.max(6, 16 - oddsBonus) },
    { rarity: 'common', weight: 38 },
    { rarity: 'rare', weight: 26 },
    { rarity: 'legendary', weight: 14 + legBonus },
    { rarity: 'mythic', weight: 6 + mythicBonus }
  ];
  const used = new Set();
  const cards = [];
  let trivialCount = 0;
  for (let i = 0; i < 3; i++) {
    const activeW = weights.filter(w => {
      if (trivialCount >= 1 && w.rarity === 'trivial') return false;
      return PERK_POOL.some(p => p.rarity === w.rarity && !used.has(p.id));
    });
    const totalW = activeW.reduce((acc, w) => acc + w.weight, 0);
    let r = rng() * totalW;
    let rarity = activeW[activeW.length - 1].rarity;
    for (const w of activeW) {
      r -= w.weight;
      if (r <= 0) { rarity = w.rarity; break; }
    }
    if (rarity === 'trivial') trivialCount++;
    const pool = PERK_POOL.filter(p => p.rarity === rarity && !used.has(p.id));
    const pick = pool[Math.floor(rng() * pool.length)];
    if (pick) {
      used.add(pick.id);
      cards.push(pick);
    }
  }
  if (cards.length === 0) return null;

  // Player picks highest-value card (prefers unowned Mythic/Legendary > Rare > Common > Duplicate burst > Trivial)
  const scoreCard = (c) => {
    const dup = isCappedPerkOwned(s, c);
    if (dup) return c.rarity === 'mythic' ? 35 : 28;
    const base = { mythic: 100, legendary: 80, rare: 50, common: 30, trivial: 10 }[c.rarity] || 10;
    return base + (c.desc.includes('Yield') || c.desc.includes('Dive') ? 8 : 0);
  };
  cards.sort((a, b) => scoreCard(b) - scoreCard(a));
  const chosen = cards[0];

  if (isCappedPerkOwned(s, chosen)) {
    const dupBonus = Economy.calculateDuplicatePerkFishBonus(chosen.rarity, calcPersistentBaselineDps(s));
    addFish(s, dupBonus.fish);
  } else {
    const existing = s.collectedPerks.find(p => p.id === chosen.id);
    if (existing) existing.count = (existing.count || 1) + 1;
    else s.collectedPerks.push({ id: chosen.id, rarity: chosen.rarity, count: 1 });
    chosen.grant(s);
  }
  return chosen;
}

function replayPreservedPerks(s) {
  s.perkCatchMult = 1.0;
  s.perkWalkSpeedMult = 1.0;
  s.perkSlideSpeedMult = 1.0;
  s.diveSpeedMult = 1.0;
  s.clickMult = 1.0;
  s.emperorBoost = 0;
  const kept = s.collectedPerks.filter(p => p.rarity === 'legendary' || p.rarity === 'mythic');
  s.collectedPerks = kept.map(p => ({ ...p, count: 1 }));
  for (const kp of s.collectedPerks) {
    const def = PERK_POOL.find(p => p.id === kp.id);
    if (def && !def.desc.includes('Instant') && !def.desc.includes('Frenzy') && !def.desc.includes('Supernova')) {
      def.grant(s);
    }
  }
}

function doRebirth(s) {
  const gained = Economy.calculatePendingPrestigeShards(s.runFish, s.totalRebirths);
  if (gained <= 0) return false;
  s.prestigeShards += gained;
  s.totalRebirths += 1;
  const rbFx = getRebirthFx(s);
  s.fish = Math.max(0, Math.floor(rbFx.startFish || 0));
  s.runFish = s.fish;
  s.levelFish = 0;
  s.glacierLevel = 1;
  s.iglooTier = 0;
  s.fishingHolesUnlocked = Economy.MIN_FISHING_HOLES;
  s.hotspotHoleId = null;
  s.hotspotActiveTimer = 0;
  s.hotspotSurgeTimer = 0;
  s.paradeBoostTimer = 0;
  s.frenzyTimer = 0;
  s.supernovaTimer = 0;
  s.polarSurgeTimer = 0;
  s.slushDebuffTimer = 0;
  s.goldenFishTimer = 0;
  s.auroraTimer = Economy.calculateAuroraIntervalSec(0, s.totalRebirths);
  s.completedRunMilestones = [];
  for (const sp of SPECIES) {
    const startCount = sp.id === 'adelie'
      ? Math.max(1, rbFx.startAdelies || 1)
      : (sp.id === 'gentoo' ? Math.max(0, rbFx.startGentoos || 0) : 0);
    s.penguins[sp.id] = { count: startCount, level: 1 };
  }
  for (const t of TECH) {
    s.tech[t.id] = 0;
  }
  replayPreservedPerks(s);
  return true;
}

function spendOptimally(s, opts = {}) {
  const {
    profileName = 'efficient',
    decisionStep = 0,
    saveForTargetCost = null,
    allowClickTech = false
  } = opts;

  let purchased = true;
  let guard = 0;
  while (purchased && guard < 12) {
    purchased = false;
    guard++;

    const remainingSlots = getRemainingCapSlots(s);

    if (profileName === 'casual' && decisionStep % 3 === 0 && remainingSlots > 0) {
      const adelieCost = Economy.calculatePenguinCost(SPECIES[0], s.penguins.adelie.count, 1.0);
      if (s.fish >= adelieCost && s.penguins.adelie.count < 16) {
        s.fish -= adelieCost;
        s.penguins.adelie.count += 1;
        purchased = true;
        continue;
      }
    }

    let bestChoice = null;
    const baseDps = Math.max(0.1, calcPersistentBaselineDps(s));

    if (remainingSlots > 0) {
      for (const sp of SPECIES) {
        const cost = Economy.calculatePenguinCost(sp, s.penguins[sp.id].count, 1.0);
        if (s.fish >= cost) {
          // Small bonus score if recruiting unlocks the 5-species Polar Harmony synergy
          const missingOnlyThis = s.penguins[sp.id].count === 0 && SPECIES.filter(x => s.penguins[x.id].count > 0).length >= 3;
          const synBonus = missingOnlyThis ? 1.35 : 1.0;
          const gainScore = ((sp.baseYield / Math.max(1, sp.diveTime * Economy.DIVE_TIME_SCALE + 2)) * synBonus) / cost;
          if (!bestChoice || gainScore > bestChoice.score) {
            bestChoice = { kind: 'penguin', id: sp.id, cost, score: gainScore };
          }
        }
      }
    }

    for (const t of TECH) {
      if (t.id === 'bioluminescent_krill' && !allowClickTech) continue;
      if (Number.isFinite(t.maxLevel) && (s.tech[t.id] || 0) >= t.maxLevel) continue;
      const cost = Economy.calculateTechCost(t, s.tech[t.id]);
      if (s.fish >= cost) {
        // Reworked Aurora Coils (-2% cooldown/lv, max Lv 10) now has real modeled ROI!
        const estGainPct = t.id === 'aurora_coils' ? 0.06 : (t.id === 'bioluminescent_krill' ? 0.09 : 0.16);
        const estGain = (baseDps * estGainPct) / cost;
        if (!bestChoice || estGain > bestChoice.score) {
          bestChoice = { kind: 'tech', id: t.id, cost, score: estGain };
        }
      }
    }

    if (bestChoice) {
      const savingForGoal = saveForTargetCost != null && s.fish >= saveForTargetCost * 0.65 && bestChoice.cost > s.fish * 0.35;
      if (!savingForGoal) {
        s.fish -= bestChoice.cost;
        if (bestChoice.kind === 'penguin') s.penguins[bestChoice.id].count += 1;
        else s.tech[bestChoice.id] += 1;
        purchased = true;
      }
    }
  }
}

/**
 * Runs a deterministic early-to-First-Rebirth player profile simulation.
 * Profiles: 'efficient' | 'casual' | 'active' | 'idle'
 */
export function runProfileSimulation(profileName, options = {}) {
  const igloo1Cost = options.igloo1Cost ?? Economy.IGLOO_TIERS[1].cost;
  const maxSimSeconds = options.maxSimSeconds ?? 12 * 3600;
  const rng = createSeededRng(options.seed ?? 2801);
  const s = createSimState();

  const timeline = {
    profile: profileName,
    techTabMin: null,
    gentooMin: null,
    chinstrapMin: null,
    emperorMin: null,
    castle1Min: null,
    rebirthReadyMin: null,
    rebirth1Min: null,
    glacierLevel10Min: null,
    castleBeforeRebirthRecommendationObserved: false,
    colonyCapViolated: false,
    deadEndDetected: false,
    unreachableCount: 0,
    transientLeakDetected: false
  };

  let elapsedSec = 0;
  let idleCycleTimer = 0;
  let activeEventTimer = 0;
  let lastShownMilestoneId = null;
  let decisionStep = 0;

  while (elapsedSec < maxSimSeconds) {
    if (profileName === 'idle' && idleCycleTimer >= 600 && s.lifetimeFish >= 50) {
      const offlineGapSec = 2700;
      const persistentBefore = calcPersistentBaselineDps(s);
      s.hotspotHoleId = 1;
      s.hotspotActiveTimer = 25;
      s.hotspotSurgeTimer = 20;
      s.paradeBoostTimer = 15;

      const offlineRes = Economy.calculateOfflineEarnings({
        dps: persistentBefore,
        lastSaveTimeMs: 0,
        nowMs: offlineGapSec * 1000
      });
      clearTransientForOffline(s, offlineGapSec);
      if (s.hotspotHoleId !== null || s.hotspotActiveTimer !== 0 || s.hotspotSurgeTimer !== 0 || s.paradeBoostTimer !== 0) {
        timeline.transientLeakDetected = true;
      }
      const expectedMaxOffline = Math.floor(persistentBefore * offlineGapSec * Economy.OFFLINE_BASE_RATE);
      if (offlineRes.earned > expectedMaxOffline) {
        timeline.transientLeakDetected = true;
      }

      advanceWeather(s, offlineGapSec);
      addFish(s, offlineRes.earned);
      elapsedSec += offlineGapSec;
      idleCycleTimer = 0;
    }

    const dt = 5;
    elapsedSec += dt;
    idleCycleTimer += dt;
    activeEventTimer += dt;

    s.hotspotSurgeTimer = Math.max(0, s.hotspotSurgeTimer - dt);
    s.paradeBoostTimer = Math.max(0, s.paradeBoostTimer - dt);
    s.frenzyTimer = Math.max(0, s.frenzyTimer - dt);
    s.supernovaTimer = Math.max(0, s.supernovaTimer - dt);
    s.polarSurgeTimer = Math.max(0, s.polarSurgeTimer - dt);
    s.slushDebuffTimer = Math.max(0, s.slushDebuffTimer - dt);
    advanceWeather(s, dt);
    stepHotspot(s, dt, rng);

    const liveDps = calcLiveDps(s);
    addFish(s, liveDps * dt);

    if (profileName === 'active') {
      const clickVal = calcFishPerClick(s);
      addFish(s, clickVal * 6);
      if (activeEventTimer >= 210) {
        activeEventTimer = 0;
        s.skyEventsCaught += 1;
        if (s.hotspotHoleId != null && s.hotspotActiveTimer > 0) {
          s.hotspotSurgeTimer = PolarSynergy.HOTSPOT_SURGE_DURATION_SEC;
        }
        addFish(s, Math.max(40, Math.round(liveDps * 8)));
      }
    } else if (profileName === 'efficient' && elapsedSec <= 60) {
      addFish(s, 5);
    }

    s.unlockedTabs = MilestoneEngine.evaluateUnlockedTabs(s, s.unlockedTabs);
    const msRes = MilestoneEngine.selectActiveMilestone(s, { currentShownId: lastShownMilestoneId });
    s.completedPermanentMilestones = msRes.completedPermanentMilestones;
    s.completedRunMilestones = msRes.completedRunMilestones;
    lastShownMilestoneId = msRes.milestone ? msRes.milestone.id : null;

    if (s.totalRebirths === 0 && s.iglooTier === 0 && s.runFish >= 150000) {
      if (msRes.milestone && msRes.milestone.id === 'castle_tier_1') {
        timeline.castleBeforeRebirthRecommendationObserved = true;
      }
    }

    decisionStep++;

    if (s.iglooTier < 1 && s.fish >= igloo1Cost) {
      s.fish -= igloo1Cost;
      s.iglooTier = 1;
      if (timeline.castle1Min === null) timeline.castle1Min = +(elapsedSec / 60).toFixed(2);
    }

    spendOptimally(s, {
      profileName,
      decisionStep,
      saveForTargetCost: s.iglooTier < 1 ? igloo1Cost : null,
      allowClickTech: profileName === 'active'
    });

    if (getTotalPenguins(s) > getColonyCap(s)) {
      timeline.colonyCapViolated = true;
    }

    if (timeline.techTabMin === null && s.unlockedTabs.includes('tech')) timeline.techTabMin = +(elapsedSec / 60).toFixed(2);
    if (timeline.gentooMin === null && s.penguins.gentoo.count >= 1) timeline.gentooMin = +(elapsedSec / 60).toFixed(2);
    if (timeline.chinstrapMin === null && s.penguins.chinstrap.count >= 1) timeline.chinstrapMin = +(elapsedSec / 60).toFixed(2);
    if (timeline.emperorMin === null && s.penguins.emperor.count >= 1) timeline.emperorMin = +(elapsedSec / 60).toFixed(2);
    if (timeline.glacierLevel10Min === null && s.glacierLevel >= 10) timeline.glacierLevel10Min = +(elapsedSec / 60).toFixed(2);
    if (timeline.rebirthReadyMin === null && s.runFish >= 150000) timeline.rebirthReadyMin = +(elapsedSec / 60).toFixed(2);

    if (s.totalRebirths === 0 && s.iglooTier >= 1 && Economy.calculatePendingPrestigeShards(s.runFish) >= 1) {
      doRebirth(s);
      timeline.rebirth1Min = +(elapsedSec / 60).toFixed(2);
      break;
    }
  }

  const requiredFields = ['techTabMin', 'gentooMin', 'chinstrapMin', 'emperorMin', 'castle1Min', 'rebirth1Min'];
  for (const f of requiredFields) {
    if (timeline[f] === null) {
      timeline.unreachableCount += 1;
      timeline.deadEndDetected = true;
    }
  }

  return { timeline, finalState: s };
}

/**
 * Multi-day mostly-idle simulation measuring realistic wall-clock hours to reach Tier 3 Frosted Citadel
 * using the full 40-perk weighted Aurora RNG, Daily Streak diminishing returns, Sleep-aware offline DPS,
 * 2.8.0 Rebirth Evolution, Polar Harmony synergy, and every-10-Glacier-Levels pacing telemetry.
 */
export function runMultiDayFrostedCitadelSimulation(options = {}) {
  const maxDays = options.maxDays ?? 10;
  const maxSec = maxDays * 24 * 3600;
  const activeSessionSec = options.activeSessionSec ?? 600;
  const offlineGapSec = options.offlineGapSec ?? (7 * 3600 + 50 * 60);
  const targetRebirthsBeforePush = options.targetRebirthsBeforePush ?? 3;
  const citadelCost = options.citadelCost ?? Economy.IGLOO_TIERS[3].cost;
  const keepCost = options.keepCost ?? Economy.IGLOO_TIERS[2].cost;
  const igloo1Cost = options.igloo1Cost ?? Economy.IGLOO_TIERS[1].cost;
  const rng = createSeededRng(options.seed ?? 2807);

  const s = createSimState();
  let elapsedSec = 0;
  let lastSimulatedDayIdx = -1;
  let castle1Hours = null;
  let castle2Hours = null;
  let frostedCitadelHours = null;
  let transientLeakDetected = false;
  let auroraClaims = 0;
  const glacierLevelTelemetry = {}; // e.g. { 10: hrs, 20: hrs, 30: hrs, ... }

  const recordGlacierTelemetry = () => {
    for (let lv = 10; lv <= s.glacierLevel; lv += 10) {
      if (glacierLevelTelemetry[lv] == null) {
        glacierLevelTelemetry[lv] = +(elapsedSec / 3600).toFixed(2);
      }
    }
  };

  while (elapsedSec < maxSec && frostedCitadelHours === null) {
    // Advance daily streak once per simulated day (models realistic daily check-in claims)
    const dayIdx = Math.floor(elapsedSec / 86400);
    if (dayIdx > lastSimulatedDayIdx) {
      lastSimulatedDayIdx = dayIdx;
      const dObj = new Date(Date.UTC(2026, 4, 1 + dayIdx));
      const dateKey = dObj.toISOString().slice(0, 10);
      const streakRes = DailySystem.applyStreakForGoalClaim(s.dailyStreak, dateKey);
      s.dailyStreak = {
        streakCount: streakRes.streakCount,
        bestStreak: streakRes.bestStreak,
        lastStreakDateKey: streakRes.lastStreakDateKey,
        permanentFishBonusPct: streakRes.permanentFishBonusPct
      };
    }

    const sessionEnd = Math.min(maxSec, elapsedSec + activeSessionSec);
    let sessionStep = 0;
    while (elapsedSec < sessionEnd && frostedCitadelHours === null) {
      const dt = 10;
      elapsedSec += dt;
      sessionStep++;

      advanceWeather(s, dt);
      stepHotspot(s, dt, rng);
      s.hotspotSurgeTimer = Math.max(0, s.hotspotSurgeTimer - dt);
      s.paradeBoostTimer = Math.max(0, s.paradeBoostTimer - dt);
      s.frenzyTimer = Math.max(0, s.frenzyTimer - dt);
      s.supernovaTimer = Math.max(0, s.supernovaTimer - dt);
      s.polarSurgeTimer = Math.max(0, s.polarSurgeTimer - dt);
      s.slushDebuffTimer = Math.max(0, s.slushDebuffTimer - dt);

      const liveDps = calcLiveDps(s);
      addFish(s, liveDps * dt);
      recordGlacierTelemetry();

      if (elapsedSec <= 120) {
        addFish(s, 6);
      }

      // Real 40-perk weighted Aurora Blessing roll (pauses offline, shortened by percentage Coils & R10 Attunement)
      s.auroraTimer -= dt;
      if (s.auroraTimer <= 0) {
        s.auroraTimer = Economy.calculateAuroraIntervalSec(s.tech.aurora_coils || 0, s.totalRebirths);
        auroraClaims++;
        rollAndClaimAuroraPerk(s, rng);
      }

      if (s.iglooTier < 1 && s.fish >= igloo1Cost) {
        s.fish -= igloo1Cost;
        s.iglooTier = 1;
        if (castle1Hours === null) castle1Hours = +(elapsedSec / 3600).toFixed(2);
      }
      if (s.iglooTier === 1 && s.fish >= keepCost) {
        s.fish -= keepCost;
        s.iglooTier = 2;
        if (castle2Hours === null) castle2Hours = +(elapsedSec / 3600).toFixed(2);
      }
      if (s.iglooTier === 2 && s.fish >= citadelCost) {
        s.fish -= citadelCost;
        s.iglooTier = 3;
        frostedCitadelHours = +(elapsedSec / 3600).toFixed(2);
        break;
      }

      if (Economy.canUnlockAdditionalFishingHoles(s.totalRebirths) && s.fishingHolesUnlocked < Economy.MAX_FISHING_HOLES) {
        const nextHole = Economy.getNextFishingHoleDef(s.fishingHolesUnlocked);
        if (nextHole && s.fish >= nextHole.cost && s.fish < citadelCost * 0.5) {
          s.fish -= nextHole.cost;
          s.fishingHolesUnlocked += 1;
        }
      }

      const nextCastleCost = s.iglooTier === 0 ? igloo1Cost : (s.iglooTier === 1 ? keepCost : citadelCost);
      spendOptimally(s, {
        profileName: 'efficient',
        decisionStep: sessionStep,
        saveForTargetCost: nextCastleCost,
        allowClickTech: false
      });

      const pending = Economy.calculatePendingPrestigeShards(s.runFish, s.totalRebirths);
      const rebirthThreshold = s.totalRebirths === 0 ? 1 : (s.totalRebirths < 3 ? 2 : (s.totalRebirths < 5 ? 4 : 6));
      if (s.totalRebirths < targetRebirthsBeforePush && s.iglooTier >= 1 && pending >= rebirthThreshold && s.fish < citadelCost * 0.35) {
        doRebirth(s);
      }
    }

    if (frostedCitadelHours !== null || elapsedSec >= maxSec) break;

    const gap = Math.min(offlineGapSec, maxSec - elapsedSec);
    const persistentDps = calcPersistentBaselineDps(s);
    const offlineRes = Economy.calculateOfflineEarnings({
      dps: persistentDps,
      lastSaveTimeMs: 0,
      nowMs: gap * 1000
    });
    clearTransientForOffline(s, gap);
    const maxExpected = Math.floor(persistentDps * gap * Economy.OFFLINE_BASE_RATE);
    if (offlineRes.earned > maxExpected) {
      transientLeakDetected = true;
    }
    advanceWeather(s, gap);
    addFish(s, offlineRes.earned);
    recordGlacierTelemetry();
    elapsedSec += gap;
  }

  return {
    castle1Hours,
    castle2Hours,
    frostedCitadelHours,
    frostedCitadelDays: frostedCitadelHours != null ? +(frostedCitadelHours / 24).toFixed(2) : null,
    totalRebirths: s.totalRebirths,
    prestigeShards: s.prestigeShards,
    rebirthSpeedBonusPct: Economy.calculateRebirthSpeedBonusPct(s.totalRebirths),
    dailyStreakBonusPct: s.dailyStreak.permanentFishBonusPct,
    auroraCoilsLevel: s.tech.aurora_coils,
    polarHarmonyActive: getColonySynergies(s).activeCount >= 5,
    glacierLevelTelemetry,
    finalGlacierLevel: s.glacierLevel,
    finalColonyCount: getTotalPenguins(s),
    finalColonyCap: getColonyCap(s),
    finalDps: +calcPersistentBaselineDps(s).toFixed(1),
    auroraClaims,
    transientLeakDetected
  };
}

/**
 * Late-game stress test across 10, 25, 50, 100, and 150 Rebirths verifying finite economy scaling,
 * Rebirth Milestone Ladder progression, piecewise Glacier Level band velocity (L40->L150+),
 * Castle Tiers 4 & 5 reachability, Coils + Attunement ceiling, and healthy time-to-next-Rebirth recovery.
 */
export function runLateGameRebirthStressTest(targets = [10, 25, 50, 100, 150]) {
  const snapshots = [];
  const tier4Cost = Economy.IGLOO_TIERS[4].cost; // Aurora Bastion (75B)
  const tier5Cost = Economy.IGLOO_TIERS[5].cost; // Grand Glacial Palace (1.5T)

  for (const rebirthCount of targets) {
    const s = createSimState();
    s.totalRebirths = rebirthCount;
    const rbFx = getRebirthFx(s);
    // Apply milestone head-start just like a fresh post-Rebirth run
    s.fish = rbFx.startFish || 0;
    s.runFish = s.fish;
    s.penguins.adelie.count = Math.max(1, rbFx.startAdelies || 1);
    s.penguins.gentoo.count = Math.max(0, rbFx.startGentoos || 0);
    // Realistic Frost Essence accumulation scaling with Rebirth count & milestone essence yield
    s.prestigeShards = Math.floor((rebirthCount * 12 + Math.pow(rebirthCount, 1.35) * 4) * (rbFx.essenceYieldMult || 1));
    // Simulate typical late-game daily streak (3 days per rebirth up to 180d)
    const streakDays = Math.min(180, rebirthCount * 3);
    let ds = { streakCount: 0, bestStreak: 0, lastStreakDateKey: '', permanentFishBonusPct: 0 };
    for (let d = 0; d < streakDays; d++) {
      const key = new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10);
      const res = DailySystem.applyStreakForGoalClaim(ds, key);
      ds = {
        streakCount: res.streakCount,
        bestStreak: res.bestStreak,
        lastStreakDateKey: res.lastStreakDateKey,
        permanentFishBonusPct: res.permanentFishBonusPct
      };
    }
    s.dailyStreak = ds;
    // Unlock expansion holes (4-6 available after 5 Rebirths)
    s.fishingHolesUnlocked = Economy.canUnlockAdditionalFishingHoles(rebirthCount) ? Economy.MAX_FISHING_HOLES : 3;

    // Simulate a 30-minute fresh post-Rebirth push to measure recovery pace, Glacier band growth & overflow safety
    const rng = createSeededRng(9000 + rebirthCount);
    let elapsed = 0;
    let firstEssenceMin = null;
    while (elapsed < 1800) {
      const dt = 10;
      elapsed += dt;
      if (elapsed <= 60) addFish(s, calcFishPerClick(s) * 10);
      addFish(s, calcLiveDps(s) * dt);
      advanceWeather(s, dt);
      stepHotspot(s, dt, rng);
      spendOptimally(s, { profileName: 'efficient', decisionStep: elapsed / 10, allowClickTech: false });
      if (firstEssenceMin === null && Economy.calculatePendingPrestigeShards(s.runFish, s.totalRebirths) >= 1) {
        firstEssenceMin = +(elapsed / 60).toFixed(2);
      }
    }

    const persistentDps = calcPersistentBaselineDps(s);
    const offlineRateDps = Math.max(0.01, persistentDps * Economy.OFFLINE_BASE_RATE);
    const estTier4OfflineHours = +(tier4Cost / offlineRateDps / 3600).toFixed(2);
    const estTier5OfflineHours = +(tier5Cost / offlineRateDps / 3600).toFixed(2);

    snapshots.push({
      rebirths: rebirthCount,
      milestonesUnlocked: rbFx.unlockedCount,
      milestoneAllFishMult: +rbFx.allFishMult.toFixed(2),
      prestigeShards: s.prestigeShards,
      prestigeMult: +Economy.calculatePrestigeMultiplier(s.prestigeShards).toFixed(2),
      rebirthSpeedBonusPct: Economy.calculateRebirthSpeedBonusPct(rebirthCount),
      dailyBonusPct: s.dailyStreak.permanentFishBonusPct,
      colonyCap: getColonyCap(s),
      glacierLevelAfter30m: s.glacierLevel,
      glacierTierBonusMult: +Economy.calculateGlacierTierBonusMultiplier(s.glacierLevel).toFixed(2),
      firstEssenceMin,
      auroraCoilsLevel: s.tech.aurora_coils,
      auroraIntervalSec: Economy.calculateAuroraIntervalSec(s.tech.aurora_coils, rebirthCount),
      persistentDps: +persistentDps.toFixed(1),
      estTier4OfflineHours,
      estTier5OfflineHours,
      allFinite: Number.isFinite(persistentDps) && Number.isFinite(s.fish) && Number.isFinite(s.runFish)
    });
  }
  return snapshots;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log('=== Penguin Glacial Empire v2.8.5 Pacing & Rebalancing Audit ===');
  for (const profile of ['efficient', 'casual', 'active', 'idle']) {
    const { timeline } = runProfileSimulation(profile);
    console.log(`[Profile:${profile}]`, JSON.stringify(timeline));
  }
  for (const targetReb of [0, 2, 3, 5]) {
    const seeds = [2807, 2808, 2809].map(seed => runMultiDayFrostedCitadelSimulation({ targetRebirthsBeforePush: targetReb, seed }));
    const avgHrs = +(seeds.reduce((a, r) => a + (r.frostedCitadelHours || 240), 0) / seeds.length).toFixed(2);
    console.log(`[FrostedCitadel targetRebirths=${targetReb} avg3Seeds=${avgHrs}h]`, JSON.stringify(seeds[0]));
  }
  console.log('[LateGameStress 10/25/50/100/150 Rebirths]', JSON.stringify(runLateGameRebirthStressTest(), null, 2));
}
