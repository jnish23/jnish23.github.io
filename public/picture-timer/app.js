{
const VERSION = '1798007416';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const PRESETS = [30, 60, 120, 180, 300, 600, 900, 1200, 1800], KEY = 'picture-timer';

/* ---------- settings ---------- */
const set = { secs: 300, pic: 'steam', mode: 'pie', num: true, tick: false, color: 'traffic', chime: true };
try { Object.assign(set, JSON.parse(localStorage.getItem(KEY) || '{}')) } catch { }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(set)) } catch { } };

/* ---------- your own pictures: kept in the page's own storage, or in this browser if that isn't available ---------- */
let mine = [], store = null;
const idb = () => new Promise((ok, no) => { const r = indexedDB.open(KEY, 1); r.onupgradeneeded = () => r.result.createObjectStore('pics', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) });
const localStore = async () => {
  const d = await idb(), ask = (m, f) => new Promise((ok, no) => { const r = f(d.transaction('pics', m).objectStore('pics')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) });
  const load = async () => { mine = (await ask('readonly', s => s.getAll())).map(p => ({ ...p, url: URL.createObjectURL(p.blob) })); drawGallery() };
  await load();
  return { async save(p, blob) { const { url, ...rest } = p; if (blob) rest.blob = blob; navigator.storage?.persist?.().catch(() => { }); await ask('readwrite', s => s.put(rest)); await load() }, async remove(p) { await ask('readwrite', s => s.delete(p.id)); await load() } };
};
const cloudStore = async () => {
  const [db, assets] = await Promise.all([claude.use('db'), claude.use('assets')]);
  if (!db || !assets) return null;
  db.collection('pics').onSnapshot(q => { mine = q.docs.map(d => ({ ...d.data(), id: d.id, url: '/_blob/' + encodeURIComponent(d.data().asset) })); drawGallery() }, () => { $('note').textContent = "Your own pictures couldn't be loaded. Reopen the page to try again." });
  return {
    async save(p, blob) { const row = { name: p.name, sound: p.sound, clip: p.clip || '', asset: p.asset || '', made: p.made }; if (blob) row.asset = (await assets.upload(blob)).id; await db.doc('pics/' + p.id).set(row) },
    async remove(p) { await db.doc('pics/' + p.id).delete(); await assets.delete(p.asset).catch(() => { }) }
  };
};
const ready = (async () => { if (window.claude?.use) store = await cloudStore().catch(() => null); if (!store) store = await localStore().catch(() => null) })();

/* ---------- pictures ---------- */
const all = () => [...SCENES, ...mine];
const find = id => all().find(p => p.id === id) || SCENES[0];
const art = p => p.art ? svg(p.art) : `<img alt="" src="${esc(p.url)}">`;
const card = (id, name, inner, cls = '', extra = '') => `<div class="pic"><button data-pic="${esc(id)}" aria-pressed="${set.pic === id}"><div class="a ${cls}">${inner}</div><span>${esc(name)}</span></button>${extra}</div>`;
function drawGallery() {
  const byDate = [...mine].sort((a, b) => a.made - b.made);
  let h = `<section><h2>Your pictures</h2><div class="grid">${card('?', 'Surprise me', '?', 'q')}${byDate.map(p => card(p.id, p.name || 'My picture', art(p), '', `<button class="edit" data-edit="${esc(p.id)}">Edit</button>`)).join('')}${card('+', 'Add a photo', '+', 'plus')}</div></section>`;
  for (const g of new Set(SCENES.map(s => s.group))) h += `<section><h2>${g}</h2><div class="grid">${SCENES.filter(s => s.group === g).map(s => card(s.id, s.name, art(s))).join('')}</div></section>`;
  $('gallery').innerHTML = h; $('jump').innerHTML = [...document.querySelectorAll('#gallery h2')].map((x, i) => `<button data-jump="${i}">${x.textContent}</button>`).join(''); drawSetup();
}

