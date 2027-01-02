// ---------- Tuning: change the feel of the game here ----------
const CFG = {
  run: 140, accel: 1600, gravity: 990, fallMult: 1.9, jump: 385, minRise: 140, // minRise: even a quick tap rises this many ms, enough to clear one step
  maxFall: 520, // fallMult: how much stronger gravity is on the way down
  coyote: 100, jumpBuffer: 120, ledgeAssist: 8, // ledgeAssist: px a jump can fall short and still land
  dashSpeed: 420, dashTime: 170, dashCooldown: 1000,
  dashSafe: 150, dashSafeMax: 700, // nothing hurts you for this many ms after a dash or an attack made during it, up to dashSafeMax from the start of the dash
  wallSlide: 70, wallJumpX: 200, wallLock: 150, // wallLock: ms before you can steer again after a wall-jump
  jetFuel: 2000, jetSpeed: 130, jetPower: 1600, // jetFuel: ms of flying in a full tank; jetSpeed: how fast it lifts you; jetPower: how quickly it gets to that speed
  jetMore: { fuel: 600, speed: 12, power: 700 }, // what each jetpack upgrade adds
  ventSpeed: 190, // how fast air vents lift you
  shotSpeed: 280, gunReload: 500, // ms after every shot
  shotgun: { pellets: 6, spread: 0.28, range: 135, power: 1.1, reload: 850 }, // power: damage of each pellet, next to one blaster shot
  boomerang: { speed: 390, slow: 470, back: 430, power: 0.6 }, // flies out at speed, slowed until it turns around. power: damage of each hit, next to a saber swing
  hook: { range: 200, reel: 260, shortest: 48, swing: 620, cooldown: 300 }, // reel: how fast the rope shortens, down to half its length
  comboReset: 4000, // ms without swinging until a saber combo is full again, for the player and for ordinary enemies
  attackBuffer: 150, // ms an attack press can come early and still count
  blastScale: 0.7, // charged shots stay this size at every level
  maxHold: 2000, // ms a full charge can be held before it fires by itself
  chargeLevels: [{ ms: 700, times: 3 }, { ms: 1500, times: 6 }, { ms: 2600, times: 11 }], // times: damage multiplier
  aggro: 140, loseAggro: 230, leash: 300, // px at which enemies start and stop chasing
  eatDelay: 1500, // ms between bites
  foodBack: 30000, // ms until eaten food grows back
  health: 5, maxHealth: 40, invuln: 1000,
  speedBoost: 0.05, maxSpeedBoosts: 8, // each speed upgrade adds 5% running speed
};

// Each weapon has 18 upgrades, and 26 in part 2. Every third one has a new name; the ones between add a +. Mechs drop them,
// and each final boss gives two more for the player to choose. The level 1 Guardian drops the first lightsaber.
const GUNS = ['BLASTER', 'HEAVY BLASTER', 'PLASMA RIFLE', 'ION CANNON', 'STAR CANNON', 'NOVA CANNON', 'SUPERNOVA', 'HYPERNOVA', 'BLACK HOLE CANNON']; // the last two are only in part 2
const SABERS = [ // name, color, slash picture
  ['PLASMA SABER', 0x48b8ff, 0], ['ION SABER', 0x3ce8a0, 1], ['NOVA SABER', 0xe83cb0, 2], ['SOLAR SABER', 0xffb040, 3],
  ['CRIMSON SABER', 0xff3030, 4], ['VOID SABER', 0xa040ff, 5], ['DARKSABER', 0x000000, 6],
  ['LIGHTSABER', 0xffffff, 7], ['ECLIPSE SABER', 0x08080c, 8], // only in part 2: a white one, then a black one shaped like the others
];
const MAX_WEAPON = 18;
const PART2_MAX = { weapon: 26, extra: 20, health: 60 }; // part 2 goes further. extra: upgrades for the shotgun and for the boomerang
const PART2_DROPS = ['health', 'shotPlus', 'boomPlus', 'gun', 'health', 'shotPlus', 'boomPlus', 'saber']; // in turn, once you have the shotgun and the boomerang
const PLUS = 0.025; // each extra upgrade adds this much damage
// The weapons, in the order of the keys 1 to 4. The shotgun gets better with the blaster, and the boomerang with the saber.
const WEAPONS = [{ gun: false, alt: false }, { gun: true, alt: false }, { gun: true, alt: true }, { gun: false, alt: true }];
const GADGETS = { // from level 2 on, the second mech you beat in a level drops the next one you don't have
  shotgun: ['SHOTGUN', 'Very strong up close. Keys 1-4 or Q switch weapons'],
  boomerang: ['BOOMERANG BLADE', 'Hits on the way out and on the way back. Keys 1-4 or Q switch weapons'],
  hook: ['GRAPPLING HOOK', 'Hold F to swing from rings and platforms. Jump lets go'],
};
const JETPACKS = ['JETPACK', 'TWIN JETPACK', 'TURBO JETPACK', 'PLASMA JETPACK', 'STAR JETPACK']; // from level 3, one mech per level also drops the next one
const JET_MECH = 3; // the third mech you beat in a level drops it
const weaponName = (kind, n) => (kind === 'gun' ? GUNS[Math.floor(n / 3)] : SABERS[Math.floor(n / 3)][0]) + '+'.repeat(n % 3);
const DROPS = ['weapon', 'health', 'health', 'weapon', 'health', 'speed']; // mechs drop these in turn. Weapons alternate: gun, saber
const BOSS = { comboReset: 2500, stun: 3000 }; // ms a saber boss rests after a combo; ms it is stunned when you block a whole combo
const EXPECTED = [[5, 2], [8, 8], [13, 12], [21, 20], [27, 26], [32, 29], [37, 38], [40, 43], [44, 47], [47, 50], [50, 52], [53, 52]]; // health and weapon upgrades most players have at each boss
const PARRY = [0, 0.2, 0, 0, 0.35, 0.35, 0, 0.25, 0, 0, 0.35, 0.35]; // by level: chance a saber boss that is ready blocks your swing
const BLOCK = { shots: 0.75, early: 170, late: 130 }; // chance a saber boss blocks a shot; ms around its strike in which your swing blocks it

// Swings in one saber combo: the player starts at 3 and gets one more with every new saber (every third upgrade), up to 8
const comboSize = upgrades => Math.min(8, 3 + Math.floor(upgrades / 3));
const ENEMY_COMBO = [3, 3, 4, 5, 6, 8, 3, 4, 4, 5, 6, 8]; // by level

// ---------- View ----------
const VIEW_W = 480, VIEW_H = 264; // bigger numbers = more zoomed out

const TYPES = {
  walker: { hp: 6, w: 34, h: 28, floorGap: 21, speed: 35, chase: 80, facesLeft: true, leap: { min: 65, max: 130, far: 105, chance: 0.3 } },
  flyer:  { hp: 4, w: 30, h: 28, speed: 40, chase: 75, facesLeft: true },
  knight: { hp: 26, w: 18, h: 34, floorGap: 24, speed: 40, chase: 95, facesLeft: false },
  biped:  { hp: 14, w: 34, h: 50, floorGap: 32, speed: 22, chase: 48, facesLeft: false },
  // Part 2 and daily challenges
  hound:  { hp: 5, w: 44, h: 24, floorGap: 24, speed: 60, chase: 112, facesLeft: true }, // fast
  toad:   { hp: 15, w: 46, h: 34, floorGap: 32, speed: 14, chase: 30, facesLeft: false, leap: { min: 50, max: 190, far: 160, chance: 0.6 } }, // leaps at you from far away
  eye:    { hp: 6, w: 26, h: 24, speed: 40, chase: 80, facesLeft: false, top: 12 }, // keeps its distance and shoots
  tank:   { hp: 26, w: 92, h: 46, floorGap: 25, speed: 10, chase: 16, facesLeft: false, scale: 0.8, edge: 42 }, // slow, with a big cannon
};

const flies = e => FLIES.includes(e.type);
const HOP = 20; // how high ground enemies jump. Floors are at least 48 apart, so they can't reach another one
const FLYER = { hw: 11, hh: 10, cell: 8, size: 100 }; // half width and height for bumping into things; squares of the map they find their way with

const $ = id => document.getElementById(id);
const showMsg = html => { $('msg').hidden = !html; $('msg').innerHTML = '<div>' + (html || '') + '</div>'; };

// Suits for the marine. paint: colors laid over the picture, with the blend mode to use. They only change how you look
const SUITS = [
  { name: 'CLASSIC', paint: [] },
  { name: 'ICE', how: 'finish part 1', paint: [['hue', '#30b0ff']] },
  { name: 'TOXIC', how: 'beat a level without dying', paint: [['hue', '#50e030']] },
  { name: 'ROYAL', how: 'get gold in levels 1-6', paint: [['hue', '#a040ff']] },
  { name: 'SHADOW', how: 'finish part 1 on hard', paint: [['saturation', '#808080'], ['multiply', '#70707c']] },
  { name: 'EMBER', how: 'finish part 2', paint: [['hue', '#ff2020'], ['saturation', '#ff2020']] },
];
const FOE_SHEETS = { walker: [57, 42], flyer: [83, 64], biped: [80, 64], mech: [96, 80], knight: [75, 48], 'knight-gun': [75, 48], trooper: [75, 48] }; // size of one picture
const suitsOpen = () => [true, !!Board.best(), !!Board.load('flawless', false), Board.levelBests().slice(0, PART_SIZE).every((b, i) => b && medal(i, b.ms) === 'GOLD'), !!Board.load('hard-win', false), !!Board.best(1)];
const LASER = { every: 3600, on: 1300, warn: 600 }; // ms: one round, how long it burns, how long it blinks first
const GHOST = { step: 50, most: 24000 }; // ms between the remembered positions of a run, and how many are kept

const HINTS = {}; // hints already shown
const clock = ms => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

// What a level starts with if the fastest run was before the game remembered it: about what most players have by then
const usualUp = level => {
  if (level === PART_SIZE) return { ...PART2_START };
  if (level > PART_SIZE) {
    const [health, weapons] = EXPECTED[level - 1], more = weapons + 2 - 36, extra = (level - PART_SIZE) * 3, saber = Math.min(PART2_MAX.weapon, 18 + Math.ceil(more * 0.65));
    return { ...PART2_START, health, saber, gun: Math.min(PART2_MAX.weapon, 36 + more - saber), shotgun: true, boomerang: true, shotPlus: extra, boomPlus: extra };
  }
  const [health, weapons] = level ? EXPECTED[level - 1] : [0, -2], all = Math.min(weapons + 2, 2 * MAX_WEAPON), gun = Math.max(Math.floor(all * 0.35), all - MAX_WEAPON);
  return { health, gun, saber: all - gun, speed: Math.min(8, level * 2), drops: health * 2, food: level ? 2 : 0, jetLevel: Phaser.Math.Clamp(level - 2, 0, 4) };
};

class Game extends Phaser.Scene {
  preload() {
    this.load.setPath('assets/');
    ['space', 'planet', 'asteroid', 'wall', 'wall-lamp', 'roof'].forEach(k => this.load.image(k, k + '.png'));
    this.load.image('tiles', 'tiles.png');
    this.load.image('bullet', 'bullet.png');
    const sheet = (k, w, h) => this.load.spritesheet(k, k + '.png', { frameWidth: w, frameHeight: h });
    ['marine', 'marine-saber', ...Object.keys(FOE_SHEETS)].forEach(k => this.load.image(k + '-src', k + '.png')); // painted in paintSheet
    sheet('hound', 64, 48); sheet('toad', 80, 64); sheet('eye', 48, 48); sheet('tank', 128, 64);
    ['alien-tiles', 'alien-sky', 'alien-towers'].forEach(k => this.load.image(k, k + '.png'));
    sheet('charged', 63, 48); sheet('bolt', 48, 32); sheet('hit', 32, 32); sheet('boom', 48, 48); sheet('gems', 16, 16); sheet('ship', 106, 77);
    sheet('bubble', 51, 47);
    [0, 1, 2, 3, 4, 5, 6].forEach(i => {
      this.load.spritesheet('swing0-' + i, 'slash-horizontal-' + i + '.png', { frameWidth: 65, frameHeight: 40 });
      this.load.spritesheet('swing1-' + i, 'slash-upward-' + i + '.png', { frameWidth: 52, frameHeight: 56 });
      this.load.spritesheet('swing2-' + i, 'slash-circular-' + i + '.png', { frameWidth: 52, frameHeight: 48 });
    });
  }

  // Upgrades and totals carry over from one level to the next. solo: playing just this level. go: skips the title screen
  init(data) {
    const saved = Board.load('mode', 'normal');
    this.daily = data.daily || null; this.twist = this.daily ? this.daily.twist : {}; // the daily challenge is a single level with a twist
    this.levelNo = data.level || 0; this.teamRun = !!data.team; this.net = null; this.mode = this.daily ? 'daily' : data.team ? data.team.mode : data.tutorial || !MODES[saved] ? 'normal' : saved; this.tutorial = !!data.tutorial; this.solo = !!data.solo || this.tutorial; this.go = !!data.go;
    this.lesson = { no: 0 };
    this.up = data.up || { health: 0, gun: 0, saber: 0, speed: 0, drops: 0, food: 0 };
    this.up.jet = this.up.jet || this.levelNo > 1; // the jetpack comes from the level 2 boss
    if (this.solo && !this.daily) Object.keys(GADGETS).forEach((k, i) => { if (this.levelNo > i + 1 && this.levelNo !== PART_SIZE) this.up[k] = true; }); // runs from before these existed
    this.part = partOf(this.levelNo); this.alt = false;
    this.up.jetLevel = this.up.jetLevel || 0; this.up.fuel = this.jetpack().fuel; // every level starts with a full tank
    this.starts = [...(data.starts || []), { ...this.up }]; // what the player had at the start of every level
    this.deaths = data.deaths || 0; this.playTime = data.playTime || 0;
    this.splits = data.splits || []; this.clockOn = true; // the clock stops when a boss dies and starts with the next level
    this.levelTime = 0; this.levelDeaths = this.deaths; this.picks = 0; this.hasSaber = this.levelNo > 0 || !!this.daily; this.lastSwingAt = -999;
    loadLevel(this.tutorial ? TUTORIAL : this.daily ? this.daily.level : LEVELS[this.levelNo], this.mode, this.twist);
    if (this.teamRun) LEVEL.bossHealth = Math.round(LEVEL.bossHealth * TEAM.boss);
    this.suitsBefore = null; this.path = []; // where the player was, for the ghost of a later run
    const ghost = this.solo && !this.tutorial && !this.daily && Board.load('ghost-' + this.mode + '-' + (this.levelNo + 1), null);
    this.ghostPath = ghost ? ghost.path.split(' ').map(p => p.split(',').map(Number)) : null;
  }

  create() {
    this.wearSuit(); this.makeAnims(); this.makeIcons(); this.buildMap();
    this.now = 0; this.state = 'title'; this.gems = 0; this.checkpoint = 0;
    this.dropped = new Set(); this.useGun = !this.hasSaber; this.swing = null; this.thrown = null; this.hook = null; this.missed = null; // the clock starts again, so a missed throw from the last level would stay on screen
    this.grav = CFG.gravity * (this.twist.gravity || 1); this.physics.world.gravity.y = this.grav;
    if (this.twist.only !== undefined) this.hold(this.twist.only); this.canRestart = false;
    this.boss = null; this.bossActive = false; this.gateOpen = false;

    this.buildBackdrop();
    this.buildPlatforms(); this.buildWalls();
    this.buildGate(); this.buildDoors();
    this.gemGroup = this.physics.add.group({ allowGravity: false });
    this.gemsTaken = new Set(); this.foodTaken = new Set(); this.foodDue = []; this.pile = 0; this.fuelTaken = new Set();
    this.spawnGems();

    // Checkpoint flags turn blue once reached
    this.flags = CHECKPOINTS.slice(1).map(([x, y]) => {
      this.add.rectangle(x, y, 2, 30, 0xa89a70).setOrigin(0.5, 1).setDepth(2);
      return this.add.rectangle(x + 1, y - 30, 12, 8, 0x5a4a40).setOrigin(0, 0).setDepth(2);
    });

    this.foodGroup = this.physics.add.group({ allowGravity: false });
    this.spawnFood();
    this.fuelGroup = this.physics.add.group({ allowGravity: false });
    this.spawnFuel();

    // Player: arcade body is 18 px wide with feet on the frame's bottom edge
    const p = this.player = this.physics.add.sprite(CHECKPOINTS[0][0], CHECKPOINTS[0][1] - 24, 'marine', 0).setDepth(5);
    p.setMaxVelocity(CFG.dashSpeed, CFG.maxFall);
    this.setCrouch(false);
    this.resetPlayer();
    this.ghostRunner = this.add.sprite(0, 0, 'marine', 0).setDepth(4.8).setAlpha(0.35).setVisible(false);
    this.shadow = this.add.ellipse(0, 0, 18, 4, 0x000000, 0.45).setDepth(3); // marks the landing spot

    this.enemies = this.physics.add.group({ allowGravity: false });
    this.shots = this.physics.add.group({ allowGravity: false });
    this.enemyShots = this.physics.add.group({ allowGravity: false });
    this.spawnEnemies();

    // Landing is checked after every physics step, so it is the same at any frame rate
    if (this.landStep) this.physics.world.off('worldstep', this.landStep);
    this.landStep = () => {
      this.collideWalls(p.body); this.landOnPlatforms(p.body); this.pullRope(p.body);
      if (!this.guest()) this.keepFlyersOut();
    };
    this.physics.world.on('worldstep', this.landStep);
    this.physics.add.collider(p, this.gate);
    this.physics.add.overlap(p, this.gemGroup, (_, g) => {
      if (this.net) this.net.send('gem', this.round, g.id);
      this.fx('hit', g.x, g.y); this.tweens.killTweensOf(g); this.gemsTaken.add(g.id); g.destroy(); this.gems++;
    });
    this.physics.add.overlap(p, this.foodGroup, (_, f) => { // eaten if hurt, carried if healthy, left alone if the bag is full
      if (this.state !== 'play') return;
      if (this.hp < this.maxHp()) this.hp = Math.min(this.maxHp(), this.hp + this.foodHeal());
      else if (this.up.food < this.maxFood()) this.up.food++;
      else return;
      this.fx('hit', f.x, f.y); this.foodTaken.add(f.id); this.foodDue.push([f.id, this.now + CFG.foodBack]); f.destroy();
    });
    this.physics.add.overlap(p, this.fuelGroup, (_, f) => { // left alone if the tank is nearly full
      if (this.state !== 'play' || !this.up.jet || this.up.fuel > this.jetpack().fuel * 0.95) return;
      this.up.fuel = this.jetpack().fuel; this.toast('JETPACK REFUELED', 1500);
      this.fx('hit', f.x, f.y); this.fuelTaken.add(f.id); f.destroy();
    });
    this.physics.add.overlap(this.shots, this.enemies, (s, e) => this.hitEnemy(s, e));
    this.physics.add.overlap(p, this.enemies, (_, e) => {
      if (e.deck && this.standingOn && this.standingOn[1] !== e.homeY) return; // tall mechs can't hurt you through the floor
      const harmless = e === this.boss && LEVEL.boss.calm && e.mode !== 'charge' && e.mode !== 'slam'; // this one only hurts when it attacks
      if (this.now < this.safeUntil || this.now < e.passUntil) e.passUntil = Math.min(this.dashReady, this.now + 100); // dashed into it: safe until you are out of it, or can dash again
      if (e.mode !== 'stun' && !(this.now < e.passUntil) && e.type !== 'knight' && !e.duelist && !harmless) this.hurt(e.x, e === this.boss ? 1 : undefined); // knights only hurt with their sabers. Touching a boss mech costs 1 health, its attacks cost more
      if (flies(e)) this.flyerRetreat(e); // back off after contact instead of hovering on the player
    });
    this.physics.add.overlap(p, this.enemyShots, (_, s) => { if (this.hurt(s.x)) this.cutShot(s); });

    this.pickups = this.physics.add.group({ allowGravity: false });
    this.physics.add.overlap(p, this.pickups, (_, u) => { if (this.state === 'down') return; this.fx('hit', u.x, u.y); u.icon.destroy(); u.destroy(); this.upgrade(u.kind); });
    this.savePoint();
    if (this.teamRun) this.startTeam(); else $('mate').hidden = true;
    this.blade = this.add.graphics().setDepth(5.5);
    this.slash = this.add.sprite(0, 0, 'swing0-0').setDepth(6).setVisible(false);
    this.slash.on('animationcomplete', () => this.slash.setVisible(false));

    this.bars = this.add.graphics().setDepth(8); this.air = this.add.graphics().setDepth(2.5); this.beams = this.add.graphics().setDepth(4.6);
    this.chargeGlow = this.add.sprite(0, 0, 'charged', 0).setDepth(6).setVisible(false);
    this.physics.world.setBounds(0, WORLD_TOP - 200, WORLD_W, WORLD_H - WORLD_TOP + 400);
    this.cameras.main.setBounds(0, WORLD_TOP, WORLD_W, WORLD_H - WORLD_TOP).startFollow(p, true, 0.15, 0.15);

    const K = Phaser.Input.Keyboard.KeyCodes;
    const keys = (...c) => c.map(k => this.input.keyboard.addKey(k));
    this.keys = {
      left: keys(K.LEFT, K.A), right: keys(K.RIGHT, K.D), down: keys(K.DOWN, K.S),
      jump: keys(K.SPACE, K.UP, K.W), fire: keys(K.J, K.X), start: keys(K.ENTER),
      dash: keys(K.SHIFT, K.K), swap: keys(K.Q), eat: keys(K.E), hook: keys(K.F),
      slots: [keys(K.ONE, K.NUMPAD_ONE), keys(K.TWO, K.NUMPAD_TWO), keys(K.THREE, K.NUMPAD_THREE), keys(K.FOUR, K.NUMPAD_FOUR)],
    };
    this.keys.jet = [this.keys.jump[0]]; // Space jumps, and flies when held. Up and W only jump
    if (this.levelNo || this.solo || this.go) { this.state = 'play'; showMsg(''); if (!this.tutorial) this.announceLevel(); }
    else showMsg('<b>DERELICT</b>\nCollect gems to open the gate, then beat the boss. Be fast!\nMechs drop upgrades. Food heals you, and you can carry some.\n' +
      'Move: Arrows or A/D, Jump: Space, Up or W, Dash: Shift or K\nAttack: J or X, Weapons: Q or 1-4, Hook: F, Eat: E\n' +
      'Drop through a platform: Down + Jump\nPause: Esc, Music: M, Leaderboard: L\n<i>\u25C0 ' + this.mode.toUpperCase() + ' \u25B6</i>  ' + MODES[this.mode].about +
      '\n<i>Enter: start part ' + (this.shownPart() + 1) + '</i> (levels ' + this.partLevels() + ')<i>    P: part ' + (2 - this.shownPart()) + '   T: tutorial</i>\n' + this.dailyMenu() + '\n' + this.suitMenu() + '\n' + this.levelMenu());
  }

