/* Quetzal Divide: stages, zones, kit, camp sites and events. Distances and heights are in track.js.
   Chances of rain, energy and times are game estimates; the wet east and the drier west follow the March figures in the design document. */
window.QD = window.QD || {};
QD.ZONES = {
  lowland:  { name: 'Caribbean lowland', img: 'krajina_1_karibska_nizina', rain: 0.55, cold: 0, color: '#1f7a5c' },
  foothill: { name: 'Foothills', img: 'krajina_2_podhuri', rain: 0.5, cold: 0, color: '#4f8a2f' },
  cloud:    { name: 'Cloud forest', img: 'krajina_3_mlzny_les', rain: 0.65, cold: 1, color: '#4a7392' },
  paramo:   { name: 'Páramo', img: 'krajina_6_paramo', credit: 'Photo: <a href="https://commons.wikimedia.org/wiki/File:152cerrodelamuerte.JPG" target="_blank" rel="noopener">Jimfbleak</a>, CC BY-SA 3.0, cropped', rain: 0.5, cold: 1.6, color: '#8a8f3c' },
  slope:    { name: 'Pacific slope', img: 'krajina_4_pacificky_svah', rain: 0.3, cold: 0.5, color: '#a86a1c' },
  pacific:  { name: 'Pacific lowland', img: 'krajina_5_pacificka_nizina', rain: 0.25, cold: 0, color: '#a3152e' }
};
const STAGE_TEXT = [
  ['lowland', 'The turtle beach', 'The Caribbean is behind you. Between you and the other ocean lie 173 kilometres and a mountain range.'],
  ['lowland', 'Slow water', 'Flat, wet country. The rivers here run against you, back to the sea you have left.'],
  ['lowland', 'The red frog', 'The ground begins to rise, so gently that you notice it only on the map.'],
  ['foothill', 'Look down', 'The first real climb. Watch where you put your feet, and your hands.'],
  ['foothill', 'Voices in the canopy', 'Up and down along the ridges. You hear far more than you see.'],
  ['foothill', 'Diggers and gardeners', 'A day on the forest floor, among animals that dig, bury and hide.'],
  ['foothill', 'The thief', 'The streams are faster now, and the nights a little cooler.'],
  ['foothill', 'The bell', 'You pass a thousand metres above the sea. The leaves are dripping even when it does not rain.'],
  ['cloud', 'Into the mist', 'Cloud drifts between the trunks, and every branch carries a garden of its own.'],
  ['cloud', 'The green streamers', 'Steep, soaked and quiet. This is quetzal country.'],
  ['cloud', 'The divide', 'Today the water changes sides. Beyond the pass every stream runs to the Pacific.'],
  ['slope', 'Over the ridge', 'A cold morning. Somewhere along this ridge runs the Interamericana.'],
  ['slope', 'Downhill', 'Your knees are complaining. The air is getting warmer and drier with every hour.'],
  ['pacific', 'Red bark', 'A different forest: lighter, drier, full of monkeys.'],
  ['pacific', 'Downstream', 'For the first time the river is going your way.'],
  ['pacific', 'The other ocean', 'You can smell salt. One river mouth is left between you and the beach.']
];
// the Hard route differs in these stages
const STAGE_HARD = {
  10: ['cloud', 'The green streamers', 'Steep, soaked and quiet. This is quetzal country, and today the ground hardly ever stops rising.'],
  11: ['paramo', 'The last trees', 'The oaks grow shorter and shorter, and then there are none. Tonight you sleep at three thousand metres.'],
  12: ['paramo', 'Above the forest', 'Wind, grass and dwarf bamboo. The ridge rises to 3,359 metres, and somewhere along it runs the Interamericana. Beyond it every stream runs to the Pacific.'],
  13: ['slope', 'Downhill', 'More than a thousand metres down in one day. Your knees are complaining, but every hour is warmer than the last.']
};
// chooses the route: the pass at 2,400 m, or the ridge above 3,000 m
QD.setRoute = hard => { const T = hard ? QD.TRACK_HARD : QD.TRACK; QD.HARD = !!hard; QD.STAGES = STAGE_TEXT.map((t, i) => { const s = (hard && STAGE_HARD[i + 1]) || t; return { n: i + 1, zone: s[0], title: s[1], intro: s[2], km: T[i].km, pts: T[i].pts }; }); };
QD.setRoute(false);

