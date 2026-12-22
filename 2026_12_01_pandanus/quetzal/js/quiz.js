/* Quetzal Divide: the questions of every task. Titles, texts and sources come from tasks.js (generated from the design document).
   A step: { q, a: [right answer, wrong answers...], h: what the notebook says after a first mistake, sp: species identified by this step,
   w: { index of a wrong answer: { end: text } | { cost: energy, t: text } } for choices that have consequences }. Answers are shuffled in the game. */
window.QD = window.QD || {};
QD.QUIZ = {
  '1.1': { img: ['d01_kozatka_stopa'], at: 'dawn', steps: [
    { q: 'How wide is the track?', a: ['About 114 cm or more', 'About 30 cm', 'About 60 cm'], h: 'Lay the machete across it again: about two lengths fit.' },
    { q: 'Which sea turtle came ashore?', a: ['Leatherback, Dermochelys coriacea', 'Loggerhead: alternating flippers, uneven prints', 'A black wood turtle from the river'], h: 'Only the largest of all sea turtles leaves a track this wide.', sp: 'dermochelys' }] },
  '1.2': { img: ['d01_lenochod_dvouprsty', 'd01_lenochod_triprsty'], steps: [
    { q: 'The first sloth has two claws on each forelimb. Which species is it?', a: ['Choloepus hoffmanni', 'Bradypus variegatus', 'Nasua narica'], h: 'Count the claws on the forelimbs, not on the hind limbs.', sp: 'choloepus' },
    { q: 'The second has three claws on each forelimb. What else confirms Bradypus variegatus?', a: ['A very dark stripe under the eye', 'A crest on the head', 'A ringed tail'], h: 'Point your binoculars at the face.', sp: 'bradypus' }] },
  '1.3': { img: ['d01_bazilisek'], steps: [
    { q: 'Which lizard runs upright across water and is bright green?', a: ['Basiliscus plumifrons', 'Sceloporus malachiticus', 'Basiliscus basiliscus'], h: 'One relative also runs on water, but it is brown. You may meet it on the other coast.', sp: 'plumifrons' },
    { q: 'There are crests on the head, the back and the tail. Male or female?', a: ['Male', 'Female', 'Impossible to say'], h: 'The female has a crest on the head only.' }] },
  '1.4': { img: ['d01_kolibrik_tzacatl'], steps: [
    { q: 'What do you write down about the tail and the bill?', a: ['Tail mostly chestnut; bill red and black', 'Tail white; bill all black', 'Tail golden green; bill yellow'], h: 'Wait until it chases a rival and spreads its tail.' },
    { q: 'Name the species.', a: ['Rufous-tailed hummingbird, Amazilia tzacatl', 'Snowcap, Microchera albocoronata', 'White-necked jacobin, Florisuga mellivora'], h: '"Rufous" means reddish brown.', sp: 'tzacatl' }] },
  '2.1': { img: ['d02_kajman'], steps: [
    { q: 'The mouth is closed. What do you look for first?', a: ['Whether a lower tooth is still visible', 'The length of the tail', 'The number of toes'], h: 'Neither the tail nor the toes will help you here. Look along the jaw line.' },
    { q: 'No lower tooth shows, and a bony ridge joins the eyes. Which animal is it?', a: ['Spectacled caiman, Caiman crocodilus', 'American crocodile, Crocodylus acutus', 'It cannot be decided'], h: 'Think of the bridge of a pair of glasses.', sp: 'caiman' }] },
  '2.1b': { img: ['d02_krokodyl'], steps: [
    { q: 'An hour later another one lies on the bank. The fourth lower tooth shows although the mouth is closed. Which animal is it?', a: ['American crocodile, Crocodylus acutus', 'Spectacled caiman, Caiman crocodilus', 'A caiman with a broken jaw'], h: 'Compare the tooth, not the size.', sp: 'crocodylus' },
    { q: 'What else fits a crocodile, although it would not settle the question on its own?', a: ['The narrow, triangular snout', 'The ridge between the eyes', 'The hinged shell'], h: 'The ridge belonged to the first animal, and both have a long snout. Look at its shape.' }] },
  '2.2': { img: ['d02_kinosternon'], at: 'dusk', steps: [
    { q: 'How can the turtle shut its shell so tightly?', a: ['The underside has a movable hinge', 'It fills the shell with water', 'It glues the shell with mud'], h: 'Look at the line that runs across the underside.' },
    { q: 'The jaws are cream-coloured. Which turtle is it?', a: ['White-lipped mud turtle, Kinosternon leucostomum', 'Black wood turtle, Rhinoclemmys funerea', 'Gray\'s slider, Trachemys grayi'], h: 'In the scientific name, "leuco-" means white and "stoma" means mouth.', sp: 'kinosternon' }] },
  '2.3': { img: ['d02_rhinoclemmys'], steps: [
    { q: 'What do you find on the head and feet?', a: ['Yellow stripes, a yellow, black-spotted chin and strongly webbed feet', 'A red spot behind the eye and no webbing', 'A plain grey head and flippers'], h: 'Look at the chin through your binoculars.' },
    { q: 'Name the turtle.', a: ['Black wood turtle, Rhinoclemmys funerea', 'White-lipped mud turtle, Kinosternon leucostomum', 'South American snapping turtle, Chelydra acutirostris'], h: 'It is dark, up to 32.5 cm long, and eats mostly plants.', sp: 'rhinoclemmys' }] },
  '2.4': { img: ['d02_kolibrik_prevostii'], steps: [
    { q: 'A dark stripe runs down the throat. Which species is it?', a: ['Green-breasted mango, Anthracothorax prevostii', 'Lesser violetear, Colibri cyanotus', 'Long-billed hermit, Phaethornis longirostris'], h: 'Its English name contains the name of a fruit.', sp: 'prevostii' },
    { q: 'How do you tell the male from the female?', a: ['His throat stripe is bordered with blue-green, hers with white', 'Only the male has the stripe', 'Only the female catches insects'], h: 'Both have the stripe. Look at what is next to it.' }] },
  '3.1': { img: ['d03_pralesnicka'], steps: [
    { q: 'Which frog is it?', a: ['Strawberry poison frog, Oophaga pumilio', 'Red-eyed tree frog, Agalychnis callidryas', 'Green-and-black poison frog, Dendrobates auratus'], h: 'A tiny red frog, active by day, on the ground.', sp: 'oophaga' },
    { q: 'Why can it afford to be so conspicuous?', a: ['The colour warns predators that it is poisonous', 'Predators cannot see red', 'It is faster than any predator'], h: 'Think about what a predator learns after one bad meal.' },
    { q: 'Where does the poison come from?', a: ['From its food: mites and ants', 'From red berries', 'From the mud'], h: 'The frog does not eat plants.' }] },
  '3.2': { img: ['d03_ocelot_stopa'], steps: [
    { q: 'Which conclusion does the evidence support best?', a: ['Probably an ocelot', 'Certainly an ocelot', 'A coati'], h: 'A young puma or jaguar may leave a print of the same size; a coati\'s print is longer than it is wide.', sp: 'leopardus' }] },
  '3.3': { img: ['d03_atta'], steps: [
    { q: 'You count three pairs of spines on the back. Which genus is it?', a: ['Atta', 'Acromyrmex, which has four pairs', 'Paraponera'], h: 'Count again: three pairs, not four.', sp: 'atta' },
    { q: 'What are the leaves for?', a: ['The ants grow a fungus on them and eat the fungus', 'The ants eat the leaves', 'The leaves line the nest against rain'], h: 'The colony farms its food.' }] },
  '3.4': { img: ['d03_psalmopoeus'], at: 'night', steps: [
    { q: 'Which genus of tarantula lives on trees and has orange hairs around its mouthparts?', a: ['Psalmopoeus', 'Abdomegaphobema', 'Atta'], h: 'The other tarantula of this crossing digs burrows in the ground.', sp: 'psalmopoeus' },
    { q: 'Would its hairs have to be singed off before cooking?', a: ['No, this genus has no urticating hairs', 'Yes, all tarantulas have urticating hairs', 'Yes, because of the orange colour'], h: 'Not every tarantula defends itself in the same way.' }], food: 'tarantula' },
  '3.5': { img: ['d03_kolibrik_florisuga'], steps: [
    { q: 'What is on the back of the male\'s neck?', a: ['A white band', 'A violet patch', 'A black collar'], h: 'The English name tells you.' },
    { q: 'Name the species.', a: ['White-necked jacobin, Florisuga mellivora', 'Green thorntail, Discosura conversii', 'White-crested coquette, Lophornis adorabilis'], h: 'Dark blue head, white belly, white tail with black tips.', sp: 'florisuga' }] },
  '4.1': { img: ['d04_krovinar'], steps: [
    { q: 'Broad, flat head; dark triangles with pale edges along the sides. Which snake is it?', a: ['Terciopelo, Bothrops asper', 'Northern boa, Boa imperator', 'Talamancan palm pitviper, Bothriechis nubestris'], h: 'It is brown, lies on the ground and is venomous.', sp: 'bothrops' },
    { q: 'What do you do?', a: ['Back away and go round it', 'Step over it', 'Push it aside with the machete'], h: '', w: {
      1: { end: 'You step over the snake. It strikes at your calf. The bite of a terciopelo needs a hospital, and the nearest one is a very long way off. Your radio brings help, but the crossing is over.' },
      2: { end: 'The blade touches the coils and the snake, cornered, strikes at your hand. The bite of a terciopelo needs a hospital. Your radio brings help, but the crossing is over.' } } }] },
  '4.2': { img: ['d04_paraponera'], steps: [
    { q: 'Which ants are these?', a: ['Bullet ants, Paraponera clavata', 'Leafcutter ants, Atta cephalotes', 'Termites'], h: 'Two to three centimetres long, and they carry no leaves.', sp: 'paraponera' },
    { q: 'Where is the nest likely to be, and what do you do?', a: ['At the foot of the tree: do not lean on it, walk on', 'In the canopy: it is safe to sit down', 'In the next tree: rest here quietly'], h: '', w: {
      1: { cost: 22, t: 'You sit down on the nest. One sting is enough: for hours the pain is all you can think of.' },
      2: { cost: 22, t: 'You lean back and are stung on the shoulder. The pain lasts for hours.' } } }] },
  '4.3': { img: ['d04_socratea'], steps: [
    { q: 'Name the palm.', a: ['Walking palm, Socratea exorrhiza', 'Coconut palm, Cocos nucifera', 'Gumbo-limbo, Bursera simaruba'], h: 'Its English name repeats the guidebook\'s claim.', sp: 'socratea' },
    { q: 'The guidebook says it walks. Your verdict?', a: ['A myth', 'Proven', 'Not yet studied'], h: 'It has been studied, more than once.' }] },
  '4.4': { img: ['d04_kolibrik_longirostris'], steps: [
    { q: 'Name the species with the long, curved bill and the long, white-tipped tail.', a: ['Long-billed hermit, Phaethornis longirostris', 'Snowcap, Microchera albocoronata', 'Rufous-tailed hummingbird, Amazilia tzacatl'], h: 'Hermits have curved bills.', sp: 'longirostris' },
    { q: 'Why do they gather here?', a: ['The males sing at a lek to attract females', 'They share one nest', 'They are sheltering from the rain'], h: 'All the singers are males.' }] },
  '5.1': { img: ['d05_tukani'], steps: [
    { q: 'Who croaks like a tree frog?', a: ['Keel-billed toucan: green bill with a red tip', 'Yellow-throated toucan: larger, two-toned bill', 'Both birds'], h: 'The larger bird yelps.', sp: 'sulfuratus' },
    { q: 'Whose loud yelping is written "Dios te dé"?', a: ['Yellow-throated toucan, Ramphastos ambiguus', 'Keel-billed toucan, Ramphastos sulfuratus', 'Montezuma oropendola, Psarocolius montezuma'], h: 'It is the larger of the two toucans.', sp: 'ambiguus' }] },
  '5.2': { img: ['d05_vrestan'], at: 'dawn', steps: [
    { q: 'You see black monkeys with long, paler hair along their sides. Who roared?', a: ['Mantled howler, Alouatta palliata', 'A jaguar', 'Panamanian white-faced capuchin, Cebus imitator'], h: 'The sound comes from the canopy.', sp: 'alouatta' },
    { q: 'What makes the roar so loud?', a: ['A hollow bone in the throat', 'The echo of the valley', 'Several animals beating on trunks'], h: 'The amplifier is part of the animal.' }] },
  '5.3': { img: ['d05_psarocolius'], steps: [
    { q: 'Name the bird.', a: ['Montezuma oropendola, Psarocolius montezuma', 'Three-wattled bellbird, Procnias tricarunculatus', 'Black-faced solitaire, Myadestes melanops'], h: 'A large chestnut bird with a yellow tail.', sp: 'psarocolius' },
    { q: 'Who wove the nests?', a: ['Only the females', 'Only the males', 'Both parents together'], h: 'The male is busy bowing.' }] },
  '5.4': { img: ['d05_kolibrik_heliodoxa'], steps: [
    { q: 'Which three marks do you find on the male?', a: ['White spot behind the eye, small violet-blue throat patch, forked tail', 'White crown, copper body, short tail', 'Red bill, chestnut tail, green throat'], h: 'Look behind the eye first.' },
    { q: 'Name the species.', a: ['Green-crowned brilliant, Heliodoxa jacula', 'Green hermit, Phaethornis guy', 'Green thorntail, Discosura conversii'], h: 'It usually perches to feed.', sp: 'heliodoxa' }] },
  '6.1': { img: ['d06_nosal'], steps: [
    { q: 'What are they?', a: ['White-nosed coatis, Nasua narica', 'Cacomistles, Bassariscus sumichrasti', 'Tayras, Eira barbara'], h: 'Active by day, in a group, ringed tails held upright.', sp: 'nasua' },
    { q: 'Who is probably missing from the band?', a: ['Adult males', 'Adult females', 'Young animals'], h: 'Bands consist of females and young.' }] },
  '6.2': { img: ['d06_aguti'], steps: [
    { q: 'Name the animal.', a: ['Central American agouti, Dasyprocta punctata', 'Red-tailed squirrel, Sciurus granatensis', 'White-nosed coati, Nasua narica'], h: 'A large rodent with almost no tail.', sp: 'dasyprocta' },
    { q: 'How does burying seeds help the forest?', a: ['It spreads the seeds through the forest', 'It keeps the soil free of roots', 'It poisons competing trees'], h: 'The seeds do not stay under the tree they fell from.' }] },
  '6.3': { img: ['d06_megaphobema'], steps: [
    { q: 'Name the tarantula.', a: ['Costa Rican red leg, Abdomegaphobema mesomelas', 'Costa Rican orange mouth, Psalmopoeus reduncus', 'It cannot be a tarantula: they live only on trees'], h: 'This one lives in a burrow.', sp: 'mesomelas' },
    { q: 'What defence does it have that the tree tarantula lacks?', a: ['Urticating hairs', 'Wings', 'A hard shell'], h: 'Remember the question of singeing.' }], food: 'tarantulaHairy' },
  '6.4': { img: ['d06_kolibrik_striigularis'], steps: [
    { q: 'Which hermit is it?', a: ['Stripe-throated hermit, Phaethornis striigularis', 'Long-billed hermit, Phaethornis longirostris', 'Green hermit, Phaethornis guy'], h: 'Only 9 to 10 cm long; the other two are much larger.', sp: 'striigularis' }] },
  '7.1': { img: ['d07_tayra'], steps: [
    { q: 'Name the thief.', a: ['Tayra, Eira barbara', 'White-nosed coati, Nasua narica', 'Mantled howler, Alouatta palliata'], h: 'Long, dark body, paler head, bushy tail without rings.', sp: 'eira' },
    { q: 'Why did it not eat the plantains at once?', a: ['They were unripe: it came back when they had softened', 'It does not eat fruit', 'It was saving them for its prey'], h: 'What changes in a green plantain within a few days?' }], food: 'plantain' },
  '7.2': { img: ['d07_morpho'], steps: [
    { q: 'Two species or one?', a: ['One: blue above, brown with eyespots below', 'Two: one blue, one brown', 'One, but the blue one is always the female'], h: 'Watch it open and close its wings.' },
    { q: 'Name the butterfly.', a: ['Blue morpho, Morpho helenor', 'Automeris', 'Atta cephalotes'], h: 'Its English name begins with the colour you saw first.', sp: 'morpho' }] },
  '7.3': { img: ['d07_chelydra'], steps: [
    { q: 'Which turtle is it?', a: ['South American snapping turtle, Chelydra acutirostris', 'White-lipped mud turtle, Kinosternon leucostomum', 'Black wood turtle, Rhinoclemmys funerea'], h: 'A long tail and an open mouth.', sp: 'chelydra' },
    { q: 'How does its underside differ from that of the mud turtle?', a: ['Cross-shaped, without a hinge', 'Larger, with two hinges', 'There is no difference'], h: 'The mud turtle can shut its shell. This one cannot.' }] },
  '7.4': { img: ['d07_kolibrik_guy'], steps: [
    { q: 'Two species or one?', a: ['One: the grey bird is the female', 'Two: the green one and the grey one', 'One: the grey bird is a chick'], h: 'In hummingbirds the sexes often differ.' },
    { q: 'Name the species.', a: ['Green hermit, Phaethornis guy', 'Stripe-throated hermit, Phaethornis striigularis', 'Lesser violetear, Colibri cyanotus'], h: 'A large hermit, and the male is dark green.', sp: 'guy' }] },
  '8.1': { img: ['d08_procnias'], steps: [
    { q: 'Who makes this sound?', a: ['Three-wattled bellbird, Procnias tricarunculatus', 'Resplendent quetzal, Pharomachrus mocinno', 'Keel-billed toucan, Ramphastos sulfuratus'], h: 'Listen: it rings like something struck.', sp: 'procnias' },
    { q: 'What hangs from the male\'s bill?', a: ['Three thin wattles', 'A piece of nesting material', 'A red pouch'], h: 'The English name counts them.' }] },
  '8.2': { img: ['d08_agalychnis'], steps: [
    { q: 'Name the frog.', a: ['Red-eyed tree frog, Agalychnis callidryas', 'Strawberry poison frog, Oophaga pumilio', 'Green-and-black poison frog, Dendrobates auratus'], h: 'Look at the eyes.', sp: 'agalychnis' },
    { q: 'Is it a poison frog like the one on Day 3?', a: ['No: it is nocturnal and hides its colours by day', 'Yes: all bright frogs are poison frogs', 'Yes: its feet are orange'], h: 'The poison frog shows its colours all day long.' }] },
  '8.3': { img: ['d08_vydra_trus'], steps: [
    { q: 'Who most probably left it?', a: ['A Neotropical otter, Lontra longicaudis', 'An agouti', 'A caiman'], h: 'Fish scales and crab shell, on a rock in the river.', sp: 'lontra' },
    { q: 'Why in such an obvious place?', a: ['It is a scent mark', 'To hide it from fish', 'By accident'], h: 'It is a message for others of its kind.' }] },
  '8.4': { img: ['d08_kolibrik_discosura'], steps: [
    { q: 'Name the species.', a: ['Green thorntail, Discosura conversii', 'White-crested coquette, Lophornis adorabilis', 'Stripe-tailed hummingbird, Eupherusa eximia'], h: 'The tail is long, thin and deeply forked, like thorns.', sp: 'discosura' },
    { q: 'What pale mark crosses the rump?', a: ['A white band', 'A yellow spot', 'Three white dots'], h: 'It is visible even in flight.' }] },
  '9.1': { img: ['d09_tapir_stopa'], steps: [
    { q: 'Four toes in front, three behind. Whose prints are these?', a: ['Baird\'s tapir, Tapirus bairdii', 'Collared peccary, Dicotyles tajacu', 'Puma, Puma concolor'], h: 'A peccary leaves two toes, a puma a round pad.', sp: 'tapirus' }] },
  '9.2': { img: ['d09_semnornis'], steps: [
    { q: 'What do you notice about the bill?', a: ['Silvery grey to bluish, with a dark tip and a notch', 'Green with a red tip', 'Orange and slender'], h: 'The English name begins with "prong".' },
    { q: 'Name the species.', a: ['Prong-billed barbet, Semnornis frantzii', 'Montezuma oropendola, Psarocolius montezuma', 'Black-faced solitaire, Myadestes melanops'], h: 'A pair sings together, and others join in.', sp: 'semnornis' }] },
  '9.3': { img: ['d09_gunnera'], steps: [
    { q: 'Which genus is it?', a: ['Gunnera', 'Socratea', 'Bursera'], h: 'In English it is called poor man\'s umbrella.', sp: 'gunnera' },
    { q: 'Which partners may live inside it, and what do they supply?', a: ['Cyanobacteria, which supply nitrogen', 'Ants, which supply leaves', 'Fungi, which supply light'], h: 'They can take a gas from the air and make it usable.' }] },
  '9.4': { img: ['d09_kolibrik_microchera'], steps: [
    { q: 'Where exactly is the white mark?', a: ['On the forehead and crown', 'Behind the eye', 'Across the rump'], h: 'Think of a mountain in winter.' },
    { q: 'Name the species.', a: ['Snowcap, Microchera albocoronata', 'White-necked jacobin, Florisuga mellivora', 'White-crested coquette, Lophornis adorabilis'], h: 'Snow on top.', sp: 'microchera' }] },
  '10.1': { img: ['d10_kvesal'], steps: [
    { q: 'What are the long green plumes?', a: ['Feathers that cover the tail', 'The tail itself', 'Hanging moss'], h: 'Look underneath: there is another set of feathers.' },
    { q: 'Name the bird and its sex.', a: ['Resplendent quetzal, Pharomachrus mocinno, male', 'Resplendent quetzal, Pharomachrus mocinno, female', 'Lesson\'s motmot, Momotus lessonii, male'], h: 'Only one sex has the long plumes.', sp: 'pharomachrus' },
    { q: 'What does it do with the avocado stones?', a: ['It brings them up again and so spreads the trees', 'It crushes them', 'It buries them'], h: 'It swallows the fruit whole.' }] },
  '10.2': { img: ['d10_sceloporus'], steps: [
    { q: 'Identify the lizard.', a: ['Green spiny lizard, Sceloporus malachiticus', 'Green basilisk, Basiliscus plumifrons', 'Common basilisk, Basiliscus basiliscus'], h: 'Rough, spiny scales, and no stream in sight.', sp: 'malachiticus' },
    { q: 'Does it lay eggs?', a: ['No, the young are born live', 'Yes, in the sand', 'Yes, in water'], h: 'This species is an exception.' }] },
  '10.3': { img: ['d10_myadestes'], at: 'dusk', steps: [
    { q: 'Which colours do you check?', a: ['Black face, orange bill and legs', 'White face, yellow bill, grey legs', 'Red face, black bill and legs'], h: 'Bill and legs share a colour.' },
    { q: 'Name the singer.', a: ['Black-faced solitaire, Myadestes melanops', 'Sooty thrush, Turdus nigrescens', 'Three-wattled bellbird, Procnias tricarunculatus'], h: 'Flute-like notes, a slate-grey bird, a black face.', sp: 'myadestes' }] },
  '10.4': { img: ['d10_kolibrik_lampornis'], steps: [
    { q: 'Which mark do male and female share?', a: ['A pale stripe behind the eye', 'The purple throat', 'The green crown'], h: 'The female has no purple.' },
    { q: 'Name the species.', a: ['Purple-throated mountain-gem, Lampornis calolaemus', 'Fiery-throated hummingbird, Panterpe insignis', 'Lesser violetear, Colibri cyanotus'], h: 'The male\'s throat gives the name.', sp: 'lampornis' }] },
  '11.1': { img: ['d11_bassariscus'], at: 'night', steps: [
    { q: 'What is it?', a: ['Cacomistle, Bassariscus sumichrasti', 'White-nosed coati, Nasua narica', 'Ocelot, Leopardus pardalis'], h: 'A coati is active by day; an ocelot has a spotted coat.', sp: 'bassariscus' },
    { q: 'Describe the tail.', a: ['Banded, with the bands merging into black at the tip', 'Plain brown', 'Spotted, with a white tip'], h: 'Follow it to the very end.' }] },
  '11.2': { img: ['d11_bolitoglossa'], at: 'dusk', steps: [
    { q: 'Lizard or salamander?', a: ['Salamander: soft, moist skin without scales', 'Lizard: it has a tail', 'Neither: it is a frog'], h: 'Look at the skin, not the shape.', sp: 'bolitoglossa' },
    { q: 'How does it breathe?', a: ['Through its skin: it has no lungs', 'Through gills', 'With large lungs'], h: 'The whole family lacks one organ.' },
    { q: 'And the moss?', a: ['Put it back where it was', 'Take it for your bed', 'Throw it aside'], h: 'The animal needs its roof more than you do.' }] },
  '11.3': { img: ['d11_turdus'], steps: [
    { q: 'What do you find on the dark bird?', a: ['White iris, yellow-orange bill, orange legs', 'Dark iris, dark bill, dark legs', 'Red iris, black bill, grey legs'], h: 'The mountain thrush is the one with dark bare parts.' },
    { q: 'Name it.', a: ['Sooty thrush, Turdus nigrescens', 'Mountain thrush, Turdus plebejus', 'Black-faced solitaire, Myadestes melanops'], h: 'Its name refers to soot.', sp: 'nigrescens' }] },
  '11.4': { img: ['d11_kolibrik_panterpe'], steps: [
    { q: 'What appears when it turns towards you?', a: ['A coppery orange glow on the throat, under a blue crown', 'A white collar and a red crown', 'Violet patches on the neck'], h: 'Think of fire.' },
    { q: 'Name the species.', a: ['Fiery-throated hummingbird, Panterpe insignis', 'Purple-throated mountain-gem, Lampornis calolaemus', 'Blue-throated goldentail, Chlorestes eliciae'], h: 'The throat gives the name.', sp: 'panterpe' }] },
  '12.1': { img: ['d12_bothriechis'], steps: [
    { q: 'Give the genus.', a: ['Bothriechis', 'Bothrops', 'Boa'], h: 'A slim, green tree viper.', sp: 'bothriechis' },
    { q: 'Can you be certain of the species from its colour?', a: ['No: another species looks almost the same and is told apart by its scales', 'Yes: no other viper is green', 'Yes, if it is a male'], h: 'Bothriechis nigroviridis looks almost the same.' },
    { q: 'You need that branch to steady yourself. What now?', a: ['Keep your hands away and find another way down', 'Hold the branch further along', 'Shake the branch until the snake falls'], h: '', w: {
      1: { end: 'Your hand closes on the branch and the snake strikes. A viper bite needs a hospital. Your radio brings help, but the crossing is over.' },
      2: { end: 'The snake does not fall. It strikes. A viper bite needs a hospital. The crossing is over.' } } }] },
  '12.2': { img: ['d12_puma_stopa'], steps: [
    { q: 'How many lobes does the back of the heel pad have?', a: ['Three', 'One notch, two lobes', 'None'], h: 'Look at the rear edge of the largest mark.' },
    { q: 'Whose print is it?', a: ['Puma, Puma concolor', 'Dog', 'Ocelot, Leopardus pardalis'], h: 'A dog usually leaves claw marks; an ocelot\'s print is about 5 cm.', sp: 'puma' }] },
  '12.3': { img: ['d12_automeris'], steps: [
    { q: 'What do you do?', a: ['Leave it alone: the hollow spines break off and sting', 'Singe it and eat it', 'Pick it up: caterpillars are harmless'], h: '', sp: 'automeris', w: {
      1: { cost: 14, t: 'You burn your fingers and some spines are still there. Your hand and lips sting for hours, and you have learned nothing about whether it was edible.' },
      2: { cost: 18, t: 'The spines break off in your skin. The hand burns and swells.' } } }] },
  '12.4': { img: ['d12_kolibrik_colibri'], steps: [
    { q: 'What colour are the patches?', a: ['Violet', 'White', 'Orange'], h: 'The English name tells you: violet ears.' },
    { q: 'Name the species.', a: ['Lesser violetear, Colibri cyanotus', 'Purple-throated mountain-gem, Lampornis calolaemus', 'Scaly-breasted hummingbird, Phaeochroa cuvierii'], h: 'It repeats the same dry note from a bare twig.', sp: 'colibri' }] },
  '13.1': { img: ['d13_pekari_stopy'], steps: [
    { q: 'Deer or peccary?', a: ['Peccary: blunt tips and a strong smell', 'Deer: two toes', 'Tapir: many prints'], h: 'A deer\'s print narrows towards the front.', sp: 'dicotyles' },
    { q: 'Where does the smell come from?', a: ['From a gland on the back', 'From the mud', 'From rotting fruit'], h: 'The animal releases it when alarmed.' }] },
  '13.2': { img: ['d13_veverka'], steps: [
    { q: 'Name the animal.', a: ['Red-tailed squirrel, Sciurus granatensis', 'Central American agouti, Dasyprocta punctata', 'Cacomistle, Bassariscus sumichrasti'], h: 'A bushy tail, up in a tree, in daylight.', sp: 'sciurus' },
    { q: 'Has it chosen a hard nut because there was nothing softer?', a: ['Probably not: in central Panama it prefers hard-shelled nuts to softer ones', 'Yes, always', 'It cannot tell them apart'], h: 'There is a study from central Panama.' }] },
  '13.3': { img: ['d13_momot'], steps: [
    { q: 'What do you see at the tip of the tail?', a: ['Two feathers ending in rackets', 'A white fork', 'A black ball'], h: 'Bare shafts, then small blades.' },
    { q: 'Black crown with a blue border, a deep double hoot. Which bird is it?', a: ['Lesson\'s motmot, Momotus lessonii', 'Resplendent quetzal, Pharomachrus mocinno', 'Yellow-throated toucan, Ramphastos ambiguus'], h: 'Its tail swings like a pendulum.', sp: 'momotus' }] },
  '13.4': { img: ['d13_kolibrik_eupherusa'], steps: [
    { q: 'Which colour shows on the folded wing?', a: ['Cinnamon', 'Violet', 'White'], h: 'It is also a spice.' },
    { q: 'Name the species.', a: ['Stripe-tailed hummingbird, Eupherusa eximia', 'Green-crowned brilliant, Heliodoxa jacula', 'Rufous-tailed hummingbird, Amazilia tzacatl'], h: 'White flashes in the spread tail.', sp: 'eupherusa' }] },
  '14.1': { img: ['d14_malpa'], steps: [
    { q: 'Identify the monkeys.', a: ['Panamanian white-faced capuchin, Cebus imitator', 'Mantled howler, Alouatta palliata', 'Central American squirrel monkey, Saimiri oerstedii'], h: 'Black body, pale face and shoulders.', sp: 'cebus' },
    { q: 'Which conclusion is best supported?', a: ['It may protect them, but this is not certain', 'It is a proven medicine', 'It is only play'], h: 'There are several explanations, and none is settled.' }] },
  '14.2': { img: ['d14_bursera'], steps: [
    { q: 'Name the tree.', a: ['Gumbo-limbo, Bursera simaruba', 'Walking palm, Socratea exorrhiza', 'Poor man\'s umbrella, Gunnera insignis'], h: 'Shiny red bark that peels.', sp: 'bursera' },
    { q: 'Why "tourist tree"?', a: ['It is red and peeling, like sunburnt skin', 'Tourists plant it', 'It grows only near hotels'], h: 'Imagine a first day on the beach without sun cream.' }] },
  '14.3': { img: ['d14_dendrobates'], steps: [
    { q: 'Name the frog.', a: ['Green-and-black poison frog, Dendrobates auratus', 'Strawberry poison frog, Oophaga pumilio', 'Red-eyed tree frog, Agalychnis callidryas'], h: 'The description is its English name.', sp: 'auratus' },
    { q: 'Which parent looks after the tadpoles, and how?', a: ['Here the father carries them to water; in the red frog the mother feeds them', 'In both species the mother carries them', 'Neither species cares for them'], h: 'The two species divide the work differently.' }] },
  '14.4': { img: ['d14_kolibrik_lophornis'], steps: [
    { q: 'Name the species.', a: ['White-crested coquette, Lophornis adorabilis', 'Snowcap, Microchera albocoronata', 'Green thorntail, Discosura conversii'], h: 'A crest and long cheek tufts.', sp: 'lophornis' },
    { q: 'Male or female?', a: ['Male', 'Female', 'The sexes look alike'], h: 'The female has neither crest nor tufts.' }] },
  '15.1': { img: ['d15_boa'], steps: [
    { q: 'Identify the snake.', a: ['Northern boa, Boa imperator', 'Terciopelo, Bothrops asper', 'Talamancan palm pitviper, Bothriechis nubestris'], h: 'Dark saddles on the back, no pale-edged triangles on the sides.', sp: 'boa' },
    { q: 'How does it kill?', a: ['By constriction', 'With venom', 'By drowning its prey'], h: 'It has no venom.' },
    { q: 'The branch hangs over your path. What do you do?', a: ['Keep your distance and go round', 'Lift it off the branch', 'Drive it away with the machete'], h: '', w: {
      1: { cost: 16, t: 'It has no venom, but it bites hard, and the wound has to be cleaned and dressed.' },
      2: { cost: 16, t: 'The snake strikes in defence. There is no venom, but the bite is deep and dirty.' } } }] },
  '15.2': { img: ['d15_ara'], steps: [
    { q: 'Which colour lies between the red and the blue on the wing?', a: ['Yellow', 'Green only', 'White'], h: 'Look at the upper side of the wing.' },
    { q: 'Name the bird.', a: ['Scarlet macaw, Ara macao', 'Ara chloropterus', 'Montezuma oropendola, Psarocolius montezuma'], h: 'The similar species has no yellow on the wing.', sp: 'ara' }] },
  '15.3': { img: ['d15_basiliscus'], steps: [
    { q: 'Name this runner.', a: ['Common basilisk, Basiliscus basiliscus', 'Green basilisk, Basiliscus plumifrons', 'Green spiny lizard, Sceloporus malachiticus'], h: 'Brown, with pale stripes on the lip and sides.', sp: 'basiliscus' },
    { q: 'Who runs further on water?', a: ['Young animals: 10 to 20 m', 'Adults: 10 to 20 m', 'All the same'], h: 'Weight matters.' }] },
  '15.4': { img: ['d15_kolibrik_chlorestes'], steps: [
    { q: 'What colour is the tail?', a: ['Metallic golden green', 'Chestnut', 'White with black tips'], h: 'It shines like metal.' },
    { q: 'Name the species.', a: ['Blue-throated goldentail, Chlorestes eliciae', 'Rufous-tailed hummingbird, Amazilia tzacatl', 'Fiery-throated hummingbird, Panterpe insignis'], h: 'The name joins the throat and the tail.', sp: 'chlorestes' }] },
  '16.1': { img: ['d02_krokodyl'], steps: [
    { q: 'Identify the reptile.', a: ['American crocodile, Crocodylus acutus', 'Spectacled caiman, Caiman crocodilus', 'It is only a log'], h: 'You learned this on Day 2: the tooth.', sp: 'crocodylus' },
    { q: 'How do you reach the other side?', a: ['Wait and cross far upstream in daylight', 'Swim', 'Raft past at dusk'], h: '', w: {
      1: { end: 'You are halfway across when the water behind you moves. A crocodile is faster than any swimmer. You were in sight of the Pacific.' },
      2: { end: 'Dusk is when it begins to hunt. The raft tips, and the river does the rest. You were in sight of the Pacific.' } } }] },
  '16.2': { img: ['d16_saimiri'], steps: [
    { q: 'Name the monkey.', a: ['Central American squirrel monkey, Saimiri oerstedii', 'Panamanian white-faced capuchin, Cebus imitator', 'Mantled howler, Alouatta palliata'], h: 'Small, with an orange back and a black cap.', sp: 'saimiri' },
    { q: 'What do the birds want?', a: ['Insects and small animals that the monkeys disturb', 'The monkeys\' young', 'Protection from the rain'], h: 'The troop makes everything in the leaves jump.' }] },
  '16.3': { img: ['d16_trachemys'], steps: [
    { q: 'Name the turtle.', a: ['Gray\'s slider, Trachemys grayi', 'Black wood turtle, Rhinoclemmys funerea', 'White-lipped mud turtle, Kinosternon leucostomum'], h: 'It basks on a log and slides off when disturbed.', sp: 'trachemys' },
    { q: 'Is the stripe wide or narrow just behind the eye?', a: ['Narrow: much narrower there than further back', 'Wide: it narrows further back', 'There is no stripe'], h: 'On the Pacific side it is unbroken.' }] },
  '16.4': { img: ['d16_coenobita'], at: 'night', steps: [
    { q: 'Who is inside?', a: ['Pacific hermit crabs, Coenobita compressus', 'Living sea snails', 'Young turtles'], h: 'They have legs and claws.', sp: 'coenobita' },
    { q: 'Did they make the shells?', a: ['No: a snail did, and another hermit crab remodelled it', 'Yes, from sand', 'Yes, like all crabs'], h: 'The shell has had several owners.' }] },
  '16.5': { img: ['d16_kolibrik_phaeochroa'], steps: [
    { q: 'What do you see on the breast and the tail corners?', a: ['Pale edges like scales; white tail tips', 'A purple bib; a red tail', 'A white collar; black corners'], h: 'Look at the edge of each feather.' },
    { q: 'Name the species.', a: ['Scaly-breasted hummingbird, Phaeochroa cuvierii', 'Green-breasted mango, Anthracothorax prevostii', 'Green-crowned brilliant, Heliodoxa jacula'], h: 'The breast gives the name.', sp: 'phaeochroa' }] }
};
