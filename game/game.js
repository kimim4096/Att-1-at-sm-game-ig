// ---------- Tuning: change the feel of the game here ----------
const CFG = {
  run: 130, accel: 1600, gravity: 990, fallMult: 1.3, jump: 356, maxFall: 420,
  coyote: 100, jumpBuffer: 120, ledgeAssist: 6, // ledgeAssist: px a jump can fall short and still land
  shotGap: 200, shotSpeed: 280, 
  // Hold longer for bigger shots
  chargeLevels: [
    { ms: 700, damage: 4, scale: 0.6 },
    { ms: 1500, damage: 9, scale: 0.9 },
    { ms: 2600, damage: 18, scale: 1.3 },
  ],
  aggro: 130, loseAggro: 220, // px at which enemies start and stop chasing
  health: 5, invuln: 1000,
  gemsNeeded: 20, bossHealth: 80,
};

// ---------- Level: x, y (top surface), width in multiples of 32 ----------
const GROUND = 144;
const PLATFORMS = [
  [0, GROUND, 640], [688, GROUND, 512], [1264, GROUND, 480], [1808, GROUND, 544], [2416, GROUND, 576], [3040, GROUND, 1632],
  [224, 96, 96], [384, 96, 64], [480, 52, 96],
  [768, 96, 96], [896, 52, 96], [1056, 96, 64],
  [1376, 96, 96], [1504, 52, 128],
  [1888, 96, 64], [1984, 52, 96], [2144, 96, 96],
  [2512, 96, 96], [2656, 52, 96], [2816, 96, 64],
  // Boss arena: four screens wide. The low platforms are safe routes over the mech
  [3520, 92, 128], [3712, 52, 160], [3936, 92, 192], [4192, 52, 160], [4416, 92, 128],
];
// 18 on the main path, 12 on side platforms
const GEMS = [
  ...[150, 340, 460, 590, 740, 880, 1010, 1150, 1330, 1470, 1600, 1860, 2050, 2280, 2480, 2620, 2780, 2920].map(x => [x, 124]),
  [272, 76], [510, 32], [546, 32], [816, 76], [926, 32], [962, 32],
  [1424, 76], [1546, 32], [1590, 32], [2016, 32], [2048, 32], [2704, 32],
];
const ENEMIES = [ // type, x, patrol distance each way
  ['walker', 520, 60], ['walker', 960, 80], ['flyer', 1090, 40], ['flyer', 1490, 50], ['walker', 1640, 60],
  ['biped', 2060, 70], ['flyer', 2200, 50], ['walker', 2630, 40], ['biped', 2740, 60], ['flyer', 2900, 40],
];
const CHECKPOINTS = [60, 1290, 2440, 3110];
const GATE_X = 3376, ARENA_L = 3392, WORLD_W = 4672;

const TYPES = {
  walker: { hp: 2, w: 34, h: 28, y: GROUND - 21, speed: 35, chase: 80, facesLeft: true },
  flyer:  { hp: 2, w: 30, h: 28, y: 70, speed: 40, chase: 75, facesLeft: true },
  biped:  { hp: 6, w: 34, h: 50, y: GROUND - 32, speed: 22, chase: 48, facesLeft: false },
};

const $ = id => document.getElementById(id);
const showMsg = html => { $('msg').hidden = !html; $('msg').innerHTML = html || ''; };

class Game extends Phaser.Scene {
  preload() {
    this.load.setPath('assets/');
    this.load.image('bg', 'bg.png');
    this.load.image('structures', 'structures.png');
    this.load.image('tiles', 'tiles.png');
    this.load.image('bullet', 'bullet.png');
    const sheet = (k, w, h) => this.load.spritesheet(k, k + '.png', { frameWidth: w, frameHeight: h });
    sheet('marine', 75, 48); sheet('walker', 57, 42); sheet('flyer', 83, 64); sheet('biped', 80, 64); sheet('mech', 96, 80);
    sheet('charged', 63, 48); sheet('bolt', 48, 32); sheet('hit', 32, 32); sheet('boom', 48, 48); sheet('gems', 16, 16);
  }