/* need: always carried; def: ticked at the start */
QD.KIT = [
  { id: 'pack', kg: 1.5, name: 'Backpack', need: 1, why: 'Holds everything else.' },
  { id: 'clothes', kg: 2.0, name: 'Clothes and rain jacket', need: 1, why: 'One dry set is kept for the night.' },
  { id: 'compass', kg: 0.2, name: 'Compass and paper map', need: 1, why: 'The map is in a waterproof case. You choose your own bearing.' },
  { id: 'optics', kg: 0.6, name: 'Binoculars, notebook, torch, radio', need: 1, why: 'To see, to write it down, and to call for help once.' },
  { id: 'tarp', kg: 1.0, name: 'Tarpaulin and cord', def: 1, why: 'Lets you build a shelter where nature offers none.' },
  { id: 'machete', kg: 0.6, name: 'Machete', def: 1, why: 'Without it, building a shelter takes much longer.' },
  { id: 'tablets', kg: 0.1, name: 'Water-purification tablets, enough for 10 days', def: 1, why: 'Make water safe without a fire, if you give them time to work.' },
  { id: 'fire', kg: 0.3, name: 'Lighter, fire steel and a light pot', def: 1, why: 'Fire boils water, cooks what you catch and dries clothes.' },
  { id: 'aid', kg: 0.4, name: 'First-aid kit', def: 1, why: 'Halves the harm done by stings, bites and falls.' },
  { id: 'line', kg: 0.1, name: 'Fishing line and hooks', def: 1, why: 'The surest food on the way.' },
  { id: 'meat', kg: 1.2, days: 2, name: 'Dried meat and nuts, two days', def: 1, why: 'Protein and fat, ready to eat without a fire.' },
  { id: 'grain', kg: 1.2, days: 2, name: 'Oats, rice and nuts, two days', def: 1, why: 'Carbohydrates for the climbs. Rice needs a fire.' },
  { id: 'mat', kg: 0.5, name: 'Sleeping mat', def: 0, why: 'Keeps you off the cold ground. You sleep better, above all in the mountains.' }
];
QD.BASE = { water: 1.2, bars: 0.3, ration: 0.6, kcal: 2600, body: 65 };   // kg: full bottle, four bars, food for one day; kcal in that food; kg: the walker

/* Camp sites: [what you see, natural shelter?, quality 0 bad, 1 fair, 2 good, what you find when you inspect it] */
QD.SITES = {
  low: [
    ['A space between two tall buttress roots of a giant tree', 1, 2, 'Dry leaf litter, no holes, no ants, and no dead branches overhead. The roots keep the wind off.'],
    ['A low rise twenty metres from the stream, between two trees that would carry a bed off the ground', 0, 2, 'No flood marks on the trunks, and enough poles for a raised bed.'],
    ['A flat, open sandbank right beside the water', 0, 0, 'Fresh driftwood lies higher than your knees. After one storm in the hills this bank is river.'],
    ['A hollow at the foot of an old tree', 1, 0, 'Two dark openings among the roots, and something has slid in and out of them. Not an empty house.'],
    ['A clearing under a huge dead tree', 0, 0, 'Pieces of the crown lie all around. The next one could fall tonight.'],
    ['A patch of level ground among palms', 0, 1, 'Level but soggy. You could sleep here, but not well.']
  ],
  hill: [
    ['A rock overhang above the path', 1, 2, 'The floor is dry dust, the roof is solid and no fresh stones lie below it. You sweep the corners with a stick: no snakes, no scorpions.'],
    ['A rock overhang beside a gully', 1, 0, 'Sharp, fresh stones cover the floor and a dark streak of water runs down the back wall.'],
    ['A shelf on the slope with young trees at both ends', 0, 2, 'Well drained and out of the wind. There are plenty of straight poles.'],
    ['The dry bed of a small stream', 0, 0, 'Wet leaves hang in the bushes at the height of your chest. When it rains, this bed fills.'],
    ['A space between buttress roots, open to the west', 1, 1, 'Clean and dry, but the wind blows straight in.'],
    ['A crack under a boulder', 1, 0, 'You put your light inside first. A scorpion is hanging from the ceiling, and it is not alone.']
  ],
  high: [
    ['A rock overhang facing away from the wind', 1, 2, 'Dry floor, sound roof, no water marks. There is room for a thick bed of cut branches.'],
    ['A level place in the lee of a fallen oak', 0, 2, 'The trunk stops the wind, and dead branches will keep you off the cold ground.'],
    ['The open top of the ridge, with a wide view', 0, 0, 'The grass lies flat from the wind. You would be wet and freezing by midnight.'],
    ['A mossy hollow, soft as a mattress', 0, 0, 'Press the moss and water rises round your boot. Cold air will settle here.'],
    ['An overhang at the foot of a broken cliff', 1, 0, 'New, pale scars on the rock above and fresh blocks below. It is still coming down.'],
    ['A stand of bamboo on a gentle slope', 0, 1, 'Sheltered from the wind, but it drips all night.']
  ],
  paramo: [
    ['A hollow behind a wall of boulders, out of the wind', 1, 2, 'Dry gravel, and the rocks stop the wind. There is room for a thick bed of grass and branches.'],
    ['The last clump of stunted oaks below the ridge', 0, 2, 'The trunks break the wind, and there is dead wood on the ground.'],
    ['The flat top of the ridge', 0, 0, 'Nothing taller than your knee grows here, and that is not by chance. The wind never stops.'],
    ['The floor of a small basin', 0, 0, 'It looks sheltered, but cold air flows downhill and collects here. The ground is a sponge.'],
    ['A bank beside a bog', 0, 0, 'Every footprint fills with water. You would be lying in it by midnight.'],
    ['A thicket of dwarf bamboo', 0, 1, 'It takes the edge off the wind. The rest comes through.']
  ]
};

