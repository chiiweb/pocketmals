// Pocketmals data: types, moves, mals, maps.
export const TYPES = [
  'normal', 'fire', 'water', 'grass', 'electric', 'ice', 'fighting', 'poison', 'ground',
  'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'steel', 'dark', 'fairy',
];
export const TYPE_COLORS = {
  normal: '#a8a878', fire: '#f08030', water: '#6890f0', grass: '#78c850',
  electric: '#f8d030', ice: '#98d8d8', fighting: '#c03028', poison: '#a040a0',
  ground: '#e0c068', flying: '#a890f0', psychic: '#f85888', bug: '#a8b820',
  rock: '#b8a038', ghost: '#705898', dragon: '#7038f8', steel: '#b8b8d0',
  dark: '#705848', fairy: '#ee99ac',
};

const LEGACY_TYPES = {
  leaf: 'grass', ember: 'fire', tide: 'water', spark: 'electric',
  stone: 'rock', wind: 'flying', mystic: 'psychic',
};

const TYPE_CHART = {
  normal:   { weak: ['fighting'], immune: ['ghost'] },
  fire:     { weak: ['water', 'ground', 'rock'], resist: ['fire', 'grass', 'ice', 'bug', 'steel', 'fairy'] },
  water:    { weak: ['electric', 'grass'], resist: ['fire', 'water'] },
  electric: { weak: ['ground'], resist: ['electric', 'flying', 'steel'] },
  grass:    { weak: ['fire', 'ice', 'poison', 'flying', 'bug'], resist: ['water', 'electric', 'grass', 'ground'] },
  ice:      { weak: ['fire', 'fighting', 'rock', 'steel'], resist: ['ice'] },
  fighting: { weak: ['flying', 'psychic', 'fairy'], resist: ['bug', 'rock', 'dark'] },
  poison:   { weak: ['ground', 'psychic'], resist: ['grass', 'fighting', 'poison', 'bug', 'fairy'] },
  ground:   { weak: ['water', 'grass', 'ice'], resist: ['poison', 'rock'], immune: ['electric'] },
  flying:   { weak: ['electric', 'ice', 'rock'], resist: ['grass', 'fighting', 'bug'], immune: ['ground'] },
  psychic:  { weak: ['bug', 'ghost', 'dark'], resist: ['fighting', 'psychic'] },
  bug:      { weak: ['fire', 'flying', 'rock'], resist: ['grass', 'fighting', 'ground'] },
  rock:     { weak: ['water', 'grass', 'fighting', 'ground', 'steel'], resist: ['normal', 'fire', 'poison', 'flying'] },
  ghost:    { weak: ['ghost', 'dark'], resist: ['poison', 'bug'], immune: ['normal', 'fighting'] },
  dragon:   { weak: ['ice', 'dragon', 'fairy'], resist: ['fire', 'water', 'electric', 'grass'] },
  steel:    { weak: ['fire', 'fighting', 'ground'], resist: ['normal', 'grass', 'ice', 'flying', 'psychic', 'bug', 'rock', 'dragon', 'steel', 'fairy'], immune: ['poison'] },
  dark:     { weak: ['fighting', 'bug', 'fairy'], resist: ['ghost', 'dark'], immune: ['psychic'] },
  fairy:    { weak: ['poison', 'steel'], resist: ['fighting', 'bug', 'dark'], immune: ['dragon'] },
};
export function effectiveness(attackType, defendType) {
  const attack = LEGACY_TYPES[attackType] || attackType;
  const defenders = (Array.isArray(defendType) ? defendType : [defendType])
    .map((type) => LEGACY_TYPES[type] || type);
  return defenders.reduce((multiplier, defendingType) => {
    const chart = TYPE_CHART[defendingType];
    if (!chart) return multiplier;
    if (chart.immune?.includes(attack)) return 0;
    if (chart.weak?.includes(attack)) return multiplier * 2;
    if (chart.resist?.includes(attack)) return multiplier * 0.5;
    return multiplier;
  }, 1);
}

export const MOVES = {
  Tackle: ['normal', 40, 100], Scratch: ['normal', 40, 100], 'Quick Attack': ['normal', 40, 100],
  Bite: ['dark', 60, 100], Headbutt: ['normal', 70, 100], Swift: ['normal', 60, 100],
  Leafage: ['leaf', 40, 100], 'Vine Whip': ['leaf', 45, 100], 'Razor Leaf': ['leaf', 55, 95],
  'Magical Leaf': ['leaf', 60, 100], 'Seed Bomb': ['leaf', 80, 100],
  Ember: ['ember', 40, 100], 'Fire Fang': ['ember', 65, 95], 'Flame Charge': ['ember', 50, 100],
  'Flame Burst': ['ember', 70, 100], Flamethrower: ['ember', 90, 100],
  'Water Gun': ['tide', 40, 100], 'Bubble Beam': ['tide', 65, 100], 'Aqua Jet': ['tide', 40, 100],
  'Water Pulse': ['tide', 60, 100], 'Aqua Tail': ['tide', 90, 90],
  'Thunder Shock': ['spark', 40, 100], Spark: ['spark', 65, 100], 'Thunder Fang': ['spark', 65, 95],
  'Electro Ball': ['spark', 65, 100], Discharge: ['spark', 80, 100],
  'Rock Throw': ['stone', 50, 90], 'Rock Tomb': ['stone', 60, 95], 'Rock Slide': ['stone', 75, 90],
  Bulldoze: ['stone', 60, 100],
  Gust: ['wind', 40, 100], 'Wing Attack': ['wind', 60, 100], 'Air Cutter': ['wind', 60, 95],
  'Air Slash': ['wind', 75, 95], Peck: ['wind', 35, 100],
  Confusion: ['mystic', 50, 100], Psybeam: ['mystic', 65, 100], Psychic: ['mystic', 90, 100],
  Psyshock: ['mystic', 80, 100],
  Return: ['normal', 75, 100], Slam: ['normal', 80, 75], 'Hyper Voice': ['normal', 90, 100],
  'Leaf Blade': ['leaf', 90, 100], 'Giga Drain': ['leaf', 75, 100], 'Energy Ball': ['leaf', 90, 100],
  'Fire Blast': ['ember', 110, 85], Overheat: ['ember', 130, 90],
  Surf: ['tide', 90, 100], 'Hydro Pump': ['tide', 110, 80],   'Ice Beam': ['ice', 90, 100],
  Thunderbolt: ['spark', 90, 100], Thunder: ['spark', 110, 70], 'Wild Charge': ['spark', 90, 100],
  Earthquake: ['stone', 100, 100], 'Stone Edge': ['stone', 100, 80],
  'Brave Bird': ['wind', 120, 100], 'Shadow Ball': ['mystic', 80, 100],
  'Solar Beam': ['leaf', 120, 100], 'Petal Dance': ['leaf', 90, 100],
  'Heat Wave': ['ember', 95, 90], Inferno: ['ember', 100, 50],
  Whirlpool: ['tide', 80, 85], 'Muddy Water': ['tide', 90, 85],
  'Zap Cannon': ['spark', 120, 50], 'Volt Switch': ['spark', 70, 100],
  'Power Gem': ['stone', 80, 100], 'Earth Power': ['stone', 90, 100],
  Hurricane: ['wind', 110, 70], 'Sky Attack': ['wind', 120, 90],
  'Future Sight': ['mystic', 100, 100], 'Moonblast': ['mystic', 95, 100],
  // Compat aliases from older builds
  Nibble: ['normal', 35, 100], 'Pounce Rush': ['normal', 60, 95],
  'Leaf Flick': ['leaf', 45, 100], 'Thorn Lash': ['leaf', 70, 90],
  'Ember Puff': ['ember', 45, 100], 'Cinder Roar': ['ember', 70, 90],
  'Splash Jet': ['tide', 45, 100], 'Tide Crash': ['tide', 70, 90],
  'Zap Tap': ['spark', 45, 100], 'Volt Coil': ['spark', 70, 90],
  'Pebble Toss': ['stone', 45, 95], 'Boulder Bop': ['stone', 70, 85],
  'Gust Slice': ['wind', 45, 100], 'Gale Dive': ['wind', 70, 90],
  'Glimmer Beam': ['mystic', 50, 100], 'Wish Pulse': ['mystic', 75, 90],
  'Low Kick': ['fighting', 50, 100], 'Brick Break': ['fighting', 75, 100],
  'Poison Sting': ['poison', 35, 100], 'Venoshock': ['poison', 65, 100],
  'Mud Shot': ['ground', 55, 95], Dig: ['ground', 80, 100],
  'Ice Shard': ['ice', 40, 100], 'Bug Bite': ['bug', 60, 100], 'Struggle Bug': ['bug', 50, 100],
  Astonish: ['ghost', 30, 100], 'Shadow Claw': ['ghost', 70, 100],
  'Dragon Breath': ['dragon', 60, 100], 'Dragon Claw': ['dragon', 80, 100],
  'Metal Claw': ['steel', 50, 95], 'Iron Head': ['steel', 80, 100],
  'Night Slash': ['dark', 70, 100], 'Dark Pulse': ['dark', 80, 100],
  'Fairy Wind': ['fairy', 40, 100], 'Dazzling Gleam': ['fairy', 80, 100],
};
for (const move of Object.values(MOVES)) move[0] = LEGACY_TYPES[move[0]] || move[0];
MOVES.Bulldoze[0] = 'ground';
MOVES['Earthquake'][0] = 'ground';
MOVES['Earth Power'][0] = 'ground';
MOVES['Ice Beam'][0] = 'ice';
MOVES['Shadow Ball'][0] = 'ghost';
MOVES.Moonblast[0] = 'fairy';
MOVES['Future Sight'][0] = 'psychic';