/* ---------- the cover that goes away ---------- */
const TILE = ['#e63b2b', '#2f6fde', '#12a59a', '#f28c1c', '#7d4fc4'], N = 5;
const HUE = { green: '#2fa84f', yellow: '#ffd21f', red: '#e63b2b', orange: '#f57f17', blue: '#2f6fde', purple: '#7d4fc4', pink: '#ec5f9b', teal: '#12a59a' };
const RAINBOW = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];
// Each choice: its name, and the colors the circle goes through in equal parts of the time
const COLORS = {
  traffic: ['Green, yellow, red', () => ['green', 'yellow', 'red']],
  rainbow: ['Rainbow', () => RAINBOW],
  wheel: ['Color wheel', () => RAINBOW],
  surprise: ['Surprise colors', () => { const k = Object.keys(HUE); for (let i = k.length - 1; i; i--) { const j = Math.floor(Math.random() * (i + 1));[k[i], k[j]] = [k[j], k[i]] } return k.slice(0, 4 + Math.floor(Math.random() * 3)) }],
  red: ['Just red', () => ['red']]
};
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const slice = (a, b, r = 300) => { const p = d => `${200 + r * Math.sin(d * 2 * Math.PI)} ${200 - r * Math.cos(d * 2 * Math.PI)}`; return `M200 200L${p(a)}A${r} ${r} 0 ${b - a > .5 ? 1 : 0} 1 ${p(b)}z` };
function cover(el, mode, order, colors = ['red'], wheel = false, changed) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 400 400');
  if (mode === 'tiles') s.innerHTML = order.map((_, i) => `<rect class="tile" x="${i % N * 80 - .5}" y="${Math.floor(i / N) * 80 - .5}" width="81" height="81" fill="${TILE[(i + Math.floor(i / N) * 2) % 5]}"/>`).join('');
  else s.innerHTML = `<clipPath id="w${el.id}"><path/></clipPath><g clip-path="url(#w${el.id})"><path class="base" d="M0 0h400v400H0z"/><g style="transform-origin:200px 200px" class="splash"><circle cx="200" cy="200" r="300"/></g>${wheel ? colors.map((c, i) => `<path fill="${HUE[c]}" stroke="${HUE[c]}" d="${slice(i / colors.length, (i + 1) / colors.length)}"/>`).join('') : ''}<g class="ticks" stroke-width="7" stroke-linecap="round">${Array.from({ length: 12 }, (_, i) => `<path d="M200 22v${i % 3 ? 16 : 32}" transform="rotate(${i * 30} 200 200)"/>`).join('')}</g></g><g class="hand" stroke-linecap="round"><path stroke="#232846" stroke-width="15" d="M200 200V12"/><path stroke="#fff" stroke-width="8" d="M200 200V12"/></g><circle cx="200" cy="200" r="15" fill="#fff" stroke="#232846" stroke-width="4"/>`;
  el.append(s);
  const wedge = s.querySelector('clipPath path'), hand = s.querySelector('.hand'), tiles = [...s.querySelectorAll('.tile')];
  const base = s.querySelector('.base'), splash = s.querySelector('.splash'), ticks = s.querySelector('.ticks'); let now = -1;
  const turn = i => {
    const was = now; now = i; const c = HUE[colors[i]];
    base.setAttribute('fill', HUE[colors[was < 0 ? i : was]]); splash.setAttribute('fill', c); ticks.setAttribute('stroke', wheel || colors[i] !== 'yellow' ? '#ffffff90' : '#a8740099');
    if (was >= 0 && !calm()) { if (!wheel) splash.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 700, easing: 'ease-out' }); el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.05) rotate(1.5deg)' }, { transform: 'scale(.99) rotate(-1deg)' }, { transform: 'scale(1)' }], 600) }
    changed?.(colors[i], i, was < 0);
  };
  return f => {
    if (mode === 'tiles') { const gone = Math.min(order.length, Math.floor(f * order.length + 1e-6)); order.forEach((t, i) => tiles[t].classList.toggle('off', i < gone)); return }
    if (f >= 1) { s.style.display = 'none'; return }
    const i = Math.min(colors.length - 1, Math.floor(Math.max(0, f) * colors.length + 1e-6)); if (i !== now) turn(i);
    const a = f * 2 * Math.PI, x = 200 + 300 * Math.sin(a), y = 200 - 300 * Math.cos(a);
    wedge.setAttribute('d', f <= 0 ? 'M-9 -9h418v418H-9z' : `M200 200L${x} ${y}A300 300 0 ${f < .5 ? 1 : 0} 1 200 -100z`);
    hand.setAttribute('transform', `rotate(${f * 360} 200 200)`);
  };
}
const shuffle = () => { const a = Array.from({ length: N * N }, (_, i) => i); for (let i = a.length - 1; i; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
const demo = [12, 3, 21, 8, 15, 0, 19, 6, 24, 10, 17, 1, 14, 22, 5, 9, 18, 2, 11, 20, 4, 23, 7, 16, 13];

function drawSetup() {
  $('len').textContent = fmt(set.secs);
  $('chips').innerHTML = PRESETS.map(s => `<button data-secs="${s}" aria-pressed="${set.secs === s}">${s < 60 ? s + ' sec' : s / 60 + ' min'}</button>`).join('');
  $('mPie').setAttribute('aria-pressed', set.mode === 'pie'); $('mTiles').setAttribute('aria-pressed', set.mode === 'tiles');
  $('oNum').setAttribute('aria-pressed', set.num); $('oTick').setAttribute('aria-pressed', set.tick);
  document.querySelectorAll('[data-pic]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pic === set.pic));
  const hidden = set.pic === '?';
  $('preview').innerHTML = hidden ? '' : art(find(set.pic));
  const pick = COLORS[set.color] || COLORS.traffic;
  cover($('preview'), set.mode, demo, set.color === 'surprise' ? ['pink'] : pick[1](), set.color === 'wheel')(hidden ? 0 : .3);
  $('colors').hidden = $('oChime').hidden = set.mode === 'tiles'; $('oChime').setAttribute('aria-pressed', set.chime);
  $('colors').innerHTML = Object.entries(COLORS).map(([k, v]) => { const c = k === 'surprise' ? ['pink', 'teal', 'orange', 'purple'] : v[1](), n = c.length; return `<button data-color="${k}" aria-pressed="${set.color === k}"><i style="background:conic-gradient(${c.map((h, i) => `${HUE[h]} ${i / n * 100}% ${(i + 1) / n * 100}%`).join()})"></i>${v[0]}</button>` }).join('');
}

/* ---------- sound ---------- */
let ctx, out, live = [];
function audio() {
  if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createDynamicsCompressor(); out.connect(ctx.destination) }
  if (ctx.state !== 'running') ctx.resume(); return ctx;
}
const hush = () => { live.forEach(g => { g.gain.setTargetAtTime(0, ctx.currentTime, .02); setTimeout(() => g.disconnect(), 200) }); live = [] };
// Own audio is stored small: 16,000 samples a second, one byte each
const RATE = 16000, MAX = 6;
const pack = f => { let s = ''; for (const x of f) s += String.fromCharCode(Math.round((Math.sign(x) * Math.log(1 + 255 * Math.min(1, Math.abs(x))) / Math.log(256) + 1) * 127.5)); return btoa(s) };
const unpack = b => { const s = atob(b), f = new Float32Array(s.length); for (let i = 0; i < s.length; i++) { const y = s.charCodeAt(i) / 127.5 - 1; f[i] = Math.sign(y) * (256 ** Math.abs(y) - 1) / 255 } return f };
async function readClip(file) {
  const b = await audio().decodeAudioData(await file.arrayBuffer()), len = Math.min(MAX, b.duration), o = new OfflineAudioContext(1, Math.ceil(len * RATE), RATE), s = o.createBufferSource();
  s.buffer = b; s.connect(o.destination); s.start(); const f = (await o.startRendering()).getChannelData(0);
  let top = 0; for (const x of f) top = Math.max(top, Math.abs(x)); if (top) for (let i = 0; i < f.length; i++) f[i] *= .9 / top; return pack(f);
}
function play(p) {
  audio(); hush(); const g = ctx.createGain(); g.connect(out); live.push(g); const t = ctx.currentTime + .06;
  if (p.sound === 'own' && p.clip) { const f = unpack(p.clip), b = ctx.createBuffer(1, f.length, RATE), s = ctx.createBufferSource(); b.copyToChannel(f, 0); s.buffer = b; s.connect(g); s.start(t); return }
  SOUNDS.load(ctx, p.sound).then(b => { if (!live.includes(g)) return; const s = ctx.createBufferSource(); s.buffer = b; s.connect(g); s.start() })
    .catch(() => { if (live.includes(g)) [523, 659, 784].forEach((f, i) => SOUNDS.kit(ctx, g).bell(ctx.currentTime + .05 + i * .18, f)) });
}
const chime = i => { if (!ctx) return; const k = SOUNDS.kit(ctx, out), f = [523, 587, 659, 784, 880, 1047][i % 6], t = ctx.currentTime + .02; k.bell(t, f, .13, .8); k.bell(t + .13, f * 1.5, .13, 1) };
const click = hi => { if (ctx) SOUNDS.kit(ctx, out).tone(ctx.currentTime + .01, .04, hi ? 1500 : 1100, .09) };

/* ---------- keep the screen on ---------- */
let lock;
async function awake() {
  $('hint').textContent = '';
  try { lock = await navigator.wakeLock.request('screen'); return } catch { }
  try { const v = $('awake'); if (!v.src) v.src = 'awake.webm'; await v.play() } catch { }
  $('hint').textContent = 'If the screen goes dark during long timers, raise the screen timeout in your device settings.';
}
const sleepy = () => { lock?.release().catch(() => { }); lock = null; $('awake').pause() };

/* ---------- running ---------- */
let run = null, paint, raf, shown;
const left = () => run.pausedAt != null ? run.pausedAt : Math.max(0, run.end - Date.now());
function open(r) {
  run = r; shown = null; $('setup').hidden = true; $('run').hidden = false; $('stage').className = 'stage';
  $('stage').innerHTML = art(find(run.pic)); $('run').style.removeProperty('--c'); $('run').classList.toggle('tint', run.mode === 'pie');
  paint = cover($('stage'), run.mode, run.order, run.colors, run.wheel, (c, i, first) => { $('run').style.setProperty('--c', HUE[c]); if (!first && set.chime) chime(i) });
  $('busy').hidden = false; $('after').hidden = true; $('clock').hidden = !set.num; $('names').hidden = true; label(); frame();
}
function start(pic) {
  audio(); let id = set.pic; if (id === '?') { const a = all().filter(p => p.id !== run?.pic); id = a[Math.floor(Math.random() * a.length)].id }
  const total = set.secs * 1000; open({ pic: pic || id, total, end: Date.now() + total, mode: set.mode, colors: (COLORS[set.color] || COLORS.traffic)[1](), wheel: set.color === 'wheel', order: shuffle(), pausedAt: null });
  if (matchMedia('(pointer:coarse)').matches && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => { });
  const s = find(run.pic).sound; if (s !== 'own') SOUNDS.load(ctx, s).catch(() => { });
  awake();
}
const label = () => { $('pause').textContent = run.pausedAt != null ? 'Tap to carry on' : 'Hold to pause' };
function frame() {
  cancelAnimationFrame(raf); if (!run || run.done) return;
  const ms = left(); paint(1 - ms / run.total);
  const s = Math.ceil(ms / 1000); if (s !== shown) { if (shown != null && set.tick && s) click(s % 2); shown = s; $('clock').textContent = fmt(s) }
  if (ms <= 0) return finish();
  if (run.pausedAt == null) raf = requestAnimationFrame(frame);
}
setInterval(() => { if (run && !run.done && run.pausedAt == null) frame() }, 500); // still ends on time if the screen isn't being redrawn
function finish() {
  run.done = true; paint(1); const p = find(run.pic); $('stage').classList.add('done'); play(p); $('hint').textContent = 'Tap the picture to hear it again.';
  $('clock').hidden = false; $('clock').textContent = p.name || 'All done!'; $('names').hidden = !p.ja; $('names').children[0].textContent = p.ja || ''; $('names').children[1].textContent = p.zh || ''; $('busy').hidden = true; $('after').hidden = false; sleepy();
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) for (let i = 0; i < 36; i++) { const c = document.createElement('i'); c.className = 'conf'; c.style.cssText = `left:${Math.random() * 100}%;background:${TILE[i % 5]};--x:${Math.random() * 120 - 60}px;animation-delay:${Math.random() * .9}s`; $('run').append(c); setTimeout(() => c.remove(), 4300) }
}
function close() { cancelAnimationFrame(raf); run = null; if (ctx) hush(); sleepy(); document.querySelectorAll('.conf').forEach(c => c.remove()); $('run').hidden = true; $('setup').hidden = false; if (document.fullscreenElement) document.exitFullscreen().catch(() => { }) }
function togglePause() { if (!run || run.done) return; if (run.pausedAt != null) { run.end = Date.now() + run.pausedAt; run.pausedAt = null; awake() } else { run.pausedAt = left(); sleepy() } label(); frame() }
// Small hands poke things, so pausing and stopping need a press of 0.8 seconds
function hold(b, fn, quick) {
  let t; const off = () => { clearTimeout(t); b.classList.remove('on') };
  b.onpointerdown = e => { if (quick?.()) return; off(); b.classList.add('on'); t = setTimeout(() => { off(); b.dataset.just = 1; setTimeout(() => delete b.dataset.just, 700); fn() }, 800) };
  b.onpointerup = b.onpointerleave = b.onpointercancel = off; b.oncontextmenu = e => e.preventDefault();
  b.onclick = e => { if (b.dataset.just) return; if (quick?.() || e.detail === 0) fn() };
}
hold($('pause'), togglePause, () => run?.pausedAt != null); hold($('stop'), close);
$('again').onclick = () => { hush(); start(set.pic === '?' ? undefined : run.pic) }; $('home').onclick = close; $('go').onclick = () => start();
$('stage').onclick = () => { if (run?.done) play(find(run.pic)) };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && run && !run.done && run.pausedAt == null) { audio(); awake(); frame() } });

