/* Spark Run — a CasaPerks rogue-lite side-scroller.
   Plain HTML5 Canvas, no build step. Copy lives in js/content.js. */
(() => {
'use strict';

const C = window.SPARK_CONTENT;
const W = 1280, H = 720;
const COL = {
  rust: '#DE4B2E', cream: '#FFFEF9', navy: '#16333D', deep: '#0F2229', forest: '#354D48',
  forestTop: '#2C443F', bronze: '#A67C2E', bronzeL: '#D2A657', burg: '#602020', muted: '#93A2A6',
  winOff: '#24363A', farB: '#1B3A40', pink: '#EE8FA8', pinkD: '#C86C86', stone: '#DCD7CE',
  ink: '#2B3A40', velvet: '#7A1E2C', grey: '#8C9599', greyD: '#5E6B70', hedge: '#56675F',
  hedgeL: '#647A70', sky: '#9CC3CF', green: '#8FBFA9', peach: '#E3A38F'
};
const FONT = 'Poppins, "Segoe UI", system-ui, sans-serif';

// ---- The emblem, drawn from the CasaPerks Design System paths (logo-full-rust.svg) ----
// Hull: the open-door negative space of the emblem, filled solid. Spark: the cannon, always cream.
const DOOR = new Path2D('M119.2,135.6H50.1l35.1-14.4V61.1L50.1,46.7h69.2V135.6z');
const SPARK = new Path2D('M101.9,71.4c-1.6,14.1-1.1,18.2-12.4,19.8c11,1.9,11.2,6.3,12.4,19.8c1.5-13.6,1.2-17.7,12.4-19.8C103.1,89.6,103.5,85.4,101.9,71.4');
const DOOR_CX = 84.65, DOOR_CY = 91.15, DOOR_H = 88.9;
const SPARK_OFFSET_X = (101.9 - DOOR_CX) / DOOR_H; // spark centre, as a fraction of ship height

const TRIMS = {
  rust:   { hull: COL.rust,    spark: COL.cream, name: 'Rust' },
  cream:  { hull: COL.cream,   spark: COL.navy,  name: 'Cream' },
  bronze: { hull: COL.bronzeL, spark: COL.navy,  name: 'Bronze' }
};

// ---- Params ----
const params = new URLSearchParams(location.search);
const BOOTH = params.has('booth');
const SPEED = Math.max(0.25, Math.min(8, parseFloat(params.get('speed')) || 1));
const DEBUG = params.has('debug');

// ---- Canvas ----
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const vw = window.innerWidth, vh = window.innerHeight;
  const s = Math.min(vw / W, vh / H);
  cv.style.width = Math.floor(W * s) + 'px';
  cv.style.height = Math.floor(H * s) + 'px';
  cv.width = Math.round(W * s * dpr);
  cv.height = Math.round(H * s * dpr);
}
window.addEventListener('resize', resize);
resize();

// ---- Utilities ----
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function fmt(n) { return Math.floor(n).toLocaleString('en-US'); }

function rr(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function fillRR(x, y, w, h, r, c) { rr(x, y, w, h, r); ctx.fillStyle = c; ctx.fill(); }
function strokeRR(x, y, w, h, r, c, lw) { rr(x, y, w, h, r); ctx.strokeStyle = c; ctx.lineWidth = lw || 1.5; ctx.stroke(); }
function text(s, x, y, size, color, weight, align, base) {
  ctx.font = `${weight || 400} ${size}px ${FONT}`;
  ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = base || 'alphabetic';
  ctx.fillText(s, x, y);
}
function wrap(s, maxW, size, weight) {
  ctx.font = `${weight || 400} ${size}px ${FONT}`;
  const words = s.split(' '); const lines = []; let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

// Ship: door hull + spark, centred on (x, y), h = height in px.
function drawShip(x, y, h, trim, alpha) {
  const t = TRIMS[trim] || TRIMS.rust;
  const k = h / DOOR_H;
  ctx.save();
  if (alpha !== undefined) ctx.globalAlpha = alpha;
  ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-DOOR_CX, -DOOR_CY);
  ctx.fillStyle = t.hull; ctx.fill(DOOR);
  ctx.fillStyle = t.spark; ctx.fill(SPARK);
  ctx.restore();
}
// Spark sprite cache: the emblem's four-point spark, pre-rendered per colour.
const sparkCache = {};
function sparkSprite(color) {
  if (sparkCache[color]) return sparkCache[color];
  const c = document.createElement('canvas'); c.width = 48; c.height = 72;
  const g = c.getContext('2d');
  const k = 64 / 39.6;
  g.translate(24, 36); g.scale(k, k); g.translate(-101.9, -91.2);
  g.fillStyle = color; g.fill(SPARK);
  return (sparkCache[color] = c);
}
function drawSpark(x, y, h, color, alpha, rot) {
  const img = sparkSprite(color);
  const w = h * 48 / 72 * (72 / 64), hh = h * 72 / 64;
  ctx.save();
  if (alpha !== undefined) ctx.globalAlpha = alpha;
  ctx.translate(x, y); if (rot) ctx.rotate(rot);
  ctx.drawImage(img, -w / 2, -hh / 2, w, hh);
  ctx.restore();
}
function glow(x, y, r, color, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function doorIcon(x, y, s, on) {
  const c = on ? COL.rust : '#3A4F55'; const k = s / 30;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.strokeStyle = c; ctx.lineWidth = 2.4; rr(0, 0, 22, 30, 3); ctx.stroke();
  ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(2, 2); ctx.lineTo(12, 6); ctx.lineTo(12, 26); ctx.lineTo(2, 28); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ---- Save data (localStorage, guarded) ----
const SAVE_KEY = 'sparkrun.v1';
const DEFAULT_META = {
  recycled: 0, upgrades: { hearts: 0, headstart: 0, secondlook: 0 },
  trims: { rust: true, cream: false, bronze: false }, trim: 'rust',
  bestMonth: 0, bestScore: 0, wins: 0, runs: 0,
  settings: { mode: 'operator', reduced: false, sound: true, autofire: true },
  terms: { peak: false, student: false, bundled: false, short: false }
};
function loadMeta() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return JSON.parse(JSON.stringify(DEFAULT_META));
    const m = JSON.parse(raw);
    const d = JSON.parse(JSON.stringify(DEFAULT_META));
    return Object.assign(d, m, {
      upgrades: Object.assign(d.upgrades, m.upgrades), trims: Object.assign(d.trims, m.trims),
      settings: Object.assign(d.settings, m.settings), terms: Object.assign(d.terms, m.terms)
    });
  } catch (e) { return JSON.parse(JSON.stringify(DEFAULT_META)); }
}
function saveMeta() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(meta)); } catch (e) { /* private mode */ } }
const meta = loadMeta();

// ---- Analytics hook: forwards to PostHog if the page loads it ----
function track(name, props) {
  try { if (window.posthog && window.posthog.capture) window.posthog.capture('sparkrun_' + name, props || {}); } catch (e) {}
  if (DEBUG) console.log('[track]', name, props || {});
}