// name: [type, hp, atk, def, spd, ability, moves, dex]
// Naming: English roots + light Japanese cues (kusa/seed, kitsune fox, usagi rabbit, umi sea)
// Structure mirrors a real gen: three 3-stage starters, a few 2-stage lines, several singles.
const RAW = [
  // --- Three-stage lines ---
  // The current player-offered starters are Lizrout, Kangol and Bubbish;
  // these original lines remain available in the wider wild roster.
  ['Seedkit', 'leaf', 50, 49, 52, 45, 'Bloomguard', ['Tackle', 'Leafage', 'Razor Leaf', 'Leaf Blade'],
   'A seedling hound kit. Tiny kusa-sprouts on its back lean toward the warmest sun.'],
  ['Leafox', 'leaf', 62, 62, 60, 58, 'Bloomguard', ['Vine Whip', 'Razor Leaf', 'Magical Leaf', 'Seed Bomb'],
   'Seedkit after the forest claim. Its brushy tail fans leaf-scent to mark safe trails.'],
  ['Florion', 'leaf', 78, 82, 78, 65, 'Bloomguard', ['Leaf Blade', 'Giga Drain', 'Energy Ball', 'Solar Beam'],
   'A shrine-guard presence. Flower manes open only for trainers it trusts.'],

  ['Cinderp', 'ember', 46, 56, 44, 52, 'Hearthfire', ['Scratch', 'Ember', 'Flame Charge', 'Flamethrower'],
   'Born near kiln heat. Its twin-tip tail flares when it feels brave.'],
  ['Flamfox', 'ember', 60, 72, 52, 70, 'Hearthfire', ['Fire Fang', 'Flame Charge', 'Flame Burst', 'Flamethrower'],
   'A kitsune-like runner of cinders. Embers trail its paws without scorching grass.'],
  ['Blazion', 'ember', 78, 90, 68, 80, 'Hearthfire', ['Fire Fang', 'Heat Wave', 'Flamethrower', 'Fire Blast'],
   'Modeled after lion-dog guardians. Its mane is a living furnace kept gentle for friends.'],

  ['Ripplet', 'tide', 52, 48, 54, 44, 'Raincoat', ['Tackle', 'Water Gun', 'Aqua Jet', 'Surf'],
   'A pond pup with fin ears. It skims shallows without a splash — umi-soft and quiet.'],
  ['Wavepup', 'tide', 65, 60, 62, 55, 'Raincoat', ['Water Pulse', 'Aqua Jet', 'Bubble Beam', 'Surf'],
   'Ripplet grown bold. Its crest rises like a small swell before rain.'],
  ['Marinox', 'tide', 85, 78, 80, 62, 'Raincoat', ['Surf', 'Ice Beam', 'Aqua Tail', 'Hydro Pump'],
   'A sea-hound of the coasts. Sailors say following it leads to calm water.'],

  // --- Early route normals & light types ---
  ['Yapup', 'normal', 48, 50, 42, 58, 'Pluck', ['Tackle', 'Quick Attack', 'Bite', 'Headbutt'],
   'A trail mutt that collects shiny junk. First partner of many village kids.'],
  ['Trailhound', 'normal', 70, 72, 58, 70, 'Pluck', ['Bite', 'Headbutt', 'Return', 'Hyper Voice'],
   'Yapup that learned the long road. Its bark carries across whole meadows.'],
  ['Bunnet', 'normal', 45, 52, 40, 70, 'Pluck', ['Quick Attack', 'Headbutt', 'Return', 'Rock Tomb'],
   'Usagi-eared hopper. Thumps warn the whole warren when trainers pass.'],
  ['Pufflet', 'wind', 48, 42, 40, 62, 'Tailwind', ['Tackle', 'Gust', 'Quick Attack', 'Air Cutter'],
   'A soft fledgling. Nest-songs start at dawn over Route 1 fences.'],
  ['Skylit', 'wind', 68, 62, 55, 88, 'Tailwind', ['Air Cutter', 'Wing Attack', 'Air Slash', 'Brave Bird'],
   'Pufflet after the high winds. Clouds thin where its wings pass.'],

  // --- Mid routes ---
  ['Sparkit', 'spark', 40, 52, 38, 78, 'Static Fuzz', ['Quick Attack', 'Thunder Shock', 'Spark', 'Thunderbolt'],
   'Cheek pouches crackle at strange sounds. Common in dry grass north of town.'],
  ['Voltuff', 'spark', 62, 78, 55, 88, 'Static Fuzz', ['Spark', 'Thunder Fang', 'Volt Switch', 'Thunderbolt'],
   'Sparkit with a spiral horn that focuses static into a thin bolt.'],
  ['Rocklit', 'stone', 55, 48, 72, 28, 'Sturdy Shell', ['Tackle', 'Rock Throw', 'Rock Tomb', 'Bulldoze'],
   'Disguises as a river stone until crystal plates catch the light.'],
  ['Cragmite', 'stone', 78, 82, 88, 35, 'Sturdy Shell', ['Rock Tomb', 'Bulldoze', 'Earthquake', 'Stone Edge'],
   'Rocklit that tunnelled under old shrines. Jaws crush crystal cleanly.'],
  ['Mossit', 'leaf', 60, 48, 62, 32, 'Bloomguard', ['Tackle', 'Leafage', 'Giga Drain', 'Energy Ball'],
   'A cap of living moss gathers dew. Patterns shift as it grows.'],
  ['Glimmit', 'mystic', 44, 55, 42, 68, 'Starlit', ['Quick Attack', 'Confusion', 'Psybeam', 'Shadow Ball'],
   'Star-whiskers brighten near ruins and Wishbit stones.'],
  ['Astrin', 'mystic', 68, 78, 60, 85, 'Starlit', ['Psybeam', 'Shadow Ball', 'Moonblast', 'Psychic'],
   'Glimmit that walked a Wishbit path. Tail-runes glow when it is calm.'],

  // --- Ombra Woods / late ---
  ['Mothcinder', 'ember', 45, 58, 40, 72, 'Hearthfire', ['Scratch', 'Ember', 'Gust', 'Flame Burst'],
   'Four wings like warm coals. Dusk signals flash from glowing spots.'],
  ['Pyrewing', 'ember', 62, 85, 52, 90, 'Hearthfire', ['Wing Attack', 'Heat Wave', 'Flamethrower', 'Fire Blast'],
   'Mothcinder fully kindled. Night flights look like a second sunset.'],
  ['Blobble', 'tide', 70, 42, 55, 35, 'Raincoat', ['Tackle', 'Water Gun', 'Bubble Beam', 'Hydro Pump'],
   'Drifts above still ponds. Stores cool water in a clear crown.'],
  ['Floatide', 'tide', 95, 58, 72, 48, 'Raincoat', ['Bubble Beam', 'Surf', 'Muddy Water', 'Hydro Pump'],
   'Blobble with a rain-holding membrane. Villages once used it in droughts.'],
  ['Bramblet', 'leaf', 58, 55, 68, 40, 'Bloomguard', ['Tackle', 'Vine Whip', 'Razor Leaf', 'Seed Bomb'],
   'Rolls into a green ball. Thorns soften after rain, sharpen in sun.'],
  ['Thornox', 'leaf', 80, 82, 90, 48, 'Bloomguard', ['Seed Bomb', 'Leaf Blade', 'Giga Drain', 'Solar Beam'],
   'Bramblet armor fully set. Shields smaller forest partners without a sound.'],
  ['Hushowl', 'mystic', 62, 60, 55, 52, 'Starlit', ['Gust', 'Confusion', 'Air Slash', 'Psychic'],
   'Silent canopy guardian. Wings muffle every glide between trunks.'],
  ['Kilnkit', 'ember', 50, 58, 50, 55, 'Hearthfire', ['Scratch', 'Ember', 'Fire Fang', 'Fire Blast'],
   'A kitten born in a potter\'s kiln. Prefers warm stone floors.'],
  ['Ripfin', 'tide', 50, 58, 45, 68, 'Raincoat', ['Quick Attack', 'Water Gun', 'Ice Beam', 'Surf'],
   'Fan-tailed river fish. Leaps waterfalls toward quiet pools.'],
  ['Breezel', 'wind', 45, 52, 40, 75, 'Tailwind', ['Quick Attack', 'Gust', 'Wing Attack', 'Air Slash'],
   'Long-bodied wind runner. Tail-fins cut turns midair.'],
  ['Wispurr', 'mystic', 55, 65, 50, 72, 'Starlit', ['Confusion', 'Psybeam', 'Shadow Ball', 'Psychic'],
   'Wishbit light given form as a spirit cat. Stardust trails its tail.'],
  ['Starfox', 'mystic', 70, 85, 65, 95, 'Starlit', ['Psybeam', 'Moonblast', 'Shadow Ball', 'Future Sight'],
   'Rare ridge guardian. Eyes reflect constellations not yet risen.'],

  // --- Team Meridian constructs ---
  ['Gearbit', 'spark', 55, 55, 65, 45, 'Static Fuzz', ['Tackle', 'Thunder Shock', 'Spark', 'Discharge'],
   'Beetle with a gear-shell. Meridian probes harvest its steady charge.'],
  ['Latticebot', 'spark', 72, 75, 72, 50, 'Sturdy Shell', ['Thunder Shock', 'Bite', 'Rock Tomb', 'Discharge'],
   'Assembled from lattice scrap. Chest light maps residual Wishbit energy.'],
  ['Tuskvolt', 'spark', 68, 72, 62, 55, 'Static Fuzz', ['Tackle', 'Thunder Shock', 'Thunder Fang', 'Wild Charge'],
   'Boar that stores static in its tusks. They glow just before dusk.'],
  ['Brackibud', 'bug', 48, 52, 48, 58, 'Sporecoat', ['Bug Bite', 'Poison Sting', 'Struggle Bug', 'Astonish'],
   'A tiny marsh beetle that hides beneath curled leaves; its spotted shell gives off a faint herbal scent.', 'poison'],
  ['Puglow', 'fighting', 58, 68, 54, 60, 'Steadfast', ['Tackle', 'Low Kick', 'Brick Break', 'Headbutt'],
   'A broad-pawed trail guardian that practices careful, rhythmic footwork beside mountain paths.'],
  ['Glacub', 'ice', 52, 55, 60, 48, 'Snow Veil', ['Ice Shard', 'Ice Beam', 'Bite', 'Water Gun'],
   'A frost-coated creek cub that gathers tiny snowflakes on the soft fur around its ears.', 'water'],
  ['Hauntide', 'ghost', 56, 58, 65, 72, 'Driftveil', ['Astonish', 'Shadow Ball', 'Water Pulse', 'Bite'],
   'A quiet lantern spirit said to guide lost hikers back toward the sound of running water.', 'water'],
  ['Duskrowl', 'dark', 64, 72, 60, 82, 'Keen Eye', ['Bite', 'Night Slash', 'Gust', 'Air Slash'],
   'An observant dusk bird that watches over its flock from high forest branches.', 'flying'],
  ['Ferrivine', 'steel', 68, 70, 88, 42, 'Sturdy Shell', ['Metal Claw', 'Iron Head', 'Vine Whip', 'Seed Bomb'],
   'A patient ironwood creature whose flexible steel bark bends with the wind instead of breaking.', 'grass'],
  ['Drakindle', 'dragon', 60, 76, 62, 70, 'Hearthfire', ['Dragon Breath', 'Dragon Claw', 'Ember', 'Fire Fang'],
   'A young ridge dragon that warms its crystal horns over sunlit stones.', 'fire'],
  ['Dunemole', 'ground', 72, 66, 88, 38, 'Sand Veil', ['Mud Shot', 'Dig', 'Rock Throw', 'Bulldoze'],
   'A burrowing den-builder that shapes safe underground paths for smaller Pocketmals.', 'rock'],
  ['Faefern', 'fairy', 58, 54, 64, 78, 'Bloomguard', ['Fairy Wind', 'Dazzling Gleam', 'Magical Leaf', 'Moonblast'],
   'A gentle fern sprite whose bright fronds shimmer when its woodland neighbors feel safe.', 'grass'],
  ['Grainper', 'bug', 43, 45, 45, 62, 'Sporecoat', ['Tackle', 'Bug Bite', 'Leafage', 'Struggle Bug'],
   'A tiny forest bug with sprout-tipped feelers and leaflike forelimbs. It gathers dew beneath its wings.', 'grass'],
  ['Wheafield', 'bug', 70, 65, 66, 55, 'Bloomguard', ['Bug Bite', 'Razor Leaf', 'Seed Bomb', 'Struggle Bug'],
   'Its tall leafy mantle shelters the small insects that gather around it in the forest.', 'grass'],
  ['Rascoon', 'normal', 48, 50, 45, 68, 'Pluck', ['Tackle', 'Quick Attack', 'Bite', 'Headbutt'],
   'A curious raccoon that stores berries in its striped tail and checks every dropped trinket with both paws.'],
  ['Racrash', 'normal', 78, 82, 66, 82, 'Keen Eye', ['Bite', 'Night Slash', 'Headbutt', 'Return'],
   'When danger nears, it plants its feet and guards its denmates behind a thick, banded tail.', 'dark'],
  ['Jayble', 'normal', 40, 43, 38, 64, 'Tailwind', ['Peck', 'Gust', 'Quick Attack', 'Wing Attack'],
   'A bold fledgling jay that raises its crest whenever it spots a new path.', 'flying'],
  ['Jayquill', 'water', 60, 61, 57, 79, 'Raincoat', ['Peck', 'Water Gun', 'Wing Attack', 'Water Pulse'],
   'Its bright quills fan wide to show its flock the safest current to follow.', 'flying'],
  ['Jaystream', 'water', 80, 84, 75, 102, 'Raincoat', ['Wing Attack', 'Water Pulse', 'Air Slash', 'Brave Bird'],
   'It rides swift currents with long tailfeathers spread like a rudder.', 'flying'],
  ['Titone', 'rock', 55, 55, 78, 32, 'Sturdy Shell', ['Tackle', 'Rock Throw', 'Rock Tomb', 'Bulldoze'],
   'It tests each ledge with sturdy claws before settling its rough stone crest against the rock.'],
  ['Rockage', 'rock', 82, 85, 110, 40, 'Sturdy Shell', ['Rock Throw', 'Rock Tomb', 'Earthquake', 'Stone Edge'],
   'Layered plates make its broad silhouette look like a moving cliff face. It guards high caves.'],

  ['Kangol', 'fire', 50, 50, 46, 54, 'Hearthfire', ['Scratch', 'Ember', 'Quick Attack', 'Flame Charge'],
   'A bright-eyed joey with long ears and a warm, ember-lit pouch. It bounds after anything that catches its curiosity.'],
  ['Flareroo', 'fire', 66, 70, 58, 76, 'Hearthfire', ['Ember', 'Fire Fang', 'Flame Charge', 'Brick Break'],
   'Its flame-shaped ears rise as it squares up. A strong tail keeps its quick sparring hops balanced.'],
  ['Flaresupial', 'fire', 84, 96, 76, 100, 'Hearthfire', ['Fire Fang', 'Flamethrower', 'Brick Break', 'Heat Wave'],
   'A powerful kangaroo Pocketmal that guards its friends with fiery kicks and a steady, protective stance.', 'fighting'],
  ['Bubbish', 'water', 52, 46, 54, 46, 'Raincoat', ['Tackle', 'Water Gun', 'Bubble Beam', 'Confusion'],
   'A tiny water spirit with a curling crest and soft, cloudlike frills. It gathers bubbles when it feels safe.'],
  ['Foamish', 'water', 68, 60, 72, 61, 'Raincoat', ['Water Gun', 'Water Pulse', 'Psybeam', 'Aqua Jet'],
   'Its foamy mantle ripples as it glides. It likes to drift beside trainers and copy their gestures.'],
  ['Jelluburst', 'water', 86, 76, 86, 86, 'Raincoat', ['Water Pulse', 'Psychic', 'Surf', 'Hydro Pump'],
   'A calm, towering jelly spirit whose flowing tendrils shimmer with a strange, thoughtful light.', 'psychic'],
  ['Lizrout', 'grass', 52, 54, 58, 44, 'Bloomguard', ['Tackle', 'Leafage', 'Vine Whip', 'Bite'],
   'A small, alert reptile with a leafy tail and sturdy claws. It loves basking beneath broad forest leaves.'],
  ['Thornko', 'grass', 68, 72, 77, 52, 'Bloomguard', ['Leafage', 'Vine Whip', 'Razor Leaf', 'Headbutt'],
   'Thorny growths guard its head and tail. It stands its ground when smaller forest Pocketmals need help.'],
  ['Branack', 'grass', 85, 96, 110, 48, 'Bloomguard', ['Seed Bomb', 'Rock Throw', 'Bulldoze', 'Stone Edge'],
   'A broad, rock-armored reptile with a heavy, ridged tail. It rests among stone outcrops and roots.', 'rock'],
  ['Lovlittle', 'fairy', 48, 42, 48, 72, 'Bloomguard', ['Fairy Wind', 'Confusion', 'Dazzling Gleam', 'Magical Leaf'],
   'A gentle fairy with a heart-shaped ruff and bright, affectionate eyes. It often appears near old wishing stones.', 'normal'],
  ['Malittle', 'dark', 48, 52, 48, 72, 'Starlit', ['Astonish', 'Bite', 'Shadow Ball', 'Night Slash'],
   'A mischievous shadow spirit with a jagged silhouette and a shining chest jewel. It is Lovlittle’s counterpart.', 'ghost'],
];