/* ---------- setup buttons ---------- */
$('jump').onclick = e => { const b = e.target.closest('[data-jump]'); if (b) document.querySelectorAll('#gallery section')[b.dataset.jump].scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }) };
const change = o => { Object.assign(set, o); keep(); drawSetup() };
// Ten seconds a tap; keep holding to go faster
const step = d => { const s = d > 0 ? Math.floor(set.secs / 10) * 10 + 10 : Math.ceil(set.secs / 10) * 10 - 10; change({ secs: Math.min(5400, Math.max(10, s)) }) };
for (const [b, d] of [[$('less'), -1], [$('more'), 1]]) {
  let t, iv, held; const off = () => { clearTimeout(t); clearInterval(iv) };
  b.onpointerdown = () => { off(); held = false; t = setTimeout(() => { held = true; iv = setInterval(step, 80, d) }, 450) };
  b.onpointerup = b.onpointerleave = b.onpointercancel = off; b.oncontextmenu = e => e.preventDefault();
  b.onclick = e => { if (!held || e.detail === 0) step(d); held = false };
}
$('chips').onclick = e => { const b = e.target.closest('[data-secs]'); if (b) change({ secs: +b.dataset.secs }) };
$('mPie').onclick = () => change({ mode: 'pie' }); $('mTiles').onclick = () => change({ mode: 'tiles' });
$('colors').onclick = e => { const b = e.target.closest('[data-color]'); if (b) change({ color: b.dataset.color }) };
$('oChime').onclick = () => { audio(); change({ chime: !set.chime }); if (set.chime) chime(1) };
$('oNum').onclick = () => change({ num: !set.num }); $('oTick').onclick = () => { audio(); change({ tick: !set.tick }); if (set.tick) click() };
$('gallery').onclick = e => {
  const ed = e.target.closest('[data-edit]'), b = e.target.closest('[data-pic]');
  if (ed) return edit(find(ed.dataset.edit)); if (!b) return;
  if (b.dataset.pic === '+') return $('photo').click();
  change({ pic: b.dataset.pic }); if (b.dataset.pic !== '?') play(find(b.dataset.pic));
};