// ---- Sound: tiny WebAudio blips, created on first input ----
let actx = null;
function audioInit() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } }
function sfx(freq, dur, type, vol, slide) {
  if (!meta.settings.sound || !actx) return;
  try {
    const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
    g.gain.setValueAtTime(vol || 0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch (e) {}
}
const SFX = {
  shot: () => sfx(1400, 0.04, 'triangle', 0.012, 0.6),
  hit: () => sfx(220, 0.08, 'square', 0.02, 0.5),
  kill: () => sfx(660, 0.12, 'triangle', 0.04, 1.6),
  pickup: () => sfx(1320, 0.06, 'sine', 0.025, 1.3),
  hurt: () => sfx(160, 0.3, 'sawtooth', 0.06, 0.4),
  charge: () => sfx(520, 0.25, 'sine', 0.05, 2.2),
  special: () => sfx(300, 0.6, 'triangle', 0.08, 3),
  perk: () => sfx(880, 0.2, 'sine', 0.05, 1.5),
  block: () => sfx(900, 0.03, 'square', 0.01, 0.8)
};

// ======================= Game state =======================
const G = { state: 'title', prev: 'title', t: 0, scroll: 0, enemies: [], bullets: [], ebullets: [], pickups: [],
            parts: [], floats: [], arcs: [], perks: {}, pillarPicks: {}, litFrac: 0.12, month: 1, perkSel: 1 };
const P = { x: 220, y: 360, h: 84, wing: [] };
let UI = [];
let nextId = 1;

// ======================= Perks =======================
const PILLARS = { Marketing: COL.rust, Resident: COL.green, Reputation: COL.sky, Financial: COL.bronzeL };
const PILLAR_LINE = { Marketing: 'We bring them in', Resident: 'We activate them', Reputation: 'They become advocates', Financial: 'The system pays for itself' };
const PERKS = [
  { id: 'lead', pillar: 'Marketing', name: 'Lead Referrals', max: 3, desc: 'Point pickups reach you from 60% farther away.' },
  { id: 'qr', pillar: 'Marketing', name: 'QR Welcome', max: 1, desc: 'Residents you activate are worth double points.' },
  { id: 'open', pillar: 'Marketing', name: 'Open Door', max: 1, desc: 'Sparks pass through hedge walls and half of any shield.' },
  { id: 'powered', pillar: 'Marketing', name: 'Powered by CasaPerks', max: 1, desc: 'A beacon marks the toughest enemy. +25% damage to it.' },
  { id: 'boost', pillar: 'Resident', name: 'Point Boost', max: 2, desc: l => l === 0 ? 'Your charged shot charges 40% faster.' : 'Unlock a ×4 step on your charged shot.' },
  { id: 'multi', pillar: 'Resident', name: 'Boost Multiplier', max: 2, desc: l => l === 0 ? 'Spark Burst spreads to 3 sparks.' : 'Spark Burst spreads to 5 sparks.' },
  { id: 'feed', pillar: 'Resident', name: 'Community Feed', max: 1, desc: 'Each kill arcs a spark to 2 nearby enemies.' },
  { id: 'leader', pillar: 'Resident', name: 'Leaderboard', max: 1, desc: 'Score ×1.5 while you go 20 seconds without a hit.' },
  { id: 'amb', pillar: 'Reputation', name: 'Ambassadors', max: 3, desc: 'Recruit a mini-door wingman that flies beside you and fires.' },
  { id: 'revup', pillar: 'Reputation', name: 'RevUp Reputation', max: 1, desc: 'Five stars orbit your ship, hurt enemies and block speech bubbles.' },
  { id: 'home', pillar: 'Reputation', name: 'Welcome Home', max: 1, desc: 'Once per run, come back from zero Occupancy with 1 heart.' },
  { id: 'recycled', pillar: 'Financial', name: 'Recycled Points', max: 1, desc: 'Your shield recharges 30% faster from the points you collect.' },
  { id: 'convert', pillar: 'Financial', name: 'Concession Converter', max: 1, desc: 'Free-weeks tags give triple points and top up your shield.' },
  { id: 'surprise', pillar: 'Financial', name: 'Surprise and Delight', max: 1, desc: '+1 special charge. Refills every 2 months instead of 3.' }
];
const FILLER = { id: 'heal', pillar: 'Financial', name: 'Fresh Coat', max: 999, desc: 'Restore 1 heart and refill your shield.' };
const SET_BONUS = { Marketing: 'Pickups home in', Resident: '+1 spark per burst', Reputation: 'Wingmen fire twice as fast', Financial: '+1 heart' };
const lvl = id => G.perks[id] || 0;
const picks = p => G.pillarPicks[p] || 0;
const setOn = p => picks(p) >= 3;
const engineOn = () => Object.keys(PILLARS).every(p => picks(p) >= 1);
const perkDesc = p => typeof p.desc === 'function' ? p.desc(lvl(p.id)) : p.desc;
const meterNeed = () => 70 + 70 * G.perkCount;

function applyPerk(p, silent) {
  if (p.id === 'heal') { P.hearts = Math.min(P.maxHearts, P.hearts + 1); P.shieldFull = true; P.shieldCharge = 0; return; }
  const before = picks(p.pillar);
  G.perks[p.id] = lvl(p.id) + 1;
  G.pillarPicks[p.pillar] = before + 1;
  if (p.id === 'amb') P.wing.push({ x: P.x, y: P.y, fireT: Math.random() * 0.5 });
  if (p.id === 'surprise') { P.specialMax = 2; P.special = Math.min(2, P.special + 1); }
  if (before === 2 && p.pillar === 'Financial') { P.maxHearts++; P.hearts++; }
  if (!silent) {
    addFloat(P.x + 40, P.y - 70, p.name, PILLARS[p.pillar], 18);
    if (before === 2) addFloat(P.x + 40, P.y - 96, `${p.pillar} fully activated`, COL.cream, 16);
  }
}
function rollOffers() {
  const avail = shuffle(PERKS.filter(p => lvl(p.id) < p.max));
  const out = avail.slice(0, 3);
  while (out.length < 3) out.push(FILLER);
  return out;
}
function openPerk() {
  G.state = 'perk'; G.offers = rollOffers(); G.perkSel = 1; SFX.perk();
}
function choosePerk(i) {
  const p = G.offers[i]; if (!p) return;
  G.meter -= meterNeed(); G.perkCount++;
  applyPerk(p);
  P.inv = Math.max(P.inv, 0.6);
  G.state = 'play';
  track('perk_pick', { perk: p.id, month: G.month });
}
function reroll() { if (G.rerolls > 0) { G.rerolls--; G.offers = rollOffers(); SFX.perk(); } }

// ======================= Run lifecycle =======================
function newRun() {
  const T = meta.terms;
  Object.assign(G, {
    month: 1, monthT: 0, monthLen: T.short ? 18 : 25, points: 0, score: 0, meter: 0, perkCount: 0,
    perks: {}, pillarPicks: {}, kills: 0, activated: 0, enemies: [], bullets: [], ebullets: [], pickups: [],
    parts: [], floats: [], arcs: [], popup: null, lastPopupT: -99, lineIdx: {}, banner: null, boss: null,
    endless: false, diff: 0, spawnT: 1.2, resT: 3, shake: 0, litFrac: 0.12, offers: [],
    rerolls: 1 + meta.upgrades.secondlook, recent: {}, shown: {}, lastKey: '', surged: false, won: false, deathBy: '', runT: 0, noHitT: 0, endT: 0,
    carry: 0, carryBase: 0, termMult: 1 + 0.25 * (T.peak + T.student + T.bundled + T.short),
    ring: null, beaconT: 0, beacon: null, blockT: 0
  });
  const maxH = 3 + meta.upgrades.hearts;
  Object.assign(P, { x: 220, y: 360, h: 84, hearts: maxH, maxHearts: maxH, shieldFull: true, shieldCharge: 0,
    inv: 2, flash: 0, slow: 0, fireT: 0, charge: 0, charging: false, chargeStep: 0, special: 1, specialMax: 1,
    revived: false, wing: [], ringA: 0 });
  if (meta.upgrades.headstart) applyPerk(pick(PERKS), true);
  G.state = 'play';
  startMonth(1);
  meta.runs++; saveMeta();
  track('run_start', { runs: meta.runs, terms: G.termMult });
}
function monthName(m) { return C.months[(m - 1) % 12]; }
function startMonth(m) {
  G.month = m; G.monthT = 0;
  const title = G.endless ? `Renewal Season · ${monthName(m)}` : `Month ${m} · ${monthName(m)}`;
  const sub = G.endless ? C.endlessIntro[(G.endlessN = (G.endlessN || 0) + 1) % C.endlessIntro.length] : (C.monthIntro[m] || C.monthGeneric);
  G.banner = { title, sub, t: 0, dur: 2.6 };
  G.surged = false;
  const every = lvl('surprise') ? 2 : 3;
  if (m > 1 && (m - 1) % every === 0) P.special = P.specialMax;
  const intro = { 1: 'flock', 2: 'wall', 3: 'confetti', 4: 'survey', 6: 'velvet' }[m];
  if (intro && !G.endless) spawnGroup(intro);
  if (m === 1 && !G.endless) spawnGroup('tag');
  if (m === 5 && !G.endless) spawnGroup('mini');
  track('month_reached', { month: m, endless: G.endless });
}
function startBoss() {
  const s = 1 + G.diff;
  G.boss = { phase: 1, t: 0, hp: 160 * s, maxhp: 160 * s, scale: s, cycle: 0, fireT: 2, spend: 0, hot: 0,
             stun: 0, dying: 0, gateOpen: 0, cardX: 1500, cardY: 360, hitT: 0, ropeT: 0 };
  for (const e of G.enemies) if (!e.dead) burst(e.x, e.y, 6, [COL.cream, COL.bronzeL], 200);
  G.enemies = []; G.ebullets = [];
  G.banner = { title: 'Renewal Day', sub: C.bossIntro, t: 0, dur: 3.6 };
  track('boss_start', {});
}
function endRun(won) {
  if (G.state === 'end') return;
  G.won = G.won || won;
  G.state = 'end'; G.endT = 0;
  const carry = Math.floor((G.points - G.carryBase) * 0.1);
  G.carry = carry; G.carryBase = G.points;
  meta.recycled += carry;
  meta.bestMonth = Math.max(meta.bestMonth, G.won ? 12 : G.month);
  meta.bestScore = Math.max(meta.bestScore, Math.floor(G.score));
  if (won && !G.endless) { meta.wins++; meta.trims.bronze = true; }
  saveMeta();
  track(won ? 'win' : 'run_end', { month: G.month, endless: G.endless, cause: G.deathBy, score: Math.floor(G.score) });
}
function keepGoing() {
  G.endless = true; G.diff += 0.5; G.boss = null;
  G.enemies = []; G.ebullets = []; G.bullets = [];
  P.inv = 2; P.hearts = Math.max(P.hearts, 1);
  G.state = 'play'; startMonth(7);
}

// ======================= Points, pickups, effects =======================
function scoreMult() { return G.termMult * (lvl('leader') && G.noHitT >= 20 ? 1.5 : 1); }
function addPoints(v) {
  G.points += v; G.score += v * 10 * scoreMult(); G.meter += v; addShield(v);
}
function addShield(v) {
  if (P.shieldFull) return;
  P.shieldCharge += v;
  if (P.shieldCharge >= shieldNeed()) { P.shieldFull = true; P.shieldCharge = 0; addFloat(P.x, P.y - 60, 'Shield ready', COL.cream, 15); }
}
const shieldNeed = () => 250 * (lvl('recycled') ? 0.7 : 1);
function spawnPickup(x, y, val, kind) {
  G.pickups.push({ x, y, vx: rand(-60, 20), vy: rand(-50, 50), val, kind: kind || 'pt', life: 14, t: 0, col: pick(['#E98AA5', '#8FC9D9', '#F6D48F', '#A7D7A0']) });
}
function addFloat(x, y, s, color, size) { G.floats.push({ x, y, s, color: color || COL.cream, size: size || 14, t: 0, dur: 1.2 }); }
function burst(x, y, n, colors, speed) {
  n = meta.settings.reduced ? Math.ceil(n / 3) : n;
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), s = rand(0.3, 1) * (speed || 220);
    G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, dur: rand(0.35, 0.8), col: pick(colors), size: rand(6, 14), rot: rand(0, 3) });
  }
}
function tryPopup(key, force) {
  const lines = C.lines[key]; if (!lines || !lines.length) return;
  if (G.popup && !force) return;
  if (!force && G.runT - G.lastPopupT < 6) return;
  const i = G.lineIdx[key] || 0; G.lineIdx[key] = i + 1; G.lastKey = key;
  const [their, ours] = lines[i % lines.length];
  G.popup = { their, ours, t: 0, dur: 2.8 }; G.lastPopupT = G.runT;
}

