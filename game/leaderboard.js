// ---------- Leaderboard: fastest runs through each part, fastest times for each level, and the daily challenge ----------
// Paste the address of your Firebase Realtime Database here, for example 'https://my-game-default-rtdb.firebaseio.com'.
// While it is empty, only the times from this computer are shown. The database's rules are in leaderboard-rules.json.
const LEADERBOARD_URL = 'https://derelict-d1d77-default-rtdb.firebaseio.com';

const Board = (() => {
  const base = LEADERBOARD_URL.trim().replace(/\/+$/, ''), box = document.getElementById('board');
  const load = (key, other) => { try { return JSON.parse(localStorage.getItem('derelict-' + key)) ?? other; } catch { return other; } };
  const save = (key, value) => {
    const put = () => localStorage.setItem('derelict-' + key, JSON.stringify(value));
    try { put(); } catch { // storage is full or off. Ghosts take the most room and matter least, so times are never lost to them
      if (key.startsWith('ghost-')) return;
      try { Object.keys(localStorage).filter(k => k.startsWith('derelict-ghost-')).forEach(k => localStorage.removeItem(k)); put(); } catch { /* storage is off */ }
    }
  };
  const time = ms => { const t = Math.floor(ms / 10); return Math.floor(t / 6000) + ':' + String(Math.floor(t / 100) % 60).padStart(2, '0') + '.' + String(t % 100).padStart(2, '0'); };
  const label = (name, mode) => name + (mode && mode !== 'normal' ? ' (' + mode + ')' : '');
  // Part 2 and the daily challenge were rebuilt before they were ever online. Times from the first version don't count
  if (load('version', 1) < 2) {
    save('unsent', load('unsent', []).filter(r => !r.list && !(r.level > PART_SIZE)));
    if (load('levels', null)) save('levels', load('levels', []).slice(0, PART_SIZE));
    try { Object.keys(localStorage).filter(k => /^derelict-(best2|runs2|loadouts2|best-daily|runs-daily|loadouts-daily|ghost-\w+-([789]|1[0-2]))$/.test(k)).forEach(k => localStorage.removeItem(k)); } catch { /* storage is off */ }
    save('version', 2);
  }
  let opened = 0, onClose = null, shown = 0;

  const call = async (path, options = {}) => {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 10000);
    try {
      const r = await fetch(base + path, { ...options, signal: stop.signal });
      if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
      return await r.json();
    } finally { clearTimeout(timer); }
  };

  // A page of the leaderboard is 0 for part 1, 'part2', 'daily/<date>', or the number of a level
  const list = page => (!page ? '/scores' : typeof page === 'number' ? '/levels/' + page : '/' + page);
  const pageOf = run => run.level || run.list || 0;
  const today = () => 'daily/' + daily().date;
  const pages = () => [0, 'part2', today(), ...LEVELS.map((_, i) => i + 1)];
  const keyFor = page => (!page ? '' : page === 'part2' ? '2' : '-daily'); // where this computer keeps its runs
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
      const path = list(pageOf(run)) + '/' + run.id + '.json', body = { name: run.name, ms: run.ms, at: { '.sv': 'timestamp' } };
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
    if (kept) return LEVELS.map((_, i) => kept[i] || null);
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
  const loadout = level => { const best = load('loadouts' + keyFor(partOf(level) ? 'part2' : 0), null); return best && best.ups[level % PART_SIZE] || null; };

  const title = page => {
    if (typeof page === 'number' && page) return 'LEVEL ' + page + ': ' + LEVELS[page - 1].name;
    return page === 'part2' ? 'PART 2: FASTEST RUNS' : page ? 'DAILY CHALLENGE' : 'PART 1: FASTEST RUNS';
  };

  async function show(closed, page = 0) {
    if (page === 'daily') page = today();
    const turn = ++opened, name = load('name', ''), level = typeof page === 'number' ? page : 0, isDaily = String(page).startsWith('daily/');
    onClose = closed || null; shown = page; box.hidden = false;
    const d = daily(), about = isDaily ? d.level.name + '. ' + d.twist.name + ': ' + d.twist.about : '';
    const empty = level || isDaily ? 'No times yet. Be the first!' : 'No times yet. Finish all six levels to be the first!';
    const draw = (runs, note) => turn === opened && box.replaceChildren(el('b', title(page)), ...(about ? [el('p', about)] : []), runs.length ? table(runs, name) : el('p', note ? '' : empty), el('p', note), el('p', 'Left / Right: other leaderboards, Enter: close'));
    const mine = level && levelBests()[level - 1], local = level ? (mine ? [{ name: name || 'You', ms: mine.ms, mode: mine.mode }] : []) : ranking(load('runs' + keyFor(page), []).filter(r => pageOf(r) === page));
    if (!base) return draw(local, 'Times from this computer. The online leaderboard is not set up yet.');
    draw([], 'Loading...');
    queueLevels();
    try { await send(); await send(); } catch { /* shown below */ } // twice: the first may have begun before this run was added
    const unsent = load('unsent', []).some(r => pageOf(r) === page);
    try { draw(ranking(Object.values(await call(list(page) + '.json?orderBy=%22ms%22&limitToFirst=500') || {})), unsent ? 'Your last time could not be sent yet. It will be tried again.' : ''); }
    catch { draw(local, 'Could not reach the online leaderboard. These are the times from this computer.'); }
  }

  function close() { opened++; box.hidden = true; const f = onClose; onClose = null; if (f) f(); }

  // After the last boss: ask for a nickname, save the run, then show the ranking
  function finish(run, done) {
    const page = run.list || 0, k = keyFor(page), turn = ++opened, input = el('input', '');
    const kept = load('best' + k, null), old = kept && (!kept.date || kept.date === page) ? kept : null; // yesterday's challenge does not count
    if (!old || run.ms < old.ms) save('best' + k, { ms: run.ms, splits: run.splits, date: k === '-daily' ? page : undefined });
    const gear = load('loadouts' + k, null);
    if (run.ups && (!gear || run.ms < gear.ms)) save('loadouts' + k, { ms: run.ms, ups: run.ups });
    input.maxLength = 12; input.value = load('name', ''); input.placeholder = 'nickname'; input.autocomplete = 'off'; input.setAttribute('aria-label', 'Nickname');
    const submit = () => {
      const name = input.value.trim();
      if (turn !== opened || !name) return input.focus();
      const entry = { id: newId(), name, ms: Math.round(run.ms), deaths: run.deaths, mode: run.mode, list: run.list };
      save('name', name); save('runs' + k, [...load('runs' + k, []).filter(r => pageOf(r) === page), entry].sort((a, b) => a.ms - b.ms).slice(0, 50)); save('unsent', [...load('unsent', []), entry].slice(-40));
      show(done, page);
    };
    input.addEventListener('keydown', e => { // typing must not move the player or mute the music
      e.stopPropagation();
      if (e.repeat) return;
      if (e.key === 'Enter') submit(); else if (e.key === 'Escape') show(done, page);
    });
    box.hidden = false;
    box.replaceChildren(el('b', k === '-daily' ? 'CHALLENGE DONE' : 'YOU WIN'), el('p', (run.note || 'Your time: ' + time(run.ms)) + '\nDeaths: ' + run.deaths + (!old ? '' : run.ms < old.ms ? '\nNEW BEST! ' + time(old.ms - run.ms) + ' faster' : '\nYour best: ' + time(old.ms))),
      el('p', 'Nickname for the leaderboard (everyone can see it):'), input, el('p', 'Enter: save, Esc: skip'));
    input.focus();
  }

  // Runs before the game sees the key, so closing the list does not also start or unpause the game
  window.addEventListener('keydown', e => {
    if (box.hidden || e.target.tagName === 'INPUT') return;
    e.stopImmediatePropagation();
    const turn = { ArrowRight: 1, ArrowLeft: -1 }[e.key], all = pages();
    if (turn) return void show(onClose, all[(Math.max(0, all.indexOf(shown)) + turn + all.length) % all.length]);
    if (!e.repeat && ['Enter', 'Escape', 'l', 'L'].includes(e.key)) close();
  }, true);

  send().catch(() => {}); // anything left from last time
  return { load, save, show, finish, time, best: part => load('best' + (part ? '2' : ''), null), dailyBest: date => { const b = load('best-daily', null); return b && b.date === 'daily/' + date ? b.ms : null; }, levelBests, levelDone, loadout };
})();