  // ---------- Parts and the daily challenge ----------
  shownPart() { return Board.load('part', 0) ? 1 : 0; } // the part picked on the title screen
  partLevels(part = this.shownPart()) { return part * PART_SIZE + 1 + '-' + (part + 1) * PART_SIZE; }
  lastLevel() { return this.levelNo % PART_SIZE === PART_SIZE - 1; } // the last one of its part

  startRun() {
    this.input.keyboard.resetKeys(); showMsg('');
    this.scene.restart(this.shownPart() ? { level: PART_SIZE, up: { ...PART2_START } } : { go: true });
  }

  dailyMenu() {
    const d = daily(), best = Board.dailyBest(d.date);
    return '<i>Option+D: DAILY CHALLENGE    F: PLAY WITH A FRIEND</i>\n<small>' + d.level.name + ', ' + d.twist.name + (best ? ', your best ' + Board.time(best) : '') + '</small>';
  }

  // Everyone gets the same gear, so only skill counts
  playDaily(d = daily()) {
    this.input.keyboard.resetKeys(); showMsg(''); $('toast').textContent = '';
    this.scene.restart({ level: 3, solo: true, daily: d, up: { ...DAILY_START } }); // as hard as level 4, with its own map
  }

  // Single levels open up once the player has finished their part
  levelMenu() {
    const part = this.shownPart(), first = part * PART_SIZE;
    if (!Board.best(part)) return '<small>Finish part ' + (part + 1) + ' to unlock levels ' + this.partLevels() + ' one by one</small>';
    const cells = Board.levelBests().slice(first, first + PART_SIZE).map((b, i) => (b ? '<u class="' + medal(first + i, b.ms) + '">\u25CF</u>' : '') + (first + i + 1) + ': ' + (b ? Board.time(b.ms) : '--:--'));
    return '<small>Or press 1-6 to play one level' + (part ? ' (1 is level 7)' : '') + '. Your best times:\n' + cells.join('\u00a0\u00a0 ') + '</small>';
  }

  // ---------- Suits ----------
  // The marine's pictures are painted onto canvases, so changing suit needs no other changes
  wearSuit() {
    const open = suitsOpen(), wanted = Board.load('suit', 0);
    this.suit = open[wanted] ? wanted : 0;
    ['marine', 'marine-saber'].forEach(key => this.paintSheet(key, 75, 48, SUITS[this.suit].paint));
    ['swing0', 'swing1', 'swing2'].forEach((k, i) => [7, 8].forEach(n => this.paintSheet(k + '-' + n, [65, 52, 52][i], [40, 56, 48][i], n === 7 ? [['saturation', '#808080'], ['screen', '#909090']] : [['saturation', '#808080'], ['multiply', '#30303c']], k + '-0')));
    Object.entries(FOE_SHEETS).forEach(([key, [w, h]]) => this.paintSheet(key, w, h, LEVEL.paint ? [['hue', LEVEL.paint]] : [])); // enemies change color in part 2
  }