  create() {
    this.makeAnims();
    this.now = 0; this.state = 'title'; this.gems = 0; this.deaths = 0; this.playTime = 0; this.checkpoint = 0;
    this.boss = null; this.bossActive = false; this.gateOpen = false;

    // Backdrop
    this.bg = this.add.tileSprite(0, 0, 320, 176, 'bg').setOrigin(0).setScrollFactor(0);
    this.back = this.add.tileSprite(0, 0, 320, 176, 'structures').setOrigin(0).setScrollFactor(0);

    this.platforms = this.physics.add.staticGroup();
    this.buildPlatforms();
    this.buildGate();
    this.flags = CHECKPOINTS.slice(1).map(x => {
      this.add.rectangle(x, GROUND, 2, 30, 0xa89a70).setOrigin(0.5, 1);
      return this.add.rectangle(x + 1, GROUND - 30, 12, 8, 0x5a4a40).setOrigin(0, 0);
    });

    this.gemGroup = this.physics.add.group({ allowGravity: false });
    GEMS.forEach(([x, y], i) => {
      const g = this.gemGroup.create(x, y, 'gems', 2 * 53 + 4 + (i % 6) * 8).setDepth(3);
      this.tweens.add({ targets: g, y: y - 4, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: i * 60 });
    });

    // Player: arcade body is 18 px wide with feet on the frame's bottom edge
    const p = this.player = this.physics.add.sprite(CHECKPOINTS[0], GROUND - 24, 'marine', 0).setDepth(5);
    p.setMaxVelocity(400, CFG.maxFall);
    this.setCrouch(false);
    this.resetPlayer();
    this.shadow = this.add.ellipse(0, 0, 18, 4, 0x000000, 0.45).setDepth(3); // marks the landing spot

    this.enemies = this.physics.add.group({ allowGravity: false });
    this.shots = this.physics.add.group({ allowGravity: false });
    this.enemyShots = this.physics.add.group({ allowGravity: false });
    this.spawnEnemies();

    this.physics.add.collider(p, this.platforms);
    this.physics.add.collider(p, this.gate);
    this.physics.add.overlap(p, this.gemGroup, (_, g) => {
      this.fx('hit', g.x, g.y); this.tweens.killTweensOf(g); g.destroy(); this.gems++;
    });
    this.physics.add.overlap(this.shots, this.enemies, (s, e) => this.hitEnemy(s, e));
    this.physics.add.overlap(p, this.enemies, (_, e) => { if (e.mode !== 'stun') this.hurt(e.x); });
    this.physics.add.overlap(p, this.enemyShots, (_, s) => { if (this.hurt(s.x)) s.destroy(); });

    this.chargeGlow = this.add.sprite(0, 0, 'charged', 0).setDepth(6).setVisible(false);
    this.physics.world.setBounds(0, -200, WORLD_W, 700);
    this.cameras.main.setBounds(0, 0, WORLD_W, 176).startFollow(p, true, 0.15, 0.15);

    const K = Phaser.Input.Keyboard.KeyCodes;
    const keys = (...c) => c.map(k => this.input.keyboard.addKey(k));
    this.keys = {
      left: keys(K.LEFT, K.A), right: keys(K.RIGHT, K.D), down: keys(K.DOWN, K.S),
      jump: keys(K.SPACE, K.UP, K.W), fire: keys(K.J, K.X), start: keys(K.ENTER),
    };
    showMsg('<b>DERELICT</b>\nCollect ' + CFG.gemsNeeded + ' gems to open the gate, then destroy the mech.\n\n' +
      'Move: Arrows or A/D    Crouch: Down or S\nJump: Space, Up or W    Shoot: J or X (hold up to 2.6s to charge)\nPause: Esc\n\nPress Enter to start');
  }

