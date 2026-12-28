// ---------- Leaderboard: fastest runs through the whole game ----------
// Paste the address of your Firebase Realtime Database here, for example 'https://my-game-default-rtdb.firebaseio.com'.
// While it is empty, only the times from this computer are shown. The database's rules are in leaderboard-rules.json.
const LEADERBOARD_URL = 'https://derelict-d1d77-default-rtdb.firebaseio.com';

const Board = (() => {
  const base = LEADERBOARD_URL.trim().replace(/\/+$/, ''), box = document.getElementById('board');
  const load = (key, other) => { try { return JSON.parse(localStorage.getItem('derelict-' + key)) ?? other; } catch { return other; } };
  const save = (key, value) => { try { localStorage.setItem('derelict-' + key, JSON.stringify(value)); } catch { /* storage is off */ } };
  const time = ms => { const t = Math.floor(ms / 10); return Math.floor(t / 6000) + ':' + String(Math.floor(t / 100) % 60).padStart(2, '0') + '.' + String(t % 100).padStart(2, '0'); };
  let opened = 0, onClose = null;

  const call = async (path, options = {}) => {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 10000);
    try {
      const r = await fetch(base + path, { ...options, signal: stop.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { clearTimeout(timer); }
  };

  // Runs that could not be sent wait on this computer and are tried again later. Each run has its own id, so it is never saved twice.
  let sending = null;
  const send = () => {
    if (!sending) { sending = sendAll(); sending.catch(() => {}).then(() => { sending = null; }); }
    return sending;
  };
  const sendAll = async () => {
    for (const run of base ? load('unsent', []) : []) {
      const path = '/scores/' + run.id + '.json';
      try { await call(path, { method: 'PUT', body: JSON.stringify({ name: run.name, ms: run.ms, deaths: run.deaths, at: { '.sv': 'timestamp' } }) }); }
      catch (e) { if (!await call(path)) throw e; } // it may have arrived the first time
      save('unsent', load('unsent', []).filter(r => r.id !== run.id));
    }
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
    const row = (r, i) => { const tr = el('tr', '', mine(r) ? 'me' : ''); tr.append(el('td', i + 1 + '.'), el('td', r.name), el('td', time(r.ms)), el('td', r.deaths + (r.deaths === 1 ? ' death' : ' deaths'))); return tr; };
    runs.slice(0, 10).forEach((r, i) => t.append(row(r, i)));
    const at = runs.findIndex(mine);
    if (at > 9) t.append(row(runs[at], at)); // your own place, if it is below the top ten
    return t;
  };

  async function show(closed) {
    const turn = ++opened, name = load('name', '');
    onClose = closed || null; box.hidden = false;
    const draw = (runs, note) => turn === opened && box.replaceChildren(el('b', 'FASTEST RUNS'), runs.length ? table(runs, name) : el('p', note ? '' : 'No times yet. Finish all six levels to be the first!'), el('p', note), el('p', 'Press Enter to close'));
    const local = ranking(load('runs', []));
    if (!base) return draw(local, 'Times from this computer. The online leaderboard is not set up yet.');
    draw([], 'Loading...');
    try { await send(); await send(); } catch { /* shown below */ } // twice: the first may have begun before this run was added
    const unsent = load('unsent', []).length > 0;
    try { draw(ranking(Object.values(await call('/scores.json?orderBy=%22ms%22&limitToFirst=500') || {})), unsent ? 'Your last time could not be sent yet. It will be tried again.' : ''); }
    catch { draw(local, 'Could not reach the online leaderboard. These are the times from this computer.'); }
  }

  function close() { opened++; box.hidden = true; const f = onClose; onClose = null; if (f) f(); }

  // After the last boss: ask for a nickname, save the run, then show the ranking
  function finish(run, done) {
    const turn = ++opened, old = load('best', null), input = el('input', '');
    if (!old || run.ms < old.ms) save('best', { ms: run.ms, splits: run.splits });
    input.maxLength = 12; input.value = load('name', ''); input.placeholder = 'nickname'; input.autocomplete = 'off'; input.setAttribute('aria-label', 'Nickname');
    const submit = () => {
      const name = input.value.trim();
      if (turn !== opened || !name) return input.focus();
      const entry = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 10), name, ms: Math.round(run.ms), deaths: run.deaths };
      save('name', name); save('runs', [...load('runs', []), entry].sort((a, b) => a.ms - b.ms).slice(0, 50)); save('unsent', [...load('unsent', []), entry].slice(-20));
      show(done);
    };
    input.addEventListener('keydown', e => { // typing must not move the player or mute the music
      e.stopPropagation();
      if (e.repeat) return;
      if (e.key === 'Enter') submit(); else if (e.key === 'Escape') show(done);
    });
    box.hidden = false;
    box.replaceChildren(el('b', 'YOU WIN'), el('p', 'Your time: ' + time(run.ms) + '\nDeaths: ' + run.deaths + (!old ? '' : run.ms < old.ms ? '\nNEW BEST! ' + time(old.ms - run.ms) + ' faster' : '\nYour best: ' + time(old.ms))),
      el('p', 'Nickname for the leaderboard (everyone can see it):'), input, el('p', 'Enter: save, Esc: skip'));
    input.focus();
  }

  // Runs before the game sees the key, so closing the list does not also start or unpause the game
  window.addEventListener('keydown', e => {
    if (box.hidden || e.target.tagName === 'INPUT') return;
    e.stopImmediatePropagation();
    if (!e.repeat && ['Enter', 'Escape', 'l', 'L'].includes(e.key)) close();
  }, true);

  send().catch(() => {}); // anything left from last time
  return { show, finish, time, best: () => load('best', null) };
})();
