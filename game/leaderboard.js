// ---------- Leaderboard: fastest runs through the whole game, and fastest times for each level ----------
// Paste the address of your Firebase Realtime Database here, for example 'https://my-game-default-rtdb.firebaseio.com'.
// While it is empty, only the times from this computer are shown. The database's rules are in leaderboard-rules.json.
const LEADERBOARD_URL = 'https://derelict-d1d77-default-rtdb.firebaseio.com';

const Board = (() => {
  const base = LEADERBOARD_URL.trim().replace(/\/+$/, ''), box = document.getElementById('board');
  const load = (key, other) => { try { return JSON.parse(localStorage.getItem('derelict-' + key)) ?? other; } catch { return other; } };
  const save = (key, value) => { try { localStorage.setItem('derelict-' + key, JSON.stringify(value)); } catch { /* storage is off */ } };
  const time = ms => { const t = Math.floor(ms / 10); return Math.floor(t / 6000) + ':' + String(Math.floor(t / 100) % 60).padStart(2, '0') + '.' + String(t % 100).padStart(2, '0'); };
  const label = (name, mode) => name + (mode && mode !== 'normal' ? ' (' + mode + ')' : '');
  let opened = 0, onClose = null, shown = 0;

  const call = async (path, options = {}) => {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 10000);
    try {
      const r = await fetch(base + path, { ...options, signal: stop.signal });
      if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
      return await r.json();
    } finally { clearTimeout(timer); }
  };

  const list = level => (level ? '/levels/' + level : '/scores'); // level: 1 to 6, or 0 for the whole game
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

  // Runs that could not be sent wait on this computer and are tried again later. Each run has its own id, so it is never saved twice.
  let sending = null;
  const send = () => {
    if (!sending) { sending = sendAll(); sending.catch(() => {}).then(() => { sending = null; }); }
    return sending;
  };
  const sendAll = async () => {
    let failed = null;
    for (const run of base ? load('unsent', []) : []) {
      const path = list(run.level) + '/' + run.id + '.json', body = { name: run.name, ms: run.ms, at: { '.sv': 'timestamp' } };
      if (!run.level) body.deaths = run.deaths;
      if (run.mode) body.mode = run.mode; // easy or hard
      try { await call(path, { method: 'PUT', body: JSON.stringify(body) }); }
      catch (e) {
        if (!e.status) throw e; // offline: no use trying the others
        if (!await call(path).catch(() => null)) { failed = e; continue; } // it may have arrived the first time
      }
      save('unsent', load('unsent', []).filter(r => r.id !== run.id));
    }
    if (failed) throw failed;
  };

  // The best run of every player, fastest first
  const ranking = runs => {
    const best = new Map();
    runs.filter(r => r && typeof r.name === 'string' && r.ms > 0).sort((a, b) => a.ms - b.ms).forEach(r => { const k = r.name.toLowerCase(); if (!best.has(k)) best.set(k, r); });
    return [...best.values()];
  };

  const el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
  const table = (runs, name) => {
    const t = el('table', ''), mine = r => name && r.name.toLowerCase() === name.toLowerCase();
    const row = (r, i) => { const tr = el('tr', '', mine(r) ? 'me' : ''); tr.append(el('td', i + 1 + '.'), el('td', label(r.name, r.mode === 'easy' || r.mode === 'hard' ? r.mode : '')), el('td', time(r.ms))); if (r.deaths !== undefined) tr.append(el('td', r.deaths + (r.deaths === 1 ? ' death' : ' deaths'))); return tr; };
    runs.slice(0, 10).forEach((r, i) => t.append(row(r, i)));
    const at = runs.findIndex(mine);
    if (at > 9) t.append(row(runs[at], at)); // your own place, if it is below the top ten
    return t;
  };

  // ---------- Single levels ----------
  // The fastest time for each level on this computer, as { ms, mode, sent }. Levels played in a full run count too.
  const levelBests = () => {
    const kept = load('levels', null);
    if (kept) return kept;
    const { splits = [] } = load('best', null) || {}; // from before levels had their own times
    return LEVELS.map((_, i) => (splits[i] ? { ms: Math.round(splits[i] - (splits[i - 1] || 0)) } : null));
  };
  const queueLevels = () => { // lines up level bests that are not online yet, once there is a nickname to put on them
    const name = load('name', ''), bests = levelBests();
    if (!name) return;
    bests.forEach((b, i) => {
      if (!b || b.sent) return;
      b.sent = true;
      save('unsent', [...load('unsent', []).filter(r => r.level !== i + 1), { id: newId(), level: i + 1, name, ms: b.ms, mode: b.mode }]);
    });
    save('levels', bests);
  };
  // Returns the time to beat, if there was one
  function levelDone(level, ms, mode) {
    const bests = levelBests(), old = bests[level];
    ms = Math.round(ms);
    if (!old || ms < old.ms) { bests[level] = { ms, mode }; save('levels', bests); queueLevels(); send().catch(() => {}); }
    return old ? old.ms : null;
  }

  // What to start a single level with: what the player had there in their fastest run.
  // Runs from before this was remembered give null.
  const loadout = level => { const best = load('loadouts', null); return best && best.ups[level] || null; };

  async function show(closed, level = 0) {
    const turn = ++opened, name = load('name', '');
    onClose = closed || null; shown = level; box.hidden = false;
    const draw = (runs, note) => turn === opened && box.replaceChildren(el('b', level ? 'LEVEL ' + level + ': ' + LEVELS[level - 1].name : 'FASTEST RUNS'), runs.length ? table(runs, name) : el('p', note ? '' : level ? 'No times yet. Be the first!' : 'No times yet. Finish all six levels to be the first!'), el('p', note), el('p', 'Left / Right: ' + (level ? 'other levels and whole game' : 'single levels') + ', Enter: close'));
    const mine = level && levelBests()[level - 1], local = level ? (mine ? [{ name: name || 'You', ms: mine.ms, mode: mine.mode }] : []) : ranking(load('runs', []));
    if (!base) return draw(local, 'Times from this computer. The online leaderboard is not set up yet.');
    draw([], 'Loading...');
    queueLevels();
    try { await send(); await send(); } catch { /* shown below */ } // twice: the first may have begun before this run was added
    const unsent = load('unsent', []).some(r => (r.level || 0) === level);
    try { draw(ranking(Object.values(await call(list(level) + '.json?orderBy=%22ms%22&limitToFirst=500') || {})), unsent ? 'Your last time could not be sent yet. It will be tried again.' : ''); }
    catch { draw(local, 'Could not reach the online leaderboard. These are the times from this computer.'); }
  }

  function close() { opened++; box.hidden = true; const f = onClose; onClose = null; if (f) f(); }

  // After the last boss: ask for a nickname, save the run, then show the ranking
  function finish(run, done) {
    const turn = ++opened, old = load('best', null), input = el('input', '');
    if (!old || run.ms < old.ms) save('best', { ms: run.ms, splits: run.splits });
    const kept = load('loadouts', null);
    if (!kept || run.ms < kept.ms) save('loadouts', { ms: run.ms, ups: run.ups });
    input.maxLength = 12; input.value = load('name', ''); input.placeholder = 'nickname'; input.autocomplete = 'off'; input.setAttribute('aria-label', 'Nickname');
    const submit = () => {
      const name = input.value.trim();
      if (turn !== opened || !name) return input.focus();
      const entry = { id: newId(), name, ms: Math.round(run.ms), deaths: run.deaths, mode: run.mode };
      save('name', name); save('runs', [...load('runs', []), entry].sort((a, b) => a.ms - b.ms).slice(0, 50)); save('unsent', [...load('unsent', []), entry].slice(-40));
      show(done);
    };
    input.addEventListener('keydown', e => { // typing must not move the player or mute the music
      e.stopPropagation();
      if (e.repeat) return;
      if (e.key === 'Enter') submit(); else if (e.key === 'Escape') show(done);
    });
    box.hidden = false;
    box.replaceChildren(el('b', 'YOU WIN'), el('p', (run.note || 'Your time: ' + time(run.ms)) + '\nDeaths: ' + run.deaths + (!old ? '' : run.ms < old.ms ? '\nNEW BEST! ' + time(old.ms - run.ms) + ' faster' : '\nYour best: ' + time(old.ms))),
      el('p', 'Nickname for the leaderboard (everyone can see it):'), input, el('p', 'Enter: save, Esc: skip'));
    input.focus();
  }

  // Runs before the game sees the key, so closing the list does not also start or unpause the game
  window.addEventListener('keydown', e => {
    if (box.hidden || e.target.tagName === 'INPUT') return;
    e.stopImmediatePropagation();
    const turn = { ArrowRight: 1, ArrowLeft: -1 }[e.key], pages = LEVELS.length + 1;
    if (turn) return void show(onClose, (shown + turn + pages) % pages);
    if (!e.repeat && ['Enter', 'Escape', 'l', 'L'].includes(e.key)) close();
  }, true);

  send().catch(() => {}); // anything left from last time
  return { load, save, show, finish, time, best: () => load('best', null), levelBests, levelDone, loadout };
})();