  makeAnims() {
    if (this.anims.exists('idle')) return;
    const a = (key, tex, start, end, rate, repeat = -1) =>
      this.anims.create({ key, frames: this.anims.generateFrameNumbers(tex, { start, end }), frameRate: rate, repeat });
    a('idle', 'marine', 0, 3, 6); a('run', 'marine', 10, 19, 16); a('die', 'marine', 20, 22, 8, 0);
    a('shoot', 'marine', 40, 41, 14, 0); a('crouch', 'marine', 50, 52, 18, 0); a('crouchShoot', 'marine', 60, 61, 14, 0);
    a('walker', 'walker', 0, 5, 8); a('flyer', 'flyer', 0, 7, 14); a('biped', 'biped', 0, 6, 8); a('mech', 'mech', 0, 9, 9);
    a('charged', 'charged', 0, 5, 16); a('bolt', 'bolt', 0, 3, 12);
    a('hit', 'hit', 0, 4, 20, 0); a('boom', 'boom', 0, 7, 16, 0);
  }

  // ---------- Level ----------
  buildPlatforms() {
    // Cut the long beam and small crates out of the tileset image
    const t = this.textures.get('tiles');
    if (!t.has('beam')) {
      t.add('beam', 0, 112, 103, 96, 57); t.add('beamMoss', 0, 112, 16, 96, 80);
      t.add('crate', 0, 64, 121, 32, 23); t.add('vent', 0, 32, 25, 32, 23); t.add('strut', 0, 66, 144, 28, 32);
    }
    PLATFORMS.forEach(([x, y, w], n) => {
      const depth = y === GROUND ? 2 : 1; // ground hides the legs of platforms above it
      for (let dx = 0, i = 0; dx < w; i++) {
        if (w - dx >= 96) {
          const moss = (i + n) % 3 === 1;
          // Offsets line up each piece's walking surface with y
          this.add.image(x + dx, y - (moss ? 16 : 2), 'tiles', moss ? 'beamMoss' : 'beam').setOrigin(0).setDepth(depth);
          dx += 96;
        } else {
          if (y < GROUND) this.add.image(x + dx + 2, y + 23, 'tiles', 'strut').setOrigin(0).setAlpha(0.6);
          this.add.image(x + dx, y, 'tiles', i % 2 ? 'vent' : 'crate').setOrigin(0).setDepth(depth);
          dx += 32;
        }
      }
      // One-way: solid from above only, so the player can jump up through it
      const z = this.add.zone(x + w / 2, y + 8, w, 14);
      this.platforms.add(z);
      z.body.setSize(w, 14); z.body.position.set(x, y); z.body.updateCenter();
      z.body.checkCollision.down = z.body.checkCollision.left = z.body.checkCollision.right = false;
    });
  }

  buildGate() {
    this.gate = this.add.rectangle(GATE_X, GROUND, 12, 176, 0x6b5a3a).setOrigin(0.5, 1).setStrokeStyle(1, 0xffb347).setDepth(4);
    this.physics.add.existing(this.gate, true);
  }

  setGate(closed) {
    this.gate.body.enable = closed;
    this.tweens.add({ targets: this.gate, y: closed ? GROUND : GROUND - 150, duration: 350 });
  }

  // ---------- Player ----------
  setCrouch(on) {
    this.crouching = on;
    const h = on ? 24 : 34;
    this.player.body.setSize(18, h, false).setOffset(28.5, 48 - h);
  }

  resetPlayer() {
    const p = this.player;
    p.body.reset(CHECKPOINTS[this.checkpoint], GROUND - 24); // also stops any leftover falling speed
    p.setAlpha(1).setFlipX(false);
    p.play('idle');
    this.hp = CFG.health;
    this.invulnUntil = 0; this.stunUntil = 0; this.coyoteUntil = 0; this.bufferUntil = 0;
    this.nextShot = 0; this.chargeStart = null; this.shootPose = 0; this.landUntil = 0; this.wasGrounded = true;
  }