// ======================= Enemies =======================
const hpMul = () => 1 + 0.07 * (G.month - 1) + G.diff;
function addEnemy(o) {
  const e = Object.assign({ id: nextId++, t: 0, hp: 1, r: 20, ringT: 0, stun: 0, dead: false, hitT: 0 }, o);
  e.hp = Math.ceil(e.hp); e.maxhp = e.hp;
  // A rival's first appearance this run queues its message, so new enemies bring new lines.
  const key = POPUP_KEY[e.type];
  if (key && G.recent && !(key in G.lineIdx) && !(key in G.recent)) G.recent[key] = G.runT + 3;
  G.enemies.push(e); return e;
}
const count = type => G.enemies.reduce((n, e) => n + (e.type === type && !e.dead ? 1 : 0), 0);
function spawnGroup(type) {
  const m = hpMul();
  switch (type) {
    case 'tag':
      addEnemy({ type, x: W + 90, y: rand(120, 560), vx: -rand(130, 220), vy: rand(-60, 60), rot: rand(-0.6, 0.6), vr: rand(-2.2, 2.2), hp: 2 * m, r: 34, pts: 15, label: pick(C.tagLabels) });
      break;
    case 'wall':
      addEnemy({ type, x: W + 90, y: 650, hp: 8 * m, r: 44, pts: 30, beat: rand(0, 1.2), open: 0 });
      break;
    case 'flock': {
      const by = rand(160, 440), pat = pick(['v', 'wave', 'swoop', 'rows']);
      const forms = {
        v: [[0, 0], [50, -40], [50, 40], [100, -80], [100, 80]],
        wave: [[0, 0], [60, 0], [120, 0], [180, 0], [240, 0], [300, 0]],
        swoop: [[0, 0], [40, -30], [80, -60], [120, -90]],
        rows: [[0, -45], [70, -45], [140, -45], [35, 45], [105, 45], [175, 45]]
      };
      forms[pat].forEach(([ox, oy], i) =>
        addEnemy({ type: 'bird', pat, x: W + 60 + ox, y: by + oy, by: by + oy, hp: 3 * m, r: 22, pts: 8, balloonT: rand(0.8, 3.5), phase: pat === 'wave' ? i * 0.9 : i * 0.7, sp: pat === 'swoop' ? 230 : 175 }));
      break;
    }
    case 'confetti': {
      const y = rand(150, 520);
      addEnemy({ type, x: W + 60, y, by: y, hp: 10 * m, r: 38, pts: 20, fireT: 1.4, rot: 0 });
      break;
    }
    case 'survey': {
      const by = rand(150, 520);
      const pat = pick(['sine', 'loop', 'pincer']);
      for (let i = 0; i < 6; i++) {
        const y = pat === 'pincer' ? (i % 2 ? 110 : 610) : by;
        addEnemy({ type, pat, x: W + 40 + i * 42, bx: W + 40 + i * 42, y, by: y, hp: 1 * m, r: 18, pts: 5, fireT: rand(1.2, 3), phase: i * 0.6 });
      }
      break;
    }
    case 'velvet': {
      const y = rand(170, 520);
      const e = addEnemy({ type, x: W + 160, y, by: y, hp: 14 * m, r: 62, pts: 60, fireT: 1.6, cycle: 0, tx: rand(880, 1060) });
      addEnemy({ type: 'jet', x: e.x + 30, y: e.y - 100, hp: 2 * m, r: 18, pts: 10, dive: rand(1.5, 3), follow: e.id, oy: -100 });
      addEnemy({ type: 'jet', x: e.x + 30, y: e.y + 100, hp: 2 * m, r: 18, pts: 10, dive: rand(2, 3.5), follow: e.id, oy: 100 });
      break;
    }
    case 'mini':
      addEnemy({ type: 'mini', x: W + 220, y: 360, hp: 150 * (1 + G.diff), r: 105, pts: 300, fireT: 2, cycle: 0, escT: 4, tx: 1050, boss: true });
      break;
  }
}
const SPAWN_W = { tag: 0.9, wall: 1.4, flock: 1.8, confetti: 1.4, survey: 1.8, velvet: 1.2 };
function unlocked(type) {
  const m = G.endless ? 12 : G.month;
  return { tag: true, flock: true, wall: m >= 2 || meta.terms.bundled, confetti: m >= 3, survey: m >= 4, velvet: m >= 6 }[type];
}
function director(dt) {
  if (G.boss) { // a light trickle during the boss
    G.spawnT -= dt;
    if (G.spawnT <= 0) { spawnGroup(Math.random() < 0.6 ? 'tag' : 'survey'); G.spawnT = 4.5; }
    return;
  }
  if (!G.surged && G.monthT > G.monthLen * 0.5 && !count('mini')) {
    G.surged = true;
    const pool = Object.keys(SPAWN_W).filter(k => unlocked(k) && k !== 'tag');
    spawnGroup(pick(pool)); spawnGroup(pick(pool));
  }
  G.spawnT -= dt;
  if (G.spawnT > 0) return;
  const base = Math.max(0.4, (1.25 - 0.07 * (G.month - 1)) / (1 + G.diff * 0.5));
  G.spawnT = base * (count('mini') ? 2 : 1) * rand(0.8, 1.25);
  const opts = [];
  for (const k in SPAWN_W) {
    if (!unlocked(k)) continue;
    // On-screen caps keep any one rival from flooding the sky.
    const cap = { tag: 3, wall: 2, flock: 6, confetti: 3, survey: 6, velvet: 2 }[k];
    if (count(k === 'flock' ? 'bird' : k) >= cap) continue;
    opts.push([k, SPAWN_W[k] * (k === 'tag' && meta.terms.peak ? 2 : 1)]);
  }
  let r = Math.random() * opts.reduce((s, o) => s + o[1], 0);
  for (const [k, w] of opts) { r -= w; if (r <= 0) { spawnGroup(k); break; } }
}
function fireAt(x, y, speed, spread, n, kind) {
  const hx = P.x + P.h * SPARK_OFFSET_X, base = Math.atan2(P.y - y, hx - x);
  for (let i = 0; i < n; i++) {
    const a = base + (n > 1 ? (i - (n - 1) / 2) * spread : 0);
    G.ebullets.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: kind === 'bubble' ? 14 : kind === 'zero' ? 12 : 7, kind: kind || 'pellet', t: 0 });
  }
}
function chipOpen(e) {
  if (e.type === 'mini') return (e.cycle % 3) < 1.0;
  return (e.cycle % 3) < Math.max(0.45, 1 - e.t * 0.015); // stalling makes it stronger
}
function updateEnemy(e, dt) {
  e.t += dt; e.hitT = Math.max(0, e.hitT - dt); e.ringT = Math.max(0, e.ringT - dt);
  if (e.stun > 0) { e.stun -= dt; if (e.type === 'wall') e.x -= 100 * dt; return; }
  const slowMul = meta.terms.student && e.type === 'survey' ? 1.3 : 1;
  switch (e.type) {
    case 'tag':
      e.x += e.vx * dt; e.y += e.vy * dt; e.rot += e.vr * dt;
      if (e.y < 100 || e.y > 600) e.vy *= -1;
      break;
    case 'wall':
      e.x -= 100 * dt; e.open = Math.max(0, e.open - dt); e.beat += dt;
      if (e.beat >= 1.25) { e.beat = 0; e.open = 0.7; if (e.x < W - 20) fireAt(e.x, e.y - 60, 250, 0, 1, 'zero'); }
      break;
    case 'bird':
      e.x -= e.sp * dt;
      if (e.pat === 'swoop') e.by += clamp(P.y - e.by, -1, 1) * 70 * dt;
      e.y = e.by + Math.sin(e.t * (e.pat === 'wave' ? 3 : 2) + e.phase) * (e.pat === 'wave' ? 60 : 30);
      e.balloonT -= dt;
      if (e.balloonT <= 0 && e.x < W && count('balloon') < 6) {
        e.balloonT = rand(3.5, 5.5);
        addEnemy({ type: 'balloon', x: e.x - 8, y: e.y - 20, vx: -55, vy: -32, hp: 2, r: 15, pts: 0, col: pick(['#F2B8C6', '#F6D48F', '#B9DCE6']) });
      }
      break;
    case 'balloon':
      e.x += e.vx * dt; e.y += e.vy * dt;
      break;
    case 'confetti':
      e.x -= (e.x > 1000 ? 180 : 80) * dt; e.y = e.by + Math.sin(e.t * 1.2) * 60; e.rot += dt * 0.8;
      e.fireT -= dt;
      if (e.fireT <= 0 && e.x < W - 20) { e.fireT = 2; fireAt(e.x, e.y, 280, 0.25, 3, 'pellet'); }
      break;
    case 'survey':
      e.bx -= 230 * slowMul * dt;
      if (e.pat === 'loop') { e.x = e.bx + Math.cos(e.t * 3 + e.phase) * 60; e.y = e.by + Math.sin(e.t * 3 + e.phase) * 80; }
      else if (e.pat === 'pincer') { e.x = e.bx; e.by += (360 - e.by) * 0.9 * dt; e.y = e.by + Math.sin(e.t * 4 + e.phase) * 25; }
      else { e.x = e.bx; e.y = e.by + Math.sin(e.t * 3 + e.phase) * 70; }
      e.fireT -= dt;
      if (e.fireT <= 0 && e.x < W - 20 && e.x > P.x + 120) { e.fireT = rand(2.2, 3.2); fireAt(e.x, e.y, 220, 0, 1, 'bubble'); }
      break;
    case 'velvet':
      if (e.x > e.tx) e.x -= 130 * dt; else e.y = e.by + Math.sin(e.t * 0.9) * 60;
      e.cycle += dt; e.fireT -= dt;
      if (e.fireT <= 0 && e.x < W - 40) { e.fireT = 1.6; fireAt(e.x - 120, e.y, 300, 0.12, 2, 'pellet'); }
      break;
    case 'jet': {
      const f = G.enemies.find(o => o.id === e.follow && !o.dead);
      if (e.vx === undefined) {
        if (f) { e.x = lerp(e.x, f.x + 10, 4 * dt); e.y = lerp(e.y, f.y + e.oy, 4 * dt); } else e.x -= 120 * dt;
        e.dive -= dt;
        if (e.dive <= 0 || (!f && e.x < W - 100)) {
          const a = Math.atan2(P.y - e.y, P.x - e.x); e.vx = Math.cos(a) * 390; e.vy = Math.sin(a) * 390;
        }
      } else { e.x += e.vx * dt; e.y += e.vy * dt; }
      break;
    }
    case 'mini':
      if (e.x > e.tx) e.x -= 120 * dt;
      e.y = 360 + Math.sin(e.t * 0.6) * 170;
      e.cycle += dt; e.fireT -= dt; e.escT -= dt;
      if (e.fireT <= 0 && e.x < W) { e.fireT = 1.3; fireAt(e.x - 160, e.y, 280, 0.2, 5, 'pellet'); }
      if (e.escT <= 0) {
        e.escT = 6;
        addEnemy({ type: 'jet', x: e.x, y: e.y - 140, hp: 2 * hpMul(), r: 18, pts: 10, dive: 1.2, follow: e.id, oy: -140 });
        addEnemy({ type: 'jet', x: e.x, y: e.y + 140, hp: 2 * hpMul(), r: 18, pts: 10, dive: 1.8, follow: e.id, oy: 140 });
      }
      break;
  }
}
const POPUP_KEY = { tag: 'tag', wall: 'wall', bird: 'flock', confetti: 'confetti', survey: 'survey', velvet: 'velvet', mini: 'velvet' };
function damageEnemy(e, d, src) {
  if (e.dead) return;
  if (G.beacon === e) d *= 1.25;
  e.hp -= d; e.hitT = 0.08;
  if (e.hp <= 0) killEnemy(e, src);
}
function killEnemy(e, src) {
  e.dead = true;
  SFX.kill();
  if (e.type !== 'balloon') G.kills++;
  const cols = { tag: [COL.cream, COL.burg], wall: [COL.grey, COL.hedgeL], bird: [COL.pink, COL.pinkD], balloon: [e.col || COL.pink],
                 confetti: ['#E98AA5', '#8FC9D9', '#F6D48F', '#A7D7A0'], survey: [COL.stone, COL.sky], velvet: ['#151515', COL.bronzeL],
                 jet: ['#B7B0A3'], mini: ['#151515', COL.bronzeL, COL.velvet] }[e.type] || [COL.cream];
  burst(e.x, e.y, e.type === 'mini' ? 60 : 14, cols, e.type === 'mini' ? 420 : 240);
  if (e.type === 'tag') {
    const conv = lvl('convert');
    spawnPickup(e.x, e.y, 15 * (conv ? 3 : 1));
    if (conv) addShield(60);
    addFloat(e.x, e.y - 20, 'Converted', COL.bronzeL, 13);
  } else if (e.type === 'balloon') {
    addFloat(e.x, e.y, 'RSVP ✓', COL.muted, 13);
  } else if (e.type === 'confetti') {
    for (let i = 0; i < 20; i++) { spawnPickup(e.x, e.y, 1, 'fleck'); const p = G.pickups[G.pickups.length - 1]; p.vx = rand(-180, 80); p.vy = rand(-180, 180); }
  } else if (e.pts) {
    spawnPickup(e.x, e.y, e.pts);
    if (e.type === 'mini') { for (let i = 0; i < 8; i++) spawnPickup(e.x + rand(-60, 60), e.y + rand(-60, 60), 25); G.shake = meta.settings.reduced ? 0 : 14; }
  }
  const key = POPUP_KEY[e.type];
  if (key) { G.recent[key] = G.runT; if (e.type === 'mini') tryPopup(key, true); }
  if (lvl('feed') && src !== 'arc') {
    const near = G.enemies.filter(o => !o.dead && o !== e && dist2(o.x, o.y, e.x, e.y) < 240 * 240)
      .sort((a, b) => dist2(a.x, a.y, e.x, e.y) - dist2(b.x, b.y, e.x, e.y)).slice(0, 2);
    for (const o of near) { G.arcs.push({ x1: e.x, y1: e.y, x2: o.x, y2: o.y, t: 0 }); damageEnemy(o, 1, 'arc'); }
  }
}

// ======================= Boss: The Gatekeeper =======================
const GATE_X = 960;
function bossGap(b) { return { y: 360 + Math.sin(b.t * 0.7) * 190, h: 170 }; }
function bossCard(b) { return { x: b.cardX, y: b.cardY, w: 286, h: 180 }; }
function bossChipOpen(b) { return b.phase === 3 || (b.cycle % 3) < 1.2; }
function ropeY(b, i, x) {
  const c = 360 + Math.sin(b.t * 0.4 + i * Math.PI) * 200;
  return c + 70 * Math.sin(x * 0.009 + b.t * 1.6 * (i ? -1 : 1));
}
function updateBoss(dt) {
  const b = G.boss; b.t += dt; b.hitT = Math.max(0, b.hitT - dt);
  if (b.dying > 0) {
    b.dying -= dt;
    if (Math.random() < 0.5) burst(b.cardX + rand(-120, 120), b.cardY + rand(-80, 80), 6, [COL.bronzeL, COL.cream, COL.velvet], 300);
    G.litFrac = Math.min(1, G.litFrac + dt * 0.6);
    if (b.dying <= 0) endRun(true);
    return;
  }
  if (b.stun > 0) { b.stun -= dt; return; }
  b.cycle += dt; b.fireT -= dt;
  if (b.phase === 1) {
    if (b.fireT <= 0) { b.fireT = 1.5;
      for (let i = 0; i < 7; i++) { const a = Math.PI + (i - 3) * 0.17; G.ebullets.push({ x: 1130, y: 360, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, r: 7, kind: 'pellet', t: 0 }); } }
  } else {
    b.gateOpen = Math.min(1, b.gateOpen + dt * 0.8);
    const tx = 1070; b.cardX = b.cardX > tx ? b.cardX - 260 * dt : tx;
    b.cardY = 360 + Math.sin(b.t * 0.8) * 190;
    b.hot = Math.max(0, b.hot - dt);
    if (b.fireT <= 0) {
      b.fireT = b.phase === 3 ? 1.4 : (b.hot > 0 ? 0.45 : 0.9);
      fireAt(b.cardX - 150, b.cardY, 320, 0.16, 3, 'pellet');
      if (b.phase === 2 && b.hot <= 0 && ++b.spend >= 12) { b.spend = 0; b.hot = 5; addFloat(b.cardX - 150, b.cardY - 120, 'Spend meter full: fire rate doubled', COL.bronzeL, 15); }
    }
    if (b.phase === 3) b.ropeT += dt;
  }
}
function bossDamage(d) {
  const b = G.boss; if (b.dying > 0) return;
  b.hp -= d; b.hitT = 0.08; SFX.hit();
  if (b.hp > 0) return;
  if (b.phase === 1) { b.phase = 2; b.hp = b.maxhp = 200 * b.scale; b.cycle = 0; b.fireT = 1.5; G.shake = meta.settings.reduced ? 0 : 12;
    burst(GATE_X, 360, 40, [COL.bronzeL, COL.cream], 380); addFloat(GATE_X, 300, 'The gate gives way', COL.cream, 20); }
  else if (b.phase === 2) { b.phase = 3; b.hp = b.maxhp = 140 * b.scale; b.ropeT = 0; G.shake = meta.settings.reduced ? 0 : 12;
    addFloat(b.cardX, b.cardY - 130, 'The ropes snap loose', COL.cream, 20); }
  else { b.dying = 2.4; G.ebullets = []; tryPopup('boss', true); SFX.special(); G.shake = meta.settings.reduced ? 0 : 18; }
}
// Returns true if the bullet was consumed.
function bossCollide(bl) {
  const b = G.boss; if (!b || b.dying > 0) return false;
  if (b.phase === 1) {
    const gap = bossGap(b);
    if (bl.x > GATE_X - 8 && bl.x < GATE_X + 26 && Math.abs(bl.y - gap.y) > gap.h / 2) { blocked(bl); return true; }
    if (!bl.hitBoss && dist2(bl.x, bl.y, 1130, 360) < (62 + bl.r) ** 2) { bl.hitBoss = true; bossDamage(bl.dmg); return !bl.pierce; }
    return false;
  }
  const c = bossCard(b);
  if (!bl.hitBoss && Math.abs(bl.x - c.x) < c.w / 2 + bl.r && Math.abs(bl.y - c.y) < c.h / 2 + bl.r) {
    bl.hitBoss = true;
    if (bossChipOpen(b)) bossDamage(bl.dmg);
    else if (lvl('open')) bossDamage(bl.dmg * 0.5);
    else { blocked(bl); return true; }
    return !bl.pierce;
  }
  return false;
}
function blocked(bl) {
  SFX.block();
  if (!meta.settings.reduced) burst(bl.x, bl.y, 3, [COL.muted], 120);
  if (G.runT - G.blockT > 1.2) { G.blockT = G.runT; addFloat(bl.x - 20, bl.y - 16, 'Blocked', COL.muted, 12); }
}