const DEX_DESCRIPTIONS = Object.freeze({
  "Seedkit": "Seedkit naps in sunny clearings with its paws tucked beneath its leafy back. The tiny sprouts on its coat slowly turn to follow the warmest patch of light.",
  "Leafox": "Leafox marks familiar paths by brushing its broad tail against low branches. Other forest Pocketmals recognise the fresh green scent and follow it home.",
  "Florion": "Florion watches over quiet groves where rare plants grow. Its flowered mane opens in full only when the Pokémon feels safe beside its trusted friends.",
  "Cinderp": "Cinderp curls up beside warm stones after sunset. When it becomes excited, the twin flames at the end of its tail brighten and dance in quick little bursts.",
  "Flamfox": "Flamfox races across the edges of old lava fields without leaving scorch marks. It can change direction in a blink by flicking its flame-tipped tail.",
  "Blazion": "Blazion's thick mane stores heat like a glowing hearth. Despite its powerful flames, it carefully lowers its temperature when smaller Pokémon gather near it.",
  "Ripplet": "Ripplet paddles through shallow ponds with its fin-shaped ears held high. It can sense tiny changes in the water and often finds hidden springs first.",
  "Wavepup": "Wavepup rides the first ripple of an approaching rain shower. Its crest rises whenever it senses a change in the wind above the water.",
  "Marinox": "Marinox guides lost boats toward sheltered coves by swimming just ahead of them. Its broad tail keeps the surrounding water calm even in rough weather.",
  "Yapup": "Yapup collects buttons, polished pebbles, and other small treasures along village paths. It remembers exactly where each find is buried.",
  "Trailhound": "Trailhound can follow a familiar scent across an entire meadow. Its clear, ringing bark helps travelling groups stay together when fog covers the road.",
  "Bunnet": "Bunnet thumps the ground with its hind feet to warn nearby Pokémon of danger. The rhythm changes depending on whether the warning is playful or serious.",
  "Pufflet": "Pufflet practises short flights from fence posts at sunrise. Its gentle calls help young birds find their way back to the nest.",
  "Skylit": "Skylit circles above mountain passes and searches for safe routes through the clouds. The air currents around its wings become smooth and warm as it flies.",
  "Sparkit": "Sparkit stores static electricity in its cheek pouches. A sudden sound makes its fur stand up, sending tiny sparks skipping through dry grass.",
  "Voltuff": "Voltuff's spiral horn gathers loose static and releases it in a focused flash. It often charges the horn by running along ridgelines before a storm.",
  "Rocklit": "Rocklit stays perfectly still among river stones until sunlight catches the crystals on its back. Its rough shell makes it difficult to distinguish from the riverbed.",
  "Cragmite": "Cragmite digs winding tunnels beneath ancient shrines. Its strong jaws break crystal deposits into smooth pieces that it leaves near its den.",
  "Mossit": "Mossit grows a soft layer of living moss that gathers dew overnight. Each morning it shakes the water from its cap, leaving tiny droplets for forest insects.",
  "Glimmit": "Glimmit's whiskers shine when it approaches old ruins or Wishbit stones. It follows faint lights that are invisible to most other Pocketmals.",
  "Astrin": "Astrin traces glowing patterns in the air with its tail. The markings fade at dawn, but they always lead back to places where Wishbit energy is strong.",
  "Mothcinder": "Mothcinder's wings glow like banked embers after dusk. It flashes the spots on its wings in repeating patterns to communicate with others across the woods.",
  "Pyrewing": "Pyrewing glides above the forest canopy on warm evening air. From far away, its glowing wings look like a bright ribbon moving across the twilight sky.",
  "Blobble": "Blobble drifts just above still ponds and stores cool water inside its clear crown. When the air becomes dry, it releases a fine mist over nearby plants.",
  "Floatide": "Floatide carries a thin membrane that gathers moisture from passing clouds. Long ago, small villages watched its movements to know when rain was near.",
  "Bramblet": "Bramblet curls into a round, thorn-covered shape when startled. Rain softens the points along its back, while bright sunshine makes them firm and sharp.",
  "Thornox": "Thornox shelters smaller forest Pokémon beneath its sturdy thorned coat. It rarely moves from a grove once its neighbours have begun to rely on it.",
  "Hushowl": "Hushowl flies between branches without disturbing the leaves. Its broad feathers absorb sound, allowing it to watch over the forest in complete quiet.",
  "Kilnkit": "Kilnkit prefers warm rooftops and sunlit pottery shelves. The small flames along its paws brighten whenever it finds a place that feels like home.",
  "Ripfin": "Ripfin swims upstream with powerful strokes of its fan-shaped tail. It leaps over waterfalls to reach quiet pools where the water is especially clear.",
  "Breezel": "Breezel changes direction in midair by tilting the fins along its tail. It enjoys racing gusts of wind along open hillsides.",
  "Wispurr": "Wispurr is said to have appeared where a Wishbit's light touched the forest floor. Its softly glowing tail leaves a trail that fades like drifting stardust.",
  "Starfox": "Starfox watches the night sky from the highest ridges in Mellora. The patterns reflected in its eyes are said to change before a new constellation appears.",
  "Gearbit": "Gearbit's shell turns steadily as it gathers energy from the air. Team Meridian once tried to measure its unusual charge, but the little beetle never stays still.",
  "Latticebot": "Latticebot's chest light maps traces of energy left behind by old machines. Its careful steps and sturdy frame make it a reliable guardian of abandoned sites.",
  "Tuskvolt": "Tuskvolt stores static electricity in the ridges of its tusks. The pale glow becomes brighter as evening approaches, especially before a thunderstorm.",
  "Brackibud": "Brackibud hides beneath curled marsh leaves during the hottest part of the day. Its spotted shell carries a fresh herbal scent that helps it blend into wet plants.",
  "Puglow": "Puglow trains beside mountain paths, repeating the same balanced steps until each movement is quiet and precise. It welcomes travellers who show patience.",
  "Glacub": "Glacub gathers snowflakes on the soft fur around its ears. It rolls through fresh powder until its tracks form winding patterns around frozen ponds.",
  "Hauntide": "Hauntide carries a small lantern-like glow through misty riverside paths. Hikers who lose their way sometimes spot its light leading toward the sound of running water.",
  "Duskrowl": "Duskrowl keeps watch from the highest branches while its flock settles below. It can spot movement between distant trees long before the others notice.",
  "Ferrivine": "Ferrivine's ironwood bark bends with strong winds instead of snapping. New leaves emerge between its steel-like branches after the first spring rain.",
  "Drakindle": "Drakindle warms its crystal horns on sunlit stones before setting out. The crystals hold a gentle glow long after the evening air turns cold.",
  "Dunemole": "Dunemole builds underground paths that connect its neighbours' burrows. Its broad paws pack loose soil into firm walls that keep the tunnels from collapsing.",
  "Faefern": "Faefern's bright fronds shimmer when nearby forest Pokémon feel safe. It often settles in small clearings where new plants are beginning to grow.",
  "Grainper": "Grainper gathers dew beneath its delicate wings before the morning sun dries the grass. Its sprout-tipped feelers help it find tender leaves to eat.",
  "Wheafield": "Wheafield spreads its leafy mantle over small insects during heavy rain. The tiny creatures it shelters help keep the surrounding plants healthy.",
  "Rascoon": "Rascoon stores berries and shiny trinkets in the thick fur of its striped tail. It checks every new object carefully before deciding where to hide it.",
  "Racrash": "Racrash plants its feet firmly when danger approaches. Its thick banded tail forms a barrier behind which younger members of its group can hide.",
  "Jayble": "Jayble raises its bright crest whenever it notices a path it has not explored. It remembers new routes after seeing them only once.",
  "Jayquill": "Jayquill fans its colourful quills to signal changes in the river current. Other birds follow its movements when they travel over wide stretches of water.",
  "Jaystream": "Jaystream spreads its long tailfeathers like a rudder and rides swift currents with remarkable control. It can travel far without needing to land.",
  "Titone": "Titone tests each ledge with its sturdy claws before climbing higher. Its rough stone crest helps it blend into the cliffs where it rests.",
  "Rockage": "Rockage's layered plates create the outline of a moving cliff face. It settles near high caves and keeps watch over the narrow paths leading inside.",
  "Kangol": "Kangol carries a warm glow inside its pouch and bounds toward anything that catches its eye. It is brave, curious, and always eager to be the first to explore.",
  "Flareroo": "Flareroo's flame-shaped ears rise whenever it prepares to spar. Its powerful tail keeps each quick hop balanced, even on uneven ground.",
  "Flaresupial": "Flaresupial guards its friends with strong, fiery kicks. Its pouch stays warm enough to shelter small Pocketmals during chilly evenings.",
  "Bubbish": "Bubbish gathers little bubbles inside its curling crest when it feels safe. The bubbles drift around it like a soft cloud and pop with a quiet chime.",
  "Foamish": "Foamish's foamy mantle ripples as it glides beside the shore. It likes to copy a trainer's gestures and often forms tiny bubbles in response.",
  "Jelluburst": "Jelluburst drifts through deep water with long, shimmering tendrils. Its calm movements create gentle lights that can be seen from the surface at night.",
  "Lizrout": "Lizrout basks beneath broad forest leaves and watches every movement nearby. Its leafy tail helps it balance while climbing over roots and stones.",
  "Thornko": "Thornko's thorny growths protect its head and tail. It stands between danger and smaller forest Pokémon without waiting to be asked.",
  "Branack": "Branack's broad, rock-armoured body blends into old stone outcrops. Roots often grow around its resting place, making it look like part of the hillside.",
  "Lovlittle": "Lovlittle appears near old wishing stones and leaves a faint sparkle on their surface. It is drawn to kind voices and often stays close to gentle companions.",
  "Malittle": "Malittle slips between patches of shadow with its chest jewel glowing softly. It enjoys harmless pranks and often watches Lovlittle from a safe distance."
});