  respawn() {
    this.enemies.clear(true, true); this.shots.clear(true, true); this.enemyShots.clear(true, true);
    if (this.bossActive) {
      this.bossActive = false; this.boss = null; this.setGate(false);
      this.cameras.main.setBounds(0, 0, WORLD_W, 176);
    }
    this.setCrouch(false); this.resetPlayer(); this.spawnEnemies();
    this.state = 'play';
  }

  hurt(fromX) {
    if (this.state !== 'play' || this.now < this.invulnUntil) return false;
    this.hp--;
    this.invulnUntil = this.now + CFG.invuln; this.stunUntil = this.now + 180; this.chargeStart = null;
    this.player.setAccelerationX(0).setVelocity(this.player.x < fromX ? -130 : 130, -150);
    this.cameras.main.shake(120, 0.012);
    if (this.hp <= 0) this.die();
    return true;
  }

  die() {
    if (this.state !== 'play') return;
    this.hp = 0; this.state = 'dead'; this.deaths++; this.respawnAt = this.now + 1200; this.chargeStart = null;
    this.player.setAccelerationX(0).setVelocityX(0).setAlpha(1).play('die');
  }

  updatePlayer() {
    const p = this.player, b = p.body, now = this.now;
    const down = n => this.keys[n].some(k => k.isDown);
    const pressed = n => this.keys[n].map(k => Phaser.Input.Keyboard.JustDown(k)).some(Boolean);
    const grounded = b.blocked.down || b.touching.down;
    const stunned = now < this.stunUntil;

    if (grounded && b.velocity.y >= 0) this.coyoteUntil = now + CFG.coyote;
    if (grounded && !this.wasGrounded) this.landUntil = now + 90;
    this.wasGrounded = grounded;
    if (pressed('jump')) this.bufferUntil = now + CFG.jumpBuffer;

    const crouch = grounded && down('down');
    if (crouch !== this.crouching) this.setCrouch(crouch);

    const dir = (down('right') ? 1 : 0) - (down('left') ? 1 : 0);
    if (!stunned) {
      if (dir) p.setFlipX(dir < 0);
      const target = crouch ? 0 : dir * CFG.run, step = CFG.accel * this.dt;
      b.velocity.x += Phaser.Math.Clamp(target - b.velocity.x, -step, step);
      if (now < this.bufferUntil && now < this.coyoteUntil) {
        p.setVelocityY(-CFG.jump);
        this.bufferUntil = this.coyoteUntil = 0; this.jumpCut = false;
      }
      if (b.velocity.y < 0 && !down('jump') && !this.jumpCut) { b.velocity.y *= 0.5; this.jumpCut = true; }
    }
    // Slight hang at the top of a held jump gives time to line up a landing
    const vy = b.velocity.y, hang = !grounded && Math.abs(vy) < 45 && down('jump');
    b.setGravityY(CFG.gravity * (hang ? -0.4 : vy > 0 ? CFG.fallMult - 1 : 0));
    this.assistLanding(b, grounded);
    p.x = Phaser.Math.Clamp(p.x, this.bossActive ? ARENA_L + 10 : 10, WORLD_W - 10);

    // Shooting: fires on press, then charges while held
    const face = p.flipX ? -1 : 1, gx = p.x + face * 22, gy = p.y + (crouch ? 7 : -2);
    if (pressed('fire') && now >= this.nextShot) { this.shoot(gx, gy, face, 0); this.chargeStart = now; }
    if (down('fire') && this.chargeStart === null) this.chargeStart = now;
    if (!down('fire') && this.chargeStart !== null) {
      const level = this.chargeLevel(now - this.chargeStart);
      if (level) this.shoot(gx, gy, face, level);
      this.chargeStart = null;
    }
    const held = this.chargeStart === null ? 0 : now - this.chargeStart, level = this.chargeLevel(held);
    this.charge = Math.min(1, held / CFG.chargeLevels[2].ms); this.level = level;
    this.chargeGlow.setVisible(held > 200).setPosition(gx, gy)
      .setScale(level ? [0.35, 0.55, 0.8][level - 1] + 0.06 * level * Math.sin(now / 40) : 0.2);

    // Animation
    const posing = now < this.shootPose;
    if (!grounded) { p.anims.stop(); p.setFrame(b.velocity.y < -150 ? 30 : b.velocity.y < 0 ? 31 : b.velocity.y < 150 ? 32 : 33); }
    else if (crouch) p.play(posing ? 'crouchShoot' : 'crouch', true);
    else if (Math.abs(b.velocity.x) > 15) p.play('run', true);
    else if (now < this.landUntil && !posing) { p.anims.stop(); p.setFrame(34); }
    else p.play(posing ? 'shoot' : 'idle', true);
    p.setAlpha(now < this.invulnUntil && Math.floor(now / 70) % 2 ? 0.3 : 1);

    if (p.y > 230) this.die();
  }

