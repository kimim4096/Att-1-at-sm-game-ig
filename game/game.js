// ---------- Tuning: change the feel of the game here ----------
const CFG = {
  run: 140, accel: 1600, gravity: 990, fallMult: 1.9, jump: 385, minRise: 140, // minRise: even a quick tap rises this many ms, enough to clear one step
  maxFall: 520, // fallMult: how much stronger gravity is on the way down
  coyote: 100, jumpBuffer: 120, ledgeAssist: 8, // ledgeAssist: px a jump can fall short and still land
  dashSpeed: 420, dashTime: 170, dashCooldown: 1000,
  wallSlide: 70, wallJumpX: 200, wallLock: 150, // wallLock: ms before you can steer again after a wall-jump
  shotSpeed: 280, gunReload: 500, // ms after every shot
  comboReset: 4000, // ms without swinging until a saber combo is full again, for the player and for enemies
  attackBuffer: 150, // ms an attack press can come early and still count
  blastScale: 0.7, // charged shots stay this size at every level
  maxHold: 2000, // ms a full charge can be held before it fires by itself
  chargeLevels: [{ ms: 700, times: 3 }, { ms: 1500, times: 6 }, { ms: 2600, times: 11 }], // times: damage multiplier
  aggro: 140, loseAggro: 230, leash: 300, // px at which enemies start and stop chasing
  health: 5, maxHealth: 40, invuln: 1000,
  speedBoost: 0.05, maxSpeedBoosts: 8, // each speed upgrade adds 5% running speed
};

// Each weapon has 18 upgrades. Every third one has a new name; the ones between add a +. Mechs drop them,
// and each final boss gives two more for the player to choose. The level 1 Guardian drops the first lightsaber.
const GUNS = ['BLASTER', 'HEAVY BLASTER', 'PLASMA RIFLE', 'ION CANNON', 'STAR CANNON', 'NOVA CANNON', 'SUPERNOVA'];
const SABERS = [ // name, color, slash picture
  ['PLASMA SABER', 0x48b8ff, 0], ['ION SABER', 0x3ce8a0, 1], ['NOVA SABER', 0xe83cb0, 2], ['SOLAR SABER', 0xffb040, 3],
  ['CRIMSON SABER', 0xff3030, 4], ['VOID SABER', 0xa040ff, 5], ['DARKSABER', 0x000000, 6],
];
const MAX_WEAPON = 18;
const weaponName = (kind, n) => (kind === 'gun' ? GUNS[Math.floor(n / 3)] : SABERS[Math.floor(n / 3)][0]) + '+'.repeat(n % 3);
const DROPS = ['weapon', 'health', 'health', 'weapon', 'health', 'speed']; // mechs drop these in turn. Weapons alternate: gun, saber
const BLOCK = { shots: 0.75, early: 170, late: 130 }; // chance a saber boss blocks a shot; ms around its strike in which your swing blocks it

// Swings in one saber combo: the player starts at 3 and gets one more with every new saber (every third upgrade), up to 8
const comboSize = upgrades => Math.min(8, 3 + Math.floor(upgrades / 3));
const ENEMY_COMBO = [3, 3, 4, 5, 6, 8]; // by level

// ---------- View ----------
const VIEW_W = 480, VIEW_H = 264; // bigger numbers = more zoomed out

const TYPES = {
  walker: { hp: 6, w: 34, h: 28, floorGap: 21, speed: 35, chase: 80, facesLeft: true },
  flyer:  { hp: 4, w: 30, h: 28, speed: 40, chase: 75, facesLeft: true },
  knight: { hp: 26, w: 18, h: 34, floorGap: 24, speed: 40, chase: 95, facesLeft: false },
  biped:  { hp: 14, w: 34, h: 50, floorGap: 32, speed: 22, chase: 48, facesLeft: false },
};

const $ = id => document.getElementById(id);
const showMsg = html => { $('msg').hidden = !html; $('msg').innerHTML = html || ''; };

const HINTS = {}; // hints already shown
const clock = ms => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

class Game extends Phaser.Scene {
  preload() {
    this.load.setPath('assets/');
    ['space', 'planet', 'asteroid', 'wall', 'wall-lamp', 'roof'].forEach(k => this.load.image(k, k + '.png'));
    this.load.image('tiles', 'tiles.png');
    this.load.image('bullet', 'bullet.png');
    const sheet = (k, w, h) => this.load.spritesheet(k, k + '.png', { frameWidth: w, frameHeight: h });
    sheet('marine', 75, 48); sheet('walker', 57, 42); sheet('flyer', 83, 64); sheet('biped', 80, 64); sheet('mech', 96, 80);
    sheet('charged', 63, 48); sheet('bolt', 48, 32); sheet('hit', 32, 32); sheet('boom', 48, 48); sheet('gems', 16, 16); sheet('ship', 106, 77);
    sheet('marine-saber', 75, 48); sheet('bubble', 51, 47); sheet('knight', 75, 48); sheet('knight-gun', 75, 48); sheet('trooper', 75, 48);
    [0, 1, 2, 3, 4, 5, 6].forEach(i => {
      this.load.spritesheet('swing0-' + i, 'slash-horizontal-' + i + '.png', { frameWidth: 65, frameHeight: 40 });
      this.load.spritesheet('swing1-' + i, 'slash-upward-' + i + '.png', { frameWidth: 52, frameHeight: 56 });
      this.load.spritesheet('swing2-' + i, 'slash-circular-' + i + '.png', { frameWidth: 52, frameHeight: 48 });
    });
  }

  // Upgrades and totals carry over from one level to the next
  init(data) {
    this.levelNo = data.level || 0;
    this.up = data.up || { health: 0, gun: 0, saber: 0, speed: 0, drops: 0, food: 0 };
    this.deaths = data.deaths || 0; this.playTime = data.playTime || 0;
    this.levelTime = 0; this.picks = 0; this.hasSaber = this.levelNo > 0; this.lastSwingAt = -999;
    loadLevel(this.levelNo);
  }

