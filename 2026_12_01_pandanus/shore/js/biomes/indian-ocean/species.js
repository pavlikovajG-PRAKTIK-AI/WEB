/* ============================================================================
   js/biomes/indian-ocean/species.js — Biome pack "Indian Ocean island"
   (a small volcanic island of a former colony in the western Indian Ocean).

   A biome pack holds ONLY the living world: plants, animals, the identification key,
   families, real growing times, felling yields, crown shapes and photo queries.
   The game mechanics (js/data.js, simulation, UI, 3D) read whatever pack is active,
   so moving the game to another region (e.g. the Mediterranean) means writing a new
   pack with the same fields; see README, "Biome packs".
   ============================================================================ */
window.PS = window.PS || {};
PS.BIOMES = PS.BIOMES || {};
PS.BIOMES['indian-ocean'] = Object.assign(PS.BIOMES['indian-ocean'] || {}, (function () {
  const PLANTS = {
    coconut: {
      id: 'coconut', name: 'Coconut Palm', scientific: 'Cocos nucifera', unknownName: 'Curved Coastal Palm',
      cat: 'Core', startKnown: true, biome: 'beach', preferredBiomes: ['beach'],
      lifecycle: 'perennial', tree3D: true, growDays: 12, regrowDays: 5, weight: 1.1,
      color: '#4b8e43', accent: '#7a5a34', fruitColor: '#7ca146', shape: 'palm',
      kcal: 350, water: 32, carbs: 15, protein: 4, fat: 33, vitC: 6, elec: 36, spoilDays: 24,
      edibleRaw: true, waterNeed: 'Low',
      clue: 'Arching ringed coastal palm holding clusters of heavy green and brown fibrous nuts.',
      stage1Notes: 'Thick fibrous husk encloses a hard shell filled with clear, mildly sweet sterile liquid and dense oily white endosperm.',
      prepRule: 'Split the husk with the knife or a machete. Drink potassium-rich sterile water and eat dense white meat.',
      growGuide: 'Perennial salt-tolerant coastal palm. Slow to establish (12d), then yields recurring nuts every 5 days.',
      desc: 'Cornerstone tropical survival palm. Young green coconuts provide sterile electrolyte water; mature meat supplies dense fats and calories.'
    },
    banana: {
      id: 'banana', name: 'Banana', scientific: 'Musa acuminata', unknownName: 'Giant-Leafed Hanging Fruit Hand',
      cat: 'Core', startKnown: true, biome: 'forest', preferredBiomes: ['forest', 'stream'],
      lifecycle: 'perennial', tree3D: true, growDays: 8, regrowDays: 4, weight: 0.15,
      color: '#55a046', accent: '#ebd24b', fruitColor: '#ebd24b', shape: 'broadleaf',
      kcal: 105, water: 6, carbs: 27, protein: 1, fat: 0.5, vitC: 8, elec: 13, spoilDays: 4.5,
      edibleRaw: true, morale: 2, waterNeed: 'High', bunch: 8,
      clue: 'Tall herbaceous pseudostem with enormous paddle leaves and pendulous hands of curved yellow fruit.',
      stage1Notes: 'Soft peel separates cleanly from sweet starchy flesh; sap stains slightly brownish on cut stems.',
      prepRule: 'Eat fresh for quick carbohydrates & potassium, or sun-dry on a Drying Rack into long-keeping banana chips.',
      growGuide: 'Perennial clumping stalk thriving in moist sheltered soil; yields new hands every 4 days once established.',
      desc: 'Fast energy staple rich in potassium and digestible starches; preserves cleanly via sun-drying.'
    },
    pineapple: {
      id: 'pineapple', name: 'Pineapple', scientific: 'Ananas comosus', unknownName: 'Spiky Rosette Golden Fruit',
      cat: 'Core', startKnown: true, biome: 'clearing', preferredBiomes: ['clearing', 'ridge'],
      lifecycle: 'perennial', tree3D: false, growDays: 10, regrowDays: 6, weight: 0.95,
      color: '#4a8b46', accent: '#e8b53a', fruitColor: '#e8b53a', shape: 'rosette',
      kcal: 165, water: 22, carbs: 40, protein: 2, fat: 0, vitC: 58, elec: 10, spoilDays: 6,
      edibleRaw: true, morale: 5, waterNeed: 'Moderate',
      clue: 'Low rosette of stiff serrated sword leaves crowned by a single diamond-scaled golden fruit.',
      stage1Notes: 'Sweet fragrant golden flesh with mild tongue-tingling protease enzymes and juicy acid balance.',
      prepRule: 'Pare away tough scaly rind with knife. Sweet acidic flesh supplies strong Vitamin C and hydration.',
      growGuide: 'Propagate from the leafy crown in well-drained sunny beds; regrows offshoot fruits every 6 days.',
      desc: 'Sweet-tart bromeliad rich in Vitamin C, hydration, and psychological morale value.'
    },
    papaya: {
      id: 'papaya', name: 'Papaya', scientific: 'Carica papaya', unknownName: 'Hollow-Stem Melon Tree Fruit',
      cat: 'Core', startKnown: false, biome: 'clearing', preferredBiomes: ['clearing', 'beach'],
      lifecycle: 'perennial', tree3D: true, growDays: 7, regrowDays: 3.5, weight: 0.85,
      color: '#509444', accent: '#f08f38', fruitColor: '#f08f38', shape: 'treefruit',
      kcal: 145, water: 24, carbs: 35, protein: 2, fat: 0, vitC: 80, elec: 14, spoilDays: 4.5,
      edibleRaw: true, morale: 6, waterNeed: 'Moderate',
      clue: 'Unbranched soft trunk holding clusters of amber melon-shaped fruits directly below deeply lobed leaves.',
      stage1Notes: 'Unripe skin leaks milky proteolytic latex, but ripe amber fruit opens to sweet orange flesh and glossy black peppery seeds.',
      prepRule: 'Scoop sweet ripe orange flesh raw; black seeds are edible in small amounts. Favorite treat of island tortoises.',
      growGuide: 'Fast-maturing sunny clearing perennial (7d), then fruits reliably every 3.5 days.',
      desc: 'Nutrient powerhouse packed with Vitamin C, beta-carotene, and digestive papain enzymes. Ideal treat for befriending tortoises.'
    },
    rice: {
      id: 'rice', name: 'Tropical Rice', scientific: 'Oryza sativa', unknownName: 'Golden-Plumed Wetland Grain',
      cat: 'Staple', startKnown: false, biome: 'stream', preferredBiomes: ['stream'],
      lifecycle: 'annual', tree3D: false, growDays: 9, regrowDays: 6, weight: 0.45,
      color: '#8ca848', accent: '#e8cf6e', fruitColor: '#e8cf6e', shape: 'grass',
      kcal: 365, water: -4, carbs: 79, protein: 7, fat: 1, vitC: 0, elec: 3, spoilDays: 120,
      edibleRaw: false, needsCook: true, waterNeed: 'High',
      clue: 'Tall tufted wetland grass with drooping golden seed panicles thriving along sunny stream margins.',
      stage1Notes: 'Papery golden husks enclose hard, translucent white starchy grains; inedibly tough raw, needs boiling.',
      prepRule: 'Hull and boil with clean water over a Campfire or Stone Fire Pit. Dry grain stores safely for months.',
      growGuide: 'Annual wetland cereal thriving beside the Freshwater Stream (+20% microclimate bonus).',
      desc: 'Dependable cereal starch with exceptional shelf life once dried, anchoring sustainable homestead nutrition.'
    },
    sweet_potato: {
      id: 'sweet_potato', name: 'Sweet Potato', scientific: 'Ipomoea batatas', unknownName: 'Trailing Heart-Leaf Tuber Vine',
      cat: 'Staple', startKnown: false, biome: 'clearing', preferredBiomes: ['clearing', 'stream'],
      lifecycle: 'annual', tree3D: false, growDays: 6, regrowDays: 5, weight: 0.6,
      color: '#579a48', accent: '#db7634', fruitColor: '#db7634', shape: 'vine',
      kcal: 295, water: 10, carbs: 68, protein: 5, fat: 0, vitC: 24, elec: 16, spoilDays: 22,
      edibleRaw: true, waterNeed: 'Moderate',
      clue: 'Sprawling purple-veined vine with heart-shaped leaves hiding smooth orange starchy tubers underground.',
      stage1Notes: 'Crisp sweet orange root with faint milky sap that dries clean; zero acrid sting. Tender leaves also look non-toxic.',
      prepRule: 'Safe raw in a pinch; best roasted over embers. Both tubers and tender leaves are nutritious (and loved by tortoises).',
      growGuide: 'Fast-spreading 6-day annual root crop tolerating varied sunny beds.',
      desc: 'High-yield tropical root crop delivering sustained complex carbohydrates, Vitamin A, and edible greens.'
    },
    taro: {
      id: 'taro', name: 'Taro', scientific: 'Colocasia esculenta', unknownName: 'Broad-Leafed Wetland Corm',
      cat: 'Staple', startKnown: false, biome: 'stream', preferredBiomes: ['stream'],
      lifecycle: 'annual', tree3D: false, growDays: 8, regrowDays: 6, weight: 0.75,
      color: '#3a7a42', accent: '#7a5a44', fruitColor: '#8f6c56', shape: 'broadleaf',
      kcal: 315, water: 6, carbs: 74, protein: 4, fat: 0, vitC: 10, elec: 15, spoilDays: 16,
      edibleRaw: true, toxicRaw: true, needsCook: true, waterNeed: 'High',
      clue: 'Giant elephant-ear water-shedding leaves along stream banks above ringed brownish underground corms.',
      stage1Notes: 'CAUTION: Cut corm sap causes sharp itching on skin — classic sign of microscopic calcium oxalate needle crystals. Must test heat breakdown.',
      prepRule: 'TOXIC RAW: Contains calcium oxalate crystals causing severe throat/GI irritation. Always boil or roast thoroughly.',
      growGuide: 'Annual wetland corm thriving in wet stream-side plots (+20% microclimate bonus).',
      desc: 'Classic Pacific island staple root yielding dense starch once thoroughly cooked to neutralize raw oxalates.'
    },
    cassava: {
      id: 'cassava', name: 'Cassava (Manioc)', scientific: 'Manihot esculenta', unknownName: 'Palmate-Leaf Woody Root Shrub',
      cat: 'Staple', startKnown: false, biome: 'ridge', preferredBiomes: ['ridge', 'clearing'],
      lifecycle: 'annual', tree3D: false, growDays: 9, regrowDays: 6, weight: 0.85,
      color: '#4b8244', accent: '#9e7a56', fruitColor: '#b08d68', shape: 'bush',
      kcal: 390, water: 4, carbs: 92, protein: 3, fat: 1, vitC: 20, elec: 9, spoilDays: 14,
      edibleRaw: true, toxicRaw: true, needsCook: true, waterNeed: 'Low',
      clue: 'Woody multi-stemmed upland shrub with deeply palmate leaves and heavy bark-skinned starchy roots.',
      stage1Notes: 'CAUTION: Thick chalky white tuber emits a faint bitter-almond odor when scraped — warning sign of cyanogenic glycosides.',
      prepRule: 'TOXIC RAW: Contains cyanogenic compounds. Peel thick bark, soak, and thoroughly cook over fire before eating.',
      growGuide: 'Drought-tolerant annual root succeeding even on dry rocky ridges.',
      desc: 'Calorie-dense tropical root delivering massive carbohydrate reserves once properly processed and cooked.'
    },
    breadfruit: {
      id: 'breadfruit', name: 'Breadfruit', scientific: 'Artocarpus altilis', unknownName: 'Large Pebbled Lime-Green Orb',
      cat: 'Staple', startKnown: false, biome: 'forest', preferredBiomes: ['forest', 'clearing'],
      lifecycle: 'perennial', tree3D: true, growDays: 11, regrowDays: 5, weight: 1.4,
      color: '#36733b', accent: '#91c456', fruitColor: '#91c456', shape: 'treefruit',
      kcal: 345, water: 10, carbs: 82, protein: 4, fat: 1, vitC: 32, elec: 18, spoilDays: 6,
      edibleRaw: true, waterNeed: 'Moderate',
      clue: 'Heavy soccer-ball-sized lime-green pebbled fruits hanging among large glossy deeply incised leaves.',
      stage1Notes: 'Dense creamy-white starchy flesh smells faintly like fresh yeast dough when mature; sticky white sap seals cut stems.',
      prepRule: 'Roast whole in fire embers until soft like baked potato/bread, or slice and sun-dry.',
      growGuide: 'Perennial low-maintenance starch tree offering recurring harvests every 5 days.',
      desc: 'Starchy tree fruit renowned across Oceania as a low-effort, potato-like dietary cornerstone.'
    },
    winged_bean: {
      id: 'winged_bean', name: 'Winged Bean', scientific: 'Psophocarpus tetragonolobus', unknownName: 'Four-Frilled Climbing Legume Pod',
      cat: 'Protein', startKnown: false, biome: 'clearing', preferredBiomes: ['clearing', 'stream'],
      lifecycle: 'perennial', tree3D: false, growDays: 5, regrowDays: 3.5, weight: 0.35,
      color: '#4f9c54', accent: '#6c94e6', fruitColor: '#6ec468', shape: 'vine',
      kcal: 245, water: 8, carbs: 26, protein: 24, fat: 10, vitC: 18, elec: 12, spoilDays: 8,
      edibleRaw: true, nFix: true, waterNeed: 'Moderate',
      clue: 'Twining legume vine bearing pale sky-blue flowers and square green pods with four ruffled wings.',
      stage1Notes: 'Pink-tinted nitrogen-fixing root nodules confirm a true legume; crisp green pods taste mild and bean-like.',
      prepRule: 'Entire plant (pods, seeds, leaves, flowers, tubers) is edible. Rich in complete plant protein.',
      growGuide: 'NITROGEN FIXER: Restores +35% soil nitrogen fertility on every harvest and regrows every 3.5 days.',
      desc: 'Known as the "tropical soybean." Fixes atmospheric nitrogen into garden soil while supplying abundant plant protein.'
    },
    peanuts: {
      id: 'peanuts', name: 'Peanuts (Groundnuts)', scientific: 'Arachis hypogaea', unknownName: 'Low Clover-Leaf Underground Pod',
      cat: 'Protein', startKnown: false, biome: 'clearing', preferredBiomes: ['clearing', 'beach'],
      lifecycle: 'annual', tree3D: false, growDays: 7, regrowDays: 5, weight: 0.4,
      color: '#5c9646', accent: '#cfa76e', fruitColor: '#cfa76e', shape: 'bush',
      kcal: 435, water: -4, carbs: 14, protein: 23, fat: 38, vitC: 0, elec: 12, spoilDays: 65,
      edibleRaw: true, nFix: true, waterNeed: 'Low',
      clue: 'Spreading clover-like legume bush with yellow flowers that buries netted tan pods beneath warm earth.',
      stage1Notes: 'Netted dry shells hide oily twin legume seeds; root nodules indicate soil nitrogen fixation.',
      prepRule: 'Shell and eat raw or roast over fire. Naturally dry, calorie-dense, and shelf-stable for over 2 months.',
      growGuide: 'NITROGEN FIXER: Annual legume restoring +35% soil fertility in loose sunny beds.',
      desc: 'Calorie-dense survival legume combining healthy fats, protein, nitrogen fixation, and long storage life.'
    },
    moringa: {
      id: 'moringa', name: 'Moringa (Drumstick Tree)', scientific: 'Moringa oleifera', unknownName: 'Feathery-Leaved Tall Pod Tree',
      cat: 'Protein', startKnown: false, biome: 'clearing', preferredBiomes: ['clearing', 'ridge'],
      lifecycle: 'perennial', tree3D: true, growDays: 4, regrowDays: 3, weight: 0.3,
      color: '#60a858', accent: '#b4db8a', fruitColor: '#9cc972', shape: 'treefruit',
      kcal: 115, water: 12, carbs: 14, protein: 15, fat: 2, vitC: 66, elec: 22, spoilDays: 4.5,
      edibleRaw: true, waterNeed: 'Low',
      clue: 'Slender fast-growing tree with airy tripinnate feathery leaflets and long triangular dangling green pods.',
      stage1Notes: 'Crushed leaflets smell mildly peppery like radish greens; zero toxic latex or bitter alkaloids.',
      prepRule: 'Eat tender leaves and young pods raw or lightly simmered for dense protein, calcium, iron, and Vitamin C.',
      growGuide: 'Fastest-growing perennial nutrient tree (4d establish, regrows every 3d).',
      desc: 'The "miracle tree"—unmatched micronutrient and leaf-protein density in a drought-resilient tropical tree.'
    },
    avocado: {
      id: 'avocado', name: 'Avocado', scientific: 'Persea americana', unknownName: 'Dark Leathery Pear-Shaped Fruit',
      cat: 'Protein', startKnown: false, biome: 'forest', preferredBiomes: ['forest', 'clearing'],
      lifecycle: 'perennial', tree3D: true, growDays: 12, regrowDays: 5, weight: 0.45,
      color: '#326938', accent: '#4d7a36', fruitColor: '#3e6b2e', shape: 'treefruit',
      kcal: 325, water: 12, carbs: 12, protein: 4, fat: 31, vitC: 16, elec: 28, spoilDays: 5.5,
      edibleRaw: true, waterNeed: 'Moderate',
      clue: 'Glossy green forest canopy bearing dark pebbled pear-shaped fruits with buttery pale flesh and a large smooth pit.',
      stage1Notes: 'Rich pale-green flesh smears like vegetable butter around a single smooth wooden pit; mild nutty scent.',
      prepRule: 'Halve around central stone and eat raw. Essential source of monounsaturated fats and potassium.',
      growGuide: 'Perennial forest-edge canopy tree yielding recurring fat-rich harvests every 5 days.',
      desc: 'Rich in heart-healthy fats and potassium, balancing lean fish and high-starch roots.'
    },
    guava: {
      id: 'guava', name: 'Guava', scientific: 'Psidium guajava', unknownName: 'Musky Fragrant Pink-Pulp Fruit',
      cat: 'Fruit', startKnown: false, biome: 'clearing', preferredBiomes: ['clearing', 'ridge'],
      lifecycle: 'perennial', tree3D: true, growDays: 6, regrowDays: 3.5, weight: 0.3,
      color: '#4b8f49', accent: '#eb788b', fruitColor: '#e8cf68', shape: 'treefruit',
      kcal: 125, water: 20, carbs: 26, protein: 4, fat: 1, vitC: 135, elec: 12, spoilDays: 4.5,
      edibleRaw: true, morale: 5, waterNeed: 'Low',
      clue: 'Smooth copper-barked tree carrying fragrant yellow-green oval fruits with rose-pink seeded interiors.',
      stage1Notes: 'Intensely sweet-musky pink pulp packed with small hard edible seeds; crisp aromatic rind.',
      prepRule: 'Eat whole including skin. Delivers ~4x the Vitamin C of oranges — premier scurvy defense.',
      growGuide: 'Hardy perennial fruit tree thriving almost anywhere (6d establish, 3.5d regrow).',
      desc: 'Exceptionally high Vitamin C fruit with sweet musky aroma and generous dietary fiber.'
    },
    calamansi: {
      id: 'calamansi', name: 'Calamansi', scientific: 'Citrus × microcarpa', unknownName: 'Small Tart Aromatic Citrus',
      cat: 'Fruit', startKnown: false, biome: 'stream', preferredBiomes: ['stream', 'clearing'],
      lifecycle: 'perennial', tree3D: false, growDays: 6, regrowDays: 3.5, weight: 0.2,
      color: '#3c7d3e', accent: '#ded436', fruitColor: '#d9cf38', shape: 'bush',
      kcal: 55, water: 18, carbs: 14, protein: 1, fat: 0, vitC: 92, elec: 26, spoilDays: 14,
      edibleRaw: true, morale: 4, waterNeed: 'Moderate',
      clue: 'Compact fragrant thorny shrub dotted with small round glossy green-gold tart citrus fruits.',
      stage1Notes: 'Oil-gland peel releases sharp lime-tangerine aroma; segmented sour juice is strongly acidic (low pH).',
      prepRule: 'Mix with Coconut for Electrolyte Tonic, cure raw reef fish into safe Ceviche, or eat directly for Vitamin C.',
      growGuide: 'Perennial compact citrus shrub loving stream-side sun.',
      desc: 'Vital tropical citrus supplying potent Vitamin C, sweat-replacing electrolytes, and acid curing for raw fish.'
    },
    mango: {
      id: 'mango', name: 'Mango', scientific: 'Mangifera indica', unknownName: 'Sun-Blushed Golden Canopy Fruit',
      cat: 'Fruit', startKnown: false, biome: 'forest', preferredBiomes: ['forest', 'clearing'],
      lifecycle: 'perennial', tree3D: true, growDays: 9, regrowDays: 4.5, weight: 0.45,
      color: '#356e37', accent: '#f29c38', fruitColor: '#f28c38', shape: 'treefruit',
      kcal: 195, water: 22, carbs: 48, protein: 2, fat: 1, vitC: 58, elec: 12, spoilDays: 4.5,
      edibleRaw: true, morale: 9, waterNeed: 'Moderate',
      clue: 'Dense evergreen canopy with long hanging stalks holding crimson-and-gold oval fruits.',
      stage1Notes: 'Stem sap is slightly resinous (wash skin before cutting), revealing luscious fragrant golden flesh around a flat fibrous stone.',
      prepRule: 'Enjoy fresh, sun-dry on a Drying Rack, or preserve with Sugarcane into 45-day rations.',
      growGuide: 'Deep-rooted perennial canopy tree rewarding homesteaders every 4.5 days.',
      desc: 'Sweet, aromatic tropical fruit abundant in Vitamins A & C that dramatically improves morale.'
    },
    passionfruit: {
      id: 'passionfruit', name: 'Passionfruit', scientific: 'Passiflora edulis', unknownName: 'Violet-Globe Tendril Vine',
      cat: 'Fruit', startKnown: false, biome: 'forest', preferredBiomes: ['forest', 'clearing'],
      lifecycle: 'perennial', tree3D: false, growDays: 5, regrowDays: 3, weight: 0.25,
      color: '#458740', accent: '#944da8', fruitColor: '#8c4b9e', shape: 'vine',
      kcal: 115, water: 18, carbs: 25, protein: 3, fat: 1, vitC: 42, elec: 14, spoilDays: 8,
      edibleRaw: true, morale: 13, waterNeed: 'Moderate',
      clue: 'Fast climbing tendril vine with intricate purple-white blossoms and dimpled dark-violet round fruits.',
      stage1Notes: 'Leathery wrinkled violet shell cuts open to jewel-like golden aromatic seed sacs with tangy sweet-tart aroma.',
      prepRule: 'Halve leathery shell and scoop fragrant tart seeded pulp raw for a huge morale boost.',
      growGuide: 'Rapid perennial vine (5d establish, 3d regrow) ideal for sunny borders.',
      desc: 'Intensely aromatic vine fruit delivering strong psychological morale recovery and antioxidants.'
    },
    jackfruit: {
      id: 'jackfruit', name: 'Jackfruit', scientific: 'Artocarpus heterophyllus', unknownName: 'Giant Knobby Trunk-Borne Fruit',
      cat: 'Fruit', startKnown: false, biome: 'forest', preferredBiomes: ['forest'],
      lifecycle: 'perennial', tree3D: true, growDays: 12, regrowDays: 6, weight: 2.2,
      color: '#2e6333', accent: '#b8bd4b', fruitColor: '#b5b84b', shape: 'treefruit',
      kcal: 365, water: 16, carbs: 74, protein: 12, fat: 2, vitC: 28, elec: 18, spoilDays: 6,
      edibleRaw: true, morale: 6, waterNeed: 'Moderate',
      clue: 'Massive knobby green-yellow oblong fruits growing directly out of sturdy main tree trunks.',
      stage1Notes: 'Heavy spiky rind exudes sticky latex when sliced (oil knife with coconut!), exposing sweet golden bulbs and large starchy seeds.',
      prepRule: 'Eat sweet golden arils fresh; starchy seeds add dense protein and calories.',
      growGuide: 'Productive giant perennial tree offering heavy dual fruit and seed nutrition.',
      desc: 'World’s largest tree-borne fruit—supplies sweet tropical flesh plus nutrient-rich chestnut-like protein seeds.'
    },
    starfruit: {
      id: 'starfruit', name: 'Starfruit (Carambola)', scientific: 'Averrhoa carambola', unknownName: 'Five-Ridged Translucent Yellow Fruit',
      cat: 'Fruit', startKnown: false, biome: 'stream', preferredBiomes: ['stream', 'forest'],
      lifecycle: 'perennial', tree3D: true, growDays: 7, regrowDays: 3.5, weight: 0.3,
      color: '#4b8f47', accent: '#f2dc46', fruitColor: '#f0d943', shape: 'treefruit',
      kcal: 80, water: 28, carbs: 16, protein: 2, fat: 0, vitC: 50, elec: 12, spoilDays: 5.5,
      edibleRaw: true, morale: 5, waterNeed: 'High',
      clue: 'Waxy golden-yellow oblong fruit featuring five crisp longitudinal ribs forming a star cross-section.',
      stage1Notes: 'Translucent crisp yellow flesh yields abundant refreshing, mildly tart juice with zero bitter latex.',
      prepRule: 'Slice and eat raw whole; crisp and cooling during hot midday work.',
      growGuide: 'Perennial tree loving humid sheltered ground near fresh water.',
      desc: 'Hydrating, crisp tropical fruit delivering light energy and solid Vitamin C.'
    },
    soursop: {
      id: 'soursop', name: 'Soursop (Guanabana)', scientific: 'Annona muricata', unknownName: 'Soft-Spined Heart-Shaped Green Fruit',
      cat: 'Fruit', startKnown: false, biome: 'forest', preferredBiomes: ['forest', 'stream'],
      lifecycle: 'perennial', tree3D: true, growDays: 8, regrowDays: 4.5, weight: 0.9,
      color: '#36703a', accent: '#87bd60', fruitColor: '#7db557', shape: 'treefruit',
      kcal: 165, water: 25, carbs: 38, protein: 3, fat: 1, vitC: 46, elec: 14, spoilDays: 4.5,
      edibleRaw: true, morale: 11, sleep: 10, waterNeed: 'Moderate',
      clue: 'Dark-green heart-shaped fruit studded with soft flexible spines enclosing creamy white aromatic pulp.',
      stage1Notes: 'Soft custard-white pulp smells like pineapple and strawberry; glossy black seeds are hard and should be discarded.',
      prepRule: 'Eat the creamy pulp raw and spit out the black seeds (they are toxic). Do not brew the leaves into tea, as folk medicine does: leaves and seeds contain annonacin, a nerve poison linked to an atypical form of Parkinson\'s disease where people drink it regularly. The fruit itself in moderation is fine.',
      growGuide: 'Perennial tree thriving in warm, humid semi-shaded soil.',
      desc: 'Creamy citrus-strawberry flavored fruit whose leaves traditionally brew into a soothing sleep & morale tea.'
    },
    dragonfruit: {
      id: 'dragonfruit', name: 'Dragonfruit (Pitaya)', scientific: 'Selenicereus undatus', unknownName: 'Magenta-Scaled Climbing Cactus',
      cat: 'Fruit', startKnown: false, biome: 'ridge', preferredBiomes: ['ridge', 'beach'],
      lifecycle: 'perennial', tree3D: false, growDays: 7, regrowDays: 4, weight: 0.45,
      color: '#4a8c51', accent: '#e6457e', fruitColor: '#e0437a', shape: 'rosette',
      kcal: 110, water: 26, carbs: 24, protein: 2, fat: 1, vitC: 26, elec: 14, spoilDays: 8,
      edibleRaw: true, morale: 6, waterNeed: 'Low',
      clue: 'Three-ribbed climbing cactus producing vibrant magenta flame-scaled fruits after night blooms.',
      stage1Notes: 'Bright magenta skin peels softly from cool snow-white pulp speckled with tiny crunchy black edible seeds.',
      prepRule: 'Cut open and scoop speckled white pulp raw; clean hydration on dry sunny ridges.',
      growGuide: 'Drought-tolerant perennial cactus thriving on dry ridges with minimal watering.',
      desc: 'Night-blooming tropical cactus fruit providing light, clean hydration in dry rocky habitats.'
    },
    rambutan: {
      id: 'rambutan', name: 'Rambutan', scientific: 'Nephelium lappaceum', unknownName: 'Red Spiny-Husked Fruit Cluster',
      cat: 'Fruit', startKnown: false, biome: 'forest', preferredBiomes: ['forest'],
      lifecycle: 'perennial', tree3D: true, growDays: 9, regrowDays: 4.5, weight: 0.35,
      color: '#3b753c', accent: '#e63c4a', fruitColor: '#e03b49', shape: 'treefruit',
      kcal: 135, water: 22, carbs: 32, protein: 2, fat: 0, vitC: 44, elec: 10, spoilDays: 5,
      edibleRaw: true, morale: 9, waterNeed: 'High',
      clue: 'Bunches of crimson oval fruits covered in soft flexible hair-like spines.',
      stage1Notes: 'Spines are soft and harmless; twisting the crimson shell reveals translucent sweet grape-like aril around an inedible seed.',
      prepRule: 'Twist open soft red rind to eat translucent sweet flesh (discard inner seed).',
      growGuide: 'Perennial jungle tree loving humid warmth and reliable moisture.',
      desc: 'Exotic lychee relative prized for hydrating sweet flesh, Vitamin C, and morale value.'
    },
    lemongrass: {
      id: 'lemongrass', name: 'Lemongrass', scientific: 'Cymbopogon citratus', unknownName: 'Lemon-Scented Clump Grass',
      cat: 'Medicine', startKnown: false, biome: 'stream', preferredBiomes: ['stream', 'clearing'],
      lifecycle: 'perennial', tree3D: false, growDays: 4, regrowDays: 2.5, weight: 0.2,
      color: '#6da65d', accent: '#bce084', fruitColor: '#bce084', shape: 'grass',
      kcal: 20, water: 5, carbs: 5, protein: 1, fat: 0, vitC: 6, elec: 4, spoilDays: 14,
      edibleRaw: false, repel: true, morale: 6, waterNeed: 'High',
      clue: 'Dense blue-green grass clump giving off a sharp lemon scent when blades are rubbed.',
      stage1Notes: 'Crushed pale bulbous stalks release a concentrated lemon aroma from citral-rich oil.',
      prepRule: 'Plant in Companion Pest Borders to repel mosquitoes (-24% pressure), or brew into Aromatic Lemongrass Tea.',
      growGuide: 'Fast perennial clump grass propagating rapidly in moist soil.',
      desc: 'Lemon-scented grass whose oil is rich in citral (true citronella oil comes from related Cymbopogon species). Brews an uplifting herbal tea and is planted around camp to discourage mosquitoes.'
    },
    chili: {
      id: 'chili', name: 'Chili Peppers', scientific: 'Capsicum frutescens', unknownName: 'Glossy Crimson Bush Pods',
      cat: 'Medicine', startKnown: false, biome: 'clearing', preferredBiomes: ['clearing', 'ridge'],
      lifecycle: 'perennial', tree3D: false, growDays: 5, regrowDays: 3, weight: 0.15,
      color: '#488a43', accent: '#eb362c', fruitColor: '#eb362c', shape: 'bush',
      kcal: 35, water: 6, carbs: 8, protein: 2, fat: 0, vitC: 76, elec: 6, spoilDays: 18,
      edibleRaw: true, repel: true, morale: 6, waterNeed: 'Moderate',
      clue: 'Compact branching shrub dotted with upright glossy bright-red pungent pods.',
      stage1Notes: 'Pungent capsaicin warmth on inner ribs and seeds; intensely irritating to rodents and leaf-chewing insects.',
      prepRule: 'High Vitamin C seasoning; craft into Chili Pest Spray or plant in borders to deter rodents & crop insects.',
      growGuide: 'Sun-loving perennial shrub fruiting every 3 days once established.',
      desc: 'Rich in Vitamin C and capsaicin—protects garden crops organically while brightening camp meals.'
    },
    aloe: {
      id: 'aloe', name: 'Aloe Vera', scientific: 'Aloe vera', unknownName: 'Fleshy Gel-Filled Succulent',
      cat: 'Medicine', startKnown: false, biome: 'beach', preferredBiomes: ['beach', 'ridge'],
      lifecycle: 'perennial', tree3D: false, growDays: 5, regrowDays: 3, weight: 0.35,
      color: '#5d9e74', accent: '#a9deb7', fruitColor: '#a9deb7', shape: 'rosette',
      kcal: 10, water: 10, carbs: 2, protein: 0, fat: 0, vitC: 5, elec: 4, spoilDays: 22,
      edibleRaw: false, med: true, waterNeed: 'Low',
      clue: 'Thick pale-green toothed succulent spears oozing cool clear soothing gel when sliced.',
      stage1Notes: 'Outer rind leaks bitter yellow aloin sap, while the inner core holds cooling crystal-clear mucilage gel that calms irritated skin.',
      prepRule: 'Apply inner leaf gel topically from Backpack to rapidly soothe Sunburn and Mosquito Bites.',
      growGuide: 'Drought-hardy perennial coastal succulent requiring very little water.',
      desc: 'Living first-aid plant soothing UV sunburn, minor cuts, and insect irritation.'
    },
    ginger: {
      id: 'ginger', name: 'Ginger', scientific: 'Zingiber officinale', unknownName: 'Spicy Knobby Aromatic Rhizome',
      cat: 'Medicine', startKnown: false, biome: 'stream', preferredBiomes: ['stream', 'forest'],
      lifecycle: 'perennial', tree3D: false, growDays: 6, regrowDays: 4, weight: 0.25,
      color: '#599449', accent: '#deb66c', fruitColor: '#deb66c', shape: 'grass',
      kcal: 45, water: 6, carbs: 10, protein: 1, fat: 0, vitC: 6, elec: 8, spoilDays: 30,
      edibleRaw: true, med: true, morale: 7, waterNeed: 'High',
      clue: 'Slender reed-like green stems rising from fragrant golden underground rhizomes.',
      stage1Notes: 'Knobby tan underground rhizome snaps cleanly to reveal warm, zesty-spicy pale yellow flesh.',
      prepRule: 'Chew raw or brew into Warming Ginger Brew to cure Nausea/GI distress, warm chilled body temp, and boost morale.',
      growGuide: 'Perennial rhizome thriving in shaded moist soil.',
      desc: 'Medicinal culinary root that settles stomach upset from raw toxins or unpurified water.'
    },
    marigold: {
      id: 'marigold', name: 'Marigold', scientific: 'Tagetes erecta', unknownName: 'Pungent Golden Blossom Plant',
      cat: 'Medicine', startKnown: false, biome: 'clearing', preferredBiomes: ['clearing', 'ridge'],
      lifecycle: 'annual', tree3D: false, growDays: 4, regrowDays: 2.5, weight: 0.15,
      color: '#4a8a41', accent: '#f5a224', fruitColor: '#f5a224', shape: 'bush',
      kcal: 0, water: 0, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 0, spoilDays: 14,
      edibleRaw: false, repel: true, waterNeed: 'Low',
      clue: 'Bright orange-gold ruffled blossoms on a bushy plant with a sharp, pungent herbal scent.',
      stage1Notes: 'Strong musky-herbal scent in petals and finely divided foliage; few insects seem to feed on it.',
      prepRule: 'Not for eating. Plant in Companion Pest Borders to sharply reduce crop-eating insects (-35% pressure).',
      growGuide: 'Fast-blooming annual companion flower ideal next to garden beds; resow after harvest.',
      desc: 'Classic companion flower: its strong scent is used to keep some pests away from crops, and dense plantings suppress root-knot nematodes in the soil.'
    },
    bamboo: {
      id: 'bamboo', name: 'Giant Bamboo', scientific: 'Bambusa vulgaris', unknownName: 'Hollow Jointed Giant Cane',
      cat: 'Utility', startKnown: false, biome: 'forest', preferredBiomes: ['forest', 'stream'],
      lifecycle: 'perennial', tree3D: true, growDays: 5, regrowDays: 3, weight: 1.4,
      color: '#6da34d', accent: '#a6d474', fruitColor: '#a6d474', shape: 'bamboo',
      kcal: 65, water: 10, carbs: 12, protein: 4, fat: 0, vitC: 8, elec: 10, spoilDays: 999,
      edibleRaw: false, mat: true, waterNeed: 'Moderate',
      clue: 'Tall hollow segmented green canes swaying in dense clattering groves with tender ground shoots.',
      stage1Notes: 'Lightweight, remarkably strong hollow culms sealed at watertight nodes; young ground shoots require boiling to remove bitterness.',
      prepRule: 'Essential timber for shelters, spears, canteens, traps & raised beds. Young shoots edible when simmered.',
      growGuide: 'Fastest renewable structural timber clump on the island (regrows every 3d).',
      desc: 'Ultimate tropical engineering plant—lightweight, strong, hollow for water vessels, and rapidly renewable.'
    },
    sisal: {
      id: 'sisal', name: 'Sea Hibiscus', scientific: 'Hibiscus tiliaceus', unknownName: 'Heart-Leaved Coastal Thicket',
      cat: 'Utility', startKnown: false, biome: 'beach', preferredBiomes: ['beach', 'ridge'],
      lifecycle: 'perennial', tree3D: false, growDays: 6, regrowDays: 3.5, weight: 0.45,
      color: '#4f8a4a', accent: '#f2c82e', fruitColor: '#f2c82e', shape: 'bush',
      kcal: 0, water: 0, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 0, spoilDays: 999,
      edibleRaw: false, mat: true, waterNeed: 'Low',
      clue: 'Sprawling coastal shrub-tree with large heart-shaped leaves and yellow flowers with a dark red centre that turn orange-red as they age.',
      stage1Notes: 'Peeled inner bark separates into long pale fibre strips that grow stronger when soaked in water.',
      prepRule: 'Strip and twist in Craft menu to make durable Plant Cordage for shelters, tools, traps & snares.',
      growGuide: 'Hardy evergreen coastal shrub-tree.',
      desc: 'Pantropical beach tree whose inner bark fibre is traditionally used for ropes, fishing lines and nets: ideal for lashing shelters, traps and snares.'
    },
    sugarcane: {
      id: 'sugarcane', name: 'Sugarcane', scientific: 'Saccharum officinarum', unknownName: 'Sweet Juicy Jointed Stalk',
      cat: 'Utility', startKnown: false, biome: 'stream', preferredBiomes: ['stream', 'clearing'],
      lifecycle: 'perennial', tree3D: true, growDays: 7, regrowDays: 4, weight: 0.9,
      color: '#76a84c', accent: '#ded683', fruitColor: '#ded683', shape: 'bamboo',
      kcal: 260, water: 18, carbs: 66, protein: 0, fat: 0, vitC: 4, elec: 8, spoilDays: 10,
      edibleRaw: true, morale: 6, waterNeed: 'High',
      clue: 'Tall glossy jointed stalks packed with sweet pale juicy pith inside a hard outer rind.',
      stage1Notes: 'Slicing the waxy outer stalk exposes intensely sweet, succulent white fibrous pith — strongly attractive to ants and rodents.',
      prepRule: 'Peel rind with knife for rapid carbs, or preserve Mango into Sugared Fruit. WARNING: Store in Elevated Storage or it attracts raiders.',
      growGuide: 'Perennial grass thriving in sunny moist stream-side beds.',
      desc: 'High-energy sugar grass useful for quick stamina recovery and long-term fruit preservation.'
    },
    fan_palm: {
      id: 'fan_palm', name: 'Footstool Palm', scientific: 'Saribus rotundifolius', unknownName: 'Tall Round-Fanned Palm',
      cat: 'Utility', startKnown: false, biome: 'forest', preferredBiomes: ['forest', 'clearing'],
      lifecycle: 'perennial', tree3D: true, growDays: 14, regrowDays: 8, weight: 0.1,
      color: '#3f7f3a', accent: '#5c3a2a', fruitColor: '#2a1c1c', shape: 'palm',
      kcal: 0, water: 0, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 0, spoilDays: 999,
      edibleRaw: false, mat: true, shadeOnly: true, waterNeed: 'Moderate',
      clue: 'Tall slender palm with a single trunk and almost round, fan-shaped leaves; small round fruits ripen from red to black.',
      stage1Notes: 'You find nothing on it to eat; birds eat the small fruits. The fan leaves throw a broad shade.',
      prepRule: 'Gather the ripe fruits for their seeds and sow them in a Planting Pit. It gives no food, only shade.',
      growGuide: 'Shade palm: planted only for its shade. A grown palm counts as a tree for the local climate.',
      desc: 'Tall solitary fan palm of the primary rainforest from Borneo to New Guinea, commonly grown as an ornamental. Its leaves are almost round, about 1.2 m across.'
    },
    /* ---------- Native coastal flora of the Indian Ocean islands ---------- */
    pandanus: {
      id: 'pandanus', name: 'Screw Pine', scientific: 'Pandanus tectorius', unknownName: 'Stilt-Rooted Spiral-Leaf Tree',
      cat: 'Native', startKnown: false, biome: 'beach', preferredBiomes: ['beach'],
      lifecycle: 'perennial', tree3D: true, weight: 0.8, color: '#4f8a4a', accent: '#e8862a', fruitColor: '#e8862a', shape: 'pandanus',
      kcal: 160, water: 8, carbs: 38, protein: 1, fat: 1, vitC: 12, elec: 6, spoilDays: 5, edibleRaw: true, waterNeed: 'Low',
      clue: 'Small tree propped on stilt roots, long spiny leaves in tight spirals at the branch tips, a big round fruit like a pineapple made of orange wedges.',
      stage1Notes: 'The wedges (keys) are fibrous; their orange base is sweet when chewed. Leaf edges and midribs carry small hooked spines; stripped, the leaves make strong fibre.',
      prepRule: 'Chew the soft orange base of each ripe key and spit the fibres; cooked keys give a sweet paste. Strip the spines off the leaves for cord and weaving.',
      growGuide: 'Salt- and wind-proof beach tree; grows from a key or a cutting.',
      desc: 'The great strand tree of the Indian and Pacific Ocean islands: food from the fruit keys, thatch, mats and cord from the leaves, and a windbreak on the beach.'
    },
    tropical_almond: {
      id: 'tropical_almond', name: 'Tropical Almond', scientific: 'Terminalia catappa', unknownName: 'Tiered Red-Leaf Beach Tree',
      cat: 'Native', startKnown: false, biome: 'beach', preferredBiomes: ['beach', 'clearing'],
      lifecycle: 'perennial', tree3D: true, weight: 0.3, color: '#3f7f3a', accent: '#c8402a', fruitColor: '#9ab83c', shape: 'treefruit',
      kcal: 240, water: 2, carbs: 4, protein: 8, fat: 22, vitC: 0, elec: 8, spoilDays: 30, edibleRaw: true, waterNeed: 'Low',
      clue: 'Tree with branches in flat tiers like a pagoda; big leaves broad at the tip, turning red before they fall; flattened oval fruits with a ridge round the edge.',
      stage1Notes: 'Under the corky fibrous husk sits a hard stone; cracked, it holds a small white kernel that tastes like almond.',
      prepRule: 'Crack the stone between two rocks and eat the kernel raw or roasted. Slow work for a handful, but rich in fat.',
      growGuide: 'Fast-growing beach tree from the floating fruit; gives deep shade.',
      desc: 'Native strand tree of the Indian Ocean coasts. Its fruits float and drift from island to island; the kernels are a small but rich snack.'
    },
    noni: {
      id: 'noni', name: 'Noni', scientific: 'Morinda citrifolia', unknownName: 'Lumpy Pale-Fruit Shrub',
      cat: 'Native', startKnown: false, biome: 'beach', preferredBiomes: ['beach', 'forest'],
      lifecycle: 'perennial', tree3D: false, weight: 0.3, color: '#2f6e36', accent: '#e8e2b0', fruitColor: '#e8e2b0', shape: 'bush',
      kcal: 40, water: 14, carbs: 9, protein: 1, fat: 0, vitC: 60, elec: 10, spoilDays: 3, edibleRaw: true, waterNeed: 'Low',
      clue: 'Shrub with big glossy, deeply veined leaves and lumpy green-to-white fruits covered in little eyes.',
      stage1Notes: 'The ripe, almost translucent fruit smells strongly of rotten cheese. No milky sap, no burning.',
      prepRule: 'Edible but foul-tasting: a famine food rich in vitamin C. Eat it ripe and soft.',
      growGuide: 'Tough coastal shrub that fruits all year round.',
      desc: 'A famine food of the islands: it smells and tastes awful, yet it keeps scurvy away.'
    },
    takamaka: {
      id: 'takamaka', name: 'Takamaka', scientific: 'Calophyllum inophyllum', unknownName: 'Glossy Ball-Fruit Beach Tree',
      cat: 'Native', startKnown: false, biome: 'beach', preferredBiomes: ['beach'],
      lifecycle: 'perennial', tree3D: true, weight: 0.2, color: '#2a6a32', accent: '#f4f1e0', fruitColor: '#7aa83a', shape: 'treefruit',
      kcal: 0, water: 0, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 0, spoilDays: 999, edibleRaw: false, mat: true, waterNeed: 'Low',
      clue: 'Leaning beach tree with thick, glossy oval leaves crossed by countless fine parallel veins; round green fruits like golf balls; fragrant white flowers.',
      stage1Notes: 'A cut in the bark weeps a sticky yellow resin. The seed inside the ball is oily and bitter: lamp oil, not food.',
      prepRule: 'Not food. Its hard, curved timber is the traditional wood for canoes and boats; the seed oil burns in lamps.',
      growGuide: 'Slow, long-lived beach tree; grows from the seed ball.',
      desc: 'The canoe tree of the Indian Ocean (Seychelles: takamaka). Shade on the beach, boat timber and lamp oil, but nothing to eat.'
    },
    beach_glory: {
      id: 'beach_glory', name: 'Beach Morning Glory', scientific: 'Ipomoea pes-caprae', unknownName: 'Goat-Foot Sand Creeper',
      cat: 'Native', startKnown: false, biome: 'beach', preferredBiomes: ['beach'],
      lifecycle: 'perennial', tree3D: false, weight: 0.2, color: '#4f9a48', accent: '#d860a8', fruitColor: '#d860a8', shape: 'vine',
      kcal: 0, water: 0, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 0, spoilDays: 6, edibleRaw: false, mat: true, waterNeed: 'Low',
      clue: 'Long creeping runners over the bare sand; thick leaves split at the tip into two lobes like a goat\'s hoof; big pink-purple funnel flowers.',
      stage1Notes: 'Broken stems ooze milky sap. Leaves and roots are a strong purgative: not food.',
      prepRule: 'Not food. Crushed leaves are an old remedy laid on jellyfish stings; the runners bind the sand of the dunes.',
      growGuide: 'Spreads fast over open sand by runners.',
      desc: 'A cousin of the sweet potato that binds the beaches of the tropics. Do not mistake it for food.'
    },
    scaevola: {
      id: 'scaevola', name: 'Beach Naupaka', scientific: 'Scaevola taccada', unknownName: 'Half-Flower Succulent Bush',
      cat: 'Native', startKnown: false, biome: 'beach', preferredBiomes: ['beach'],
      lifecycle: 'perennial', tree3D: false, weight: 0.2, color: '#7ab060', accent: '#f6f4ee', fruitColor: '#f6f4ee', shape: 'bush',
      kcal: 0, water: 0, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 0, spoilDays: 999, edibleRaw: false, mat: true, waterNeed: 'Low',
      clue: 'Rounded light-green bush on the sand; fleshy spoon-shaped leaves in tufts at the shoot tips; white flowers that look cut in half; white berries.',
      stage1Notes: 'Thick, pithy, brittle stems; the leaves are juicy and slightly salty. No sap to speak of.',
      prepRule: 'Not food. Crushed leaves rubbed between the hands give a soapy juice; fishermen used it to keep their masks from fogging.',
      growGuide: 'Hedge of the upper beach, takes salt spray.',
      desc: 'The commonest bush of tropical beaches. Its half-flowers have their own legend in Hawaii.'
    },
    /* ---------- Dangerous look-alikes ---------- */
    cerbera: {
      id: 'cerbera', name: 'Sea Mango', scientific: 'Cerbera manghas', unknownName: 'Glossy Egg-Fruit Coast Tree',
      cat: 'Poisonous', startKnown: false, biome: 'beach', preferredBiomes: ['beach', 'forest'],
      lifecycle: 'perennial', tree3D: true, weight: 0.4, color: '#2e6a33', accent: '#8a2a4a', fruitColor: '#6f9a3a', shape: 'treefruit',
      kcal: 0, water: 0, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 0, spoilDays: 10, edibleRaw: true, poison: 'deadly', waterNeed: 'Low',
      clue: 'Small coastal tree with long glossy leaves crowded at the branch tips; fragrant white flowers with a pink or yellow eye; egg-shaped fruits, green turning red and purple-black, like a mango.',
      stage1Notes: 'Every broken leaf or twig bleeds a white milky sap. The fruit is a fibrous husk round one big seed.',
      prepRule: 'DEADLY POISON. The seed holds cerberin, a heart poison: one kernel can kill. Never eat it: it looks like a mango, but the mango has resin, not milky sap.',
      growGuide: 'Coastal tree of mangroves and beaches; not worth planting.',
      desc: 'The sea mango, one of the most poisonous trees of the Indian Ocean coasts. Its fruits look like mangoes and float on the sea.'
    },
    jatropha: {
      id: 'jatropha', name: 'Physic Nut', scientific: 'Jatropha curcas', unknownName: 'Lobed-Leaf Hedge Shrub',
      cat: 'Poisonous', startKnown: false, biome: 'clearing', preferredBiomes: ['clearing'],
      lifecycle: 'perennial', tree3D: false, weight: 0.1, color: '#4f8f46', accent: '#e8c83a', fruitColor: '#e8c83a', shape: 'bush',
      kcal: 0, water: 0, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 0, spoilDays: 60, edibleRaw: true, poison: 'severe', waterNeed: 'Low',
      clue: 'Shrub with smooth grey-green stems and broad leaves with 3–5 shallow lobes; small green flowers; yellow fruits that hold three black seeds. Planted as a hedge around the old plantation.',
      stage1Notes: 'Broken stems drip a clear, slightly milky sap that stains. The seeds look like dark nuts and taste pleasant.',
      prepRule: 'POISONOUS. A few seeds cause violent vomiting and diarrhoea (curcin, phorbol esters). The pleasant taste is a trap. The oil burns in lamps.',
      growGuide: 'Hedge plant from cuttings; the colonists grew it for lamp oil.',
      desc: 'A colonial hedge shrub gone wild. Its leaves resemble cassava and its seeds taste like nuts: both make it dangerous.'
    },
    alocasia: {
      id: 'alocasia', name: 'Giant Taro', scientific: 'Alocasia macrorrhizos', unknownName: 'Upright Arrow-Leaf Giant',
      cat: 'Poisonous', startKnown: false, biome: 'stream', preferredBiomes: ['stream', 'forest'],
      lifecycle: 'perennial', tree3D: false, weight: 1.2, color: '#3f8a45', accent: '#9a8a6a', fruitColor: '#9a8a6a', shape: 'broadleaf',
      kcal: 0, water: 0, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 0, spoilDays: 20, edibleRaw: true, poison: 'severe', waterNeed: 'High',
      clue: 'Huge upright arrow-shaped leaves pointing to the sky, on a thick trunk-like stem above the ground ringed with leaf scars.',
      stage1Notes: 'The leaf stalk joins the blade at its notch, at the edge, not inside it. The sap burns the skin fiercely; the stem is full of oxalate needles.',
      prepRule: 'DANGEROUS. Far more oxalate than taro: raw it swells the mouth and throat. Not worth the risk. True taro has the stalk inside the blade.',
      growGuide: 'Grows in wet shade from stem pieces.',
      desc: 'Taro\'s dangerous big cousin. Tell them apart by where the leaf stalk joins the blade.'
    },
    gloriosa: {
      id: 'gloriosa', name: 'Flame Lily', scientific: 'Gloriosa superba', unknownName: 'Tendril-Tip Flame Flower Vine',
      cat: 'Poisonous', startKnown: false, biome: 'clearing', preferredBiomes: ['clearing', 'forest'],
      lifecycle: 'perennial', tree3D: false, weight: 0.3, color: '#5a9a48', accent: '#e8402a', fruitColor: '#e8402a', shape: 'vine',
      kcal: 0, water: 0, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 0, spoilDays: 40, edibleRaw: true, poison: 'deadly', waterNeed: 'Moderate',
      clue: 'Scrambling vine whose narrow leaves end in a curling tendril; red and yellow flowers with wavy swept-back petals like flames; a pale V-shaped tuber in the ground.',
      stage1Notes: 'No milky sap. The tuber is white and starchy, like a yam or sweet potato.',
      prepRule: 'DEADLY POISON (colchicine). People die every year mistaking the tuber for yam or sweet potato. Sweet potato has heart-shaped leaves and milky sap.',
      growGuide: 'Grows from the tuber; climbs over bushes.',
      desc: 'One of the most beautiful flowers of the tropics, and one of the most poisonous tubers.'
    },
    abrus: {
      id: 'abrus', name: 'Rosary Pea', scientific: 'Abrus precatorius', unknownName: 'Red-Black Seed Pod Vine',
      cat: 'Poisonous', startKnown: false, biome: 'forest', preferredBiomes: ['forest', 'clearing'],
      lifecycle: 'perennial', tree3D: false, weight: 0.05, color: '#5a9a48', accent: '#d8282a', fruitColor: '#d8282a', shape: 'vine',
      kcal: 0, water: 0, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 0, spoilDays: 999, edibleRaw: true, poison: 'deadly', waterNeed: 'Low',
      clue: 'Thin twining vine with feathery leaves of many tiny paired leaflets; short pods that curl open to show shiny scarlet seeds with a black spot.',
      stage1Notes: 'The leaflets taste faintly sweet. The seeds are glossy and rock-hard.',
      prepRule: 'DEADLY POISON (abrin) when a seed is chewed or broken. Used for necklaces, never for food.',
      growGuide: 'Climbs over bushes; seeds stay viable for years.',
      desc: 'Its pretty seeds are strung into necklaces all over the tropics; a single chewed seed can kill.'
    },
    thespesia: {
      id: 'thespesia', name: 'Portia Tree', scientific: 'Thespesia populnea', unknownName: 'Glossy Heart-Leaf Beach Tree',
      cat: 'Native', startKnown: false, biome: 'beach', preferredBiomes: ['beach'],
      lifecycle: 'perennial', tree3D: true, weight: 0.45, color: '#2f7a3a', accent: '#f2d02e', fruitColor: '#6a7a3a', shape: 'treefruit',
      kcal: 0, water: 0, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 0, spoilDays: 999, edibleRaw: false, mat: true, waterNeed: 'Low',
      clue: 'Beach tree with glossy heart-shaped leaves, smooth on both sides; yellow cup flowers with a dark red eye that turn pink by evening; round leathery fruits that stay on the tree.',
      stage1Notes: 'Very like Sea Hibiscus, but the leaves shine and are not felted underneath, and the fruit is a hard flattened ball. The inner bark peels in strong fibres.',
      prepRule: 'Not food. Its inner bark (bast) makes good cord, like Sea Hibiscus.',
      growGuide: 'Beach tree from cuttings; fine-grained wood for carving.',
      desc: 'The harmless look-alike of Sea Hibiscus. Both give rope fibre: learn to tell them apart.'
    },
    /* ---------- The far shore behind the volcano ---------- */
    casuarina: {
      id: 'casuarina', name: 'Beach She-Oak', scientific: 'Casuarina equisetifolia', unknownName: 'Pine-Like Tree of the Far Shore',
      cat: 'Native', startKnown: false, biome: 'beach', preferredBiomes: ['beach'], habitat: 'backshore',
      lifecycle: 'perennial', tree3D: true, weight: 0.1, color: '#74905f', accent: '#7a5a3a', fruitColor: '#7a5a3a', shape: 'treefruit',
      kcal: 0, water: 0, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 0, spoilDays: 999, edibleRaw: false, mat: true, waterNeed: 'Low',
      clue: 'Tall, airy, grey-green tree that looks like a pine; drooping "needles" with tiny joints; small woody "cones" no longer than a thumb joint.',
      stage1Notes: 'It is no pine. Each "needle" is a green twig: look closely and you see rings of seven or eight tiny teeth. Those teeth are the leaves.',
      prepRule: 'Not food. The wood is hard and heavy, and among the hottest-burning firewoods in the world: it catches fire even when green.',
      growGuide: 'Grows from seed. It needs full sun and stands salt and poor soil.',
      desc: 'A pioneer of bare shores. It thrives on poor sand because microbes in its roots (Frankia) take nitrogen from the air. The name equisetifolia means "with leaves like a horsetail".'
    },
    fish_poison: {
      id: 'fish_poison', name: 'Fish Poison Tree', scientific: 'Barringtonia asiatica', unknownName: 'Box-Fruit Shore Tree',
      cat: 'Poisonous', startKnown: false, biome: 'beach', preferredBiomes: ['beach'], habitat: 'backshore',
      lifecycle: 'perennial', tree3D: true, weight: 0.4, color: '#2f7038', accent: '#f4b8cc', fruitColor: '#8a9a48', shape: 'treefruit',
      kcal: 0, water: 0, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 0, spoilDays: 60, edibleRaw: true, poison: 'severe', waterNeed: 'Low',
      clue: 'Shore tree with very large, glossy, stalkless leaves; big white pompon flowers with pink-tipped threads, open at night; fruits shaped like a square box or lantern.',
      stage1Notes: 'The fruit is as big as a fist, with a broad square base that narrows to the top. Its corky husk is light and floats. There is usually one large seed inside.',
      prepRule: 'POISONOUS. The fruit and seed contain saponins. People have long used the seeds and bark to stun fish, which gave the tree its name. Never eat any part of it.',
      growGuide: 'Grows from the seed in its floating fruit. Not worth planting near food.',
      desc: 'A tree that travels by sea. Its spongy fruits drift for months or years and take root on distant shores. Each flower opens around sunset and lasts a single night.'
    },
    purslane: {
      id: 'purslane', name: 'Purslane', scientific: 'Portulaca oleracea', unknownName: 'Red-Stemmed Juicy Mat',
      cat: 'Core', startKnown: false, biome: 'beach', preferredBiomes: ['beach'], habitat: 'backshore',
      lifecycle: 'annual', tree3D: false, weight: 0.15, color: '#6aa04a', accent: '#f2d02e', fruitColor: '#6aa04a', shape: 'vine',
      kcal: 30, water: 6, carbs: 5, protein: 3, fat: 1, vitC: 31, elec: 14, spoilDays: 3, edibleRaw: true, morale: 2, waterNeed: 'Low',
      clue: 'Low mat of smooth, juicy, reddish stems spreading from one root; small, thick, spoon-shaped leaves clustered at the joints; small yellow flowers.',
      stage1Notes: 'Snap a stem: the juice is clear and watery. Spurges that look similar bleed white milk, and those are poisonous.',
      prepRule: 'Edible raw or cooked: leaves, stems and flowers. It is high in oxalates, like spinach, so do not live on it alone.',
      growGuide: 'Sow the fine seeds or lay cut stems on the soil: they root at the joints. Cut the shoots and they grow again.',
      desc: 'A wild salad with a slightly sour, salty taste. It has little energy but a useful amount of vitamin C. In drought it changes the way it takes in carbon dioxide (from C4 to CAM) to save water.'
    },
    mangrove: {
      id: 'mangrove', name: 'Red Mangrove', scientific: 'Rhizophora mucronata', unknownName: 'Stilt-Root Tree of the Tidal Mud',
      cat: 'Native', startKnown: false, biome: 'mangrove', preferredBiomes: ['mangrove'], habitat: 'mangrove',
      lifecycle: 'perennial', tree3D: true, weight: 0.4, color: '#2f6a34', accent: '#f0ead0', fruitColor: '#5f7a34', shape: 'treefruit',
      kcal: 0, water: 0, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 0, spoilDays: 60, edibleRaw: false, mat: true, waterNeed: 'High',
      clue: 'A tree standing in the salty mud of the stream mouth on arching stilt roots; thick glossy leaves with a tiny spike at the tip; long green "cigars" hanging from the twigs.',
      stage1Notes: 'The roots arch out from the trunk and down into the mud, so the tree stands above the tide. The leaves taste salty; the hanging "cigars" are seedlings that sprouted while still on the tree.',
      prepRule: 'Not food: the seedlings and bark are full of bitter tannin. The bark gives a brown dye and tans hides; the hard wood resists rot in water.',
      growGuide: 'Push a fallen seedling ("propagule") upright into soft tidal mud: it roots within weeks. It will not grow in a garden: it needs the tide.',
      desc: 'A tree of the tidal mud. Its stilt roots hold the shore against waves and storms, slow the water so mud settles, and shelter young fish and crabs. Its seeds sprout on the tree (vivipary) and drop like darts into the mud, or float away to found a new forest.'
    }
  };

  // Trees, shrubs, bamboo and the climbing cactus go into a dug Planting Pit; roots, herbs, vines and grasses into a tilled Garden Bed
  const PIT_PLANTS = ['casuarina', 'fish_poison', 'pandanus', 'tropical_almond', 'noni', 'takamaka', 'cerbera', 'jatropha', 'thespesia', 'coconut', 'banana', 'papaya', 'breadfruit', 'moringa', 'avocado', 'guava', 'calamansi', 'mango', 'jackfruit', 'starfruit', 'soursop', 'rambutan', 'dragonfruit', 'bamboo', 'sisal', 'fan_palm'];

  // Czech name (cs.wikipedia), native range (en.wikipedia), how it is propagated, and its traits for the identification key.
  // key: form / leaf / fruit / sap: every value that fits this species.
  const K = (form, leaf, fruit, sap) => ({ form: [].concat(form), leaf: [].concat(leaf), fruit: [].concat(fruit), sap: [].concat(sap) });
  const PLANT_INFO = {
    coconut: { cz: 'kokosovník ořechoplodý', origin: 'Native to Southeast Asia, New Guinea and the south-western Pacific; domesticated by Austronesian peoples in Island Southeast Asia.', propagate: 'Plant a whole sprouting nut.', key: K('palm', 'pinnate', 'nut', 'plain') },
    banana: { cz: 'banánovník zašpičatělý', origin: 'Native to southern Asia: the Indian subcontinent and Southeast Asia.', propagate: 'Plant a sucker (side shoot) dug from the base of the clump.', key: K('giantherb', 'huge', 'bunch', 'plain') },
    pineapple: { cz: 'ananasovník chocholatý', origin: 'Native to South America.', propagate: 'Plant the leafy crown twisted off the fruit, or a side shoot.', key: K('herb', 'sword', 'scaly', 'plain') },
    papaya: { cz: 'papája obecná', origin: 'Native to tropical America: southern Mexico and Central America.', propagate: 'Sow seeds from a ripe fruit.', key: K('tree', 'lobed', 'smooth', 'milky') },
    rice: { cz: 'rýže setá', origin: 'First domesticated in the Yangtze River basin in China.', propagate: 'Sow grains and plant out the seedlings in wet soil.', key: K('cane', 'narrow', 'grain', 'plain') },
    sweet_potato: { cz: 'povijnice batátová', origin: 'Native to tropical South America (today\'s Ecuador).', propagate: 'Plant vine cuttings (slips) or a sprouting tuber.', key: K('climber', 'heart', 'underground', 'milky') },
    taro: { cz: 'kolokázie jedlá', origin: 'Thought to be native to southern India and Southeast Asia.', propagate: 'Plant the top of a corm with its leaf stalks, or a side corm.', key: K(['herb', 'giantherb'], 'huge', 'underground', 'itch') },
    cassava: { cz: 'maniok jedlý', origin: 'Native to South America: Brazil, Paraguay and parts of the Andes.', propagate: 'Push stem cuttings into the soil.', key: K('shrub', 'lobed', 'underground', ['plain', 'scent']) },
    breadfruit: { cz: 'chlebovník obecný', origin: 'Believed to have been bred in Polynesia from the breadnut (Artocarpus camansi) of New Guinea, the Maluku Islands and the Philippines.', propagate: 'Plant a shoot that sprouts from a surface root.', key: K('tree', 'lobed', 'scaly', 'milky') },
    winged_bean: { cz: 'praskavec ledencový', origin: 'Most likely from New Guinea.', propagate: 'Sow seeds.', key: K('climber', 'trifoliate', 'pod', 'plain') },
    peanuts: { cz: 'podzemnice olejná', origin: 'Native to South America.', propagate: 'Sow shelled raw nuts.', key: K('herb', 'pinnate', ['pod', 'underground'], 'plain') },
    moringa: { cz: 'moringa olejodárná', origin: 'Native to northern India.', propagate: 'Sow seeds or plant stem cuttings.', key: K('tree', 'pinnate', 'pod', ['plain', 'scent']) },
    avocado: { cz: 'hruškovec přelahodný', origin: 'Native range from Mexico to Peru.', propagate: 'Plant the large seed (stone).', key: K('tree', 'simple', 'smooth', 'plain') },
    guava: { cz: 'kvajáva hrušková', origin: 'Native to Mexico, Central America, the Caribbean and northern South America.', propagate: 'Sow seeds.', key: K('tree', 'simple', 'smooth', 'scent') },
    calamansi: { cz: 'kalamondin', origin: 'Native to the Philippines and nearby parts of Indonesia, Malaysia and Brunei, north to Taiwan and southern China.', propagate: 'Sow seeds or plant cuttings.', key: K(['shrub', 'tree'], 'simple', 'smooth', 'scent') },
    mango: { cz: 'mangovník indický', origin: 'Originated between north-eastern India and Myanmar.', propagate: 'Plant the stone.', key: K('tree', 'narrow', 'smooth', 'resin') },
    passionfruit: { cz: 'mučenka jedlá', origin: 'Native to southern Brazil, Paraguay and northern Argentina.', propagate: 'Sow seeds.', key: K('climber', 'lobed', 'smooth', 'plain') },
    jackfruit: { cz: 'chlebovník různolistý', origin: 'Native to India, possibly the Western Ghats.', propagate: 'Sow fresh seeds.', key: K('tree', 'simple', 'trunk', 'milky') },
    starfruit: { cz: 'karambola obecná', origin: 'Native to tropical Southeast Asia.', propagate: 'Sow seeds.', key: K('tree', 'pinnate', 'ribbed', 'plain') },
    soursop: { cz: 'láhevník ostnitý', origin: 'Native to the tropical Americas.', propagate: 'Sow seeds.', key: K('tree', 'simple', 'spiny', 'plain') },
    dragonfruit: { cz: 'pitahaya (dračí ovoce)', origin: 'Native from Mexico to Honduras; it may be a hybrid.', propagate: 'Plant a stem cutting against a support.', key: K(['climber', 'succulent'], 'none', 'scaly', 'plain') },
    rambutan: { cz: 'nefélium rambutan', origin: 'Native to Southeast Asia; its centre of diversity is in Indonesia.', propagate: 'Sow fresh seeds.', key: K('tree', 'pinnate', 'spiny', 'plain') },
    lemongrass: { cz: 'voňatka citronová', origin: 'Native to South Asia and Maritime Southeast Asia.', propagate: 'Divide a clump and plant the rooted stalks.', key: K('cane', 'narrow', 'none', 'scent') },
    chili: { cz: 'paprika křovitá', origin: 'Native to Mexico, Central and South America.', propagate: 'Sow seeds.', key: K('shrub', 'simple', 'smooth', ['scent', 'itch']) },
    aloe: { cz: 'aloe pravá', origin: 'Originates from the Arabian Peninsula.', propagate: 'Plant the offsets (pups) from the base.', key: K('succulent', 'sword', 'none', 'plain') },
    ginger: { cz: 'zázvor lékařský', origin: 'Originated in Maritime Southeast Asia.', propagate: 'Plant pieces of rhizome with a bud.', key: K('cane', 'narrow', 'underground', 'scent') },
    marigold: { cz: 'aksamitník', origin: 'Native to Mexico and Central America.', propagate: 'Sow seeds.', key: K('herb', 'pinnate', 'flower', 'scent') },
    bamboo: { cz: 'bambus', origin: 'Native to Bangladesh, India, Sri Lanka, Southeast Asia and Yunnan in southern China.', propagate: 'Plant a culm cutting or a piece of rhizome.', key: K('cane', 'narrow', 'none', 'plain') },
    sisal: { cz: 'ibišek lípovitý', origin: 'A common coastal plant across tropical Africa, South and Southeast Asia, parts of East Asia and Oceania.', propagate: 'Plant stem cuttings.', key: K(['shrub', 'tree'], 'heart', 'flower', 'plain') },
    sugarcane: { cz: 'třtinovec cukrový', origin: 'Originated in New Guinea.', propagate: 'Plant stem cuttings with buds (setts).', key: K('cane', 'narrow', 'none', 'sweet') },
    fan_palm: { cz: '', origin: 'Native from Borneo to New Guinea, in primary rainforest.', propagate: 'Sow seeds.', key: K('palm', 'fan', 'smooth', 'plain') },
    pandanus: { cz: 'pandán (šroubovník)', origin: 'Native to the coasts from Madagascar and the Indian Ocean islands to Polynesia.', propagate: 'Plant a ripe key or a branch cutting.', key: K('tree', 'sword', 'scaly', 'plain') },
    tropical_almond: { cz: 'mandlovník mořský', origin: 'Native to the coasts of the Indian Ocean, tropical Asia and northern Australia.', propagate: 'Plant the floating fruit.', key: K('tree', 'simple', 'nut', 'plain') },
    noni: { cz: 'noni (morinda)', origin: 'Native to Southeast Asia and Australasia; spread across the Indian and Pacific Oceans.', propagate: 'Sow seeds or plant cuttings.', key: K(['shrub', 'tree'], 'simple', 'scaly', 'scent') },
    takamaka: { cz: 'krásnolist (takamaka)', origin: 'Native to the coasts of East Africa, the Indian Ocean islands, southern Asia and the Pacific.', propagate: 'Plant the seed ball.', key: K('tree', 'simple', 'ball', 'resin') },
    beach_glory: { cz: 'povijnice kozí noha', origin: 'Pantropical beaches; its seeds drift on ocean currents.', propagate: 'Root a runner.', key: K('climber', 'notched', 'flower', 'milky') },
    scaevola: { cz: 'skévola', origin: 'Coasts of the Indian and Pacific Oceans.', propagate: 'Plant cuttings.', key: K('shrub', 'spoon', 'smooth', 'plain') },
    cerbera: { cz: 'cerbera (mořské mango)', origin: 'Coasts and mangroves from the Indian Ocean islands to the western Pacific.', propagate: 'Sow the seed (not recommended).', key: K('tree', 'simple', 'smooth', 'milky') },
    jatropha: { cz: 'dávivec černý', origin: 'Native to Mexico and Central America; planted as a hedge and oil plant all over the tropics.', propagate: 'Push cuttings into the soil.', key: K('shrub', 'lobed', 'smooth', 'milky') },
    alocasia: { cz: 'alokázie velkokořenná', origin: 'Native to the rainforests of Borneo, the Philippines, New Guinea and Queensland.', propagate: 'Plant a piece of the stem.', key: K('giantherb', 'huge', 'underground', 'itch') },
    gloriosa: { cz: 'gloriosa nádherná (plaménka)', origin: 'Native to tropical and southern Africa and Asia.', propagate: 'Plant a piece of tuber.', key: K('climber', 'tendriltip', 'underground', 'plain') },
    abrus: { cz: 'soteřník modlitební', origin: 'Native to India and tropical Asia; widespread in the tropics.', propagate: 'Sow seeds.', key: K('climber', 'pinnate', 'pod', 'plain') },
    mangrove: { cz: 'kořenovník', origin: 'Native to the coasts of East Africa, Madagascar, the Indian Ocean islands, southern Asia and northern Australia.', propagate: 'Push a fallen propagule (the long seedling) into tidal mud.', key: K('tree', 'simple', 'pod', 'plain') },
    thespesia: { cz: 'tespézie topolovitá', origin: 'Coasts of the Indian and Pacific Oceans.', propagate: 'Plant cuttings.', key: K('tree', 'heart', 'ball', 'plain') },
    casuarina: { cz: 'přesličník přesličkolistý', origin: 'Native to the coasts of southern and Southeast Asia, Australia and the western Pacific; introduced to many other tropical shores.', propagate: 'Sow the small winged seeds from the woody cones.', key: K('tree', 'none', 'cone', 'plain') },
    fish_poison: { cz: 'baringtonie', origin: 'Native to coasts from Tanzania and Madagascar to tropical Asia, northern Australia and the western Pacific.', propagate: 'Plant the floating fruit with its seed.', key: K('tree', ['simple', 'huge'], 'box', 'plain') },
    purslane: { cz: 'šrucha zelná', origin: 'Probably from North Africa, the Middle East and the Indian subcontinent; people have carried it to most of the world.', propagate: 'Sow seeds or root cut stems.', key: K(['herb', 'succulent'], 'spoon', ['flower', 'none'], 'plain') }
  };

  /* Real times in days: from planting the usual propagule to the first harvest (grow) and between two pickings once it bears (regrow).
     The game compresses them by difficulty: Easy √days, Hard 0.9·days^0.65, Extremely Hard real time for crops up to a year and a third
     of the real time beyond (trees). Sources: FAO / extension-service crop guides, rounded. */
  const REAL_TIME = {
    coconut: [2200, 30], banana: [300, 210], pineapple: [540, 365], papaya: [270, 14], rice: [130, 130], sweet_potato: [120, 90],
    taro: [270, 240], cassava: [300, 300], breadfruit: [1460, 150], winged_bean: [75, 10], peanuts: [110, 110], moringa: [60, 30],
    avocado: [1800, 45], guava: [900, 20], calamansi: [900, 20], mango: [1800, 45], passionfruit: [300, 14], jackfruit: [1460, 30],
    starfruit: [1100, 30], soursop: [1100, 30], dragonfruit: [365, 30], rambutan: [1800, 60], lemongrass: [100, 45], chili: [80, 14],
    aloe: [365, 60], ginger: [270, 270], marigold: [60, 20], bamboo: [900, 30], sisal: [270, 30], sugarcane: [330, 300], fan_palm: [2500, 365],
    pandanus: [1460, 60], tropical_almond: [1095, 60], noni: [365, 20], takamaka: [2500, 120], beach_glory: [60, 20], scaevola: [365, 30],
    cerbera: [1460, 60], jatropha: [270, 60], alocasia: [365, 180], gloriosa: [180, 365], abrus: [180, 60], thespesia: [365, 30], mangrove: [1460, 120],
    casuarina: [1460, 180], fish_poison: [1825, 120], purslane: [50, 20]
  };
  /* Species for which no reliable time to the first crop was found: the numbers above only drive the game, and the card says so. */
  const TIME_UNSURE = { casuarina: 'We found no reliable figure for the real tree', fish_poison: 'We found no reliable figure for the real tree', purslane: 'In reality the first crop comes 6 to 8 weeks after sowing, and we found no reliable figure for the time between cuts' };

  /* Plant families (scientific and Czech). Relatives often look alike: the family explains the look-alikes. */
  const FAMILY = {
    coconut: 'Arecaceae', fan_palm: 'Arecaceae', banana: 'Musaceae', pineapple: 'Bromeliaceae', papaya: 'Caricaceae',
    rice: 'Poaceae', lemongrass: 'Poaceae', bamboo: 'Poaceae', sugarcane: 'Poaceae', sweet_potato: 'Convolvulaceae', beach_glory: 'Convolvulaceae',
    taro: 'Araceae', alocasia: 'Araceae', cassava: 'Euphorbiaceae', jatropha: 'Euphorbiaceae', breadfruit: 'Moraceae', jackfruit: 'Moraceae',
    winged_bean: 'Fabaceae', peanuts: 'Fabaceae', abrus: 'Fabaceae', moringa: 'Moringaceae', avocado: 'Lauraceae', guava: 'Myrtaceae',
    calamansi: 'Rutaceae', mango: 'Anacardiaceae', passionfruit: 'Passifloraceae', starfruit: 'Oxalidaceae', soursop: 'Annonaceae',
    dragonfruit: 'Cactaceae', rambutan: 'Sapindaceae', chili: 'Solanaceae', aloe: 'Asphodelaceae', ginger: 'Zingiberaceae', marigold: 'Asteraceae',
    sisal: 'Malvaceae', thespesia: 'Malvaceae', pandanus: 'Pandanaceae', tropical_almond: 'Combretaceae', noni: 'Rubiaceae', takamaka: 'Calophyllaceae',
    scaevola: 'Goodeniaceae', cerbera: 'Apocynaceae', gloriosa: 'Colchicaceae', mangrove: 'Rhizophoraceae',
    casuarina: 'Casuarinaceae', fish_poison: 'Lecythidaceae', purslane: 'Portulacaceae'
  };
  const FAMILY_INFO = {
    Arecaceae: ['palms', 'arekovité (palmy)'], Musaceae: ['banana family', 'banánovníkovité'], Bromeliaceae: ['bromeliads', 'broméliovité'], Caricaceae: ['papaya family', 'papájovité'],
    Poaceae: ['grasses', 'lipnicovité (trávy)'], Convolvulaceae: ['morning glories', 'svlačcovité'], Araceae: ['arum family, aroids', 'árónovité'], Euphorbiaceae: ['spurge family', 'pryšcovité'],
    Moraceae: ['mulberry and fig family', 'morušovníkovité'], Fabaceae: ['legumes, pea family', 'bobovité'], Moringaceae: ['moringa family', 'moringovité'], Lauraceae: ['laurel family', 'vavřínovité'],
    Myrtaceae: ['myrtle family', 'myrtovité'], Rutaceae: ['citrus family', 'routovité'], Anacardiaceae: ['cashew family', 'ledvinovníkovité'], Passifloraceae: ['passion flowers', 'mučenkovité'],
    Oxalidaceae: ['wood sorrels', 'šťavelovité'], Annonaceae: ['custard apples', 'láhevníkovité'], Cactaceae: ['cacti', 'kaktusovité'], Sapindaceae: ['soapberry family', 'mýdelníkovité'],
    Solanaceae: ['nightshades', 'lilkovité'], Asphodelaceae: ['asphodel family', 'asfodelovité'], Zingiberaceae: ['ginger family', 'zázvorovité'], Asteraceae: ['daisy family', 'hvězdnicovité'],
    Malvaceae: ['mallow family', 'slézovité'], Pandanaceae: ['screw pines', 'pandánovité'], Combretaceae: ['combretum family', 'uzlencovité'], Rubiaceae: ['coffee family', 'mořenovité'],
    Calophyllaceae: ['calophyllum family', 'krásnolistovité'], Rhizophoraceae: ['mangrove family', 'kořenovníkovité'], Goodeniaceae: ['goodenia family', 'goodeniovité'], Apocynaceae: ['dogbane family', 'toješťovité'], Colchicaceae: ['autumn crocus family', 'ocúnovité'],
    Casuarinaceae: ['she-oak family', 'přesličníkovité'], Lecythidaceae: ['Brazil nut family', 'hrnečníkovité'], Portulacaceae: ['purslane family', 'šruchovité']
  };
  /** Why relatives look alike, and why some look-alikes are not related at all. */
  /** What you actually eat of each plant, for the message after eating ("You ate one coconut."). Plants not listed: "one <name>". */
  const EAT_AS = {
    coconut: 'one coconut', rice: 'a portion of rice', sweet_potato: 'one sweet potato', taro: 'one taro corm', cassava: 'one cassava root',
    winged_bean: 'a handful of winged beans', peanuts: 'a handful of peanuts', moringa: 'a handful of moringa leaves', passionfruit: 'one passion fruit',
    jackfruit: 'a portion of jackfruit', starfruit: 'one starfruit', dragonfruit: 'one dragon fruit', chili: 'one chili pepper',
    lemongrass: 'a stalk of lemongrass', aloe: 'a piece of aloe leaf', ginger: 'a piece of ginger root', bamboo: 'one bamboo shoot',
    sugarcane: 'a piece of sugarcane', pandanus: 'a few pandanus keys', tropical_almond: 'a handful of tropical almonds', noni: 'one noni fruit', purslane: 'a handful of purslane', fish_poison: 'a piece of the box fruit'
  };
  /** What a recipe uses of a plant, when that is not the plant itself ("Coconut", not "Coconut Palm"). */
  const COST_AS = { coconut: 'Coconut', pandanus: 'Pandanus Keys & Leaves', moringa: 'Moringa Leaves & Pods', bamboo: 'Bamboo Cane', sisal: 'Sea Hibiscus Bark', thespesia: 'Portia Bark', tropical_almond: 'Tropical Almond Nut', mangrove: 'Mangrove Propagule', gloriosa: 'Flame Lily Tuber', abrus: 'Rosary Pea Seeds', jatropha: 'Physic Nut Seeds', casuarina: 'She-Oak Cones', fish_poison: 'Box Fruit' };
  const FAMILY_NOTES = {
    Araceae: 'Taro and Giant Taro are both aroids: arrow-shaped leaves on long stalks, and both store calcium oxalate needles as a defence. Only taro is made safe by long cooking; the leaf stalk joins the blade inside it (peltate) in taro, at the notch in Giant Taro.',
    Euphorbiaceae: 'Cassava and Physic Nut are both spurges: hand-shaped leaves, latex in the stems and strong chemical defences. Cassava\'s cyanide can be removed by peeling, soaking and cooking; nothing makes Physic Nut seeds safe.',
    Convolvulaceae: 'Sweet Potato and Beach Morning Glory are cousins: twining or creeping stems, milky sap and funnel-shaped flowers. One feeds you, the other is a purgative.',
    Fabaceae: 'Winged Bean, Peanut and Rosary Pea are all legumes: pods, leaves divided into leaflets, and roots that fix nitrogen. The family holds some of the best foods and some of the worst poisons.',
    Malvaceae: 'Sea Hibiscus and Portia Tree are both mallows: heart-shaped leaves, cup flowers with a dark eye, and inner bark full of strong fibre. Both make good rope.',
    Moraceae: 'Breadfruit and Jackfruit are sisters in one genus (Artocarpus): milky latex, and big compound fruits made of many fused flowers.',
    Poaceae: 'Rice, Lemongrass, Bamboo and Sugarcane are all grasses: hollow jointed stems, long narrow leaves with parallel veins. Bamboo is simply a giant woody grass.',
    Arecaceae: 'Coconut and the Footstool Palm are palms: one unbranched trunk that grows only from its tip. Cut the tip and the palm dies.'
  };
  const MIMICS = { mango: 'cerbera', cerbera: 'mango' };   // look-alikes that are NOT related
  const MIMIC_NOTE = 'Mango and Sea Mango look alike but are not related at all (cashew family vs dogbane family): similar fruits evolved separately. The sap tells them apart: resin in mango, white milk in Sea Mango.';

  // Plants that fruit in one season only, and plants that grow only on the neighbouring island
  // (the overgrown spice garden of the old colony, level 2)
  const FRUIT_SEASON = { mango: 'dry', rambutan: 'wet', avocado: 'wet' };
  const ISLAND2 = ['avocado', 'jackfruit', 'starfruit', 'soursop', 'rambutan', 'dragonfruit', 'passionfruit', 'winged_bean', 'peanuts', 'marigold', 'aloe'];

  // Bark or stem, the fifth trait of the key (look at it with the magnifier)
  const STEM = {
    coconut: 'ringed', fan_palm: 'ringed', banana: 'sheath', ginger: 'sheath', taro: 'sheath', lemongrass: 'sheath',
    papaya: 'scarred', cassava: 'scarred', breadfruit: 'smooth', starfruit: 'smooth', soursop: 'smooth', rambutan: 'smooth', jackfruit: 'smooth',
    mango: 'rough', avocado: 'rough', moringa: 'rough', guava: 'peeling', sisal: 'fibre', calamansi: 'thorny',
    bamboo: 'jointed', sugarcane: 'solidcane', rice: 'jointed', winged_bean: 'vine', passionfruit: 'vine', sweet_potato: 'vine',
    chili: 'herb', marigold: 'herb', peanuts: 'herb', dragonfruit: 'fleshy', pineapple: 'rosette', aloe: 'rosette',
    pandanus: 'stilt', tropical_almond: 'tiered', noni: 'smooth', takamaka: 'rough', beach_glory: 'vine', scaevola: 'herb',
    cerbera: 'smooth', jatropha: 'smooth', alocasia: 'scarred', gloriosa: 'vine', abrus: 'vine', thespesia: 'fibre', mangrove: 'stilt',
    casuarina: 'rough', fish_poison: 'rough', purslane: 'juicy'
  };

  // Identification key: the traits a player reads off the plant (sap & smell come from the field notes)
  const KEY_TRAITS = [
    { id: 'form', label: 'Growth form', opts: { palm: 'Palm: one unbranched trunk, crown of fronds', tree: 'Tree: woody trunk, branched crown', shrub: 'Shrub: several woody stems, low', giantherb: 'Giant soft-stemmed plant', herb: 'Low herb', cane: 'Grass, reed or cane', climber: 'Climbing or trailing vine', succulent: 'Succulent or cactus' } },
    { id: 'leaf', label: 'Leaves', opts: { pinnate: 'Feathery, many leaflets', fan: 'Round fan, pleated', notched: 'Two-lobed tip, like a goat\'s hoof', spoon: 'Fleshy spoon shape, in tufts at the tips', tendriltip: 'Narrow, the tip curls into a tendril', trifoliate: 'Three leaflets', lobed: 'Lobed like a hand', huge: 'Huge and undivided', simple: 'Ordinary simple leaf', heart: 'Heart-shaped', narrow: 'Long and narrow', sword: 'Stiff swords in a rosette', none: 'No leaves: green stems' } },
    { id: 'stem', label: 'Bark or stem (magnifier: Bark)', opts: { ringed: 'Ringed trunk, no branches', sheath: 'Soft stem of rolled leaf sheaths', scarred: 'Soft stem with big leaf scars or knobs', smooth: 'Smooth grey bark', rough: 'Rough, fissured or corky bark', peeling: 'Bark peeling in thin flakes', fibre: 'Bark tears off in long fibrous strips', thorny: 'Green twigs with thorns', jointed: 'Hollow jointed cane with nodes', solidcane: 'Solid, juicy jointed cane (not hollow)', vine: 'Thin twining or trailing stem', herb: 'Thin green herb stem', fleshy: 'Fleshy green stem with spines', juicy: 'Smooth, juicy reddish stem lying on the ground', rosette: 'No stem: leaves straight from the ground', stilt: 'Stands on stilt (prop) roots', tiered: 'Branches in flat tiers, like a pagoda' } },
    { id: 'fruit', label: 'Fruit or crop', opts: { nut: 'Large hard nut', ball: 'Hard round ball, one big seed', bunch: 'Long fruits in hanging bunches', scaly: 'Scaly or knobbly', spiny: 'Soft spines or hairs', smooth: 'Smooth and fleshy', ribbed: 'Sharp ribs, star-shaped slice', trunk: 'Huge knobbly fruits growing straight from the trunk', pod: 'Pods', grain: 'Grain heads', cone: 'Small woody cone', box: 'Big four-sided fruit, like a box', underground: 'Crop underground (tuber, root, rhizome)', flower: 'Showy flowers only', none: 'Nothing to see' } },
    { id: 'flower', label: 'Flowers (if any are open now, optional)', optional: true, opts: { white: 'White or cream', yellow: 'Yellow or orange', redpink: 'Red, pink or purple-red', purpleblue: 'Violet or blue', green: 'Small, greenish, easy to miss', none: 'Rarely or never flowers' } },
    { id: 'sap', label: 'Sap & smell (from your field notes, optional)', optional: true, opts: { milky: 'Milky or sticky sap', resin: 'Resinous sap', scent: 'Strong smell or bite', itch: 'Sap itches or burns', sweet: 'Sweet juice', plain: 'Nothing special' } }
  ];

  // Useful rainforest plants (gathered as materials, not grown)
  const JUNGLE_PLANTS = {
    resin: { name: 'Elemi Tree', scientific: 'Canarium luzonicum', cz: 'kanárník', origin: 'Native to the Philippines.', use: 'Source of elemi, a fragrant pale-yellow resin with a sharp pine and lemon-like scent. In this game it is melted with charcoal into hafting glue.' },
    rattan: { name: 'Rattan', scientific: 'Calamus', cz: 'rotan', origin: 'About 400 species, native to tropical and subtropical Asia, Africa and Australia.', use: 'Spiny climbing palms; many have spines that act as hooks for climbing. Their canes are rattan. In this game the thorns become fish hooks.' },
    chonta: { name: 'Peach Palm', scientific: 'Bactris gasipaes', cz: 'moukeň ztepilá', origin: 'Native to the tropical forests of Central and South America.', use: 'Spiny-stemmed palm. Its wood is a durable material for bows, arrows, fishing poles and harpoons.' },
    spiny_root: { name: 'Walking Palm', scientific: 'Socratea exorrhiza', cz: '', origin: 'Native to rainforests in tropical Central and South America.', use: 'Stands on stilt roots set with small conical spines; sections of the spiny roots are used as cassava graters.' }
  };

  // Every tree, palm and shrub can be felled (key L): the axe fells, then the knife strips the leaves and the machete cuts the branches.
  // fell/leafMins/branchMins: minutes; fw: wood from the branches, wet when fresh (0 = no branches); logs and extra: from the clean trunk.
  // A felled plant never grows back. sprout: days until the stump puts out leafy shoots (0 = it never sprouts: a single-stemmed
  // palm dies once its growing point is cut). The shoots give leaves only, never fruit; cut, they grow again after the same time.
  const TREE = (logs, leaves, sprout, extra) => ({ type: 'tree', fell: 60, leafMins: 30, branchMins: 40, fw: 3, logs, leaves: ['green_leaves', leaves], extra: extra || [], sprout, sproutLeaf: 'green_leaves' });
  const PALM = (logs, sprout, extra) => ({ type: 'palm', fell: 45, leafMins: 20, branchMins: 0, fw: 0, logs, leaves: ['palm_fronds', 3], extra: extra || [], sprout, sproutLeaf: 'palm_fronds' });
  const SHRUB = (fw, leaves, sprout) => ({ type: 'shrub', fell: 15, leafMins: 10, branchMins: 15, fw, logs: 0, leaves: ['green_leaves', leaves], extra: [], sprout, sproutLeaf: 'green_leaves' });
  const FELL_INFO = {
    coconut: PALM(2, 0), spiny_root: PALM(1, 0, [['spiny_root', 2]]), fan_palm: PALM(2, 0),
    chonta: Object.assign(PALM(0, 8, [['chonta', 3]]), { sproutNote: 'Peach palm grows in a clump: young suckers come up from its base.' }),
    papaya: { type: 'palm', fell: 15, leafMins: 10, branchMins: 0, fw: 0, logs: 0, leaves: ['green_leaves', 2], extra: [], sprout: 30, sproutLeaf: 'green_leaves', note: 'Papaya has a soft, hollow stem: no timber.' },
    breadfruit: Object.assign(TREE(2, 3, 25), { sproutNote: 'Breadfruit sends up shoots from its roots.' }),
    mango: TREE(2, 3, 14), jackfruit: TREE(2, 3, 20), avocado: TREE(2, 3, 14), resin: TREE(2, 3, 20, [['resin', 2]]),
    moringa: TREE(1, 2, 7), guava: TREE(1, 2, 7), starfruit: TREE(1, 2, 20), soursop: TREE(1, 2, 20), rambutan: TREE(1, 2, 20),
    cassava: SHRUB(1, 2, 7), chili: SHRUB(1, 1, 12), calamansi: SHRUB(2, 2, 15), sisal: SHRUB(2, 2, 10),
    pandanus: Object.assign(TREE(1, 2, 0), { sproutNote: 'A felled screw pine does not sprout again.' }), tropical_almond: TREE(2, 3, 20), takamaka: Object.assign(TREE(3, 3, 25), { sproutNote: 'Takamaka timber is the canoe wood: a felled tree takes decades to replace.' }),
    mangrove: Object.assign(TREE(1, 2, 0), { sproutNote: 'A felled red mangrove does not sprout again, and the shore it held starts to wash away.' }), cerbera: TREE(1, 2, 14), thespesia: TREE(2, 2, 10), noni: SHRUB(1, 2, 10), jatropha: SHRUB(1, 1, 7),
    casuarina: Object.assign(TREE(2, 1, 0), { greenFuel: true, sproutNote: 'She-oak hardly sprouts from a stump: an old felled tree is gone.' }), fish_poison: Object.assign(TREE(2, 3, 0), { sproutNote: 'The stump of this old tree stays bare.' })
  };

  const FAUNA = {
    fish: {
      id: 'fish', name: 'Small Reef Fish', biome: 'reef', color: '#4cc9e6', accent: '#ffe066',
      diurnal: 'any', fleeDist: 4.0, fleeSpeed: 2.2, respawnDays: 2,
      ecologyRole: 'Clean coastal protein & omega fats',
      desc: 'Agile tropical reef and stream fish rich in clean protein. Catch cleanly with a Bamboo Spear or set a passive Woven Fish Trap directly in shallow water. Some feed in the surf, where the waves stir up the sand: wade in along any beach and look for them.'
    },
    crab: {
      id: 'crab', name: 'Edible Island Crab', biome: 'beach', color: '#dc593b', accent: '#f4a85c',
      diurnal: 'any', fleeDist: 3.5, fleeSpeed: 1.6, respawnDays: 2.5,
      ecologyRole: 'Edible scavenger; raids ground food overnight',
      desc: 'Scuttles along sandy beaches and reef rocks. Great protein & electrolyte source, though crabs raid unguarded food kept out of Elevated Storage overnight.'
    },
    rodent: {
      id: 'rodent', name: 'Hooded Rat', biome: 'ground piles', color: '#f1ede4', accent: '#26221f',
      diurnal: 'dusk', fleeDist: 5.5, fleeSpeed: 2.8, respawnDays: 2.5,
      ecologyRole: 'Black-and-white hooded rat, descended from the laboratory rats of the research station that once stood here: small game, crop pest, or a tame companion',
      desc: 'White with a black hood and a black stripe down the back: its ancestors escaped from the laboratory of the research station that once stood on the island. At dusk and at night rats come to sniff at loose ground piles. Clever and curious. Wild ones raid unguarded crops and rations; a Spear, Bow or Rodent Snare gives lean small-game protein. Or tame one: with bare hands, offer peanuts, coconut, banana, rice or sweet potato again and again. A tame rat lives at your camp and sniffs out fallen fruit and nuts for you every morning (up to 3 rats).'
    },
    gecko: {
      id: 'gecko', name: 'Beneficial Camp Gecko', biome: 'shelter walls', color: '#7cd996', accent: '#f7e57c',
      diurnal: 'dusk', fleeDist: 0, fleeSpeed: 0.4, respawnDays: 1, petOnly: true,
      ecologyRole: 'Friendly insect-eater; reduces mosquitoes & crop pests',
      desc: 'Friendly dusk-active insect-eater that lives on the walls of shelters (the roof belongs to the spider). Lie down in your lean-to or hut at dusk or at night, some time after you have met the spider, and it comes out on the wall beside you; after that it is there every evening and night. Cannot be harmed—welcoming geckos and building shelter lowers camp mosquito and crop-insect pressure naturally.'
    },
    amethyst_spider: {
      id: 'amethyst_spider', name: 'Amethyst Spider', biome: 'webs under shelter roofs', color: '#2a1f3a', accent: '#b070ff',
      diurnal: 'any', fleeDist: 0, fleeSpeed: 0, respawnDays: 15, petOnly: true, web: true,
      ecologyRole: 'An orb-weaver that catches mosquitoes and moths in its web. (A legend of the island, related to the real Seychelles palm spider, Trichonephila inaurata, whose bite is harmless to people.)',
      desc: 'A large, quiet spider with long banded legs that spins a golden web in a corner of your shelter. Its eight eyes glow like amethysts in the dark. The islanders say: never swat it. Bring it moths caught at the firelight and it will trust you; then it catches the mosquitoes at night, and when you ask it, it spins a glowing violet thread towards something you do not have yet: material for a tool, or a plant you have not studied.'
    },
    cone_snail: {
      id: 'cone_snail', name: 'Textile Cone Snail', biome: 'reef flat', color: '#e8d8b0', accent: '#5a3a22',
      diurnal: 'any', fleeDist: 0, fleeSpeed: 0, respawnDays: 999, petOnly: true, reef: true, danger: true,
      ecologyRole: 'Venomous sea snail (Conus textile): hunts fish and snails with a venom harpoon; one of the most dangerous animals of the reef. Look, never touch',
      desc: 'A beautiful shell with a net of golden-brown "tents" on cream. Inside lives a hunter: it shoots a hollow, venom-filled harpoon from the narrow end, fast enough to pierce skin and gloves. The venom paralyses; people have died within hours. Never pick up a cone shell, not even an empty-looking one.'
    },
    stonefish: {
      id: 'stonefish', name: 'Reef Stonefish', biome: 'reef flat (hidden)', color: '#7a6a5a', accent: '#c8705a',
      diurnal: 'any', fleeDist: 0, fleeSpeed: 0, respawnDays: 999, petOnly: true, hidden: true, danger: true,
      ecologyRole: 'The most venomous fish in the world (Synanceia verrucosa): an ambush hunter that looks exactly like a lump of coral rubble',
      desc: 'Warty, mottled brown and grey, often overgrown with algae: you will not see it. Thirteen spines along its back carry venom; stepping on one causes terrible pain and swelling. First aid: soak the wound in water as hot as you can bear for 30 to 90 minutes (the heat breaks down the venom) and get to a doctor. On the reef flat, shuffle your feet and wear shoes.'
    },
    flying_fox: {
      id: 'flying_fox', name: 'Seychelles Flying Fox', biome: 'roost tree', color: '#3a2a22', accent: '#b07a3a',
      diurnal: 'night', fleeDist: 0, fleeSpeed: 0, respawnDays: 999, petOnly: true, roost: true,
      ecologyRole: 'Fruit bat (Pteropus seychellensis): pollinates night-opening flowers and spreads the seeds of fruit trees; protected, never food',
      desc: 'A big fruit bat with a fox-like face, a golden mantle and dark leathery wings about a metre across. By day the colony hangs head-down in a tall tree, squabbling and fanning itself; at dusk it flies out to the fruit trees. Bats carry pollen from flower to flower (banana, dragon fruit and many wild trees open their flowers at night for them) and drop or spit out the seeds far from the mother tree: that is how new fruit trees spread over the island. Look under the trees they visit in the morning.'
    },
    tortoise: {
      id: 'tortoise', name: 'Leopard Tortoise', biome: 'clearing', color: '#8a7a4a', accent: '#d8c48a',
      diurnal: 'day', fleeDist: 0, fleeSpeed: 0.25, respawnDays: 999, petOnly: true,
      ecologyRole: 'Land tortoise (Stigmochelys pardalis), once brought from East Africa by the colonists; a tameable companion, never food',
      desc: 'A land tortoise with a high, yellow shell spotted black like a leopard. It grazes grass and leaves and loves sweet fruit. To tame it, never attack it and offer food from your hand (right-click → Offer food): bananas work best, papaya, sweet potato, mango or Sea Hibiscus leaves too. Then name it and it moves to your camp.'
    }
  };

  /* Flowers: colour group (a trait of the key), when they open, who pollinates them, and how long the fruit takes after.
     season: 'all' = flowers most of the year (common in the humid tropics), 'wet' / 'dry' = only then (the fruit follows in the
     other season). col: the 3D flower colour. months: from flower to ripe fruit (0 = no fruit from flowers, the crop is a root or stem). */
  const F = (group, col, season, desc, by, months) => ({ group, col, season, desc, by, months });
  const FLOWERS = {
    coconut: F('yellow', '#efe2a0', 'all', 'small cream flowers on a branched spike that bursts from a woody sheath between the fronds', 'bees, wind', 12),
    banana: F('redpink', '#7a2a52', 'all', 'rows of cream flowers under big purple-red bracts: the hanging "banana heart"', 'bats and sunbirds in the wild; our seedless bananas need no pollen', 3),
    pineapple: F('purpleblue', '#8a5ac8', 'all', 'about a hundred violet-blue tubular flowers in a spiral; each turns into one "eye" of the fruit', 'hummingbirds in its homeland; here none, so no seeds', 5),
    papaya: F('white', '#f4efd8', 'all', 'fragrant cream star flowers; male trees hang them on long stalks, female trees hold big single flowers on the stem', 'night moths', 5),
    rice: F('green', '#b8c47a', 'all', 'tiny greenish florets that open for an hour in the morning', 'wind and self', 1),
    sweet_potato: F('redpink', '#c98ad8', 'all', 'lilac funnel flowers with a purple throat, like the morning glory', 'bees', 0),
    taro: F('none', '#e6d27a', 'all', 'a pale yellow spathe hidden among the leaves; cultivated taro rarely flowers', 'flies and beetles', 0),
    cassava: F('green', '#c8c27a', 'all', 'small greenish-yellow bells, often tinged purple', 'bees', 0),
    breadfruit: F('green', '#d8c45a', 'all', 'male flowers in yellow clubs, female flowers packed into a round green head that becomes the fruit', 'none needed: the cultivated form is seedless', 3),
    winged_bean: F('purpleblue', '#8aa0e8', 'all', 'pale blue pea flowers', 'bees', 1),
    peanuts: F('yellow', '#f2c83a', 'all', 'yellow pea flowers; after pollination the stalk ("peg") bends down and pushes the young pod into the soil', 'self', 3),
    moringa: F('white', '#f6f0d8', 'all', 'creamy-white, honey-scented flowers in loose sprays', 'bees and sunbirds', 2),
    avocado: F('green', '#d4d48a', 'dry', 'masses of tiny greenish-yellow flowers that open twice, first as female, then as male', 'bees', 7),
    guava: F('white', '#fbf8ec', 'all', 'white flowers with a brush of many stamens', 'bees', 4),
    calamansi: F('white', '#ffffff', 'all', 'small white, strongly scented orange blossoms', 'bees', 6),
    mango: F('yellow', '#e8c87a', 'wet', 'big upright sprays of tiny yellowish-pink flowers', 'flies and bees', 4),
    passionfruit: F('purpleblue', '#b07ad0', 'all', 'a white flower with a crown of purple-and-white wavy threads', 'carpenter bees', 3),
    jackfruit: F('green', '#9ab84a', 'all', 'small green flowers in clubs that grow straight from the trunk', 'small flies', 5),
    starfruit: F('redpink', '#d88ab8', 'all', 'tiny pink-purple bell flowers in clusters on the twigs', 'bees', 3),
    soursop: F('yellow', '#d8d87a', 'all', 'single flowers with three thick, fleshy yellow-green petals on the trunk and old branches', 'beetles', 5),
    dragonfruit: F('white', '#fffdf4', 'all', 'huge white flowers, as big as a plate, that open for one night only', 'bats and night moths', 1),
    rambutan: F('green', '#d8dca0', 'dry', 'tiny greenish-white flowers in sprays', 'bees', 4),
    lemongrass: F('none', '#c8b48a', 'all', 'rarely flowers in cultivation', 'wind', 0),
    chili: F('white', '#f6f6e8', 'all', 'small white star flowers that nod downwards', 'bees and self', 2),
    aloe: F('yellow', '#f2b43a', 'dry', 'yellow tubular flowers on a tall spike', 'sunbirds', 0),
    ginger: F('none', '#e8d07a', 'all', 'cultivated ginger rarely flowers', 'bees', 0),
    marigold: F('yellow', '#f29a1a', 'all', 'big pompon heads of orange-yellow petals', 'bees and butterflies', 0),
    bamboo: F('none', '#c8c48a', 'all', 'flowers only once in decades, then the whole clump may die', 'wind', 0),
    sisal: F('yellow', '#f2d02e', 'all', 'yellow cup flowers with a dark red eye that turn orange and red by evening and fall', 'bees and birds', 2),
    sugarcane: F('white', '#ece8d8', 'dry', 'a silky silver-white plume (the "arrow") at the top of the cane', 'wind', 0),
    fan_palm: F('yellow', '#e8d48a', 'all', 'small yellow flowers on long branched spikes from among the leaves', 'bees', 8),
    pandanus: F('white', '#f8f4e0', 'all', 'male trees carry fragrant white bracts, female trees a round head that becomes the fruit', 'wind and insects', 6),
    tropical_almond: F('white', '#f4f4dc', 'all', 'tiny white flowers on long thin spikes, the upper ones male', 'bees and flies', 3),
    noni: F('white', '#fbfbf2', 'all', 'small white tubular flowers that open a few at a time on the growing fruit head', 'bees', 4),
    takamaka: F('white', '#ffffff', 'all', 'fragrant white flowers with a golden tuft of stamens', 'bees', 6),
    beach_glory: F('redpink', '#d86ab0', 'all', 'pink-purple funnel flowers that open in the morning', 'bees', 0),
    scaevola: F('white', '#fbfaf0', 'all', 'white "half-flowers": all five petals on one side, as if cut in half', 'bees', 2),
    cerbera: F('white', '#fbf6ec', 'all', 'white star flowers with a pink or yellow eye, fragrant', 'moths', 4),
    jatropha: F('green', '#d4d47a', 'wet', 'small greenish-yellow flowers in clusters', 'bees', 3),
    alocasia: F('green', '#d8d8a0', 'all', 'a pale green-yellow spathe around a fleshy spike', 'flies and beetles', 0),
    gloriosa: F('redpink', '#e83a2a', 'wet', 'flame-red petals edged yellow, wavy and bent backwards', 'butterflies', 0),
    abrus: F('redpink', '#d890c8', 'all', 'small pink-purple pea flowers in clusters', 'bees', 2),
    mangrove: F('white', '#f2ecc8', 'all', 'small creamy four-petalled flowers with hairy petals, in pairs on short stalks', 'wind and small insects', 8),
    thespesia: F('yellow', '#f0d23a', 'all', 'yellow cup flowers with a dark red eye that turn pink by evening', 'bees', 2),
    casuarina: F('green', '#a86a4a', 'all', 'tiny flowers: the male ones in thin catkins, the female ones in small round heads on the same tree', 'wind', 5),
    fish_poison: F('white', '#f8dce4', 'all', 'white pompons as wide as a hand, with a mass of long threads tipped with pink; they open around sunset and last one night', 'moths and bats', 4),
    purslane: F('yellow', '#f2d02e', 'all', 'small yellow flowers with five notched petals, open for a few hours in bright sun', 'insects and self', 0)
  };

  /* Materials that can stand in for another in every cost (recipes, building sites, hut stages, boats):
     rattan canes are as good as bamboo for lashed frames, rafters, rafts and doors. */
  const SUBSTITUTES = { bamboo: ['rattan'], log: ['dry_log', 'driftwood_log'], driftwood_log: ['dry_log'], palm_fronds: ['woven_mat', 'straw', 'pandan_leaves', 'latanier'] };

  /* Where leaves for thatching come from besides the palms: in the rainforest the understorey palms and
     the big-leaved herbs give a few leaves at a time (key T or the right-click menu). */
  /* What grows on the far shore behind the volcano: [species, how many, lowest and highest ground in metres above the sea]. */
  const BACK_SHORE = [['casuarina', 12, 0.9, 3.6], ['fish_poison', 6, 1.0, 3.2], ['purslane', 12, 0.7, 3.4], ['coconut', 5, 0.7, 2.2], ['pandanus', 4, 0.7, 2.6], ['scaevola', 6, 0.6, 1.8],
    ['beach_glory', 5, 0.55, 1.4], ['tropical_almond', 3, 1.2, 3.6], ['noni', 3, 1.2, 3.8]];
  const THATCH = {
    item: 'palm_fronds', jungleYield: [2, 3], mins: 12, note: 'Cut a few big leaves from the understorey palms and wild bananas of the rainforest. Good thatch for a roof.',
    label: 'Thatch',
    /* Roof materials, best first: [real life of a roof in days, what it is]. The game compresses the days like growing times. */
    roof: {
      latanier: [2200, 'fan palm leaves laid like scales: the traditional roof of the Seychelles, 5 to 7 years'],
      pandan_leaves: [1800, 'dried screw-pine leaves folded over the battens and sewn: about 5 years'],
      straw: [1400, 'a thick layer of thatch grass (or cane leaves and rice straw): 3 to 4 years'],
      woven_mat: [540, 'coconut leaves plaited into mats (cadjan): 1 to 2 years'],
      palm_fronds: [180, 'loose palm and banana leaves: they dry, curl and tear within months']
    },
    // T (cut leaves) on these plants gives this roof material
    leafFrom: { coconut: 'palm_fronds', banana: 'palm_fronds', alocasia: 'palm_fronds', pandanus: 'pandan_leaves', fan_palm: 'latanier', sugarcane: 'straw', rice: 'straw' },
    grass: { id: 'straw', name: 'Thatch Grass', scientific: 'Imperata cylindrica', patches: 26, note: 'Cogon grass (alang-alang): tall, stiff, silvery-plumed grass of open clearings. Cut and bundled, it is the most common thatch of tropical Asia and Africa.' }
  };

  /* Crown shape of every broadleaf tree in 3D: [type, height m, limb reach m, limbs]. Types: spread (wide, flat-topped),
     dome (round, dense), airy (thin, open), tiered (branches in flat layers, like the tropical almond). */
  const CROWN = {
    mango: ['spread', 4.4, 3.6, 6], breadfruit: ['spread', 4.8, 3.6, 6], rambutan: ['spread', 3.8, 3.0, 5], takamaka: ['spread', 4.4, 3.8, 6],
    cerbera: ['spread', 3.4, 2.6, 5], thespesia: ['spread', 3.8, 3.0, 5], avocado: ['dome', 5.0, 2.4, 5], jackfruit: ['dome', 5.2, 2.6, 6],
    soursop: ['dome', 3.6, 2.0, 4], starfruit: ['dome', 3.0, 2.2, 5], guava: ['dome', 2.8, 2.2, 5], calamansi: ['dome', 2.4, 1.6, 4],
    moringa: ['airy', 4.4, 2.4, 6], mangrove: ['dome', 4.6, 2.2, 6], tropical_almond: ['tiered', 5.4, 3.8, 9], noni: ['dome', 2.6, 1.6, 4],
    casuarina: ['airy', 7.6, 2.5, 9], fish_poison: ['spread', 4.6, 3.4, 6]
  };

  /* Photo of the identified species (Wikimedia Commons search, loaded in the player's browser): the fruit of food plants,
     the leaves of the others. A value replaces the automatic query "<scientific name> fruit|leaves". */
  const PHOTO = {
    rice: 'Oryza sativa grains panicle', sweet_potato: 'Ipomoea batatas tubers', taro: 'Colocasia esculenta corms', cassava: 'Manihot esculenta roots',
    ginger: 'Zingiber officinale rhizome', peanuts: 'Arachis hypogaea pods', sugarcane: 'Saccharum officinarum stalks', lemongrass: 'Cymbopogon citratus leaves',
    bamboo: 'Bambusa vulgaris culms', aloe: 'Aloe vera leaves', moringa: 'Moringa oleifera pods', winged_bean: 'Psophocarpus tetragonolobus pods',
    chili: 'Capsicum frutescens fruits', marigold: 'Tagetes erecta flower', sisal: 'Hibiscus tiliaceus leaves', pandanus: 'Pandanus tectorius fruit', mangrove: 'Rhizophora mucronata propagules', casuarina: 'Casuarina equisetifolia cones', fish_poison: 'Barringtonia asiatica fruit', purslane: 'Portulaca oleracea plant'
  };

  return {
    id: 'indian-ocean', name: 'Indian Ocean island', nameCz: 'Ostrov v Indickém oceánu',
    PLANTS, PIT_PLANTS, PLANT_INFO, REAL_TIME, FAMILY, FAMILY_INFO, FAMILY_NOTES, MIMICS, MIMIC_NOTE, FRUIT_SEASON, ISLAND2,
    STEM, KEY_TRAITS, JUNGLE_PLANTS, FELL_INFO, FAUNA, FLOWERS, SUBSTITUTES, THATCH, BACK_SHORE, TIME_UNSURE, CROWN, PHOTO, EAT_AS, COST_AS
  };
})());