export const MALS = {};
RAW.forEach((r, i) => {
  const type = LEGACY_TYPES[r[1]] || r[1];
  const secondaryType = LEGACY_TYPES[r[9]] || r[9];
  MALS[r[0]] = {
    id: i + 1, name: r[0], type, types: secondaryType ? [type, secondaryType] : [type],
    hp: r[2], atk: r[3], def: r[4], spd: r[5], ability: r[6], moves: r[7], dex: DEX_DESCRIPTIONS[r[0]] || r[8],
  };
});
export const MAL_LIST = RAW.map((r) => r[0]);

// Old save names -> current species (so older parties still load)
export const NAME_ALIASES = {
  Spriglet: 'Seedkit', Brambark: 'Florion', Embercub: 'Cinderp', Flarecub: 'Blazion',
  Puddlepup: 'Ripplet', Tideruff: 'Marinox', Scampup: 'Yapup', Burrabbit: 'Bunnet',
  Puffwing: 'Pufflet', Zappip: 'Sparkit', Pebblit: 'Rocklit', Thistlehog: 'Bramblet',
  Cindermoth: 'Mothcinder', Bubbloat: 'Blobble', Voltusk: 'Tuskvolt', Cragmole: 'Cragmite',
  Glimmouse: 'Glimmit', Mosscap: 'Mossit', Ripplefin: 'Ripfin', Gearbug: 'Gearbit',
  Tinkbot: 'Latticebot', Thornback: 'Thornox', Emberwing: 'Pyrewing', Sparkhorn: 'Voltuff',
  Glintail: 'Astrin', Nimbus: 'Skylit', Stonemaw: 'Cragmite', 'Starlit Fox': 'Starfox',
  Leafox: 'Leafox', Wavepup: 'Wavepup', Flamfox: 'Flamfox', Trailhound: 'Trailhound',
};

