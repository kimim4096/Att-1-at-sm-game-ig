// ---------- Levels ----------
// Platforms: [x, y of the top surface, width in multiples of 32]. Smaller y is higher up.
// Walls: [x, y of the top, width, height]. Solid from the sides, for sliding and wall-jumping.
// Gems: [x, surface below]. Enemies: [type, x, surface or flying height, patrol distance each way].
// Steps are 48 px apart, which any jump can clear.

// The boss arena, measured from the start of the gate deck
const arena = (x, y) => ({
  gateX: x + 352, gateY: y, arenaL: x + 368, width: x + 1952, top: y - 334,
  platforms: [[128, 52, 128], [304, 100, 128], [480, 148, 160], [480, 52, 192], [720, 100, 128],
    [896, 148, 160], [896, 52, 192], [1136, 100, 128], [1312, 52, 128]].map(([dx, up, w]) => [x + 368 + dx, y - up, w]),
});

// ---------- Level 1 ----------
const FLOOR = 608, MID = 416, TOP = 224, HIGH = -160; // main walking heights
const platforms1 = [
  // 1. Entry: easy steps up to a gem perch
  [0, FLOOR, 960],
  [224, 560, 96], [368, 512, 96], [512, 464, 96], [656, 416, 128], [512, 368, 96], [656, 320, 128], [832, 416, 128],
  // 2. Broken decks: low road over the pits, or high road
  [1024, FLOOR, 448], [1536, FLOOR, 384],
  [1120, 560, 96], [1264, 512, 96], [1408, 464, 96],
  [1008, 416, 128], [1184, 368, 128], [1360, 416, 128], [1536, 416, 160], [1744, 464, 96], [1824, 512, 96], [1680, 560, 96],
  // 3. First tower: get off at the top deck, or keep climbing out onto the hull
  [1984, FLOOR, 576],
  [2048, 560, 96], [2192, 512, 96], [2336, 464, 96], [2192, 416, 96], [2048, 368, 96], [2192, 320, 96], [2336, 272, 96],
  [1904, 320, 96],
  [2192, 224, 96], [2048, 176, 96], [2192, 128, 96], [2336, 80, 96], [2192, 32, 96], [2048, -16, 96], [2192, -64, 96], [2336, -112, 96],
  [1904, -16, 96],
  // 4. Top deck, with lower decks underneath for anyone who drops down
  [2480, TOP, 608], [3152, TOP, 352], [3536, 272, 256],
  [2640, 176, 96], [2784, 128, 128], [3200, 176, 96], [3344, 128, 96],
  [2720, FLOOR, 1120], [2880, 560, 96], [3024, 512, 128], [3200, 464, 160], [3408, 512, 96],
  // 5. Both routes meet at the middle deck
  [3840, 320, 96], [3984, 368, 96], [4128, 416, 96],
  [3888, 560, 96], [4032, 512, 96], [4160, 464, 96],
  [4272, MID, 544], [4384, 368, 96], [4528, 320, 128], [4704, 272, 160],
  [4880, MID, 480], [4912, 320, 96], [5056, 272, 128],
  // 6. Second tower: the only way to the gate is up
  [5424, MID, 576],
  [5776, 368, 96], [5632, 320, 96], [5488, 272, 96], [5632, 224, 96], [5776, 176, 96], [5632, 128, 96], [5488, 80, 96],
  [5632, 32, 96], [5776, -16, 96], [5632, -64, 96], [5488, -112, 96], [5632, -160, 96], [5776, -208, 96],
  [5920, 176, 96], [5920, -16, 96],
  // 7. Hull route: outside, from the first tower straight across to the second
  [2480, HIGH, 480], [3008, -208, 352], [3408, -256, 128], [3584, -304, 96], [3728, -256, 320], [4096, -208, 96], [4240, -256, 160],
  [4448, -304, 96], [4304, -352, 96], [4592, -304, 96], [4736, -256, 416], [5200, -208, 96], [5344, -256, 96], [5488, -208, 96], [5632, -256, 96],
  // Climb from the top deck out to the hull route
  [3488, 80, 96], [3632, 32, 96], [3776, -16, 96], [3920, -64, 96], [3808, -112, 96], [3952, -160, 96],
];
const gems1 = [ // x, height of the surface below it
  ...[150, 450, 600, 880, 1100, 1240, 1400, 1580, 1720, 1880, 2100, 2400].map(x => [x, FLOOR]),
  [2096, 560], [2240, 512], [2384, 464], [2240, 416], [2096, 368], [2240, 320], [2384, 272],
  ...[2600, 2760, 3000, 3200, 3420].map(x => [x, TOP]), [3660, 272],
  ...[4340, 4480, 4640, 4780, 4920, 5060, 5200, 5320].map(x => [x, MID]),
  // In the wall-jump shafts
  [128, 520], [128, 440], [128, 360], [128, 280], [128, 240], [3776, 440], [3776, 340],
  // Off the main path
  [560, 368], [704, 320], [740, 320], [720, 416], [1056, 416], [1230, 368], [1270, 368], [1600, 416], [1790, 464],
  [1940, 320], [1970, 320], [2690, 176], [2830, 128], [2870, 128], [3248, 176], [3392, 128],
  ...[2800, 3060, 3250, 3450, 3700].map(x => [x, FLOOR]), [3088, 512], [3280, 464],
  [4560, 320], [4620, 320], [4780, 272], [5110, 272], [5150, 272],
  // Second tower
  [5824, 368], [5536, 272], [5824, 176], [5536, 80], [5824, -16], [5536, -112], [5824, -208], [5968, 176], [5968, -16],
  // Hull route
  [2096, 176], [2384, 80], [2096, -16], [1952, -16], [2384, -112],
  [2600, HIGH], [2780, HIGH], [3100, -208], [3280, -208], [3504, -256], [3632, -304], [3900, -256], [4144, -208], [4336, -256],
  [4330, -352], [4370, -352], [4640, -304], [4880, -256], [5060, -256], [5248, -208], [3680, 32], [3968, -64],
];
const enemies1 = [ // type, x, surface it walks on (or flying height), patrol distance each way
  ['walker', 700, FLOOR, 60], ['flyer', 850, 520, 50],
  ['walker', 1290, FLOOR, 50], ['biped', 1410, FLOOR, 40], ['flyer', 1300, 440, 50], ['walker', 1700, FLOOR, 70], ['flyer', 1800, 400, 50],
  ['walker', 2300, FLOOR, 70], ['flyer', 2280, 360, 40],
  ['flyer', 2700, 150, 40], ['walker', 2900, TOP, 80], ['biped', 3300, TOP, 70], ['flyer', 3700, 200, 50],
  ['walker', 3000, FLOOR, 80], ['flyer', 3200, 520, 50], ['biped', 3300, FLOOR, 70], ['walker', 3600, FLOOR, 70],
  ['flyer', 4080, 280, 40], ['walker', 4520, MID, 50], ['biped', 4700, MID, 60], ['flyer', 5010, 330, 50],
  ['biped', 5080, MID, 60], ['walker', 5260, MID, 50],
  ['walker', 5700, MID, 70], ['flyer', 5880, 270, 40], ['flyer', 5560, 0, 40],
  ['flyer', 2120, 80, 40], ['walker', 2750, HIGH, 80], ['biped', 3200, -208, 70], ['flyer', 3600, -350, 50],
  ['walker', 3920, -256, 60], ['flyer', 4500, -390, 50], ['biped', 4960, -256, 70], ['walker', 5070, -256, 50],
];
const food1 = [ // x, surface below
  [300, 560], [1290, 512], [1765, 464], [2215, 320], [2800, 128], [2790, FLOOR], [3600, 272], [4540, 320], [5075, 272], [5650, 32], [4315, -352], [5010, -256],
];
const checkpoints1 = [[60, FLOOR], [1060, FLOOR], [2010, FLOOR], [2520, TOP], [2520, HIGH], [4300, MID], [5460, MID], [5960, -256]];
const walls1 = [
  [64, 240, 32, 320], [160, 240, 32, 320], // practice shaft right at the start
  [3712, 320, 32, 240], [3808, 272, 32, 288], // shortcut from the lower decks to the top deck
];