/* ---------- add and edit ---------- */
let cur, bmp, view, sure, drag;
const cv = $('crop'), g2 = cv.getContext('2d'), sel = $('sound');
function drawCrop() {
  const k = Math.max(1000 / bmp.width, 1000 / bmp.height) * view.z, w = bmp.width * k, h = bmp.height * k;
  view.x = Math.min(0, Math.max(1000 - w, view.x)); view.y = Math.min(0, Math.max(1000 - h, view.y)); g2.fillStyle = '#fff'; g2.fillRect(0, 0, 1000, 1000); g2.drawImage(bmp, view.x, view.y, w, h);
}
function openDlg(title, isNew) {
  $('dt').textContent = title; $('cropper').hidden = !isNew; $('del').hidden = isNew; $('del').textContent = 'Delete'; sure = false; $('name').value = cur.name; $('msg').textContent = ''; $('save').disabled = false;
  sel.innerHTML = ['bells', 'laugh', ...Object.keys(SOUNDS.list).filter(k => k !== 'bells' && k !== 'laugh')].map(k => `<option value="${k}">${SOUNDS.list[k]}</option>`).join('') + (cur.clip ? '<option value="own">My own audio</option>' : ''); sel.value = cur.sound; $('dlg').showModal();
}
const edit = p => { cur = { ...p }; bmp = null; openDlg('Edit picture', false) };
$('photo').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; $('note').textContent = '';
  try { bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }) } catch { $('note').textContent = "That photo couldn't be opened here. Try a JPEG or PNG, or a screenshot of it."; $('note').scrollIntoView({ block: 'center' }); return }
  cur = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: '', sound: 'bells', clip: '', made: Date.now() };
  const k = Math.max(1000 / bmp.width, 1000 / bmp.height); view = { z: 1, x: (1000 - bmp.width * k) / 2, y: (1000 - bmp.height * k) / 2 }; $('zoom').value = 1; drawCrop(); openDlg('Add your picture', true);
};
$('zoom').oninput = () => { const z = +$('zoom').value, r = z / view.z; view.x = 500 - (500 - view.x) * r; view.y = 500 - (500 - view.y) * r; view.z = z; drawCrop() };
cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); drag = [e.clientX, e.clientY] };
cv.onpointermove = e => { if (!drag) return; const k = 1000 / cv.clientWidth; view.x += (e.clientX - drag[0]) * k; view.y += (e.clientY - drag[1]) * k; drag = [e.clientX, e.clientY]; drawCrop() };
cv.onpointerup = cv.onpointercancel = () => drag = null;
sel.onchange = () => { cur.sound = sel.value; play(cur) }; $('hear').onclick = () => play({ ...cur, sound: sel.value });
$('pickAudio').onclick = () => $('audio').click();
$('audio').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; $('msg').textContent = 'Reading audio…';
  try { cur.clip = await readClip(f); cur.sound = 'own'; if (!sel.querySelector('[value=own]')) sel.add(new Option('My own audio', 'own')); sel.value = 'own'; $('msg').textContent = `Added. The first ${MAX} seconds are used.`; play(cur) } catch { $('msg').textContent = "That audio file couldn't be read. Try an MP3 or a voice recording." }
};
$('cancel').onclick = () => $('dlg').close(); $('dlg').onclose = () => { if (ctx) hush() };
$('form').onsubmit = async e => {
  e.preventDefault(); cur.name = $('name').value.trim(); cur.sound = sel.value; $('save').disabled = true; $('msg').textContent = 'Saving…';
  try { await ready; if (!store) throw 0; const blob = bmp && await new Promise(r => cv.toBlob(r, 'image/jpeg', .86)); await store.save(cur, blob); set.pic = cur.id; keep(); drawSetup(); $('dlg').close() } catch (x) { $('msg').textContent = x?.message ? "Couldn't save: " + x.message : "Couldn't save on this device."; $('save').disabled = false }
};
$('del').onclick = async () => { if (!sure) { sure = true; $('del').textContent = 'Tap again to delete'; return } try { await store.remove(cur); if (set.pic === cur.id) change({ pic: 'steam' }); $('dlg').close() } catch { $('msg').textContent = "Couldn't delete it. Try again." } };

/* ---------- go ---------- */
// Installed copy: when a newer version is online, load it, but never during a timer or while adding a picture
if (!window.claude && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => { });
  const check = async () => {
    try {
      const v = (await (await fetch('version.txt', { cache: 'no-store' })).text()).trim();
      if (!/^\d+$/.test(v) || v === VERSION || run || $('dlg').open || sessionStorage.getItem('tried') === v) return;
      sessionStorage.setItem('tried', v); location.reload();
    } catch { }
  };
  check(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() });
}
drawGallery();
const boot = d => { if (d?.run && !d.run.done) { open(d.run); awake() } };
window.claude?.hot?.snapshot(() => ({ run }));
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
}
