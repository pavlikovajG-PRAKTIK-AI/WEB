/* Thera: the seven stops on a slowing time line, the six clues, the assembly and the endings (data only).
   Time left before the eruption falls to one third at every stop: 365, 122, 41, 13.5, 4.5, 1.5, 0.5 days.
   The player never sees these numbers, only how much time has passed since the last stop.
   The ORDER earthquake > repairs > departure > thin pumice > return and clearing > eruption is attested
   (Manning 2022); the exact intervals are reconstructed for the game.
   evidence: attested = found in the excavations; inferred = the researchers' interpretation;
             general = a warning sign of volcanoes in general, not recorded for Thera; fiction = invented. */
window.TH = window.TH || {};
TH.DAYS_LEFT = [365, 121.7, 40.6, 13.5, 4.5, 1.5, 0.5];

TH.STAGES = [
  { id: 'quake', time: 'After the great earthquake', gap: null, minute: 9 * 60, spawn: [-2, 212, -0.75],
    title: 'The broken stairs', clue: 'stairs', quake: 0.7, fx: { rubble: true }, people: 6,
    text: 'A great earthquake has shaken Akrotiri. Nobody can remember a worse one. All over the town people are clearing rubble and propping up walls. A neighbour calls you: something has happened to the stone stairs of the big house.',
    goal: 'Find the broken stairs and look at them closely.',
    teach: 'Walk with <b>W A S D</b> or the arrow keys. Move the cursor towards the edge of the view to turn. Press <b>E</b> or click to use what is in front of you.' },
  { id: 'tremors', time: 'Eight months later', gap: '8 months', minute: 17 * 60, spawn: [-114, 224, 0.65],
    title: 'The ground does not rest', clue: 'tremors', quake: 0.4, fx: {}, people: 8,
    text: 'Most houses have been repaired, and painters are at work again. But the ground has started to tremble. Outside your house stands a jar that rattles at every shock, and beside it lies the clay tablet on which you count them.',
    goal: 'Go to the clay tablet outside your house and count the tremors.',
    teach: '<b>J</b> opens your journal. Everything you find out is written there, with a label that says how we know it.' },
  { id: 'spring', time: 'Twelve weeks later', gap: '12 weeks', minute: 7 * 60 + 30, spawn: [-62, 92, 0],
    title: 'The spring has changed', clue: 'spring', quake: 0.3, fx: { spring: { flow: 0.35, murk: 0.75, warm: 1 }, haze: 0.1 }, people: 5,
    text: 'The women who fetch water have come back with empty jars. They say that the spring is wrong. Some families have had enough: they have packed their jewellery and sailed away.',
    goal: 'Walk to the spring and compare it with your old notes.',
    teach: '<b>I</b> means “study”: use it on plants, animals and objects. What you study appears in the painters’ guide (<b>G</b>).' },
  { id: 'pumice', time: 'Four weeks later', gap: '4 weeks', minute: 11 * 60, spawn: [-34, 246, -0.6],
    title: 'Grey stones from the sky', clue: 'pumice', quake: 0.35, fx: { ash: 0.8, haze: 0.4, plume: 0.12, spring: { flow: 0.3, murk: 0.8, warm: 1 } }, ashStops: 45, people: 4,
    text: 'In the night there was a sound like distant thunder. This morning light grey stones and dust are falling on the roofs. There is a thin column of smoke in the north. Then, slowly, the fall stops.',
    goal: 'Pick up the grey stones by the water bowl in the square and test them.',
    teach: '<b>M</b> opens the map. <b>B</b> shows the evidence you have noted down.' },
  { id: 'shore', time: 'Nine days later', gap: '9 days', minute: 10 * 60, spawn: [106, 284, -2.2],
    title: 'It is all over. Or is it?', clue: 'shore', quake: 0, fx: { beds: true, spring: { flow: 0.3, murk: 0.8, warm: 1 } }, people: 9,
    text: 'It has been quiet for days. Some of the people who had left are back. They sweep the dust from the streets and carry beds out of the damaged houses. “It is over,” they say. You are not so sure, and you go down to the harbour.',
    goal: 'Check the mooring post at the harbour. Last year you cut a mark into it.',
    teach: 'The painted houses in the town are open: press <b>E</b> at a door to see the wall paintings. You do not have to, but they are worth it.' },
  { id: 'ground', time: 'Three days later', gap: '3 days', minute: 15 * 60, spawn: [-30, 136, 0.35],
    title: 'The hot ground', clue: 'ground', quake: 0.9, fx: { ash: 0.35, haze: 0.45, plume: 0.15, steam: true, beds: true, spring: { flow: 0.05, murk: 1, warm: 1 } }, people: 5,
    text: 'The shaking is back, much stronger, and it hardly ever stops. A shepherd says that the ground is smoking on the slope above the town. This is your last chance to look for anything you have missed.',
    goal: 'Go to the smoking ground above the town. Do not go too close.',
    teach: '<b>F1</b> opens your decisions: what you could do now, and what speaks for and against it.' },
  { id: 'assembly', time: 'The next morning', gap: '1 day', minute: 7 * 60, spawn: [-38, 252, -0.8],
    title: 'The assembly', clue: null, quake: 0.8, fx: { ash: 0.45, haze: 0.5, plume: 0.2, beds: true, steam: true, spring: { flow: 0, murk: 1, warm: 1 } }, people: 16,
    text: 'You have asked everybody to come to the square in front of the West House. The ships are in the harbour. If the people believe you, they can leave today. If they do not, they will stay.',
    goal: 'Walk into the square and speak to the people.',
    teach: 'You need everything you have found. Press <b>B</b> and look through your evidence once more.' }
];