/* Events between the tasks. A choice: [label, outcome text, { min, energy, km, wet, end }]. rainOnly: happens only on a wet day. */
QD.EVENTS = {
  canal: { stage: 2, title: 'The canal', img: 'krajina_1_karibska_nizina', text: 'A canal of still, brown water blocks the way. It is about thirty metres wide, and you cannot see the bottom. A few hundred metres upstream bamboo grows on the bank.',
    c: [['Build a small bamboo raft and pole across', 'It takes an hour and a half, but you and your pack arrive dry, and nothing in the water takes any interest in you.', { min: 90, energy: -5 }],
        ['Follow the bank until the canal narrows', 'Two hours of mud and detours. In the end a fallen trunk lets you cross.', { min: 120, energy: -9 }],
        ['Swim, pushing the pack ahead of you', 'You have just learned what lies on these banks with its mouth closed. Halfway across, one of the logs is no longer where it was. You reach the far side shaking and soaked, with nothing worse than a fright. This time.', { min: 25, energy: -20, wet: 1 }]] },
  plantation: { stage: 5, title: 'Lights below', img: 'krajina_2_podhuri', text: 'Dogs are barking. Through the trees you see straight rows of crops, a roof and a light. People. If they see you, the crossing no longer counts.',
    c: [['Stay in the forest and go round in a wide arc', 'An extra hour through thick undergrowth. The barking fades behind you.', { min: 60, energy: -6 }],
        ['Wait until dark and slip along the edge of the field', 'The dogs know you are there long before you reach the field. A torch comes on, and a friendly voice asks whether you are lost. You have been found.', { end: 'You were discovered at the edge of a plantation. The farmer gave you coffee and a lift to the nearest town. It was very kind, and it ended the crossing.' }],
        ['Walk straight through: the place looks empty', 'It is not empty.', { end: 'You were discovered in the middle of a plantation. The crossing had to be made without contact with people, so it ends here.' }]] },
  flood: { stage: 9, rainOnly: 1, title: 'High water', img: 'krajina_3_mlzny_les', text: 'It has been raining since morning. The stream you have to cross is brown and loud, and you can hear stones rolling along its bed.',
    c: [['Wait for the water to go down', 'You sit under a Gunnera leaf for two hours. The stream drops as quickly as it rose, and you wade across at a wide, shallow place.', { min: 120, energy: -3 }],
        ['Climb upstream to where the stream divides', 'A steep hour, but the two smaller streams can be crossed from stone to stone.', { min: 70, energy: -9 }],
        ['Cross now, quickly', 'The water takes your legs. You are carried against a boulder and crawl out twenty metres further down, bruised and soaked.', { min: 20, energy: -30, wet: 1, hurt: 1 }]] },
  highway: { stage: 12, title: 'The Interamericana', img: 'krajina_4_pacificky_svah', text: 'Headlights sweep through the mist. The road runs along the ridge and there is no way round it. Lorries pass every few minutes. You lie in the wet bushes and study it.',
    c: [['Watch the traffic, wait for thick mist and a gap, then cross at a bend with cover on both sides', 'You count the minutes between the engines. The mist closes in, the road falls silent, and twelve quick steps later you are in the forest again. Nobody saw you.', { min: 50, energy: -3 }],
        ['Run across at once', 'You burst out of the bushes in front of a lorry. The brakes scream, the driver jumps down, and he is already calling for help on his phone.', { end: 'You were seen on the Interamericana, and the driver reported a lost hiker. The crossing had to be made without contact with people, so it ends here.' }],
        ['Follow the road until there is an easier place', 'You walk on the verge for ten minutes. The third car stops. "Do you need a lift?"', { end: 'You were found walking along the Interamericana. The crossing had to be made without contact with people, so it ends here.' }]] },
  raft: { stage: 15, title: 'The river goes your way', img: 'krajina_4_pacificky_svah', text: 'The river is broad, slow and flows towards the Pacific. There is bamboo on the bank. A raft would save your legs. But you know who else likes slow, warm rivers.',
    c: [['Stay on foot', 'The path along the bank is dry and easy. You keep a good distance from the water.', { min: 0, energy: 0 }],
        ['Build a solid raft, travel in full daylight and stay in the middle', 'It takes two hours to build. Then the forest slides past while you rest, and you land long before dusk.', { min: 160, energy: 4, km: 4 }],
        ['Tie a few canes together and drift until evening', 'The canes come apart at the first snag. You lose an hour, some skin and a good deal of confidence.', { min: 100, energy: -22, wet: 1, hurt: 1 }]] }
};