// The three offered starter lines are 3-stage; legacy starter families remain for existing saves.
export const EVOLUTIONS = {
  Seedkit: { level: 16, to: 'Leafox' },
  Leafox: { level: 32, to: 'Florion', from: 'Seedkit' },
  Florion: { from: 'Leafox' },
  Cinderp: { level: 16, to: 'Flamfox' },
  Flamfox: { level: 32, to: 'Blazion', from: 'Cinderp' },
  Blazion: { from: 'Flamfox' },
  Ripplet: { level: 16, to: 'Wavepup' },
  Wavepup: { level: 32, to: 'Marinox', from: 'Ripplet' },
  Marinox: { from: 'Wavepup' },
  Yapup: { level: 18, to: 'Trailhound' },
  Trailhound: { from: 'Yapup' },
  Pufflet: { level: 18, to: 'Skylit' },
  Skylit: { from: 'Pufflet' },
  Sparkit: { level: 20, to: 'Voltuff' },
  Voltuff: { from: 'Sparkit' },
  Rocklit: { level: 22, to: 'Cragmite' },
  Cragmite: { from: 'Rocklit' },
  Glimmit: { level: 22, to: 'Astrin' },
  Astrin: { from: 'Glimmit' },
  Mothcinder: { level: 24, to: 'Pyrewing' },
  Pyrewing: { from: 'Mothcinder' },
  Blobble: { level: 22, to: 'Floatide' },
  Floatide: { from: 'Blobble' },
  Bramblet: { level: 22, to: 'Thornox' },
  Thornox: { from: 'Bramblet' },
  Grainper: { level: 18, to: 'Wheafield' },
  Wheafield: { from: 'Grainper' },
  Rascoon: { level: 18, to: 'Racrash' },
  Racrash: { from: 'Rascoon' },
  Jayble: { level: 18, to: 'Jayquill' },
  Jayquill: { level: 32, to: 'Jaystream', from: 'Jayble' },
  Jaystream: { from: 'Jayquill' },
  Titone: { level: 24, to: 'Rockage' },
  Rockage: { from: 'Titone' },
  Kangol: { level: 16, to: 'Flareroo' },
  Flareroo: { level: 32, to: 'Flaresupial', from: 'Kangol' },
  Flaresupial: { from: 'Flareroo' },
  Bubbish: { level: 16, to: 'Foamish' },
  Foamish: { level: 32, to: 'Jelluburst', from: 'Bubbish' },
  Jelluburst: { from: 'Foamish' },
  Lizrout: { level: 16, to: 'Thornko' },
  Thornko: { level: 32, to: 'Branack', from: 'Lizrout' },
  Branack: { from: 'Thornko' },
};