  create() {
    this.makeAnims(); this.makeIcons(); this.buildMap();
    this.now = 0; this.state = 'title'; this.gems = 0; this.checkpoint = 0;
    this.dropped = new Set(); this.useGun = this.levelNo === 0; this.swing = null; this.canRestart = false;
    this.boss = null; this.bossActive = false; this.gateOpen = false;

    this.buildBackdrop();
    this.buildPlatforms(); this.buildWalls();
    this.buildGate();
    this.gemGroup = this.physics.add.group({ allowGravity: false });
    this.gemsTaken = new Set(); this.foodTaken = new Set(); this.pile = 0;
    this.spawnGems();

    // Checkpoint flags turn blue once reached
    this.flags = CHECKPOINTS.slice(1).map(([x, y]) => {
      this.add.rectangle(x, y, 2, 30, 0xa89a70).setOrigin(0.5, 1).setDepth(2);
      return this.add.rectangle(x + 1, y - 30, 12, 8, 0x5a4a40).setOrigin(0, 0).setDepth(2);
    });

    this.foodGroup = this.physics.add.group({ allowGravity: false });
    this.spawnFood();

    // Player: arcade body is 18 px wide with feet on the frame's bottom edge
    const p = this.player = this.physics.add.sprite(CHECKPOINTS[0][0], CHECKPOINTS[0][1] - 24, 'marine', 0).setDepth(5);
    p.setMaxVelocity(CFG.dashSpeed, CFG.maxFall);
    this.setCrouch(false);
    this.resetPlayer();
    this.shadow = this.add.ellipse(0, 0, 18, 4, 0x000000, 0.45).setDepth(3); // marks the landing spot

    this.enemies = this.physics.add.group({ allowGravity: false });
    this.shots = this.physics.add.group({ allowGravity: false });
    this.enemyShots = this.physics.add.group({ allowGravity: false });
    this.spawnEnemies();

    // Landing is checked after every physics step, so it is the same at any frame rate
    if (this.landStep) this.physics.world.off('worldstep', this.landStep);
    this.landStep = () => { this.collideWalls(p.body); this.landOnPlatforms(p.body); };
    this.physics.world.on('worldstep', this.landStep);
    this.physics.add.collider(p, this.gate);
    this.physics.add.overlap(p, this.gemGroup, (_, g) => {
      this.fx('hit', g.x, g.y); this.tweens.killTweensOf(g); this.gemsTaken.add(g.id); g.destroy(); this.gems++;
    });
    this.physics.add.overlap(p, this.foodGroup, (_, f) => { // eaten if hurt, carried if healthy, left alone if the bag is full
      if (this.state !== 'play') return;
      if (this.hp < this.maxHp()) this.hp++;
      else if (this.up.food < this.maxFood()) this.up.food++;
      else return;
      this.fx('hit', f.x, f.y); this.foodTaken.add(f.id); f.destroy();
    });
    this.physics.add.overlap(this.shots, this.enemies, (s, e) => this.hitEnemy(s, e));
    this.physics.add.overlap(p, this.enemies, (_, e) => {
      if (e.mode !== 'stun' && e.type !== 'knight' && !e.duelist) this.hurt(e.x); // knights only hurt with their sabers
      if (e.type === 'flyer') this.flyerRetreat(e); // back off after contact instead of hovering on the player
    });
    this.physics.add.overlap(p, this.enemyShots, (_, s) => { if (this.hurt(s.x)) s.destroy(); });

    this.pickups = this.physics.add.group({ allowGravity: false });
    this.physics.add.overlap(p, this.pickups, (_, u) => { this.fx('hit', u.x, u.y); u.icon.destroy(); u.destroy(); this.upgrade(u.kind); });
    this.savePoint();
    this.blade = this.add.graphics().setDepth(5.5);
    this.slash = this.add.sprite(0, 0, 'swing0-0').setDepth(6).setVisible(false);
    this.slash.on('animationcomplete', () => this.slash.setVisible(false));

    this.bars = this.add.graphics().setDepth(8);
    this.chargeGlow = this.add.sprite(0, 0, 'charged', 0).setDepth(6).setVisible(false);
    this.physics.world.setBounds(0, WORLD_TOP - 200, WORLD_W, WORLD_H - WORLD_TOP + 400);
    this.cameras.main.setBounds(0, WORLD_TOP, WORLD_W, WORLD_H - WORLD_TOP).startFollow(p, true, 0.15, 0.15);

    const K = Phaser.Input.Keyboard.KeyCodes;
    const keys = (...c) => c.map(k => this.input.keyboard.addKey(k));
    this.keys = {
      left: keys(K.LEFT, K.A), right: keys(K.RIGHT, K.D), down: keys(K.DOWN, K.S),
      jump: keys(K.SPACE, K.UP, K.W), fire: keys(K.J, K.X), start: keys(K.ENTER),
      dash: keys(K.SHIFT, K.K), swap: keys(K.Q), eat: keys(K.E),
      pick: [keys(K.ONE, K.NUMPAD_ONE), keys(K.TWO, K.NUMPAD_TWO)],
    };
    if (this.levelNo) { this.state = 'play'; this.announceLevel(); }
    else showMsg('<b>DERELICT</b>\nCollect gems to open the gate, then beat the boss.\nSmaller mechs drop upgrades. Food heals 1 health, and you can carry some.\nIf you die, you go back to the last checkpoint, as you were then.\n\n' +
      'Move: Arrows or A/D\nJump: Space, Up or W (also off walls)\nDash: Shift or K\nAttack: J or X, Eat food: E\n' +
      'Drop through a platform: Down + Jump\nPause: Esc, Music: M\nPress Enter to start');
  }

  announceLevel() {
    this.toast('LEVEL ' + (this.levelNo + 1) + ': ' + LEVEL.name + '\nCollect ' + LEVEL.gemsNeeded + ' gems' +
      (this.levelNo === 1 ? '\nQ switches between lightsaber and gun' : ''), 4500);
  }

  toast(text, ms = 2500) { $('toast').textContent = text; this.toastUntil = this.now + ms; }

  makeAnims() {
    if (this.anims.exists('idle')) return;
    const a = (key, tex, start, end, rate, repeat = -1) =>
      this.anims.create({ key, frames: this.anims.generateFrameNumbers(tex, { start, end }), frameRate: rate, repeat });
    a('shoot', 'marine', 40, 41, 14, 0); a('crouchShoot', 'marine', 60, 61, 14, 0);
    [['', 'marine'], ['saber-', 'marine-saber']].forEach(([k, tex]) => { // with the gun, and empty-handed for swords
      a(k + 'idle', tex, 0, 3, 6); a(k + 'run', tex, 10, 19, 16); a(k + 'die', tex, 20, 22, 8, 0); a(k + 'crouch', tex, 50, 52, 18, 0);
    });
    [0, 1, 2, 3, 4, 5, 6].forEach(i => { a('swing0-' + i, 'swing0-' + i, 0, 4, 26, 0); a('swing1-' + i, 'swing1-' + i, 0, 4, 26, 0); a('swing2-' + i, 'swing2-' + i, 0, 5, 28, 0); });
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
    const icon = (key, color, rows) => {
      const c = this.textures.createCanvas('icon-' + key, 11, 11), g = c.getContext();
      g.fillStyle = color;
      rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') g.fillRect(x, y, 1, 1); }));
      c.refresh();
    };
    icon('health', '#ff5a6c', ['', '..##...##', '.####.####', '.#########', '.#########', '..#######', '...#####', '....###', '.....#']);
    icon('saber', '#ffffff', ['.........##', '........###', '.......###', '......###', '.....###', '.#..###', '.#####', '..###', '..####', '.##..##', '##']);
    icon('gun', '#ffffff', ['', '', '.......#', '##########', '###########', '##########', '..###.#', '..##..#', '.###', '.###']);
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
    if (LEVEL.haze) fixed(this.add.rectangle(0, 0, VIEW_W, VIEW_H, LEVEL.haze, 0.22).setOrigin(0)).setDepth(-8); // each level has its own mood
  }

  updateBackdrop(cam) {
    this.space.tilePositionX = cam.scrollX * 0.01; this.space.tilePositionY = cam.scrollY * 0.02;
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
    // Cut the long beam and small crates out of the tileset image
    const t = this.textures.get('tiles');
    if (!t.has('beam')) {
      t.add('beam', 0, 112, 103, 96, 57); t.add('beamMoss', 0, 112, 16, 96, 80);
      t.add('crate', 0, 64, 121, 32, 23); t.add('vent', 0, 32, 25, 32, 23); t.add('strut', 0, 66, 144, 28, 32);
    }
    PLATFORMS.forEach(([x, y, w, solid], n) => {
      const depth = y / 1000; // lower decks are drawn over the legs of the ones above
      for (let dx = 0, i = 0; dx < w; i++) {
        if (w - dx >= 96) {
          const moss = (i + n) % 3 === 1;
          // Offsets line up each piece's walking surface with y
          this.add.image(x + dx, y - (moss ? 16 : 2), 'tiles', moss ? 'beamMoss' : 'beam').setOrigin(0).setDepth(depth);
          dx += 96;
        } else {
          if (w < 300 && !solid) this.add.image(x + dx + 2, y + 23, 'tiles', 'strut').setOrigin(0).setDepth(depth - 0.01).setAlpha(0.6);
          this.add.image(x + dx, y, 'tiles', i % 2 ? 'vent' : 'crate').setOrigin(0).setDepth(depth);
          dx += 32;
        }
      }
    });
  }

