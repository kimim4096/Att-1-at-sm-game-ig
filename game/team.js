// ---------- Team mode: two players on two computers ----------
// The computers talk directly to each other (WebRTC). The database is only used to find each other: the host puts an "offer" under a
// short room code, the friend puts an "answer" there, and both are deleted once they are connected.
// The host's computer runs the enemies and the boss. Each computer runs its own player, and decides itself when that player is hit.
const TEAM = {
  version: 1, // players with different versions can't play together. Change it when the messages change
  boss: 1.7, // bosses have this much more health
  every: 50, // ms between updates
  revive: 1500, // ms next to a friend who is down until they are back up
  comeBack: 15000, // ms until you get up by yourself at the last checkpoint. Not in a boss fight
  quiet: 12000, // ms without a word until the other player counts as gone
};

const Team = (() => {
  const base = LEADERBOARD_URL.trim().replace(/\/+$/, ''), box = document.getElementById('lobby'), LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const t = { on: false, host: false, round: 0, inbox: [], news: null, rtt: 0, suit: 0, away: false };
  let pc = null, sure = null, fast = null, heard = 0, code = '', turn = 0, step = '', level = 0, seq = 0, seen = 0, note = '';
  const scene = () => game.scene.scenes[0], modes = Object.keys(MODES).filter(m => !MODES[m].hidden);

  // ---------- Messages: send always arrives, blast is quicker but may get lost ----------
  t.send = (...message) => { if (sure && sure.readyState === 'open') sure.send(JSON.stringify(message)); };
  t.blast = (...message) => { if (fast && fast.readyState === 'open' && fast.bufferedAmount < 60000) fast.send(JSON.stringify(message)); };
  t.receive = text => {
    let m; try { m = JSON.parse(text); } catch { return; }
    if (!Array.isArray(m)) return;
    heard = performance.now();
    const [kind, a] = m;
    if (kind === 'ping') return t.blast('pong', a);
    if (kind === 'pong') { const ms = performance.now() - a; t.rtt = t.rtt ? t.rtt * 0.8 + ms * 0.2 : ms; return; }
    if (kind === 'news') { if (m[1] > seen) { seen = m[1]; t.news = m; } return; } // only the latest one matters
    if (kind === 'hello') return hello(a, m[2]);
    if (kind === 'chat') { if (t.on) say(a, false); return; }
    if (kind === 'away') { t.away = !!a; return; }
    if (kind === 'bye') return lost();
    if (kind === 'level') return t.host ? undefined : begin(a);
    t.inbox.push(m);
  };
  t.report = (...data) => t.blast('news', ++seq, ...data);

  function hello(version, suit) {
    if (version !== TEAM.version) { t.send('hello', TEAM.version, 0); close(); return fail('You two have different versions of the game.\nBoth refresh the page with Cmd+Shift+R (Ctrl+Shift+R), then try again.'); }
    t.on = true; chat.hidden = false; log.replaceChildren(); t.suit = SUITS[suit] ? suit : 0; t.away = false;
    if (t.host) forget(code);
    step = 'ready'; level = scene().shownPart() * PART_SIZE; draw();
  }

  // ---------- Finding each other ----------
  const call = async (path, options) => {
    const r = await fetch(base + '/rooms/' + path + '.json', options);
    if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
    return r.json();
  };
  const put = (path, sdp) => call(path, { method: 'PUT', body: JSON.stringify({ sdp, at: { '.sv': 'timestamp' } }) });
  const forget = room => ['offer', 'answer'].forEach(side => call(room + '/' + side, { method: 'DELETE', keepalive: true }).catch(() => {}));
  const wait = ms => new Promise(r => setTimeout(r, ms));

  function connection() {
    pc = new RTCPeerConnection({ iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] });
    sure = pc.createDataChannel('sure', { negotiated: true, id: 1 });
    fast = pc.createDataChannel('fast', { negotiated: true, id: 2, ordered: false, maxRetransmits: 0 });
    const mine = pc;
    [sure, fast].forEach(c => { c.onmessage = e => { if (pc === mine) t.receive(e.data); }; });
    sure.onopen = () => { if (pc !== mine) return; heard = performance.now(); t.send('hello', TEAM.version, scene().suit); };
    sure.onclose = () => { if (pc === mine) lost(); };
    pc.onconnectionstatechange = () => {
      if (pc !== mine || pc.connectionState !== 'failed') return;
      if (t.on) return lost();
      close(); fail('Your computers could not reach each other.\nSome Wi-Fi, like at school, blocks this. Try another network or a phone hotspot.');
    };
  }
  // The description of this computer, once it knows the addresses it can be reached at
  async function describe(description) {
    const mine = pc;
    await mine.setLocalDescription(description);
    for (let i = 0; i < 30 && mine.iceGatheringState !== 'complete'; i++) await wait(100);
    return mine.localDescription.sdp;
  }

  async function makeRoom() {
    const now = ++turn;
    t.host = true; step = 'making'; draw();
    try {
      connection();
      const sdp = await describe(await pc.createOffer());
      if (now !== turn) return;
      for (let tries = 0; ; tries++) { // a code may be taken
        code = Array.from(crypto.getRandomValues(new Uint32Array(5)), n => LETTERS[n % LETTERS.length]).join('');
        try { await put(code + '/offer', sdp); break; } catch (e) { if (tries > 2) throw e; }
      }
      if (now !== turn) return forget(code);
      step = 'waiting'; draw();
      for (let i = 0; i < 400; i++) { // ten minutes
        await wait(1500);
        if (now !== turn) return;
        const answer = await call(code + '/answer').catch(() => null);
        if (now !== turn) return;
        if (answer) { step = 'joining'; draw(); await pc.setRemoteDescription({ type: 'answer', sdp: answer.sdp }); return patience(now); }
      }
      close(); fail('Nobody came. Make a new room to try again.');
    } catch (e) { if (now === turn) { close(); fail(problem(e)); } }
  }

  async function joinRoom(wanted) {
    const now = ++turn;
    t.host = false; code = wanted; step = 'joining'; draw();
    try {
      const offer = await call(code + '/offer');
      if (now !== turn) return;
      if (!offer) { step = 'code'; note = 'There is no room ' + code + '. Check the code.'; return draw(); }
      connection();
      await pc.setRemoteDescription({ type: 'offer', sdp: offer.sdp });
      const sdp = await describe(await pc.createAnswer());
      if (now !== turn) return;
      await put(code + '/answer', sdp);
      patience(now);
    } catch (e) { if (now === turn) { close(); fail(problem(e)); } }
  }
  const problem = e => (e.status === 401 || e.status === 403 ? 'The database does not allow rooms yet, or this room is full.\n(The new rules in leaderboard-rules.json must be published.)' : 'Could not connect. Check your internet and try again.');
  const patience = now => setTimeout(() => { if (now === turn && !t.on && step === 'joining') { close(); fail('Your computers could not reach each other.\nSome Wi-Fi, like at school, blocks this. Try another network or a phone hotspot.'); } }, 25000);

  function close() { // ends the connection, or stops looking for one
    turn++; t.send('bye');
    if (t.host && code && !t.on) forget(code);
    const old = pc; pc = sure = fast = null; t.on = false; chat.hidden = true; shut(); t.inbox = []; t.news = null; seen = 0; t.rtt = 0; code = '';
    if (old) setTimeout(() => old.close(), 300); // lets the goodbye out first
  }
  t.close = close;

  function lost() {
    if (!pc) return;
    const was = t.on; close();
    if (!box.hidden) return fail('Your friend left.');
    if (was && scene().net) scene().mateLeft();
  }

  setInterval(() => {
    if (!pc || !sure || sure.readyState !== 'open') return;
    t.blast('ping', performance.now());
    if (performance.now() - heard > TEAM.quiet) lost();
  }, 1000);
  document.addEventListener('visibilitychange', () => t.send('away', document.hidden)); // a hidden tab stands still
  window.addEventListener('pagehide', () => { if (pc) close(); });

  // ---------- Starting a level. fresh: from the lobby, with the usual gear for that level ----------
  t.start = (no, mode, fresh) => { const plan = { level: no, mode, fresh, round: t.round + 1 }; t.send('level', plan); begin(plan); };
  function begin({ level: no, mode, fresh, round }) {
    if (!LEVELS[no] || !modes.includes(mode)) return;
    const s = scene();
    t.round = round; t.inbox = []; t.news = null; step = ''; box.hidden = true;
    s.input.keyboard.resetKeys(); showMsg(''); $('toast').textContent = ''; Music.start();
    const carry = fresh || !s.teamRun ? { up: no ? { ...usualUp(no) } : undefined } : { up: s.up, deaths: s.deaths, playTime: s.playTime, splits: s.splits, starts: s.starts };
    s.scene.restart({ level: no, go: true, team: { mode }, ...carry });
  }

  // ---------- Chat, in the bottom left corner ----------
  const chat = document.getElementById('chat'), [log, field, hint] = chat.children;
  function say(text, mine) {
    text = String(text).trim().slice(0, 80);
    if (!text) return;
    const line = el('p', '', mine ? 'mine' : '');
    line.append(el('b', mine ? 'YOU: ' : 'FRIEND: '), text); log.append(line);
    while (log.children.length > 6) log.firstChild.remove();
    setTimeout(() => line.classList.add('old'), 10000); // fades away, and shows again while you type
  }
  function shut() { chat.classList.remove('open'); field.hidden = true; hint.hidden = false; field.value = ''; field.blur(); }
  t.openChat = () => { scene().input.keyboard.resetKeys(); chat.classList.add('open'); field.hidden = false; hint.hidden = true; field.focus(); };
  ['keydown', 'keyup'].forEach(type => field.addEventListener(type, e => { // typing must not move the player
    e.stopPropagation();
    if (type === 'keyup' || e.repeat || e.isComposing) return;
    if (e.key === 'Enter') { const text = field.value.trim().slice(0, 80); if (text) { t.send('chat', text); say(text, true); } shut(); }
    else if (e.key === 'Escape') shut();
  }));
  field.addEventListener('blur', () => { if (!field.hidden) shut(); });

  // ---------- Lobby ----------
  const el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
  function fail(text) { step = 'failed'; note = text; draw(); }
  function draw() {
    const mode = Board.load('mode', 'normal'), put = (...all) => box.replaceChildren(el('b', 'PLAY WITH A FRIEND'), ...all);
    box.hidden = !step;
    if (step === 'menu') put(el('p', 'You play together, each on your own computer.\nEvery mech you beat makes both of you stronger.\nIf your friend goes down, stand next to them to help them up.\nTeam runs are not on the leaderboard.'), el('p', '1: make a room', 'go'), el('p', '2: join a room', 'go'), el('p', 'Esc: back'));
    else if (step === 'making') put(el('p', 'Making a room...'), el('p', 'Esc: back'));
    else if (step === 'waiting') put(el('p', 'Tell your friend this code:'), el('b', code, 'code'), el('p', 'They open the game, press F, then 2, and type it.\nWaiting for your friend...'), el('p', 'Esc: back'));
    else if (step === 'joining') put(el('p', 'Connecting...'), el('p', 'Esc: back'));
    else if (step === 'failed') put(el('p', note), el('p', 'Enter: try again, Esc: back'));
    else if (step === 'code') {
      const input = el('input', ''); input.maxLength = 5; input.placeholder = 'code'; input.autocomplete = 'off'; input.spellcheck = false; input.setAttribute('aria-label', 'Room code');
      put(el('p', 'Type the code from your friend:'), input, el('p', note), el('p', 'Enter: join, Esc: back'));
      input.focus();
    } else if (step === 'ready' && t.host) put(el('p', 'Your friend is here!', 'go'), el('p', '\u25C0 LEVEL ' + (level + 1) + ': ' + LEVELS[level].name + ' \u25B6', 'pick'), el('p', '\u25B2 ' + (MODES[mode] ? mode : 'normal').toUpperCase() + ' \u25BC', 'pick'), el('p', 'Left / Right: level, Up / Down: difficulty'), el('p', 'Enter: start', 'go'), el('p', 'Esc: leave'));
    else if (step === 'ready') put(el('p', 'You are connected!', 'go'), el('p', 'Your friend picks the level and starts the game.'), el('p', 'Esc: leave'));
  }
  t.lobby = () => { step = 'menu'; note = ''; draw(); };

  // Runs before the game sees the key
  ['keydown', 'keyup'].forEach(type => window.addEventListener(type, e => {
    if (box.hidden) return;
    e.stopImmediatePropagation();
    if (type === 'keyup' || e.repeat) return;
    const key = e.key, go = next => { e.preventDefault(); step = next; note = ''; draw(); };
    if (key === 'Escape') { if (pc || step === 'making') close(); turn++; return go(step === 'menu' ? '' : 'menu'); }
    if (step === 'menu' && key === '1') { e.preventDefault(); return void makeRoom(); }
    if (step === 'menu' && key === '2') return go('code');
    if (step === 'failed' && key === 'Enter') return go('menu');
    if (step === 'code' && key === 'Enter') { const text = box.querySelector('input').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (text.length === 5) joinRoom(text); else { note = 'A code has 5 letters or numbers.'; draw(); } return; }
    if (step !== 'ready' || !t.host) return;
    const mode = Math.max(0, modes.indexOf(Board.load('mode', 'normal')));
    if (key === 'ArrowLeft' || key === 'ArrowRight') { e.preventDefault(); level = (level + (key === 'ArrowLeft' ? -1 : 1) + LEVELS.length) % LEVELS.length; draw(); }
    if (key === 'ArrowUp' || key === 'ArrowDown') { e.preventDefault(); Board.save('mode', modes[(mode + (key === 'ArrowUp' ? 1 : -1) + modes.length) % modes.length]); draw(); }
    if (key === 'Enter') t.start(level, modes[mode], true);
  }, true));
  return t;
})();