export const ITEMS = {
  Malball: { price: 200, desc: 'Catches wild Pocketmals.' },
  'Great Malball': { price: 600, desc: 'Better catch rate.' },
  Potion: { price: 300, desc: 'Restores 25 HP.' },
  'Super Potion': { price: 700, desc: 'Restores 60 HP.' },
  'Hyper Potion': { price: 1200, desc: 'Restores 120 HP.' },
  Berry: { price: 150, desc: 'A small, sweet 15 HP treat.' },
  Repel: { price: 350, desc: 'Keeps most wild Pocketmals away for 100 steps.' },
  Revive: { price: 900, desc: 'Restores a fainted Pocketmal to half HP.' },
  'Escape Rope': { price: 550, desc: 'Returns you to Covo Town.' },
};

// Technical Machines — teach a move (one use, like early gens)
export const TMS = {
  'TM01 Return': { move: 'Return', price: 1500, desc: 'Teaches Return. Stronger with friendship of the road.' },
  'TM02 Flamethrower': { move: 'Flamethrower', price: 3000, desc: 'Teaches Flamethrower.' },
  'TM03 Surf': { move: 'Surf', price: 3000, desc: 'Teaches Surf.' },
  'TM04 Thunderbolt': { move: 'Thunderbolt', price: 3000, desc: 'Teaches Thunderbolt.' },
  'TM05 Psychic': { move: 'Psychic', price: 3000, desc: 'Teaches Psychic.' },
  'TM06 Earthquake': { move: 'Earthquake', price: 3500, desc: 'Teaches Earthquake.' },
  'TM07 Leaf Blade': { move: 'Leaf Blade', price: 3000, desc: 'Teaches Leaf Blade.' },
  'TM08 Shadow Ball': { move: 'Shadow Ball', price: 2800, desc: 'Teaches Shadow Ball.' },
};