  buildWalls() {
    if (!this.textures.exists('column')) {
      const g = this.textures.createCanvas('column', 32, 48), c = g.getContext();
      const box = (color, x, y, w, h) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
      box('#4b4231', 0, 0, 32, 48); box('#a89a70', 0, 0, 2, 48); box('#a89a70', 30, 0, 2, 48); // bright edges mark what you can grab
      box('#2c261c', 2, 0, 1, 48); box('#2c261c', 29, 0, 1, 48);
      box('#2c261c', 3, 46, 26, 2); box('#6b5f45', 3, 0, 26, 1); box('#2c261c', 8, 8, 16, 30); box('#3a3326', 9, 9, 14, 28);
      [13, 20, 27].forEach(y => box('#2c261c', 11, y, 10, 3));
      g.refresh();
    }
    WALLS.forEach(([x, y, w, h]) => this.add.tileSprite(x, y, w, h, 'column').setOrigin(0).setDepth(0.7));
  }

  buildGate() {
    this.gate = this.add.rectangle(GATE_X, GATE_Y, 12, 400, 0x6b5a3a).setOrigin(0.5, 1).setStrokeStyle(1, 0xffb347).setDepth(4);
    this.physics.add.existing(this.gate, true);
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
    this.standingOn = null; this.prevBottom = cy; this.dropUntil = 0; this.dropFrom = null; this.jumpAt = -999;
    this.dashUntil = 0; this.dashReady = 0; this.airDash = true; this.wallDir = 0; this.wallAt = -999; this.wallLockUntil = 0; this.swingBuffer = 0; this.combo = 0; this.swingsUsed = 0;
  }

  // ---------- Upgrades ----------
  weapon() {
    const kind = this.useGun ? 'gun' : 'saber', n = this.up[kind], name = weaponName(kind, n);
    if (this.useGun) return { gun: true, name, damage: 3 + n };
    const [, color, tint] = SABERS[Math.floor(n / 3)];
    return { name, damage: Math.round(16 + n * 16 / 3), reach: n === MAX_WEAPON ? 70 : 44 + n, color, tint };
  }
  maxHp() { return Math.min(CFG.maxHealth, CFG.health + this.up.health); }
  maxFood() { return Math.floor(this.maxHp() / 2); } // how much food can be carried
  runSpeed() { return CFG.run * (1 + CFG.speedBoost * this.up.speed); }
  anim(key) { this.player.play((this.weapon().gun ? '' : 'saber-') + key, true); }
  frame(n) { this.player.anims.stop(); this.player.setTexture(this.weapon().gun ? 'marine' : 'marine-saber', n); }

  // Decides what the next mech drops. A maxed-out upgrade is swapped for one that still helps.
  nextDrop() {
    const full = { health: CFG.health + this.up.health >= CFG.maxHealth, weapon: this.up.gun >= MAX_WEAPON && this.up.saber >= MAX_WEAPON, speed: this.up.speed >= CFG.maxSpeedBoosts };
    let kind = DROPS[this.up.drops++ % DROPS.length];
    if (full[kind]) kind = DROPS.find(k => !full[k]) || 'health';
    if (kind !== 'weapon') return kind;
    kind = !this.hasSaber || this.up.nextWeapon === 'gun' ? 'gun' : 'saber';
    if (this.up[kind] >= MAX_WEAPON) kind = kind === 'gun' ? 'saber' : 'gun';
    this.up.nextWeapon = kind === 'gun' ? 'saber' : 'gun';
    return kind;
  }

  dropUpgrade(e) {
    if (this.dropped.has(e.id)) return;
    this.dropped.add(e.id);
    this.addPickup(e.x, e.homeY - 24, this.nextDrop());
  }

  addPickup(x, y, kind) {
    const u = this.pickups.create(x, y, 'bubble').play('bubble').setDepth(4).setScale(0.8);
    u.kind = kind; u.icon = this.add.image(x, y, 'icon-' + kind).setDepth(4.1);
  }