/* Every clue: claims = three readings of the same evidence. fit: right | over (claims too much) | under (misses the point) */
TH.CLUES = {
  stairs: { icon: '🪨', name: 'The broken stairs', stage: 0, evidence: 'attested', place: 'the big house (Complex Delta)',
    fact: 'Every stone step has cracked in the middle, and the halves have sunk towards the wall.',
    question: 'What do the broken stairs show?',
    claims: [
      { fit: 'over', t: 'They prove that the volcano will erupt.', why: 'Earthquakes break stairs in many places where there is no volcano at all.' },
      { fit: 'right', t: 'They show how violent the earthquake was. It may be the first sign of something bigger.', why: 'Good. You separate what you can see (a violent earthquake) from what you suspect (“may be”).' },
      { fit: 'under', t: 'They show that the builders were careless.', why: 'The builders of Akrotiri knew earthquakes well: some walls were strengthened with timber frames. Solid stone steps do not crack like this by themselves.' }],
    real: 'This is real. The staircase of Complex Delta can still be seen at Akrotiri. The excavator calls it a vivid picture of the effects of the major earthquake that preceded the eruption. The game places the stairs against the outside of the house, so that you can walk up to them; this is a simplification.', sources: ['doumas2016'] },
  tremors: { icon: '🏺', name: 'The tablet with the tremors', stage: 1, evidence: 'inferred', place: 'your household',
    fact: 'Last month you counted two weak tremors in a week. This week there were seven, and some were strong.',
    question: 'What does your tablet show?',
    claims: [
      { fit: 'right', t: 'The tremors are becoming more frequent and stronger.', why: 'Exactly. One tremor says little. A change over time says much more, and you can show it because you counted.' },
      { fit: 'under', t: 'There are always tremors here, so this is normal.', why: 'Tremors are normal here, but this is not the normal number. Compare the two weeks again.' },
      { fit: 'over', t: 'There will be exactly fourteen tremors next week.', why: 'You cannot know that. A pattern lets you say “more”, not “exactly how many”.' }],
    real: 'More frequent and stronger earthquakes are on the list of warning signs of the U.S. Geological Survey. For Thera, renewed earthquakes are one explanation that researchers suggest for why the town was abandoned.', sources: ['usgsFaq', 'manning2022'] },
  spring: { icon: '💧', name: 'Water from the spring', stage: 2, evidence: 'general', place: 'the spring above the town',
    fact: 'The water used to be cold and clear. Now it is warm and cloudy, there is much less of it, and it smells of rotten eggs.',
    question: 'What could explain all of these changes together?',
    claims: [
      { fit: 'under', t: 'It rained in the hills, so the water is muddy.', why: 'Rain could make the water cloudy. It would not make it warm, and it would bring more water, not less.' },
      { fit: 'over', t: 'The gods have certainly poisoned the water.', why: '“Certainly” needs evidence. You have measured heat and smell, not gods.' },
      { fit: 'right', t: 'Heat and gas are probably rising from below.', why: 'Yes. One cause explains the warmth and the smell together, and “probably” is the right strength.' }],
    real: 'Invented for the game. Observatories do watch heat and gas at volcanoes, but nothing is recorded about a spring at Akrotiri.', sources: ['usgsFaq', 'usgs'] },
  pumice: { icon: '🌋', name: 'The stone that floats', stage: 3, evidence: 'attested', place: 'the square by the West House',
    fact: 'The grey stones are full of tiny bubbles and so light that they float on water.',
    question: 'What do the floating stones show?',
    claims: [
      { fit: 'over', t: 'The volcano has erupted, so now it is empty and safe.', why: 'A small eruption does not mean that a volcano is empty. It can also be only the beginning.' },
      { fit: 'under', t: 'The wind has blown dust here from a dry field.', why: 'Field dust sinks in water and has no bubbles. These stones came from somewhere else.' },
      { fit: 'right', t: 'They came out of the volcano, so it is already active.', why: 'Right. This is direct evidence: pumice is volcanic glass that was full of gas when it cooled.' }],
    real: 'This is real. Four thin layers of pumice lie under the thick layers of the great eruption. The first explosions came some days to weeks before the main eruption.', sources: ['manning2022', 'karstens2023'] },
  shore: { icon: '🌊', name: 'The mark on the mooring post', stage: 4, evidence: 'general', place: 'the harbour',
    fact: 'Your mark used to be at the water line. Now it is three hands above the water. On the beach in the west, the water line has not changed.',
    question: 'What has moved?',
    claims: [
      { fit: 'under', t: 'The sea has gone down everywhere.', why: 'Then the water line on the western beach would have moved too, and it has not.' },
      { fit: 'right', t: 'The land under the harbour has risen, although it has been quiet.', why: 'Excellent. You used the second beach as a control. Something is still pushing from below: quiet does not mean safe.' },
      { fit: 'over', t: 'The whole island is about to float away.', why: 'You have measured one harbour, not the whole island.' }],
    real: 'Invented for the game, but it does happen. In 1994 the sea bed at Rabaul in Papua New Guinea had risen out of the water by dawn on the day of the eruption.', sources: ['usgsFaq', 'gvn1994'] },
  ground: { icon: '♨️', name: 'The wet leaf that steamed', stage: 5, evidence: 'general', place: 'the slope above the town',
    fact: 'Steam comes out of cracks that were not there before. A wet leaf thrown onto the ground hissed and dried at once.',
    question: 'What does the hot ground show?',
    claims: [
      { fit: 'right', t: 'Great heat has come very close to the surface. We should leave now.', why: 'Yes. You cannot name the day, but every sign points the same way, and waiting is the greater risk.' },
      { fit: 'over', t: 'The eruption will begin at noon tomorrow.', why: 'Nobody can say that, not even today. The signs tell us that the danger is growing, not the hour.' },
      { fit: 'under', t: 'Shepherds have lit a fire here.', why: 'A fire leaves ash and charcoal. Here, steam comes out of new cracks in the ground.' }],
    real: 'Invented for the game. Steam and new areas of hot ground are on the list of warning signs of the U.S. Geological Survey. In reality keep far away: such ground can burn you, and the gas can kill.', sources: ['usgsFaq'] }
};
/* A false clue: it feels like a sign but shows nothing. */
TH.OMEN = { id: 'omen', icon: '🦉', name: 'The owl that called three times', fact: 'Your neighbour heard an owl call three times and says that it means bad luck.',
  why: 'An owl calls three times on many nights when nothing happens. This is an omen, not evidence.' };