const KINDS = { w: 'walker', f: 'flyer', m: 'biped', k: 'knight', h: 'hound', t: 'toad', e: 'eye', T: 'tank' };
const FLIES = ['flyer', 'eye'], MECHS = ['biped', 'tank']; // mechs drop upgrades

// ---------- Room builder: lays a level out from left to right ----------
// Every room is a stack of at least five layers. Some lead up, some lead down, and one goes straight across.
// Between rooms stands a wall, so the way through is over all the layers, not around them.
const LAYER = 96; // px between the floors of a room, with a step halfway

function build(x, y, o) {
  const L = { platforms: [], main: [], walls: [], gems: [], enemies: [], food: [], dashes: [], checkpoints: [], movers: [], rings: [], pits: [] };
  let next = 0, owed = 0, floors = 0, crowd = o.crowd[0];
  let left = null; // the room before: how high and how low it reaches

  const deck = (px, py, w, main = true) => { const d = [px, py, w]; L.platforms.push(d); if (main) L.main.push(d); return d; };
  const gem = (px, py) => L.gems.push([px, py]);
  const flyer = (px, py, type = 'flyer') => L.enemies.push([type, px, py, 40]);
  const save = (px, py) => L.checkpoints.push([px, py]);

  // Fills a floor with gems, food and enemies. from: the side the player arrives on, which is kept clear.
  const fill = ([px, py, w], from) => {
    const at = d => from === 'left' ? px + d : px + w - d;
    for (let d = 70; d < w - 30; d += 150) gem(at(d), py);
    if (floors++ % 2 === 0) L.food.push([at(w - 60), py]);
    owed += crowd;
    const n = Math.floor(owed); owed -= n;
    for (let i = 0; i < n; i++) {
      const type = KINDS[o.foes[next++ % o.foes.length]], ex = at(n === 1 ? w - 130 : 220 + (w - 260) * i / (n - 1));
      if (FLIES.includes(type)) flyer(ex, py - 60, type); else L.enemies.push([type, ex, py, 40]);
    }
  };

  // Floors joined by steps at alternating ends, so each one has to be crossed. y: the bottom floor.
  // Returns [floor, side of the step up to it] from the bottom to the top.
  const stack = (px, py, w, n) => Array.from({ length: n }, (_, i) => {
    if (!i) return [[px, py, w], null, null];
    const side = (n - 1 - i) % 2 ? 'right' : 'left';
    return [[px + (side === 'left' ? 128 : 0), py - LAYER * i, w - 128], side, [side === 'left' ? px : px + w - 96, py - LAYER * i + 48, 96]];
  });
  const add = (d, main = true) => { L.platforms.push(d); if (main) L.main.push(d); };

  // Each room gets its left edge x, the height y the player walks in at, and its number.
  // It returns its width, the height it lets the player out at, and its top and bottom.
  const ROOMS = {
    // Zigzag up through the floors
    A(i) {
      const w = 512 + i * 3 % 4 * 64, n = o.layers, half = n >> 1;
      stack(x, y, w, n).forEach(([floor, side, step], k) => {
        if (step) add(step);
        add(floor); fill(floor, side || 'left');
        if (!k) save(x + 30, y);
        if (k === half) save(side === 'left' ? floor[0] + 30 : floor[0] + floor[2] - 30, floor[1]);
      });
      return { w, out: y - LAYER * (n - 1), top: y - LAYER * (n - 1), bottom: y };
    },
    // The same, walked from the top floor down
    V(i) {
      const w = 512 + i * 3 % 4 * 64, n = o.layers, half = n >> 1, base = y + LAYER * (n - 1);
      for (let k = 0; k < n; k++) { // floors are counted from the top, and the step down from each is at its open end
        const open = k % 2 ? 'left' : 'right', from = k % 2 ? 'right' : 'left', last = k === n - 1;
        const floor = [x + (open === 'left' && !last ? 128 : 0), y + LAYER * k, last ? w : w - 128];
        add(floor); fill(floor, from);
        if (!k) save(x + 30, y);
        if (k === half) save(from === 'left' ? floor[0] + 30 : floor[0] + floor[2] - 30, floor[1]);
        if (!last) add([open === 'left' ? x : x + w - 96, floor[1] + 48, 96]);
      }
      return { w, out: base, top: y, bottom: base };
    },
    // A shaft to wall-jump up, or floors beside it with food and gems for anyone who takes the long way
    C(i) {
      const w = 672 + i * 3 % 4 * 32, n = o.layers, h = LAYER * (n - 1);
      stack(x, y, w - 144, n).forEach(([floor, side, step], k) => {
        if (step) add(step, false);
        add(k ? floor : [x, y, w], !k); fill(floor, side || 'left');
      });
      save(x + 30, y);
      L.walls.push([x + w - 144, y - h - 48, 32, h], [x + w - 32, y - h, 32, h]);
      for (let g = 80; g < h; g += 80) gem(x + w - 72, y - g);
      flyer(x + w - 72, y - h * 0.55);
      return { w, out: y - h, top: y - h - 48, bottom: y, wall: L.walls[L.walls.length - 1] };
    },
    // Tower: small steps up, with ledges to the side
    T() {
      const n = o.steps, w = 576, base = deck(x, y, w);
      fill(base, 'left'); save(x + 30, y);
      for (let i = 0; i < n; i++) {
        const [sx, sy] = deck(x + [480, 336, 192, 336][i % 4], y - 48 * (i + 1), 96);
        if (i % 2 === 0) gem(sx + 48, sy);
        if (i % 4 === 2) {
          const [lx, ly] = deck(x, sy, 128, false);
          gem(lx + 40, ly); gem(lx + 80, ly);
          if (i % 8 === 2) L.food.push([lx + 60, ly]);
          flyer(sx + 40, sy - 60);
        }
      }
      return { w, out: y - 48 * n, top: y - 48 * n, bottom: y };
    },
    // An open well: hop down the ledges, or just drop
    F() {
      const n = o.steps, w = 576, base = y + 48 * (n + 1);
      deck(x, y, 160); save(x + 30, y); gem(x + 100, y);
      for (let i = 0; i < n; i++) {
        const [sx, sy] = deck(x + [208, 352, 480, 352, 208, 64][i % 6], y + 48 * (i + 1), 96);
        if (i % 2 === 0) gem(sx + 48, sy);
        if (i % 6 === 5) L.food.push([sx + 30, sy]);
        if (i % 4 === 2) flyer(sx - 60, sy - 60);
      }
      fill(deck(x, base, w), 'left');
      return { w, out: base, top: y, bottom: base };
    },
    // Islands to dash between. Small ledges above them hold gems; anyone who falls lands on the decks below and climbs back up.
    L() {
      const k = o.leaps, w = 160 + k * 192 + 96 + 208, end = x + w - 208, low = y + 192;
      deck(x, y, 160); save(x + 30, y); gem(x + 90, y);
      for (let j = 0; j < k; j++) {
        const ix = x + 256 + j * 192;
        const island = deck(ix, y, 96); gem(ix + 48, y);
        if (o.moving) L.movers.push({ deck: island, x: ix, range: 48, phase: j * Math.PI }); L.dashes.push([ix - 96, y]);
        deck(ix, y - 48, 64, false); deck(ix + 32, y - 96, 64, false); deck(ix, y - 144, 64, false);
        gem(ix + 64, y - 96); gem(ix + 32, y - 144);
        if (j % 2) L.food.push([ix + 32, y - 144]);
        flyer(ix + 48, y - 100);
      }
      deck(end, y, 208); L.dashes.push([end - 96, y]);
      deck(end + 112, y + 48, 96, false); deck(end, y + 96, 96, false); deck(end + 112, y + 144, 96, false);
      fill(deck(x, low, w - 320, false), 'left'); deck(x + w - 272, low, 272, false); // with a hole that goes all the way down
      gem(x + w - 100, low);
      return { w, out: y, top: y - 144, bottom: low };
    },
    // Chasms too wide to jump, with a ring over each to swing from. Or walk along the bottom and climb out at the end.
    G() {
      const k = o.swings, w = 160 + k * 224 + (k - 1) * 96 + 208, end = x + w - 208, low = y + 192;
      deck(x, y, 160, false); save(x + 30, y); gem(x + 100, y);
      for (let j = 0; j < k; j++) {
        const gx = x + 160 + j * 320;
        L.rings.push([gx + 112, y - 120]); gem(gx + 80, y - 10); gem(gx + 144, y - 10);
        if (j === k - 1) continue;
        const island = deck(gx + 224, y, 96, false); gem(gx + 272, y);
        if (o.moving && j % 2) L.movers.push({ deck: island, x: gx + 224, range: 32, phase: j * Math.PI });
        L.food.push([gx + 250, y]); flyer(gx + 272, y - 110);
      }
      L.main.push(L.platforms.find(d => d[0] === x && d[1] === y));
      fill(deck(x, low, w), 'left');
      deck(end + 112, y + 144, 96); deck(end, y + 96, 96); deck(end + 112, y + 48, 96); deck(end, y, 208);
      return { w, out: y, top: y - 144, bottom: low };
    },
    // Swing or die: chasms with nothing underneath, in a storm that jetpacks can't fly in
    B() {
      let cx = x + 160;
      deck(x, y, 160); save(x + 30, y); gem(x + 100, y);
      o.deep.forEach((rings, j) => { // how many rings each chasm has
        const wide = 288 + (rings - 1) * 176, last = j === o.deep.length - 1;
        for (let r = 0; r < rings; r++) { L.rings.push([cx + 144 + r * 176, y - 120]); gem(cx + 144 + r * 176, y - 30); }
        L.pits.push([cx, y, wide]); cx += wide;
        deck(cx, y, last ? 208 : 128);
        if (!last) { gem(cx + 90, y); L.food.push([cx + 50, y]); if (j % 2 === 0) save(cx + 30, y); cx += 128; }
      });
      return { w: cx + 208 - x, out: y, top: y - 144, bottom: y };
    },
    // Only in daily challenges: a floor with a path of platforms over it, different every time
    R() {
      const n = 5 + Math.floor(o.random() * 3), low = y + 192;
      deck(x, y, 160); save(x + 30, y); gem(x + 100, y);
      let px = x + 160, py = y;
      for (let j = 0; j < n; j++) {
        px += 32 + Math.floor(o.random() * 3) * 16;
        py += j === n - 1 ? 0 : 48 * (Math.floor(o.random() * 3) - 1); py = Math.min(y + 48, Math.max(y - 144, py));
        const w = 96 + 32 * Math.floor(o.random() * 3), d = deck(px, py, w);
        gem(px + w / 2, py);
        if (w > 128) L.enemies.push([o.random() < 0.5 ? 'hound' : 'walker', px + w / 2, py, 40]); else if (o.random() < 0.4) flyer(px + w / 2, py - 90, o.random() < 0.5 ? 'eye' : 'flyer');
        if (o.random() < 0.3) L.food.push([px + 30, py]);
        px += d[2];
      }
      const end = px + 48, out = py; // level with the last platform, or a step from it
      fill(deck(x, low, end + 208 - x, false), 'left');
      for (let h = low - 48, k = 0; h > out; h -= 48, k++) deck(end + (k % 2 ? 0 : 112), h, 96, false);
      deck(end, out, 208);
      return { w: end + 208 - x, out, top: y - 192, bottom: low };
    },
  };

  return {
    start(w) { deck(x, y, w); left = { top: y, bottom: y }; return this; },
    entry() { save(x + 60, y); [200, 400, 560].forEach(d => gem(x + d, y)); L.enemies.push(['walker', x + 420, y, 60]); return this; },
    rooms(plan) {
      x += L.main[L.main.length - 1][2];
      [...plan].forEach((letter, i) => {
        crowd = o.crowd[0] + (o.crowd[1] - o.crowd[0]) * i / Math.max(1, plan.length - 1); // fills up along the way
        const before = left, inY = y, wallX = x;
        if (!before.wall) x += 32;
        const room = ROOMS[letter](i);
        divide(before, wallX, inY, room.bottom);
        x += room.w; y = room.out; left = room;
      });
      return this;
    },
    end() {
      divide(left, x, y, y);
      if (!left.wall) x += 32;
      deck(x, y, 1952); save(x + 30, y); // the game adds a pile of food here
      // Flyers notice the player from 140 px away, so none may live near a checkpoint
      L.enemies = L.enemies.filter(([type, ex, ey]) => !FLIES.includes(type) || L.checkpoints.every(([cx, cy]) => Math.hypot(ex - cx, ey - cy + 24) > 200));
      const boss = arena(x, y);
      const top = Math.min(boss.top, ...L.platforms.map(p => p[1] - 150), ...L.walls.map(w => w[1] - 20));
      return { ...L, ...boss, top, platforms: [...L.platforms, ...boss.platforms] };
    },
  };

  // The wall between two rooms, with an opening at height py. Its lower half is level with the floors, so you walk over it.
  function divide(room, px, py, bottom) {
    const low = Math.max(room.bottom, bottom) + 64;
    if (room.wall) room.wall[3] = Math.max(room.wall[3], low - room.wall[1]); // a shaft brings its own
    else L.walls.push([px, py, 32, low - py]);
    if (room.top < py - 48) L.walls.push([px, room.top - 200, 32, py - LAYER - room.top + 200]);
  }
}