  chargeLevel(ms) { return CFG.chargeLevels.filter(l => ms >= l.ms).length; }

  // Highest platform surface at or below a height, under the player's feet
  surfaceBelow(b, y) {
    return Math.min(...PLATFORMS.filter(([px, py, w]) => py >= y && b.right > px && b.x < px + w).map(q => q[1]));
  }

  // If the feet end up just under a platform's edge while falling, lift them onto it
  assistLanding(b, grounded) {
    if (!grounded && b.velocity.y >= 0) {
      const top = this.surfaceBelow(b, b.bottom - CFG.ledgeAssist), short = b.bottom - top;
      if (short > 0 && short <= CFG.ledgeAssist) { b.position.y -= short + 0.5; b.velocity.y = 0; }
    }
    const floor = this.surfaceBelow(b, b.bottom - 1);
    this.shadow.setVisible(!grounded && isFinite(floor)).setPosition(b.center.x, floor + 1)
      .setScale(Phaser.Math.Clamp(1.1 - (floor - b.bottom) / 160, 0.5, 1.1), 1);
  }

  shoot(x, y, dir, level) { // level 0 is a normal shot, 1-3 are charged
    const charged = level > 0, L = CFG.chargeLevels[level - 1];
    const s = this.shots.create(x, y, charged ? 'charged' : 'bullet').setFlipX(dir < 0).setDepth(6);
    if (charged) { s.play('charged').setScale(L.scale); s.body.setSize(34, 30); this.cameras.main.shake(50 + level * 30, 0.003 * level); }
    else s.body.setSize(10, 6);
    s.damage = charged ? L.damage : 1; s.charged = charged; s.hitSet = new Set();
    s.setVelocityX(dir * CFG.shotSpeed);
    this.nextShot = this.now + CFG.shotGap; this.shootPose = this.now + 140;
  }

  // ---------- Enemies ----------
  spawnEnemies() {
    ENEMIES.forEach(([type, x, range]) => {
      const t = TYPES[type];
      const e = this.enemies.create(x, t.y, type).play(type).setDepth(4);
      e.body.setSize(t.w, t.h, false).setOffset((e.width - t.w) / 2, type === 'flyer' ? 20 : e.height - t.h);
      // Ground enemies chase only as far as the edges of the deck they stand on
      const [gx, , gw] = PLATFORMS.find(([px, py, w]) => py === GROUND && x >= px && x <= px + w);
      Object.assign(e, { minX: gx + 18, maxX: gx + gw - 18, chasing: false, type, hp: t.hp, homeX: x, range, dir: -1, mode: 'move', until: this.now + 1500, phase: x });
    });
  }