/* The assembly: objections in order; the player picks a card, then a sentence. */
TH.OBJECTIONS = [
  { who: 'An old fisherman', t: 'The earth has always shaken here. My grandfather used to laugh about it.', clue: 'tremors',
    says: [['right', 'Yes, but the tremors are now more frequent and stronger than they used to be.'], ['over', 'The tremors prove that we will all be dead tomorrow.'], ['under', 'I have a bad feeling about these tremors.']] },
  { who: 'A master builder', t: 'The great earthquake was a year ago. We have repaired the houses. Why bring it up again?', clue: 'stairs',
    says: [['under', 'Those stairs were ugly in any case.'], ['right', 'It cracked solid stone, and it has not been the last. It may have been the first sign.'], ['over', 'Broken stairs always mean that a volcano will erupt.']] },
  { who: 'A woman with a water jar', t: 'The spring is only muddy after the rain. It will clear.', clue: 'spring',
    says: [['over', 'The water is poisoned, and everyone who drank it will certainly die.'], ['under', 'I do not like the taste.'], ['right', 'Rain would not make the water warm. Heat is probably rising from below.']] },
  { who: 'A baker', t: 'A little dust never hurt anyone. We swept it up, and that was that.', clue: 'pumice',
    says: [['right', 'This is not dust. It floats, and it is full of bubbles. It came out of the volcano, so the volcano is already active.'], ['under', 'It made my clothes dirty.'], ['over', 'The next stones will be as big as houses.']] },
  { who: 'A man who has come back', t: 'It was quiet for nine days. The danger has passed.', clue: 'shore',
    says: [['over', 'The harbour will be a mountain by tonight.'], ['right', 'Even in those quiet days the land under the harbour was rising. Quiet does not mean safe.'], ['under', 'Nine days is not very long.']] },
  { who: 'A ship’s captain', t: 'Then let us wait and see. We can always sail next week.', clue: 'ground',
    says: [['under', 'My feet were hot up there.'], ['over', 'The eruption will start tomorrow at noon.'], ['right', 'Nobody can tell the day. But the ground is now hot enough to boil water, every sign points the same way, and the ships are ready today.']] }
];
TH.MISTAKES_ALLOWED = 2;