// Level 1 is the hand-made map above, then three rooms out on the hull
const part2 = build(5920, -256, { foes: 'mwwf', crowd: [0.6, 0.9], layers: 5, steps: 9, leaps: 1 }).start(480).rooms('VLC').end();
const level1 = {
  ...part2, platforms: [...platforms1, ...part2.platforms], walls: [...walls1, ...part2.walls], gems: [...gems1, ...part2.gems],
  enemies: [...enemies1, ...part2.enemies], food: [...food1, ...part2.food], checkpoints: [...checkpoints1, ...part2.checkpoints],
};
// Starts at the bottom of the world, or higher up if the rooms lead down below the start
const plan = (rooms, o) => {
  const lay = y => build(0, y, o).start(640).entry().rooms(rooms).end();
  const level = lay(608), lowest = Math.max(...level.platforms.map(p => p[1]));
  return lowest > 608 ? lay(608 - (lowest - 608)) : level;
};

// damage: health lost per hit, and bossDamage per hit in the boss fight. health and speed multiply what enemies have in level 1.
// pace: how much faster the boss warns, attacks and recovers.
// rage: the share of the Guardian's health at which it gets angry. roof: height where the ship ends and space begins.
// Rooms: A zigzag up, V zigzag down, C climb a shaft, T tower up, F well down, L leap across with dashes.
// foes: the order enemies appear in (w walker, f flyer, m mech, k saber knight, h hound, t toad, e eye, T tank).
// crowd: enemies per floor in the first room and in the last. layers: floors in a room. steps: ledges in towers and wells (9, 13 or 17).
// boss kinds: mech, saber or gun (fight like the player), or both (switches weapons).
// calm: only its attacks hurt, not its body. waves: sends waves along the floor in a second phase, at half health.
// moving: the islands in L rooms slide from side to side.
// swings: chasms in a G room, which has rings to swing from with the grappling hook.
// deep: rings over each chasm of a B room, which has no floor underneath. Jetpacks don't work there.
// Extras for the bosses of part 2. rank: how many attacks a mech knows. blink: appears behind you. rain: bolts fall from the sky. calls: bugs come to help.
// heal: health from one piece of food. paint: color of the enemies. alien: on the planet, with its own sky and ground.
// Every six levels are a part, which is a run of its own.
// To add a level, copy a line and change the letters.
const LEVELS = [
  { name: 'DERELICT DECKS', boss: { kind: 'mech', name: 'GUARDIAN MECH' }, damage: 1, health: 1, speed: 1, bossHealth: 200, bossDamage: 1, pace: 1, rage: 0.35, roof: 0, ...level1 },
  { name: 'THE REACTOR', boss: { kind: 'saber', name: 'THE RED BLADE', color: 0xff3030, slash: 4 }, damage: 1, health: 1.7, speed: 1.05, bossHealth: 800, bossDamage: 2, pace: 1.1, rage: 0.4, roof: -99999, haze: 0x0a4a50,
    ...plan('AVCLFTA', { foes: 'mwkmwf', crowd: [1.1, 1.4], layers: 5, steps: 9, leaps: 1 }) },
  { name: 'THE OUTER HULL', boss: { kind: 'mech', name: 'GUARDIAN MECH II', calm: true }, damage: 2, health: 2.7, speed: 1.15, bossHealth: 3000, bossDamage: 3, pace: 1.2, rage: 0.5, roof: 640,
    ...plan('CAFLTVAC', { foes: 'mwkfmw', crowd: [1.3, 1.7], layers: 5, steps: 9, leaps: 2 }) },
  { name: 'THE FOUNDRY', boss: { kind: 'gun', name: 'THE WHITE TROOPER' }, damage: 4, health: 4.6, speed: 1.3, bossHealth: 1400, bossDamage: 5, pace: 1.35, rage: 0.6, roof: -900, haze: 0x702808,
    ...plan('TAVCLFAC', { foes: 'mkwfwk', crowd: [1.5, 1.9], layers: 6, steps: 13, leaps: 2, moving: true }) },
  { name: 'THE CORE', boss: { kind: 'saber', name: 'THE VIOLET BLADE', color: 0xa040ff, slash: 5, waves: true }, damage: 6, health: 6.5, speed: 1.4, bossHealth: 9800, bossDamage: 9, pace: 1.35, rage: 0.7, roof: -99999, haze: 0x501060,
    ...plan('ACFTLAVCT', { foes: 'kwmfwk', crowd: [1.7, 2.2], layers: 6, steps: 13, leaps: 2, moving: true }) },
  { name: 'NO RETURN', boss: { kind: 'both', name: 'THE DARK MARINE', color: 0, slash: 6, waves: true, blink: true }, damage: 8, health: 9, speed: 1.5, bossHealth: 7200, bossDamage: 10, pace: 1.35, rage: 1, roof: 640, haze: 0x700818, final: true,
    ...plan('CAVTLFACVT', { foes: 'kwfmkwfwk', crowd: [1.8, 2.3], layers: 7, steps: 17, leaps: 3, moving: true }) },

  // ---------- Part 2: crash-landed on a strange planet ----------
  { name: 'CRASH SITE', boss: { kind: 'mech', name: 'THE SCRAP MECH', calm: true, rank: 3 }, damage: 7, health: 8.5, speed: 1.3, heal: 4, bossHealth: 4200, bossDamage: 6, pace: 1.3, rage: 0.4, roof: 99999, alien: true, paint: '#30b0ff',
    ...plan('AGVBCLFGATBV', { foes: 'wmhfmwhemfwm', crowd: [1.4, 1.7], layers: 5, steps: 9, leaps: 2, swings: 2, deep: [1, 1] }) },
  { name: 'RUST CANYON', boss: { kind: 'saber', name: 'THE GREEN BLADE', color: 0x3ce8a0, slash: 1, blink: true }, damage: 8, health: 9.5, speed: 1.3, heal: 4, bossHealth: 5200, bossDamage: 8, pace: 1.25, rage: 0.5, roof: 99999, alien: true, haze: 0x904010, paint: '#50e030',
    ...plan('GTVBGCFLABVGA', { foes: 'mhkwtfmwhetm', crowd: [1.4, 1.8], layers: 5, steps: 13, leaps: 2, swings: 3, deep: [1, 1, 1] }) },
  { name: 'THE DEAD CITY', boss: { kind: 'gun', name: 'THE SHADOW TROOPER', rain: true, calls: true }, damage: 8, health: 10.5, speed: 1.35, heal: 5, bossHealth: 2700, bossDamage: 7, pace: 1.3, rage: 0.5, roof: 99999, alien: true, haze: 0x401070, paint: '#ff40c0',
    ...plan('CGAFBTGVLBCFGA', { foes: 'emhtwmkefmhw', crowd: [1.5, 1.9], layers: 6, steps: 13, leaps: 3, swings: 3, deep: [1, 2, 1], moving: true }) },
  { name: 'THE WAR FACTORY', boss: { kind: 'mech', name: 'THE WAR MECH', rank: 6 }, damage: 9, health: 11.5, speed: 1.4, heal: 5, bossHealth: 6000, bossDamage: 9, pace: 1.35, rage: 0.6, roof: -900, alien: true, haze: 0x702808, paint: '#ffb020',
    ...plan('TGVCBALFGCBVTF', { foes: 'Tkmhewtmkfhwe', crowd: [1.5, 2], layers: 6, steps: 13, leaps: 3, swings: 3, deep: [2, 1, 1], moving: true }) },
  { name: 'THE HIVE', boss: { kind: 'saber', name: 'THE GOLDEN BLADE', color: 0xffb040, slash: 3, waves: true, blink: true }, damage: 10, health: 12.5, speed: 1.45, heal: 6, bossHealth: 8600, bossDamage: 12, pace: 1.35, rage: 0.7, roof: 99999, alien: true, haze: 0x205010, paint: '#a0e020',
    ...plan('GACFBGLVTBGAFCB', { foes: 'mtwhekmtfmhew', crowd: [1.6, 2.1], layers: 6, steps: 13, leaps: 3, swings: 3, deep: [1, 2, 2], moving: true }) },
  { name: 'THE LAST SIGNAL', boss: { kind: 'both', name: 'THE WARLORD', color: 0xe83cb0, slash: 2, waves: true, blink: true, rain: true, calls: true }, damage: 11, health: 14, speed: 1.5, heal: 6, bossHealth: 5400, bossDamage: 10, pace: 1.4, rage: 1, roof: 99999, alien: true, haze: 0x700818, paint: '#ff3030', final: true,
    ...plan('CGVTBGLAFBGCVTBFA', { foes: 'kheTwtkefhkwtme', crowd: [1.7, 2.2], layers: 6, steps: 17, leaps: 3, swings: 4, deep: [2, 1, 2], moving: true }) },
];
const PART_SIZE = 6, PARTS_OF = LEVELS.length / PART_SIZE;
const partOf = level => Math.floor(level / PART_SIZE); // 0 or 1
// Everyone starts part 2 with the same gear: as strong as you can get in part 1. Mechs drop the shotgun and the boomerang, then better versions of everything
const PART2_START = { health: 35, gun: 18, saber: 18, speed: 8, drops: 0, food: 10, jet: true, jetLevel: 4, hook: true };
// Fuel cans for the jetpack: only a few, spread evenly along the level on floors with room for one
const still = (l, deck) => !l.movers.some(m => m.deck === deck);
const fuelSpots = (l, count) => {
  const free = l.platforms.filter(d => still(l, d)).filter(([x, y, w, solid]) => !solid && w >= 64 && x + w < l.gateX - 400).flatMap(([x, y, w]) => [0.3, 0.5, 0.7].map(f => [Math.round(x + w * f), y]))
    .filter(([x, y]) => [...l.gems, ...l.food, ...l.checkpoints].every(([gx, gy]) => Math.abs(gx - x) > 22 || Math.abs(gy - y) > 30)
      && l.walls.every(([wx, wy, ww, wh]) => x < wx - 12 || x > wx + ww + 12 || y <= wy || y - 24 >= wy + wh));
  return Array.from({ length: count }, (_, i) => { const at = l.gateX * (i + 1) / (count + 1); return free.reduce((a, b) => (Math.abs(b[0] - at) < Math.abs(a[0] - at) ? b : a)); });
};
// Air vents, as [x, floor, height of the stream]: spread along the level, each blowing up past a floor a few steps higher
const ventSpots = (l, count) => {
  const floors = l.platforms.filter(d => still(l, d)).filter(([x, , w, solid]) => !solid && x + w < l.gateX - 400), spots = [];
  floors.filter(f => f[2] >= 96).forEach(([x, y, w]) => {
    for (let vx = x + 28; vx <= x + w - 28; vx += 16) floors.forEach(([qx, qy, qw]) => {
      const h = y - qy + 44, side = Math.max(qx - vx, vx - qx - qw); // side: how far beside the stream the higher floor is
      if (h < 180 || h > 340 || side > 50 || qw < 90) return;
      if (l.walls.some(([wx, wy, ww, wh]) => vx + 32 > wx && vx - 32 < wx + ww && wy < y && wy + wh > y - h - 40)) return;
      if (l.checkpoints.some(([cx, cy]) => Math.abs(cx - vx) < 60 && cy <= y && cy > y - h - 40)) return;
      spots.push([Math.round(vx), y, h]);
    });
  });
  const picked = [];
  for (let i = 0; i < count; i++) {
    const at = l.gateX * (i + 1) / (count + 1), score = v => Math.abs(v[0] - at) - v[2] * 0.4;
    const free = spots.filter(v => picked.every(p => Math.abs(p[0] - v[0]) > 200));
    if (free.length) picked.push(free.reduce((a, b) => (score(b) < score(a) ? b : a)));
  }
  return picked;
};
// Lasers, as [x, floor, height, delay]: on wide floors along the way, away from flags, vents, food and the ends of the floor
const laserSpots = (l, count) => {
  const spots = [];
  l.main.filter(d => still(l, d) && d[2] >= 256 && d[0] + d[2] < l.gateX - 400).forEach(([x, y, w]) => {
    for (let lx = x + 100; lx <= x + w - 100; lx += 20) {
      const above = l.platforms.filter(([px, py, pw]) => py < y && lx > px - 10 && lx < px + pw + 10).map(p => y - p[1] - 24), h = Math.min(100, ...above);
      if (h < 60 || l.walls.some(([wx, wy, ww, wh]) => lx > wx - 40 && lx < wx + ww + 40 && wy < y && wy + wh > y - h)) continue;
      if ([...l.checkpoints, ...l.vents, ...l.food, ...l.fuel].some(([ox, oy]) => Math.abs(ox - lx) < 80 && Math.abs(oy - y) < 60)) continue;
      spots.push([lx, y, h]);
    }
  });
  const picked = [];
  for (let i = 0; i < count; i++) {
    const at = l.gateX * (i + 1) / (count + 1), free = spots.filter(s => picked.every(p => Math.hypot(p[0] - s[0], p[1] - s[1]) > 250));
    if (free.length) picked.push([...free.reduce((a, b) => (Math.abs(b[0] - at) < Math.abs(a[0] - at) ? b : a)), i * 700]);
  }
  return picked;
};
const outfit = (l, i) => { // i: where it comes in the game, counted from 0
  l.gemsNeeded = Math.round(l.gems.length * 0.45);
  l.fuel = i < 2 ? [] : [...fuelSpots(l, 3 + Math.floor(i / 2)), [l.gateX - 40, l.gateY]]; // none before the jetpack; the last one is right before the boss
  l.vents = ventSpots(l, 5 + Math.floor(i / 2));
  l.lasers = i < 3 ? [] : laserSpots(l, i < 6 ? i * 2 - 2 : i - 1); // 4, 6 and 8 of them at the end of part 1, then 5 to 10
  return l;
};
LEVELS.forEach(outfit);

