/** The light in the barn: white and flat from the roof, as it is over ice, and dark past the glass. */
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** What shiny things see: banks of lamps overhead, the crowd as a dim band of color, white ice below. */
function paintRoom() {
  const c = canvasOf(1024, 512), g = c.getContext('2d');
  const s = g.createLinearGradient(0, 0, 0, 512);
  for (const [at, color] of [[0, '#20232b'], [0.3, '#14161c'], [0.42, '#1c1a20'], [0.49, '#2a2529'], [0.5, '#c4d0d8'], [0.56, '#aebcc6'], [1, '#9fb0bb']]) s.addColorStop(at, color);
  g.fillStyle = s; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 900; i++) { g.fillStyle = ['#5a2228', '#3a3038', '#5c5450', '#22304a', '#6a5a50'][i % 5]; g.globalAlpha = 0.5; g.fillRect((i * 389) % 1024, 172 + (i * 53) % 70, 5, 5); }
  g.globalAlpha = 1;
  for (let y = 0; y < 4; y++) for (let k = 0; k < 14; k++) { g.fillStyle = '#ffffff'; g.fillRect(k * 73 + (y % 2) * 30, 26 + y * 30, 44, 10); }
  return c;
}

export function dress(GFX, stage) {
  stage.setRoom(paintRoom());
}
/** What the stage is made with (madness-engine/stage). */
dress.stage = {
  backdrop: '#07080b',
  lights: {
    hemisphere: { sky: '#e6eefc', ground: '#aebccb', intensity: 0.95 },
    key: { color: '#ffffff', intensity: 2.1, from: { x: -0.222, y: 0.923, z: 0.314 } },
    fill: { color: '#dbe8ff', intensity: 0.45, offset: [6, 7, -8] },
  },
  shadowSize: 2048,
};

// Keep the rink's own mirror under the ice. Only High takes another depth pass for contact shadows.
export function setPicture(renderer, quality) {
  renderer.picture = quality === 'low' ? null : {
    tone: 'neutral', exposure: 1.08, bloom: 0.035, contrast: 1.06, saturation: 1.06,
    shadows: '#a8c7ef', highlights: '#fff8ee', vignette: 0.19, sharpen: 0.22,
    spread: 5, reflections: false,
    occlusion: quality === 'high' ? { radius: 0.28, strength: 0.85 } : false,
  };
}