/* Loading the ships: hours of work. The people need water and food; daylight is limited. */
TH.DAYLIGHT = 9;
TH.CARGO = [
  { id: 'water', icon: '🏺', name: 'Jars of drinking water', h: 2.5, need: true }, { id: 'food', icon: '🍞', name: 'Barley, pulses and olives', h: 2, need: true },
  { id: 'jewels', icon: '📿', name: 'Jewellery and valuables', h: 1 }, { id: 'tools', icon: '🔨', name: 'Bronze tools', h: 1.5 },
  { id: 'goats', icon: '🐐', name: 'A few goats', h: 2 }, { id: 'beds', icon: '🛏️', name: 'The beds from the square', h: 4 }, { id: 'pithoi', icon: '⚱️', name: 'The great storage jars', h: 5 }
];

/* What the villagers say when you talk to them (E), by stop. */
TH.TALK = [
  ['We have been carrying stones since dawn. Mind your step!', 'My mother’s house has lost its whole upper floor.', 'Have you seen the stairs of the big house? Go and look.'],
  ['Did you feel that? The jars were rattling again last night.', 'We have only just finished the plaster.', 'You are the one who counts the tremors, aren’t you? How many is it now?'],
  ['My sister’s family sailed this morning. They took all their jewellery.', 'I walked to the spring and came back with nothing.', 'The whole hillside smells of rotten eggs.'],
  ['I heard an owl call three times last night. It means bad luck, believe me!', 'Stones from the sky! And they weigh nothing.', 'It is stopping. You see? It is stopping.'],
  ['We have come back. It is over.', 'Help me with this bed, will you? We are putting them outside until the walls are safe.', 'Nine quiet days. What more do you want?'],
  ['I cannot sleep. The ground never stops.', 'The shepherd has brought his goats down. He will not go up there again.', 'If you have something to say, say it to everybody. Tomorrow, in the square.'],
  ['We are listening.', 'Speak, then. What have you found?', 'I hope that you have more than a feeling.']
];
TH.PHOTOS = {
  stairs: { file: 'img/stairs.jpg', shot: 'stairs', title: 'The broken stairs', cap: 'The staircase of Complex Delta, cracked by the earthquake before the eruption.', credit: 'Photo: Zde, Wikimedia Commons, CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Staircase,_Akrotiri,_Cenotaph_Square,_176453.jpg' },
  square: { file: 'img/square.jpg', shot: 'square', title: 'The square', cap: 'Triangle Square and the West House today, under the roof that protects the excavation. The assembly is invented; the place is real.', credit: 'Photo: Zde, Wikimedia Commons, CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Triangle_Square_with_the_West_House,_Akrotiri,_176462.jpg' },
  spring: { file: 'img/spring.jpg', shot: null, title: 'A painted room', cap: 'The Spring Fresco: red lilies and swallows. It was left behind on the walls when the people went.', credit: 'Photo: Jebulon, Wikimedia Commons, CC0', url: 'https://commons.wikimedia.org/wiki/File:Spring_fresco_Akrotiri_NAMA.jpg' }
};
