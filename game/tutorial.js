// ---------- Tutorial: one small room per lesson, each closed by a door that opens once you have done it ----------
// Lessons run from left to right. at: where things are, measured from the left edge of the room.
// foes: enemies as [type, at, how far they may walk each way]. They come back until the lesson is done.
// calm foes do not shoot or jump. start(g, t): gets the player ready. done(g, t): true once learned. count: progress to show.
// g is the game, and t counts what happened in this lesson.
const ROOM = 448, GROUND = 608;
const LESSONS = [
  { name: 'WALK', text: 'Hold the Right arrow or D to walk right.\nLeft arrow or A walks left.', done: (g, t) => g.player.x > t.x + 220 },
  { name: 'JUMP', text: 'Press Space, Up or W to jump. Hold it to jump higher.\nGet all 3 gems. In a real level, gems open the gate to the boss.',
    decks: [[144, 560], [272, 512]], gems: [[90, GROUND], [192, 560], [320, 512]], count: g => [g.gems, 3], done: g => g.gems >= 3 },
  { name: 'DROP DOWN', text: 'Jump onto a platform. Then hold Down (or S) and press Jump\nto drop through it.', decks: [[144, 560], [272, 512]], done: g => !!g.dropFrom },
  { name: 'WALL JUMP', text: 'Jump between the two walls and hold toward one to slide on it.\nPress Jump to leap to the other wall. Do it again to get the gem.',
    walls: [[176, 400, 32, 160], [272, 400, 32, 160]], gems: [[240, 456]], done: (g, t) => g.gems > t.gems },
  { name: 'SHOOT', text: 'Press J or X to shoot the bug.\nTouching enemies hurts, so shoot from far away.', foes: [['walker', 340, 50]], start: g => { g.useGun = true; }, done: (g, t) => t.kills > 0 },
  { name: 'CHARGED SHOT', text: 'Hold J or X and watch the CHARGE bar at the top.\nWhen it turns orange, let go! Big shots beat tough mechs.', calm: true, foes: [['biped', 350, 20]],
    start: g => { g.useGun = true; }, done: (g, t) => t.kills > 0 && t.charge >= 2 },
  { name: 'DODGE', text: 'Mechs blink just before they shoot.\nWalk closer. Jump over each shot when it says JUMP NOW!', foes: [['biped', 370, 20]], count: (g, t) => [t.dodged, 2], done: (g, t) => t.dodged >= 2 },
  { name: 'DASH', text: 'Press Shift or K to dash. Nothing can hurt you while you dash!\nWalk up to the mech and dash right through it.', calm: true, foes: [['biped', 230, 20]],
    count: (g, t) => [t.crossed, 2], done: (g, t) => t.crossed >= 2 },
  { name: 'LIGHTSABER', text: 'You got a lightsaber! Get close and press J or X to swing.\nYou get 3 swings. Wait 4 seconds to get them back.', foes: [['walker', 300, 50], ['flyer', 340, 30]],
    start: g => { g.useGun = false; }, count: (g, t) => [t.kills, 2], done: (g, t) => t.kills >= 2 },
  { name: 'DASH ATTACK', text: 'Dash at the mech and press J or X during the dash.\nYou hit it, and it can\'t hurt you.', calm: true, foes: [['biped', 260, 20]],
    start: g => { g.useGun = false; }, done: (g, t) => t.dashHits > 0 },
  { name: 'BLOCK', text: 'This enemy has a lightsaber too. It blinks before it swings.\nSwing at the same moment to block it.', foes: [['knight', 320, 90]],
    start: g => { g.useGun = false; }, done: (g, t) => t.blocks > 0 },
  { name: 'SWITCH WEAPONS', text: 'Press Q to switch between your gun and your lightsaber.\nThe gun is good far away, the lightsaber up close.', done: (g, t) => g.useGun !== t.gun },
  { name: 'EAT', text: 'You are hurt! Press E to eat food from your bag.\nFood you walk over heals you, or goes in your bag if you are healthy.', start: g => { g.hp = 2; g.up.food = 2; }, done: g => g.up.food < 2 },
  { name: 'AIR VENT', text: 'Stand on the vent. The air lifts you up for free.\nRide it up to the gem.', vent: [224, 170], gems: [[224, GROUND - 150]], done: (g, t) => g.gems > t.gems },
  { name: 'JETPACK', text: 'Jump, then hold Space in the air to fly up to the gem.\nYou get the jetpack after level 2. Blue cans refill it.', decks: [[208, 432]], gems: [[256, 432]], start: g => { g.up.jet = true; g.up.fuel = g.jetpack().fuel; }, done: (g, t) => g.gems > t.gems },
  { name: 'PRACTICE BOSS', text: 'Last one! Go through the gate and beat the boss.\nIt blinks before it attacks. Jump over shots, and dash through it.', start: g => { g.gems = LEVEL.gemsNeeded; g.useGun = false; g.up.fuel = g.jetpack().fuel; }, done: () => false },
];

const TUTORIAL = (() => {
  const all = key => LESSONS.flatMap((l, i) => (l[key] || []).map(([at, ...rest]) => [i * ROOM + at, ...rest]));
  const last = (LESSONS.length - 1) * ROOM, boss = arena(last, GROUND), gems = all('gems');
  return {
    ...LEVELS[0], ...boss, name: 'TUTORIAL', boss: { kind: 'mech', name: 'PRACTICE MECH' }, damage: 1, health: 1, speed: 0.7, bossHealth: 100, bossDamage: 1, pace: 0.75, rage: 0, roof: -99999,
    platforms: [[0, GROUND, last + 1952], ...all('decks').map(([x, y]) => [x, y, 96]), ...boss.platforms], walls: all('walls'), gems, gemsNeeded: gems.length,
    enemies: [], food: [], fuel: [], dashes: [], main: [], movers: [], lasers: [], vents: LESSONS.flatMap((l, i) => (l.vent ? [[i * ROOM + l.vent[0], GROUND, l.vent[1]]] : [])),
    checkpoints: LESSONS.map((_, i) => [i * ROOM + 40, GROUND]),
  };
})();
