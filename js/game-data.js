(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.GlacialCore = root.GlacialCore || {};
  root.GlacialCore.GameData = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PENGUIN_SPECIES = [
    {
      id: 'adelie',
      name: 'Adélie Scout',
      avatar: '🐧',
      accentColor: '#34d399',
      desc: 'Lightweight & swift waddler',
      baseCost: 15,
      costMult: 1.15,
      baseYield: 1,
      baseSpeed: 1.6,
      diveTime: 1.5,
      color: '#1e293b'
    },
    {
      id: 'gentoo',
      name: 'Gentoo Skater',
      avatar: '🛷',
      accentColor: '#fb923c',
      desc: 'Belly-slides across ice at high velocity',
      baseCost: 100,
      costMult: 1.16,
      baseYield: 5,
      baseSpeed: 2.5,
      diveTime: 1.2,
      color: '#ea580c'
    },
    {
      id: 'chinstrap',
      name: 'Chinstrap Diver',
      avatar: '🤿',
      accentColor: '#38bdf8',
      desc: 'Deep marine specialist with large catch capacity',
      baseCost: 800,
      costMult: 1.17,
      baseYield: 24,
      baseSpeed: 1.8,
      diveTime: 0.9,
      color: '#0284c7'
    },
    {
      id: 'emperor',
      name: 'Emperor Monarch',
      avatar: '👑',
      accentColor: '#fbbf24',
      desc: 'Regal majesty with aura speeding up nearby penguins',
      baseCost: 5000,
      costMult: 1.18,
      baseYield: 120,
      baseSpeed: 1.2,
      diveTime: 1.8,
      color: '#f59e0b'
    },
    {
      id: 'cyber',
      name: 'Cyber/Mecha Penguin',
      avatar: '🤖',
      accentColor: '#22d3ee',
      desc: 'Equipped with rocket thrusters & sub-zero lasers',
      baseCost: 35000,
      costMult: 1.20,
      baseYield: 650,
      baseSpeed: 3.2,
      diveTime: 0.6,
      color: '#38bdf8'
    }
  ];

  const PENGUIN_TRAITS = [
    { id: 'optimistic', name: 'Optimistic', icon: '☀️', color: '#34d399', effectLabel: '+20% waddle speed', speedMult: 1.20, costMult: 1.0, yieldMult: 1.0, diveSpeedMult: 1.0 },
    { id: 'lazy', name: 'Lazy', icon: '💤', color: '#94a3b8', effectLabel: '-20% speed, -15% cost', speedMult: 0.80, costMult: 0.85, yieldMult: 1.0, diveSpeedMult: 1.0 },
    { id: 'greedy', name: 'Greedy', icon: '💰', color: '#fbbf24', effectLabel: '+20% catch, +10% cost', speedMult: 1.0, costMult: 1.10, yieldMult: 1.20, diveSpeedMult: 1.0 },
    { id: 'energetic', name: 'Energetic', icon: '⚡', color: '#38bdf8', effectLabel: '+25% dive speed', speedMult: 1.05, costMult: 1.0, yieldMult: 1.0, diveSpeedMult: 1.25 },
    { id: 'focused', name: 'Focused', icon: '🎯', color: '#c084fc', effectLabel: '+15% catch, -5% speed', speedMult: 0.95, costMult: 1.0, yieldMult: 1.15, diveSpeedMult: 1.0 },
    { id: 'thrifty', name: 'Thrifty', icon: '🏷️', color: '#2dd4bf', effectLabel: '-10% recruit cost', speedMult: 1.0, costMult: 0.90, yieldMult: 1.0, diveSpeedMult: 1.0 }
  ];

  const WEATHER_CYCLE_SECONDS = 300; // 5 minutes per weather state
  const COLONY_SPEECH_INTERVAL_SECONDS = 300; // 5 minutes per colony between speakers
  const COLONY_SPEECH_INTERVAL_MS = COLONY_SPEECH_INTERVAL_SECONDS * 1000;

  const WEATHER_TYPES = [
    { id: 'clear', name: 'Clear', icon: '☀️', yieldMult: 1.0, snowFactor: 0.1, windFactor: 0.25, fogFactor: 0.0, badgeColor: '#38bdf8', desc: 'Crisp polar skies with clear visibility.' },
    { id: 'light_snow', name: 'Light Snow', icon: '❄️', yieldMult: 1.0, snowFactor: 0.42, windFactor: 0.75, fogFactor: 0.08, badgeColor: '#93c5fd', desc: 'Gentle Antarctic snowfall drifting across the shelf.' },
    { id: 'blizzard', name: 'Blizzard', icon: '🌨️', yieldMult: 1.20, snowFactor: 1.0, windFactor: 3.4, fogFactor: 1.0, badgeColor: '#c084fc', desc: 'Heavy whiteout storm sweeps across the ice shelf with surging polar currents.' }
  ];

  function getTraitDef(traitId) {
    return PENGUIN_TRAITS.find(t => t.id === traitId) || PENGUIN_TRAITS[0];
  }

  function rollRandomTraitId(rng) {
    const rand = typeof rng === 'function' ? rng() : Math.random();
    const idx = Math.max(0, Math.min(PENGUIN_TRAITS.length - 1, Math.floor(rand * PENGUIN_TRAITS.length)));
    return PENGUIN_TRAITS[idx].id;
  }

  // Verified true penguin facts spoken in-character by penguins
  const PENGUIN_TRUE_FACTS = {
    general: [
      'True fact: Our black-and-white tuxedo pattern is called countershading — it camouflages us from predators above and below!',
      'True fact: Penguins have a special supraorbital gland above our eyes that filters salt from seawater so we can drink it safely!',
      'True fact: Unlike flying birds with hollow bones, penguins have dense, solid bones that help us dive deeper underwater!',
      'True fact: We spread waterproofing oil from a preen gland near our tails across tightly packed feathers to stay warm!',
      'True fact: Penguins do not have teeth — backward-facing spines on our tongues and throats help us grip slippery fish!',
      'True fact: Penguins leap out of the water in arcs called porpoising to take quick breaths without slowing down!',
      'True fact: Once a year, penguins replace every single feather at once during a dry-land phase called a catastrophic molt!',
      'True fact: Penguins actually have knees! They stay tucked cleanly inside our warm, feathered lower bodies.'
    ],
    adelie: [
      'Adélie fact: We gift smooth, round pebbles when building our nests — and sometimes sneak extra stones from neighbors!',
      'Adélie fact: Named in 1840 after Adèle Dumont d’Urville, we are one of the true Antarctic mainland breeding penguins!',
      'Adélie fact: Adélie colonies follow the edge of shifting sea ice for thousands of kilometers each winter to reach sunlight!'
    ],
    gentoo: [
      'Gentoo fact: Gentoos are the fastest underwater swimming birds on Earth, clocking speeds up to 22 mph (36 km/h)!',
      'Gentoo fact: You can always recognize a Gentoo by the bright white patch across the top of our head and orange-red bill!',
      'Gentoo fact: When snow gets deep, Gentoos tuck our flippers and toboggan belly-first to glide smoothly over ice!'
    ],
    chinstrap: [
      'Chinstrap fact: That crisp black band under my chin looks like a tiny helmet strap, giving Chinstraps our name!',
      'Chinstrap fact: Chinstrap penguins take thousands of tiny 4-second microsleeps a day while guarding our nests!',
      'Chinstrap fact: Chinstraps are bold divers that plunge up to 70 meters deep hunting Antarctic krill and fish!'
    ],
    emperor: [
      'Emperor fact: Emperors are the tallest living penguin species, standing up to 4 feet (1.2 meters) tall!',
      'Emperor fact: Emperor dads balance a single egg on our feet under a warm brood pouch all through Antarctic winter!',
      'Emperor fact: Emperor penguins can dive deeper than any other bird — over 500 meters (1,800 ft) on one breath!',
      'Emperor fact: Emperor colonies huddle together in rotating shifts to share body heat against -40°C polar blizzards!'
    ],
    cyber: [
      'Penguin science fact: Penguin plumage packs over 100 interlocking feathers per square inch to lock out icy water!',
      'Hydrodynamic fact: Penguins swim using rigid wings as underwater hydrofoils, practically flying beneath the waves!',
      'Bio-thermal fact: Counter-current heat exchange keeps blood warm inside our legs while our feet stand on sub-zero ice!'
    ]
  };

  // Myth-busted penguin misconceptions paired with why each myth is incorrect
  const PENGUIN_MYTH_BUSTERS = {
    general: [
      'Myth: "Penguins only live in freezing Antarctica." Incorrect: While several species breed on Antarctic ice, most penguins live along temperate coasts—and Galápagos penguins live right on the equator!',
      'Myth: "Penguins do not have knees." Incorrect: Penguins actually have complete leg bones including femurs and knees, tucked neatly inside their feathered lower bodies for warmth and streamlining!',
      'Myth: "Polar bears hunt penguins in the wild." Incorrect: Wild polar bears live only in the Arctic North and penguins live in the Southern Hemisphere, so the two never cross paths in nature!',
      'Myth: "All penguins build nests out of snow and ice." Incorrect: Most species dig soil burrows, nest in coastal grass, or stack pebbles—and Emperors incubate eggs directly on their warm feet!',
      'Myth: "Penguins mate with the same partner forever." Incorrect: While many penguins reunite at familiar nest sites, high "divorce" rates happen whenever mates miss nesting timing or lose chicks.',
      'Myth: "Penguins are clumsy and slow everywhere." Incorrect: Penguins toboggan faster across snow than humans walk, climb steep rocky slopes, and rocket up to 6 feet out of the ocean onto ice!',
      'Myth: "Penguins stay warm solely from thick body fat." Incorrect: Interlocking, oil-proofed feathers trap a thermal air barrier that provides over 80% of our insulation—blubber alone is not enough!',
      'Myth: "Penguin wings are useless little stubs." Incorrect: Our stiff, flattened wings are underwater hydrofoils engineered for "flying" through ocean currents at high speed!'
    ],
    adelie: [
      'Myth: "Adélie penguins only eat fish." Incorrect: Tiny Antarctic krill actually make up the majority of an Adélie’s summer diet alongside small polar silverfish!'
    ],
    gentoo: [
      'Myth: "Gentoos always toboggan everywhere on land." Incorrect: Gentoos mostly waddle upright to protect their webbed feet and only slide belly-first when fresh snow or slick downhill ice speeds travel!'
    ],
    chinstrap: [
      'Myth: "A Chinstrap’s black band is just random belly speckles." Incorrect: It is a crisp, genetically distinct facial strap stretching ear-to-ear beneath the throat that identifies our species!'
    ],
    emperor: [
      'Myth: "Boss Emperors hoard the warm huddle center all winter." Incorrect: Emperor colonies rotate constantly in slow, wave-like steps so every bird takes equal turns inside and on the windy edge!'
    ],
    cyber: [
      'Myth: "Penguins die of thirst if they drink ocean water." Incorrect: Specialized supraorbital glands above our eyes filter excess salt straight out of seawater and flush brine droplets through our beaks!'
    ]
  };

  // In-character sayings tailored to each penguin's assigned trait
  const PENGUIN_TRAIT_SAYINGS = {
    optimistic: [
      'Nothing beats a fresh polar breeze — +20% waddle speed ahead!',
      'Even a whiteout blizzard feels bright when you waddle with a smile!',
      'Best glacier day ever! Who wants to race to the fishing hole?',
      'The snow is sparkling and the fish are practically waving at us!'
    ],
    lazy: [
      '*Yawn*... Can we please move the fishing hole closer to the igloo?',
      'Why sprint across the glacier when an 80% chill waddle gets you there too?',
      'Go on ahead... gliding slowly is my top energy-saving strategy.',
      'Honestly, taking a little snooze on this sunbeam sounds wonderful.'
    ],
    greedy: [
      'Dibs on the fattest silvery cod hiding under that ice hole!',
      'Count every fin twice — my pouch hauls +20% more fish per dive!',
      'More fish, shinier scales, taller stacks inside the igloo vault!',
      'No sharing this bucket — wait, maybe one extra sardine under each flipper.'
    ],
    energetic: [
      'SPLASH TIME! Watch me dive and surface +25% faster than the ripples!',
      'Zero hesitation — turbo flippers locked and ready for another plunge!',
      'Just finished 50 flipper-jacks! Let us hit the freezing water right now!',
      'Can not stop, will not stop! Quickest dive turnaround on the ice shelf!'
    ],
    focused: [
      'Locking eyes on a silver school darting right beneath the ice...',
      'Steady stride, calm breath, +15% precision catch every single dive.',
      'Tune out the freezing gusts — track the ripples and strike true.',
      'Careful aim always brings back heavier baskets to the colony depot.'
    ],
    thrifty: [
      'Smart recruiting saves 10% fish upfront for bigger glacier upgrades!',
      'Budget tip from ice HQ: bundle up, waste zero krill, grow steady!',
      'Scored a cozy bunk in the igloo at a crisp colony discount!',
      'Every single fish saved today builds tomorrow’s frosted empire!'
    ]
  };

  // Current app build version (quiet patch updates increment APP_VERSION without adding to APP_FEATURE_RELEASES)
  const APP_VERSION = '2.8.6';

  // Ordered newest-first; contains only the current update notice so launch alerts stay focused
  const APP_FEATURE_RELEASES = [
    {
      id: '2026-11-update-v285',
      version: '2.8.5',
      title: 'Update 2.8.5',
      subtitle: 'Permanent Glacial Rebirth Milestone Ladder, smoother late-game Glacier Level progression, full WCAG AA & TalkBack accessibility upgrades, and hardened Android verification!',
      features: [
        {
          icon: '💎',
          title: 'Permanent Rebirth Milestone Ladder (R1–R100)',
          desc: 'Every Rebirth unlocks lasting acceleration: Head-Start Fish Caches & +25% Mastery at R1, starter Adélies & Glacier XP at R2, +20% Essence Yield at R3, Aurora Attunement at R10, Apex starters at R25, and Sovereign perk odds at R50!'
        },
        {
          icon: '🏔️',
          title: 'Smoother Late-Game Glacier Curve & Tier Bonuses',
          desc: 'Levels 1–40 stay unchanged while Levels 41–80 (1.22x) and 81+ (1.15x) climb smoothly past L100+, boosted by a compounding +15% Glacier Tier Bonus every 25 levels.'
        },
        {
          icon: '♿',
          title: 'WCAG AA Contrast, TalkBack ARIA & Comfort Toggles',
          desc: 'Upgraded 48dp touch targets, AAA-ready High Contrast mode, Reduced Motion, Larger Text scaling, modal focus trapping, and clean TalkBack live announcements in Settings.'
        },
        {
          icon: '🛡️',
          title: 'Hardened Android Lifecycle & Device Health Diagnostics',
          desc: 'Native Predictive Back support, lean zero-warning startup, expanded Android Robolectric lifecycle tests, and a new Device & Accessibility Health readout in Settings.'
        }
      ]
    }
  ];
  const LATEST_FEATURE_RELEASE = APP_FEATURE_RELEASES[0];

  // Balance & Colony Constants
  const GLACIER_LEVEL_BONUS_RATE = 0.0425; // +4.25% per Glacier Level
  const COLONY_SIZE_BONUS_RATE = 0.1275;   // +12.75% per Penguin Level (every 10 recruits)
  const MAX_VISIBLE_PER_COLONY = 6;        // Max 6 visible sprites per unlocked species

  const COLONY_SYNERGIES = [
    {
      id: 'syn_ice_scouts',
      name: 'Ice Scout Pair',
      icon: '🛷',
      reqText: '10+ Adélie & 5+ Gentoo',
      buffText: '+6% Walk & Slide Speed',
      check: (s) => (s.penguins.adelie?.count || 0) >= 10 && (s.penguins.gentoo?.count || 0) >= 5,
      apply: (agg) => { agg.walkSlideMult *= 1.06; }
    },
    {
      id: 'syn_deep_crew',
      name: 'Deep-Sea Crew',
      icon: '🤿',
      reqText: '10+ Gentoo & 5+ Chinstrap',
      buffText: '+8% Dive Speed',
      check: (s) => (s.penguins.gentoo?.count || 0) >= 10 && (s.penguins.chinstrap?.count || 0) >= 5,
      apply: (agg) => { agg.diveSpeedMult *= 1.08; }
    },
    {
      id: 'syn_royal_court',
      name: 'Royal Court',
      icon: '👑',
      reqText: '10+ Chinstrap & 5+ Emperor',
      buffText: '+10% Catch Yield',
      check: (s) => (s.penguins.chinstrap?.count || 0) >= 10 && (s.penguins.emperor?.count || 0) >= 5,
      apply: (agg) => { agg.catchYieldMult *= 1.10; }
    },
    {
      id: 'syn_frost_singularity',
      name: 'Frost Singularity',
      icon: '🤖',
      reqText: '5+ Emperor & 1+ Cyber',
      buffText: '+12% All Fish Output',
      check: (s) => (s.penguins.emperor?.count || 0) >= 5 && (s.penguins.cyber?.count || 0) >= 1,
      apply: (agg) => { agg.allFishMult *= 1.12; }
    },
    {
      id: 'syn_polar_harmony',
      name: 'Polar Harmony',
      icon: '🌈',
      reqText: 'All 5 Species Recruited (1+ each)',
      buffText: '+10% All Fish & +5% Dive Speed',
      check: (s) => PENGUIN_SPECIES.every(sp => (s.penguins[sp.id]?.count || 0) >= 1),
      apply: (agg) => { agg.allFishMult *= 1.10; agg.diveSpeedMult *= 1.05; }
    }
  ];

  const GLACIER_TECH = [
    {
      id: 'thermal_parkas',
      name: 'Thermal Insulation',
      icon: '🧥',
      desc: 'Insulated parkas help the colony waddle faster across freezing ice.',
      baseCost: 50,
      costMult: 1.35,
      effect: 0.15
    },
    {
      id: 'reinforced_line',
      name: 'Reinforced Fishing Lines',
      icon: '🎣',
      desc: 'Stronger braided lines expand catch haul capacity on every dive.',
      baseCost: 200,
      costMult: 1.4,
      effect: 0.25
    },
    {
      id: 'smooth_ice',
      name: 'Smooth Ice Polishing',
      icon: '⛸️',
      desc: 'Mirror-glazed tracks boost belly-slide velocity and glide frequency.',
      baseCost: 1000,
      costMult: 1.45,
      effect: 0.30
    },
    {
      id: 'bioluminescent_krill',
      name: 'Bioluminescent Krill',
      icon: '🦐',
      desc: 'Glowing krill lures amplify tap catches and scale alongside your colony.',
      baseCost: 5000,
      costMult: 1.5,
      effect: 0.50
    },
    {
      id: 'cryo_storage',
      name: 'Sub-Zero Cryo Storage',
      icon: '❄️',
      desc: 'Deep-freeze vaults preserve richer catches at the colony depot.',
      baseCost: 25000,
      costMult: 1.6,
      effect: 0.20
    },
    {
      id: 'aurora_coils',
      name: 'Aurora Resonance Coils',
      icon: '🌌',
      desc: 'Harmonic ice coils shorten the wait between Aurora Blessings (max Tier 10).',
      baseCost: 100000,
      costMult: 1.7,
      effect: 0.02,
      maxLevel: 10
    }
  ];

  function isCappedPerkRarity(rarity) {
    return rarity === 'legendary' || rarity === 'mythic';
  }

  function computeTrivialPerkFish(gameState, seconds, minFloor) {
    const baseDps = (gameState && typeof gameState.calculatePersistentOfflineDPS === 'function')
      ? gameState.calculatePersistentOfflineDPS()
      : ((gameState && Number.isFinite(gameState.dps)) ? gameState.dps : 0);
    const safeDps = Number.isFinite(baseDps) && baseDps > 0 ? baseDps : 0;
    return Math.max(minFloor, Math.round(safeDps * seconds));
  }

  // 40 UNIQUE AURORA BLESSING PERKS (Legendary & Mythic capped at 1/1; Trivial perks scale with colony DPS)
  const AURORA_PERKS_POOL = [
    // TRIVIAL (5 — DPS-scaled with generous early flat floors)
    { id: 't_pebble', tier: 1, rarity: 'trivial', trivialSeconds: 5, trivialMinFish: 5, name: 'Chilly Pebble', icon: '🪨', desc: 'A lucky arctic pebble flips up 5s of colony fish production immediately.', grant: (g) => { g.addFish(computeTrivialPerkFish(g, 5, 5)); } },
    { id: 't_slush', tier: 1, rarity: 'trivial', trivialSeconds: 8, trivialMinFish: 12, name: 'Slushy Feet', icon: '🧊', desc: 'Chilly splash! -8% waddle speed for 15s, but scoops up 8s of colony fish.', grant: (g) => { g.addFish(computeTrivialPerkFish(g, 8, 12)); g.slushDebuffTimer = 15; } },
    { id: 't_breeze', tier: 1, rarity: 'trivial', trivialSeconds: 7, trivialMinFish: 10, name: 'Breeze of Frost', icon: '💨', desc: 'A crisp tailwind sweeps in 7s of colony fish and +5% slide boost.', grant: (g) => { g.addFish(computeTrivialPerkFish(g, 7, 10)); g.tempSpeedBoost = (g.tempSpeedBoost || 0) + 0.05; } },
    { id: 't_snowdrift', tier: 1, rarity: 'trivial', trivialSeconds: 10, trivialMinFish: 15, name: 'Snowdrift Sneeze', icon: '🤧', desc: 'A frosty sneeze shakes loose 10s of colony fish from a snowbank!', grant: (g) => { g.addFish(computeTrivialPerkFish(g, 10, 15)); } },
    { id: 't_frozen_compass', tier: 1, rarity: 'trivial', trivialSeconds: 15, trivialMinFish: 25, name: 'Frozen Compass', icon: '🧭', desc: 'Points to a shallow ice pocket holding 15s of colony fish!', grant: (g) => { g.addFish(computeTrivialPerkFish(g, 15, 25)); } },

    // COMMON (10)
    { id: 'c_booties', tier: 2, rarity: 'common', name: 'Thermal Booties', icon: '🥾', desc: '+10% penguin waddle speed across all species this run.', grant: () => {} },
    { id: 'c_herring', tier: 2, rarity: 'common', name: 'Schooling Herring', icon: '🐟', desc: 'Dense fish school in the hole! +12% catch capacity this run.', grant: () => {} },
    { id: 'c_quickcatch', tier: 2, rarity: 'common', name: 'Quick Net Catch', icon: '⏱️', desc: 'Instantly gain 25 seconds of passive colony fish production.', grant: (g) => { g.addFish(Math.max(25, g.dps * 25)); } },
    { id: 'c_flappers', tier: 2, rarity: 'common', name: 'Crisp Flappers', icon: '🪽', desc: '+25% manual screen and penguin tap/click fish yield.', grant: () => {} },
    { id: 'c_sonar', tier: 2, rarity: 'common', name: 'Echo Ice Finder', icon: '📡', desc: '+8% catch yield and +8% dive speed this run.', grant: () => {} },
    { id: 'c_wax', tier: 2, rarity: 'common', name: 'Glacier Belly Wax', icon: '🧈', desc: '+18% belly-slide speed and +10% tap fish yield this run.', grant: () => {} },
    { id: 'c_krill_snack', tier: 2, rarity: 'common', name: 'Krill Ration Crate', icon: '🦐', desc: 'Instantly harvest 35 seconds of passive colony fish production.', grant: (g) => { g.addFish(Math.max(35, g.dps * 35)); } },
    { id: 'c_waxed_flippers', tier: 2, rarity: 'common', name: 'Waxed Flippers', icon: '🦭', desc: '+12% dive speed and +6% waddle speed this run.', grant: () => {} },
    { id: 'c_bait_bucket', tier: 2, rarity: 'common', name: 'Arctic Bait Bucket', icon: '🪣', desc: '+10% catch capacity and +15s instant colony fish.', grant: (g) => { g.addFish(Math.max(20, g.dps * 15)); } },
    { id: 'c_shelf_map', tier: 2, rarity: 'common', name: 'Ice-Shelf Map', icon: '🗺️', desc: '+12% belly-slide speed and +8% catch yield this run.', grant: () => {} },

    // RARE (11)
    { id: 'r_sledding', tier: 3, rarity: 'rare', name: 'Glacial Sledding League', icon: '🛷', desc: 'Gentoo and sliding penguins gain +30% slide speed this run.', grant: () => {} },
    { id: 'r_trench', tier: 3, rarity: 'rare', name: 'Deep Trench Oxygen', icon: '🌊', desc: 'Diving cycle +18% faster and carries +20% dive capacity.', grant: () => {} },
    { id: 'r_squid', tier: 3, rarity: 'rare', name: 'Abyssal Squid Haul', icon: '🦑', desc: 'Instantly harvest 75 seconds of passive colony fish production.', grant: (g) => { g.addFish(Math.max(80, g.dps * 75)); } },
    { id: 'r_magnetic', tier: 3, rarity: 'rare', name: 'Aurora Magnetic Krill', icon: '🧲', desc: 'Rare Golden Fish spawns swim across the ice shelf twice as often for 120s.', grant: (g) => { g.goldenFishTimer = Math.max(g.goldenFishTimer || 0, 120); } },
    { id: 'r_cryo_net', tier: 3, rarity: 'rare', name: 'Cryo-Weave Trawler', icon: '🕸️', desc: '+18% catch capacity and +15% tap fish yield this run.', grant: () => {} },
    { id: 'r_storm_sail', tier: 3, rarity: 'rare', name: 'Gale-Force Flippers', icon: '⛵', desc: '+16% waddle speed and +20% belly-slide speed this run.', grant: () => {} },
    { id: 'r_polar_surge', tier: 3, rarity: 'rare', name: 'Polar Current Surge', icon: '🌀', desc: 'Double (2x) all fish yield for 35s and immediately gain 50s of fish!', grant: (g) => { g.polarSurgeTimer = Math.max(g.polarSurgeTimer || 0, 35); g.addFish(Math.max(60, g.dps * 50)); } },
    { id: 'r_ember_lantern', tier: 3, rarity: 'rare', name: 'Thermal Igloo Lanterns', icon: '🏮', desc: '+14% dive speed and +16% catch capacity this run.', grant: () => {} },
    { id: 'r_frost_harpoon', tier: 3, rarity: 'rare', name: 'Frost-Forged Harpoon', icon: '🔱', desc: '+22% catch capacity and +10% dive speed this run.', grant: () => {} },
    { id: 'r_wind_tunnel', tier: 3, rarity: 'rare', name: 'Glacial Wind Tunnel', icon: '🌬️', desc: '+18% waddle speed and +22% slide speed this run.', grant: () => {} },
    { id: 'r_huddle_warmth', tier: 3, rarity: 'rare', name: 'Huddle Warmth', icon: '🔥', desc: '+14% catch yield, +12% tap yield, and +40s instant fish.', grant: (g) => { g.addFish(Math.max(50, g.dps * 40)); } },

    // LEGENDARY (8 — Capped at 1/1 each; duplicates grant +120s instant DPS fish)
    { id: 'l_frenzy', tier: 4, rarity: 'legendary', name: 'Blizzard Feeding Frenzy', icon: '🌨️', desc: 'Max 1/1: 2x fish yield for 30s & permanent +8% catch yield!', grant: (g) => { g.frenzyTimer = Math.max(g.frenzyTimer || 0, 30); } },
    { id: 'l_monarch', tier: 4, rarity: 'legendary', name: "Emperor's Royal Decree", icon: '👑', desc: 'Max 1/1: Emperor Monarch aura +35% & +15% all penguin walk speed forever.', grant: () => {} },
    { id: 'l_mammoth', tier: 4, rarity: 'legendary', name: 'Mammoth Ice Cache', icon: '🦣', desc: 'Max 1/1: Unearth +90s instant fish & permanent +10% catch yield!', grant: (g) => { g.addFish(Math.max(180, g.dps * 90)); } },
    { id: 'l_glacier_heart', tier: 4, rarity: 'legendary', name: 'Heart of the Glacier', icon: '💠', desc: 'Max 1/1: Permanent +18% catch yield and +15% tap yield across rebirths!', grant: () => {} },
    { id: 'l_chrono_flipper', tier: 4, rarity: 'legendary', name: 'Chrono-Slide Mastery', icon: '⏳', desc: 'Max 1/1: Permanent +14% waddle, +20% slide, and +12% dive speed!', grant: () => {} },
    { id: 'l_golden_aurora', tier: 4, rarity: 'legendary', name: 'Golden Aurora Conduit', icon: '🌟', desc: 'Max 1/1: Permanent +15% catch yield & 180s Golden Fish frequency boost!', grant: (g) => { g.goldenFishTimer = Math.max(g.goldenFishTimer || 0, 180); } },
    { id: 'l_solstice_crown', tier: 4, rarity: 'legendary', name: 'Solstice Crown', icon: '☀️', desc: 'Max 1/1: Permanent +14% catch yield and +14% dive speed forever!', grant: () => {} },
    { id: 'l_boreal_echo', tier: 4, rarity: 'legendary', name: 'Boreal Echo Chamber', icon: '🔔', desc: 'Max 1/1: Permanent +12% catch, +12% waddle speed, and +20% tap yield!', grant: () => {} },

    // MYTHIC (6 — Capped at 1/1 each; duplicates grant +240s instant DPS fish)
    { id: 'm_supernova', tier: 5, rarity: 'mythic', name: 'Cosmic Glacial Supernova', icon: '🌌', desc: 'Max 1/1: +18% catch & +14% speed forever, plus 30s 2.5x yield & +180s fish!', grant: (g) => { g.addFish(Math.max(350, g.dps * 180)); g.supernovaTimer = Math.max(g.supernovaTimer || 0, 30); } },
    { id: 'm_eternal_frost', tier: 5, rarity: 'mythic', name: "Eternal Sovereign's Mantle", icon: '🔱', desc: 'Max 1/1: Mythic relic forever: +30% catch yield, +18% speed, and +18% dive speed!', grant: () => {} },
    { id: 'm_starlight_nexus', tier: 5, rarity: 'mythic', name: 'Starlight Tap Singularity', icon: '💫', desc: 'Max 1/1: Mythic radiance forever: +40% tap yield, +22% slide speed & +150s fish!', grant: (g) => { g.addFish(Math.max(300, g.dps * 150)); } },
    { id: 'm_glacial_ascension', tier: 5, rarity: 'mythic', name: 'Glacial Ascension Core', icon: '❄️', desc: 'Max 1/1: Mythic core forever: +25% catch & +25% tap yield, plus 30s 2x Frenzy!', grant: (g) => { g.frenzyTimer = Math.max(g.frenzyTimer || 0, 30); } },
    { id: 'm_polar_core', tier: 5, rarity: 'mythic', name: 'Polar Starlight Core', icon: '🌠', desc: 'Max 1/1: Mythic relic forever: +22% catch, +15% slide speed, and +15% dive speed!', grant: () => {} },
    { id: 'm_abyssal_crest', tier: 5, rarity: 'mythic', name: 'Abyssal Sovereign Crest', icon: '🦪', desc: 'Max 1/1: Mythic relic forever: +28% catch yield & Emperor aura +30%!', grant: () => {} }
  ];

  const ACHIEVEMENTS_LIST = [
    {
      id: 'ach_first_tap',
      title: 'Frosty Flapper',
      icon: '👆',
      desc: 'Tap the screen or a penguin to cheer your colony',
      check: (s) => (s.totalManualClicks || 0) >= 1,
      progress: (s) => ({ cur: Math.min(1, s.totalManualClicks || 0), max: 1 })
    },
    {
      id: 'ach_colony_five',
      title: 'Waddle Squad',
      icon: '🐧',
      desc: 'Recruit a colony of 5 or more penguins',
      check: (s) => {
        let c = 0; Object.keys(s.penguins).forEach(k => c += s.penguins[k].count);
        return c >= 5;
      },
      progress: (s) => {
        let c = 0; Object.keys(s.penguins).forEach(k => c += s.penguins[k].count);
        return { cur: Math.min(5, c), max: 5 };
      }
    },
    {
      id: 'ach_colony_twenty',
      title: 'Colony Empire',
      icon: '🏛️',
      desc: 'Grow your colony to 20 or more penguins',
      check: (s) => {
        let c = 0; Object.keys(s.penguins).forEach(k => c += s.penguins[k].count);
        return c >= 20;
      },
      progress: (s) => {
        let c = 0; Object.keys(s.penguins).forEach(k => c += s.penguins[k].count);
        return { cur: Math.min(20, c), max: 20 };
      }
    },
    {
      id: 'ach_emperor',
      title: 'Imperial Crown',
      icon: '👑',
      desc: 'Recruit an Emperor Monarch to inspire the ice shelf',
      check: (s) => Boolean(s.penguins.emperor && s.penguins.emperor.count >= 1),
      progress: (s) => ({ cur: (s.penguins.emperor && s.penguins.emperor.count >= 1) ? 1 : 0, max: 1 })
    },
    {
      id: 'ach_cyber',
      title: 'Cybernetic Polar Era',
      icon: '🤖',
      desc: 'Recruit a futuristic Cyber / Mecha Penguin',
      check: (s) => Boolean(s.penguins.cyber && s.penguins.cyber.count >= 1),
      progress: (s) => ({ cur: (s.penguins.cyber && s.penguins.cyber.count >= 1) ? 1 : 0, max: 1 })
    },
    {
      id: 'ach_dives_25',
      title: 'Deep Ice Trench',
      icon: '🤿',
      desc: 'Complete 25 successful fishing hole dives',
      check: (s) => (s.totalDives || 0) >= 25,
      progress: (s) => ({ cur: Math.min(25, s.totalDives || 0), max: 25 })
    },
    {
      id: 'ach_slides_20',
      title: 'Belly Sledding Ace',
      icon: '🛷',
      desc: 'Perform 20 swift belly slides across the snow',
      check: (s) => (s.totalSlides || 0) >= 20,
      progress: (s) => ({ cur: Math.min(20, s.totalSlides || 0), max: 20 })
    },
    {
      id: 'ach_glacier_lvl5',
      title: 'Glacial Outpost',
      icon: '🧊',
      desc: 'Expand the colony ice shelf to Level 5',
      check: (s) => s.glacierLevel >= 5,
      progress: (s) => ({ cur: Math.min(5, s.glacierLevel), max: 5 })
    },
    {
      id: 'ach_glacier_lvl15',
      title: 'Polar Stronghold',
      icon: '🏔️',
      desc: 'Expand the colony ice shelf to Level 15',
      check: (s) => s.glacierLevel >= 15,
      progress: (s) => ({ cur: Math.min(15, s.glacierLevel), max: 15 })
    },
    {
      id: 'ach_fish_10k',
      title: 'Bountiful Tundra',
      icon: '🐟',
      desc: 'Accumulate 10,000 Lifetime Fish',
      check: (s) => (s.lifetimeFish || 0) >= 10000,
      progress: (s) => ({ cur: Math.min(10000, Math.floor(s.lifetimeFish || 0)), max: 10000 })
    },
    {
      id: 'ach_fish_1m',
      title: 'Glacial Millionaire',
      icon: '💰',
      desc: 'Accumulate 1,000,000 Lifetime Fish',
      check: (s) => (s.lifetimeFish || 0) >= 1000000,
      progress: (s) => ({ cur: Math.min(1000000, Math.floor(s.lifetimeFish || 0)), max: 1000000 })
    },
    {
      id: 'ach_tech_10',
      title: 'Cryo Innovation',
      icon: '🔬',
      desc: 'Research 10 total Glacier Tech upgrades',
      check: (s) => {
        let lvl = 0; Object.keys(s.tech).forEach(k => lvl += s.tech[k]);
        return lvl >= 10;
      },
      progress: (s) => {
        let lvl = 0; Object.keys(s.tech).forEach(k => lvl += s.tech[k]);
        return { cur: Math.min(10, lvl), max: 10 };
      }
    },
    {
      id: 'ach_aurora_3',
      title: 'Celestial Attunement',
      icon: '✨',
      desc: 'Claim 3 Aurora Blessing perks from the polar sky',
      check: (s) => (s.totalAuroraBlessingsClaimed || 0) >= 3,
      progress: (s) => ({ cur: Math.min(3, s.totalAuroraBlessingsClaimed || 0), max: 3 })
    },
    {
      id: 'ach_legendary_perk',
      title: 'Crown of the Aurora',
      icon: '🌟',
      desc: 'Collect a Legendary Aurora Blessing perk',
      check: (s) => Boolean(s.collectedPerks && s.collectedPerks.some(p => p.rarity === 'legendary')),
      progress: (s) => ({ cur: (s.collectedPerks && s.collectedPerks.some(p => p.rarity === 'legendary')) ? 1 : 0, max: 1 })
    },
    {
      id: 'ach_mythic_perk',
      title: 'Mythic Astral Bond',
      icon: '🌌',
      desc: 'Collect a Mythic Aurora Blessing perk',
      check: (s) => Boolean(s.collectedPerks && s.collectedPerks.some(p => p.rarity === 'mythic')),
      progress: (s) => ({ cur: (s.collectedPerks && s.collectedPerks.some(p => p.rarity === 'mythic')) ? 1 : 0, max: 1 })
    },
    {
      id: 'ach_prestige_first',
      title: 'Celestial Rebirth',
      icon: '💎',
      desc: 'Perform Glacial Rebirth and collect Frost Essence',
      check: (s) => (s.totalRebirths || 0) >= 1,
      progress: (s) => ({ cur: Math.min(1, s.totalRebirths || 0), max: 1 })
    },
    {
      id: 'ach_prestige_3',
      title: 'Cycle of Frost',
      icon: '❄️',
      desc: 'Perform 3 Glacial Rebirths',
      check: (s) => (s.totalRebirths || 0) >= 3,
      progress: (s) => ({ cur: Math.min(3, s.totalRebirths || 0), max: 3 })
    },
    {
      id: 'ach_prestige_5',
      title: 'Eternal Penguin',
      icon: '🌌',
      desc: 'Perform 5 Glacial Rebirths',
      check: (s) => (s.totalRebirths || 0) >= 5,
      progress: (s) => ({ cur: Math.min(5, s.totalRebirths || 0), max: 5 })
    },
    {
      id: 'ach_prestige_10',
      title: 'Timeless Sovereign',
      icon: '👑',
      desc: 'Perform 10 Glacial Rebirths',
      check: (s) => (s.totalRebirths || 0) >= 10,
      progress: (s) => ({ cur: Math.min(10, s.totalRebirths || 0), max: 10 })
    },
    {
      id: 'ach_essence_10',
      title: 'Essence Collector',
      icon: '🔮',
      desc: 'Accumulate 10 or more cumulative Frost Essence',
      check: (s) => Math.max(s.prestigeShards || 0, s.totalEssenceEarned || 0) >= 10,
      progress: (s) => ({ cur: Math.min(10, Math.floor(Math.max(s.prestigeShards || 0, s.totalEssenceEarned || 0))), max: 10 })
    },
    {
      id: 'ach_essence_50',
      title: 'Astral Reactor',
      icon: '🌠',
      desc: 'Accumulate 50 or more cumulative Frost Essence',
      check: (s) => Math.max(s.prestigeShards || 0, s.totalEssenceEarned || 0) >= 50,
      progress: (s) => ({ cur: Math.min(50, Math.floor(Math.max(s.prestigeShards || 0, s.totalEssenceEarned || 0))), max: 50 })
    },
    {
      id: 'ach_essence_250',
      title: 'Celestial Singularity',
      icon: '✨',
      desc: 'Accumulate 250 or more cumulative Frost Essence',
      check: (s) => Math.max(s.prestigeShards || 0, s.totalEssenceEarned || 0) >= 250,
      progress: (s) => ({ cur: Math.min(250, Math.floor(Math.max(s.prestigeShards || 0, s.totalEssenceEarned || 0))), max: 250 })
    }
  ];

  const GLACIAL_LORE_CHRONICLES = [
    {
      id: 'lore_prologue',
      chapter: 'Prologue',
      title: 'The Great Frostfall',
      date: 'Day 1 of the Great Freeze',
      icon: '📜',
      reqText: 'Available from the start of your journey',
      check: () => true,
      text: 'When the Southern Skies ignited in eternal emerald luminescence, our forebears laid the foundational snow-bricks of the first Igloo Depot. The cold was biting, but the resolve of the colony was forged in adamant ice. Here on the floating shelves, we carve our destiny.'
    },
    {
      id: 'lore_ch1',
      chapter: 'Chapter I',
      title: 'The Scouts of Adélie Bay',
      date: 'Expedition Log 14',
      icon: '🐧',
      reqText: 'Grow to 5 penguins or collect 250 Lifetime Fish',
      check: (s) => {
        const count = s && s.penguins ? Object.values(s.penguins).reduce((sum, p) => sum + ((p && p.count) || 0), 0) : 0;
        return count >= 5 || (s.lifetimeFish || 0) >= 250;
      },
      text: 'With swift flippers carving trails through freezing seafoam, the brave Adélie Scouts ventured beyond the safety of the colony shore. They mapped the three starter ice holes whose currents pulse with shimmering Antarctic silverfish and bright shoals of krill.'
    },
    {
      id: 'lore_ch2',
      chapter: 'Chapter II',
      title: 'Sparks of Cryo Science',
      date: 'Expedition Log 29',
      icon: '🔬',
      reqText: 'Research your first Glacier Tech upgrade',
      check: (s) => {
        const techSum = s && s.tech ? Object.values(s.tech).reduce((sum, v) => sum + (Number(v) || 0), 0) : 0;
        return techSum >= 1;
      },
      text: 'Inside a wind-sheltered cavern behind the depot, colony tinkers braided frost-proof fishing twine and stitched insulated parkas from molted down. Survival had turned to ingenuity: the ice shelf was no longer an obstacle, but a workshop.'
    },
    {
      id: 'lore_ch3',
      chapter: 'Chapter III',
      title: 'The Blue Ice Racers',
      date: 'Expedition Log 48',
      icon: '🛷',
      reqText: 'Recruit a Gentoo Skater or collect 5,000 Lifetime Fish',
      check: (s) => Boolean((s.penguins && s.penguins.gentoo && s.penguins.gentoo.count >= 1) || (s.lifetimeFish || 0) >= 5000),
      text: 'The sleek Gentoo newcomers revealed an exhilarating craft: frictionless belly-sliding across the polished blue ice sheets. Gliding at breakneck velocity, they turned distant fishing basins into express lanes back to the glowing depot.'
    },
    {
      id: 'lore_ch4',
      chapter: 'Chapter IV',
      title: 'Lanterns Along the Shelf',
      date: 'Expedition Log 76',
      icon: '🏮',
      reqText: 'Reach Glacier Level 3 or upgrade your Igloo',
      check: (s) => (s.glacierLevel || 1) >= 3 || (s.iglooTier || 0) >= 1,
      text: 'As the twilight horizon lengthened, scouts planted amber frost-lanterns along the snow footpaths. Each warm beacon marked a new border of the expanding shelf, guiding returning divers safely home through swirling katabatic gusts.'
    },
    {
      id: 'lore_ch5',
      chapter: 'Chapter V',
      title: 'Depths of the Chinstrap Trench',
      date: 'Expedition Log 112',
      icon: '🤿',
      reqText: 'Recruit a Chinstrap Diver or collect 50,000 Lifetime Fish',
      check: (s) => Boolean((s.penguins && s.penguins.chinstrap && s.penguins.chinstrap.count >= 1) || (s.lifetimeFish || 0) >= 50000),
      text: 'Plunging beneath the crushing silence of the abyssal thermoclines, the fearless Chinstrap Divers reached caverns untouched by polar sunlight. Below the pack ice they discovered luminous krill gardens and crystalline currents humming with ancient warmth.'
    },
    {
      id: 'lore_ch6',
      chapter: 'Chapter VI',
      title: 'Whispers of the Aurora',
      date: 'Expedition Log 158',
      icon: '✨',
      reqText: 'Claim your first Aurora Blessing',
      check: (s) => (s.totalAuroraBlessingsClaimed || 0) >= 1,
      text: 'One starless night, the emerald curtains above folded downward until snow crystals chimed like glass bells. Those standing beneath the ribbons felt an unmistakable surge of clarity—proof that the polar sky itself was watching the colony rise.'
    },
    {
      id: 'lore_ch7',
      chapter: 'Chapter VII',
      title: 'Crown of the Emperor',
      date: 'Expedition Log 210',
      icon: '👑',
      reqText: 'Recruit an Emperor Monarch or collect 250,000 Lifetime Fish',
      check: (s) => Boolean((s.penguins && s.penguins.emperor && s.penguins.emperor.count >= 1) || (s.lifetimeFish || 0) >= 250000),
      text: 'Adorned in radiant golden plumage, the first Emperor Monarch ascended the northern ridge. A single resonant call rolled across the drifts, rallying every scout, skater, and diver into a unified glacial order.'
    },
    {
      id: 'lore_ch8',
      chapter: 'Chapter VIII',
      title: 'Citadel of Eternal Ice',
      date: 'Expedition Log 275',
      icon: '🏰',
      reqText: 'Upgrade to Castle Tier 2 or reach Glacier Level 8',
      check: (s) => (s.iglooTier || 0) >= 2 || (s.glacierLevel || 1) >= 8,
      text: 'What began as a humble dome of packed snow now towered in carved glacial arches and vaulted ice battlements. Travelers across the frozen sea could spot the citadel spires shimmering against the stars from leagues away.'
    },
    {
      id: 'lore_ch9',
      chapter: 'Chapter IX',
      title: 'March of the Polar Parade',
      date: 'Expedition Log 340',
      icon: '🎺',
      reqText: 'Witness a Penguin Parade, catch 3 Sky Events, or collect 1M Lifetime Fish',
      check: (s) => (s.paradesWitnessed || 0) >= 1 || (s.skyEventsCaught || 0) >= 3 || (s.lifetimeFish || 0) >= 1000000,
      text: 'Whenever shooting stars streak across the polar zenith or the grand horn sounds from the keep, the entire colony drops its buckets and marches in jubilant formation. Even the fiercest whiteout pauses to witness the joy of the tundra.'
    },
    {
      id: 'lore_ch10',
      chapter: 'Chapter X',
      title: 'Cybernetic Polar Renaissance',
      date: 'Expedition Log 420',
      icon: '🤖',
      reqText: 'Recruit a Cyber/Mecha Penguin',
      check: (s) => Boolean(s.penguins && s.penguins.cyber && s.penguins.cyber.count >= 1),
      text: 'Blending cryo-engineering with auroral optics, the colony unveiled its boldest marvel: the Cyber/Mecha Penguin. Guided by sub-zero sonar visors and compact ice thrusters, they charted depths previously thought unreachable.'
    },
    {
      id: 'lore_ch11',
      chapter: 'Chapter XI',
      title: 'The First Shattering',
      date: 'Age of Rebirth — Cycle I',
      icon: '💎',
      reqText: 'Perform 1 Glacial Rebirth',
      check: (s) => (s.totalRebirths || 0) >= 1,
      text: 'To grow beyond the limits of a single shelf, the colony invoked the Rite of Glacial Rebirth. As the old ice cracked and dissolved into pure Frost Essence, a star-crowned monument rose from the bedrock—carrying the memory of every catch into the new dawn.'
    },
    {
      id: 'lore_ch12',
      chapter: 'Chapter XII',
      title: 'Momentum of the Poles',
      date: 'Age of Rebirth — Cycle III',
      icon: '⚡',
      reqText: 'Perform 3 Glacial Rebirths',
      check: (s) => (s.totalRebirths || 0) >= 3,
      text: 'With each turning of the frozen cycle, the colony rebuilt faster and sharper than before. Instinct hardened into mastery: veterans knew every slipstream by heart, and young scouts arrived already moving with practiced grace.'
    },
    {
      id: 'lore_ch13',
      chapter: 'Chapter XIII',
      title: 'The Outer Shelf Basins',
      date: 'Age of Rebirth — Cycle V',
      icon: '🕳️',
      reqText: 'Perform 5 Glacial Rebirths or carve a 4th Fishing Hole',
      check: (s) => (s.totalRebirths || 0) >= 5 || (s.fishingHolesUnlocked || 3) >= 4,
      text: 'Beyond the starter coves lay the ancient outer shelves—thick blue plates sealing vast subterranean fisheries. Armed with five cycles of accumulated wisdom, colony carvers cracked open the Western, Eastern, and Abyssal basins.'
    },
    {
      id: 'lore_ch14',
      chapter: 'Chapter XIV',
      title: 'Sovereigns of the Endless Aurora',
      date: 'Chronicle of Eternity',
      icon: '🌌',
      reqText: 'Perform 10 Glacial Rebirths or collect 100M Lifetime Fish',
      check: (s) => (s.totalRebirths || 0) >= 10 || (s.lifetimeFish || 0) >= 100000000,
      text: 'Across ten reborn ages, the Aurora itself bent into harmony with the spires of the empire. No longer mere survivors of the frost, the penguins stood as timeless custodians of the southern crown—their chronicle etched forever in starlight and ice.'
    }
  ];

  function formatPct(value) {
    const rounded = Math.round((Number(value) || 0) * 100) / 100;
    if (Math.abs(rounded - Math.round(rounded)) < 0.001) {
      return String(Math.round(rounded));
    }
    return rounded.toFixed(2).replace(/0$/, '');
  }

  function formatWeatherCountdown(seconds) {
    const clamped = Math.max(0, Math.ceil(Number(seconds) || 0));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }

  function formatPlaytime(ms) {
    const totalSec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    const hours = Math.floor(totalSec / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m ${seconds}s`;
  }

  function getColonyRank(lifetimeFish) {
    const val = Number(lifetimeFish) || 0;
    if (val >= 1000000000) return 'Cosmic Glacial Sovereign';
    if (val >= 100000000) return 'Grand Emperor of Antarctica';
    if (val >= 10000000) return 'Sub-Zero Archon';
    if (val >= 1000000) return 'Glacier Baron';
    if (val >= 100000) return 'Master Ice Fisher';
    if (val >= 10000) return 'Tundra Expeditionist';
    if (val >= 1000) return 'Colony Organizer';
    return 'Frosty Apprentice';
  }

  return {
    APP_VERSION,
    PENGUIN_SPECIES,
    PENGUIN_TRAITS,
    WEATHER_CYCLE_SECONDS,
    COLONY_SPEECH_INTERVAL_SECONDS,
    COLONY_SPEECH_INTERVAL_MS,
    WEATHER_TYPES,
    getTraitDef,
    rollRandomTraitId,
    PENGUIN_TRUE_FACTS,
    PENGUIN_MYTH_BUSTERS,
    PENGUIN_TRAIT_SAYINGS,
    APP_FEATURE_RELEASES,
    LATEST_FEATURE_RELEASE,
    GLACIER_LEVEL_BONUS_RATE,
    COLONY_SIZE_BONUS_RATE,
    MAX_VISIBLE_PER_COLONY,
    COLONY_SYNERGIES,
    GLACIER_TECH,
    isCappedPerkRarity,
    AURORA_PERKS_POOL,
    ACHIEVEMENTS_LIST,
    GLACIAL_LORE_CHRONICLES,
    formatPct,
    formatWeatherCountdown,
    formatPlaytime,
    getColonyRank
  };
});