// ---------- The team's part of the game itself. These become methods of Game ----------
const num = (v, other = 0) => (Number.isFinite(v) ? v : other);
const TeamPlay = {
  startTeam() {
    this.net = Team.on ? Team : null; this.round = Team.round; this.ready = this.mateReady = false; this.prized = false; this.clockGap = 0; this.netNo = 1000; this.newsAt = 0; this.reviving = 0;
    this.safeSpot = [CHECKPOINTS[0][0], CHECKPOINTS[0][1] - 24]; this.teamMenu = false;
    ['mate', 'mate-saber'].forEach((key, i) => this.paintSheet(key, 75, 48, SUITS[Team.suit].paint, ['marine-src', 'marine-saber-src'][i]));
    const m = this.mate = this.physics.add.sprite(this.player.x, this.player.y, 'mate', 0).setDepth(4.9);
    m.body.setAllowGravity(false).setSize(18, 34, false).setOffset(28.5, 14); m.body.moves = false;
    Object.assign(m, { to: null, doing: 'play', hp: this.hp, most: this.maxHp(), on: -1, safe: true, swing: null, combo: 0, hold: 'gun' });
    this.mateShots = this.physics.add.group({ allowGravity: false });
    this.physics.add.overlap(this.mateShots, this.enemies, (s, e) => { if (e.active && !s.charged) { this.fx('hit', s.x, s.y); s.destroy(); } }); // only for show: the damage comes as a message
    this.mateSlash = this.add.sprite(0, 0, 'swing0-0').setDepth(6).setVisible(false);
    this.mateSlash.on('animationcomplete', () => this.mateSlash.setVisible(false));
    if (!this.net) this.mateGone();
  },

  guest() { return !!this.net && !this.net.host; },
  clock() { return this.now + (this.clockGap || 0); }, // the host's clock, for things that move the same way on both computers

  // ---------- Who an enemy goes for ----------
  // Enemies are written for one player, so while an enemy of the friend moves, the friend takes the player's place
  asMate(act) {
    const m = this.mate, take = () => ({ player: this.player, standingOn: this.standingOn, state: this.state, swing: this.swing, shots: this.shots, chaseMap: this.chaseMap, chaseMapUntil: this.chaseMapUntil });
    const mine = this.mine = take();
    this.takeMine = take;
    Object.assign(this, { player: m, standingOn: PLATFORMS[m.on] || null, state: 'play', swing: m.swing, shots: this.mateShots, chaseMap: m.chaseMap, chaseMapUntil: m.chaseMapUntil });
    try { act(); } finally { m.chaseMap = this.chaseMap; m.chaseMapUntil = this.chaseMapUntil; Object.assign(this, mine); this.mine = null; }
  },
  asMe(act) { // the other way around, in the middle of asMate
    const mine = this.mine;
    if (!mine) return act();
    const theirs = this.takeMine();
    Object.assign(this, mine); this.mine = null;
    const result = act();
    Object.assign(mine, this.takeMine()); Object.assign(this, theirs); this.mine = mine;
    return result;
  },
  mateUp() { return !!this.net && this.mate.doing === 'play' && !this.net.away; },

  aimed(e, act) {
    const me = this.state === 'play', mate = this.mateUp(), m = this.mate, p = this.player;
    if (me && mate) {
      const mine = Math.hypot(p.x - e.x, p.y - e.y), theirs = Math.hypot(m.x - e.x, m.y - e.y);
      if (e === this.boss) { if (this.now > (e.pickAt || 0)) { e.pickAt = this.now + 2500; e.onMate = Math.random() < 0.4 ? !e.onMate : theirs < mine; } } // a boss changes its mind now and then
      else e.onMate = e.onMate ? theirs < mine * 1.3 : theirs < mine * 0.75;
    } else e.onMate = mate;
    if (e.onMate) this.asMate(act); else act();
  },

  // ---------- Every frame ----------
  updateTeam() {
    const net = this.net;
    if (!net) return;
    if (net.inbox.length > 150) net.inbox = net.inbox.filter(m => !['shot', 'strike', 'fire', 'swing', 'cut', 'say'].includes(m[0])); // this tab was hidden for a while: old shots don't matter any more
    while (net.inbox.length && this.round === net.round && this.net) this.hear(net.inbox.shift());
    if (!this.net) return;
    if (net.news && net.news[2] === this.round) { this.takeNews(net.news); net.news = null; }
    this.moveMate();
    const p = this.player, m = this.mate, now = this.now;
    if (this.state === 'play') {
      if (this.standingOn && !this.standingOn[3] && !MOVERS.some(v => v.deck === this.standingOn)) this.safeSpot = [p.x, this.standingOn[1] - 24];
      const close = m.doing === 'down' && Math.abs(m.x - p.x) < 36 && Math.abs(m.y - p.y) < 44;
      this.reviving = close ? this.reviving + this.dt * 1000 : 0;
      if (this.reviving >= TEAM.revive) { this.reviving = -1000; net.send('rise', this.round); }
    }
    if (this.state === 'down') this.updateDown();
    if (!this.net) return;
    if (net.host) this.enemyShots.getChildren().forEach(s => { // the friend's computer moves its own copies
      if (s.net) return;
      s.net = ++this.netNo;
      net.send('shot', this.round, s.net, s.x, s.y, s.body.velocity.x, s.body.velocity.y, s.texture.key, s.anims.isPlaying ? -1 : s.frame.name, s.rotation, s.scaleX, s.flipX ? 1 : 0, s.body.sourceWidth, s.body.sourceHeight);
    });
    if (now >= this.newsAt) { this.newsAt = now + TEAM.every; this.sendNews(); }
  },

  sendNews() {
    const p = this.player, w = this.weapon(), t = this.thrown, k = this.hook, r = v => Math.round(v * 10) / 10;
    const me = [r(p.x), r(p.y), r(p.body.velocity.x), r(p.body.velocity.y), p.frame.name, p.flipX ? 1 : 0, this.state, this.hp, this.maxHp(), this.standingOn ? PLATFORMS.indexOf(this.standingOn) : -1, this.atCheckpoint() ? 1 : 0,
      w.boomerang ? 'boomerang' : w.gun ? 'gun' : 'saber', w.color || 0, w.reach || 0, t ? [r(t.x), r(t.y)] : 0, k ? [r(k.x), r(k.y)] : 0, (this.jetting ? 1 : 0) + (this.now < this.dashUntil ? 2 : 0) + (this.crouching ? 4 : 0) + (this.now < this.invulnUntil ? 8 : 0), this.up.jetLevel];
    if (!this.net.host) return this.net.report(this.round, me);
    const m = this.mate, foes = this.enemies.getChildren().filter(e => e.active && !e.dying && (e === this.boss || Math.abs(e.x - m.x) < 520 && Math.abs(e.y - m.y) < 420)).map(e => {
      const a = [e.net, r(e.x), r(e.y), r(e.body.velocity.x), r(e.body.velocity.y), e.anims.isPlaying ? e.anims.currentAnim.key : e.texture.key + ':' + e.frame.name, e.flipX ? 1 : 0, r(e.alpha), e.mode, Math.round(e.hp), Math.round((e.until || 0) - this.now), e.dir, e.spin ? 1 : 0];
      if (e === this.boss) a.push(e.saber ? 1 : 0, e.attack || '', Math.round(num(e.toX)), e.onMate ? 1 : 0, r(e.anims.timeScale), e.swings || 0);
      return a;
    });
    this.net.report(this.round, me, Math.round(this.now), foes);
  },

  takeNews([, , , me, clock, foes]) {
    if (!Array.isArray(me)) return;
    const m = this.mate, [x, y, vx, vy, frame, flip, doing, hp, most, on, safe, hold, color, reach, thrown, hook, flags, jetLevel] = me;
    Object.assign(m, { to: { x: num(x), y: num(y), vx: num(vx), vy: num(vy), at: this.now }, doing, hp: num(hp), most: num(most, 1), on: num(on, -1), safe: !!safe, hold, color: num(color), reach: num(reach), thrown, hook, flags: num(flags), jetLevel: Math.min(4, num(jetLevel)) });
    m.setTexture(hold === 'gun' ? 'mate' : 'mate-saber', num(frame)).setFlipX(!!flip); m.body.velocity.set(num(vx), num(vy));
    if (this.net.host || !Array.isArray(foes)) return;
    const gap = num(clock) + this.net.rtt / 2 - this.now; // keeps moving platforms and lasers together
    this.clockGap = Math.abs(gap - this.clockGap) > 150 ? gap : this.clockGap + (gap - this.clockGap) * 0.05;
    const all = new Map(this.enemies.getChildren().map(e => [e.net, e]));
    foes.forEach(f => { const e = all.get(f[0]); if (e && e.active && !e.dying) this.takeFoe(e, f); });
  },

  // The guest's enemies only copy the host's
  takeFoe(e, [, x, y, vx, vy, look, flip, alpha, mode, hp, left, dir, spin, saber, attack, toX, onMate, pace, swings]) {
    const before = e.mode, now = this.now;
    e.to = { x, y, vx, vy, at: now };
    Object.assign(e, { mode, hp, until: now + num(left), dir, spin: !!spin });
    e.setFlipX(!!flip).setAlpha(num(alpha, 1));
    if (e === this.boss) { Object.assign(e, { saber: !!saber, attack, toX, onMate: !!onMate, swings }); e.anims.timeScale = num(pace, 1); }
    const [key, frame] = String(look).split(':');
    if (frame !== undefined) { if (this.textures.exists(key)) { e.anims.stop(); e.setTexture(key, +frame); } } else if (this.anims.exists(key)) e.play(key, true);
    if (mode === before) return;
    if (mode === 'slash') {
      const boss = e === this.boss; e.slashAt = now;
      this.fx('swing' + (spin ? 2 : boss ? swings % 2 : 0) + '-' + (boss ? LEVEL.boss.slash : 4), e.x + (boss && spin ? 0 : dir * (boss ? 34 : 22)), e.y - 2).setFlipX(dir < 0).setScale(boss ? 1.6 : 1);
    }
    if (before === 'slam') this.cameras.main.shake(200, 0.015);
  },

  // Moves something to where the other computer says it is by now
  glide(o) {
    const t = o.to;
    if (!t) return;
    const on = Math.min(0.2, (this.now - t.at) / 1000), x = t.x + t.vx * on, y = t.y + (Math.abs(t.vy) > 400 ? 0.5 : 1) * t.vy * on, k = Math.hypot(x - o.x, y - o.y) > 130 ? 1 : Math.min(1, this.dt * 18);
    o.setPosition(o.x + (x - o.x) * k, o.y + (y - o.y) * k);
  },

  followHost() { this.enemies.getChildren().forEach(e => { if (e.active && !e.dying) { e.body.velocity.set(0, 0); this.glide(e); } }); },

  moveMate() {
    const m = this.mate;
    this.glide(m);
    if (m.swing && this.now > m.swing.until) m.swing = null;
    if (m.flags & 2 && this.now > (m.ghostAt || 0)) { m.ghostAt = this.now + 25; this.ghost(m); }
    m.setAlpha(this.net.away ? 0.35 : m.flags & 8 && Math.floor(this.now / 70) % 2 ? 0.3 : 1);
  },

  // ---------- Messages from the other computer ----------
  hear([kind, a, ...rest]) {
    const net = this.net, foe = no => this.enemies.getChildren().find(e => e.net === no && e.active && !e.dying);
    if (kind === 'wipe') { if (!net.host) this.startOver(a); return; }
    if (kind === 'ready') { this.mateReady = true; return this.nextTogether(); }
    if (a !== this.round) return; // about something that is over
    if (kind === 'gem') this.takeGem(rest[0]);
    else if (kind === 'flag') { if (rest[0] > this.checkpoint && rest[0] < CHECKPOINTS.length) this.reachFlag(rest[0]); }
    else if (kind === 'swing') {
      const m = this.mate, [combo, tint, reach, face] = rest;
      m.swing = { start: this.now, until: this.now + 150, spin: combo === 2, face }; m.combo = combo;
      if (this.anims.exists('swing' + combo + '-' + tint)) this.mateSlash.setVisible(true).setFlipX(face < 0).setScale(num(reach, 44) / (combo === 2 ? 28 : 44)).play('swing' + combo + '-' + tint);
    } else if (kind === 'fire') this.mateFire(...rest);
    else if (kind === 'cut') { const s = this.enemyShots.getChildren().find(o => o.net === rest[0]); if (s) { this.fx('hit', s.x, s.y); s.destroy(); } }
    else if (kind === 'rise') { if (this.state === 'down') { this.rise(0.5); this.toast('YOUR FRIEND HELPED YOU UP', 1500); } }
    else if (kind === 'prize') this.upgrade(rest[0] === 'jetpack' ? 'jetpack' : 'lightsaber', true);
    else if (net.host) {
      if (kind === 'hit') { // the friend hit an enemy
        const [no, amount, push, x, y] = rest, e = foe(no);
        if (e && amount > 0 && (this.state === 'play' || this.state === 'down')) { e.pushDir = Math.sign(push) || 1; this.damage(e, amount, x, y); }
      } else if (kind === 'back') { const e = foe(rest[0]); if (e) this.asMate(() => this.flyerRetreat(e)); }
      else if (kind === 'block') { // the friend blocked a saber
        const e = foe(rest[0]);
        if (!e) return;
        if (e !== this.boss) { e.mode = 'stun'; e.until = this.now + 600; }
        else if (e.saber && e.swings <= 0 && e.mode !== 'stun') { e.moves++; e.comboAt = this.now + BOSS.stun; e.mode = 'stun'; e.until = this.now + BOSS.stun; }
      }
    } else if (kind === 'shot') {
      const [no, x, y, vx, vy, key, frame, turn, size, flip, w, h] = rest;
      if (!this.textures.exists(key)) return;
      const late = net.rtt / 2000, s = this.enemyShots.create(x + vx * late, y + vy * late, key, frame < 0 ? 0 : frame).setRotation(turn).setScale(size).setFlipX(!!flip).setDepth(6);
      if (frame < 0 && this.anims.exists(key)) s.play(key);
      s.net = no; s.body.setSize(w, h); s.setVelocity(vx, vy);
    } else if (kind === 'call') { const [no, data] = rest; if (TYPES[data[0]]) this.spawnEnemy(data, -1).net = no; }
    else if (kind === 'dead') { const e = foe(rest[0]); if (e) this.fall(e); }
    else if (kind === 'strike') { const [no, x, y, dir, reach, both] = rest; if (this.strike({ x, y, dir }, reach, both) === 'block') net.send('block', this.round, no); }
    else if (kind === 'say') this.toast(String(rest[0]), num(rest[1], 2500));
    else if (kind === 'boss') { if (!this.bossActive) this.startBoss(); }
    else if (kind === 'win') { if (this.boss) this.win(); }
  },

  takeGem(id) {
    if (this.gemsTaken.has(id) || !GEMS[id]) return;
    const g = this.gemGroup.getChildren().find(o => o.id === id);
    this.gemsTaken.add(id); this.gems++;
    if (g) { this.fx('hit', g.x, g.y); this.tweens.killTweensOf(g); g.destroy(); }
  },

  mateFire(x, y, dir, level) {
    const c = CFG.shotgun, charged = level > 0;
    const one = (key, angle, speed) => { const s = this.mateShots.create(x, y, key).setFlipX(dir < 0).setDepth(6); s.charged = charged; s.setVelocity(Math.cos(angle) * dir * speed, Math.sin(angle) * speed); return s; };
    if (level >= 0) { const s = one(charged ? 'charged' : 'bullet', 0, CFG.shotSpeed); if (charged) { s.play('charged').setScale(CFG.blastScale); s.body.setSize(34, 30); } else s.body.setSize(10, 6); return; }
    for (let i = 0; i < c.pellets; i++) { const a = (i / (c.pellets - 1) - 0.5) * 2 * c.spread, s = one('bullet', a, CFG.shotSpeed * 1.5).setScale(0.8).setRotation(a * dir); s.body.setSize(10, 6); Object.assign(s, { from: x, seen: i > 0 }); }
  },

  // ---------- Going down, and getting up again ----------
  goDown() {
    this.hp = 0; this.state = 'down'; this.deaths++; this.downAt = this.now; this.chargeStart = null; this.dashUntil = 0; this.jetting = false; this.reviving = 0;
    this.player.setAccelerationX(0).setVelocityX(0).setAlpha(1); this.player.body.setGravityY(0); this.anim('die'); this.swing = null; this.hook = this.thrown = null;
    this.shadow.setVisible(false);
    this.toast('YOU ARE DOWN\n' + (this.mateUp() ? 'Your friend can help you up by standing next to you' : ''), 4000);
  },

  updateDown() {
    const p = this.player, b = p.body, now = this.now;
    b.velocity.x = 0;
    if (p.y > WORLD_H + 40 || PITS.some(([x, y, w]) => p.x > x && p.x < x + w && b.y > y + 60)) { b.reset(...this.safeSpot); this.prevBottom = this.safeSpot[1] + 24; this.standingOn = null; } // where your friend can reach you
    if (!this.mateUp()) { // both are down: the host's computer decides
      if (this.net.host && now > this.downAt + 1200 && this.clockOn) this.startOver();
    } else if (!this.bossActive && now > this.downAt + TEAM.comeBack) {
      const [x, y] = CHECKPOINTS[this.checkpoint];
      b.reset(x, y - 24); this.prevBottom = y; this.standingOn = null; this.rise(0.5); this.toast('BACK AT THE CHECKPOINT', 1500);
    }
  },

  rise(part) {
    if (this.state !== 'down') return;
    this.state = 'play'; this.hp = Math.max(1, Math.round(this.maxHp() * part)); this.invulnUntil = this.now + 2000; this.stunUntil = 0; this.wallDir = 0;
    this.setCrouch(false); this.anim('idle'); this.fx('hit', this.player.x, this.player.y);
  },

  // Both are down: back to the last checkpoint together. news: what the host remembers about it
  startOver(news) {
    const s = this.saved;
    if (this.net.host) { this.net.round++; this.net.send('wipe', { round: this.net.round, checkpoint: this.checkpoint, gems: [...s.gemsTaken] }); }
    else { this.net.round = news.round; this.checkpoint = Phaser.Math.Clamp(num(news.checkpoint), 0, CHECKPOINTS.length - 1); s.gemsTaken = new Set(news.gems); s.gems = s.gemsTaken.size; }
    this.round = this.net.round; this.mateShots.clear(true, true); this.mate.doing = 'play'; this.mate.to = null;
    this.respawn();
  },

  // ---------- Bosses ----------
  enterArena() {
    if (this.state === 'down') this.rise(0.5);
    const p = this.player;
    if (p.x > GATE_X + 20) return;
    p.body.reset(Math.max(GATE_X + 60, ARENA_L + 30), GATE_Y - 24); this.prevBottom = GATE_Y; this.standingOn = null; this.hook = this.thrown = null; this.invulnUntil = this.now + 1000;
  },

  // ---------- Between levels ----------
  showTeamClear() {
    const last = this.lastLevel(), choices = this.choices(), full = k => (this.up[k] || 0) >= this.maxOf(k);
    if (choices.every(([k]) => full(k))) this.picks = 0;
    this.canRestart = this.picks === 0 && !this.ready;
    const name = (k, n) => (k === 'gun' || k === 'saber' ? weaponName(k, n) : n ? '+' + n : 'no upgrades');
    const rows = choices.map(([k, label], i) => i + 1 + ': ' + label + '  ' + name(k, this.up[k] || 0) + (full(k) ? ' (best)' : this.picks ? ' > ' + name(k, (this.up[k] || 0) + 1) : '')).join('\n');
    showMsg('<b>' + (last ? 'YOU BOTH WIN' : 'LEVEL ' + (this.levelNo + 1) + ' CLEAR') + '</b>\nTeam time ' + Board.time(this.playTime) + '\nYou went down ' + this.deaths + (this.deaths === 1 ? ' time' : ' times') + (last ? '\n\nPart ' + (this.part + 1) + ' finished together!\nPress Enter for the title screen'
      : '\n\n' + (this.picks ? 'Choose ' + this.picks + ' weapon upgrade' + (this.picks > 1 ? 's' : '') + ':' : 'Your weapons:') + '\n' + rows + '\n\n' + (this.picks ? 'Press a number' : this.ready ? 'Waiting for your friend...' : 'Next: ' + LEVELS[this.levelNo + 1].name + '\nPress Enter to continue')));
  },

  // Enter after a level. The next one starts when both are ready
  goOn() {
    if (this.lastLevel()) { if (this.net) { this.net = null; Team.close(); } return void this.scene.restart({}); }
    if (!this.net) return void this.scene.restart({ level: this.levelNo + 1, go: true, team: { mode: this.mode }, up: this.up, deaths: this.deaths, playTime: this.playTime, splits: this.splits, starts: this.starts });
    this.ready = true; this.net.send('ready'); this.showTeamClear(); this.nextTogether();
  },
  nextTogether() { if (this.net && this.net.host && this.ready && this.mateReady) this.net.start(this.levelNo + 1, this.mode, false); },

  // ---------- The friend left ----------
  mateGone() { this.mate.setVisible(false); this.mateSlash.setVisible(false); this.mateShots.clear(true, true); $('mate').hidden = true; },
  mateLeft() {
    const wasGuest = this.guest();
    this.net = null; this.clockGap = 0; this.mateGone();
    if (this.teamMenu) { this.teamMenu = false; showMsg(''); }
    if (this.state === 'win') { if (this.ready) { this.ready = false; this.showTeamClear(); } return; }
    if (this.clockOn && (wasGuest || this.state === 'down')) this.respawn(); // this computer takes over the enemies, from the last checkpoint
    this.toast('YOUR FRIEND LEFT\nYou can go on alone', 4000);
  },

  // ---------- Drawing ----------
  drawMate() {
    const m = this.mate, g = this.blade, bars = this.bars, cam = this.cameras.main;
    $('mate').hidden = !this.net;
    if (!this.net) return;
    const face = m.flipX ? -1 : 1, crouch = m.flags & 4 ? 7 : 0, up = m.doing === 'play', now = this.now;
    if (this.mateSlash.visible) this.mateSlash.setPosition(m.x + (m.combo === 2 ? 0 : (this.mateSlash.flipX ? -1 : 1) * m.reach * 0.5), m.y - 2);
    if (up && m.flags & 1) { const x = m.x - face * 8, y = m.y + 8, long = 12 + m.jetLevel * 3 + Math.random() * 9; g.fillStyle([0xff7a2f, 0xff7a2f, 0xff4a3c, 0xa040ff, 0x30c8e8][m.jetLevel] || 0xff7a2f, 0.9).fillTriangle(x - 5, y, x + 5, y, x, y + long); }
    if (up && m.hook) g.lineStyle(3, 0x0a1a2a).lineBetween(m.x + face * 4, m.y - 6, m.hook[0], m.hook[1]).lineStyle(1.4, 0xe8dfc0).lineBetween(m.x + face * 4, m.y - 6, m.hook[0], m.hook[1]);
    if (up && m.thrown) this.drawBoomerang(g, m.thrown[0], m.thrown[1], now / 45, m.color);
    else if (up && m.hold === 'boomerang') this.drawBoomerang(g, m.x + face * 12, m.y + crouch, face < 0 ? 2.6 : -1.4, m.color, 8);
    if (m.doing !== 'down' && m.hold === 'saber') {
      const s = m.swing;
      let angle = m.flags & 2 ? 2.9 : -0.9;
      if (s) angle = Phaser.Math.Linear(-2.2, s.spin ? 4 : 0.7, Math.min(1, (now - s.start) / 110)) * (m.combo === 1 ? -1 : 1) + (m.combo === 1 ? -0.9 : 0);
      this.drawSaber(g, m.x + face * 10, m.y + crouch, face, angle, m.reach * 0.55, m.color, m.alpha);
    }
    // A bar over your friend, and an arrow when they are off screen
    const bar = (x, y, part, color) => bars.fillStyle(0x000000, 0.8).fillRect(x - 14, y - 1, 28, 4).fillStyle(color).fillRect(x - 13, y, 26 * Phaser.Math.Clamp(part, 0, 1), 2);
    if (up) { bar(m.x, m.y - 24, m.hp / m.most, 0xffb347); bars.fillStyle(0xffb347).fillTriangle(m.x - 4, m.y - 33, m.x + 4, m.y - 33, m.x, m.y - 28); }
    else if (m.doing === 'down') {
      bar(m.x, m.y - 14, this.reviving / TEAM.revive, 0x5fe08a);
      if (Math.floor(now / 300) % 2) bars.fillStyle(0xff5a3c).fillRect(m.x - 2, m.y - 34, 4, 14).fillRect(m.x - 7, m.y - 29, 14, 4);
    }
    if (this.state === 'play' || this.state === 'down') {
      const x = Phaser.Math.Clamp(m.x, cam.scrollX + 12, cam.scrollX + VIEW_W - 12), y = Phaser.Math.Clamp(m.y, cam.scrollY + 70, cam.scrollY + VIEW_H - 12);
      if (Math.abs(x - m.x) > 20 || Math.abs(y - m.y) > 40) { const a = Math.atan2(m.y - y, m.x - x), at = (q, far) => [x + Math.cos(q) * far, y + Math.sin(q) * far]; bars.fillStyle(up ? 0xffb347 : 0xff5a3c).fillTriangle(...at(a, 9), ...at(a + 2.4, 7), ...at(a - 2.4, 7)); }
    }
    $('mate').textContent = 'FRIEND ' + (this.net.away ? 'IS AWAY' : up ? Math.round(m.hp) + ' / ' + m.most : m.doing === 'down' ? 'IS DOWN! Stand next to them' : '') + '  ' + Math.round(this.net.rtt) + ' ms';
  },
};