  paintSheet(key, w, h, paint, from = key + '-src') {
    const img = this.textures.get(from).getSourceImage();
    if (!this.textures.exists(key)) {
      const t = this.textures.createCanvas(key, img.width, img.height), across = Math.floor(img.width / w);
      for (let i = 0; i < across * Math.floor(img.height / h); i++) t.add(i, 0, i % across * w, Math.floor(i / across) * h, w, h);
    }
    const source = this.textures.get(key).source[0], g = this.textures.get(key).getContext(), draw = blend => { g.globalCompositeOperation = blend; g.drawImage(img, 0, 0); };
    if (source.paint === String(paint) && source.turn) return; // already has these colors
    source.paint = String(paint);
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, img.width, img.height); draw('source-over');
    paint.forEach(([blend, color]) => { g.globalCompositeOperation = blend; g.fillStyle = color; g.fillRect(0, 0, img.width, img.height); });
    draw('destination-in'); // keeps the paint inside the picture
    g.globalCompositeOperation = 'source-over';
    const turn = source.turn = (source.turn || 0) + 1; // a finished bitmap draws faster than a canvas
    source.image = g.canvas;
    if (window.createImageBitmap) createImageBitmap(g.canvas).then(b => { if (source.turn === turn) source.image = b; }, () => {});
  }

  suitMenu() {
    const open = suitsOpen(), next = SUITS.find((s, i) => !open[i]);
    return '<small>C: suit ' + SUITS[this.suit].name + ' (you have ' + open.filter(Boolean).length + ' of ' + SUITS.length + (next ? ', next: ' + next.how : '') + ')</small>';
  }

  nextSuit() {
    const open = suitsOpen();
    let i = this.suit;
    do i = (i + 1) % SUITS.length; while (!open[i]);
    Board.save('suit', i); this.scene.restart({});
  }

  nextMode(turn) {
    const all = Object.keys(MODES).filter(m => !MODES[m].hidden);
    Board.save('mode', all[(all.indexOf(this.mode) + turn + all.length) % all.length]); this.scene.restart({});
  }

  score(ms) { return ms * MODES[this.mode].score; } // the final time, which counts for the leaderboard
  // The clock's time, and what it becomes on easy or hard
  scoreText(ms) { return Board.time(ms) + (MODES[this.mode].score === 1 ? '' : (this.mode === 'easy' ? ' x4' : ' /2') + ' (' + this.mode + ') = ' + Board.time(this.score(ms))); }

  // ---------- Ghost of your best run ----------
  recordPath() {
    const p = this.player;
    while (this.path.length * GHOST.step <= this.levelTime && this.path.length < GHOST.most) this.path.push([Math.round(p.x), Math.round(p.y), p.frame.name * 4 + (p.texture.key === 'marine' ? 0 : 2) + (p.flipX ? 1 : 0)].join());
  }

  savePath() {
    const key = 'ghost-' + this.mode + '-' + (this.levelNo + 1), old = Board.load(key, null);
    if (this.path.length < GHOST.most && (!old || this.levelTime < old.ms)) Board.save(key, { ms: this.levelTime, path: this.path.join(' ') });
  }

  drawGhost() {
    const path = this.ghostPath, at = this.levelTime / GHOST.step, i = Math.floor(at), a = path && path[i], b = path && path[i + 1];
    this.ghostRunner.setVisible(!!b && (this.state === 'play' || this.state === 'dead'));
    if (!b) return;
    const f = Math.hypot(b[0] - a[0], b[1] - a[1]) > 60 ? 0 : at - i; // does not slide back to a checkpoint
    this.ghostRunner.setPosition(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f).setTexture(a[2] & 2 ? 'marine-saber' : 'marine', a[2] >> 2).setFlipX(!!(a[2] & 1));
  }

  // ---------- Moving platforms and lasers ----------
  moveDecks() {
    MOVERS.forEach(m => {
      const x = m.x + Math.sin(this.clock() / 800 + m.phase) * m.range, dx = x - m.deck[0];
      m.deck[0] = x; m.parts.forEach(o => { o.x += dx; });
      if (this.standingOn === m.deck) this.player.x += dx;
    });
  }

  laserAt(delay) { // on, warn or off
    const t = (this.clock() + delay) % LASER.every;
    return t < LASER.on ? 'on' : t > LASER.every - LASER.warn ? 'warn' : 'off';
  }

  updateLasers() {
    const g = this.beams.clear(), cam = this.cameras.main, b = this.player.body;
    LASERS.forEach(([x, y, h, delay]) => {
      if (Math.abs(x - cam.scrollX - VIEW_W / 2) > VIEW_W / 2 + 30 || y < cam.scrollY || y - h > cam.scrollY + VIEW_H) return;
      const now = this.laserAt(delay);
      g.fillStyle(0x2a2a34).fillRect(x - 8, y - h - 8, 16, 8).fillRect(x - 8, y - 3, 16, 4).fillStyle(now === 'off' ? 0x5fe08a : 0xff5a3c).fillRect(x - 3, y - h - 5, 6, 3);
      if (now === 'warn' && Math.floor(this.now / 80) % 2) g.fillStyle(0xff5a3c, 0.5).fillRect(x - 1, y - h, 2, h);
      if (now !== 'on') return;
      g.fillStyle(0xff3a2a, 0.35).fillRect(x - 7, y - h, 14, h).fillStyle(0xffd0c0).fillRect(x - 2, y - h, 4, h);
      if (this.state === 'play' && b.right > x - 4 && b.x < x + 4 && b.bottom > y - h && b.y < y) this.hurt(x);
    });
  }

  // Starts one level with what the player had there in their fastest run
  playLevel(level) {
    this.input.keyboard.resetKeys(); showMsg(''); $('toast').textContent = '';
    this.scene.restart({ level, solo: true, up: { ...(Board.loadout(level) || usualUp(level)) } });
  }

  playTutorial() {
    this.input.keyboard.resetKeys(); showMsg(''); $('toast').textContent = '';
    this.scene.restart({ tutorial: true });
  }

  replay() { if (this.tutorial) this.playTutorial(); else if (this.daily) this.playDaily(this.daily); else this.playLevel(this.levelNo); }

  announceLevel() {
    if (this.daily) return this.toast('DAILY CHALLENGE: ' + LEVEL.name + '\n' + this.twist.name + ': ' + this.twist.about + '\nCollect ' + LEVEL.gemsNeeded + ' gems', 4500);
    this.toast((this.levelNo === PART_SIZE && !this.solo ? 'PART 2: YOU CRASHED ON A STRANGE PLANET\n' : '') + 'LEVEL ' + (this.levelNo + 1) + ': ' + LEVEL.name + '\nCollect ' + LEVEL.gemsNeeded + ' gems' +
      (this.levelNo === 1 ? '\nQ switches between lightsaber and gun' : this.levelNo === 2 ? '\nJetpack: hold Space in the air' : this.levelNo === PART_SIZE ? '\nWeapons: 1-4 or Q. Hook: hold F near a ring' : ''), 4500);
  }

  say(text, ms) { this.toast(text, ms); if (this.net) this.net.send('say', this.round, text, ms); } // to both players
  toast(text, ms = 2500) { $('toast').textContent = text; this.toastUntil = this.now + ms; }

  makeAnims() {
    if (this.anims.exists('idle')) return;
    const a = (key, tex, start, end, rate, repeat = -1) =>
      this.anims.create({ key, frames: this.anims.generateFrameNumbers(tex, { start, end }), frameRate: rate, repeat });
    a('shoot', 'marine', 40, 41, 14, 0); a('crouchShoot', 'marine', 60, 61, 14, 0);
    [['', 'marine'], ['saber-', 'marine-saber']].forEach(([k, tex]) => { // with the gun, and empty-handed for swords
      a(k + 'idle', tex, 0, 3, 6); a(k + 'run', tex, 10, 19, 16); a(k + 'die', tex, 20, 22, 8, 0); a(k + 'crouch', tex, 50, 52, 18, 0);
    });
    a('hound', 'hound', 0, 4, 12); a('toad', 'toad', 0, 1, 3); a('eye', 'eye', 0, 7, 10); a('tank', 'tank', 0, 3, 8);
    [0, 1, 2, 3, 4, 5, 6, 7, 8].forEach(i => { a('swing0-' + i, 'swing0-' + i, 0, 4, 26, 0); a('swing1-' + i, 'swing1-' + i, 0, 4, 26, 0); a('swing2-' + i, 'swing2-' + i, 0, 5, 28, 0); });
    a('bubble', 'bubble', 0, 7, 10);
    a('walker', 'walker', 0, 5, 8); a('knight', 'knight', 10, 19, 12); a('knight-ready', 'knight', 0, 3, 6);
    ['knight-gun', 'trooper'].forEach(k => { a(k, k, 10, 19, 12); a(k + '-ready', k, 0, 3, 6); }); a('flyer', 'flyer', 0, 7, 14); a('biped', 'biped', 0, 6, 8); a('mech', 'mech', 0, 9, 9); a('ship', 'ship', 0, 7, 10);
    a('charged', 'charged', 0, 5, 16); a('bolt', 'bolt', 0, 3, 12);
    a('hit', 'hit', 0, 4, 20, 0); a('boom', 'boom', 0, 7, 16, 0);
  }

  // Tiny pictures shown inside upgrade bubbles
  makeIcons() {
    if (this.textures.exists('icon-health')) return;
    const food = (n, colors, rows) => {
      const c = this.textures.createCanvas('food-' + n, 16, 16), g = c.getContext();
      rows.forEach((row, y) => [...row].forEach((ch, x) => { if (colors[ch]) { g.fillStyle = colors[ch]; g.fillRect(x, y + 16 - rows.length, 1, 1); } }));
      c.refresh();
    };
    food(0, { o: '#2a0a0a', r: '#e03a34', h: '#ff9a8a', g: '#5fc04a', b: '#6a4020' }, [ // apple
      '........b.gg', '.......b.gg', '...ooo.booo', '..orrrobrrro', '.orhhrrrrrrro', '.orhrrrrrrrro', '.orrrrrrrrrro', '.orrrrrrrrrro', '..orrrrrrrro', '..orrrrrrrro', '...orrrrrro', '....ooo.oo']);
    food(1, { o: '#2a1408', m: '#b8622c', h: '#e89a54', w: '#f4ead4' }, [ // drumstick
      '......ooooo', '....oohhmmmo', '...ohhmmmmmmo', '..ohhmmmmmmmo', '..ohmmmmmmmmo', '..ohmmmmmmmo', '..ommmmmmmo', '...ommmmoo', '..owooooo', '.owwo', 'owwwo', 'owowo', '.o.o']);
    food(2, { o: '#2a1408', b: '#d8903c', s: '#ffe9b0', g: '#6fc84a', m: '#6a3018', c: '#ffd04a' }, [ // burger
      '...oooooooo', '..obsbbbsbbo', '.obbbbsbbbsbo', '.obbbbbbbbbbo', '.gggggggggggg', '.cccccccccccc', '.ommmmmmmmmmo', '.ommmmmmmmmmo', '.obbbbbbbbbbo', '..oooooooooo']);
    const can = this.textures.createCanvas('fuel', 14, 18), cg = can.getContext(); // fuel can
    [['#0a1a2a', 1, 3, 12, 15], ['#0a1a2a', 3, 0, 8, 4], ['#30c8e8', 2, 4, 10, 13], ['#a8f4ff', 3, 5, 2, 11], ['#1880a8', 10, 5, 2, 12], ['#e8dfc0', 4, 1, 6, 2], ['#ffd84a', 5, 8, 4, 5], ['#ff7a2f', 6, 10, 2, 3]]
      .forEach(([c, x, y, w, h]) => { cg.fillStyle = c; cg.fillRect(x, y, w, h); });
    can.refresh();
    const icon = (key, color, rows) => {
      const c = this.textures.createCanvas('icon-' + key, 11, 11), g = c.getContext();
      g.fillStyle = color;
      rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') g.fillRect(x, y, 1, 1); }));
      c.refresh();
    };
    icon('health', '#ff5a6c', ['', '..##...##', '.####.####', '.#########', '.#########', '..#######', '...#####', '....###', '.....#']);
    icon('saber', '#ffffff', ['.........##', '........###', '.......###', '......###', '.....###', '.#..###', '.#####', '..###', '..####', '.##..##', '##']);
    icon('jetpack', '#30c8e8', ['.##...##', '####.####', '####.####', '#########', '####.####', '####.####', '####.####', '.##...##', '.#.....#', '.##...##']);
    icon('gun', '#ffffff', ['', '', '.......#', '##########', '###########', '##########', '..###.#', '..##..#', '.###', '.###']);
    icon('shotgun', '#ffb347', ['', '', '###########', '###########', '', '###########', '####.######', '###..#', '##', '##']);
    icon('boomerang', '#3ce8a0', ['', '..#######', '.#########', '.###...###', '.##.....##', '.##', '.##', '.###', '..##']);
    icon('hook', '#e8dfc0', ['....###', '...#...#', '....###', '.....#', '.....#', '#....#....#', '##...#...##', '#....#....#', '.#...#...#', '..#######', '....###']);
    icon('speed', '#ffd84a', ['', '.....###', '....###', '...###', '..#######', '.....###', '....###', '...###', '...##', '..#']);
  }

  // ---------- Backdrop: space, passing ships, then the inside of our own ship ----------
  buildBackdrop() {
    if (!this.textures.exists('hull')) { // wall panels with a window cut through to space
      const c = this.textures.createCanvas('hull', 336, 224), g = c.getContext(), img = k => this.textures.get(k).getSourceImage();
      g.drawImage(img('wall-lamp'), 0, 0);
      for (let x = 144; x < 336; x += 48) g.drawImage(img('wall'), x, 0);
      g.fillStyle = '#4a3a26'; g.fillRect(172, 58, 136, 68);
      g.fillStyle = '#15130f'; g.fillRect(174, 60, 132, 64);
      g.clearRect(178, 64, 124, 56);
      g.fillStyle = '#2b251b'; g.fillRect(238, 64, 4, 56);
      c.refresh();
    }
    const fixed = o => o.setScrollFactor(0).setDepth(-10);
    this.space = fixed(this.add.tileSprite(0, 0, VIEW_W, VIEW_H, 'space').setOrigin(0).setTileScale(2)).setAlpha(0.6);
    // kx, ky: how fast each thing slides past as the camera moves. v: its own speed.
    this.drifters = [
      { o: this.add.image(0, 0, 'planet').setScale(3), x: 330, y: 60, kx: 0.03, ky: 0.05, v: 0 },
      { o: this.add.image(0, 0, 'planet').setScale(1), x: 90, y: 30, kx: 0.02, ky: 0.03, v: 0 },
      { o: this.add.image(0, 0, 'asteroid'), x: 200, y: 20, kx: 0.06, ky: 0.08, v: -5 },
      { o: this.add.image(0, 0, 'asteroid').setScale(0.6), x: 420, y: 150, kx: 0.05, ky: 0.06, v: -3 },
      { o: this.add.sprite(0, 0, 'ship').play('ship').setScale(0.35), x: 60, y: 110, kx: 0.05, ky: 0.06, v: 14 },
      { o: this.add.sprite(0, 0, 'ship').play('ship').setScale(0.8), x: 300, y: 40, kx: 0.1, ky: 0.12, v: 30 },
    ];
    this.drifters.forEach(d => { fixed(d.o); if (d.o.texture.key !== 'planet') d.o.setAlpha(0.6); });
    // The walls scroll at half speed sideways but stay lined up with the roof vertically
    const layer = (h, key) => fixed(this.add.tileSprite(0, 0, VIEW_W, h, key).setOrigin(0)).setDepth(-9);
    this.hull = layer(VIEW_H, 'hull'); this.roofEdge = layer(19, 'roof');
    this.towers = null;
    if (LEVEL.alien) {
      this.space.setTexture('alien-sky').setTileScale(1.5).setAlpha(0.6); this.drifters.forEach(d => d.o.setVisible(false));
      this.towers = layer(264, 'alien-towers').setTileScale(1.5).setAlpha(0.55).setDepth(-9.5);
    }
    if (LEVEL.haze) fixed(this.add.rectangle(0, 0, VIEW_W, VIEW_H, LEVEL.haze, 0.22).setOrigin(0)).setDepth(-8); // each level has its own mood
  }

  updateBackdrop(cam) {
    this.space.tilePositionX = cam.scrollX * 0.01; this.space.tilePositionY = LEVEL.alien ? 0 : cam.scrollY * 0.02;
    if (this.towers) { this.towers.tilePositionX = cam.scrollX * 0.12; this.towers.y = 50 * (1 - (cam.scrollY - WORLD_TOP) / (WORLD_H - WORLD_TOP)); } // sinks as you climb
    const roofY = Math.round(ROOF - cam.scrollY);
    this.hull.tilePositionX = this.roofEdge.tilePositionX = Math.round(cam.scrollX * 0.5);
    this.hull.setY(Math.max(0, roofY)).tilePositionY = Math.max(0, -roofY);
    this.hull.setVisible(roofY < VIEW_H); this.roofEdge.setY(roofY - 19).setVisible(LEVEL.roof > WORLD_TOP && roofY < VIEW_H + 19);
    const span = VIEW_W + 200;
    this.drifters.forEach(d => d.o.setPosition(
      Phaser.Math.Wrap(d.x + d.v * this.now / 1000 - cam.scrollX * d.kx, -100, span - 100), d.y - (cam.scrollY - WORLD_TOP) * d.ky * Math.min(1, 1200 / (WORLD_H - WORLD_TOP)) + 60));
  }

  // ---------- Level ----------
  buildPlatforms() {
    MOVERS.forEach(m => { m.deck[0] = m.x; });
    // Cut the long beam and small crates out of the tileset image
    const tiles = LEVEL.alien ? 'planet-tiles' : 'tiles';
    if (LEVEL.alien && !this.textures.exists(tiles)) this.makePlanetTiles();
    const t = this.textures.get(tiles);
    if (!t.has('beam')) {
      t.add('beam', 0, 112, 103, 96, 57); t.add('beamMoss', 0, 112, 16, 96, 80);
      t.add('crate', 0, 64, 121, 32, 23); t.add('vent', 0, 32, 25, 32, 23); t.add('strut', 0, 66, 144, 28, 32);
    }
    PLATFORMS.forEach((deck, n) => {
      const [x, y, w, solid] = deck, mover = MOVERS.find(m => m.deck === deck), before = this.children.length;
      const depth = y / 1000; // lower decks are drawn over the legs of the ones above
      for (let dx = 0, i = 0; dx < w; i++) {
        if (w - dx >= 96) {
          const moss = (i + n) % 3 === 1;
          // Offsets line up each piece's walking surface with y
          this.add.image(x + dx, y - (moss ? 16 : 2), tiles, moss ? 'beamMoss' : 'beam').setOrigin(0).setDepth(depth);
          if (LEVEL.alien && !solid && (i * 3 + n) % 4 === 0) this.add.image(x + dx + 20 + n * 13 % 50, y + 1, 'alien-tiles', n % 2 ? 'plant' : 'vine').setOrigin(0, 1).setDepth(depth - 0.005);
          dx += 96;
        } else {
          if (w < 300 && !solid) this.add.image(x + dx + 2, y + 23, tiles, 'strut').setOrigin(0).setDepth(depth - 0.01).setAlpha(0.6);
          this.add.image(x + dx, y, tiles, i % 2 ? 'vent' : 'crate').setOrigin(0).setDepth(depth);
          dx += 32;
        }
      }
      if (!mover) return;
      this.add.rectangle(x + 4, y + 20, w - 8, 3, 0x30c8e8).setOrigin(0).setDepth(depth); // a glowing edge marks the ones that move
      mover.parts = this.children.list.slice(before);
    });
  }

  // The planet's ground, laid out like the ship's tiles so that both are cut up the same way
  makePlanetTiles() {
    const c = this.textures.createCanvas('planet-tiles', 224, 192), g = c.getContext(), t = this.textures.get('alien-tiles'), img = t.getSourceImage();
    const put = (sx, sy, w, h, x, y) => g.drawImage(img, sx, sy, w, h, x, y, w, h);
    for (let x = 0; x < 96; x += 16) {
      put(80, 32, 16, 16, 112 + x, 105); put(80, 64, 16, 8, 112 + x, 121); // brick ledge
      put(160, 64, 16, 16, 112 + x, 32); put(160, 96, 16, 10, 112 + x, 48); // rocky ledge
    }
    put(160, 20, 16, 12, 128, 20); put(160, 20, 16, 12, 184, 22); // stones on it
    [64, 80].forEach(x => { put(80, 32, 16, 16, x, 121); put(80, 64, 16, 7, x, 137); });
    put(32, 16, 32, 23, 32, 25);
    put(34, 92, 28, 20, 66, 144);
    c.refresh();
    t.add('plant', 0, 192, 32, 16, 33); t.add('vine', 0, 224, 36, 32, 45);
  }

  buildWalls() {
    if (!this.textures.exists('column-alien')) {
      const g = this.textures.createCanvas('column-alien', 32, 48), c = g.getContext(), img = this.textures.get('alien-tiles').getSourceImage();
      for (let y = 0; y < 48; y += 16) c.drawImage(img, 272, 64, 32, 16, 0, y, 32, 16);
      c.fillStyle = '#ffb090'; c.fillRect(0, 0, 2, 48); c.fillRect(30, 0, 2, 48); // bright edges mark what you can grab
      c.fillStyle = '#58204a'; c.fillRect(2, 46, 28, 2); c.fillRect(10, 8, 12, 28); c.fillStyle = '#8a2c50'; c.fillRect(12, 10, 8, 24);
      g.refresh();
    }
    if (!this.textures.exists('column')) {
      const g = this.textures.createCanvas('column', 32, 48), c = g.getContext();
      const box = (color, x, y, w, h) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
      box('#4b4231', 0, 0, 32, 48); box('#a89a70', 0, 0, 2, 48); box('#a89a70', 30, 0, 2, 48); // bright edges mark what you can grab
      box('#2c261c', 2, 0, 1, 48); box('#2c261c', 29, 0, 1, 48);
      box('#2c261c', 3, 46, 26, 2); box('#6b5f45', 3, 0, 26, 1); box('#2c261c', 8, 8, 16, 30); box('#3a3326', 9, 9, 14, 28);
      [13, 20, 27].forEach(y => box('#2c261c', 11, y, 10, 3));
      g.refresh();
    }
    WALLS.forEach(([x, y, w, h]) => this.add.tileSprite(x, y, w, h, LEVEL.alien ? 'column-alien' : 'column').setOrigin(0).setDepth(0.7));
  }

  buildGate() {
    this.gate = this.add.rectangle(GATE_X, GATE_Y, 12, 400, 0x6b5a3a).setOrigin(0.5, 1).setStrokeStyle(1, 0xffb347).setDepth(4);
    this.physics.add.existing(this.gate, true);
  }

  // ---------- Tutorial ----------
  buildDoors() {
    this.doors = this.tutorial ? LESSONS.slice(1).map((_, i) => this.add.rectangle((i + 1) * ROOM, GROUND, 8, 400, 0x48b8ff, 0.45).setOrigin(0.5, 1).setStrokeStyle(1, 0xa8f4ff).setDepth(4)) : [];
  }

  moveDoor(i, open) {
    if (this.doors[i]) this.tweens.add({ targets: this.doors[i], y: open ? GROUND - 420 : GROUND, duration: 300 });
  }

  // The part of the level the player can be in: the room of this lesson, and the next one once it is done
  lessonEdges() {
    const { no, done } = this.lesson, last = no === LESSONS.length - 1;
    return [no * ROOM + 15, last ? Infinity : (no + 1) * ROOM + (done ? 60 : -15)];
  }

  startLesson(no) {
    const L = LESSONS[no], p = this.player, t = this.lesson = { no, x: no * ROOM, kills: 0, charge: 0, dodged: 0, crossed: 0, dashHits: 0, blocks: 0, sides: new Map(), foesAt: 0 };
    this.moveDoor(no - 1, false);
    this.enemies.clear(true, true); this.enemyShots.clear(true, true);
    this.hasSaber = this.hasSaber || no >= LESSONS.findIndex(l => l.name === 'LIGHTSABER');
    this.hp = this.maxHp(); this.dropFrom = null; this.chargeStart = null; this.swingsUsed = 0;
    if (L.start) L.start(this, t);
    t.gems = this.gems; t.gun = this.useGun; t.on = true;
    if (L.foes) this.lessonFoes();
  }

  lessonFoes() {
    const { no, x } = this.lesson, L = LESSONS[no];
    L.foes.forEach(([type, at, range]) => {
      const e = this.spawnEnemy([type, x + at, type === 'flyer' ? GROUND - 70 : GROUND, range], -1);
      e.minX = x + at - range; e.maxX = x + at + range;
      if (L.calm) e.until = e.hopAt = Infinity;
    });
  }

  updateLesson() {
    const t = this.lesson, L = LESSONS[t.no], p = this.player, now = this.now;
    if (!t.on) this.startLesson(t.no);
    else if (t.done) { if (p.x > (t.no + 1) * ROOM + 22) this.startLesson(t.no + 1); return; }
    const t2 = this.lesson;
    this.enemyShots.getChildren().forEach(s => { // shots that went past
      if (!s.past && (s.x - p.x) * s.body.velocity.x > 0 && Math.abs(s.x - p.x) > 16) { s.past = true; t2.dodged++; }
    });
    this.enemies.getChildren().forEach(e => { // dashed from one side to the other without a scratch
      const side = Math.sign(p.x - e.x), was = t2.sides.get(e);
      if (was && side && side !== was && now < this.safeUntil && now >= this.invulnUntil) t2.crossed++;
      if (side) t2.sides.set(e, side);
    });
    if (L.name === 'JETPACK' && this.standingOn && this.up.fuel < this.jetpack().fuel / 2) this.up.fuel = this.jetpack().fuel; // practice as often as you like
    if (L.name === 'LIGHTSABER') t2.kills = Math.min(t2.kills, 2);
    if (L.done(this, t2)) return this.endLesson('NICE!');
    if (L.foes && !this.enemies.getChildren().some(e => e.active)) { // send in new ones
      if (!t2.foesAt) t2.foesAt = now + 1200; else if (now > t2.foesAt) { t2.foesAt = 0; this.lessonFoes(); }
    }
  }

  endLesson(praise) {
    const t = this.lesson;
    if (!t.on || t.done || t.no === LESSONS.length - 1) return;
    t.done = true; t.praise = praise; this.hp = this.maxHp();
    this.enemies.getChildren().slice().forEach(e => { this.fx('boom', e.x, e.y); e.destroy(); });
    this.enemyShots.clear(true, true); this.moveDoor(t.no, true);
  }

  lessonText() {
    const t = this.lesson, L = LESSONS[t.no], n = L.count && t.on && !t.done ? L.count(this, t) : null;
    let cue = ''; // tells the player the right moment, early enough to react
    if (t.on && !t.done && L.name === 'BLOCK' && this.enemies.getChildren().some(e => e.mode === 'windup' && e.until - this.now < 240 || e.mode === 'slash' && !e.struck)) cue = 'SWING NOW!';
    if (t.on && !t.done && L.name === 'DODGE' && this.enemyShots.getChildren().some(s => !s.past && Math.abs(s.x - this.player.x) < 90)) cue = 'JUMP NOW!';
    else if (t.on && !t.done && L.name === 'DODGE' && this.enemies.getChildren().some(e => Math.abs(e.x - this.player.x) > 190)) cue = 'Walk closer to the mech';
    const last = t.no === LESSONS.length - 1;
    return '<b>' + (t.no + 1) + '/' + LESSONS.length + '  ' + L.name + (n ? '  ' + Math.min(...n) + ' of ' + n[1] : '') + '</b>\n' +
      (t.done ? '<i>' + t.praise + ' The door is open. Go right!</i>' : cue ? '<i>' + cue + '</i>\n ' : L.text + (last ? '' : '\n<small>N: skip this lesson</small>'));
  }

  setGate(closed) {
    this.gate.body.enable = closed;
    this.tweens.add({ targets: this.gate, y: closed ? GATE_Y : GATE_Y - 420, duration: 350 });
  }

  // ---------- Player ----------
  setCrouch(on) {
    this.crouching = on;
    const h = on ? 24 : 34;
    this.player.body.setSize(18, h, false).setOffset(28.5, 48 - h);
  }

  resetPlayer() {
    const p = this.player;
    const [cx, cy] = CHECKPOINTS[this.checkpoint];
    p.body.reset(cx, cy - 24); // also stops any leftover falling speed
    p.setAlpha(1).setFlipX(false);
    this.anim('idle');
    this.hp = this.maxHp();
    this.invulnUntil = 0; this.stunUntil = 0; this.coyoteUntil = 0; this.bufferUntil = 0;
    this.nextShot = 0; this.chargeStart = null; this.gunBuffer = 0; this.fireLock = false; this.shootPose = 0; this.landUntil = 0; this.wasGrounded = true;
    this.standingOn = null; this.prevBottom = cy; this.dropUntil = 0; this.dropFrom = null; this.dropBuffer = 0; this.jumpFrom = null; this.sinking = false; this.jumpAt = -999;
    this.eatReady = 0; this.chaseMap = null; this.dashUntil = 0; this.dashReady = 0; this.safeUntil = 0; this.safeMax = 0; this.airDash = true; this.jetting = false; this.hook = this.thrown = null; this.hookReady = 0; this.flung = false; this.wallDir = 0; this.wallAt = -999; this.wallLockUntil = 0; this.swingBuffer = 0; this.combo = 0; this.swingsUsed = 0;
  }

  // ---------- Upgrades ----------
  weapon() {
    const kind = this.useGun ? 'gun' : 'saber', n = this.up[kind], name = weaponName(kind, n), plus = this.up[this.useGun ? 'shotPlus' : 'boomPlus'] || 0, better = this.part ? (plus ? ' +' + plus : '') : n ? ' +' + n : '';
    const level = this.part ? MAX_WEAPON : n, more = 1 + plus * PLUS; // in part 2 the shotgun and the boomerang have their own upgrades
    if (this.useGun && this.alt) return { gun: true, shotgun: true, name: 'SHOTGUN' + better, damage: Math.max(1, Math.round((3 + level) * CFG.shotgun.power * more)) };
    if (this.useGun) return { gun: true, name, damage: 3 + n };
    const [, color, tint] = SABERS[Math.floor(n / 3)];
    if (this.alt) return { boomerang: true, name: 'BOOMERANG BLADE' + better, damage: Math.round((16 + level * 16 / 3) * CFG.boomerang.power * more), reach: 40, color, tint };
    const damage = name.startsWith('VOID') ? [106, 109, 111][n % 3] : Math.round(16 + n * 16 / 3); // the Void Saber hits harder than its place in the list, just under the Darksaber
    return { name, damage, reach: n >= MAX_WEAPON ? 52 + n : 44 + n, color, tint };
  }
  // Which of the four weapons the player has, in the order of WEAPONS
  owned() {
    if (this.twist.only !== undefined) return WEAPONS.map((_, i) => i === this.twist.only);
    return [this.hasSaber, true, !!this.up.shotgun, this.hasSaber && !!this.up.boomerang];
  }
  hold(i) { this.useGun = WEAPONS[i].gun; this.alt = WEAPONS[i].alt; this.chargeStart = null; this.swingBuffer = this.gunBuffer = 0; }
  switchWeapon(i) { // without a number: the next one
    const have = this.owned(), now = WEAPONS.findIndex(w => w.gun === this.useGun && w.alt === this.alt);
    if (i === undefined) { i = now; do i = (i + 1) % WEAPONS.length; while (!have[i]); }
    if (!have[i] || i === now) return;
    this.hold(i); this.toast(this.weapon().name, 1200);
  }

  jetpack() {
    const n = this.up.jetLevel, more = CFG.jetMore;
    return { name: JETPACKS[n], fuel: CFG.jetFuel + n * more.fuel, speed: CFG.jetSpeed + n * more.speed, power: CFG.jetPower + n * more.power };
  }
  maxOf(kind) { return kind === 'shotPlus' || kind === 'boomPlus' ? PART2_MAX.extra : this.part ? PART2_MAX.weapon : MAX_WEAPON; }
  healthCap() { return this.part ? PART2_MAX.health : CFG.maxHealth; }
  maxHp() { return Math.min(this.healthCap(), CFG.health + MODES[this.mode].health + this.up.health); }
  maxFood() { return Math.floor(this.maxHp() / 2); } // how much food can be carried
  foodHeal() { return LEVEL.heal || 1 + Math.floor(this.levelNo / 2); } // 1 in levels 1 and 2, 2 in levels 3 and 4, 3 in levels 5 and 6
  runSpeed() { return CFG.run * (this.twist.run || 1) * (1 + CFG.speedBoost * this.up.speed); }
  anim(key) { this.player.play((this.weapon().gun ? '' : 'saber-') + key, true); }
  frame(n) { this.player.anims.stop(); this.player.setTexture(this.weapon().gun ? 'marine' : 'marine-saber', n); }

  // Decides what the next mech drops. A maxed-out upgrade is swapped for one that still helps.
  nextDrop() {
    if (this.part) {
      const lying = k => this.pickups.getChildren().some(u => u.kind === k), missing = ['shotgun', 'boomerang'].find(k => !this.up[k] && !lying(k));
      if (missing) return missing;
      const useful = k => (k === 'health' ? this.maxHp() < this.healthCap() : (this.up[k] || 0) < this.maxOf(k));
      for (let i = 0; i < PART2_DROPS.length; i++) { const k = PART2_DROPS[this.up.drops++ % PART2_DROPS.length]; if (useful(k)) return k; }
      return 'health'; // everything is at its best, so this only heals
    }
    const full = { health: this.maxHp() >= CFG.maxHealth, weapon: this.up.gun >= MAX_WEAPON && this.up.saber >= MAX_WEAPON, speed: this.up.speed >= CFG.maxSpeedBoosts };
    let kind = DROPS[this.up.drops++ % DROPS.length];
    if (full[kind]) kind = DROPS.find(k => !full[k]) || 'health';
    if (kind !== 'weapon') return kind;
    kind = !this.hasSaber || this.up.nextWeapon === 'gun' ? 'gun' : 'saber';
    if (this.up[kind] >= MAX_WEAPON) kind = kind === 'gun' ? 'saber' : 'gun';
    this.up.nextWeapon = kind === 'gun' ? 'saber' : 'gun';
    return kind;
  }

  // Players who reach a boss with few upgrades get most of what they are missing, once per level
  catchUp() {
    if (this.dropped.has('help')) return;
    this.dropped.add('help');
    const [health, weapons] = EXPECTED[this.levelNo], missing = (want, have, most) => Phaser.Math.Clamp(Math.ceil(want * 0.9 - have), 0, most);
    const gifts = [...Array(missing(health, this.up.health, 8)).fill('health'), ...Array(missing(weapons, this.up.gun + this.up.saber, 7)).fill(this.levelNo ? 'saber' : 'gun')];
    if (!gifts.length) return;
    gifts.forEach((kind, i) => this.addPickup(GATE_X - 240 + i * 22, GATE_Y - 60 - i % 2 * 18, kind));
    this.toast('YOU LOOK UNDER-EQUIPPED FOR THIS BOSS\nTake these. Mechs drop more', 4500);
  }

  dropUpgrade(e) {
    if (this.dropped.has(e.id)) return;
    this.dropped.add(e.id);
    const { x, y } = this.net ? { x: this.player.x, y: this.player.y - 30 } : { x: e.x, y: e.homeY - 24 }; // in a team both players get their own, wherever they are
    this.addPickup(x, y, this.nextDrop());
    const beaten = [...this.dropped].filter(id => id !== 'help').length; // a better jetpack comes on top of the usual drop
    if (beaten === 2 && this.levelNo && !this.part) { // and so does the next gadget
      const kind = Object.keys(GADGETS).find(k => !this.up[k] && this.pickups.getChildren().every(u => u.kind !== k));
      if (kind) this.addPickup(x + 24, y - 26, kind);
    }
    if (this.up.jet && beaten === JET_MECH && this.up.jetLevel + this.pickups.getChildren().filter(u => u.kind === 'jetpack').length < JETPACKS.length - 1) this.addPickup(x - 24, y - 26, 'jetpack');
  }

  addPickup(x, y, kind) {
    const u = this.pickups.create(x, y, 'bubble').play('bubble').setDepth(4).setScale(0.8);
    u.mine = !!this.net; u.kind = kind; u.icon = this.add.image(x, y, 'icon-' + ({ shotPlus: 'shotgun', boomPlus: 'boomerang' }[kind] || kind)).setDepth(4.1);
  }

  upgrade(kind, heard) { // heard: the other player picked up the boss's prize
    if (this.teamRun && (kind === 'lightsaber' || kind === 'jetpack' && !this.up.jet)) {
      if (this.prized) return;
      this.prized = true; if (this.net && !heard) this.net.send('prize', this.round, kind);
      this.pickups.getChildren().slice().forEach(u => { if (u.kind === kind) { u.icon.destroy(); u.destroy(); } });
    }
    if (kind === 'lightsaber') { // dropped by the level 1 Guardian
      this.hasSaber = true; this.useGun = this.alt = false; this.chargeStart = null; this.invulnUntil = this.now + 9999;
      this.toast('YOU GOT A LIGHTSABER!\nTry it: J or X', 3000);
      return void this.time.delayedCall(3000, () => this.finishLevel());
    }
    if (kind === 'shotPlus' || kind === 'boomPlus') { this.up[kind] = Math.min((this.up[kind] || 0) + 1, this.maxOf(kind)); return this.toast((kind === 'shotPlus' ? 'SHOTGUN' : 'BOOMERANG') + ' UPGRADE: +' + this.up[kind], 3000); }
    if (GADGETS[kind]) { this.up[kind] = true; return this.toast('YOU GOT A ' + GADGETS[kind][0] + '!\n' + GADGETS[kind][1], 5000); }
    if (kind === 'jetpack' && this.up.jet) { // a better one, from a mech
      this.up.jetLevel = Math.min(this.up.jetLevel + 1, JETPACKS.length - 1); this.up.fuel = this.jetpack().fuel;
      return this.toast(this.jetpack().name + '!\nLonger flights, quicker lift', 3000);
    }
    if (kind === 'jetpack') { // dropped by the level 2 boss
      this.up.jet = true; this.up.fuel = this.jetpack().fuel; this.invulnUntil = this.now + 9999;
      this.toast('YOU GOT A JETPACK!\nTry it: hold Space in the air', 4500);
      return void this.time.delayedCall(4500, () => this.finishLevel());
    }
    if (kind === 'health' && this.maxHp() >= this.healthCap()) { this.hp = Math.min(this.maxHp(), this.hp + 1 + LEVEL.damage); return this.toast('REPAIRED'); }
    if (kind === 'health') {
      this.up.health++; this.hp = Math.min(this.maxHp(), this.hp + 1 + LEVEL.damage); // and heals about one hit
      this.toast('ARMOR PLATING: more max health');
    } else if (kind === 'speed') {
      this.up.speed++; this.toast('SERVO BOOTS: ' + CFG.speedBoost * 100 + '% faster');
    } else {
      this.up[kind] = Math.min(this.up[kind] + 1, this.maxOf(kind));
      this.toast((kind === 'gun' ? 'GUN UPGRADE: ' : 'SABER UPGRADE: ') + weaponName(kind, this.up[kind]), 3000);
    }
  }

  // Dying starts the whole level again, with the upgrades the player arrived with
  spawnGems() {
    GEMS.forEach(([x, surface], i) => {
      if (this.gemsTaken.has(i)) return;
      const y = surface - 20;
      const g = this.gemGroup.create(x, y, 'gems', 2 * 53 + 4 + (i % 6) * 8).setDepth(3);
      g.id = i;
      this.tweens.add({ targets: g, y: y - 4, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: i * 60 });
    });
  }

  // Food around the level, plus the pile outside the boss gate
  spawnFood() {
    FOOD.forEach((_, i) => this.addFood(i));
    const n = this.pile; this.pile = 0;
    this.stockPile(n);
  }

  addFood(id) {
    if (this.foodTaken.has(id)) return;
    let x, y, look = id;
    if (typeof id === 'number') { x = FOOD[id][0]; y = FOOD[id][1] - 9; }
    else { look = +id.slice(4); x = GATE_X - 270 + look % 10 * 22; y = GATE_Y - 9 - Math.floor(look / 10) * 15; }
    const f = this.foodGroup.create(x, y, 'food-' + look % 3).setDepth(3);
    f.id = id; return f;
  }

  // Fuel cans do not grow back, but dying returns the ones taken since the checkpoint
  spawnFuel() {
    FUEL.forEach(([x, y], i) => { if (!this.fuelTaken.has(i)) this.fuelGroup.create(x, y - 9, 'fuel').setDepth(3).id = i; });
  }

  // Eaten food comes back after a while
  regrowFood() {
    while (this.foodDue.length && this.now >= this.foodDue[0][1]) {
      const [id] = this.foodDue.shift();
      this.foodTaken.delete(id);
      const f = this.addFood(id);
      this.fx('hit', f.x, f.y);
    }
  }

  // The pile holds as much food as the player can carry: rows of ten, stacked up
  stockPile(size) { for (; this.pile < size; this.pile++) this.addFood('pile' + this.pile); }

  // Remembers the player's exact state. Dying brings all of it back.
  savePoint() {
    this.saved = {
      hp: this.hp, up: { ...this.up }, gems: this.gems, gemsTaken: new Set(this.gemsTaken), foodTaken: new Set(this.foodTaken), fuelTaken: new Set(this.fuelTaken), pile: this.pile,
      dropped: new Set(this.dropped), pickups: this.pickups.getChildren().map(u => [u.x, u.y, u.kind]),
    };
  }

  loadPoint() {
    const s = this.saved;
    this.up = { ...s.up }; this.gems = s.gems; this.pile = s.pile;
    this.gemsTaken = new Set(s.gemsTaken); this.foodTaken = new Set(s.foodTaken); this.foodDue = [...s.foodTaken].map(id => [id, this.now + CFG.foodBack]); this.dropped = new Set(s.dropped);
    this.fuelTaken = new Set(s.fuelTaken); this.fuelGroup.clear(true, true); this.spawnFuel();
    this.gemGroup.getChildren().forEach(g => this.tweens.killTweensOf(g));
    this.gemGroup.clear(true, true); this.spawnGems();
    this.foodGroup.clear(true, true); this.spawnFood();
    this.pickups.getChildren().forEach(u => u.icon.destroy());
    this.pickups.clear(true, true); s.pickups.forEach(p => this.addPickup(...p));
    this.gateOpen = this.gems >= LEVEL.gemsNeeded; this.setGate(!this.gateOpen);
  }

  // Back to the last checkpoint, exactly as the player was when reaching it. Enemies and the boss come back.
  respawn() {
    this.enemies.clear(true, true); this.shots.clear(true, true); this.enemyShots.clear(true, true);
    if (this.bossActive) {
      this.bossActive = false; this.boss = null;
      this.cameras.main.setBounds(0, WORLD_TOP, WORLD_W, WORLD_H - WORLD_TOP);
    }
    this.setCrouch(false); this.loadPoint(); this.resetPlayer(); this.hp = this.tutorial ? this.maxHp() : this.teamRun ? Math.max(this.saved.hp, Math.ceil(this.maxHp() / 2)) : this.saved.hp; this.spawnEnemies();
    if (this.tutorial) this.lesson.on = this.lesson.done = false; // the lesson starts over
    this.state = 'play';
  }

  hurt(fromX, damage = this.bossActive ? LEVEL.bossDamage : LEVEL.damage) {
    if (this.state !== 'play' || this.now < this.invulnUntil || this.now < this.safeUntil) return false; // nothing can hit you in a dash or dash attack
    this.hp = Math.max(0, this.hp - damage * (this.twist.pain || 1)); this.dashUntil = 0; this.hook = null;
    this.invulnUntil = this.now + CFG.invuln; this.stunUntil = this.now + 180; this.chargeStart = null; this.wallLockUntil = 0;
    const push = this.standingOn ? 130 : 60; // gentler in the air, so a hit is less likely to mean a pit
    this.player.setAccelerationX(0).setVelocity(this.player.x < fromX ? -push : push, -150);
    this.cameras.main.shake(120, 0.012);
    if (this.hp <= 0) this.die();
    return true;
  }

  die() {
    if (this.state !== 'play') return;
    if (this.net) return this.goDown();
    this.hp = 0; this.state = 'dead'; this.deaths++; this.respawnAt = this.now + 1200; this.chargeStart = null;
    this.player.setAccelerationX(0).setVelocityX(0).setAlpha(1); this.anim('die'); this.swing = null; this.hook = this.thrown = null;
  }

  updatePlayer() {
    const p = this.player, b = p.body, now = this.now;
    const down = n => this.keys[n].some(k => k.isDown);
    const pressed = n => this.keys[n].map(k => Phaser.Input.Keyboard.JustDown(k)).some(Boolean);
    const grounded = !!this.standingOn;
    const stunned = now < this.stunUntil;

    if (grounded && b.velocity.y >= 0) this.coyoteUntil = now + CFG.coyote;
    if (grounded && !this.wasGrounded) this.landUntil = now + 90;
    this.wasGrounded = grounded;
    // Down + Jump drops through a floor. It also works pressed just before landing, or with Down a moment after Jump
    const downNow = pressed('down');
    if (grounded) this.sinking = false;
    if (pressed('jump')) {
      this.sinking = false;
      if (down('down') && !this.wallDir) this.dropBuffer = now + CFG.jumpBuffer; else this.bufferUntil = now + CFG.jumpBuffer;
    }
    if (now < this.dropBuffer && grounded) {
      this.dropBuffer = 0;
      if (this.canDrop(this.standingOn)) this.dropThrough(this.standingOn); else this.bufferUntil = now + CFG.jumpBuffer;
    } else if (downNow && this.jumpFrom && now - this.jumpAt < 80 && this.canDrop(this.jumpFrom)) this.dropThrough(this.jumpFrom);

    const crouch = !!this.standingOn && down('down');
    if (crouch !== this.crouching) this.setCrouch(crouch);

    const dir = (down('right') ? 1 : 0) - (down('left') ? 1 : 0);
    if (grounded) this.airDash = true;
    if (this.wallDir && !grounded) { this.wallAt = now; this.lastWall = this.wallDir; }
    if (grounded || this.wallDir) this.flung = false;
    const hookDown = pressed('hook');
    if (hookDown && !this.up.hook && this.levelNo) this.toast('NO GRAPPLING HOOK YET', 1000);
    else if (hookDown && !this.hook && now >= (this.hookReady || 0) && !stunned) this.throwHook(dir || (p.flipX ? -1 : 1));
    else if (this.hook && (!down('hook') || now < this.bufferUntil || stunned)) this.dropHook(now < this.bufferUntil && !stunned);
    const nearWall = !grounded && now - this.wallAt < CFG.coyote; // coyote time also works for walls

    // Dash: once in the air, refreshed by landing or touching a wall
    const dashing = now < this.dashUntil;
    if (pressed('dash') && !this.hook && !stunned && !crouch && now >= this.dashReady && (grounded || this.airDash)) {
      this.dashDir = this.wallDir && !grounded ? -this.wallDir : dir || (p.flipX ? -1 : 1);
      this.dashUntil = now + CFG.dashTime; this.dashReady = now + CFG.dashCooldown; this.airDash = grounded; this.ghostAt = 0;
      this.safeUntil = this.dashUntil + CFG.dashSafe; this.safeMax = now + CFG.dashSafeMax;
      if (this.swing) this.dashAttack(this.swing.until - now);
      this.wallLockUntil = 0; this.jumpCut = true;
      p.setFlipX(this.dashDir < 0);
    } else if (dashing && this.wallDir === this.dashDir) this.dashUntil = 0;
    const inDash = now < this.dashUntil;
    if (dashing && !inDash) b.velocity.x = this.dashDir * this.runSpeed();
    if (this.wasDashing && !inDash && !stunned) b.velocity.x = Phaser.Math.Clamp(b.velocity.x, -this.runSpeed(), this.runSpeed());
    this.wasDashing = inDash;

    if (!stunned) {
      const jump = now < this.bufferUntil;
      if (jump && now < this.coyoteUntil) {
        p.setVelocityY(-CFG.jump); this.startJump();
      } else if (jump && nearWall) {
        p.setVelocity(-this.lastWall * CFG.wallJumpX, -CFG.jump); this.startJump();
        this.wallLockUntil = now + CFG.wallLock; this.wallAt = -999; this.airDash = true;
        p.setFlipX(this.lastWall > 0);
        this.fx('hit', p.x + this.lastWall * 10, p.y + 14);
      } else if (inDash) {
        p.setVelocity(this.dashDir * CFG.dashSpeed, 0);
        if (now >= this.ghostAt) { this.ghost(); this.ghostAt = now + 25; }
      }
      if (now >= this.dashUntil && now >= this.wallLockUntil) {
        if (dir && !this.swing) p.setFlipX(dir < 0);
        const target = crouch ? 0 : dir * this.runSpeed(), flying = this.flung && Math.abs(b.velocity.x) > this.runSpeed() && b.velocity.x * dir >= 0; // keeps the speed of a swing until landing
        const step = (flying ? 120 : CFG.accel) * this.dt;
        if (this.hook) { b.velocity.x += dir * CFG.hook.swing * this.dt; } // pumps the swing
        else b.velocity.x += Phaser.Math.Clamp(target - b.velocity.x, -step, step);
      }
      if (b.velocity.y < 0 && !this.hook && !down('jump') && !this.jumpCut && now - this.jumpAt >= CFG.minRise) { b.velocity.y *= 0.6; this.jumpCut = true; }
    }
    // Jetpack: starts once a jump is over and you start to fall, and lifts you while Space is held
    const vent = !stunned && !this.hook && !this.sinking && now >= this.dashUntil && !down('down') && !(grounded && Math.abs(b.velocity.x) > 60) && VENTS.find(([x, y, h]) => Math.abs(p.x - x) < 20 && b.bottom <= y + 2 && b.bottom > y - h - 20);
    const ceiling = this.bossActive ? GATE_Y - 210 : WORLD_TOP + 30;
    this.jetting = !stunned && !this.hook && !grounded && now >= this.dashUntil && now >= this.bufferUntil && down('jet') && !down('down') && !this.sinking && this.up.jet && !vent && !this.inStorm() && this.up.fuel > 0 && (this.jetting || b.velocity.y > 40);
    if (this.jetting) {
      const jet = this.jetpack();
      if (!this.twist.fuel) this.up.fuel = Math.max(0, this.up.fuel - this.dt * 1000); this.jumpCut = true;
      const lift = p.y < ceiling ? 0 : -jet.speed, step = jet.power * this.dt;
      b.velocity.y += Phaser.Math.Clamp(lift - b.velocity.y, -step, step);
    }
    if (vent) { // air vents lift you for free, and hold you up at the top of the stream. Running across or holding Down keeps you on the ground
      const lift = Phaser.Math.Clamp((vent[1] - vent[2] - b.bottom) * 6, -CFG.ventSpeed, 60), step = CFG.jetPower * this.dt;
      b.velocity.y += Phaser.Math.Clamp(lift - b.velocity.y, b.velocity.y < lift ? 0 : -step, step); this.jumpCut = true; this.airDash = true;
    }
    // Falling is faster than rising, so jumps feel snappy. Holding toward a wall slides slowly down it.
    const vy = b.velocity.y, sliding = !grounded && !this.hook && !this.jetting && this.wallDir && dir === this.wallDir && vy > 0;
    if (sliding) { b.velocity.y = Math.min(vy, CFG.wallSlide); this.airDash = true; p.setFlipX(this.wallDir > 0); }
    b.setGravityY(now < this.dashUntil || this.jetting || vent ? -this.grav : vy > 0 && !this.hook ? this.grav * (CFG.fallMult - 1) : 0);
    this.updateShadow(b, grounded);
    p.x = Phaser.Math.Clamp(p.x, this.bossActive ? ARENA_L + 10 : 10, !this.bossActive && !this.gateOpen && p.x < GATE_X + 20 ? GATE_X - 15 : WORLD_W - 10); // no flying over the closed gate

    if (this.tutorial && !this.bossActive) p.x = Phaser.Math.Clamp(p.x, ...this.lessonEdges());

    // Guns fire on press, then charge while held. Swords swing.
    const { gun, shotgun, boomerang } = this.weapon();
    if (pressed('eat')) {
      if (now < this.eatReady) this.toast('STILL CHEWING', 600);
      else if (!this.up.food) this.toast('NO FOOD', 1000);
      else if (this.hp >= this.maxHp()) this.toast('HEALTH IS FULL', 1000);
      else { this.eatReady = now + CFG.eatDelay; this.up.food--; this.hp = Math.min(this.maxHp(), this.hp + this.foodHeal()); this.fx('hit', this.player.x, this.player.y); }
    }
    if (pressed('swap')) this.switchWeapon();
    this.keys.slots.forEach((ks, i) => { if (ks.map(k => Phaser.Input.Keyboard.JustDown(k)).some(Boolean)) this.switchWeapon(i); });
    const face = p.flipX ? -1 : 1, gx = p.x + face * 22, gy = p.y + (crouch ? 7 : -2);
    const firePressed = pressed('fire'), full = CFG.chargeLevels[CFG.chargeLevels.length - 1].ms;
    if (!down('fire')) this.fireLock = false;
    if (!gun && !boomerang) this.updateSword(firePressed, face); else this.swing = null;
    if (boomerang) this.updateThrow(firePressed, face);
    if (firePressed) this.gunBuffer = now + CFG.attackBuffer;
    const loaded = now >= this.nextShot;
    if (gun && loaded && now < this.gunBuffer) if (shotgun) this.blast(gx, gy, face); else this.shoot(gx, gy, face, 0); // then holding on charges the next shot
    if (!gun || shotgun || now < this.nextShot) this.chargeStart = null;
    else if (down('fire') && this.chargeStart === null && !this.fireLock) this.chargeStart = now;
    if (this.chargeStart !== null) {
      const ms = now - this.chargeStart, expired = ms >= full + CFG.maxHold;
      if (!down('fire') || expired) {
        const level = this.chargeLevel(ms);
        this.chargeStart = null;
        this.fireLock = expired; // let go of the button before charging again
        if (level) this.shoot(gx, gy, face, level);
      }
    }
    const held = this.chargeStart === null ? 0 : now - this.chargeStart;
    this.charge = Math.min(1, held / full); this.level = this.chargeLevel(held);
    this.chargeEnding = held > full + CFG.maxHold / 2; // the bar flashes for the last second
    this.chargeGlow.setVisible(held > 200).setPosition(gx, gy).setScale(CFG.blastScale);

    // Animation
    const posing = now < this.shootPose;
    if (now < this.dashUntil) this.frame(14);
    else if (sliding) this.frame(33);
    else if (!grounded) this.frame(b.velocity.y < -150 ? 30 : b.velocity.y < 0 ? 31 : b.velocity.y < 150 ? 32 : 33);
    else if (crouch) posing ? p.play('crouchShoot', true) : this.anim('crouch');
    else if (Math.abs(b.velocity.x) > 15) this.anim('run');
    else if (now < this.landUntil && !posing) this.frame(34);
    else posing ? p.play('shoot', true) : this.anim('idle');
    p.setAlpha(now < this.invulnUntil && Math.floor(now / 70) % 2 ? 0.3 : 1);

    // Falling with nothing left to land on: no need to wait for the bottom of a tall level
    if (PITS.some(([x, y, w]) => p.x > x && p.x < x + w && b.y > y + 90)) return this.die();
    const doomed = !(this.up.jet && this.up.fuel) && !this.hook && !grounded && vy > 0 && !WALLS.some(([x, y, w, h]) => Math.abs(x - p.x) < 250 && y + h > b.bottom - 150)
      && !PLATFORMS.some(([x, y, w]) => y > b.bottom - 150 && x < p.x + 250 && x + w > p.x - 250);
    if (p.y > WORLD_H + 60 || doomed) this.die();
  }

  inStorm() { return PITS.some(([x, , w]) => Math.abs(this.player.x - x - w / 2) < w / 2 + 12); }

  startJump() {
    this.bufferUntil = this.coyoteUntil = 0; this.jumpCut = false; this.dashUntil = 0;
    this.jumpAt = this.now; this.jumpFrom = this.standingOn; this.standingOn = null;
  }

  // Any floor with another one below it can be dropped through. Small ones always can, the tops of walls never
  canDrop([, y, w, solid]) {
    const b = this.player.body;
    return !solid && (w < 300 || PLATFORMS.some(([qx, qy, qw, wall]) => !wall && qy > y && b.right > qx && b.x < qx + qw));
  }

  // Until you land or press jump again, neither a held Space nor an air vent lifts you back up
  dropThrough(floor) {
    this.dropFrom = floor; this.dropUntil = this.now + 300; this.sinking = true;
    this.standingOn = this.jumpFrom = null; this.coyoteUntil = this.bufferUntil = 0; this.jumpCut = true;
    this.player.setVelocityY(80);
  }

  // Attacking in a dash, or right after it, keeps you safe until the attack is over
  dashAttack(ms) {
    if (this.now < this.safeUntil) this.safeUntil = Math.max(this.safeUntil, Math.min(this.safeMax, this.now + ms + CFG.dashSafe));
  }

  // Fading copy of the player left behind by a dash
  ghost(p = this.player) {
    const g = this.add.image(p.x, p.y, p.texture.key, p.frame.name).setFlipX(p.flipX).setScale(p.scaleX, p.scaleY).setDepth(4.9).setAlpha(0.55);
    this.tweens.add({ targets: g, alpha: 0, duration: 260, onComplete: () => g.destroy() });
  }

  // A saber strike by an enemy. The player blocks it by swinging a saber at the same moment.
  strike(e, reach, bothSides) {
    if (this.net && this.net.host) this.net.send('strike', this.round, e.net, Math.round(e.x), Math.round(e.y), e.dir, reach, !!bothSides); // the friend's computer checks if it hits them
    return this.asMe(() => this.struck(e, reach, bothSides));
  }

  struck(e, reach, bothSides) {
    const p = this.player, ahead = (p.x - e.x) * e.dir;
    if (Math.abs(p.y - e.y) > 44 || ahead > reach || ahead < (bothSides ? -reach : -12)) return 'miss';
    const swungAt = this.now - this.lastSwingAt, facing = this.swingAll || (e.x - p.x) * this.lastSwingFace > -8;
    if (!this.useGun && !this.alt && facing && swungAt <= BLOCK.early + BLOCK.late) {
      this.swingsUsed = Math.max(0, this.swingsUsed - 1); // a block gives the swing back
      this.lesson.blocks++;
      const x = (p.x + e.x) / 2;
      [[0, 0], [-8, -8], [9, -5]].forEach(([dx, dy]) => this.fx('hit', x + dx, p.y - 4 + dy));
      this.cameras.main.shake(90, 0.008);
      this.player.setVelocityX(-e.dir * -60);
      return 'block';
    }
    return this.hurt(e.x) ? 'hit' : 'miss';
  }

  // ---------- Swords ----------
  swingsLeft() { return comboSize(this.up.saber) - this.swingsUsed; }

  updateSword(pressed, face) {
    const p = this.player, now = this.now, w = this.weapon();
    if (pressed) this.swingBuffer = now + CFG.attackBuffer; // a press slightly early still counts
    if (now - this.lastSwingAt >= CFG.comboReset) this.swingsUsed = 0;
    if (now < this.swingBuffer && now >= this.stunUntil && this.swingsLeft() > 0) {
      this.swingsUsed++;
      this.combo = now - this.lastSwingAt < 600 ? (this.combo + 1) % 3 : 0; // the third swing hits all around, harder
      this.swing = { start: now, until: now + 150, hit: new Set(), face, spin: this.combo === 2 };
      this.lastSwingAt = now; this.lastSwingFace = face; this.swingAll = this.combo === 2;
      this.swingBuffer = 0; this.dashAttack(150);
      if (this.net) this.net.send('swing', this.round, this.combo, w.tint, w.reach, face);
      this.slash.setVisible(true).setFlipX(face < 0).setScale(w.reach / (this.combo === 2 ? 28 : 44)).play('swing' + this.combo + '-' + w.tint);
    }
    const s = this.swing;
    if (!s) return;
    if (now >= s.until) { this.swing = null; return; }
    const top = p.y - (s.spin ? 34 : 28), h = s.spin ? 64 : 54;
    const area = s.spin ? new Phaser.Geom.Rectangle(p.x - w.reach, top, w.reach * 2, h)
      : new Phaser.Geom.Rectangle(s.face > 0 ? p.x - 8 : p.x + 8 - w.reach, top, w.reach, h);
    const touches = o => o.active && o.body.enable && Phaser.Geom.Rectangle.Overlaps(area, o.body);
    this.enemies.getChildren().slice().forEach(e => {
      if (s.hit.has(e) || !touches(e)) return;
      s.hit.add(e);
      if (e.duelist && e.saber && e.mode === 'stalk' && Math.random() < PARRY[this.levelNo]) { // the boss blocks too
        this.fx('hit', (e.x + p.x) / 2, e.y - 4); this.fx('swing1-' + LEVEL.boss.slash, e.x + e.dir * 20, e.y).setFlipX(e.dir < 0);
        return;
      }
      e.pushDir = Math.sign(e.x - p.x) || s.face;
      if (now < this.safeUntil) this.lesson.dashHits++;
      this.damage(e, s.spin ? Math.ceil(w.damage * 1.5) : w.damage, (e.x + p.x) / 2 + s.face * 8, e.body.center.y);
    });
    this.enemyShots.getChildren().slice().forEach(o => { if (touches(o)) { this.fx('hit', o.x, o.y); this.cutShot(o); } }); // cuts bolts down
  }

  cutShot(s) { if (this.net && s.net) this.net.send('cut', this.round, s.net); s.destroy(); }

  drawBlade() {
    const g = this.blade.clear(), p = this.player, w = this.weapon();
    this.enemies.getChildren().forEach(e => {
      if (e.type !== 'knight' || !e.active) return;
      const swing = e.mode === 'slash' ? Phaser.Math.Linear(-2.3, 0.8, Phaser.Math.Clamp(1 - (e.until - this.now) / 200, 0, 1)) : e.mode === 'windup' ? -2.3 : -0.8;
      this.drawSaber(g, e.x + e.dir * 10, e.y, e.dir, swing, 28, 0xff3030);
    });
    const b = this.boss;
    if (b && b.duelist && b.saber) {
      const swing = b.mode === 'slash' ? Phaser.Math.Linear(-2.3, b.spin ? 4 : 0.9, Phaser.Math.Clamp((this.now - b.slashAt) / 200, 0, 1)) : b.mode === 'windup' || b.mode === 'wave' || b.mode === 'power' ? -2.3 : b.mode === 'stun' ? 1.2 : -0.8;
      this.drawSaber(g, b.x + b.dir * 14, b.y, b.dir, swing, 46, LEVEL.boss.color);
    }
    if (this.slash.visible) this.slash.setPosition(p.x + (this.combo === 2 ? 0 : (this.slash.flipX ? -1 : 1) * w.reach * 0.5), p.y - 2);
    if (this.jetting && this.state === 'play') { // flame from the jetpack
      const x = p.x - (p.flipX ? -1 : 1) * 8, y = p.y + 8, n = this.up.jetLevel, long = 12 + n * 3 + Math.random() * 9;
      g.fillStyle([0xff7a2f, 0xff7a2f, 0xff4a3c, 0xa040ff, 0x30c8e8][n], 0.9).fillTriangle(x - 5, y, x + 5, y, x, y + long).fillStyle(0xffe08a).fillTriangle(x - 2.5, y, x + 2.5, y, x, y + long * 0.6);
    }
    this.drawHook(g);
    if (this.thrown) this.drawBoomerang(g, this.thrown.x, this.thrown.y, this.now / 45, this.thrown.color);
    if (w.boomerang && !this.thrown && this.state !== 'dead' && this.state !== 'down' && p.visible) this.drawBoomerang(g, p.x + (p.flipX ? -12 : 12), p.y + (this.crouching ? 7 : 0), p.flipX ? 2.6 : -1.4, w.color, 8);
    if (w.gun || w.boomerang || this.state === 'dead' || this.state === 'down' || this.state === 'title' && !p.visible) return;
    const face = p.flipX ? -1 : 1, s = this.swing;
    let angle = this.now < this.dashUntil ? 2.9 : -0.9; // held up in front, trailing behind in a dash
    if (s) angle = Phaser.Math.Linear(-2.2, s.spin ? 4 : 0.7, Math.min(1, (this.now - s.start) / 110)) * (this.combo === 1 ? -1 : 1) + (this.combo === 1 ? -0.9 : 0);
    const x = p.x + face * 10, y = p.y + (this.crouching ? 7 : 0), len = w.reach * 0.55;
    this.drawSaber(g, x, y, face, angle, len, w.color, p.alpha * (!s && this.swingsLeft() <= 0 ? 0.35 : 1)); // dim until the combo is back
  }

  drawSaber(g, x, y, face, angle, len, color, alpha = 1) {
    const cos = Math.cos(angle) * face, sin = Math.sin(angle);
    const line = (width, c, a, from, to) => g.lineStyle(width, c, a * alpha).lineBetween(x + cos * from, y + sin * from, x + cos * to, y + sin * to);
    if (color === SABERS[8][1]) { line(8, 0xffffff, 0.16, 3, len + 1); line(5.5, 0xc8c8e0, 0.4, 3, len); line(3.4, color, 1, 3, len); } // the black one glows softly
    else if (color) { line(6, color, 0.3, 3, len); line(3, color, 0.9, 3, len); line(1.2, 0xffffff, 1, 3, len); }
    else { line(7, 0xffffff, 0.25, 3, len + 1); line(4.5, 0xffffff, 0.95, 3, len + 1); line(2.6, 0x000000, 1, 3, len); } // the Darksaber: black with a white edge
    line(3, 0xa89a70, 1, -3, 3);
  }

  chargeLevel(ms) { return CFG.chargeLevels.filter(l => ms >= l.ms).length; }

  // Platforms are solid from above only. The feet land if they crossed a surface since the
  // last step, or are only a few pixels short of one while falling.
  landOnPlatforms(b) {
    const feet = b.bottom, before = Math.min(this.prevBottom, feet);
    this.standingOn = null;
    if (b.velocity.y >= 0) {
      for (const q of PLATFORMS) {
        const [x, y, w] = q;
        if (b.right <= x || b.x >= x + w || (this.dropFrom && y === this.dropFrom[1] && this.now < this.dropUntil)) continue;
        if (feet >= y && before <= y + CFG.ledgeAssist) {
          b.position.y = y - b.height; b.velocity.y = 0; b.updateCenter();
          this.standingOn = q;
          break;
        }
      }
    }
    this.prevBottom = b.bottom;
  }

  // What flyers can't pass: walls, floors and the closed gate, as [x, y, width, height]
  flyerSolids() {
    if (this.solidsFor !== LEVEL) { this.solidsFor = LEVEL; this.solids = [...WALLS, ...LEVEL.platforms.map(([x, y, w]) => [x, y, w, 20])]; }
    return this.gate.body.enable ? [...this.solids, [GATE_X - 6, GATE_Y - 400, 12, 400]] : this.solids;
  }

  // Flyers bump into things with the middle of their body, so their wings fit through narrow openings
  keepFlyersOut() {
    const solids = this.flyerSolids(), { hw, hh } = FLYER;
    this.enemies.getChildren().forEach(e => {
      if (!flies(e) || !e.active) return;
      const b = e.body;
      for (const [x, y, w, h] of solids) {
        const left = b.center.x + hw - x, right = x + w - b.center.x + hw, up = b.center.y + hh - y, down = y + h - b.center.y + hh, least = Math.min(left, right, up, down);
        if (least <= 0) continue;
        if (least === left || least === right) {
          const side = least === left ? 1 : -1; // which way it was flying when it hit
          b.position.x += side > 0 ? -left : right; e.bumped = side;
          if (b.velocity.x * side > 0) b.velocity.x = 0;
        } else {
          b.position.y += least === up ? -up : down;
          if (b.velocity.y * (least === up ? 1 : -1) > 0) b.velocity.y = 0;
        }
        b.updateCenter();
      }
    });
  }

  // A map of the area around a point: how many steps each small square is from it, going around walls and floors
  flightMap(tx, ty) {
    const { cell, size, hw, hh } = FLYER, x0 = tx - size * cell / 2, y0 = ty - size * cell / 2, steps = new Int16Array(size * size).fill(-1); // -1: can't be reached, -2: solid
    const span = (from, to) => [Math.max(0, Math.ceil(from / cell - 0.5)), Math.min(size - 1, Math.floor(to / cell - 0.5))];
    this.flyerSolids().forEach(([x, y, w, h]) => {
      const [i0, i1] = span(x - hw + 0.5 - x0, x + w + hw - 0.5 - x0), [j0, j1] = span(y - hh + 0.5 - y0, y + h + hh - 0.5 - y0);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) steps[j * size + i] = -2;
    });
    const map = { x0, y0, steps }, start = this.freeCell(map, tx, ty);
    if (start < 0) return map;
    const queue = [start]; steps[start] = 0;
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q], i = c % size;
      [i > 0 && c - 1, i < size - 1 && c + 1, c - size, c + size].forEach(n => {
        if (n !== false && n >= 0 && n < size * size && steps[n] === -1) { steps[n] = steps[c] + 1; queue.push(n); }
      });
    }
    return map;
  }

  // The open square closest to a point, or -1
  freeCell({ x0, y0, steps }, x, y) {
    const { cell, size } = FLYER, ci = Math.floor((x - x0) / cell), cj = Math.floor((y - y0) / cell);
    let best = -1, least = 99;
    for (let j = cj - 3; j <= cj + 3; j++) for (let i = ci - 3; i <= ci + 3; i++) {
      const d = Math.hypot(i - ci, j - cj);
      if (i >= 0 && j >= 0 && i < size && j < size && d < least && steps[j * size + i] !== -2) { best = j * size + i; least = d; }
    }
    return best;
  }

  // Where to fly now to reach the point the map was made for: as far along the way as there is a clear line
  wayAlong(e, map, tx, ty) {
    const { cell, size } = FLYER, { x0, y0, steps } = map, ex = e.body.center.x, ey = e.body.center.y;
    const clear = (x, y) => {
      const n = Math.ceil(Math.hypot(x - ex, y - ey) / 4);
      for (let k = 1; k <= n; k++) {
        const i = Math.floor((ex + (x - ex) * k / n - x0) / cell), j = Math.floor((ey + (y - ey) * k / n - y0) / cell);
        if (i < 0 || j < 0 || i >= size || j >= size || steps[j * size + i] === -2) return false;
      }
      return true;
    };
    if (clear(tx, ty)) return [tx, ty];
    let c = this.freeCell(map, ex, ey), to = null;
    if (c < 0 || steps[c] <= 0) return [tx, ty]; // right next to it, or no way there
    for (let k = 0; k < 40 && steps[c] > 0; k++) {
      c = [c - 1, c + 1, c - size, c + size].find(n => steps[n] === steps[c] - 1);
      const x = x0 + (c % size + 0.5) * cell, y = y0 + (Math.floor(c / size) + 0.5) * cell;
      if (!to || clear(x, y)) to = [x, y]; else break;
    }
    return to;
  }

  // Walls block from the sides and below. wallDir says which side the player is touching (-1, 0 or 1).
  collideWalls(b) {
    const headBefore = this.prevBottom - b.height;
    this.wallDir = 0;
    for (const [x, y, w, h] of WALLS) {
      if (b.bottom <= y + CFG.ledgeAssist || b.y >= y + h) continue;
      const left = b.right - x, right = x + w - b.x; // how far the body is into each side
      if (left > 0 && right > 0) {
        if (b.velocity.y < 0 && headBefore >= y + h - 1 && Math.min(left, right) > 7) { // bumped it from below
          b.position.y = y + h; b.velocity.y = 0; b.updateCenter(); continue;
        }
        b.position.x = left < right ? x - b.width : x + w;
        if (b.velocity.x * (left < right ? 1 : -1) > 0) b.velocity.x = 0;
        b.updateCenter();
      }
      if (b.bottom < y + 20 || b.y > y + h - 10) continue; // needs a proper grip
      if (Math.abs(b.right - x) < 1.5) this.wallDir = 1;
      else if (Math.abs(x + w - b.x) < 1.5) this.wallDir = -1;
    }
  }

  updateShadow(b, grounded) {
    const floor = Math.min(...PLATFORMS.filter(([x, y, w]) => y >= b.bottom - 1 && b.right > x && b.x < x + w).map(q => q[1]));
    this.shadow.setVisible(!grounded && isFinite(floor)).setPosition(b.center.x, floor + 1)
      .setScale(Phaser.Math.Clamp(1.1 - (floor - b.bottom) / 160, 0.5, 1.1), 1);
  }

  shoot(x, y, dir, level) { // level 0 is a normal shot, 1-3 are charged
    this.gunBuffer = 0; this.dashAttack(100); if (this.net) this.net.send('fire', this.round, x, y, dir, level);
    const charged = level > 0, L = CFG.chargeLevels[level - 1];
    const s = this.shots.create(x, y, charged ? 'charged' : 'bullet').setFlipX(dir < 0).setDepth(6);
    if (charged) { s.play('charged').setScale(CFG.blastScale); s.body.setSize(34, 30); this.cameras.main.shake(50 + level * 30, 0.003 * level); }
    else s.body.setSize(10, 6);
    s.damage = this.weapon().damage * (charged ? L.times : 1); s.charged = charged; s.hitSet = new Set();
    s.setVelocityX(dir * CFG.shotSpeed);
    this.lesson.charge = Math.max(this.lesson.charge || 0, level);
    this.reload = CFG.gunReload; this.nextShot = this.now + this.reload; this.shootPose = this.now + 140;
  }

  // ---------- Shotgun ----------
  blast(x, y, dir) {
    const c = CFG.shotgun, damage = this.weapon().damage;
    this.gunBuffer = 0; this.dashAttack(100); if (this.net) this.net.send('fire', this.round, x, y, dir, -1);
    for (let i = 0; i < c.pellets; i++) {
      const a = (i / (c.pellets - 1) - 0.5) * 2 * c.spread, s = this.shots.create(x, y, 'bullet').setFlipX(dir < 0).setDepth(6).setScale(0.8);
      s.body.setSize(10, 6); s.setRotation(a * dir);
      Object.assign(s, { damage, charged: false, hitSet: new Set(), from: x, seen: i > 0 }); // bosses dodge the whole blast or nothing
      s.setVelocity(Math.cos(a) * dir * CFG.shotSpeed * 1.5, Math.sin(a) * CFG.shotSpeed * 1.5);
    }
    this.fx('hit', x + dir * 4, y); this.cameras.main.shake(70, 0.006);
    this.reload = c.reload; this.nextShot = this.now + c.reload; this.shootPose = this.now + 180;
  }

  // ---------- Boomerang blade ----------
  updateThrow(pressed, face) {
    if (pressed) this.swingBuffer = this.now + CFG.attackBuffer;
    if (this.thrown || this.now >= this.swingBuffer || this.now < this.stunUntil) return;
    const p = this.player, w = this.weapon();
    this.swingBuffer = 0; this.dashAttack(150); this.threwAt = this.now;
    this.thrown = { x: p.x + face * 12, y: p.y - 2, vx: face * CFG.boomerang.speed, vy: 0, dir: face, back: false, hit: new Set(), damage: w.damage, color: w.color };
  }

  moveThrown() {
    const t = this.thrown, p = this.player, c = CFG.boomerang;
    if (!t) return;
    const turn = () => { t.back = true; t.hit.clear(); };
    if (!t.back) {
      t.vx -= t.dir * c.slow * this.dt; t.x += t.vx * this.dt;
      if (t.vx * t.dir <= 0) turn();
      else if (WALLS.some(([x, y, w, h]) => t.x > x - 4 && t.x < x + w + 4 && t.y > y && t.y < y + h) || this.gate.body.enable && Math.abs(t.x - GATE_X) < 10) { this.fx('hit', t.x, t.y); turn(); }
    } else { // flies back to you through everything
      const dx = p.x - t.x, dy = p.y - 2 - t.y, d = Math.hypot(dx, dy), go = c.back * this.dt;
      if (d <= go + 10) { this.thrown = null; return; }
      t.x += dx / d * go; t.y += dy / d * go;
    }
    const area = new Phaser.Geom.Rectangle(t.x - 13, t.y - 13, 26, 26), touches = o => o.active && o.body.enable && Phaser.Geom.Rectangle.Overlaps(area, o.body);
    this.enemies.getChildren().slice().forEach(e => {
      if (t.hit.has(e) || !touches(e) || this.state !== 'play') return;
      t.hit.add(e);
      if (e.duelist && e.saber && e.mode !== 'stun' && Math.random() < BLOCK.shots) { // knocked back to you
        this.fx('hit', t.x, t.y); this.fx('swing1-' + LEVEL.boss.slash, e.x + e.dir * 20, e.y).setFlipX(e.dir < 0);
        if (!t.back) { turn(); t.hit.add(e); }
        return;
      }
      e.pushDir = Math.sign(e.x - p.x) || t.dir;
      this.damage(e, t.damage, t.x, t.y);
    });
    this.enemyShots.getChildren().slice().forEach(o => { if (touches(o)) { this.fx('hit', o.x, o.y); this.cutShot(o); } }); // cuts bolts down
  }

  drawBoomerang(g, x, y, angle, color, size = 11) {
    const arm = a => [x + Math.cos(a) * size, y + Math.sin(a) * size], [ax, ay] = arm(angle), [bx, by] = arm(angle + 1.9);
    [[6, color || 0xffffff, 0.35], [3.5, color || 0xffffff, 1], [1.4, color ? 0xffffff : 0x000000, 1]].forEach(([w, c, a]) => g.lineStyle(w, c, a).lineBetween(x, y, ax, ay).lineBetween(x, y, bx, by));
  }

  // ---------- Grappling hook ----------
  // Takes the nearest ring ahead. Without one, it flies up and forward until it meets a platform or a wall.
  throwHook(face) {
    const p = this.player, { range } = CFG.hook;
    this.hookReady = this.now + CFG.hook.cooldown;
    const ring = RINGS.filter(r => r !== this.lastRing || !this.flung).map(([x, y], i, all) => ({ ring: all[i], x, y, d: Math.hypot(x - p.x, y - p.y) })).filter(r => r.d < range && r.y < p.y - 10 && (r.x - p.x) * face > -40).sort((a, b) => a.d - b.d)[0];
    let best = ring;
    if (!best) for (const a of [0.95, 0.7, 1.2, 1.5]) { // steepness of the throw
      const cos = Math.cos(a) * face, sin = Math.sin(a), hits = [];
      PLATFORMS.forEach(q => { const d = (p.y - q[1] - 12) / sin, x = p.x + cos * d; if (!q[3] && d > 30 && d < range && x > q[0] && x < q[0] + q[2]) hits.push({ x, y: q[1] + 12, d, deck: q }); });
      WALLS.forEach(([x, y, w, h]) => { const d = ((face > 0 ? x : x + w) - p.x) / cos, at = p.y - sin * d; if (d > 30 && d < range && at > y && at < y + h) hits.push({ x: p.x + cos * d, y: at, d }); });
      if (hits.length) { best = hits.sort((m, n) => m.d - n.d)[0]; break; }
    }
    if (!best) { this.missed = { x: p.x + Math.cos(0.95) * face * range * 0.7, y: p.y - Math.sin(0.95) * range * 0.7, until: this.now + 120 }; return; }
    const moving = MOVERS.find(m => m.deck === best.deck);
    this.hook = { x: best.x, y: best.y, length: best.d, least: Math.max(CFG.hook.shortest, best.d * 0.5), deck: moving && moving.deck, off: moving ? best.x - moving.deck[0] : 0 };
    this.lastRing = best.ring; // in the air, the next throw goes to another one
    this.fx('hit', best.x, best.y); this.dashUntil = 0; this.airDash = true; this.bufferUntil = 0; this.dropFrom = null;
    if (this.standingOn) { this.standingOn = null; this.coyoteUntil = 0; p.setVelocityY(-150); }
  }

  dropHook(jump) {
    const b = this.player.body;
    this.hook = null; this.flung = true; this.hookReady = this.now + CFG.hook.cooldown; this.jumpCut = true; this.airDash = true;
    if (jump) { b.velocity.y = Math.min(b.velocity.y, -CFG.jump); this.startJump(); } else if (b.velocity.y < 40) b.velocity.y -= 70; // a little lift on the way out
  }

  // Keeps the player on the rope. Runs after every physics step, like landing does.
  pullRope(b) {
    const k = this.hook;
    if (!k || this.state !== 'play') return;
    if (k.deck) k.x = k.deck[0] + k.off;
    const step = 1 / 120, dx = b.center.x - k.x, dy = b.center.y - k.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
    const reel = k.length > k.least ? CFG.hook.reel : 0;
    k.length = Math.max(k.least, Math.min(k.length, d + 4) - reel * step);
    if (d < k.length) return;
    const out = b.velocity.x * nx + b.velocity.y * ny, over = out + reel;
    if (over > 0) { b.velocity.x -= nx * over; b.velocity.y -= ny * over; }
    const fix = Math.min(d - k.length, 4);
    b.position.x -= nx * fix; b.position.y -= ny * fix; b.updateCenter(); this.prevBottom = Math.max(b.bottom, this.prevBottom - 4);
  }

  // The storm over a chasm with no floor: streaks of wind, and a red glow where you would fall
  drawStorms(g) {
    const cam = this.cameras.main;
    PITS.forEach(([x, y, w]) => {
      if (x > cam.scrollX + VIEW_W || x + w < cam.scrollX || y < cam.scrollY - 200 || y > cam.scrollY + VIEW_H + 300) return;
      g.fillStyle(0xa070ff, 0.08).fillRect(x, cam.scrollY, w, VIEW_H);
      for (let i = 0, n = Math.round(w / 18); i < n; i++) {
        const sx = x + (i * 83 + this.now * (0.1 + i % 3 * 0.03)) % w, sy = cam.scrollY + i * 61 % VIEW_H;
        g.fillStyle(0xd0c0ff, 0.35).fillRect(sx, sy, Math.min(14, x + w - sx), 1);
      }
      for (let i = 0; i < 6; i++) g.fillStyle(0xff3c28, 0.1 + i * 0.05).fillRect(x, y + 50 + i * 12, w, 12);
    });
  }

  drawHook(g) {
    const p = this.player, cam = this.cameras.main, face = p.flipX ? -1 : 1;
    const near = this.up.hook && !this.hook && this.state === 'play' && RINGS.find(([x, y]) => Math.hypot(x - p.x, y - p.y) < CFG.hook.range && y < p.y - 10 && (x - p.x) * face > -40);
    RINGS.forEach(r => {
      const [x, y] = r;
      if (Math.abs(x - cam.scrollX - VIEW_W / 2) > VIEW_W / 2 + 20 || Math.abs(y - cam.scrollY - VIEW_H / 2) > VIEW_H / 2 + 20) return;
      g.lineStyle(5, 0x0a1a2a).strokeCircle(x, y, 9).lineStyle(2.5, r === near ? 0xffffff : 0xffd84a).strokeCircle(x, y, 9);
      if (r === near) g.lineStyle(1.5, 0xffd84a, 0.5 + 0.5 * Math.sin(this.now / 90)).strokeCircle(x, y, 14);
    });
    const end = this.hook || this.missed && this.now < this.missed.until && this.missed;
    if (!end || this.state !== 'play') return;
    g.lineStyle(3, 0x0a1a2a).lineBetween(p.x + face * 4, p.y - 6, end.x, end.y).lineStyle(1.4, 0xe8dfc0).lineBetween(p.x + face * 4, p.y - 6, end.x, end.y);
    g.fillStyle(0xffd84a).fillCircle(end.x, end.y, 3);
  }

  // ---------- Enemies ----------
  spawnEnemies() { ENEMIES.forEach((data, id) => this.spawnEnemy(data, id)); }

  spawnEnemy([type, x, surface, range], id) {
      const t = TYPES[type];
      const air = FLIES.includes(type), e = this.enemies.create(x, air ? surface : surface - t.floorGap, type).play(type).setDepth(4).setScale(t.scale || 1);
      e.body.setSize(t.w, t.h, false).setOffset((e.width - t.w) / 2, air ? t.top || 20 : e.height - t.h);
      const hp = Math.round(t.hp * LEVEL.health);
      Object.assign(e, { id, chasing: false, type, hp, maxHp: hp, homeX: x, homeY: surface, range, dir: -1, mode: 'move', until: this.now + 1500, phase: x, hopAt: 0, net: id < 0 ? ++this.netNo : id });
      if (id < 0 && this.net && this.net.host) this.net.send('call', this.round, e.net, [type, x, surface, range]);
      if (!air) this.standOn(e, PLATFORMS.find(([px, py, w]) => py === surface && x >= px && x <= px + w));
    return e;
  }

  // Ground enemies walk only as far as the edges of the deck they stand on, or up to a wall in the way.
  standOn(e, deck) {
    const [gx, y, gw] = deck || [0, 0, 0];
    const edge = TYPES[e.type].edge || 18; // how close to the end of a floor it goes
    e.deck = deck; e.homeY = y; e.homeX = e.x; e.minX = gx + edge; e.maxX = gx + gw - edge;
    WALLS.forEach(([wx, wy, ww, wh]) => {
      if (wy >= y || wy + wh < y - TYPES[e.type].h) return;
      if (wx > e.x) e.maxX = Math.min(e.maxX, wx - edge); else e.minX = Math.max(e.minX, wx + ww + edge);
    });
    if (e.id < 0) e.minX = Math.max(e.minX, ARENA_L + 20); // called in by a Guardian
  }

  // Nobody shoots or jumps at a player waiting at the last checkpoint, unless the player attacked in the last 3 seconds
  atCheckpoint() {
    if (this.mine) return this.mate.safe;
    const p = this.player, [cx, cy] = CHECKPOINTS[this.checkpoint], attacked = Math.max(this.lastSwingAt, this.threwAt || 0, this.nextShot - (this.reload || 0));
    return Math.abs(p.x - cx) < 60 && Math.abs(p.body.bottom - cy) < 20 && this.now - attacked > 3000;
  }

  // Ground enemies make low jumps along their own floor, never to another one. Bugs pounce at the player, the others hop closer.
  tryHop(e) {
    const now = this.now, dx = this.player.x - e.x, dist = Math.abs(dx), { min, max, far, chance } = TYPES[e.type].leap || { min: 130, max: 220, far: 60, chance: 0.3 };
    if (this.standingOn !== e.deck || !e.deck || now < e.hopAt) return;
    e.hopAt = now + 300; // think again soon
    if (e.type === 'tank' || this.atCheckpoint() || dist < min || dist > max) return;
    const x = Phaser.Math.Clamp(e.x + Math.sign(dx) * Math.min(far, dist + 30), e.minX, e.maxX);
    if (Math.abs(x - e.x) < 40 || Math.random() > chance || !this.hopClear(e, x)) return;
    e.dir = Math.sign(dx); e.setVelocity(0, 0);
    e.hop = { from: e.x, x, at: now + 280 }; // crouches and blinks first
  }

  hopClear(e, x) { // no wall in the way, overhead included
    const { w, h } = TYPES[e.type], left = Math.min(e.x, x) - w / 2, right = Math.max(e.x, x) + w / 2;
    return !WALLS.some(([wx, wy, ww, wh]) => right > wx && left < wx + ww && e.homeY > wy + 1 && e.homeY - h - HOP < wy + wh);
  }

  updateHop(e) {
    const { from, x, at } = e.hop, time = Math.sqrt(8 * HOP / CFG.gravity), f = Math.min(1, (this.now - at) / 1000 / time);
    e.setVelocity(0, 0);
    if (f < 0) { e.setAlpha(Math.floor(this.now / 60) % 2 ? 0.5 : 1); return; }
    if (e.type === 'toad') { e.anims.stop(); e.setFrame(f < 0.6 ? 2 : 3); if (f >= 1) e.play('toad'); }
    e.setPosition(Phaser.Math.Linear(from, x, f), e.homeY - TYPES[e.type].floorGap - HOP * 4 * f * (1 - f));
    if (f < 1) return;
    e.hop = null; e.hopAt = this.now + 900 / LEVEL.speed; e.until = Math.max(e.until, this.now + 250);
  }

  hitEnemy(s, e) {
    if (!s.active || !e.active || s.hitSet.has(e)) return;
    s.hitSet.add(e);
    if (e.duelist && e.saber && e.mode !== 'stun' && Math.random() < BLOCK.shots) { // deflected
      this.fx('hit', s.x, s.y); this.fx('swing1-' + LEVEL.boss.slash, e.x + e.dir * 20, e.y).setFlipX(e.dir < 0);
      return void s.destroy();
    }
    e.pushDir = Math.sign(s.body.velocity.x);
    this.damage(e, s.damage, s.x, s.y);
    if (!s.charged || e === this.boss) s.destroy();
  }

  damage(e, amount, x, y) {
    if (this.guest()) { this.net.send('hit', this.round, e.net, amount, e.pushDir || 1, Math.round(x), Math.round(y)); e.hp = Math.max(1, e.hp - amount); return void this.fx('hit', x, y); } // the host's computer decides what happens
    e.hp -= amount * (this.twist.power || 1); e.flashUntil = this.now + 70;
    if (!MECHS.includes(e.type)) e.staggerUntil = this.now + 160; // mechs are too heavy to knock back
    this.fx('hit', x, y);
    if (e.hp > 0) return;
    if (e === this.boss) return this.win();
    if (this.net) this.net.send('dead', this.round, e.net);
    this.fall(e);
  }

  fall(e) {
    this.lesson.kills++;
    if (MECHS.includes(e.type) && !this.tutorial) this.dropUpgrade(e);
    this.fx('boom', e.x, e.y); this.cameras.main.shake(70, 0.005); e.destroy();
  }

  updateEnemies() {
    if (this.guest()) return this.followHost();
    this.enemies.getChildren().slice().forEach(e => { if (this.net) this.aimed(e, () => this.updateEnemy(e)); else this.updateEnemy(e); });
  }

  updateEnemy(e) {
      const p = this.player, now = this.now;
      if (e.dying) return;
      if (e === this.boss) return this.updateBoss(e);
      const base = TYPES[e.type], dx = p.x - e.x;
      const t = { ...base, speed: base.speed * LEVEL.speed, chase: base.chase * LEVEL.speed };
      e.setAlpha(now < (e.flashUntil || 0) ? 0.4 : 1);
      if (e.hop) { this.updateHop(e); return void e.setFlipX(t.facesLeft ? e.dir > 0 : e.dir < 0); }
      if (!flies(e) && Math.abs(dx) > 400) return void e.setVelocity(0, 0);

      const dist = Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y);

      if (now < e.staggerUntil && !(e.type === 'knight' && e.mode !== 'move')) {
        const stop = !flies(e) && (e.pushDir < 0 ? e.x <= e.minX : e.x >= e.maxX);
        e.setVelocity(stop ? 0 : e.pushDir * 110, 0);
        return;
      }
      if (flies(e)) {
        this.updateFlyer(e, t, dist);
        if (e.type === 'eye' && e.mode === 'chase') { // blinks, then shoots
          if (e.shootAt && now > e.shootAt) { e.shootAt = 0; e.until = now + 2400 / LEVEL.speed; this.enemyShot(e.x, e.y, Math.atan2(p.y - e.y, p.x - e.x)); }
          else if (e.shootAt) e.setAlpha(Math.floor(now / 70) % 2 ? 0.45 : 1);
          else if (now > e.until && dist < 210 && Math.abs(p.y - e.y) < 110 && !this.atCheckpoint()) e.shootAt = now + 550;
        } else e.shootAt = 0;
      } else if (e.type === 'knight' && e.mode !== 'move') {
        // Fights like the player: a full combo of swings, then a rest as long as the player's.
        // The raised, blinking saber is the warning. Swing at the same moment to block.
        const stop = e.dir < 0 ? e.x <= e.minX : e.x >= e.maxX;
        e.setVelocityX(e.mode === 'slash' && e.lunge && !stop ? e.dir * 300 : 0);
        if (e.mode === 'windup') {
          e.setAlpha(Math.floor(now / 60) % 2 ? 0.5 : 1);
          if (now > e.until) {
            e.mode = 'slash'; e.until = now + 200; e.struck = false; e.swings--; e.lastSwing = now; e.spin = e.swings === 0;
            if (e.lunge) this.ghost(e);
            this.fx('swing' + (e.spin ? 2 : e.swings % 2) + '-4', e.x + e.dir * 22, e.y - 2).setFlipX(e.dir < 0);
          }
        } else if (e.mode === 'slash') {
          if (!e.struck && now > e.until - 200 + BLOCK.late) {
            e.struck = true;
            if (this.strike(e, 50, e.spin) === 'block') { e.mode = 'stun'; e.until = now + 600; }
          }
          if (e.mode === 'slash' && now > e.until) {
            e.lunge = false;
            if (e.swings > 0 && Math.abs(dx) < 90) { e.mode = 'windup'; e.until = now + 280 / LEVEL.speed; e.dir = Math.sign(dx) || 1; }
            else { e.mode = 'move'; e.until = now + (e.swings > 0 ? 250 : CFG.comboReset); }
          }
        } else if (now > e.until) { e.mode = 'move'; e.until = now + 200; } // off balance after a block
      } else if (e.type === 'tank' && e.mode === 'aim') { // a big, slow shell straight ahead: jump over it or duck out of the way
        e.setVelocityX(0).setAlpha(Math.floor(now / 80) % 2 ? 0.5 : 1);
        if (now > e.until) {
          const s = this.enemyShots.create(e.x + e.dir * 52, e.y - 2, 'charged').play('charged').setFlipX(e.dir < 0).setDepth(6).setScale(0.7);
          s.body.setSize(30, 24); s.setVelocityX(e.dir * 165 * Math.max(1, LEVEL.speed)); this.fx('hit', s.x, s.y);
          e.mode = 'move'; e.until = now + 2400 / LEVEL.speed;
        }
      } else if (e.type === 'biped' && e.mode === 'aim') {
        e.setVelocityX(0).setAlpha(Math.floor(now / 80) % 2 ? 0.5 : 1);
        if (now > e.until) {
          const x = e.x + e.dir * 28, y = e.y - 8, tilt = Phaser.Math.Clamp(Math.atan2(p.y - y, Math.max(1, (p.x - x) * e.dir)), -0.7, 0.7); // aims at the player, up to 40 degrees up or down
          this.enemyShot(x, y, e.dir > 0 ? tilt : Math.PI - tilt);
          e.mode = 'move'; e.until = now + 1800 / LEVEL.speed;
        }
      } else {
        // Chase when the player is near, without leaving their own floor
        e.chasing = this.state === 'play' && dist < (e.chasing ? CFG.loseAggro : CFG.aggro);
        if (e.chasing) this.tryHop(e);
        if (e.hop) return;
        if (e.chasing) {
          if (Math.abs(dx) > 6) e.dir = Math.sign(dx);
          const atEdge = e.dir < 0 ? e.x <= e.minX : e.x >= e.maxX;
          e.setVelocityX(atEdge || Math.abs(dx) <= 6 ? 0 : e.dir * t.chase);
        } else this.patrol(e, t.speed);
        if (e.type === 'knight') {
          e.play(e.body.velocity.x ? 'knight' : 'knight-ready', true);
          const close = Math.abs(dx) < 46, lunge = !close && Math.abs(dx) < 130 && Math.abs(dx) > 80;
          if (e.swings === undefined || now - e.lastSwing >= CFG.comboReset) e.swings = ENEMY_COMBO[this.levelNo];
          if (e.chasing && e.swings > 0 && now > e.until && Math.abs(p.y - e.y) < 40 && (close || lunge)) {
            if (lunge && Math.random() < 0.5) e.until = now + 500; // often keeps walking instead
            else {
              e.mode = 'windup'; e.until = now + 420 / LEVEL.speed; e.dir = Math.sign(dx) || 1; e.lunge = lunge;
            }
          }
        }
        if (e.type === 'tank' && now > e.until && Math.abs(dx) < 260 && Math.abs(p.y - e.y) < 50 && !this.atCheckpoint()) { e.mode = 'aim'; e.until = now + 750; e.dir = Math.sign(dx) || 1; }
        if (e.type === 'biped' && now > e.until && Math.abs(dx) < 200 && Math.abs(p.y - e.y) < 70 && !this.atCheckpoint()) {
          e.mode = 'aim'; e.until = now + 550; e.dir = Math.sign(dx) || 1;
        }
      }
      e.setFlipX(t.facesLeft ? e.dir > 0 : e.dir < 0);
  }

  // A flyer is always in exactly one mode: move (patrol), chase, retreat or home.
  // "home" runs until it arrives, so it can't flicker between chasing and returning.
  updateFlyer(e, t, dist) {
    const p = this.player, now = this.now, fromHome = Phaser.Math.Distance.Between(e.x, e.y, e.homeX, e.homeY);
    let tx, ty, speed = t.chase;
    if (e.mode === 'move' && this.state === 'play' && dist < CFG.aggro) e.mode = 'chase';
    if (e.mode === 'chase' && (this.state !== 'play' || dist > CFG.loseAggro || fromHome > CFG.leash)) e.mode = 'home';
    if (e.mode === 'retreat' && now > e.until) e.mode = fromHome > CFG.leash * 0.8 ? 'home' : 'chase';
    if (e.mode === 'home' && fromHome < 16) { e.mode = 'move'; e.phase = -now / 300; }

    if (e.mode === 'move') {
      this.patrol(e, t.speed);
      return void e.setVelocityY(Phaser.Math.Clamp((e.homeY + Math.sin(now / 300 + e.phase) * 10 - e.y) * 4, -60, 60));
    }
    const hover = e.type === 'eye' && e.mode === 'chase' && dist < 150; // an eye stays above you, out of reach
    if (hover) { tx = p.x + (Math.sign(e.x - p.x) || 1) * 105; ty = p.y - 55; }
    else if (e.mode === 'chase') { tx = p.x; ty = p.y; }
    else if (e.mode === 'home') { tx = e.homeX; ty = e.homeY; }
    else { tx = e.x + e.awayX * 100; ty = e.y - 70; }
    let turn = 4;
    if ((e.mode === 'chase' || e.mode === 'home') && !hover) {
      let map;
      if (e.mode === 'home') map = e.homeMap = e.homeMap || this.flightMap(tx, ty);
      else { // one map to the player, shared by all flyers
        if (!this.chaseMap || now >= this.chaseMapUntil) { this.chaseMap = this.flightMap(tx, ty); this.chaseMapUntil = now + 150; }
        map = this.chaseMap;
      }
      const to = this.wayAlong(e, map, tx, ty);
      if (to[0] !== tx || to[1] !== ty) { [tx, ty] = to; turn = 10; } // sharper turns through openings
    }
    const a = Math.atan2(ty - e.body.center.y, tx - e.x), k = Math.min(1, this.dt * turn);
    let vx = Math.cos(a) * speed, vy = Math.sin(a) * speed;
    this.enemies.getChildren().forEach(o => { // keep flyers from stacking on each other
      const d = o === e || !flies(o) ? 99 : Phaser.Math.Distance.Between(e.x, e.y, o.x, o.y);
      if (d < 34) { vx += Math.sign(e.x - o.x || 1) * 50; vy += Math.sign(e.y - o.y || 1) * 30; }
    });
    e.setVelocity(Phaser.Math.Linear(e.body.velocity.x, vx, k), Phaser.Math.Linear(e.body.velocity.y, vy, k));
    if (hover) e.dir = Math.sign(p.x - e.x) || 1;
    else if (e.mode !== 'retreat' && Math.abs(tx - e.x) > 6) e.dir = Math.sign(tx - e.x);
  }

  flyerRetreat(e) {
    if (e.mode === 'retreat') return;
    if (this.guest()) { e.mode = 'retreat'; return this.net.send('back', this.round, e.net); }
    e.mode = 'retreat'; e.until = this.now + 1800; e.awayX = Math.sign(e.x - this.player.x) || 1;
  }

  patrol(e, speed) {
    const ground = !flies(e);
    if (e.bumped) { e.dir = -e.bumped; e.bumped = 0; } // turn around at a wall
    else if (e.x < e.homeX - e.range || ground && e.x < e.minX) e.dir = 1;
    else if (e.x > e.homeX + e.range || ground && e.x > e.maxX) e.dir = -1;
    e.setVelocityX(e.dir * speed);
  }

  enemyShot(x, y, angle, speed = 1) {
    const s = this.enemyShots.create(x, y, 'bolt').play('bolt').setRotation(angle + Math.PI).setDepth(6).setScale(0.8);
    s.body.setSize(12, 12);
    const pace = Math.max(1, LEVEL.speed); // never slower than in level 1: slow shots are harder to jump over
    const v = 130 * speed * (1 + (pace - 1) * (speed > 1 ? 0.5 : 1)); // Guardians' bolts are already fast
    s.setVelocity(Math.cos(angle) * v, Math.sin(angle) * v);
  }

  // The angle from x, y to the player, or to where they will be by the time a shot at this speed arrives
  aimAt(x, y, speed, ahead) {
    const p = this.player, run = Phaser.Math.Clamp(p.body.velocity.x, -this.runSpeed(), this.runSpeed());
    const px = p.x + (ahead ? run * 0.85 * Math.abs(p.x - x) / speed : 0);
    return Math.atan2(p.y - y, Phaser.Math.Clamp(px, ARENA_L + 10, WORLD_W - 10) - x);
  }

  // ---------- Boss ----------
  startBoss() {
    if (this.net) { if (this.net.host) this.net.send('boss', this.round); this.enterArena(); }
    this.bossActive = true; this.checkpoint = CHECKPOINTS.length - 1; this.savePoint();
    this.setGate(true);
    this.cameras.main.setBounds(ARENA_L, GATE_Y - 236, WORLD_W - ARENA_L, 310);
    if (LEVEL.boss.kind !== 'mech') return this.startDuel();
    const b = this.boss = this.enemies.create(ARENA_L + 420, GATE_Y - 40, 'mech').play('mech').setDepth(4);
    b.body.setSize(36, 50, false).setOffset(30, 30);
    Object.assign(b, { hp: LEVEL.bossHealth, mode: 'walk', until: this.now + 1200, dir: -1, calls: 0, net: 999 });
  }

  // Every attack blinks first. Later Guardians know more attacks, use them faster and call for help.
  updateBoss(b) {
    if (b.duelist) return this.updateDuel(b);
    const no = LEVEL.boss.rank || this.levelNo + 1, quick = 1 + (LEVEL.speed - 1) / 2;
    const p = this.player, now = this.now, rage = b.hp <= LEVEL.bossHealth * LEVEL.rage;
    const next = (mode, ms) => { b.mode = mode; b.until = now + ms; };
    const faceP = () => { b.dir = p.x < b.x ? -1 : 1; };
    const rest = () => next('walk', (rage ? 550 : 900) / quick / LEVEL.pace);
    const aim = o => { const x = b.x + b.dir * 24, y = b.y - 2; this.enemyShot(x, y, this.aimAt(x, y, 170 * quick, no >= 2 && b.left % 2) + o, 1.25); }; // every other shot aims ahead
    b.setAlpha(now < (b.flashUntil || 0) ? 0.5 : 1);

    // Help arrives at two thirds and one third health
    if (no >= 3 && b.calls < 2 && b.hp < LEVEL.bossHealth * (2 - b.calls) / 3) {
      b.calls++;
      const side = dx => Phaser.Math.Clamp(b.x + dx, ARENA_L + 40, WORLD_W - 40);
      [-160, 160].forEach(dx => this.spawnEnemy(['flyer', side(dx), GATE_Y - 170, 40], -1));
      if (no >= 5) this.spawnEnemy(['knight', side(p.x < b.x ? 200 : -200), GATE_Y, 80], -1);
      this.say(LEVEL.boss.name + ' CALLS FOR HELP', 1500);
    }

    if (b.mode === 'walk') {
      if (Math.abs(p.x - b.x) > 10) faceP();
      const far = Math.abs(p.x - b.x) > 230; // hurries to catch up, attacks once in range
      b.setVelocityX(b.dir * quick * (far ? 150 : rage ? 88 : 62));
      if (now > b.until && !far) {
        const moves = ['burst', 'spread', 'charge', ...(no >= 2 ? ['slam'] : []), ...(no >= 3 ? ['rain'] : [])].filter(m => m !== b.attack);
        faceP(); b.attack = Phaser.Utils.Array.GetRandom(moves); // never the same one twice in a row
        if (no >= 2 && p.y < b.y - 50 && Math.random() < 0.6) b.attack = 'slam'; // goes after a player up on a platform
        next('warn', (b.attack === 'charge' ? 700 : 480) * (rage ? 0.8 : 1) / LEVEL.pace);
      }
    } else if (b.mode === 'warn') {
      b.setVelocityX(0).setAlpha(Math.floor(now / 80) % 2 ? 0.4 : 1);
      if (now > b.until) {
        if (b.attack === 'charge') { b.passes = rage ? 2 : 1; next('charge', 2600); }
        else if (b.attack === 'slam') { b.jumpAt = now; b.fromX = b.x; b.toX = Phaser.Math.Clamp(p.x, ARENA_L + 40, WORLD_W - 40); next('slam', 620 / quick); }
        else if (b.attack === 'spread') {
          const n = (rage ? 5 : 3) + (LEVEL.final ? 2 : 0);
          for (let i = 0; i < n; i++) aim((i - (n - 1) / 2) * 0.3);
          rest();
        } else { b.left = b.attack === 'burst' ? 2 + Math.ceil(no / 2) : 5 + no; b.shotAt = now; next(b.attack, 9999); }
      }
    } else if (b.mode === 'burst') { // aimed shots, one after another
      b.setVelocityX(0);
      if (now >= b.shotAt) { faceP(); aim(0); b.shotAt = now + 190 / LEVEL.pace; if (--b.left <= 0) rest(); }
    } else if (b.mode === 'rain') { // bolts fall around the player
      b.setVelocityX(0);
      if (now >= b.shotAt) {
        const x = Phaser.Math.Clamp(p.x + Phaser.Math.Between(-110, 110), ARENA_L + 10, WORLD_W - 10);
        this.enemyShot(x, this.cameras.main.scrollY - 10, Math.PI / 2, 1.3);
        b.shotAt = now + 170 / LEVEL.pace; if (--b.left <= 0) rest();
      }
    } else if (b.mode === 'slam') { // a low leap onto the player
      const f = Math.min(1, (now - b.jumpAt) / (b.until - b.jumpAt));
      b.setVelocity(0, 0).setPosition(Phaser.Math.Linear(b.fromX, b.toX, f), GATE_Y - 40 - Math.sin(f * Math.PI) * 50);
      if (f >= 1) {
        this.cameras.main.shake(200, 0.015);
        next('stun', (rage ? 350 : 600) / LEVEL.pace);
      }
    } else if (b.mode === 'charge') {
      b.setVelocityX(b.dir * quick * 250);
      const past = (b.x - p.x) * b.dir > 110; // overshot the player
      if ((b.dir < 0 && b.x < ARENA_L + 30) || (b.dir > 0 && b.x > WORLD_W - 30) || past || now > b.until) {
        this.cameras.main.shake(200, 0.015);
        if (--b.passes > 0) { faceP(); next('charge', 2600); } else next('stun', 1000 / quick / LEVEL.pace); // turns around when angry
      }
    } else { // stunned: safe to touch, and the best time to hit it
      b.setVelocityX(0);
      if (now > b.until) next('walk', 500 / LEVEL.pace);
    }
    b.x = Phaser.Math.Clamp(b.x, ARENA_L + 24, WORLD_W - 24);
    b.setFlipX(b.dir > 0);
    b.anims.timeScale = b.mode === 'charge' ? 2.5 : b.mode === 'walk' ? 1 : 0;
  }

  // ---------- Bosses that fight like the player ----------
  startDuel() {
    const { kind, name } = LEVEL.boss;
    const b = this.boss = this.enemies.create(ARENA_L + 420, GATE_Y - 34, kind === 'gun' ? 'trooper' : 'knight').setDepth(4).setScale(1.4);
    b.body.setSize(20, 34, false).setOffset(27.5, 14);
    Object.assign(b, { duelist: true, saber: kind !== 'gun', hp: LEVEL.bossHealth, mode: 'stalk', until: this.now + 1200, dir: -1, vy: 0, moves: 0, dodgeAt: 0, chaseAt: 0, climbAt: 0, dropUntil: 0, comboAt: 0, escapeAt: 0, keep: 0, grounded: true, calls: 0, drops: 0, rainAt: 0, blinkAt: this.now + 5000, net: 999 });
    this.toast(name + (b.saber ? '\nSwing at the same time to block its saber' : ''), 3000);
  }

  updateDuel(b) {
    const quick = 1 + (LEVEL.speed - 1) / 2, both = LEVEL.boss.kind === 'both';
    const p = this.player, now = this.now, dx = p.x - b.x, dist = Math.abs(dx), rage = b.hp <= LEVEL.bossHealth * LEVEL.rage;
    const next = (mode, ms) => { b.mode = mode; b.until = now + ms; };
    const face = () => { b.dir = dx < 0 ? -1 : 1; };
    const rest = () => { // a saber combo needs time to reset. A boss with both weapons shoots meanwhile
      b.moves++; if (b.saber) b.comboAt = now + BOSS.comboReset;
      next('stalk', !b.saber ? (rage ? 400 : 700) / quick / LEVEL.pace : both ? 200 : BOSS.comboReset);
    };
    const windup = ms => { face(); next('windup', ms / quick / LEVEL.pace); };
    const dash = (dir, closing) => { b.closing = closing; b.keep = b.until; b.dashDir = dir; next('dash', 260); }; // then carries on where it was
    const away = () => p.x < b.x && b.x > WORLD_W - 120 ? -1 : p.x > b.x && b.x < ARENA_L + 120 ? 1 : -b.dir;
    const level = Math.abs(p.y - b.y) < 50; // on the same floor as the player
    b.setAlpha(now < (b.flashUntil || 0) ? 0.5 : 1);
    let vx = 0;

    if (LEVEL.boss.calls && b.calls < 2 && b.hp < LEVEL.bossHealth * (2 - b.calls) / 3) { // help arrives at two thirds and one third health
      b.calls++;
      [-160, 160].forEach(dx => this.spawnEnemy(['flyer', Phaser.Math.Clamp(b.x + dx, ARENA_L + 40, WORLD_W - 40), GATE_Y - 170, 40], -1));
      this.say(LEVEL.boss.name + ' CALLS FOR HELP', 1500);
    }
    if (LEVEL.boss.rain && rage && b.mode !== 'stun' && now > b.rainAt) { // once it is angry, bolts fall around you every few seconds
      const first = b.drops <= 0; if (first) b.drops = 5;
      const x = Phaser.Math.Clamp(p.x + Phaser.Math.Between(-100, 100), ARENA_L + 10, WORLD_W - 10);
      this.enemyShot(x, this.cameras.main.scrollY - 10, Math.PI / 2, 1.1);
      b.rainAt = now + (--b.drops > 0 ? 260 : 5000);
    }
    if (LEVEL.boss.waves && !b.angry && b.grounded && b.hp < LEVEL.bossHealth / 2 && b.mode !== 'slash') { // second phase
      b.angry = true; b.waveAt = 0; next('power', 1100);
      this.say(LEVEL.boss.name + ' IS FURIOUS\nJump over its waves, or cut them', 3000);
      this.cameras.main.shake(400, 0.01);
    }
    if (b.mode === 'stalk' && b.angry && b.grounded && dist > 90 && now > b.waveAt) {
      b.waveAt = now + 3200; b.keep = b.until; b.left = 2; b.shotAt = now + 480; next('wave', 9999);
    }

    if (b.mode === 'power') { // gathers energy
      b.setAlpha(Math.floor(now / 50) % 2 ? 0.4 : 1);
      if (Math.floor(now / 90) !== b.spark) { b.spark = Math.floor(now / 90); this.fx('hit', b.x + Phaser.Math.Between(-26, 26), b.y + Phaser.Math.Between(-26, 26)); }
      if (now > b.until) next('stalk', 200);
    } else if (b.mode === 'wave') { // raises its saber, then sends waves along the floor
      face(); b.setAlpha(Math.floor(now / 60) % 2 ? 0.5 : 1);
      if (now >= b.shotAt) {
        const w = this.enemyShots.create(b.x + b.dir * 34, b.y + 6, 'swing0-' + LEVEL.boss.slash, 2).setFlipX(b.dir < 0).setDepth(6);
        w.body.setSize(22, 26); w.setVelocityX(b.dir * 210 * quick);
        this.fx('swing1-' + LEVEL.boss.slash, b.x + b.dir * 26, b.y - 2).setFlipX(b.dir < 0).setScale(1.4);
        b.shotAt = now + 620;
        if (--b.left <= 0) { b.mode = 'stalk'; b.until = Math.max(b.keep, now + 300); }
      }
    } else if (b.mode === 'stalk') {
      face();
      const resting = b.saber && b.until - now > 600;
      const want = b.saber ? (resting ? b.angry ? 150 : 95 : 52) : 170, run = resting ? 110 : b.saber ? 165 : 125;
      vx = (dist > want + 12 ? b.dir : dist < want - 40 ? -b.dir : 0) * run * quick;

      // Sees your attacks coming: dashes away from a swing, jumps over a shot
      if (this.swing && b.sawSwing !== this.swing && dist < 85 && level) {
        b.sawSwing = this.swing;
        if (now > b.dodgeAt && Math.random() < 0.5) { b.dodgeAt = now + 1700; dash(away()); }
      }
      const cornered = b.x < ARENA_L + 50 && b.dir > 0 || b.x > WORLD_W - 50 && b.dir < 0;
      if (b.mode === 'stalk' && resting && cornered && dist < 80 && now > b.escapeAt) { b.escapeAt = now + 1500; dash(b.dir); } // slips past you
      const shot = !b.saber && this.shots.getChildren().find(s => !s.seen && Math.abs(s.y - b.y) < 30 && Math.abs(s.x - b.x) < 100 && (b.x - s.x) * s.body.velocity.x > 0);
      if (shot) { shot.seen = true; if (b.grounded && Math.random() < 0.5) b.vy = -400; }

      if (b.mode === 'stalk' && b.grounded) {
        if (this.duelClimb(b, quick)) return this.moveDuelist(b, b.mode === 'leap' ? b.leapX : 0);
        if (LEVEL.boss.blink && b.saber && !resting && now > b.blinkAt && dist > 90) { b.blinkAt = now + 6000; b.keep = b.until; next('blink', 600); }
        else if (dist > (b.saber ? 170 : 260) && now > b.chaseAt) { b.chaseAt = now + 1500 / quick; dash(b.dir, true); } // closes the distance
        else if (both && now > b.until && (b.saber ? b.moves >= 1 : b.moves >= 3 && now > b.comboAt)) { b.moves = 0; b.saber = !b.saber; this.fx('hit', b.x, b.y); }
        else if (now > b.until) {
          const r = Math.random();
          if (b.saber) {
            if (level && dist < 240) {
              b.swings = ENEMY_COMBO[this.levelNo]; b.lunge = dist >= 80;
              if (b.lunge && r < 0.35) { b.vy = -430; b.leapX = Phaser.Math.Clamp(dx / 0.8, -330, 330); b.attacks = true; next('leap', 2000); }
              else windup(430);
            }
          } else if (dist < 80 && now > b.dodgeAt) { b.dodgeAt = now + 1200; dash(away()); }
          else if (r < 0.45) { b.left = 3 + (rage ? 2 : 0); b.shotAt = now + 350 / LEVEL.pace; next('shots', 9999); }
          else if (r < 0.75) next('charge-up', 1000 / quick / LEVEL.pace);
          else { b.vy = -430; b.left = 3; b.shotAt = now + 200; next('shots', 9999); } // shoots while jumping
        }
      }
    } else if (b.mode === 'windup') { // saber raised and blinking: get ready to swing
      b.setAlpha(Math.floor(now / 60) % 2 ? 0.5 : 1);
      if (!b.lunge && dist > 45) { face(); vx = b.dir * 100 * quick; } // keeps walking at you
      if (now > b.until) {
        b.swings--; b.struck = false; b.slashAt = now; b.spin = b.swings === 0; next('slash', 220);
        this.fx('swing' + (b.spin ? 2 : b.swings % 2) + '-' + LEVEL.boss.slash, b.x + (b.spin ? 0 : b.dir * 34), b.y - 2).setFlipX(b.dir < 0).setScale(1.6);
        if (b.lunge) this.ghost(b);
      }
    } else if (b.mode === 'slash') {
      vx = b.lunge && dist > 30 ? b.dir * 420 : 0;
      if (!b.struck && now - b.slashAt >= BLOCK.late) {
        b.struck = true;
        if (this.strike(b, 70, b.spin) === 'block') {
          b.lunge = false;
          if (b.swings > 0) windup(330); // keeps swinging: block the whole combo to stun it
          else { b.moves++; b.comboAt = now + BOSS.stun; next('stun', BOSS.stun); }
        }
      }
      if (b.mode === 'slash' && now > b.until) { b.lunge = b.swings > 0 && dist > 80; if (b.swings > 0) windup(300); else rest(); } // follows a player who backs off
    } else if (b.mode === 'leap') { // onto a platform, or at the player and down swinging
      vx = b.leapX;
      if (b.grounded && b.vy >= 0 && now > b.until - 1900) {
        if (b.attacks) windup(180); else { b.mode = 'stalk'; b.until = Math.max(b.keep, now + 120); }
      }
    } else if (b.mode === 'blink') { // fades away, then appears behind you with its saber raised
      b.setAlpha(Math.max(0.1, (b.until - now) / 600));
      if (now > b.until) {
        const floor = this.standingOn || [0, GATE_Y];
        this.fx('hit', b.x, b.y); b.x = Phaser.Math.Clamp(p.x + (p.flipX ? 60 : -60), ARENA_L + 24, WORLD_W - 24); b.y = Math.min(floor[1], GATE_Y) - 34; b.vy = 0; b.body.reset(b.x, b.y);
        this.fx('hit', b.x, b.y); b.dir = p.x < b.x ? -1 : 1; b.swings = Math.max(2, ENEMY_COMBO[this.levelNo] - 2); b.lunge = false; next('windup', 620 / LEVEL.pace);
      }
    } else if (b.mode === 'dash') {
      vx = b.dashDir * 380; if (Math.floor(now / 40) % 2) this.ghost(b);
      if (now > b.until || b.closing && b.dashDir === b.dir && dist < 60) { b.mode = 'stalk'; b.until = Math.max(b.keep, now + 120); }
    } else if (b.mode === 'shots') { // backs off while shooting if you get close
      face(); vx = dist < 130 ? -b.dir * 90 * quick : 0;
      if (now >= b.shotAt) {
        const x = b.x + b.dir * 30, y = b.y - 3;
        this.enemyShot(x, y, this.aimAt(x, y, 182 * quick, b.left % 2), 1.4); // every other shot aims ahead of you
        b.shotAt = now + 230 / LEVEL.pace; if (--b.left <= 0) rest();
      }
    } else if (b.mode === 'charge-up') { // glows, then fires one big fast shot
      face(); b.setAlpha(Math.floor(now / 60) % 2 ? 0.5 : 1);
      if (now > b.until) {
        const x = b.x + b.dir * 34, y = b.y - 3, a = this.aimAt(x, y, 300 * quick, true), s = this.enemyShots.create(x, y, 'charged').play('charged').setRotation(a).setDepth(6);
        s.body.setSize(30, 26); s.setVelocity(Math.cos(a) * 300 * quick, Math.sin(a) * 300 * quick);
        this.cameras.main.shake(100, 0.006); rest();
      }
    } else if (now > b.until) next('stalk', 250); // stunned after being blocked: hit it now
    this.moveDuelist(b, vx);
  }

  // Follows the player up and down the arena's platforms. Returns true if it set off.
  duelClimb(b, quick) {
    const p = this.player, now = this.now, feet = b.y + 34, goal = this.standingOn;
    if (!goal || now < b.climbAt || Math.abs(goal[1] - feet) < 30) return false;
    b.climbAt = now + 350 / quick;
    if (goal[1] > feet) { b.dropUntil = now + 220; b.vy = 80; b.grounded = false; return true; }
    let best = null, score = Infinity;
    PLATFORMS.forEach(([x, y, w, solid]) => {
      const rise = feet - y, to = Phaser.Math.Clamp(p.x, x + 14, x + w - 14), near = Phaser.Math.Clamp(b.x, x + 14, x + w - 14);
      if (solid || x < ARENA_L || rise < 20 || rise > 110 || y < goal[1] || Math.abs(near - b.x) > 150) return;
      const s = Math.abs(to - p.x) + 2 * Math.abs(y - goal[1]);
      if (s < score) { score = s; best = [Phaser.Math.Clamp(to, near - 40, near + 40), rise]; }
    });
    if (!best) return false;
    const v = Math.sqrt(2 * CFG.gravity * (best[1] + 22)), time = v / CFG.gravity + Math.sqrt(44 / CFG.gravity);
    b.keep = b.until; b.attacks = false; b.vy = -v; b.leapX = Phaser.Math.Clamp((best[0] - b.x) / time, -330, 330);
    b.dir = Math.sign(b.leapX) || b.dir; b.mode = 'leap'; b.until = now + 2000; b.grounded = false;
    return true;
  }

  // Its own gravity: it stands on the arena floor and platforms
  moveDuelist(b, vx) {
    const feet = b.y + 34;
    b.vy = Math.min(CFG.maxFall, b.vy + CFG.gravity * this.dt);
    const to = feet + b.vy * this.dt;
    const deck = b.vy < 0 ? undefined : PLATFORMS.filter(([x, y, w, solid]) => !solid && feet <= y + 1 && to >= y && b.x + 10 > x && b.x - 10 < x + w && (y >= GATE_Y || this.now > b.dropUntil)).sort((a, c) => a[1] - c[1])[0];
    b.y = Math.min(deck ? deck[1] : to, GATE_Y) - 34;
    b.grounded = !!deck || b.vy >= 0 && to >= GATE_Y;
    if (b.grounded) b.vy = 0;
    b.setVelocity(vx, 0);
    b.x = Phaser.Math.Clamp(b.x, ARENA_L + 24, WORLD_W - 24);
    b.setFlipX(b.dir < 0);
    const look = LEVEL.boss.kind === 'gun' ? 'trooper' : b.saber ? 'knight' : 'knight-gun';
    if (!b.grounded) { b.anims.stop(); b.setTexture(look, b.vy < 0 ? 30 : 32); }
    else b.play(vx ? look : look + '-ready', true);
  }

  // The first two bosses leave something behind: a lightsaber, then a jetpack. Picking it up ends the level.
  dropPrize(x) {
    const [kind, icon, name] = this.levelNo ? ['jetpack', 'jetpack', 'JETPACK'] : ['lightsaber', 'saber', 'LIGHTSABER'];
    const u = this.pickups.create(x, GATE_Y - 26, 'bubble').play('bubble').setDepth(4.2);
    u.kind = kind; u.icon = this.add.image(u.x, u.y, 'icon-' + icon).setDepth(4.3).setScale(1.5);
    this.toast('IT DROPPED A ' + name + '!\nPick it up', 4000);
  }

  win() {
    if (this.net) { if (this.net.host) this.net.send('win', this.round); this.rise(0.5); }
    this.clockOn = false; this.splits = [...this.splits, this.playTime];
    this.enemyShots.clear(true, true);
    this.enemies.getChildren().filter(e => e !== this.boss).forEach(e => e.destroy());
    const b = this.boss, x = b.x; this.boss = null; b.dying = true; b.disableBody(false, false); b.anims.stop();
    for (let i = 0; i < 9; i++) this.time.delayedCall(i * 160, () => {
      this.fx('boom', b.x + Phaser.Math.Between(-24, 24), b.y + Phaser.Math.Between(-24, 30));
      this.cameras.main.shake(120, 0.01);
      if (i === 8) b.destroy();
    });
    if (this.levelNo < 2 && !this.tutorial && !this.daily) this.time.delayedCall(1500, () => this.dropPrize(x));
    else this.finishLevel();
  }

  finishLevel() {
    this.state = 'win'; this.canRestart = false; this.suitsBefore = this.suitsBefore || suitsOpen();
    this.hook = this.thrown = null;
    if (!this.tutorial && !this.daily && !this.teamRun) {
      this.oldLevelBest = Board.levelDone(this.levelNo, this.score(this.levelTime), this.mode === 'normal' ? undefined : this.mode);
      this.savePath();
      if (this.deaths === this.levelDeaths) Board.save('flawless', true);
      if (!this.solo && this.mode === 'hard' && !this.part && this.lastLevel()) Board.save('hard-win', true);
    }
    this.player.setAccelerationX(0).setVelocityX(0).setAlpha(1); this.anim('idle'); this.swing = null;
    this.chargeGlow.setVisible(false); this.charge = this.level = 0;
    this.time.delayedCall(this.levelNo > 1 || this.tutorial ? 2200 : 300, () => {
      this.picks = this.solo || this.lastLevel() ? 0 : 2; $('toast').textContent = '';
      if (this.teamRun) return this.showTeamClear();
      const run = { ms: this.score(this.playTime), mode: MODES[this.mode].score === 1 ? undefined : this.mode, note: 'Your time: ' + this.scoreText(this.playTime), deaths: this.deaths };
      if (this.daily) Board.finish({ ...run, list: 'daily/' + this.daily.date }, () => this.showClear());
      else if (!this.solo && this.lastLevel()) {
        if (!this.part) Board.save('part', 1); // the title screen offers part 2 next
        Board.finish({ ...run, list: this.part ? 'part2' : undefined, splits: this.splits.map(ms => this.score(ms)), ups: this.starts }, () => this.showClear());
      } else this.showClear();
    });
  }

  // Between levels: two weapon upgrades, each for either weapon
  showClear() {
    if (this.teamRun) return this.showTeamClear();
    if (this.tutorial) {
      this.canRestart = true;
      return showMsg('<b>TUTORIAL DONE</b>\nYou know everything you need. Great job!\nReal levels are bigger, with more enemies, but the moves are the same.\nIf a fight is hard, dash away, eat, and try again.\n\nEnter: start the real game\nT: title screen');
    }
    if (this.daily) {
      this.canRestart = true;
      return showMsg('<b>DAILY CHALLENGE DONE</b>\n' + LEVEL.name + ', ' + this.twist.name + '\nTime ' + Board.time(this.playTime) + ', your best today ' + Board.time(Board.dailyBest(this.daily.date) || this.playTime) + '\nDeaths ' + this.deaths + '\n\nTomorrow there is a new level!\n\nEnter: play it again\nL: today\'s leaderboard\nT: title screen');
    }
    const old = this.oldLevelBest, final = Math.round(this.score(this.levelTime)), faster = !old || final < old;
    const won = medal(this.levelNo, final), better = { BRONZE: ['silver', 1500], SILVER: ['gold', 1000] }[won];
    const suits = SUITS.filter((s, i) => suitsOpen()[i] && !this.suitsBefore[i]).map(s => '\n<i>NEW SUIT: ' + s.name + '! Press C on the title screen</i>').join('');
    const time = '\n<u class="' + won + '">\u25CF ' + won + ' MEDAL</u>' + (better ? ' (' + better[0] + ': under ' + clock(GOLD[this.levelNo] * better[1]) + ')' : '') + suits + '\nLevel time ' + this.scoreText(this.levelTime) + (!old ? '' : faster ? ', NEW BEST by ' + Board.time(old - final) : ', your best ' + Board.time(old));
    if (this.solo) {
      this.canRestart = true;
      return showMsg('<b>LEVEL ' + (this.levelNo + 1) + ' CLEAR</b>' + time + '\nGems ' + this.gems + ' / ' + GEMS.length + ', deaths ' + this.deaths + '\n\nEnter: play it again\nL: leaderboard for this level\nT: title screen');
    }
    const last = this.lastLevel(), choices = this.choices(), full = k => (this.up[k] || 0) >= this.maxOf(k);
    if (choices.every(([k]) => full(k))) this.picks = 0;
    this.canRestart = this.picks === 0;
    const name = (k, n) => (k === 'gun' || k === 'saber' ? weaponName(k, n) : n ? '+' + n : 'no upgrades');
    const rows = choices.map(([k, label], i) => i + 1 + ': ' + label + '  ' + name(k, this.up[k] || 0) + (full(k) ? ' (best)' : this.picks ? ' > ' + name(k, (this.up[k] || 0) + 1) : '')).join('\n');
    showMsg('<b>' + (last ? 'YOU WIN' : 'LEVEL ' + (this.levelNo + 1) + ' CLEAR') + '</b>' + (last ? '\nPart ' + (this.part + 1) + ' finished!' : '') +
      time + '\nRun ' + this.scoreText(this.playTime) + this.versusBest() + '\nGems ' + this.gems + ' / ' + GEMS.length + ', deaths ' + this.deaths +
      (last ? (this.part ? (Board.best(0) ? '\n\nThe whole game is finished. You are a legend!' : '\n\nNow try part 1!') : '\n\n<i>PART 2 IS NEXT: a strange planet, and six new levels!</i>') + '\nPress Enter for the title screen' : '\n\n' + (this.picks ? 'Choose ' + this.picks + ' weapon upgrade' + (this.picks > 1 ? 's' : '') + ':' : 'Your weapons:') +
        '\n' + rows +
        (this.picks ? '\n\nPress a number' : '\n\nNext: ' + LEVELS[this.levelNo + 1].name + '\nPress Enter to continue')));
  }

  // How far ahead of or behind your fastest run you are
  versusBest() {
    const best = Board.best(this.part), then = best && best.splits && best.splits[this.levelNo % PART_SIZE];
    if (!then || this.lastLevel()) return '';
    const d = this.score(this.playTime) - then;
    return '\n' + Board.time(Math.abs(d)) + (d <= 0 ? ' AHEAD of' : ' behind') + ' your best run';
  }

  choices() {
    return [['saber', 'Saber'], ['gun', 'Blaster'], ...(this.part && this.up.shotgun ? [['shotPlus', 'Shotgun']] : []), ...(this.part && this.up.boomerang ? [['boomPlus', 'Boomerang']] : [])];
  }

  pick(no) {
    const kind = (this.choices()[no] || [])[0];
    if (!kind || this.picks <= 0 || (this.up[kind] || 0) >= this.maxOf(kind)) return;
    this.up[kind] = (this.up[kind] || 0) + 1; this.picks--; this.showClear();
  }

  // ---------- Shared ----------
  fx(key, x, y) {
    const f = this.add.sprite(x, y, key).setDepth(7).play(key);
    f.once('animationcomplete', () => f.destroy());
    return f;
  }

  update(_, delta) {
    delta = Math.min(delta, 50);
    this.dt = delta / 1000; this.now += delta;
    const start = this.keys.start.map(k => Phaser.Input.Keyboard.JustDown(k)).some(Boolean);

    if (this.state === 'title' && start && this.shownPart()) return void this.startRun();
    if (this.state === 'title' && start) { this.state = 'play'; showMsg(''); this.announceLevel(); }
    if ((this.state === 'play' || this.state === 'dead' || this.state === 'down') && this.clockOn) { this.playTime += delta; this.levelTime += delta; }
    if (this.net) this.updateTeam();
    this.moveDecks();
    if (this.state === 'play') {
      this.updatePlayer();
      this.updateProgress();
    } else if (this.state === 'down') this.tryBoss();
    else if (this.state === 'dead' && this.now > this.respawnAt) this.respawn();
    else if (this.state === 'win' && this.picks > 0) this.keys.slots.forEach((ks, i) => { if (ks.map(k => Phaser.Input.Keyboard.JustDown(k)).some(Boolean)) this.pick(i); });
    else if (this.state === 'win' && this.canRestart && start) {
      if (this.teamRun) return void this.goOn();
      this.canRestart = false; showMsg('');
      if (this.tutorial) return void this.scene.restart({ go: true });
      if (this.daily) return void this.playDaily(this.daily);
      if (this.solo) return void this.playLevel(this.levelNo);
      const next = this.levelNo + 1;
      return void this.scene.restart(!this.lastLevel() ? { level: next, up: this.up, deaths: this.deaths, playTime: this.playTime, splits: this.splits, starts: this.starts } : {});
    }

    if (this.state === 'play' || this.state === 'dead' || this.state === 'down') this.updateEnemies();
    this.moveThrown();
    if (this.state !== 'play') this.chargeGlow.setVisible(false);

    const cam = this.cameras.main;
    const seen = s => this.net && this.net.host && Math.abs(s.x - this.mate.x) < VIEW_W && Math.abs(s.y - this.mate.y) < VIEW_H; // by the friend
    [this.shots, this.enemyShots, ...(this.net ? [this.mateShots] : [])].forEach(g => g.getChildren().slice().forEach(s => {
      if (!(g === this.enemyShots && seen(s)) && (s.x < cam.scrollX - 30 || s.x > cam.scrollX + VIEW_W + 30 || s.y < cam.scrollY - 30 || s.y > cam.scrollY + VIEW_H + 30)) s.destroy();
      else if (s.from !== undefined && Math.abs(s.x - s.from) > CFG.shotgun.range) s.destroy(); // pellets don't fly far
      else if (WALLS.some(([x, y, w, h]) => s.x > x && s.x < x + w && s.y > y && s.y < y + h)) { this.fx('hit', s.x, s.y); s.destroy(); }
      else if (g !== this.enemyShots && this.gate.body.enable && Math.abs(s.x - GATE_X) < 8) { this.fx('hit', s.x, s.y); s.destroy(); }
    }));
    if (this.clockOn && !this.tutorial && this.state !== 'title') this.recordPath();
    this.drawGhost(); this.updateLasers();
    this.updateBackdrop(cam); this.drawBars(); this.drawBlade(); if (this.teamRun) this.drawMate();
    if (this.toastUntil && this.now > this.toastUntil) { $('toast').textContent = ''; this.toastUntil = 0; }
    this.pickups.getChildren().forEach(u => { // upgrades drift to the player when close
      const d = Phaser.Math.Distance.BetweenPoints(u, this.player);
      if ((d < 110 || u.mine) && this.state === 'play') this.physics.moveToObject(u, this.player, u.mine ? 420 : 160); else u.setVelocity(0, 0);
      u.icon.setPosition(u.x, u.y);
    });
    if (this.state !== 'title') Music.play(this.state === 'win' ? 'win' : this.boss ? 'boss' : LEVEL.alien ? 'planet' : 'explore');
    this.updateHud(); this.drawMap(cam);
  }

  updateProgress() {
    if (this.tutorial && !this.bossActive) this.updateLesson();
    // Shows how to wall-jump and dash the first time each is needed
    const px = this.player.x, py = this.player.y + 24, near = (hx, hy) => Math.abs(px - hx) < 90 && Math.abs(py - hy) < 60;
    const ready = this.levelTime > 3500 && !this.tutorial; // let the level name show first
    if (ready && !HINTS.wall && WALLS.some(([wx, wy, , wh]) => near(wx, wy + wh))) { HINTS.wall = true; this.toast('WALL JUMP\nHold toward the wall, then press Jump', 4500); }
    if (ready && !HINTS.dash && LEVEL.dashes.some(([hx, hy]) => near(hx, hy))) { HINTS.dash = true; this.toast('GAP TOO WIDE? DASH\nJump, then press Shift or K in the air', 4500); }
    if (ready && !HINTS.vent && VENTS.some(([vx, vy]) => near(vx, vy))) { HINTS.vent = true; this.toast('AIR VENT\nStand or jump in it for a free lift. Hold Down to sink', 4500); }
    if (ready && !HINTS.laser && LASERS.some(([lx, ly]) => near(lx, ly))) { HINTS.laser = true; this.toast('LASER\nWait until it turns off, or dash through it', 4500); }
    if (ready && !HINTS.mover && MOVERS.some(m => near(m.x, m.deck[1]))) { HINTS.mover = true; this.toast('MOVING PLATFORM\nWait until it is close, then jump', 4500); }
    if (ready && !HINTS.pit && PITS.some(([hx, hy]) => near(hx, hy))) { HINTS.pit = HINTS.ring = true; this.toast('NO FLOOR DOWN THERE!\nThe storm stops jetpacks. Jump, hold F to swing, let go on the way up', 6000); }
    if (ready && !HINTS.ring && this.up.hook && RINGS.some(([rx, ry]) => near(rx - 112, ry + 120))) { HINTS.ring = true; this.toast('RING\nJump and hold F to swing. Let go of F on the way up', 5000); }
    this.regrowFood();
    const x = this.player.x;
    if (x > GATE_X - 800 && Math.abs(this.player.y - GATE_Y) < 500) this.stockPile(this.maxFood());
    CHECKPOINTS.forEach((c, i) => {
      if (i > this.checkpoint && Math.abs(x - c[0]) < 24 && Math.abs(this.player.y + 24 - c[1]) < 90) {
        if (this.net) this.net.send('flag', this.round, i);
        this.reachFlag(i);
      }
    });
    this.flags.forEach((f, i) => f.setFillStyle(i < this.checkpoint ? 0x48b8ff : 0x5a4a40));
    if (!this.gateOpen && this.gems >= LEVEL.gemsNeeded) { this.gateOpen = true; this.setGate(false); }
    this.tryBoss();
  }

  // The fight starts when a player goes through the gate. In a team the host's computer decides, and brings both in
  tryBoss() {
    const inside = p => p.x > GATE_X + 26 && p.y < GATE_Y;
    if (this.gateOpen && !this.bossActive && this.clockOn && !this.guest() && (this.state === 'play' && inside(this.player) || this.mateUp() && inside(this.mate))) this.startBoss();
  }

  // Saves your place, but does not heal
  reachFlag(i) {
    const c = CHECKPOINTS[i];
    this.checkpoint = i; if (i === CHECKPOINTS.length - 1 && !this.tutorial) this.catchUp(); this.savePoint(); this.fx('hit', c[0], c[1] - 26);
    if (!this.toastUntil && !this.tutorial) this.toast('CHECKPOINT', 1000);
  }

  // A grate in the floor with air streaming up from it
  drawVents() {
    const g = this.air.clear(), cam = this.cameras.main;
    VENTS.forEach(([x, y, h]) => {
      if (Math.abs(x - cam.scrollX - VIEW_W / 2) > VIEW_W / 2 + 30 || y < cam.scrollY || y - h > cam.scrollY + VIEW_H) return;
      g.fillStyle(0x30c8e8, 0.07).fillRect(x - 18, y - h, 36, h);
      for (let i = 0, n = Math.ceil(h / 16); i < n; i++) {
        const up = (this.now * 0.16 + i * h / n) % h;
        g.fillStyle(0xc8f8ff, 0.55 * (1 - up / h) + 0.08).fillRect(x - 16 + i * 13 % 32, y - up - 10, 1.5, 10);
      }
      g.fillStyle(0x0a1a2a).fillRect(x - 20, y - 3, 40, 5).fillStyle(0x30c8e8);
      for (let i = 0; i < 6; i++) g.fillRect(x - 18 + i * 6.4, y - 2, 4, 3);
    });
  }

  // Small bars over enemies, and over the player while reloading
  drawBars() {
    const g = this.bars.clear(), bar = (x, y, w, part, color) => {
      g.fillStyle(0x000000, 0.8).fillRect(Math.round(x - w / 2) - 1, Math.round(y) - 1, w + 2, 4);
      g.fillStyle(color).fillRect(Math.round(x - w / 2), Math.round(y), Math.ceil(w * Phaser.Math.Clamp(part, 0, 1)), 2);
    };
    this.drawWarning(g); this.drawVents(); this.drawStorms(this.air);
    this.enemies.getChildren().forEach(e => {
      if (!TYPES[e.type] || !e.active) return; // the Guardian has its own big bar
      const part = e.hp / e.maxHp;
      bar(e.body.center.x, e.body.y - 7, e.type === 'tank' ? 44 : e.type === 'biped' ? 30 : 22, part, part > 0.6 ? 0x5fe08a : part > 0.3 ? 0xffb347 : 0xff5a3c);
    });
    if (this.state === 'play' && !this.useGun && !this.alt && this.swingsLeft() <= 0)
      bar(this.player.x, this.player.body.y - 8, 22, (this.now - this.lastSwingAt) / CFG.comboReset, 0xffb347);
    if (this.state === 'play' && this.useGun && this.now < this.nextShot)
      bar(this.player.x, this.player.body.y - 8, 22, 1 - (this.nextShot - this.now) / this.reload, 0x48b8ff);
  }

  // Shows on the floor what a mech boss is about to do
  drawWarning(g) {
    const b = this.boss;
    if (!b || b.duelist || b.mode !== 'warn' && b.mode !== 'slam') return;
    const p = this.net && b.onMate === this.net.host ? this.mate : this.player; // who it goes for
    const y = GATE_Y, blink = Math.floor(this.now / 70) % 2 ? 0.75 : 0.35, kind = b.mode === 'slam' ? 'slam' : b.attack;
    g.fillStyle(0xff3c28, blink);
    if (kind === 'slam') { // where it will land: follows you until it jumps
      const x = b.mode === 'slam' ? b.toX : Phaser.Math.Clamp(p.x, ARENA_L + 40, WORLD_W - 40);
      g.fillRect(x - 28, y - 4, 56, 4).fillTriangle(x - 7, y - 22, x + 7, y - 22, x, y - 10);
    } else if (kind === 'charge') for (let i = 0; i < 5; i++) { const x = b.x + b.dir * (36 + i * 26); g.fillTriangle(x, y - 16, x, y - 4, x + b.dir * 12, y - 10); } // arrows along its path
    else if (kind === 'rain') g.fillRect(b.x - 12, b.y - 48, 24, 3).fillTriangle(b.x - 7, b.y - 56, b.x + 7, b.y - 56, b.x, b.y - 66); // looks up
    else { // aims at you
      const x = b.x + b.dir * 24, a = Math.atan2(p.y - b.y, p.x - x);
      for (let i = 1; i < 7; i++) g.fillRect(x + Math.cos(a) * i * 16 - 1, b.y - 2 + Math.sin(a) * i * 16 - 1, 3, 3);
    }
  }

  // ---------- Map in the top right corner ----------
  buildMap() {
    const c = $('map'), k = 560 / WORLD_W, ky = Math.min(k * 1.7, 150 / (WORLD_H - WORLD_TOP)); // drawn taller than life so the floors are easy to tell apart
    this.mapScale = [k, ky];
    c.width = Math.ceil(WORLD_W * k); c.height = Math.ceil((WORLD_H - WORLD_TOP) * ky);
    const m = this.mapBase = document.createElement('canvas'), g = m.getContext('2d');
    m.width = c.width; m.height = c.height;
    g.fillStyle = '#5a452c66'; g.fillRect(0, (ROOF - WORLD_TOP) * ky, c.width, c.height); // inside the ship
    g.fillStyle = '#ff5a3c33'; g.fillRect(ARENA_L * k, 0, c.width, (GATE_Y - WORLD_TOP) * ky); // boss arena
    g.fillStyle = '#c9b98c';
    PLATFORMS.forEach(([x, y, w]) => g.fillRect(x * k, (y - WORLD_TOP) * ky, w * k, 2));
    g.fillStyle = '#8f8360';
    WALLS.forEach(([x, y, w, h]) => g.fillRect(x * k, (y - WORLD_TOP) * ky, 2, h * ky));
  }

  drawMap(cam) {
    const [k, ky] = this.mapScale, g = $('map').getContext('2d'), X = x => x * k, Y = y => (y - WORLD_TOP) * ky;
    const { width, height } = g.canvas, blink = Math.floor(this.now / 250) % 2;
    g.clearRect(0, 0, width, height);
    g.drawImage(this.mapBase, 0, 0);
    g.fillStyle = '#5fe08a';
    this.gemGroup.getChildren().forEach(o => g.fillRect(X(o.x) - 1, Y(o.y) - 1, 2, 2));
    g.fillStyle = this.gateOpen ? '#48b8ff' : '#ffb347';
    g.fillRect(X(GATE_X) - 1, Y(GATE_Y - 130), 3, 130 * ky);
    if (this.state !== 'win') { // boss: a red diamond, which follows the mech once the fight starts
      const bx = X(this.boss ? this.boss.x : (ARENA_L + WORLD_W) / 2), by = Y(this.boss ? this.boss.y : GATE_Y - 40), r = 6;
      g.fillStyle = '#ff5a3c';
      g.beginPath(); g.moveTo(bx, by - r); g.lineTo(bx + r, by); g.lineTo(bx, by + r); g.lineTo(bx - r, by); g.fill();
      g.font = 'bold 13px Menlo, Consolas, monospace'; g.textAlign = 'center';
      g.fillText('BOSS', X((ARENA_L + WORLD_W) / 2), Y(GATE_Y) + 17);
    }
    g.strokeStyle = '#ffffff66'; g.lineWidth = 1; // what is on screen now
    g.strokeRect(X(cam.scrollX) + 0.5, Y(cam.scrollY) + 0.5, VIEW_W * k, VIEW_H * ky);
    if (this.net) { g.fillStyle = '#000'; g.beginPath(); g.arc(X(this.mate.x), Y(this.mate.y), 6, 0, 7); g.fill(); g.fillStyle = this.mate.doing === 'down' && blink ? '#ff5a3c' : '#ffb347'; g.beginPath(); g.arc(X(this.mate.x), Y(this.mate.y), 4.5, 0, 7); g.fill(); }
    g.fillStyle = '#000'; g.beginPath(); g.arc(X(this.player.x), Y(this.player.y), 6, 0, 7); g.fill();
    g.fillStyle = blink ? '#fff' : '#48b8ff'; g.beginPath(); g.arc(X(this.player.x), Y(this.player.y), 4.5, 0, 7); g.fill();
  }

  updateHud() {
    $('hpText').textContent = this.hp + ' / ' + this.maxHp();
    $('hpBar').style.width = this.hp / this.maxHp() * 100 + '%';
    const nearGate = !this.gateOpen && this.player.x > GATE_X - 130 && this.player.y < GATE_Y;
    $('gems').textContent = nearGate ? 'NEED ' + (LEVEL.gemsNeeded - this.gems) + ' MORE'
      : 'GEMS ' + this.gems + ' / ' + LEVEL.gemsNeeded + (this.gateOpen ? ' OPEN' : '');
    $('food').textContent = 'FOOD ' + this.up.food + ' / ' + this.maxFood() + (!this.up.food ? '' : this.now < this.eatReady ? '  chewing...' : '  E: +' + this.foodHeal() + ' HP');
    $('fuelBox').hidden = !this.up.jet; $('fuel').style.width = this.up.fuel / this.jetpack().fuel * 100 + '%'; $('fuel').parentNode.style.width = 9 * this.jetpack().fuel / CFG.jetFuel + 'cqw'; // a bigger tank has a longer bar
    $('lesson').hidden = !this.tutorial || this.state !== 'play' || this.bossActive;
    if (!$('lesson').hidden) { const text = this.lessonText(); if (text !== this.lessonShown) $('lesson').innerHTML = this.lessonShown = text; }
    $('time').textContent = this.tutorial ? '' : (this.teamRun ? 'TEAM ' : this.daily ? 'DAILY ' : this.mode === 'normal' ? (this.solo ? 'TIME ' : 'RUN ') : this.mode.toUpperCase() + ' ') + Board.time(this.playTime).slice(0, -1);
    const w = this.weapon();
    $('ammo').textContent = (this.tutorial || this.daily ? '' : 'LV' + (this.levelNo + 1) + '  ') + w.name;
    $('combo').textContent = w.gun || w.boomerang ? '' : 'COMBO ' + '\u25A0'.repeat(Math.max(0, this.swingsLeft())) + '\u25A1'.repeat(this.swingsUsed);
    $('chargeBox').style.visibility = w.gun && !w.shotgun ? 'visible' : 'hidden';
    $('charge').style.width = (this.charge || 0) * 100 + '%';
    $('charge').style.background = ['#2b6c99', '#48b8ff', '#ffb347', '#fff'][this.level || 0];
    if (this.chargeEnding && this.charge && Math.floor(this.now / 80) % 2) $('charge').style.background = '#ff5a3c';
    $('bossBox').hidden = !this.boss;
    if (this.boss) { // arrows point to the mech when it is off screen
      const off = this.boss.x - this.cameras.main.scrollX;
      $('bossName').textContent = (off < 0 ? '\u25C0 ' : '') + LEVEL.boss.name + (off > VIEW_W ? ' \u25B6' : '');
    }
    if (this.boss) $('bossHp').style.width = Math.max(0, this.boss.hp / LEVEL.bossHealth * 100) + '%';
  }
}