// ======================= Player =======================
function hitCenter() { return { x: P.x + P.h * SPARK_OFFSET_X, y: P.y, r: 12 }; }
function hurtPlayer(src) {
  if (P.inv > 0 || G.state !== 'play') return;
  G.noHitT = 0;
  if (P.shieldFull) {
    P.shieldFull = false; P.shieldCharge = 0; P.inv = 1.0; SFX.block();
    addFloat(P.x, P.y - 60, 'Shield used', COL.cream, 14); burst(P.x, P.y, 10, [COL.cream], 200);
    return;
  }
  P.hearts--; P.inv = 1.6; P.flash = 0.1; G.deathBy = src;
  G.shake = meta.settings.reduced ? 0 : 10; SFX.hurt();
  burst(P.x, P.y, 16, [COL.rust, COL.cream], 260);
  if (P.hearts <= 0) {
    if (lvl('home') && !P.revived) {
      P.revived = true; P.hearts = 1; P.inv = 3; G.ebullets = [];
      G.banner = { title: 'Welcome Home', sub: 'Back in with 1 heart. Make it count.', t: 0, dur: 2.6 };
    } else endRun(false);
  }
}
function useSpecial() {
  if (P.special <= 0 || G.state !== 'play') return;
  P.special--; SFX.special();
  for (const b of G.ebullets) burst(b.x, b.y, 2, [COL.bronzeL], 120);
  G.ebullets = [];
  for (const e of G.enemies) e.stun = 2;
  if (G.boss) G.boss.stun = 2;
  G.ring = { t: 0, x: P.x, y: P.y };
}
function fireBurst() {
  const n = [1, 3, 5][lvl('multi')];
  const sx = P.x + P.h * SPARK_OFFSET_X + 10, sy = P.y;
  for (let i = 0; i < n; i++) {
    const a = (i - (n - 1) / 2) * 0.1;
    G.bullets.push({ x: sx, y: sy, vx: Math.cos(a) * 950, vy: Math.sin(a) * 950, dmg: dmgMul(), r: 9, size: 22, color: COL.cream, pierce: false, hits: null });
  }
  if (setOn('Resident')) G.bullets.push({ x: sx, y: sy - 14, vx: 950, vy: 0, dmg: dmgMul(), r: 9, size: 18, color: COL.cream, pierce: false, hits: null });
  SFX.shot();
}
function chargeSteps() {
  const k = lvl('boost') >= 1 ? 0.6 : 1;
  const s = [0.5 * k, 1.0 * k];
  if (lvl('boost') >= 2) s.push(1.5 * k);
  return s;
}
function releaseCharge() {
  if (!P.charging) return;
  P.charging = false;
  const step = chargeSteps().filter(t => P.charge >= t).length;
  P.charge = 0; P.chargeStep = 0;
  if (step < 1) return;
  const mult = step + 1;
  G.bullets.push({ x: P.x + P.h * SPARK_OFFSET_X + 16, y: P.y, vx: 1000, vy: 0, dmg: 3 * mult * dmgMul(), r: 14 + 5 * mult, size: 28 + 10 * mult,
                   color: COL.bronzeL, pierce: true, hits: new Set(), charged: true, mult });
  SFX.charge();
}
function dmgMul() { return engineOn() ? 1.2 : 1; }

// ======================= Input =======================
const keys = {};
const input = { touch: false, dragId: null, sx: 0, sy: 0, px: 0, py: 0, tx: 0, ty: 0, boostHeld: false, idle: 0, mx: -1, my: -1 };
const holds = new Map();
const PREVENT = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
window.addEventListener('keydown', e => {
  audioInit(); input.idle = 0;
  if (PREVENT.includes(e.code)) e.preventDefault();
  if (!keys[e.code]) onKeyPress(e.code);
  keys[e.code] = true;
});
window.addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space' && G.state === 'play') releaseCharge(); });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (G.state === 'play') pauseGame(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') pauseGame(); });

function toGame(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
function hitButton(p) {
  for (let i = UI.length - 1; i >= 0; i--) { const b = UI[i]; if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return b; }
  return null;
}
cv.addEventListener('pointerdown', e => {
  audioInit(); input.idle = 0; cv.focus();
  if (e.pointerType === 'touch') input.touch = true;
  const p = toGame(e);
  const b = hitButton(p);
  if (b) {
    if (b.hold) { b.hold(true); holds.set(e.pointerId, b); }
    else if (b.act) b.act();
    e.preventDefault(); return;
  }
  if (G.state === 'play' && e.pointerType !== 'mouse') {
    input.dragId = e.pointerId; input.sx = p.x; input.sy = p.y; input.px = P.x; input.py = P.y; input.tx = P.x; input.ty = P.y;
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  }
  e.preventDefault();
});
cv.addEventListener('pointermove', e => {
  const p = toGame(e);
  if (e.pointerType === 'mouse') { input.mx = p.x; input.my = p.y; }
  if (e.pointerId === input.dragId) { input.idle = 0; input.tx = input.px + (p.x - input.sx) * 1.25; input.ty = input.py + (p.y - input.sy) * 1.25; }
});
function endPointer(e) {
  const b = holds.get(e.pointerId); if (b) { b.hold(false); holds.delete(e.pointerId); }
  if (e.pointerId === input.dragId) input.dragId = null;
}
cv.addEventListener('pointerup', endPointer);
cv.addEventListener('pointercancel', endPointer);
cv.addEventListener('contextmenu', e => e.preventDefault());

function onKeyPress(code) {
  if (DEBUG && G.state === 'play') {
    if (code === 'KeyN' && !G.boss) G.monthT = G.monthLen;
    if (code === 'KeyB' && !G.boss) { G.month = 12; G.monthT = G.monthLen; }
    if (code === 'KeyK') { G.enemies.forEach(e => !e.dead && killEnemy(e, 'debug')); if (G.boss) bossDamage(G.boss.hp + 1); }
    if (code === 'KeyG') addPoints(500);
  }
  if (code === 'KeyM') { meta.settings.sound = !meta.settings.sound; saveMeta(); }
  switch (G.state) {
    case 'title':
      if (code === 'Enter' || code === 'Space') newRun();
      break;
    case 'play':
      if (code === 'Escape' || code === 'KeyP') pauseGame();
      else if (code === 'KeyE' || code === 'KeyX') useSpecial();
      else if (code === 'KeyF') { meta.settings.autofire = !meta.settings.autofire; saveMeta(); addFloat(P.x, P.y - 60, meta.settings.autofire ? 'Auto-fire on' : 'Auto-fire off (hold J)', COL.cream, 14); }
      break;
    case 'perk':
      if (code === 'Digit1' || code === 'Numpad1') choosePerk(0);
      else if (code === 'Digit2' || code === 'Numpad2') choosePerk(1);
      else if (code === 'Digit3' || code === 'Numpad3') choosePerk(2);
      else if (code === 'KeyR') reroll();
      else if (code === 'ArrowLeft' || code === 'KeyA') G.perkSel = Math.max(0, G.perkSel - 1);
      else if (code === 'ArrowRight' || code === 'KeyD') G.perkSel = Math.min(2, G.perkSel + 1);
      else if (code === 'Enter') choosePerk(G.perkSel);
      break;
    case 'pause':
      if (code === 'Escape' || code === 'KeyP') G.state = 'play';
      break;
    case 'end':
      if (code === 'Enter' && G.endT > 0.8) newRun();
      break;
    default:
      if (code === 'Escape') G.state = G.prev;
  }
}
function pauseGame() { if (G.state === 'play') { G.state = 'pause'; releaseCharge(); } }
function goScreen(s) { G.prev = G.state; G.state = s; }

// Gamepad: left stick moves, A holds a charge, Y fires the special, Start pauses.
const padPrev = {};
function readPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null; for (const p of pads || []) if (p) { gp = p; break; }
  if (!gp) return null;
  const btn = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
  const s = { x: Math.abs(gp.axes[0]) > 0.2 ? gp.axes[0] : 0, y: Math.abs(gp.axes[1]) > 0.2 ? gp.axes[1] : 0,
              a: btn(0), y_: btn(3), start: btn(9), left: btn(14), right: btn(15) };
  if (btn(12)) s.y = -1; if (btn(13)) s.y = 1; if (s.left) s.x = -1; if (s.right) s.x = 1;
  const pressed = k => s[k] && !padPrev[k];
  if (s.x || s.y || s.a || s.y_ || s.start) input.idle = 0;
  if (G.state === 'play') { if (pressed('y_')) useSpecial(); if (pressed('start')) pauseGame(); }
  else if (G.state === 'pause') { if (pressed('start')) G.state = 'play'; }
  else if (G.state === 'title') { if (pressed('a') || pressed('start')) newRun(); }
  else if (G.state === 'end') { if ((pressed('a') || pressed('start')) && G.endT > 0.8) newRun(); }
  else if (G.state === 'perk') {
    if (pressed('left')) G.perkSel = Math.max(0, G.perkSel - 1);
    if (pressed('right')) G.perkSel = Math.min(2, G.perkSel + 1);
    if (s.x < -0.6 && !padPrev.sxl) G.perkSel = Math.max(0, G.perkSel - 1);
    if (s.x > 0.6 && !padPrev.sxr) G.perkSel = Math.min(2, G.perkSel + 1);
    if (pressed('a')) { padPrev.a = true; choosePerk(G.perkSel); }
  }
  Object.assign(padPrev, { a: s.a, y_: s.y_, start: s.start, left: s.left, right: s.right, sxl: s.x < -0.6, sxr: s.x > 0.6 });
  return s;
}