  upgrade(kind) {
    if (kind === 'lightsaber') { // dropped by the level 1 Guardian
      this.hasSaber = true; this.useGun = false; this.chargeStart = null; this.invulnUntil = this.now + 9999;
      this.toast('YOU GOT A LIGHTSABER!\nTry it: J or X', 3000);
      return void this.time.delayedCall(3000, () => this.finishLevel());
    }
    if (kind === 'health') {
      this.up.health++; this.hp = Math.min(this.maxHp(), this.hp + 1 + LEVEL.damage); // and heals about one hit
      this.toast('ARMOR PLATING: more max health');
    } else if (kind === 'speed') {
      this.up.speed++; this.toast('SERVO BOOTS: ' + CFG.speedBoost * 100 + '% faster');
    } else {
      this.up[kind] = Math.min(this.up[kind] + 1, MAX_WEAPON);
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
    const add = (id, x, y, look) => { if (!this.foodTaken.has(id)) this.foodGroup.create(x, y, 'food-' + look % 3).setDepth(3).id = id; };
    FOOD.forEach(([x, surface], i) => add(i, x, surface - 9, i));
    const n = this.pile; this.pile = 0;
    this.stockPile(n);
  }

  // The pile holds as much food as the player can carry: rows of ten, stacked up
  stockPile(size) {
    for (; this.pile < size; this.pile++) {
      const n = this.pile, id = 'pile' + n;
      if (!this.foodTaken.has(id)) this.foodGroup.create(GATE_X - 270 + n % 10 * 22, GATE_Y - 9 - Math.floor(n / 10) * 15, 'food-' + n % 3).setDepth(3).id = id;
    }
  }

  // Remembers the player's exact state. Dying brings all of it back.
  savePoint() {
    this.saved = {
      hp: this.hp, up: { ...this.up }, gems: this.gems, gemsTaken: new Set(this.gemsTaken), foodTaken: new Set(this.foodTaken), pile: this.pile,
      dropped: new Set(this.dropped), pickups: this.pickups.getChildren().map(u => [u.x, u.y, u.kind]),
    };
  }

  loadPoint() {
    const s = this.saved;
    this.up = { ...s.up }; this.gems = s.gems; this.pile = s.pile;
    this.gemsTaken = new Set(s.gemsTaken); this.foodTaken = new Set(s.foodTaken); this.dropped = new Set(s.dropped);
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
    this.setCrouch(false); this.loadPoint(); this.resetPlayer(); this.hp = this.saved.hp; this.spawnEnemies();
    this.state = 'play';
  }

  hurt(fromX, damage = LEVEL.damage) {
    if (this.state !== 'play' || this.now < this.invulnUntil || this.now < this.dashUntil) return false; // nothing can hit you mid-dash
    this.hp = Math.max(0, this.hp - damage); this.dashUntil = 0;
    this.invulnUntil = this.now + CFG.invuln; this.stunUntil = this.now + 180; this.chargeStart = null; this.wallLockUntil = 0;
    const push = this.standingOn ? 130 : 60; // gentler in the air, so a hit is less likely to mean a pit
    this.player.setAccelerationX(0).setVelocity(this.player.x < fromX ? -push : push, -150);
    this.cameras.main.shake(120, 0.012);
    if (this.hp <= 0) this.die();
    return true;
  }

  die() {
    if (this.state !== 'play') return;
    this.hp = 0; this.state = 'dead'; this.deaths++; this.respawnAt = this.now + 1200; this.chargeStart = null;
    this.player.setAccelerationX(0).setVelocityX(0).setAlpha(1); this.anim('die'); this.swing = null;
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
    if (pressed('jump')) {
      const thin = this.standingOn && this.standingOn[2] < 300 && !this.standingOn[3]; // the big decks are solid
      if (thin && down('down')) { this.dropFrom = this.standingOn; this.dropUntil = now + 300; this.standingOn = null; this.coyoteUntil = 0; }
      else this.bufferUntil = now + CFG.jumpBuffer;
    }

    const crouch = grounded && down('down');
    if (crouch !== this.crouching) this.setCrouch(crouch);

    const dir = (down('right') ? 1 : 0) - (down('left') ? 1 : 0);
    if (grounded) this.airDash = true;
    if (this.wallDir && !grounded) { this.wallAt = now; this.lastWall = this.wallDir; }
    const nearWall = !grounded && now - this.wallAt < CFG.coyote; // coyote time also works for walls

    // Dash: once in the air, refreshed by landing or touching a wall
    const dashing = now < this.dashUntil;
    if (pressed('dash') && !stunned && !crouch && now >= this.dashReady && (grounded || this.airDash)) {
      this.dashDir = this.wallDir && !grounded ? -this.wallDir : dir || (p.flipX ? -1 : 1);
      this.dashUntil = now + CFG.dashTime; this.dashReady = now + CFG.dashCooldown; this.airDash = grounded; this.ghostAt = 0;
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
        const target = crouch ? 0 : dir * this.runSpeed(), step = CFG.accel * this.dt;
        b.velocity.x += Phaser.Math.Clamp(target - b.velocity.x, -step, step);
      }
      if (b.velocity.y < 0 && !down('jump') && !this.jumpCut && now - this.jumpAt >= CFG.minRise) { b.velocity.y *= 0.6; this.jumpCut = true; }
    }
    // Falling is faster than rising, so jumps feel snappy. Holding toward a wall slides slowly down it.
    const vy = b.velocity.y, sliding = !grounded && this.wallDir && dir === this.wallDir && vy > 0;
    if (sliding) { b.velocity.y = Math.min(vy, CFG.wallSlide); this.airDash = true; p.setFlipX(this.wallDir > 0); }
    b.setGravityY(now < this.dashUntil ? -CFG.gravity : vy > 0 ? CFG.gravity * (CFG.fallMult - 1) : 0);
    this.updateShadow(b, grounded);
    p.x = Phaser.Math.Clamp(p.x, this.bossActive ? ARENA_L + 10 : 10, WORLD_W - 10);

    // Guns fire on press, then charge while held. Swords swing.
    const gun = this.weapon().gun;
    if (pressed('eat')) {
      if (!this.up.food) this.toast('NO FOOD', 1000);
      else if (this.hp >= this.maxHp()) this.toast('HEALTH IS FULL', 1000);
      else { this.up.food--; this.hp++; this.fx('hit', this.player.x, this.player.y); }
    }
    if (pressed('swap') && this.hasSaber) { this.useGun = !this.useGun; this.chargeStart = null; this.toast(this.weapon().name, 1200); }
    const face = p.flipX ? -1 : 1, gx = p.x + face * 22, gy = p.y + (crouch ? 7 : -2);
    const firePressed = pressed('fire'), full = CFG.chargeLevels[CFG.chargeLevels.length - 1].ms;
    if (!down('fire')) this.fireLock = false;
    if (!gun) this.updateSword(firePressed, face); else this.swing = null;
    if (firePressed) this.gunBuffer = now + CFG.attackBuffer;
    const loaded = now >= this.nextShot;
    if (gun && loaded && now < this.gunBuffer) this.shoot(gx, gy, face, 0); // then holding on charges the next shot
    if (!gun || now < this.nextShot) this.chargeStart = null;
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
    const doomed = !grounded && vy > 0 && !WALLS.some(([x, y, w, h]) => Math.abs(x - p.x) < 250 && y + h > b.bottom - 150)
      && !PLATFORMS.some(([x, y, w]) => y > b.bottom - 150 && x < p.x + 250 && x + w > p.x - 250);
    if (p.y > WORLD_H + 60 || doomed) this.die();
  }

  startJump() {
    this.bufferUntil = this.coyoteUntil = 0; this.jumpCut = false; this.dashUntil = 0;
    this.jumpAt = this.now; this.standingOn = null;
  }

  // Fading copy of the player left behind by a dash
  ghost(p = this.player) {
    const g = this.add.image(p.x, p.y, p.texture.key, p.frame.name).setFlipX(p.flipX).setScale(p.scaleX, p.scaleY).setDepth(4.9).setAlpha(0.55);
    this.tweens.add({ targets: g, alpha: 0, duration: 260, onComplete: () => g.destroy() });
  }

