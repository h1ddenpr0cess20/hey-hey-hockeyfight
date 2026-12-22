/** What is sold on the boards, painted. Each ad is five meters of board, as wide as six and a half times its height. */
import { emblem } from 'madness-engine/people/athlete/art';

const DISPLAY = 'Anton, "Impact", "Haettenschweiler", "Arial Narrow Bold", "Franklin Gothic Bold", sans-serif';
export const AD = Object.freeze({ w: 1300, h: 200, meters: 5 });

/** Words fitted to a box, in the condensed face: `squeeze` narrows them if they are too long for it. */
function words(g, text, x, y, w, h, { fill = '#fff', edge = null, width = 0, face = DISPLAY, weight = '', align = 'center', italic = false } = {}) {
  g.save();
  g.font = `${italic ? 'italic ' : ''}${weight} ${h}px ${face}`;
  g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const k = Math.min(1, w / g.measureText(text).width);
  g.translate(x, y); g.scale(k, 1);
  if (edge) { g.strokeStyle = edge; g.lineWidth = width; g.strokeText(text, 0, 0); }
  g.fillStyle = fill; g.fillText(text, 0, 0);
  g.restore();
}
const SERIF = 'Georgia, "Times New Roman", serif';
const fill = (g, c) => { g.fillStyle = c; g.fillRect(0, 0, AD.w, AD.h); };