export const MAPS = {
  pocketown: {
    name: 'Covo Town', grass: ['Yapup', 'Bunnet', 'Pufflet'], lv: [2, 4],
    rows: ["TTTTTTTTT##TTTTTTTTTTTTTTTTTTT","T........##..................T","T.HHHHH..##..LLLLL....HHHHH..T","T.HHDHH..##..LLDLL....HHHHH..T","T........##...........HHDHH..T","T############################T","T....P...##.....P...#........T","T.CCCCC..##..SSSSS..#........T","T.CCDCC..##..SSDSS..#.HHHHH..T","T........##.........#.HHHHH..T","T#####################HHDHH##T","TTT......##.YYYYYYY.#......TTT","TTTGGG...##.YYYEYYY.#R.....TTT","TTTGGG...##..P......#.FFFFFFFT","T############################T","TTT......##.....P...#.FGGFWWFT","TTTWW.FTT##TTT..FF..#.FFFFWWFT","TTT...FTT####################T","T........##.........#.TTTTTTTT","TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT"],
    exits: { up: ['route1', 18] },
  },
  route1: {
    name: 'Route 1', grass: ['Yapup', 'Yapup', 'Bunnet', 'Bunnet', 'Pufflet', 'Jayble', 'Grainper'], lv: [2, 5],
    // A broad, winding first route with tree groves, side clearings, ponds and varied grass.
    rows: [
      'TTTTTTTTTTTTT.###TTTTTTTTTTTTT',
      'TT............###...........TT',
      'TT............###...........TT',
      'TT............###...........TT',
      'TT...TTT.FFF.####.GGG.......TT',
      'TT.GGTTT.FFF#####.GGG..TTTT.TT',
      'TT.GGTTT...#####.......TTTT.TT',
      'TT.GGG....#####.....B..TTTT.TT',
      'TT.GGGWW.#####.........TTTT.TT',
      'TT...WWW.####.........GGGG..TT',
      'TT...WWW.####.....TT..GGGG..TT',
      'TT........####....TT..GGGGW.TT',
      'TT...TTT..#####.........WWW.TT',
      'TT...TTT...#####........WWW.TT',
      'TT...TTT.B..#####.FFF...TTT.TT',
      'TT...TTT.....#####FFF...TTT.TT',
      'TT..GGGG......#####.....TTT.TT',
      'TT..GGGG.......#####........TT',
      'TT..GGGGFF......#####.GGGG..TT',
      'TT..GGGGFF.......####.GGGG..TT',
      'TT..B............####.GGGG..TT',
      'TT.....TTT......#####.GGGG..TT',
      'TT.....TTT.....#####........TT',
      'TT.....TTTG...#####....TTTT.TT',
      'TT......GGG..#####.....TTTT.TT',
      'TT..TT.......####..FF..TTTT.TT',
      'TT..TT.......###............TT',
      'TTTTTTTTTTTTT###.TTTTTTTTTTTTT'
    ],
    exits: { up: ['sunmeadow', 18], down: ['pocketown', 1] },
  },
  sunmeadow: {
    name: 'Solara City', grass: ['Yapup', 'Bunnet', 'Pufflet', 'Sparkit', 'Rocklit', 'Breezel', 'Glimmit', 'Rascoon', 'Titone', 'Jayquill'], lv: [5, 9],
    rows: ["TTTTTTTT##TTTTTTTTTTTTTTTTTTTTTT","T.......##.....................T","T.CCCCC.##...SSSSS.....HHHHHH..T","T.CCCCC.##...SSSSS.....HHHHHH..T","T.CCCCC.##...SSSSS.....HHDHHH..T","T.CCDCC.##...SSDSS............TT","T##############################T","TTT.....##............#.FFFFFF.T","T...P...##.......P....#.FFFFFF.T","T.HHHHH.##.HHHHHYYYYYY#.FFWWWF.T","T.HHHHH.##.HHHHHYYYYYY#.FFWWWF.T","T.HHHHH.##.HHHHHYYYYYY#.FFFFFF.T","T.HDHHH.##.HHHDHEYYYYY#.FGGFGG.T","T##############################T","T.......##.......P....#........T","TFFFGG.T##T...........#.HHHHHH.T","TFFFGG.T##T.FF........#.HGGGGF.T","T.......##..FF........#.HGGDGF.T","T##############################T","TT...WW.##............#T.......T","TT...WW.##............#T.......T","TT......#######################T","T.......##...............P.....T","TTTTTTTT##TTTTTTTTTTTTTTTTTTTTTT"],
    exits: { up: ['whisperwood', 18], down: ['route1', 1] },
  },
  whisperwood: {
    name: 'Ombra Woods', grass: ['Mossit', 'Glimmit', 'Mothcinder', 'Blobble', 'Breezel', 'Cragmite', 'Kilnkit', 'Ripfin', 'Gearbit', 'Tuskvolt', 'Hushowl', 'Bramblet', 'Brackibud', 'Puglow', 'Grainper', 'Wheafield', 'Rascoon', 'Racrash', 'Jayquill', 'Titone', 'Rockage'], lv: [7, 12],
    // Redesigned as a connected woodland route: a winding central trail, side clearings,
    // a pond loop, old stone ruins, and a narrow Team Meridian approach.
    rows: ["TTTTTTTTTTTTT......TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT","TTTTTTTTTTTTTTT#####TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT","TTTTTTTTTTTTTTT######.TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT","TTTTTTTTTTTTTT..######...TTTTTTTTTTTTTTTTTTTTTTTTTTT","TTTTTTTTTTTTTT...######...TTTTTTTTTTTTTTTTTTTTTTTTTT","TTTTTTTTTTTT..T...######G..TTTTTTTTTTTTTTTTTTTTTTTTT","TTTTTTTTTT.....T...#F####...TTTTTTTTTTTTTTTTTTTTTTTT","TTTTTTTTT.......T...####.#..TTTTTTTTTTTTTTTTTTTTTTTT","TTTTTTTTT........T........#.KKKTTTTTTTTTTTTTTTTTTTTT","TTTTTTTTTT........T........#...TTTTTTTTTTTTTTTTTTTTT","TTTTTTTT..T.R......T........#..TTTTTTTTTTTTTTTTTTTTT","TTTTTT.....T....#..GT........T..TTTTTTTTTTTTTTTTTTTT","TTTTT.G.....T.####...T..F.....T..TTTTTTTTTTTTTTTTTTT","TTTTT.....G..T.####...##...#...T..BTTTTT#TTTTTTTTTTT","TTTT.T........TT####.######.....T.TTTTT###TTTTTTTTTT","TTTT..F........TT#########.......TTTTT...G..TTTTTTTT","TTTTT..#....G.TTT.#######T.F......TGT..WWWW.GTTTTTTT","TTTTTT..#....TTTTT######..T.......TTT.WWWWWW.TTTTTTT","TTTTTTT#.#FTTTTTT######....TG....TTT#.WWWWWW.TTTTTTT","TTTTTTT###TTTTT..#####......T...TTTF#GWWWWWW.TTTTTTT","TTTTTTTG..TTFT...######.....RT.FT####.WWWWWWGTTTTTTT","TTTTT.......TT....######......#######..WWWWG.TTTTTTT","TTTTT........T.....#####..#######G##TTG...F.TTTTTTTT","TTTT.T........T....##############TTTTTTTTTTTTTTTTTTT","TTTT..T.....G..T....##########..TTTTTTTTTTTTTTTTTTTT","TTTTTKKK....T...T..########.....TTTTTTTTTTTTTTTTTTTT","TTTTTTT.#.##T....T..######T.....TTTTTTTTTTTTTTTTTTTT","TTTTTTTTT###.....GB.######.T...TKKKTTTTTTTTTTTTTTTTT","TTTTTTTTTT#KKKK....######...T..TTTTTTTTTTTTTTTTTTTTT","TTTTTTTTTT#K..K....F####.....TGTTTTTTTTTTTTTTTTTTTTT","TTTTTTTTT..KKKK..#######....TTTTTTTTTTTTTTTTTTTTTTTT","TTTTTTTTT....#....#####...TTTTTTTTTTTTTTTTTTTTTTTTTT","TTTTTTTTT.....#...#####T..TTTTTTTTTTTTTTTTTTTTTTTTTT","TTTTTTTTT......#..####..T.TTTTTTTTTTTTTTTTTTTTTTTTTT","TTTTTTTTT.......#####....TTTTTTTTTTTTTTTTTTTTTTTTTTT","TTTTKKTTT###R..F####.....TTTTTTTTTTTTTTTTTTTTTTTTTTT","TTTTTTTT###G..#####.....TTTTTTTTTTTTTTTTTTTTTTTTTTTT","TTTTTTT###T..######T...TTTTTTTTTTTTTTTTTTTTTTTTTTTTT","TTTTTTT.#B.T.#####..T.TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT","TTTTTT......#####G...T.TTTTTTTTTTTTTTTTTTTTTTTTTTTTT","TTTTTT......#####.....TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT","TTTTTT......#####......TTTTTTTTTTTTTTTTTTTTTTTTTTTTT","TTTTTTT.....#####.....TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT","TTTTTTTT....#####....TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT","TTTTTTTTT...........TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT"],
    exits: { down: ['sunmeadow', 14], up: ['starlit', 14] },
  },
  starlit: {
    name: 'Alto Ridge', grass: ['Astrin', 'Skylit', 'Pyrewing', 'Thornox', 'Voltuff', 'Cragmite', 'Floatide', 'Wispurr', 'Starfox', 'Glacub', 'Hauntide', 'Duskrowl', 'Ferrivine', 'Drakindle', 'Dunemole', 'Faefern', 'Wheafield', 'Racrash', 'Jaystream', 'Rockage'], lv: [16, 22],
    rows: ["TTTTTTTTTTTTTTTTTTTT##TTTTTTTT","TTTTTTTTTTTTTTTTTTTT##TTTTTTTT","TTTTTTTTTTTTTTTTT...##.....TTT","TTTKKKKKTTTTTKKKT...##..KKKKTT","TTTKKKKKTTTTTKKKT...##..KKKKTT","TTTT...........TT...##..GGGTTT","TTTT...........TT...##..GGGTTT","TTTT.GGG.......TT...##.....TTT","TTTT.GGG..#############....TTT","TTTT......###..TT.......FF.TTT","TTTT..FFF.###..TT.......FF.TTT","TTTT..FFF.###..KKK......KKKKTT","TTTTKKK...###..KKK....TTKBKKTT","TTTTKKKTTT###.........TTTTTTTT","TTTTTTTTTT###.R.............TT","TTTTTTTTTT###............WWWTT","TTTTTTTTTT#########......WWWTT","TTKKKKBTTTT.....###...GGG...TT","TTKKKKTTTTT..GGG###F..GGG...TT","TTTT.........GGG###F........TT","TTTTGGG.....KKKT###TTKKKKKK.TT","TTTTGGG.....KKKT###TTKKKKKK.TT","TTTFF...###########TT.......TT","TTTFF...###....TTTTTTTTTTTTTTT","TTTT....###....TTTTTTTTTTTTTTT","TTTTTTTT##TTTTTTTTTTTTTTTTTTTT"],
    exits: { down: ['whisperwood', 1], up: ['league', 18] },
  },
  league: {
    name: 'Alto League', grass: [],
    rows: ["TTTTTTTT##TTTTTTTTTTTTTTTTTTTTTT","TTTTTTTT##TTTTTTTTTTTTTTTTTTTTTT","TT########TTT######TTTTTTTTTTTTT","TTTT.TTT##TTT......TTTFFFFFFFTTT","TTTTTTTT##TTT......TTTFFWWWFFTTT","T##############################T","TTTTTTTT##TTTTTTTTTTTTFFWWWFFTTT","TTTTTTTT##TTTTTTTTTTTTFFFFFFFTTT","TT########TTT######TTTTTTTTTTTTT","TTTT.TTT##TTTTT.TTTTTTTTTTTTTTTT","T##############################T","TTTT.TTT##.TTTTTTTTTTTFFFWWFFTTT","TTFFFFTT##TTTTTTTTTTTTFFFWWFFTTT","TTFFFFTT##TTTTTTTTTTTTFFFFFFFTTT","TTTT.TTT##TTTTTTTTTTTTTTTTTTTTTT","T##############################T","TTTTTTTT##TTT#TTTTTTTTTTTTTTTTTT","TTTTTTTT##TTFFFTTTTTTTTTTTTTTTTT","TTTTTTTT##TTFFFTTTTTTTTTTTTTTTTT","TTTTTTTT##TTTTTTTTTTTTTTTTTTTTTT"],
    exits: { down: ['starlit', 1] },
  },
};