Object.assign(Game.prototype, TeamPlay); // from team.js

const game = new Phaser.Game({
  type: Phaser.CANVAS, // canvas mode lets the game run by double-clicking index.html
  width: VIEW_W, height: VIEW_H, parent: 'wrap', pixelArt: true, scale: { mode: Phaser.Scale.NONE },
  loader: { imageLoadType: 'HTMLImageElement' },
  physics: { default: 'arcade', arcade: { gravity: { y: CFG.gravity }, fps: 120 } },
  audio: { noAudio: true }, banner: false,
  scene: Game,
});

window.addEventListener('keydown', e => {
  if (e.repeat) return;
  if (e.key === 'Enter') Music.start();
  if (e.key === 'm' || e.key === 'M') { Music.setMuted(!Music.muted); $('muted').hidden = !Music.muted; }
  const s = game.scene.scenes[0], paused = game.scene.isPaused(s);
  const key = e.key.toLowerCase(), cleared = s.solo && s.state === 'win' && s.canRestart; // cleared: the end of a single level
  if (key === 'l' && (paused || s.state === 'title' || cleared)) return void Board.show(null, s.daily ? 'daily' : s.solo && !s.tutorial ? s.levelNo + 1 : (s.state === 'title' ? s.shownPart() : s.part) ? 'part2' : 0);
  if (s.state === 'title' && Board.best(s.shownPart()) && /^[1-6]$/.test(key)) { Music.start(); return void s.playLevel(s.shownPart() * PART_SIZE + key * 1 - 1); }
  if (s.state === 'title' && e.altKey && e.code === 'KeyD') { // Option+D types a special letter on a Mac, so this looks at the key itself
    e.preventDefault(); Music.start(); return void s.playDaily(); }
  if (s.state === 'title' && key === 'f' && !e.altKey && !e.metaKey && !e.ctrlKey) return void Team.lobby();
  if (s.net && s.state !== 'title') { // a game with a friend does not stop
    if (e.key === 'Enter' && !(s.state === 'win' && s.canRestart)) { e.preventDefault(); return void Team.openChat(); } // after a level, Enter goes on first
    if (e.key === 'Escape' && (s.state === 'play' || s.state === 'down')) { s.teamMenu = !s.teamMenu; showMsg(s.teamMenu ? '<b>TEAM GAME</b>\nThe game goes on, because your friend is still playing!\nEsc: back to the game\nT: leave your friend' : ''); }
    else if (key === 't' && s.teamMenu) { s.net = null; Team.close(); s.input.keyboard.resetKeys(); showMsg(''); $('toast').textContent = ''; s.scene.restart({}); }
    return;
  }
  if (s.state === 'title' && key === 'p') { Board.save('part', 1 - s.shownPart()); return void s.scene.restart({}); }
  if (s.state === 'title' && key === 'c') return void s.nextSuit();
  if (s.state === 'title' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return void s.nextMode(e.key === 'ArrowLeft' ? -1 : 1);
  if (s.state === 'title' && key === 't') { Music.start(); return void s.playTutorial(); }
  if (s.tutorial && !paused && s.state === 'play' && key === 'n') return void s.endLesson('SKIPPED.');
  if (paused && s.solo && key === 'r') { Music.pause(Music.held = false); return void s.replay(); }
  if (paused && key === (s.solo ? 't' : 'r') || cleared && key === 't') { s.input.keyboard.resetKeys(); Music.pause(Music.held = false); $('toast').textContent = ''; return void s.scene.restart({}); }
  if (e.key !== 'Escape') return;
  if (paused) { s.input.keyboard.resetKeys(); s.scene.resume(); showMsg(''); Music.pause(Music.held = false); }
  else if (s.state === 'play') { s.scene.pause(); showMsg('<b>PAUSED</b>\n' + (s.tutorial ? '' : 'Your time is stopped too.\n') + 'Esc: resume\n' + (s.solo ? 'R: restart ' + (s.tutorial ? 'the tutorial' : 'this level') + '\nT: title screen' : 'R: start a new run') + '\nL: leaderboard'); Music.pause(Music.held = true); }
});