  hitEnemy(s, e) {
    if (!s.active || !e.active || s.hitSet.has(e)) return;
    s.hitSet.add(e);
    e.hp -= s.damage; e.flashUntil = this.now + 70;
    this.fx('hit', s.x, s.y);
    if (!s.charged || e === this.boss) s.destroy();
    if (e.hp > 0) return;
    if (e === this.boss) return this.win();
    this.fx('boom', e.x, e.y); this.cameras.main.shake(70, 0.005); e.destroy();
  }

  updateEnemies() {
    const p = this.player, now = this.now;
    this.enemies.getChildren().slice().forEach(e => {
      if (e === this.boss) return this.updateBoss(e);
      const t = TYPES[e.type], dx = p.x - e.x;
      e.setAlpha(now < (e.flashUntil || 0) ? 0.4 : 1);
      if (Math.abs(dx) > 280) return void e.setVelocity(0, 0);

      // Chase when the player is near, give up when they get far enough away
      const dist = Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y);
      e.chasing = this.state === 'play' && dist < (e.chasing ? CFG.loseAggro : CFG.aggro)
        && (e.type !== 'flyer' || Math.abs(e.x - e.homeX) < 260);

      if (e.type === 'flyer') {
        if (e.chasing) { // steer smoothly so it can be dodged
          const a = Math.atan2(p.y - e.y, dx), k = Math.min(1, this.dt * 3);
          e.setVelocity(Phaser.Math.Linear(e.body.velocity.x, Math.cos(a) * t.chase, k),
            Phaser.Math.Linear(e.body.velocity.y, Math.sin(a) * t.chase, k));
          if (Math.abs(dx) > 6) e.dir = Math.sign(dx);
        } else {
          this.patrol(e, t.speed);
          e.setVelocityY(Phaser.Math.Clamp((t.y + Math.sin(now / 300 + e.phase) * 10 - e.y) * 4, -60, 60));
        }
      } else if (e.type === 'biped' && e.mode === 'aim') {
        e.setVelocityX(0).setAlpha(Math.floor(now / 80) % 2 ? 0.5 : 1);
        if (now > e.until) {
          this.enemyShot(e.x + e.dir * 28, e.y - 8, e.dir > 0 ? 0 : Math.PI);
          e.mode = 'move'; e.until = now + 1800;
        }
      } else {
        if (e.chasing) {
          if (Math.abs(dx) > 6) e.dir = Math.sign(dx);
          const atEdge = e.dir < 0 ? e.x <= e.minX : e.x >= e.maxX;
          e.setVelocityX(atEdge || Math.abs(dx) <= 6 ? 0 : e.dir * t.chase);
        } else this.patrol(e, t.speed);
        if (e.type === 'biped' && now > e.until && Math.abs(dx) < 170) {
          e.mode = 'aim'; e.until = now + 550; e.dir = Math.sign(dx) || 1;
        }
      }
      e.setFlipX(t.facesLeft ? e.dir > 0 : e.dir < 0);
    });
  }

  patrol(e, speed) {
    if (e.x < e.homeX - e.range) e.dir = 1;
    if (e.x > e.homeX + e.range) e.dir = -1;
    e.setVelocityX(e.dir * speed);
  }

  enemyShot(x, y, angle) {
    const s = this.enemyShots.create(x, y, 'bolt').play('bolt').setRotation(angle + Math.PI).setDepth(6).setScale(0.8);
    s.body.setSize(12, 12);
    s.setVelocity(Math.cos(angle) * 130, Math.sin(angle) * 130);
  }

  // ---------- Boss ----------
  startBoss() {
    this.bossActive = true; this.checkpoint = CHECKPOINTS.length - 1;
    this.setGate(true);
    this.cameras.main.setBounds(ARENA_L, 0, WORLD_W - ARENA_L, 176);
    const b = this.boss = this.enemies.create(3680, GROUND - 40, 'mech').play('mech').setDepth(4);
    b.body.setSize(36, 50, false).setOffset(30, 30);
    Object.assign(b, { hp: CFG.bossHealth, mode: 'walk', until: this.now + 1500, dir: -1, attacks: 0 });
  }

  updateBoss(b) {
    const p = this.player, now = this.now, rage = b.hp <= CFG.bossHealth / 2;
    const next = (mode, ms) => { b.mode = mode; b.until = now + ms; };
    const faceP = () => { b.dir = p.x < b.x ? -1 : 1; };
    b.setAlpha(now < (b.flashUntil || 0) ? 0.5 : 1);

    if (b.mode === 'walk') {
      if (Math.abs(p.x - b.x) > 10) faceP();
      const far = Math.abs(p.x - b.x) > 180; // hurries to catch up, attacks once in range
      b.setVelocityX(b.dir * (far ? 105 : rage ? 60 : 38));
      if (now > b.until && !far) {
        faceP(); b.attack = !rage ? 'bolt' : b.attacks++ % 2 ? 'charge' : 'spread';
        next('warn', b.attack === 'charge' ? 900 : 600);
      }
    } else if (b.mode === 'warn') { // blink before every attack
      b.setVelocityX(0).setAlpha(Math.floor(now / 80) % 2 ? 0.4 : 1);
      if (now > b.until) {
        if (b.attack === 'charge') next('charge', 2600);
        else {
          const x = b.x + b.dir * 24, y = b.y - 2, a = Math.atan2(p.y - y, p.x - x);
          (b.attack === 'spread' ? [-0.4, 0, 0.4] : [0]).forEach(o => this.enemyShot(x, y, a + o));
          next('walk', rage ? 1300 : 1500);
        }
      }
    } else if (b.mode === 'charge') {
      b.setVelocityX(b.dir * 230);
      const past = (b.x - p.x) * b.dir > 110; // overshot the player
      if ((b.dir < 0 && b.x < ARENA_L + 30) || (b.dir > 0 && b.x > WORLD_W - 30) || past || now > b.until) {
        this.cameras.main.shake(200, 0.015); next('stun', 1500);
      }
    } else { // stunned: the best time to hit it
      b.setVelocityX(0);
      if (now > b.until) next('walk', 1200);
    }
    b.x = Phaser.Math.Clamp(b.x, ARENA_L + 24, WORLD_W - 24);
    b.setFlipX(b.dir > 0);
    b.anims.timeScale = b.mode === 'charge' ? 2.5 : b.mode === 'walk' ? 1 : 0;
  }

  win() {
    this.state = 'win'; this.enemyShots.clear(true, true);
    const b = this.boss; this.boss = null; b.disableBody(false, false); b.anims.stop();
    this.player.setAccelerationX(0).setVelocityX(0).setAlpha(1).play('idle');
    this.chargeGlow.setVisible(false); this.charge = this.level = 0;
    for (let i = 0; i < 9; i++) this.time.delayedCall(i * 160, () => {
      this.fx('boom', b.x + Phaser.Math.Between(-24, 24), b.y + Phaser.Math.Between(-24, 30));
      this.cameras.main.shake(120, 0.01);
      if (i === 8) b.destroy();
    });
    this.time.delayedCall(2200, () => {
      const s = Math.floor(this.playTime / 1000);
      this.canRestart = true;
      showMsg('<b>YOU WIN</b>\nTime ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') +
        '\nGems ' + this.gems + ' / ' + GEMS.length + '\nDeaths ' + this.deaths + '\n\nPress Enter to play again');
    });
  }

  // ---------- Shared ----------
  fx(key, x, y) {
    const f = this.add.sprite(x, y, key).setDepth(7).play(key);
    f.once('animationcomplete', () => f.destroy());
  }

  update(_, delta) {
    delta = Math.min(delta, 50);
    this.dt = delta / 1000; this.now += delta;
    const start = this.keys.start.map(k => Phaser.Input.Keyboard.JustDown(k)).some(Boolean);

    if (this.state === 'title' && start) { this.state = 'play'; showMsg(''); }
    else if (this.state === 'play') {
      this.playTime += delta;
      this.updatePlayer();
      this.updateProgress();
    } else if (this.state === 'dead' && this.now > this.respawnAt) this.respawn();
    else if (this.state === 'win' && this.canRestart && start) { this.canRestart = false; return void this.scene.restart(); }

    if (this.state === 'play' || this.state === 'dead') this.updateEnemies();
    if (this.state !== 'play') this.chargeGlow.setVisible(false);

    const cam = this.cameras.main;
    [this.shots, this.enemyShots].forEach(g => g.getChildren().slice().forEach(s => {
      if (s.x < cam.scrollX - 30 || s.x > cam.scrollX + 350 || s.y < -30 || s.y > 200) s.destroy();
      else if (g === this.shots && this.gate.body.enable && Math.abs(s.x - GATE_X) < 8) { this.fx('hit', s.x, s.y); s.destroy(); }
    }));
    this.bg.tilePositionX = cam.scrollX * 0.2; this.back.tilePositionX = cam.scrollX * 0.5;
    this.updateHud();
  }

  updateProgress() {
    const x = this.player.x;
    CHECKPOINTS.forEach((c, i) => {
      if (i > this.checkpoint && x > c) { this.checkpoint = i; this.hp = CFG.health; this.fx('hit', c, GROUND - 26); }
    });
    this.flags.forEach((f, i) => f.setFillStyle(i < this.checkpoint ? 0x48b8ff : 0x5a4a40));
    if (!this.gateOpen && this.gems >= CFG.gemsNeeded) { this.gateOpen = true; this.setGate(false); }
    if (this.gateOpen && !this.bossActive && x > GATE_X + 26) this.startBoss();
  }

  updateHud() {
    $('hp').textContent = 'HP ' + '\u25A0'.repeat(this.hp) + '\u25A1'.repeat(CFG.health - this.hp);
    const nearGate = !this.gateOpen && this.player.x > GATE_X - 130;
    $('gems').textContent = nearGate ? 'GATE NEEDS ' + (CFG.gemsNeeded - this.gems) + ' MORE GEMS'
      : 'GEMS ' + this.gems + ' / ' + CFG.gemsNeeded + (this.gateOpen ? '  GATE OPEN' : '');
    $('charge').style.width = (this.charge || 0) * 100 + '%';
    $('charge').style.background = ['#2b6c99', '#48b8ff', '#ffb347', '#fff'][this.level || 0];
    $('bossBox').hidden = !this.boss;
    if (this.boss) { // arrows point to the mech when it is off screen
      const off = this.boss.x - this.cameras.main.scrollX;
      $('bossName').textContent = (off < 0 ? '\u25C0 ' : '') + 'GUARDIAN MECH' + (off > 320 ? ' \u25B6' : '');
    }
    if (this.boss) $('bossHp').style.width = Math.max(0, this.boss.hp / CFG.bossHealth * 100) + '%';
  }
}

const game = new Phaser.Game({
  type: Phaser.CANVAS, // canvas mode lets the game run by double-clicking index.html
  width: 320, height: 176, parent: 'wrap', pixelArt: true, scale: { mode: Phaser.Scale.NONE },
  loader: { imageLoadType: 'HTMLImageElement' },
  physics: { default: 'arcade', arcade: { gravity: { y: CFG.gravity }, fps: 120 } },
  audio: { noAudio: true }, banner: false,
  scene: Game,
});

window.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || e.repeat) return;
  const s = game.scene.scenes[0];
  if (game.scene.isPaused(s)) { s.input.keyboard.resetKeys(); s.scene.resume(); showMsg(''); }
  else if (s.state === 'play') { s.scene.pause(); showMsg('<b>PAUSED</b>\nPress Esc to resume'); }
});