// ======================= Update =======================
function updatePlay(dt, pad) {
  G.runT += dt; G.noHitT += dt;
  if (!G.boss) {
    G.monthT += dt;
    if (G.monthT >= G.monthLen) {
      if (G.month < 12) startMonth(G.month + 1);
      else if (!G.endless) startBoss();
      else { G.diff += 0.25; startMonth(7); }
    }
  } else updateBoss(dt);
  director(dt);

  // Residents rise from the skyline: collect them to light windows.
  G.resT -= dt;
  if (G.resT <= 0) { G.resT = rand(3, 5); spawnPickup(W + 20, rand(470, 600), 0, 'res'); const r = G.pickups[G.pickups.length - 1]; r.vx = -30; r.vy = -10; }
  if (!(G.boss && G.boss.dying > 0)) G.litFrac = lerp(G.litFrac, Math.min(0.95, 0.12 + G.activated * 0.012), dt * 2);

  // --- Player movement ---
  P.inv = Math.max(0, P.inv - dt); P.flash = Math.max(0, P.flash - dt); P.slow = Math.max(0, P.slow - dt);
  let mx = 0, my = 0;
  if (keys.ArrowLeft || keys.KeyA) mx -= 1; if (keys.ArrowRight || keys.KeyD) mx += 1;
  if (keys.ArrowUp || keys.KeyW) my -= 1; if (keys.ArrowDown || keys.KeyS) my += 1;
  if (pad) { mx += pad.x; my += pad.y; }
  const len = Math.hypot(mx, my); if (len > 1) { mx /= len; my /= len; }
  const slowK = P.slow > 0 ? 0.5 : 1;
  if (input.dragId !== null) {
    const tx = clamp(input.tx, 50, W - 80), ty = clamp(input.ty, 100, H - 70);
    const dx = tx - P.x, dy = ty - P.y, d = Math.hypot(dx, dy), step = 900 * slowK * dt;
    if (d > step) { P.x += dx / d * step; P.y += dy / d * step; } else { P.x = tx; P.y = ty; }
  } else { P.x += mx * 480 * slowK * dt; P.y += my * 480 * slowK * dt; }
  P.x = clamp(P.x, 50, W - 80); P.y = clamp(P.y, 100, H - 70);

  // --- Weapons ---
  const holding = keys.Space || input.boostHeld || (pad && pad.a);
  if (holding) {
    if (!P.charging) { P.charging = true; P.charge = 0; P.chargeStep = 0; }
    P.charge += dt;
    const st = chargeSteps().filter(t => P.charge >= t).length;
    if (st > P.chargeStep) { P.chargeStep = st; sfx(500 + st * 220, 0.08, 'sine', 0.035); }
  } else if (P.charging) releaseCharge();
  if (!P.charging && (meta.settings.autofire || keys.KeyJ || keys.KeyZ)) {
    P.fireT -= dt; if (P.fireT <= 0) { fireBurst(); P.fireT = 1 / 6; }
  }
  // Ambassadors
  const offs = [[-24, -78], [-24, 78], [-70, 0]];
  P.wing.forEach((w, i) => {
    const o = offs[i] || [-70, 0];
    w.x = lerp(w.x, P.x + o[0], Math.min(1, 8 * dt)); w.y = lerp(w.y, P.y + o[1], Math.min(1, 8 * dt));
    w.fireT -= dt;
    if (w.fireT <= 0) { w.fireT = setOn('Reputation') ? 0.25 : 0.5;
      G.bullets.push({ x: w.x + 12, y: w.y, vx: 900, vy: 0, dmg: dmgMul(), r: 7, size: 16, color: COL.cream, pierce: false, hits: null }); }
  });
  // RevUp ring
  if (lvl('revup')) {
    P.ringA += dt * 2.5;
    for (let k = 0; k < 5; k++) {
      const a = P.ringA + k * Math.PI * 2 / 5, sx = P.x + Math.cos(a) * 74, sy = P.y + Math.sin(a) * 74;
      for (const e of G.enemies) if (!e.dead && e.ringT <= 0 && dist2(sx, sy, e.x, e.y) < (e.r + 12) ** 2) { e.ringT = 0.25; damageEnemy(e, 1, 'ring'); }
    }
  }
  // Beacon
  if (lvl('powered')) {
    G.beaconT -= dt;
    if (G.beaconT <= 0 || (G.beacon && G.beacon.dead)) {
      G.beaconT = 0.5;
      G.beacon = G.enemies.filter(e => !e.dead && e.type !== 'balloon' && e.x < W).sort((a, b) => b.hp - a.hp)[0] || null;
    }
  }

  // --- Enemies ---
  for (const e of G.enemies) if (!e.dead) updateEnemy(e, dt);

  // --- Player bullets ---
  for (const bl of G.bullets) {
    bl.x += bl.vx * dt; bl.y += bl.vy * dt;
    if (bl.x > W + 60 || bl.y < -40 || bl.y > H + 40) { bl.dead = true; continue; }
    if (G.boss && bossCollide(bl)) { bl.dead = true; continue; }
    for (const e of G.enemies) {
      if (e.dead || dist2(bl.x, bl.y, e.x, e.y) > (e.r + bl.r) ** 2) continue;
      if (bl.pierce) { if (bl.hits.has(e.id)) continue; bl.hits.add(e.id); }
      if (bulletHit(e, bl)) { bl.dead = true; break; }
    }
  }
  G.bullets = G.bullets.filter(b => !b.dead);

  // --- Enemy bullets and contact ---
  const hc = hitCenter();
  for (const b of G.ebullets) {
    b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < -40 || b.x > W + 40 || b.y < -40 || b.y > H + 40) { b.dead = true; continue; }
    if (b.kind === 'bubble' && lvl('revup') && dist2(b.x, b.y, P.x, P.y) < 95 * 95) { b.dead = true; burst(b.x, b.y, 4, [COL.sky], 120); continue; }
    if (dist2(b.x, b.y, hc.x, hc.y) < (b.r + hc.r) ** 2) {
      b.dead = true;
      if (b.kind === 'bubble') { if (P.inv <= 0) { P.slow = 1; addFloat(P.x, P.y - 56, 'Survey sent: slowed', COL.sky, 13); } }
      else hurtPlayer(b.kind === 'zero' ? 'wall' : 'shot');
    }
  }
  G.ebullets = G.ebullets.filter(b => !b.dead);
  for (const e of G.enemies) {
    if (e.dead || e.type === 'balloon') continue;
    if (dist2(hc.x, hc.y, e.x, e.y) < (e.r * 0.8 + hc.r) ** 2) {
      hurtPlayer(e.type);
      if (['tag', 'bird', 'survey', 'jet'].includes(e.type)) { e.dead = true; burst(e.x, e.y, 8, [COL.cream], 200); }
    }
  }
  if (G.boss && G.boss.dying <= 0) {
    const b = G.boss;
    if (b.phase === 1 && dist2(hc.x, hc.y, 1130, 360) < 75 * 75) hurtPlayer('boss');
    if (b.phase >= 2) { const c = bossCard(b); if (Math.abs(hc.x - c.x) < c.w / 2 && Math.abs(hc.y - c.y) < c.h / 2) hurtPlayer('boss'); }
    if (b.phase === 3 && b.ropeT > 1.5) for (let i = 0; i < 2; i++) if (Math.abs(hc.y - ropeY(b, i, hc.x)) < 14) hurtPlayer('rope');
  }
  G.enemies = G.enemies.filter(e => !e.dead && e.x > -220 && e.x < W + 420 && !(e.type === 'balloon' && e.y < -40));

  // --- Pickups ---
  const R0 = setOn("Marketing") ? 3000 : 160 * (1 + 0.6 * lvl("lead"));
  for (const pk of G.pickups) {
    pk.t += dt; pk.life -= dt;
    const dx = hc.x - pk.x, dy = hc.y - pk.y, d = Math.hypot(dx, dy) || 1;
    const R = R0 + (pk.kind === 'res' ? 40 : 0);
    if (d < R) { const sp = 520 + (R - d) * 2; pk.x += dx / d * sp * dt; pk.y += dy / d * sp * dt; }
    else { pk.vx *= 0.97; pk.vy *= 0.97; pk.x += (pk.vx - 110) * dt; pk.y += (pk.vy + (hc.y - pk.y) * 0.6) * dt; }
    if (d < 34) {
      pk.dead = true;
      if (pk.kind === 'res') {
        G.activated++; addPoints(25 * (lvl('qr') ? 2 : 1));
        addFloat(pk.x, pk.y - 20, '+1 resident activated', COL.bronzeL, 13); SFX.pickup();
      } else { addPoints(pk.val); if (pk.kind !== 'fleck' || Math.random() < 0.2) SFX.pickup(); }
    }
    if (pk.life <= 0 || pk.x < -40) pk.dead = true;
  }
  G.pickups = G.pickups.filter(p => !p.dead);

  // --- Effects ---
  for (const p of G.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; }
  G.parts = G.parts.filter(p => p.t < p.dur);
  for (const f of G.floats) { f.t += dt; f.y -= 26 * dt; }
  G.floats = G.floats.filter(f => f.t < f.dur);
  for (const a of G.arcs) a.t += dt;
  G.arcs = G.arcs.filter(a => a.t < 0.18);
  if (G.popup && (G.popup.t += dt) > G.popup.dur) G.popup = null;
  if (!G.popup && G.runT - G.lastPopupT >= 6) {
    // Show the rival you've hit recently whose lines have been seen least, never the same rival twice running.
    const keys = Object.keys(G.recent).filter(k => G.runT - G.recent[k] < 8);
    const pool = keys.length > 1 ? keys.filter(k => k !== G.lastKey) : keys;
    pool.sort((a, b) => (G.lineIdx[a] || 0) - (G.lineIdx[b] || 0));
    if (pool.length) tryPopup(pool[0]);
  }
  if (G.banner && (G.banner.t += dt) > G.banner.dur) G.banner = null;
  if (G.ring && (G.ring.t += dt) > 0.8) G.ring = null;
  G.shake = Math.max(0, G.shake - 40 * dt);

  if (G.state === 'play' && G.meter >= meterNeed()) openPerk();
}
function bulletHit(e, bl) {
  const d = bl.dmg;
  if (e.type === 'wall' && e.open <= 0 && !lvl('open')) { blocked(bl); return true; }
  if ((e.type === 'velvet' || e.type === 'mini') && !chipOpen(e)) {
    if (lvl('open')) { damageEnemy(e, d * 0.5, 'shot'); return !bl.pierce; }
    blocked(bl); return true;
  }
  damageEnemy(e, d, 'shot');
  if (!meta.settings.reduced) burst(bl.x, bl.y, 2, [COL.cream], 120);
  return !bl.pierce;
}

function update(dt) {
  G.t += dt; input.idle += dt; G.scroll += dt;
  const pad = readPad();
  if (G.state === 'play') updatePlay(dt, pad);
  else if (G.state === 'end') {
    G.endT += dt;
    for (const p of G.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    G.parts = G.parts.filter(p => p.t < p.dur);
  }
  if (BOOTH && input.idle > 30 && !['title', 'play', 'perk'].includes(G.state)) G.state = 'title';
  if (BOOTH && input.idle > 60 && (G.state === 'perk' || G.state === 'pause')) G.state = 'title';
}

// ======================= Background =======================
const BG = (() => {
  const stars = [], far = [], near = [];
  for (let i = 0; i < 90; i++) stars.push({ x: rand(0, W), y: rand(0, 430), r: pick([0.8, 1, 1.4]), a: rand(0.2, 0.6) });
  let x = 0;
  while (x < 1600) { const w = randi(60, 130); far.push({ x, w, h: randi(160, 330) }); x += w + randi(0, 10); }
  x = 0;
  while (x < 2000) {
    const w = randi(90, 170), h = randi(90, 210), wins = [];
    for (let wy = 18; wy < h - 14; wy += 26) for (let wx = 12; wx < w - 16; wx += 22) wins.push({ x: wx, y: wy, r: Math.random() });
    near.push({ x, w, h, wins }); x += w + randi(4, 14);
  }
  return { stars, far, near, farW: 1600, nearW: 2000 };
})();
function drawBackground(lit) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, COL.deep); g.addColorStop(1, COL.navy);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (const s of BG.stars) { ctx.globalAlpha = s.a; ctx.fillStyle = COL.cream; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 0.7; ctx.fillStyle = COL.farB;
  const fo = (G.scroll * 42) % BG.farW;
  for (let rep = 0; rep < 2; rep++) for (const b of BG.far) { const x = b.x - fo + rep * BG.farW; if (x > W || x + b.w < 0) continue; ctx.fillRect(x, H - b.h - 60, b.w, b.h + 60); }
  ctx.globalAlpha = 1;
  const no = (G.scroll * 100) % BG.nearW;
  for (let rep = 0; rep < 2; rep++) for (const b of BG.near) {
    const x = b.x - no + rep * BG.nearW; if (x > W || x + b.w < 0) continue;
    const y0 = H - b.h;
    ctx.fillStyle = COL.forest; ctx.fillRect(x, y0, b.w, b.h);
    ctx.fillStyle = COL.forestTop; ctx.fillRect(x, y0, b.w, 6);
    for (const w of b.wins) { ctx.fillStyle = w.r < lit ? COL.bronzeL : COL.winOff; ctx.fillRect(x + w.x, y0 + w.y, 10, 13); }
  }
}