// Route 1 is authored at its final tile width; no synthetic edge strip is added.

// Ability descriptions and battle effects for the Mellora species roster.
export const ABILITY_INFO = Object.freeze({
  Bloomguard: 'Grass-type moves used by this Pocketmal are 20% stronger.',
  Hearthfire: 'Fire-type moves used by this Pocketmal are 20% stronger.',
  Raincoat: 'Water-type moves are 15% stronger, and Fire-type damage is reduced by 15%.',
  Pluck: 'After knocking out an opponent, this Pocketmal restores 10% of its maximum HP.',
  Tailwind: 'Its quick movement raises its effective battle Speed by 15%.',
  'Static Fuzz': 'Electric-type moves have a 20% chance to add a small burst of static damage.',
  'Sturdy Shell': 'Incoming damage is reduced by 10%. Once per battle, it can endure a fatal hit at full HP with 1 HP remaining.',
  Starlit: 'Psychic-type moves are 15% stronger and restore 3% of maximum HP on a successful hit.',
  Sporecoat: 'Bug-type moves have a 20% chance to add a small spore burst of damage.',
  Steadfast: 'When its HP falls to half or lower, its effective Speed rises by 25%.',
  'Snow Veil': 'A light frost has a 10% chance to help it avoid an incoming move.',
  Driftveil: 'Once per battle, it has a 20% chance to fade away from an incoming move.',
  'Keen Eye': 'Careful aim lets its moves ignore accuracy checks and never miss.',
  'Sand Veil': 'When its HP is at half or lower, shifting sand gives it a 15% chance to avoid a move.',
});

export const ABILITY_EFFECTS = Object.freeze({
  Bloomguard: { typeBoost: 'grass', typePower: 1.20 },
  Hearthfire: { typeBoost: 'fire', typePower: 1.20 },
  Raincoat: { typeBoost: 'water', typePower: 1.15, resistTypes: ['fire'], resistMultiplier: 0.85 },
  Pluck: { healOnKnockout: 0.10 },
  Tailwind: { speedMultiplier: 1.15 },
  'Static Fuzz': { bonusType: 'electric', bonusChance: 0.20, bonusDamage: 0.08 },
  'Sturdy Shell': { damageMultiplier: 0.90, sturdy: true },
  Starlit: { typeBoost: 'psychic', typePower: 1.15, healOnHit: 0.03 },
  Sporecoat: { bonusType: 'bug', bonusChance: 0.20, bonusDamage: 0.07 },
  Steadfast: { lowHpSpeed: 1.25 },
  'Snow Veil': { dodgeChance: 0.10 },
  Driftveil: { dodgeChance: 0.20, oncePerBattle: true },
  'Keen Eye': { alwaysHit: true },
  'Sand Veil': { lowHpDodge: 0.15 },
});