// ---------- Difficulty ----------
// score: the final time is multiplied by this for the leaderboard. health: extra health for the player.
// The rest multiplies what the level has. Easy has fewer small enemies, hard has more.
const MODES = {
  easy: { score: 4, health: 5, foes: 0.7, damage: 0.6, speed: 0.85, boss: 0.6, pace: 0.8, about: '10 health, fewer and weaker enemies. Final time x4' },
  normal: { score: 1, health: 0, foes: 1, damage: 1, speed: 1, boss: 1, pace: 1, about: 'the usual game' },
  hard: { score: 0.5, health: -2, foes: 1.25, damage: 1.15, speed: 1.06, boss: 1.1, pace: 1.05, about: '3 health, more and stronger enemies. Final time /2' },
  daily: { score: 1, health: 0, foes: 1, damage: 1, speed: 1, boss: 1, pace: 1, hidden: true },
};

// ---------- Daily challenge ----------
// Every day has its own level, which is in no other part of the game, and a twist. Both are made from the date, so everyone gets the same.
// only: the one weapon allowed (0 saber, 1 blaster, 2 shotgun, 3 boomerang). power and pain: damage you do and take. run: your speed.
const TWISTS = [
  { name: 'LOW GRAVITY', about: 'you jump much higher', gravity: 0.55 },
  { name: 'BOOMERANG ONLY', about: 'no other weapons', only: 3 },
  { name: 'GLASS CANNON', about: 'you hit twice as hard, and so do they', power: 2, pain: 2 },
  { name: 'ENDLESS JETPACK', about: 'your fuel never runs out', fuel: true },
  { name: 'SHOTGUN ONLY', about: 'no other weapons', only: 2 },
  { name: 'DOUBLE ENEMIES', about: 'twice as many, and twice the drops', double: true },
  { name: 'SPEED DEMON', about: 'you run 50% faster', run: 1.5 },
  { name: 'SABER ONLY', about: 'no other weapons', only: 0 },
  { name: 'NO FOOD', about: 'nothing to eat except at the boss', noFood: true },
  { name: 'BLASTER ONLY', about: 'no other weapons', only: 1 },
];
const DAILY_START = { health: 20, gun: 9, saber: 12, speed: 5, drops: 0, food: 6, jet: true, jetLevel: 2, shotgun: true, boomerang: true, hook: true };
const DAILY_NAMES = [['FROZEN', 'BURNING', 'SUNKEN', 'HAUNTED', 'GOLDEN', 'BROKEN', 'SILENT', 'TOXIC', 'FORGOTTEN', 'CRYSTAL', 'STORMY', 'RUSTED', 'SECRET'],
  ['ENGINE', 'GARDEN', 'TOWER', 'MINE', 'STATION', 'TEMPLE', 'HARBOR', 'LAB', 'BRIDGE', 'VAULT', 'NEST']];