// ======================= Entity art =======================
function circle(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function drawWall(e, s) {
  ctx.save(); ctx.translate(e.x, e.y); if (s) ctx.scale(s, s);
  fillRR(-70, -8, 140, 40, 18, COL.hedge);
  for (let i = 0; i < 9; i++) circle(-62 + i * 16, -6, 10, COL.hedgeL);
  ctx.fillStyle = COL.grey; ctx.beginPath(); ctx.moveTo(-34, -10); ctx.lineTo(-34, -54); ctx.lineTo(0, -80); ctx.lineTo(34, -54); ctx.lineTo(34, -10); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = COL.greyD; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(-40, -52); ctx.lineTo(0, -86); ctx.lineTo(40, -52); ctx.stroke();
  ctx.fillStyle = COL.greyD; ctx.fillRect(-10, -74, 20, 10); fillRR(-6, -98, 12, 26, 3, COL.greyD);
  const open = e.open > 0;
  if (open) { glow(0, -30, 46, COL.bronzeL, 0.55); fillRR(-10, -42, 20, 26, 2, COL.bronzeL); }
  else {
    fillRR(-10, -42, 20, 26, 2, '#3A4549');
    ctx.strokeStyle = '#C9C2B4'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -40, 6, Math.PI, 0); ctx.stroke();
    fillRR(-7, -40, 14, 11, 2, '#C9C2B4');
  }
  ctx.save(); ctx.translate(30, -30); ctx.rotate(0.24);
  ctx.fillStyle = '#EEEBE5'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(30, 0); ctx.lineTo(38, 9); ctx.lineTo(30, 18); ctx.lineTo(0, 18); ctx.closePath(); ctx.fill();
  text('$0', 15, 14, 11, COL.greyD, 700, 'center');
  ctx.restore(); ctx.restore();
}
function drawBird(e, s) {
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(-(s || 1), s || 1);
  ctx.strokeStyle = COL.pinkD; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(-2, 44); ctx.moveTo(-2, 30); ctx.lineTo(8, 24); ctx.stroke();
  ctx.fillStyle = COL.pink; ctx.beginPath(); ctx.ellipse(0, 0, 18, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COL.pinkD; ctx.beginPath(); ctx.moveTo(-12, -4); ctx.quadraticCurveTo(-22, -6, -26, 2); ctx.lineTo(-10, 4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = COL.pink; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(10, -4); ctx.bezierCurveTo(18, -20, 4, -26, 10, -38); ctx.stroke();
  circle(11, -40, 6, COL.pink);
  ctx.fillStyle = COL.ink; ctx.beginPath(); ctx.moveTo(15, -41); ctx.lineTo(24, -37); ctx.lineTo(17, -34); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawBalloon(e) {
  ctx.strokeStyle = '#C9C2B4'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(e.x, e.y + 13); ctx.lineTo(e.x + 3, e.y + 36); ctx.stroke();
  ctx.fillStyle = e.col; ctx.beginPath(); ctx.ellipse(e.x, e.y, 11, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(e.x - 4, e.y - 5, 3, 4, 0, 0, Math.PI * 2); ctx.fill();
}
function starPath(R, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr_ = i % 2 ? r : R; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr_, Math.sin(a) * rr_); }
  ctx.closePath();
}
const CONF = ['#E98AA5', '#8FC9D9', '#F6D48F', '#A7D7A0'];
function drawConfetti(e, s) {
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(s || 1, s || 1); ctx.rotate(e.rot || 0);
  for (let i = 0; i < 14; i++) { const a = i * Math.PI * 2 / 14; ctx.strokeStyle = CONF[i % 4]; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); ctx.lineTo(Math.cos(a) * 42, Math.sin(a) * 42); ctx.stroke(); }
  starPath(36, 16); ctx.save(); ctx.clip();
  for (let i = -5; i < 6; i++) { ctx.fillStyle = CONF[(i + 10) % 4]; ctx.fillRect(i * 8, -40, 8, 80); }
  ctx.restore(); ctx.restore();
}
function drawSurvey(e, s) {
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(-(s || 1), s || 1);
  fillRR(-16, -20, 32, 40, 4, COL.stone); fillRR(-7, -24, 14, 8, 2, '#7F8A8D');
  for (let i = 0; i < 3; i++) fillRR(-10, -8 + i * 9, 20, 4, 2, COL.muted);
  ctx.fillStyle = COL.sky; rr(14, -12, 28, 20, 6); ctx.fill();
  ctx.beginPath(); ctx.moveTo(22, 6); ctx.lineTo(18, 14); ctx.lineTo(28, 6); ctx.fill();
  ctx.restore();
}
function drawTag(e, s) {
  const label = e.label || C.tagLabels[0];
  ctx.font = `700 15px ${FONT}`; const tw = Math.max(70, ctx.measureText(label).width + 22);
  ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.rot || 0); ctx.scale(s || 1, s || 1); ctx.translate(-tw / 2 + 9, 0);
  ctx.fillStyle = '#EEEBE5'; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(tw - 6, -20); ctx.arcTo(tw, -20, tw, -14, 6); ctx.lineTo(tw, 14); ctx.arcTo(tw, 20, tw - 6, 20, 6); ctx.lineTo(0, 20); ctx.lineTo(-18, 0); ctx.closePath(); ctx.fill();
  circle(-4, 0, 4, COL.navy);
  text(label, tw / 2 + 2, 6, 15, COL.burg, 700, 'center');
  ctx.restore();
}
function drawCard(x, y, s, open, extra) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (open) glow(-66, -10, 90, COL.bronzeL, 0.55);
  fillRR(-130, -82, 260, 164, 16, '#151515'); strokeRR(-130, -82, 260, 164, 16, '#3A3A3A', 2);
  fillRR(-92, -30, 52, 40, 7, open ? COL.bronzeL : '#6E5A30');
  ctx.strokeStyle = '#8A6A28'; ctx.lineWidth = 2; ctx.beginPath();
  ctx.moveTo(-92, -10); ctx.lineTo(-40, -10); ctx.moveTo(-66, -30); ctx.lineTo(-66, 10); ctx.stroke();
  for (let i = 0; i < 4; i++) fillRR(-92 + i * 40, 40, 30, 6, 3, '#2E2E2E');
  if (!open) { ctx.strokeStyle = COL.sky; ctx.globalAlpha = 0.7; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(10, 0, 160, Math.PI * 0.78, Math.PI * 1.22); ctx.stroke(); ctx.globalAlpha = 1; }
  if (extra) extra();
  ctx.restore();
}
function drawStanchions(x, y0, n, gap) {
  for (let i = 0; i < n; i++) {
    const py = y0 + i * gap;
    if (i < n - 1) { ctx.strokeStyle = COL.velvet; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, py - 38); ctx.quadraticCurveTo(x - 34, py + gap / 2 - 30, x, py + gap - 38); ctx.stroke(); }
    fillRR(x - 4, py - 40, 8, 70, 3, COL.bronze); circle(x, py - 44, 8, COL.bronzeL);
    ctx.fillStyle = COL.bronze; ctx.beginPath(); ctx.ellipse(x, py + 32, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
  }
}
function drawJet(e) {
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(-1, 1);
  if (e.vx !== undefined) ctx.rotate(-Math.atan2(e.vy, -e.vx));
  ctx.fillStyle = '#B7B0A3'; ctx.beginPath();
  [[30, 0], [-20, -6], [-28, -22], [-34, -22], [-30, -4], [-34, 0], [-30, 4], [-34, 22], [-28, 22], [-20, 6]].forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](px, py));
  ctx.closePath(); ctx.fill(); circle(18, 0, 3, '#3A3A3A');
  ctx.restore();
}
function drawEnemy(e) {
  switch (e.type) {
    case 'tag': drawTag(e); break;
    case 'wall': drawWall(e); break;
    case 'bird': drawBird(e); break;
    case 'balloon': drawBalloon(e); break;
    case 'confetti': drawConfetti(e); break;
    case 'survey': drawSurvey(e); break;
    case 'velvet': drawCard(e.x, e.y, 0.82, chipOpen(e)); break;
    case 'jet': drawJet(e); break;
    case 'mini': drawStanchions(e.x - 210, e.y - 150, 4, 110); drawCard(e.x, e.y, 1.22, chipOpen(e)); break;
  }
  if (e.stun > 0) { ctx.globalAlpha = 0.5; drawSpark(e.x, e.y - e.r - 10, 16, COL.cream, 0.8, G.t * 3); ctx.globalAlpha = 1; }
  if (e.hitT > 0 && e.r < 50 && !meta.settings.reduced) { ctx.globalAlpha = 0.35; circle(e.x, e.y, e.r * 0.7, COL.cream); ctx.globalAlpha = 1; }
}
function drawBoss() {
  const b = G.boss;
  if (b.phase === 1 || b.gateOpen < 1) {
    const gap = b.phase === 1 ? bossGap(b) : { y: 360, h: 170 + b.gateOpen * 700 };
    const off = b.phase === 1 ? 0 : b.gateOpen * 420;
    ctx.save(); ctx.globalAlpha = 1 - (b.phase === 1 ? 0 : b.gateOpen);
    const panel = (y1, y2) => {
      if (y2 <= y1) return;
      ctx.fillStyle = '#6E5A30'; ctx.fillRect(GATE_X - 4, y1, 36, y2 - y1);
      ctx.fillStyle = COL.bronzeL; for (let i = 0; i < 3; i++) ctx.fillRect(GATE_X + i * 11, y1, 4, y2 - y1);
    };
    panel(60 - off, gap.y - gap.h / 2 - off); panel(gap.y + gap.h / 2 + off, 670 + off);
    if (b.phase === 1) {
      circle(GATE_X + 14, gap.y - gap.h / 2, 9, COL.bronzeL); circle(GATE_X + 14, gap.y + gap.h / 2, 9, COL.bronzeL);
      // core: a brass lock
      glow(1130, 360, 110, COL.bronzeL, 0.35 + 0.1 * Math.sin(G.t * 3));
      ctx.strokeStyle = COL.bronze; ctx.lineWidth = 16; ctx.beginPath(); ctx.arc(1130, 330, 38, Math.PI, 0); ctx.stroke();
      fillRR(1080, 320, 100, 86, 14, b.hitT > 0 ? COL.cream : COL.bronzeL);
      circle(1130, 352, 11, '#3A2A10'); ctx.fillStyle = '#3A2A10'; ctx.fillRect(1126, 356, 8, 26);
    }
    ctx.restore();
  }
  if (b.phase >= 2) {
    if (b.phase === 3) {
      for (let i = 0; i < 2; i++) {
        ctx.globalAlpha = b.ropeT > 1.5 ? 1 : 0.25 + 0.15 * Math.sin(G.t * 10);
        ctx.strokeStyle = COL.velvet; ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.beginPath();
        for (let x = 0; x <= W; x += 16) { const y = ropeY(b, i, x); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
    const open = bossChipOpen(b);
    drawCard(b.cardX, b.cardY, 1.1, open);
    if (b.phase === 2) {
      fillRR(b.cardX - 120, b.cardY + 104, 240, 10, 5, '#24363A');
      fillRR(b.cardX - 120, b.cardY + 104, b.hot > 0 ? 240 : 240 * b.spend / 12, 10, 5, b.hot > 0 ? COL.rust : COL.bronzeL);
      text(b.hot > 0 ? 'Spend meter full' : 'Spend meter', b.cardX, b.cardY + 132, 12, COL.muted, 400, 'center');
    }
  }
}
function drawPickup(pk) {
  const blink = pk.life < 2 && Math.floor(pk.t * 2.5) % 2 === 0;
  if (blink) return;
  if (pk.kind === 'fleck') { ctx.fillStyle = pk.col; ctx.fillRect(pk.x - 3, pk.y - 2, 6, 4); return; }
  if (pk.kind === 'res') {
    glow(pk.x, pk.y, 30, COL.bronzeL, 0.55); doorIcon(pk.x - 9, pk.y - 13, 26, true);
    ctx.globalAlpha = 0.9; circle(pk.x + 8, pk.y - 1, 2.5, COL.cream); ctx.globalAlpha = 1;
    return;
  }
  const s = pk.val >= 25 ? 26 : pk.val >= 10 ? 22 : 18;
  glow(pk.x, pk.y, s, COL.bronzeL, 0.5); drawSpark(pk.x, pk.y, s, COL.bronzeL);
}

// ======================= World render =======================
function drawWorld() {
  ctx.save();
  if (G.shake > 0) ctx.translate(rand(-G.shake, G.shake) * 0.4, rand(-G.shake, G.shake) * 0.4);
  drawBackground(G.litFrac);
  if (G.boss) drawBoss();
  for (const e of G.enemies) if (e.type === 'wall') drawEnemy(e);
  for (const pk of G.pickups) drawPickup(pk);
  for (const e of G.enemies) if (e.type !== 'wall') drawEnemy(e);
  if (G.beacon && !G.beacon.dead) {
    ctx.strokeStyle = COL.bronzeL; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.arc(G.beacon.x, G.beacon.y, G.beacon.r + 16, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  }
  for (const a of G.arcs) { ctx.strokeStyle = COL.cream; ctx.globalAlpha = 1 - a.t / 0.18; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.x1, a.y1); ctx.lineTo((a.x1 + a.x2) / 2 + rand(-12, 12), (a.y1 + a.y2) / 2 + rand(-12, 12)); ctx.lineTo(a.x2, a.y2); ctx.stroke(); ctx.globalAlpha = 1; }
  for (const b of G.ebullets) {
    if (b.kind === 'bubble') { ctx.fillStyle = COL.sky; rr(b.x - 14, b.y - 10, 28, 20, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(b.x + 4, b.y + 8); ctx.lineTo(b.x + 10, b.y + 15); ctx.lineTo(b.x + 10, b.y + 8); ctx.fill(); for (let i = -1; i <= 1; i++) circle(b.x + i * 7, b.y, 2, COL.navy); }
    else if (b.kind === 'zero') { fillRR(b.x - 16, b.y - 9, 32, 18, 4, '#EEEBE5'); text('$0', b.x, b.y + 5, 12, COL.greyD, 700, 'center'); }
    else { glow(b.x, b.y, 14, COL.bronzeL, 0.4); circle(b.x, b.y, b.r, '#E9C46A'); circle(b.x, b.y, b.r * 0.45, COL.cream); }
  }
  for (const bl of G.bullets) { if (bl.charged) glow(bl.x, bl.y, bl.size, COL.bronzeL, 0.5); drawSpark(bl.x, bl.y, bl.size, bl.color); }
  // wingmen, ring, player
  for (const w of P.wing) drawShip(w.x, w.y, 36, meta.trim, 0.95);
  if (lvl('revup')) for (let k = 0; k < 5; k++) { const a = P.ringA + k * Math.PI * 2 / 5; drawSpark(P.x + Math.cos(a) * 74, P.y + Math.sin(a) * 74, 18, COL.bronzeL); }
  if (G.state !== 'end' || G.won) {
    const k = P.h / DOOR_H;
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const tx = P.x - 34.55 * k - 12 - i * 22 + Math.sin(G.t * 20 + i) * 2, ty = P.y + s * (44.45 * k - 3) + (i % 2) * 3;
      drawSpark(tx, ty, Math.max(4, 18 - i * 3.5), i % 2 ? COL.rust : COL.bronzeL, 0.75 - i * 0.16);
    }
    glow(P.x, P.y, P.h * 0.9, COL.rust, 0.28);
    const vis = P.inv > 0 ? (Math.floor(P.inv * 5) % 2 ? 0.35 : 1) : 1;  // 2.5 flashes a second: under the 3 Hz limit
    const bob = Math.sin(G.t * 3) * 3;
    drawShip(P.x, P.y + bob, P.h, P.flash > 0 ? 'cream' : meta.trim, vis);
    if (P.charging) {
      const st = P.chargeStep, steps = chargeSteps().length;
      const sx = P.x + P.h * SPARK_OFFSET_X;
      glow(sx, P.y + bob, 30 + st * 14, COL.bronzeL, 0.35 + st * 0.12);
      if (st) text('×' + (st + 1), sx + 36, P.y - 40, 16, COL.bronzeL, 700, 'center');
      for (let i = 0; i < steps; i++) circle(P.x - 18 + i * 14, P.y + P.h / 2 + 14, 4, i < st ? COL.bronzeL : '#3A4F55');
    }
    if (P.slow > 0) { ctx.globalAlpha = 0.6; drawSurvey({ x: P.x - 10, y: P.y - 64 }, 0.5); ctx.globalAlpha = 1; }
  }
  if (G.ring) { const r = 40 + G.ring.t * 900; ctx.globalAlpha = 1 - G.ring.t / 0.8; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; drawSpark(G.ring.x + Math.cos(a) * r, G.ring.y + Math.sin(a) * r, 22, COL.cream, 1, a); } ctx.globalAlpha = 1; }
  for (const p of G.parts) { ctx.globalAlpha = 1 - p.t / p.dur; ctx.fillStyle = p.col; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot + p.t * 6); ctx.fillRect(-p.size / 4, -p.size / 8, p.size / 2, p.size / 4); ctx.restore(); }
  ctx.globalAlpha = 1;
  for (const f of G.floats) { ctx.globalAlpha = 1 - (f.t / f.dur) ** 2; text(f.s, f.x, f.y, f.size, f.color, 600, 'center'); }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// ======================= HUD =======================
function drawHUD() {
  ctx.fillStyle = 'rgba(15,34,41,0.55)'; ctx.fillRect(0, 0, W, 64);
  for (let i = 0; i < P.maxHearts; i++) doorIcon(28 + i * 34, 18, 28, i < P.hearts);
  const sx = 28 + P.maxHearts * 34 + 16;
  text(P.shieldFull ? 'Shield ready' : 'Shield recharging', sx, 30, 13, P.shieldFull ? COL.cream : COL.muted);
  fillRR(sx, 38, 160, 8, 4, '#24363A');
  fillRR(sx, 38, P.shieldFull ? 160 : 160 * P.shieldCharge / shieldNeed(), 8, 4, P.shieldFull ? COL.cream : COL.muted);
  text('Special', sx + 180, 30, 13, COL.muted);
  for (let i = 0; i < P.specialMax; i++) drawSpark(sx + 190 + i * 22, 44, 20, i < P.special ? COL.cream : '#3A4F55');
  const mt = G.boss ? 'Renewal Day' : (G.endless ? `Renewal Season · ${monthName(G.month)}` : `Month ${G.month} · ${monthName(G.month)}`);
  text(mt, W / 2, 30, 18, COL.cream, 600, 'center');
  const left = G.boss ? 'Defeat the Gatekeeper' : `0:${String(Math.max(0, Math.ceil(G.monthLen - G.monthT))).padStart(2, '0')} left in the month`;
  text(left, W / 2, 52, 13, COL.muted, 400, 'center');
  text(fmt(G.score), W - 76, 32, 24, COL.bronzeL, 700, 'right');
  text(`${fmt(G.points)} points banked`, W - 76, 52, 13, COL.muted, 400, 'right');
  if (lvl('leader') && G.noHitT >= 20) text('Leaderboard ×1.5', W - 76, 80, 13, COL.bronzeL, 600, 'right');
  // pause button
  button(W - 60, 14, 40, 40, '', pauseGame, 'icon');
  ctx.fillStyle = COL.cream; ctx.fillRect(W - 47, 25, 5, 18); ctx.fillRect(W - 38, 25, 5, 18);
  // boss / mini-boss bar
  const mini = G.enemies.find(e => e.type === 'mini' && !e.dead);
  if (G.boss || mini) {
    const hp = G.boss ? G.boss.hp / G.boss.maxhp : mini.hp / mini.maxhp;
    const name = G.boss ? `The Gatekeeper · phase ${G.boss.phase} of 3` : 'The Velvet Rope';
    fillRR(390, 76, 500, 12, 6, '#24363A'); fillRR(390, 76, 500 * Math.max(0, hp), 12, 6, COL.velvet);
    text(name, W / 2, 106, 13, COL.muted, 400, 'center');
  }
  // bottom meter
  ctx.fillStyle = 'rgba(15,34,41,0.75)'; ctx.fillRect(0, H - 44, W, 44);
  const need = meterNeed();
  text('Points meter', 230, H - 17, 13, COL.muted, 400, 'right');
  fillRR(240, H - 26, 800, 10, 5, '#24363A'); fillRR(240, H - 26, 800 * Math.min(1, G.meter / need), 10, 5, COL.bronze);
  text('Next Perk', 1050, H - 17, 13, COL.muted);
  // popup and banner
  if (G.popup) drawPopup(G.popup);
  if (G.banner) drawBanner(G.banner);
  if (input.touch && G.state === 'play') drawTouchControls();
}
function drawPopup(p) {
  const resident = meta.settings.mode === 'resident' || !p.their;
  const w = 640, x = W / 2 - w / 2;
  const slide = Math.min(1, p.t / 0.25), fade = Math.min(1, (p.dur - p.t) / 0.3);
  const y = 76 - (1 - slide) * 30 + (G.boss || G.enemies.some(e => e.type === 'mini') ? 40 : 0);
  ctx.save(); ctx.globalAlpha = Math.max(0, fade);
  const ourLines = wrap(p.ours, w - 150, 17, 600);
  const ourH = Math.max(52, 20 + ourLines.length * 22);
  if (resident) {
    fillRR(x, y, w, ourH, 12, COL.cream); ctx.fillStyle = COL.rust; ctx.fillRect(x, y + 10, 8, ourH - 20);
    text('CasaPerks', x + 22, y + 30, 13, COL.rust, 600);
    ourLines.forEach((l, i) => text(l, x + 130, y + 31 + i * 22, 17, COL.navy, 600));
  } else {
    const h = 46 + ourH;
    fillRR(x, y, w, h, 12, COL.cream);
    fillRR(x, y, w, 46, 12, COL.burg); ctx.fillStyle = COL.burg; ctx.fillRect(x, y + 30, w, 16);
    text('Their model', x + 20, y + 29, 13, COL.peach, 600);
    text(p.their, x + 130, y + 30, 17, COL.cream, 600);
    ctx.fillStyle = COL.rust; ctx.fillRect(x, y + 46, 8, ourH);
    text('CasaPerks', x + 20, y + 46 + 30, 13, COL.rust, 600);
    ourLines.forEach((l, i) => text(l, x + 130, y + 46 + 31 + i * 22, 17, COL.navy, 600));
  }
  ctx.restore();
}
function drawBanner(b) {
  const a = Math.min(1, b.t / 0.3, (b.dur - b.t) / 0.4);
  ctx.save(); ctx.globalAlpha = Math.max(0, a);
  const lines = wrap(b.sub, 640, 15);
  const h = 44 + lines.length * 20;
  fillRR(W / 2 - 360, H - 64 - h, 720, h, 14, 'rgba(15,34,41,0.9)');
  text(b.title, W / 2, H - 64 - h + 30, 19, COL.cream, 600, 'center');
  lines.forEach((l, i) => text(l, W / 2, H - 64 - h + 54 + i * 20, 15, COL.muted, 400, 'center'));
  ctx.restore();
}
function drawTouchControls() {
  const bx = 40, by = H - 190;
  ctx.globalAlpha = input.boostHeld ? 0.9 : 0.55; circle(bx + 55, by + 55, 55, '#24363A');
  drawSpark(bx + 55, by + 48, 34, COL.bronzeL); text('Hold to boost', bx + 55, by + 88, 12, COL.cream, 600, 'center');
  ctx.globalAlpha = 1;
  UI.push({ x: bx, y: by, w: 110, h: 110, hold: on => { input.boostHeld = on; } });
  const sx = W - 150, sy = H - 190;
  ctx.globalAlpha = P.special > 0 ? 0.75 : 0.35; circle(sx + 55, sy + 55, 55, '#24363A');
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; drawSpark(sx + 55 + Math.cos(a) * 22, sy + 50 + Math.sin(a) * 22, 14, COL.cream); }
  text(`Special ×${P.special}`, sx + 55, sy + 92, 12, COL.cream, 600, 'center');
  ctx.globalAlpha = 1;
  UI.push({ x: sx, y: sy, w: 110, h: 110, act: useSpecial });
}

// ======================= Menus =======================
function hover(x, y, w, h) { return input.mx >= x && input.mx <= x + w && input.my >= y && input.my <= y + h; }
function button(x, y, w, h, label, act, style, size) {
  const hv = hover(x, y, w, h);
  UI.push({ x, y, w, h, act });
  size = size || 17;
  if (style === 'icon') { fillRR(x, y, w, h, 10, hv ? 'rgba(255,254,249,0.15)' : 'rgba(255,254,249,0.06)'); return; }
  if (style === 'primary') fillRR(x, y, w, h, h / 2, hv ? '#E8634A' : COL.rust);
  else if (style === 'dark') strokeRR(x, y, w, h, h / 2, hv ? COL.navy : COL.muted, 1.5);
  else { if (hv) fillRR(x, y, w, h, h / 2, 'rgba(255,254,249,0.08)'); strokeRR(x, y, w, h, h / 2, hv ? COL.cream : COL.muted, 1.5); }
  text(label, x + w / 2, y + h / 2 + 1, size, style === 'dark' ? COL.navy : COL.cream, 600, 'center', 'middle');
}
function toggle(x, y, label, sub, on, act) {
  const w = 520, h = 56, hv = hover(x, y, w, h);
  UI.push({ x, y, w, h, act });
  fillRR(x, y, w, h, 12, hv ? 'rgba(255,254,249,0.08)' : 'rgba(255,254,249,0.04)');
  text(label, x + 18, y + 25, 16, COL.cream, 600);
  if (sub) text(sub, x + 18, y + 45, 12, COL.muted);
  fillRR(x + w - 70, y + 16, 52, 26, 13, on ? COL.rust : '#3A4F55');
  circle(on ? x + w - 31 : x + w - 57, y + 29, 10, COL.cream);
}
function dim(a) { ctx.fillStyle = `rgba(15,34,41,${a})`; ctx.fillRect(0, 0, W, H); }
function heading(s, sub) {
  text(s, W / 2, 96, 40, COL.cream, 700, 'center');
  if (sub) text(sub, W / 2, 128, 16, COL.muted, 400, 'center');
}

function drawTitle() {
  drawBackground(0.12); dim(0.25);
  const bob = Math.sin(G.t * 2) * 6;
  glow(380, 330 + bob, 230, COL.rust, 0.35);
  const k = 212 / DOOR_H;
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++)
    drawSpark(380 - 34.55 * k - 16 - i * 30, 330 + bob + s * (44.45 * k - 6), 30 - i * 6, i % 2 ? COL.rust : COL.bronzeL, 0.8 - i * 0.17);
  drawShip(380, 330 + bob, 212, meta.trim);
  text(C.title, 600, 300, 104, COL.cream, 700);
  text(C.tagline, 606, 352, 26, COL.peach);
  button(606, 392, 220, 58, 'Start Run', newRun, 'primary', 20);
  if (!BOOTH) button(842, 392, 190, 58, 'Points Center', () => goScreen('center'));
  text('Survive 12 months to reach Renewal Day.', 606, 490, 15, COL.muted);
  if (meta.bestMonth) text(`Best run: ${meta.bestMonth >= 12 && meta.wins ? 'Renewal Day' : 'Month ' + meta.bestMonth}, ${fmt(meta.bestScore)} score${meta.wins ? ` · ${meta.wins} win${meta.wins > 1 ? 's' : ''}` : ''}`, 606, 518, 15, COL.bronzeL);
  if (G.termMult > 1 && meta.wins) text('Lease Terms active', 606, 544, 13, COL.peach);
  button(W - 300, 18, 130, 40, 'Field Guide', () => goScreen('guide'), 'ghost', 14);
  if (!BOOTH) button(W - 156, 18, 130, 40, 'Settings', () => goScreen('settings'), 'ghost', 14);
  text('Arrows or WASD to fly · Hold Space to charge · E for Surprise and Delight · Esc to pause', 64, H - 22, 13, COL.muted);
  text('Simply Rewarding.', W - 28, H - 22, 14, COL.muted, 400, 'right');
}
const PERK_ICON = {
  amb: (x, y) => { for (let i = -1; i <= 1; i++) drawShip(x + i * 40, y, 40, meta.trim); },
  revup: (x, y) => { for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * Math.PI * 2 / 5; drawSpark(x + Math.cos(a) * 30, y + Math.sin(a) * 30, 20, COL.bronzeL); } },
  home: (x, y) => doorIcon(x - 18, y - 24, 48, true),
  open: (x, y) => { fillRR(x - 34, y - 38, 28, 76, 3, COL.hedge); circle(x - 20, y - 36, 12, COL.hedgeL); drawSpark(x + 10, y, 40, COL.rust); drawSpark(x + 38, y, 26, COL.rust, 0.6); },
  heal: (x, y) => doorIcon(x - 18, y - 24, 48, true)
};
function drawPerk() {
  drawWorld(); drawHUD(); UI = []; dim(0.82);
  heading('Pick a Perk', 'Your Points meter is full. Choose one to keep for this run.');
  G.offers.forEach((p, i) => {
    const x = 150 + i * 340, y = 170, w = 300, h = 380, c = PILLARS[p.pillar];
    const hv = hover(x, y, w, h) || (G.perkSel === i && input.mx < 0);
    UI.push({ x, y, w, h, act: () => choosePerk(i) });
    if (hv) { glow(x + w / 2, y + h / 2, 240, c, 0.25); }
    fillRR(x, y - (hv ? 6 : 0), w, h, 18, COL.cream);
    const yy = y - (hv ? 6 : 0);
    fillRR(x, yy, w, 10, 5, c);
    text(p.pillar, x + 24, yy + 44, 13, COL.greyD, 600);
    text(String(i + 1), x + w - 24, yy + 44, 13, '#B0B7B9', 600, 'right');
    ctx.globalAlpha = 0.22; circle(x + w / 2, yy + 128, 54, c); ctx.globalAlpha = 1;
    (PERK_ICON[p.id] || ((ix, iy) => drawSpark(ix, iy, 70, p.pillar === 'Resident' ? COL.bronze : c)))(x + w / 2, yy + 128);
    text(p.name, x + 24, yy + 232, p.name.length > 16 ? 22 : 26, COL.navy, 700);
    wrap(perkDesc(p), w - 48, 16).forEach((l, j) => text(l, x + 24, yy + 266 + j * 24, 16, COL.ink));
    if (p.id !== 'heal') {
      text(`Level ${lvl(p.id) + 1} of ${p.max}`, x + 24, yy + 330, 13, COL.greyD);
      const pc = picks(p.pillar);
      for (let j = 0; j < 3; j++) circle(x + 220 + j * 20, yy + 326, 6, j < Math.min(3, pc) ? c : COL.stone);
      text(pc >= 3 ? `${p.pillar} fully activated` : `Set of 3 ${p.pillar}: ${SET_BONUS[p.pillar].toLowerCase()}`, x + 24, yy + 356, 11.5, '#7F8A8D');
    }
  });
  if (G.rerolls > 0) button(W / 2 - 70, 590, 140, 44, `Reroll (${G.rerolls})`, reroll, 'ghost', 15);
  if (engineOn()) text('Community Performance Engine online: +20% damage', W / 2, 668, 14, COL.bronzeL, 600, 'center');
}
function drawPause() {
  drawWorld(); drawHUD(); UI = []; dim(0.85);
  heading('Paused', `Month ${G.month} · ${fmt(G.points)} points banked`);
  button(W / 2 - 130, 200, 260, 56, 'Resume', () => { G.state = 'play'; }, 'primary', 18);
  button(W / 2 - 130, 272, 260, 52, 'Field Guide', () => goScreen('guide'));
  button(W / 2 - 130, 336, 260, 52, 'Settings', () => goScreen('settings'));
  button(W / 2 - 130, 400, 260, 52, 'Quit to Title', () => { G.state = 'title'; track('quit', { month: G.month }); });
  // perks held
  const held = PERKS.filter(p => lvl(p.id));
  if (held.length) {
    text('Your perks', W / 2, 500, 14, COL.muted, 600, 'center');
    const line = held.map(p => p.name + (p.max > 1 ? ` ${lvl(p.id)}` : '')).join(' · ');
    wrap(line, 900, 14).forEach((l, i) => text(l, W / 2, 526 + i * 20, 14, COL.cream, 400, 'center'));
  }
}
const GUIDE_ICON = {
  tag: (x, y) => drawTag({ x, y, rot: -0.2 }, 0.8),
  wall: (x, y) => drawWall({ x, y: y + 34, open: 0 }, 0.75),
  flock: (x, y) => { drawBird({ x: x - 26, y: y - 6 }, 0.9); drawBird({ x: x + 26, y: y + 6 }, 0.9); drawBalloon({ x: x + 60, y: y - 26, col: '#F6D48F' }); },
  confetti: (x, y) => drawConfetti({ x, y, rot: 0.2 }, 0.9),
  survey: (x, y) => { drawSurvey({ x: x - 24, y }, 1); drawSurvey({ x: x + 30, y: y + 10 }, 0.85); },
  velvet: (x, y) => { drawCard(x + 20, y, 0.38, true); drawStanchions(x - 50, y - 6, 2, 50); }
};
function drawGuide() {
  drawBackground(0.15); dim(0.88);
  heading('Field Guide', `How each rival model compares. As of ${C.asOf}.`);
  C.guide.forEach((g, i) => {
    const x = 70 + (i % 3) * 390, y = 160 + Math.floor(i / 3) * 250, w = 360, h = 228;
    fillRR(x, y, w, h, 16, 'rgba(255,254,249,0.06)');
    (GUIDE_ICON[g.key] || (() => {}))(x + 70, y + 64);
    text(g.name, x + 150, y + 52, 18, COL.cream, 700);
    wrap(g.model, w - 170, 13).forEach((l, j) => text(l, x + 150, y + 74 + j * 17, 13, COL.peach));
    wrap(g.text, w - 40, 14).forEach((l, j) => text(l, x + 20, y + 140 + j * 20, 14, COL.cream));
  });
  button(W / 2 - 80, H - 72, 160, 46, 'Back', () => { G.state = G.prev; }, 'ghost', 15);
}
function drawSettings() {
  drawBackground(0.15); dim(0.88);
  heading('Settings');
  const s = meta.settings, x = W / 2 - 260;
  toggle(x, 160, 'Resident mode', 'Pop-ups show only the CasaPerks half, with no comparison', s.mode === 'resident', () => { s.mode = s.mode === 'resident' ? 'operator' : 'resident'; saveMeta(); });
  toggle(x, 228, 'Auto-fire', 'Off: hold J or Z to fire. F toggles in play', s.autofire, () => { s.autofire = !s.autofire; saveMeta(); });
  toggle(x, 296, 'Reduced effects', 'Fewer particles and no screen shake', s.reduced, () => { s.reduced = !s.reduced; saveMeta(); });
  toggle(x, 364, 'Sound', 'M toggles in play', s.sound, () => { s.sound = !s.sound; saveMeta(); audioInit(); });
  const help = ['Keyboard: arrows or WASD fly, hold Space to charge, E for Surprise and Delight, Esc to pause',
                'Gamepad: left stick flies, hold A to charge, Y for the special, Start to pause',
                'Touch: drag anywhere to fly, hold the left button to charge, tap the right for the special'];
  help.forEach((l, i) => text(l, W / 2, 470 + i * 24, 13, COL.muted, 400, 'center'));
  button(W / 2 - 80, H - 72, 160, 46, 'Back', () => { G.state = G.prev; }, 'ghost', 15);
}
const UPGRADES = [
  { id: 'hearts', name: 'Extra Occupancy', desc: 'Start every run with one more heart', cost: l => [500, 1500][l], max: 2 },
  { id: 'headstart', name: 'Head Start', desc: 'Begin each run with one random perk', cost: () => 800, max: 1 },
  { id: 'secondlook', name: 'Second Look', desc: 'Two perk rerolls per run instead of one', cost: () => 600, max: 1 }
];
function drawCenter() {
  drawBackground(0.15); dim(0.88);
  heading('Points Center', null);
  text(`${fmt(meta.recycled)} Recycled Points`, W / 2, 130, 18, COL.bronzeL, 600, 'center');
  text('10% of every run\u2019s points carries over here.', W / 2, 152, 13, COL.muted, 400, 'center');
  UPGRADES.forEach((u, i) => {
    const x = 120, y = 186 + i * 76, l = meta.upgrades[u.id], maxed = l >= u.max, cost = maxed ? 0 : u.cost(l);
    fillRR(x, y, 560, 64, 12, 'rgba(255,254,249,0.05)');
    text(u.name + (u.max > 1 ? `  ${l}/${u.max}` : ''), x + 18, y + 28, 16, COL.cream, 600);
    text(u.desc, x + 18, y + 48, 13, COL.muted);
    if (maxed) text('Owned', x + 540, y + 38, 14, COL.green, 600, 'right');
    else if (meta.recycled >= cost) button(x + 400, y + 12, 140, 40, `Buy · ${fmt(cost)}`, () => { meta.recycled -= cost; meta.upgrades[u.id]++; saveMeta(); track('upgrade', { id: u.id }); }, 'primary', 14);
    else text(`${fmt(cost)} needed`, x + 540, y + 38, 14, COL.muted, 400, 'right');
  });
  text('Ship trim', 760, 210, 16, COL.cream, 600);
  ['rust', 'cream', 'bronze'].forEach((t, i) => {
    const x = 760 + i * 140, y = 228, owned = meta.trims[t], sel = meta.trim === t;
    fillRR(x, y, 124, 150, 12, sel ? 'rgba(222,75,46,0.18)' : 'rgba(255,254,249,0.05)');
    if (sel) strokeRR(x, y, 124, 150, 12, COL.rust, 2);
    drawShip(x + 62, y + 62, 70, t, owned ? 1 : 0.3);
    text(TRIMS[t].name, x + 62, y + 124, 14, COL.cream, 600, 'center');
    let sub = sel ? 'Selected' : owned ? 'Tap to use' : t === 'cream' ? '1,000 points' : 'Win once';
    text(sub, x + 62, y + 142, 11, COL.muted, 400, 'center');
    UI.push({ x, y, w: 124, h: 150, act: () => {
      if (owned) { meta.trim = t; saveMeta(); }
      else if (t === 'cream' && meta.recycled >= 1000) { meta.recycled -= 1000; meta.trims.cream = true; meta.trim = 'cream'; saveMeta(); }
    } });
  });
  if (meta.wins > 0) {
    text('Lease Terms', 120, 440, 16, COL.cream, 600);
    text('Harder runs, higher score. +25% score each.', 240, 440, 13, COL.muted);
    const T = meta.terms;
    const items = [['peak', 'Peak Concessions', 'Twice the free-weeks tags'], ['student', 'Student Season', 'Survey Swarms 30% faster'],
                   ['bundled', 'Bundled Market', 'Walled Gardens from month 1'], ['short', 'Short Notice', 'Months last 30 seconds']];
    items.forEach(([k, n, d], i) => toggle(120 + (i % 2) * 540, 458 + Math.floor(i / 2) * 66, n, d, T[k], () => { T[k] = !T[k]; G.termMult = 1 + 0.25 * (T.peak + T.student + T.bundled + T.short); saveMeta(); }));
  } else text('Win a run to unlock Lease Terms: harder runs for a higher score.', 120, 460, 14, COL.muted);
  button(W / 2 - 80, H - 72, 160, 46, 'Back', () => { G.state = G.prev; }, 'ghost', 15);
}
function drawEnd() {
  const won = G.won;
  drawBackground(won ? Math.max(G.litFrac, 0.95) : G.litFrac);
  if (won) {
    const gate = (x, flip) => {
      ctx.save(); ctx.translate(x, 140); ctx.scale(flip ? -1 : 1, 1);
      ctx.fillStyle = '#6E5A30'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-90, 30); ctx.lineTo(-90, 430); ctx.lineTo(0, 400); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = COL.bronzeL; ctx.lineWidth = 5;
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-18 * i - 10, 6 * i + 8); ctx.lineTo(-18 * i - 10, 404 - 6 * i); ctx.stroke(); }
      ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-90, 30); ctx.stroke();
      ctx.restore();
    };
    gate(250, false); gate(1030, true);
    glow(640, 200, 220, COL.bronzeL, 0.3);
  } else dim(0.55);
  for (const p of G.parts) { ctx.globalAlpha = 1 - p.t / p.dur; ctx.fillStyle = p.col; ctx.fillRect(p.x, p.y, 4, 3); }
  ctx.globalAlpha = 1;
  drawShip(640, 186 + Math.sin(G.t * 2) * 4, 104, meta.trim, won ? 1 : 0.55);
  const title = G.endless ? C.endlessTitle : won ? C.winTitle : C.loseTitle;
  text(title, 640, 290, 44, COL.cream, 700, 'center');
  if (!won) text(`You made it to Month ${G.month} · ${monthName(G.month)}.`, 640, 320, 16, COL.muted, 400, 'center');
  fillRR(390, 336, 500, 274, 18, COL.cream);
  text(C.ledgerTitle, 420, 374, 18, COL.navy, 700);
  text(`Run ${meta.runs}`, 860, 374, 13, COL.greyD, 400, 'right');
  const rows = [['Points earned', fmt(G.points)], ['Points recycled for next run', fmt(G.carry)], ['Residents activated', fmt(G.activated)],
                ['Rival programs converted', fmt(G.kills)], ['Months survived', won ? '12 of 12' : `${G.month - 1} of 12`], ['Perks drafted', fmt(G.perkCount)]];
  rows.forEach(([k, v], i) => {
    const y = 410 + i * 31;
    text(k, 420, y, 15, COL.ink); text(v, 860, y, 16, COL.bronze, 700, 'right');
    if (i < 5) { ctx.fillStyle = COL.stone; ctx.fillRect(420, y + 10, 440, 1); }
  });
  ctx.fillStyle = 'rgba(15,34,41,0.8)'; ctx.fillRect(0, 622, W, 98);
  const btns = [['Book a Demo', () => { track('cta_click', { won }); window.open(C.demoUrl, '_blank', 'noopener'); }, 'primary'],
                ['Run It Back', newRun, 'ghost']];
  if (won && !G.endless) btns.push(['Keep Going', keepGoing, 'ghost']);
  if (!BOOTH) btns.push(['Points Center', () => goScreen('center'), 'ghost']);
  const bw = 180, gap = 16, total = btns.length * bw + (btns.length - 1) * gap;
  btns.forEach(([l, a, s], i) => button(W / 2 - total / 2 + i * (bw + gap), 640, bw, 52, l, a, s, 16));
  if (BOOTH) text(C.demoUrl.replace(/^https?:\/\//, ''), W / 2, 712, 13, COL.muted, 400, 'center');
}

// ======================= Main loop =======================
function draw() {
  ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  UI = [];
  switch (G.state) {
    case 'title': drawTitle(); break;
    case 'play': drawWorld(); drawHUD(); break;
    case 'perk': drawPerk(); break;
    case 'pause': drawPause(); break;
    case 'guide': drawGuide(); break;
    case 'settings': drawSettings(); break;
    case 'center': drawCenter(); break;
    case 'end': drawEnd(); break;
  }
  cv.style.cursor = UI.some(b => b.act && hover(b.x, b.y, b.w, b.h)) ? 'pointer' : 'default';
}
G.termMult = 1 + 0.25 * (meta.terms.peak + meta.terms.student + meta.terms.bundled + meta.terms.short);
const STEP = 1 / 60;
let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000) * SPEED; last = now; acc += dt;
  let n = 0; const maxN = Math.ceil(8 * SPEED);
  while (acc >= STEP && n < maxN) { update(STEP); acc -= STEP; n++; }
  if (n >= maxN) acc = 0;
  draw();
  requestAnimationFrame(frame);
}
if (DEBUG) window.__spark = { G, P, meta, newRun, startBoss, bossDamage, openPerk, choosePerk, endRun, addPoints, update, draw };
requestAnimationFrame(frame);
})();