/** Each paints itself on a canvas AD.w by AD.h. */
export const ADS = Object.freeze([
  { id: 'swords', paint(g) { fill(g, '#0d0d12'); g.fillStyle = '#c9d2dc'; g.beginPath(); g.moveTo(40, 160); g.lineTo(330, 34); g.lineTo(352, 40); g.lineTo(336, 58); g.lineTo(52, 178); g.fill(); g.fillStyle = '#d8a83a'; g.save(); g.translate(108, 142); g.rotate(-0.42); g.fillRect(-7, -38, 14, 76); g.restore(); words(g, 'SWORDS,', 660, 104, 520, 158, { fill: '#f3ede0' }); words(g, 'MAN.', 1080, 104, 320, 158, { fill: '#f2c14e' }); } },
  { id: 'manga', paint(g) { fill(g, '#ffffff'); g.fillStyle = '#111'; for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2, s = 0.028; g.beginPath(); g.moveTo(230 + 95 * Math.cos(a), 100 + 60 * Math.sin(a)); g.lineTo(230 + 420 * Math.cos(a - s), 100 + 420 * Math.sin(a - s)); g.lineTo(230 + 420 * Math.cos(a + s), 100 + 420 * Math.sin(a + s)); g.fill(); } g.fillStyle = '#fff'; g.fillRect(480, 0, 820, 200); words(g, '!!', 230, 104, 200, 130, { fill: '#e0202a', italic: true }); words(g, 'MANGA,', 745, 104, 480, 160, { fill: '#111', italic: true }); words(g, 'MAN.', 1125, 104, 290, 160, { fill: '#e0202a', italic: true }); } },
  { id: 'madness', paint(g) { fill(g, '#2a0f52'); for (let i = 0; i < 9; i++) { g.strokeStyle = `rgba(255,120,220,${0.15 + i * 0.07})`; g.lineWidth = 7; g.beginPath(); g.arc(150, 100, 12 + i * 15, i * 0.8, i * 0.8 + 4.4); g.stroke(); } words(g, 'MADNESS ENGINE', 760, 104, 960, 142, { fill: '#ffe45c', edge: '#120326', width: 14 }); } },
  { id: 'rocker', paint(g) { fill(g, '#b51f1f'); g.fillStyle = '#e8b13a'; g.fillRect(0, 0, 1300, 14); g.fillRect(0, 186, 1300, 14); words(g, 'ROCK ’N’ ROLLER', 650, 104, 1160, 150, { fill: '#fff6dc', edge: '#3a0808', width: 16, italic: true }); } },
  { id: 'eggscape', paint(g) { fill(g, '#8fd3ef'); g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(170, 106, 58, 76, 0.2, 0, 7); g.fill(); g.strokeStyle = '#6b4a2a'; g.lineWidth = 6; g.beginPath(); g.moveTo(122, 92); g.lineTo(148, 112); g.lineTo(168, 88); g.lineTo(192, 114); g.lineTo(220, 96); g.stroke(); words(g, 'EGGSCAPE', 760, 106, 900, 160, { fill: '#ffb21e', edge: '#7a3a08', width: 16 }); } },
  { id: 'grill', paint(g) { fill(g, '#141414'); for (let i = 0; i < 6; i++) { const x = 70 + i * 34; g.fillStyle = ['#ffcf3a', '#ff8a1e', '#e8341c'][i % 3]; g.beginPath(); g.moveTo(x - 20, 180); g.quadraticCurveTo(x - 24, 100, x + 6, 40 + (i % 2) * 34); g.quadraticCurveTo(x + 2, 100, x + 22, 180); g.fill(); } words(g, 'GRILL', 560, 104, 420, 150, { fill: '#ff8a1e' }); words(g, 'N', 790, 104, 90, 90, { fill: '#fff' }); words(g, 'CHILL', 1040, 104, 420, 150, { fill: '#7fd4ff' }); } },
  { id: 'bodega', paint(g) { fill(g, '#f7c51e'); for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#fff' : '#d12a24'; g.fillRect(i * 100, 0, 100, 46); g.beginPath(); g.arc(i * 100 + 50, 46, 50, 0, Math.PI); g.fill(); } words(g, 'BODEGA', 420, 142, 620, 104, { fill: '#b01712' }); words(g, 'OPEN LATE. NO QUESTIONS.', 1000, 144, 520, 62, { fill: '#1c1c1c' }); } },
  { id: 'dentist', paint(g) { fill(g, '#ffffff'); g.fillStyle = '#2d8f96'; g.fillRect(0, 0, 250, 200); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(70, 60); g.quadraticCurveTo(125, 18, 180, 60); g.quadraticCurveTo(196, 110, 166, 170); g.quadraticCurveTo(150, 174, 142, 120); g.lineTo(108, 120); g.quadraticCurveTo(100, 174, 84, 170); g.quadraticCurveTo(54, 110, 70, 60); g.fill(); words(g, 'DR. GUMS', 560, 70, 520, 108, { fill: '#2d8f96' }); words(g, 'TEETH WHILE YOU WAIT', 560, 156, 540, 54, { fill: '#444' }); words(g, '2 FOR 1', 1080, 106, 360, 150, { fill: '#e0463a' }); } },
  { id: 'storage', paint(g) { fill(g, '#ff7a1a'); g.fillStyle = '#16181c'; for (let i = 0; i < 4; i++) g.fillRect(40 + i * 54, 34, 44, 132); words(g, 'SIN BIN', 550, 104, 470, 160, { fill: '#16181c' }); words(g, 'SELF STORAGE', 1040, 78, 460, 90, { fill: '#fff' }); words(g, 'FIRST 5 MINUTES FREE', 1040, 154, 460, 48, { fill: '#16181c' }); } },
  { id: 'brewing', paint(g) { fill(g, '#103a26'); g.strokeStyle = '#d9b45a'; g.lineWidth = 6; g.strokeRect(14, 14, 1272, 172); g.fillStyle = '#f0b43a'; g.fillRect(80, 62, 84, 104); g.fillStyle = '#fff8e6'; for (const [x, y, r] of [[92, 58, 24], [122, 48, 28], [154, 58, 24]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.strokeStyle = '#f0b43a'; g.lineWidth = 14; g.beginPath(); g.arc(166, 112, 28, -1.4, 1.4); g.stroke(); words(g, 'Loose Tooth', 560, 98, 640, 128, { fill: '#fff8e6', face: SERIF, weight: 'bold', italic: true }); words(g, 'LAGER', 1070, 80, 330, 96, { fill: '#d9b45a' }); words(g, 'GOES DOWN SWINGING', 1070, 150, 350, 44, { fill: '#fff8e6' }); } },
  { id: 'sandwich', paint(g) { fill(g, '#1d3fae'); words(g, 'KNUCKLE', 330, 104, 540, 156, { fill: '#fff', edge: '#0c1c58', width: 14 }); words(g, 'SANDWICHES', 900, 74, 660, 104, { fill: '#ffd83a', edge: '#0c1c58', width: 12 }); words(g, 'FIVE-FINGER COMBO $4.99', 900, 158, 620, 50, { fill: '#fff' }); } },
  { id: 'resurfacing', paint(g) { fill(g, '#dfe9f1'); g.fillStyle = '#2458a8'; g.fillRect(60, 86, 200, 66); g.fillRect(170, 40, 74, 50); g.fillStyle = '#1b1e24'; for (const x of [104, 214]) { g.beginPath(); g.arc(x, 154, 26, 0, 7); g.fill(); } g.fillStyle = '#d8343a'; g.fillRect(60, 104, 200, 12); words(g, 'BIG STEVE’S', 540, 104, 430, 132, { fill: '#2458a8' }); words(g, 'ICE RESURFACING', 1010, 76, 480, 84, { fill: '#1b1e24' }); words(g, 'WE GET THE STAINS OUT', 1010, 152, 480, 50, { fill: '#d8343a' }); } },
]);

export function paintAd(ad) {
  const c = document.createElement('canvas');
  c.width = AD.w; c.height = AD.h;
  const g = c.getContext('2d');
  ad.paint(g);
  // Pucks and sticks have been at it.
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) { const x = Math.random() * AD.w, y = Math.random() * AD.h; g.strokeStyle = `rgba(20,20,24,${0.05 + Math.random() * 0.16})`; g.lineWidth = 1 + Math.random() * 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 90, y + (Math.random() - 0.5) * 12); g.stroke(); }
  return c;
}

/** What is at center ice: crossed sticks in a ring, and whose barn it is. `size` pixels square. */
export function paintCenterIce(size = 2048, { main = '#b3182a', dark = '#14284f', light = '#ffffff' } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), R = size / 2;
  g.translate(R, R);
  const disc = (r, color) => { g.fillStyle = color; g.beginPath(); g.arc(0, 0, r * R, 0, 7); g.fill(); };
  disc(0.98, dark); disc(0.95, light); disc(0.93, main); disc(0.665, light); disc(0.645, dark);
  g.fillStyle = light; g.textAlign = 'center'; g.textBaseline = 'middle';
  const arc = (text, r, from, spread, flip) => {
    g.font = `${R * 0.21}px ${DISPLAY}`;
    const widths = [...text].map((ch) => g.measureText(ch).width + R * 0.018), all = widths.reduce((a, b) => a + b, 0), k = spread / all;
    let a = -spread / 2;
    [...text].forEach((ch, i) => { const m = a + widths[i] * k / 2; a += widths[i] * k; g.save(); g.rotate(from + (flip ? -m : m)); g.translate(0, flip ? r * R : -r * R); g.fillText(ch, 0, 0); g.restore(); });
  };
  arc('HEY, HEY,', 0.8, 0, 1.55, false);
  arc('HOCKEY FIGHT!', 0.8, 0, 2.1, true);
  for (const m of [-1, 1]) { g.save(); g.rotate(m * 1.17); g.translate(0, -0.795 * R); g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = (i % 2 ? 0.034 : 0.082) * R; g[i ? 'lineTo' : 'moveTo'](r * Math.sin(a), -r * Math.cos(a)); } g.fill(); g.restore(); }
  g.drawImage(emblem(1024, 'Sticks', { fill: light, edge: main }), -0.56 * R, -0.56 * R, 1.12 * R, 1.12 * R);
  return c;
}
export { DISPLAY, words };