const DAILY_BOSSES = ['THE CRUSHER', 'THE STRANGER', 'THE HUNTER', 'THE PHANTOM', 'THE COLLECTOR', 'THE WARDEN', 'THE COMET', 'THE JUDGE', 'THE SHARK'];
const DAILY_COLORS = [[0xff3030, 4], [0x3ce8a0, 1], [0xffb040, 3], [0xa040ff, 5], [0xe83cb0, 2], [0x48b8ff, 0]]; // saber color and slash picture

function dailyLevel(day, twist) {
  let seed = day * 2654435761 >>> 0;
  const random = () => { seed = seed + 0x6D2B79F5 >>> 0; let t = seed; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const any = list => list[Math.floor(random() * list.length)], mix = list => list.map(v => [random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
  // Always two rooms that only daily challenges have, one or two to swing in, and the rest at random
  const rooms = mix(['R', 'R', any(['G', 'B']), ...mix(['A', 'V', 'C', 'T', 'F', 'L', 'G', 'B']).slice(0, 4)]).join('').replace(/^[BT]/, 'R').replace(/B/g, twist.gravity ? 'G' : 'B'); // in low gravity you float past the rings
  const kind = any(['mech', 'saber', 'gun', 'both']), [color, slash] = any(DAILY_COLORS), skills = mix(['blink', 'rain', 'calls', 'waves']).slice(0, 2);
  const boss = { kind, name: DAILY_BOSSES[day % DAILY_BOSSES.length], color, slash, rank: 3 + Math.floor(random() * 4) };
  skills.forEach(k => { boss[k] = true; });
  return outfit({
    name: 'THE ' + DAILY_NAMES[0][day * 5 % 13] + ' ' + DAILY_NAMES[1][day * 3 % 11], boss, damage: 4, health: 5, speed: 1.2, heal: 3,
    bossHealth: { mech: 3400, saber: 4600, gun: 2000, both: 2800 }[kind], bossDamage: 5, pace: 1.15, rage: 0.5,
    alien: random() < 0.5, roof: any([-99999, -400, 99999]), haze: any([0x0a4a50, 0x702808, 0x501060, 0x700818, 0x205010, 0x103070]), paint: any(['#30b0ff', '#50e030', '#ff40c0', '#ffb020', '#ff3030', '#a040ff']),
    ...plan(rooms, { foes: mix([...'mmwfkhtew', any(['T', 'k'])]).join(''), crowd: [1.1, 1.6], layers: 5, steps: any([9, 13]), leaps: 2 + Math.floor(random() * 2), swings: 2, deep: [1, 1], moving: random() < 0.5, random }),
  }, 4);
}

let today = null; // the level takes a moment to build, so it is kept
const daily = (now = new Date()) => {
  const day = Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5);
  if (!today || today.day !== day) today = { day, date: new Date(day * 864e5).toISOString().slice(0, 10), level: dailyLevel(day, TWISTS[day * 3 % TWISTS.length]), twist: TWISTS[day * 3 % TWISTS.length] };
  return today;
};

// ---------- Medals ----------
// Gold needs a final time under this many seconds, silver under one and a half times that. Bronze is for beating the level.
const GOLD = [150, 140, 135, 135, 190, 275, 130, 140, 150, 175, 210, 250];
const medal = (level, ms) => (ms < GOLD[level] * 1000 ? 'GOLD' : ms < GOLD[level] * 1500 ? 'SILVER' : 'BRONZE');

// Filled in by loadLevel, so the rest of the game can use them directly
let LEVEL, PLATFORMS, WALLS, GEMS, ENEMIES, FOOD, FUEL, VENTS, CHECKPOINTS, MOVERS, LASERS, RINGS, PITS, GATE_X, GATE_Y, ARENA_L, WORLD_W, WORLD_TOP, ROOF;
const WORLD_H = 690; // the bottom edge
function loadLevel(level, mode = 'normal', twist = {}) {
  const m = MODES[mode], hits = n => Math.max(1, Math.round(n * m.damage));
  LEVEL = { ...level, health: level.health * m.foes, speed: level.speed * m.speed, damage: hits(level.damage),
    bossHealth: Math.round(level.bossHealth * m.boss), bossDamage: hits(level.bossDamage), pace: level.pace * m.pace };
  MOVERS = LEVEL.movers || []; LASERS = LEVEL.lasers || []; RINGS = LEVEL.rings || []; PITS = LEVEL.pits || [];
  ({ walls: WALLS, gems: GEMS, enemies: ENEMIES, food: FOOD, fuel: FUEL, vents: VENTS, checkpoints: CHECKPOINTS, gateX: GATE_X, gateY: GATE_Y, arenaL: ARENA_L, width: WORLD_W, top: WORLD_TOP } = LEVEL);
  ROOF = Math.max(LEVEL.roof, WORLD_TOP);
  if (mode === 'easy') ENEMIES = ENEMIES.filter(([type], i) => MECHS.includes(type) || i % 3 !== 2); // mechs stay, because they drop upgrades
  if (twist.noFood) FOOD = [];
  if (mode === 'hard' || twist.double) ENEMIES = [...ENEMIES, ...ENEMIES.filter(([type], i) => twist.double || (type === 'walker' || type === 'knight') && i % 2 === 0).map(([type, x, y, range]) => [type, x + 40, y, range])
    .filter(([type, x, y]) => FLIES.includes(type) || LEVEL.platforms.some(([px, py, pw]) => py === y && x > px + 20 && x < px + pw - 20) && WALLS.every(([wx, wy, ww, wh]) => x < wx - 20 || x > wx + ww + 20 || y <= wy || y - 40 >= wy + wh))];
  PLATFORMS = [...LEVEL.platforms, ...WALLS.map(([x, y, w]) => [x, y, w, 'solid'])]; // walls can be stood on
}
loadLevel(LEVELS[0]);