  // A saber strike by an enemy. The player blocks it by swinging a saber at the same moment.
  strike(e, reach, bothSides) {
    const p = this.player, ahead = (p.x - e.x) * e.dir;
    if (Math.abs(p.y - e.y) > 44 || ahead > reach || ahead < (bothSides ? -reach : -12)) return 'miss';
    const swungAt = this.now - this.lastSwingAt, facing = this.swingAll || (e.x - p.x) * this.lastSwingFace > -8;
    if (!this.useGun && facing && swungAt <= BLOCK.early + BLOCK.late) {
      this.swingsUsed = Math.max(0, this.swingsUsed - 1); // a block gives the swing back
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
      this.swingBuffer = 0;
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
      e.pushDir = Math.sign(e.x - p.x) || s.face;
      this.damage(e, s.spin ? Math.ceil(w.damage * 1.5) : w.damage, (e.x + p.x) / 2 + s.face * 8, e.body.center.y);
    });
    this.enemyShots.getChildren().slice().forEach(o => { if (touches(o)) { this.fx('hit', o.x, o.y); o.destroy(); } }); // cuts bolts down
  }

  drawBlade() {
    const g = this.blade.clear(), p = this.player, w = this.weapon();
    this.enemies.getChildren().forEach(e => {
      if (e.type !== 'knight' || !e.active) return;
      const swing = e.mode === 'slash' ? Phaser.Math.Linear(-2.3, 0.8, Phaser.Math.Clamp(1 - (e.until - this.now) / 200, 0, 1)) : e.mode === 'windup' ? -2.3 : -0.8;
      this.drawSaber(g, e.x + e.dir * 10, e.y, e.dir, swing, 28, 0xff3030);
    });
    const b = this.boss;
    if (b && b.duelist && b.saber) {
      const swing = b.mode === 'slash' ? Phaser.Math.Linear(-2.3, b.spin ? 4 : 0.9, Phaser.Math.Clamp((this.now - b.slashAt) / 200, 0, 1)) : b.mode === 'windup' ? -2.3 : b.mode === 'stun' ? 1.2 : -0.8;
      this.drawSaber(g, b.x + b.dir * 14, b.y, b.dir, swing, 46, LEVEL.boss.color);
    }
    if (this.slash.visible) this.slash.setPosition(p.x + (this.combo === 2 ? 0 : (this.slash.flipX ? -1 : 1) * w.reach * 0.5), p.y - 2);
    if (w.gun || this.state === 'dead' || this.state === 'title' && !p.visible) return;
    const face = p.flipX ? -1 : 1, s = this.swing;
    let angle = this.now < this.dashUntil ? 2.9 : -0.9; // held up in front, trailing behind in a dash
    if (s) angle = Phaser.Math.Linear(-2.2, s.spin ? 4 : 0.7, Math.min(1, (this.now - s.start) / 110)) * (this.combo === 1 ? -1 : 1) + (this.combo === 1 ? -0.9 : 0);
    const x = p.x + face * 10, y = p.y + (this.crouching ? 7 : 0), len = w.reach * 0.55;
    this.drawSaber(g, x, y, face, angle, len, w.color, p.alpha * (!s && this.swingsLeft() <= 0 ? 0.35 : 1)); // dim until the combo is back
  }

  drawSaber(g, x, y, face, angle, len, color, alpha = 1) {
    const cos = Math.cos(angle) * face, sin = Math.sin(angle);
    const line = (width, c, a, from, to) => g.lineStyle(width, c, a * alpha).lineBetween(x + cos * from, y + sin * from, x + cos * to, y + sin * to);
    if (color) { line(6, color, 0.3, 3, len); line(3, color, 0.9, 3, len); line(1.2, 0xffffff, 1, 3, len); }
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
        if (b.right <= x || b.x >= x + w || (q === this.dropFrom && this.now < this.dropUntil)) continue;
        if (feet >= y && before <= y + CFG.ledgeAssist) {
          b.position.y = y - b.height; b.velocity.y = 0; b.updateCenter();
          this.standingOn = q;
          break;
        }
      }
    }
    this.prevBottom = b.bottom;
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
    this.gunBuffer = 0;
    const charged = level > 0, L = CFG.chargeLevels[level - 1];
    const s = this.shots.create(x, y, charged ? 'charged' : 'bullet').setFlipX(dir < 0).setDepth(6);
    if (charged) { s.play('charged').setScale(CFG.blastScale); s.body.setSize(34, 30); this.cameras.main.shake(50 + level * 30, 0.003 * level); }
    else s.body.setSize(10, 6);
    s.damage = this.weapon().damage * (charged ? L.times : 1); s.charged = charged; s.hitSet = new Set();
    s.setVelocityX(dir * CFG.shotSpeed);
    this.nextShot = this.now + CFG.gunReload; this.shootPose = this.now + 140;
  }

  // ---------- Enemies ----------
  spawnEnemies() { ENEMIES.forEach((data, id) => this.spawnEnemy(data, id)); }

  spawnEnemy([type, x, surface, range], id) {
      const t = TYPES[type];
      const e = this.enemies.create(x, type === 'flyer' ? surface : surface - t.floorGap, type).play(type).setDepth(4);
      e.body.setSize(t.w, t.h, false).setOffset((e.width - t.w) / 2, type === 'flyer' ? 20 : e.height - t.h);
      // Ground enemies chase only as far as the edges of the deck they stand on
      const [gx, , gw] = PLATFORMS.find(([px, py, w]) => py === surface && x >= px && x <= px + w) || [0, 0, 0];
      let minX = gx + 18, maxX = gx + gw - 18;
      WALLS.forEach(([wx, wy, ww, wh]) => { // or up to a wall in the way
        if (wy >= surface || wy + wh < surface - t.h) return;
        if (wx > x) maxX = Math.min(maxX, wx - 18); else minX = Math.max(minX, wx + ww + 18);
      });
      if (id < 0) minX = Math.max(minX, ARENA_L + 20); // called in by a Guardian
      const hp = Math.round(t.hp * LEVEL.health);
      Object.assign(e, { minX, maxX, id, chasing: false, type, hp, maxHp: hp, homeX: x, homeY: surface, range, dir: -1, mode: 'move', until: this.now + 1500, phase: x });
    return e;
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
    e.hp -= amount; e.flashUntil = this.now + 70;
    if (e.type !== 'biped') e.staggerUntil = this.now + 160; // mechs are too heavy to knock back
    this.fx('hit', x, y);
    if (e.hp > 0) return;
    if (e === this.boss) return this.win();
    if (e.type === 'biped') this.dropUpgrade(e);
    this.fx('boom', e.x, e.y); this.cameras.main.shake(70, 0.005); e.destroy();
  }

  updateEnemies() {
    const p = this.player, now = this.now;
    this.enemies.getChildren().slice().forEach(e => {
      if (e.dying) return;
      if (e === this.boss) return this.updateBoss(e);
      const base = TYPES[e.type], dx = p.x - e.x;
      const t = { ...base, speed: base.speed * LEVEL.speed, chase: base.chase * LEVEL.speed };
      e.setAlpha(now < (e.flashUntil || 0) ? 0.4 : 1);
      if (e.type !== 'flyer' && Math.abs(dx) > 400) return void e.setVelocity(0, 0);

      const dist = Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y);

      if (now < e.staggerUntil && !(e.type === 'knight' && e.mode !== 'move')) {
        const stop = e.type !== 'flyer' && (e.pushDir < 0 ? e.x <= e.minX : e.x >= e.maxX);
        e.setVelocity(stop ? 0 : e.pushDir * 110, 0);
        return;
      }
      if (e.type === 'flyer') {
        this.updateFlyer(e, t, dist);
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
      } else if (e.type === 'biped' && e.mode === 'aim') {
        e.setVelocityX(0).setAlpha(Math.floor(now / 80) % 2 ? 0.5 : 1);
        if (now > e.until) {
          this.enemyShot(e.x + e.dir * 28, e.y - 8, e.dir > 0 ? 0 : Math.PI);
          e.mode = 'move'; e.until = now + 1800 / LEVEL.speed;
        }
      } else {
        // Chase when the player is near and at about the same height
        e.chasing = this.state === 'play' && Math.abs(p.y - e.y) < 70 && dist < (e.chasing ? CFG.loseAggro : CFG.aggro);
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
        if (e.type === 'biped' && now > e.until && Math.abs(dx) < 200 && Math.abs(p.y - e.y) < 70) {
          e.mode = 'aim'; e.until = now + 550; e.dir = Math.sign(dx) || 1;
        }
      }
      e.setFlipX(t.facesLeft ? e.dir > 0 : e.dir < 0);
    });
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
    if (e.mode === 'chase') { tx = p.x; ty = p.y; }
    else if (e.mode === 'home') { tx = e.homeX; ty = e.homeY; }
    else { tx = e.x + e.awayX * 100; ty = e.y - 70; }
    const a = Math.atan2(ty - e.y, tx - e.x), k = Math.min(1, this.dt * 4);
    let vx = Math.cos(a) * speed, vy = Math.sin(a) * speed;
    this.enemies.getChildren().forEach(o => { // keep flyers from stacking on each other
      const d = o === e || o.type !== 'flyer' ? 99 : Phaser.Math.Distance.Between(e.x, e.y, o.x, o.y);
      if (d < 34) { vx += Math.sign(e.x - o.x || 1) * 50; vy += Math.sign(e.y - o.y || 1) * 30; }
    });
    e.setVelocity(Phaser.Math.Linear(e.body.velocity.x, vx, k), Phaser.Math.Linear(e.body.velocity.y, vy, k));
    if (e.mode !== 'retreat' && Math.abs(tx - e.x) > 6) e.dir = Math.sign(tx - e.x);
  }

  flyerRetreat(e) {
    if (e.mode === 'retreat') return;
    e.mode = 'retreat'; e.until = this.now + 1800; e.awayX = Math.sign(e.x - this.player.x) || 1;
  }

  patrol(e, speed) {
    const ground = e.type !== 'flyer';
    if (e.x < e.homeX - e.range || ground && e.x < e.minX) e.dir = 1;
    if (e.x > e.homeX + e.range || ground && e.x > e.maxX) e.dir = -1;
    e.setVelocityX(e.dir * speed);
  }

  enemyShot(x, y, angle, speed = 1) {
    const s = this.enemyShots.create(x, y, 'bolt').play('bolt').setRotation(angle + Math.PI).setDepth(6).setScale(0.8);
    s.body.setSize(12, 12);
    const v = 130 * speed * (1 + (LEVEL.speed - 1) * (speed > 1 ? 0.5 : 1)); // Guardians' bolts are already fast
    s.setVelocity(Math.cos(angle) * v, Math.sin(angle) * v);
  }

  // ---------- Boss ----------
  startBoss() {
    this.bossActive = true; this.checkpoint = CHECKPOINTS.length - 1; this.savePoint();
    this.setGate(true);
    this.cameras.main.setBounds(ARENA_L, GATE_Y - 236, WORLD_W - ARENA_L, 310);
    if (LEVEL.boss.kind !== 'mech') return this.startDuel();
    const b = this.boss = this.enemies.create(ARENA_L + 420, GATE_Y - 40, 'mech').play('mech').setDepth(4);
    b.body.setSize(36, 50, false).setOffset(30, 30);
    Object.assign(b, { hp: LEVEL.bossHealth, mode: 'walk', until: this.now + 1200, dir: -1, calls: 0 });
  }

  // Every attack blinks first. Later Guardians know more attacks, use them faster and call for help.
  updateBoss(b) {
    if (b.duelist) return this.updateDuel(b);
    const no = this.levelNo + 1, quick = 1 + (LEVEL.speed - 1) / 2;
    const p = this.player, now = this.now, rage = b.hp <= LEVEL.bossHealth * LEVEL.rage;
    const next = (mode, ms) => { b.mode = mode; b.until = now + ms; };
    const faceP = () => { b.dir = p.x < b.x ? -1 : 1; };
    const rest = () => next('walk', (rage ? 550 : 900) / quick);
    const aim = o => { const x = b.x + b.dir * 24, y = b.y - 2; this.enemyShot(x, y, Math.atan2(p.y - y, p.x - x) + o, 1.25); };
    b.setAlpha(now < (b.flashUntil || 0) ? 0.5 : 1);

    // Help arrives at two thirds and one third health
    if (no >= 3 && b.calls < 2 && b.hp < LEVEL.bossHealth * (2 - b.calls) / 3) {
      b.calls++;
      const side = dx => Phaser.Math.Clamp(b.x + dx, ARENA_L + 40, WORLD_W - 40);
      [-160, 160].forEach(dx => this.spawnEnemy(['flyer', side(dx), GATE_Y - 170, 40], -1));
      if (no >= 5) this.spawnEnemy(['knight', side(p.x < b.x ? 200 : -200), GATE_Y, 80], -1);
      this.toast(LEVEL.boss.name + ' CALLS FOR HELP', 1500);
    }

    if (b.mode === 'walk') {
      if (Math.abs(p.x - b.x) > 10) faceP();
      const far = Math.abs(p.x - b.x) > 230; // hurries to catch up, attacks once in range
      b.setVelocityX(b.dir * quick * (far ? 120 : rage ? 72 : 50));
      if (now > b.until && !far) {
        const moves = ['burst', 'spread', 'charge', ...(no >= 2 ? ['slam'] : []), ...(no >= 3 ? ['rain'] : [])].filter(m => m !== b.attack);
        faceP(); b.attack = Phaser.Utils.Array.GetRandom(moves); // never the same one twice in a row
        next('warn', (b.attack === 'charge' ? 700 : 480) * (rage ? 0.8 : 1));
      }
    } else if (b.mode === 'warn') {
      b.setVelocityX(0).setAlpha(Math.floor(now / 80) % 2 ? 0.4 : 1);
      if (now > b.until) {
        if (b.attack === 'charge') { b.passes = rage ? 2 : 1; next('charge', 2600); }
        else if (b.attack === 'slam') { b.jumpAt = now; b.fromX = b.x; b.toX = Phaser.Math.Clamp(p.x, ARENA_L + 40, WORLD_W - 40); next('slam', 750 / quick); }
        else if (b.attack === 'spread') {
          const n = (rage ? 5 : 3) + (LEVEL.final ? 2 : 0);
          for (let i = 0; i < n; i++) aim((i - (n - 1) / 2) * 0.3);
          rest();
        } else { b.left = b.attack === 'burst' ? 2 + Math.ceil(no / 2) : 5 + no; b.shotAt = now; next(b.attack, 9999); }
      }
    } else if (b.mode === 'burst') { // aimed shots, one after another
      b.setVelocityX(0);
      if (now >= b.shotAt) { faceP(); aim(0); b.shotAt = now + 190; if (--b.left <= 0) rest(); }
    } else if (b.mode === 'rain') { // bolts fall around the player
      b.setVelocityX(0);
      if (now >= b.shotAt) {
        const x = Phaser.Math.Clamp(p.x + Phaser.Math.Between(-110, 110), ARENA_L + 10, WORLD_W - 10);
        this.enemyShot(x, this.cameras.main.scrollY - 10, Math.PI / 2, 1.3);
        b.shotAt = now + 170; if (--b.left <= 0) rest();
      }
    } else if (b.mode === 'slam') { // leaps onto the player and sends a shockwave both ways
      const f = Math.min(1, (now - b.jumpAt) / (b.until - b.jumpAt));
      b.setVelocity(0, 0).setPosition(Phaser.Math.Linear(b.fromX, b.toX, f), GATE_Y - 40 - Math.sin(f * Math.PI) * 120);
      if (f >= 1) {
        this.cameras.main.shake(200, 0.015);
        [0, Math.PI].forEach(a => this.enemyShot(b.x + Math.cos(a) * 30, GATE_Y - 10, a, 1.5));
        next('stun', rage ? 350 : 600);
      }
    } else if (b.mode === 'charge') {
      b.setVelocityX(b.dir * quick * 250);
      const past = (b.x - p.x) * b.dir > 110; // overshot the player
      if ((b.dir < 0 && b.x < ARENA_L + 30) || (b.dir > 0 && b.x > WORLD_W - 30) || past || now > b.until) {
        this.cameras.main.shake(200, 0.015);
        if (--b.passes > 0) { faceP(); next('charge', 2600); } else next('stun', 1000 / quick); // turns around when angry
      }
    } else { // stunned: safe to touch, and the best time to hit it
      b.setVelocityX(0);
      if (now > b.until) next('walk', 500);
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
    Object.assign(b, { duelist: true, saber: kind !== 'gun', hp: LEVEL.bossHealth, mode: 'stalk', until: this.now + 1200, dir: -1, vy: 0, moves: 0, dodgeAt: 0 });
    this.toast(name + (b.saber ? '\nSwing at the same time to block its saber' : ''), 3000);
  }

  updateDuel(b) {
    const quick = 1 + (LEVEL.speed - 1) / 2, ground = GATE_Y - 34;
    const p = this.player, now = this.now, dx = p.x - b.x, dist = Math.abs(dx), rage = b.hp <= LEVEL.bossHealth * LEVEL.rage;
    const next = (mode, ms) => { b.mode = mode; b.until = now + ms; };
    const face = () => { b.dir = dx < 0 ? -1 : 1; };
    const rest = () => { b.moves++; next('stalk', b.saber ? CFG.comboReset : (rage ? 450 : 800) / quick); }; // a saber combo takes as long to reset as the player's
    const windup = ms => { face(); next('windup', ms / quick); };
    const airborne = b.y < ground - 1;
    b.setAlpha(now < (b.flashUntil || 0) ? 0.5 : 1);
    let vx = 0;

    if (b.mode === 'stalk') {
      face();
      const want = b.saber ? 58 : 170;
      vx = dist > want + 12 ? b.dir : dist < want - 40 ? -b.dir : 0;
      vx *= 115 * quick;
      if (!airborne && p.y < b.y - 60 && Math.random() < this.dt * 2) b.vy = -400; // jumps after a player on a platform
      if (LEVEL.boss.kind === 'both' && b.moves >= (b.saber ? 1 : 3) && now > b.until && !airborne) { b.moves = 0; b.saber = !b.saber; this.fx('hit', b.x, b.y); }
      if (now > b.until && !airborne) {
        const r = Math.random();
        if (b.saber) {
          b.swings = ENEMY_COMBO[this.levelNo]; b.lunge = false;
          if (dist < 80) windup(430);
          else if (dist < 240 && r < 0.6) { b.lunge = true; windup(430); }
          else if (dist < 260) { b.vy = -430; b.leapX = Phaser.Math.Clamp(dx / 0.8, -330, 330); face(); next('leap', 2000); }
        } else if (dist < 80 && now > b.dodgeAt) { b.dodgeAt = now + 1400; b.dashDir = p.x < b.x && b.x > WORLD_W - 120 ? -1 : p.x > b.x && b.x < ARENA_L + 120 ? 1 : -b.dir; next('dash', 260); }
        else if (r < 0.45) { b.left = 3 + (rage ? 2 : 0); b.shotAt = now + 350; next('shots', 9999); }
        else if (r < 0.75) next('charge-up', 1000 / quick);
        else { b.vy = -430; b.left = 3; b.shotAt = now + 200; next('shots', 9999); } // shoots while jumping
      }
    } else if (b.mode === 'windup') { // saber raised and blinking: get ready to swing
      b.setAlpha(Math.floor(now / 60) % 2 ? 0.5 : 1);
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
          else { b.moves++; next('stun', CFG.comboReset); }
        }
      }
      if (b.mode === 'slash' && now > b.until) { b.lunge = b.swings > 0 && dist > 80; if (b.swings > 0) windup(300); else rest(); } // follows a player who backs off
    } else if (b.mode === 'leap') { // comes down swinging
      vx = b.leapX;
      if (!airborne && b.vy >= 0 && now > b.until - 1900) { windup(180); }
    } else if (b.mode === 'dash') {
      vx = b.dashDir * 380; if (Math.floor(now / 40) % 2) this.ghost(b);
      if (now > b.until) next('stalk', 150);
    } else if (b.mode === 'shots') {
      face();
      if (now >= b.shotAt) {
        const x = b.x + b.dir * 30, y = b.y - 3;
        this.enemyShot(x, y, Math.atan2(p.y - y, p.x - x), 1.4);
        b.shotAt = now + 230; if (--b.left <= 0) rest();
      }
    } else if (b.mode === 'charge-up') { // glows, then fires one big fast shot
      face(); b.setAlpha(Math.floor(now / 60) % 2 ? 0.5 : 1);
      if (now > b.until) {
        const x = b.x + b.dir * 34, y = b.y - 3, a = Math.atan2(p.y - y, p.x - x), s = this.enemyShots.create(x, y, 'charged').play('charged').setRotation(a).setDepth(6);
        s.body.setSize(30, 26); s.setVelocity(Math.cos(a) * 300 * quick, Math.sin(a) * 300 * quick);
        this.cameras.main.shake(100, 0.006); rest();
      }
    } else if (now > b.until) next('stalk', 250); // stunned after being blocked: hit it now

    // Its own gravity: it only stands on the arena floor
    b.vy += CFG.gravity * this.dt;
    b.y = Math.min(ground, b.y + b.vy * this.dt);
    if (b.y >= ground) b.vy = Math.min(0, b.vy);
    b.setVelocity(vx, 0);
    b.x = Phaser.Math.Clamp(b.x, ARENA_L + 24, WORLD_W - 24);
    b.setFlipX(b.dir < 0);
    const look = LEVEL.boss.kind === 'gun' ? 'trooper' : b.saber ? 'knight' : 'knight-gun';
    if (airborne) { b.anims.stop(); b.setTexture(look, b.vy < 0 ? 30 : 32); }
    else b.play(vx ? look : look + '-ready', true);
  }

  // The level 1 Guardian leaves a lightsaber behind. Picking it up ends the level.
  dropLightsaber(x) {
    const u = this.pickups.create(x, GATE_Y - 26, 'bubble').play('bubble').setDepth(4.2);
    u.kind = 'lightsaber'; u.icon = this.add.image(u.x, u.y, 'icon-saber').setDepth(4.3).setScale(1.5);
    this.toast('IT DROPPED A LIGHTSABER!\nPick it up', 4000);
  }

  win() {
    this.enemyShots.clear(true, true);
    this.enemies.getChildren().filter(e => e !== this.boss).forEach(e => e.destroy());
    const b = this.boss, x = b.x; this.boss = null; b.dying = true; b.disableBody(false, false); b.anims.stop();
    for (let i = 0; i < 9; i++) this.time.delayedCall(i * 160, () => {
      this.fx('boom', b.x + Phaser.Math.Between(-24, 24), b.y + Phaser.Math.Between(-24, 30));
      this.cameras.main.shake(120, 0.01);
      if (i === 8) b.destroy();
    });
    if (this.levelNo === 0) this.time.delayedCall(1500, () => this.dropLightsaber(x));
    else this.finishLevel();
  }

  finishLevel() {
    this.state = 'win'; this.canRestart = false;
    this.player.setAccelerationX(0).setVelocityX(0).setAlpha(1); this.anim('idle'); this.swing = null;
    this.chargeGlow.setVisible(false); this.charge = this.level = 0;
    this.time.delayedCall(this.levelNo ? 2200 : 300, () => {
      this.picks = this.levelNo === LEVELS.length - 1 ? 0 : 2; $('toast').textContent = '';
      this.showClear();
    });
  }

  // Between levels: two weapon upgrades, each for either weapon
  showClear() {
    const last = this.levelNo === LEVELS.length - 1, full = k => this.up[k] >= MAX_WEAPON;
    if (full('gun') && full('saber')) this.picks = 0;
    this.canRestart = this.picks === 0;
    const row = (key, kind, label) => key + ': ' + label + '  ' + weaponName(kind, this.up[kind]) + (full(kind) ? ' (best)' : this.picks ? ' > ' + weaponName(kind, this.up[kind] + 1) : '');
    showMsg('<b>' + (last ? 'YOU WIN' : 'LEVEL ' + (this.levelNo + 1) + ' CLEAR') + '</b>' +
      '\nLevel time ' + clock(this.levelTime) + ', total ' + clock(this.playTime) + '\nGems ' + this.gems + ' / ' + GEMS.length + ', deaths ' + this.deaths +
      (last ? '\n\nPress Enter to play again' : '\n\n' + (this.picks ? 'Choose ' + this.picks + ' weapon upgrade' + (this.picks > 1 ? 's' : '') + ':' : 'Your weapons:') +
        '\n' + row('1', 'saber', 'Lightsaber') + '\n' + row('2', 'gun', 'Blaster') +
        (this.picks ? '\n\nPress 1 or 2' : '\n\nNext: ' + LEVELS[this.levelNo + 1].name + '\nPress Enter to continue')));
  }

  pick(kind) {
    if (this.picks <= 0 || this.up[kind] >= MAX_WEAPON) return;
    this.up[kind]++; this.picks--; this.showClear();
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

    if (this.state === 'title' && start) { this.state = 'play'; showMsg(''); this.announceLevel(); }
    else if (this.state === 'play') {
      this.playTime += delta; this.levelTime += delta;
      this.updatePlayer();
      this.updateProgress();
    } else if (this.state === 'dead' && this.now > this.respawnAt) this.respawn();
    else if (this.state === 'win' && this.picks > 0) { const [one, two] = this.keys.pick.map(ks => ks.map(k => Phaser.Input.Keyboard.JustDown(k)).some(Boolean)); if (one) this.pick('saber'); else if (two) this.pick('gun'); }
    else if (this.state === 'win' && this.canRestart && start) {
      this.canRestart = false; showMsg('');
      const next = this.levelNo + 1;
      return void this.scene.restart(next < LEVELS.length ? { level: next, up: this.up, deaths: this.deaths, playTime: this.playTime } : {});
    }

    if (this.state === 'play' || this.state === 'dead') this.updateEnemies();
    if (this.state !== 'play') this.chargeGlow.setVisible(false);

    const cam = this.cameras.main;
    [this.shots, this.enemyShots].forEach(g => g.getChildren().slice().forEach(s => {
      if (s.x < cam.scrollX - 30 || s.x > cam.scrollX + VIEW_W + 30 || s.y < cam.scrollY - 30 || s.y > cam.scrollY + VIEW_H + 30) s.destroy();
      else if (WALLS.some(([x, y, w, h]) => s.x > x && s.x < x + w && s.y > y && s.y < y + h)) { this.fx('hit', s.x, s.y); s.destroy(); }
      else if (g === this.shots && this.gate.body.enable && Math.abs(s.x - GATE_X) < 8) { this.fx('hit', s.x, s.y); s.destroy(); }
    }));
    this.updateBackdrop(cam); this.drawBars(); this.drawBlade();
    if (this.toastUntil && this.now > this.toastUntil) { $('toast').textContent = ''; this.toastUntil = 0; }
    this.pickups.getChildren().forEach(u => { // upgrades drift to the player when close
      const d = Phaser.Math.Distance.BetweenPoints(u, this.player);
      if (d < 110 && this.state === 'play') this.physics.moveToObject(u, this.player, 160); else u.setVelocity(0, 0);
      u.icon.setPosition(u.x, u.y);
    });
    if (this.state !== 'title') Music.play(this.state === 'win' ? 'win' : this.boss ? 'boss' : 'explore');
    this.updateHud(); this.drawMap(cam);
  }

  updateProgress() {
    // Shows how to wall-jump and dash the first time each is needed
    const px = this.player.x, py = this.player.y + 24, near = (hx, hy) => Math.abs(px - hx) < 90 && Math.abs(py - hy) < 60;
    const ready = this.levelTime > 3500; // let the level name show first
    if (ready && !HINTS.wall && WALLS.some(([wx, wy, , wh]) => near(wx, wy + wh))) { HINTS.wall = true; this.toast('WALL JUMP\nHold toward the wall, then press Jump', 4500); }
    if (ready && !HINTS.dash && LEVEL.dashes.some(([hx, hy]) => near(hx, hy))) { HINTS.dash = true; this.toast('GAP TOO WIDE? DASH\nJump, then press Shift or K in the air', 4500); }
    const x = this.player.x;
    if (x > GATE_X - 800 && Math.abs(this.player.y - GATE_Y) < 500) this.stockPile(this.maxFood());
    CHECKPOINTS.forEach((c, i) => { // saves your place, but does not heal
      if (i > this.checkpoint && Math.abs(x - c[0]) < 24 && Math.abs(this.player.y + 24 - c[1]) < 90) {
        this.checkpoint = i; this.savePoint(); this.fx('hit', c[0], c[1] - 26);
        if (!this.toastUntil) this.toast('CHECKPOINT', 1000);
      }
    });
    this.flags.forEach((f, i) => f.setFillStyle(i < this.checkpoint ? 0x48b8ff : 0x5a4a40));
    if (!this.gateOpen && this.gems >= LEVEL.gemsNeeded) { this.gateOpen = true; this.setGate(false); }
    if (this.gateOpen && !this.bossActive && x > GATE_X + 26 && this.player.y < GATE_Y) this.startBoss();
  }

  // Small bars over enemies, and over the player while reloading
  drawBars() {
    const g = this.bars.clear(), bar = (x, y, w, part, color) => {
      g.fillStyle(0x000000, 0.8).fillRect(Math.round(x - w / 2) - 1, Math.round(y) - 1, w + 2, 4);
      g.fillStyle(color).fillRect(Math.round(x - w / 2), Math.round(y), Math.ceil(w * Phaser.Math.Clamp(part, 0, 1)), 2);
    };
    this.enemies.getChildren().forEach(e => {
      if (!TYPES[e.type] || !e.active) return; // the Guardian has its own big bar
      const part = e.hp / e.maxHp;
      bar(e.body.center.x, e.body.y - 7, e.type === 'biped' ? 30 : 22, part, part > 0.6 ? 0x5fe08a : part > 0.3 ? 0xffb347 : 0xff5a3c);
    });
    if (this.state === 'play' && !this.useGun && this.swingsLeft() <= 0)
      bar(this.player.x, this.player.body.y - 8, 22, (this.now - this.lastSwingAt) / CFG.comboReset, 0xffb347);
    if (this.state === 'play' && this.useGun && this.now < this.nextShot)
      bar(this.player.x, this.player.body.y - 8, 22, 1 - (this.nextShot - this.now) / CFG.gunReload, 0x48b8ff);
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
    g.fillStyle = '#000'; g.beginPath(); g.arc(X(this.player.x), Y(this.player.y), 6, 0, 7); g.fill();
    g.fillStyle = blink ? '#fff' : '#48b8ff'; g.beginPath(); g.arc(X(this.player.x), Y(this.player.y), 4.5, 0, 7); g.fill();
  }

  updateHud() {
    $('hpText').textContent = this.hp + ' / ' + this.maxHp();
    $('hpBar').style.width = this.hp / this.maxHp() * 100 + '%';
    const nearGate = !this.gateOpen && this.player.x > GATE_X - 130 && this.player.y < GATE_Y;
    $('gems').textContent = nearGate ? 'NEED ' + (LEVEL.gemsNeeded - this.gems) + ' MORE'
      : 'GEMS ' + this.gems + ' / ' + LEVEL.gemsNeeded + (this.gateOpen ? ' OPEN' : '');
    $('food').textContent = 'FOOD ' + this.up.food + ' / ' + this.maxFood() + (this.up.food ? '  E: eat' : '');
    $('time').textContent = 'TIME ' + clock(this.levelTime);
    const w = this.weapon();
    $('ammo').textContent = 'LV' + (this.levelNo + 1) + '  ' + w.name;
    $('combo').textContent = w.gun ? '' : 'COMBO ' + '\u25A0'.repeat(Math.max(0, this.swingsLeft())) + '\u25A1'.repeat(this.swingsUsed);
    $('chargeBox').style.visibility = w.gun ? 'visible' : 'hidden';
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
  if (e.key !== 'Escape') return;
  const s = game.scene.scenes[0];
  if (game.scene.isPaused(s)) { s.input.keyboard.resetKeys(); s.scene.resume(); showMsg(''); Music.pause(Music.held = false); }
  else if (s.state === 'play') { s.scene.pause(); showMsg('<b>PAUSED</b>\nPress Esc to resume'); Music.pause(Music.held = true); }
});
