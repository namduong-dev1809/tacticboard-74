// Procedural CanvasTexture generators for sunlit 1974 turf, Telstar ball, collared jerseys, boards, concrete, and nets.
import * as THREE from '../vendor/three.module.min.js';
import { PALETTE, PITCH, createRng } from './config.js';

function configureTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX > 1 || repeatY > 1) tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function createPitchTexture() {
  const w = 2048;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = createRng(1974);

  // Outer apron grass margin around touchlines
  const marginX = 96;
  const marginY = 64;
  const fieldW = w - marginX * 2;
  const fieldH = h - marginY * 2;

  ctx.fillStyle = '#2A6D3F';
  ctx.fillRect(0, 0, w, h);

  // 14 crisp mowed stripes across the pitch length (rich filmic Kodachrome 1974 emerald)
  const stripes = 14;
  const stripeW = fieldW / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1F6334' : '#2D7E45';
    ctx.fillRect(marginX + i * stripeW, marginY, stripeW + 1, fieldH);
  }

  // Realistic soft shadow falloff cast by the North grandstand canopy onto upper touchline
  const canopyShade = ctx.createLinearGradient(0, 0, 0, marginY + fieldH * 0.28);
  canopyShade.addColorStop(0, 'rgba(10, 26, 15, 0.28)');
  canopyShade.addColorStop(0.55, 'rgba(12, 30, 18, 0.10)');
  canopyShade.addColorStop(1, 'rgba(12, 30, 18, 0)');
  ctx.fillStyle = canopyShade;
  ctx.fillRect(0, 0, w, marginY + fieldH * 0.28);

  // Warm golden-hour diagonal sunlit sheen + subtle north-canopy edge shadow
  const sheen = ctx.createLinearGradient(0, marginY, w, marginY + fieldH);
  sheen.addColorStop(0, 'rgba(255, 224, 150, 0.14)');
  sheen.addColorStop(0.52, 'rgba(255, 245, 210, 0.04)');
  sheen.addColorStop(1, 'rgba(14, 38, 20, 0.12)');
  ctx.fillStyle = sheen;
  ctx.fillRect(marginX, marginY, fieldW, fieldH);

  // Micro-blade turf grain noise + subtle cleat scuff strokes
  for (let i = 0; i < 28000; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const bright = rng() > 0.48;
    ctx.fillStyle = bright ? 'rgba(232, 248, 198, 0.085)' : 'rgba(12, 38, 19, 0.09)';
    ctx.fillRect(x, y, 2 + rng() * 3.5, 1 + rng() * 2);
  }
  for (let i = 0; i < 140; i++) {
    const x = marginX + rng() * fieldW;
    const y = marginY + rng() * fieldH;
    ctx.strokeStyle = 'rgba(116, 94, 58, 0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 26, y + (rng() - 0.5) * 14);
    ctx.stroke();
  }

  // Worn 1974 penalty-box & six-yard dirt patches + center-spot wear
  const paintWear = (cx, cy, rx, ry, alpha) => {
    const g = ctx.createRadialGradient(cx, cy, rx * 0.15, cx, cy, Math.max(rx, ry));
    g.addColorStop(0, `rgba(143, 116, 78, ${alpha})`);
    g.addColorStop(0.65, `rgba(128, 106, 68, ${alpha * 0.5})`);
    g.addColorStop(1, 'rgba(128, 106, 68, 0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const toPxX = (wx) => marginX + ((wx + PITCH.halfL) / PITCH.length) * fieldW;
  const toPxY = (wz) => marginY + ((wz + PITCH.halfW) / PITCH.width) * fieldH;
  const scaleX = fieldW / PITCH.length;
  const scaleY = fieldH / PITCH.width;

  // Goalmouth wear
  paintWear(toPxX(-PITCH.halfL + 1.8), toPxY(0), 3.4 * scaleX, 5.2 * scaleY, 0.42);
  paintWear(toPxX(PITCH.halfL - 1.8), toPxY(0), 3.4 * scaleX, 5.2 * scaleY, 0.42);
  // Penalty spot wear
  paintWear(toPxX(-PITCH.halfL + PITCH.penaltySpotDist), toPxY(0), 1.6 * scaleX, 1.8 * scaleY, 0.28);
  paintWear(toPxX(PITCH.halfL - PITCH.penaltySpotDist), toPxY(0), 1.6 * scaleX, 1.8 * scaleY, 0.28);
  // Center spot subtle wear
  paintWear(toPxX(0), toPxY(0), 2.8 * scaleX, 2.8 * scaleY, 0.14);

  // Crisp hand-rolled 1974 chalk pitch markings
  ctx.strokeStyle = 'rgba(252, 251, 245, 0.94)';
  ctx.fillStyle = 'rgba(252, 251, 245, 0.96)';
  ctx.lineWidth = 7.5;
  ctx.lineJoin = 'miter';

  // Touchlines & goal lines
  ctx.strokeRect(marginX, marginY, fieldW, fieldH);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(toPxX(0), marginY);
  ctx.lineTo(toPxX(0), marginY + fieldH);
  ctx.stroke();

  // Center circle & spot
  ctx.beginPath();
  ctx.ellipse(toPxX(0), toPxY(0), PITCH.centerRadius * scaleX, PITCH.centerRadius * scaleY, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(toPxX(0), toPxY(0), 9, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right penalty boxes, six-yard boxes, penalty spots, and arcs
  for (const dir of [-1, 1]) {
    const goalX = dir === -1 ? -PITCH.halfL : PITCH.halfL;
    const penX = dir === -1 ? -PITCH.halfL : PITCH.halfL - PITCH.penaltyDepth;
    const sixX = dir === -1 ? -PITCH.halfL : PITCH.halfL - PITCH.sixYardDepth;

    ctx.strokeRect(
      toPxX(penX),
      toPxY(-PITCH.penaltyHalfW),
      PITCH.penaltyDepth * scaleX,
      PITCH.penaltyHalfW * 2 * scaleY,
    );
    ctx.strokeRect(
      toPxX(sixX),
      toPxY(-PITCH.sixYardHalfW),
      PITCH.sixYardDepth * scaleX,
      PITCH.sixYardHalfW * 2 * scaleY,
    );

    const spotX = goalX - dir * PITCH.penaltySpotDist;
    ctx.beginPath();
    ctx.arc(toPxX(spotX), toPxY(0), 7.5, 0, Math.PI * 2);
    ctx.fill();

    // Penalty D-arc outside box
    const arcR = 5.4;
    const dx = PITCH.penaltyDepth - PITCH.penaltySpotDist;
    const halfAngle = Math.acos(dx / arcR);
    ctx.beginPath();
    if (dir === -1) {
      ctx.ellipse(toPxX(spotX), toPxY(0), arcR * scaleX, arcR * scaleY, 0, -halfAngle, halfAngle);
    } else {
      ctx.ellipse(toPxX(spotX), toPxY(0), arcR * scaleX, arcR * scaleY, 0, Math.PI - halfAngle, Math.PI + halfAngle);
    }
    ctx.stroke();
  }

  // Corner arcs
  const cR = 1.6;
  const corners = [
    [marginX, marginY, 0, Math.PI * 0.5],
    [marginX + fieldW, marginY, Math.PI * 0.5, Math.PI],
    [marginX + fieldW, marginY + fieldH, Math.PI, Math.PI * 1.5],
    [marginX, marginY + fieldH, Math.PI * 1.5, Math.PI * 2],
  ];
  for (const [cx, cy, a0, a1] of corners) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, cR * scaleX, cR * scaleY, 0, a0, a1);
    ctx.stroke();
  }

  return configureTexture(canvas);
}

// Mowed-stripe directional roughness map: alternating grass cut angles catch golden-hour sun realistically
export function createPitchRoughnessMap() {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = createRng(1975);

  const marginX = 48;
  const marginY = 32;
  const fieldW = w - marginX * 2;
  const fieldH = h - marginY * 2;

  ctx.fillStyle = 'rgb(228,228,228)';
  ctx.fillRect(0, 0, w, h);

  const stripes = 14;
  const stripeW = fieldW / stripes;
  for (let i = 0; i < stripes; i++) {
    // Alternating cut direction: one reflects sun more smoothly (178), next is rougher (224)
    ctx.fillStyle = i % 2 === 0 ? 'rgb(224,224,224)' : 'rgb(176,176,176)';
    ctx.fillRect(marginX + i * stripeW, marginY, stripeW + 1, fieldH);
  }

  for (let i = 0; i < 12000; i++) {
    const v = 175 + Math.floor(rng() * 65);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(rng() * w, rng() * h, 2, 2);
  }
  return configureTexture(canvas, { srgb: false });
}

// Wet-rain roughness map: glossy low-roughness rain puddle blotches catch stadium floodlights realistically
export function createPitchWetRoughnessMap() {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = createRng(1977);

  const marginX = 48;
  const marginY = 32;
  const fieldW = w - marginX * 2;
  const fieldH = h - marginY * 2;

  ctx.fillStyle = 'rgb(142,142,142)';
  ctx.fillRect(0, 0, w, h);

  const stripes = 14;
  const stripeW = fieldW / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgb(138,138,138)' : 'rgb(104,104,104)';
    ctx.fillRect(marginX + i * stripeW, marginY, stripeW + 1, fieldH);
  }

  // Organic rain-soaked puddle sheen patches across the turf
  for (let i = 0; i < 42; i++) {
    const px = marginX + rng() * fieldW;
    const py = marginY + rng() * fieldH;
    const rx = 24 + rng() * 62;
    const ry = 14 + rng() * 34;
    const g = ctx.createRadialGradient(px, py, rx * 0.1, px, py, Math.max(rx, ry));
    g.addColorStop(0, 'rgba(38, 38, 38, 0.82)');
    g.addColorStop(0.6, 'rgba(72, 72, 72, 0.45)');
    g.addColorStop(1, 'rgba(120, 120, 120, 0)');
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return configureTexture(canvas, { srgb: false });
}

// Feathered radial optical bloom sprite for floodlight halos (soft lens glow, never hard-edged circle)
export function createFloodlightHaloTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255, 250, 230, 1.0)');
  g.addColorStop(0.22, 'rgba(255, 240, 200, 0.65)');
  g.addColorStop(0.55, 'rgba(220, 236, 255, 0.22)');
  g.addColorStop(1.0, 'rgba(200, 224, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return configureTexture(canvas, { srgb: true });
}

// Smooth vertical-fading alpha texture for volumetric floodlight cones (no hard rim or saucer edge)
export function createBeamGradientTexture() {
  const w = 64;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  g.addColorStop(0.08, 'rgba(255, 255, 255, 0.85)');
  g.addColorStop(0.45, 'rgba(255, 255, 255, 0.35)');
  g.addColorStop(0.85, 'rgba(255, 255, 255, 0.06)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  return configureTexture(canvas, { srgb: false });
}

// Micro-blade turf bump map for tactile sunlit grass relief
export function createPitchBumpMap() {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = createRng(1976);

  ctx.fillStyle = 'rgb(128,128,128)';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 18000; i++) {
    const v = 70 + Math.floor(rng() * 115);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 2 + rng() * 3);
  }
  return configureTexture(canvas, { repeatX: 8, repeatY: 5, srgb: false });
}

let cachedSoftShadow = null;
// Smooth Gaussian radial shadow texture for realistic feathered player AO & ball optical penumbra
export function createSoftShadowTexture() {
  if (cachedSoftShadow) return cachedSoftShadow;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(6, 16, 9, 0.72)');
  g.addColorStop(0.45, 'rgba(8, 20, 11, 0.42)');
  g.addColorStop(0.78, 'rgba(10, 24, 13, 0.12)');
  g.addColorStop(1.0, 'rgba(10, 24, 13, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  cachedSoftShadow = configureTexture(canvas);
  return cachedSoftShadow;
}

export function createTelstarTexture() {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Warm leather white base
  ctx.fillStyle = '#F7F4EC';
  ctx.fillRect(0, 0, w, h);

  // Subtle stitched panel seams
  ctx.strokeStyle = 'rgba(40, 44, 42, 0.25)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= w; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 32; y < h; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Classic 1974 Telstar 12 black pentagons distributed around the sphere
  const drawPentagon = (cx, cy, r) => {
    ctx.fillStyle = '#141816';
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#333835';
    ctx.lineWidth = 2;
    ctx.stroke();
  };

  // Top & bottom pole bands
  for (let x = 0; x <= w; x += 128) {
    drawPentagon(x, 20, 26);
    drawPentagon(x + 64, h - 20, 26);
  }
  // Upper-mid & lower-mid bands
  for (let i = 0; i < 5; i++) {
    const ux = (i + 0.25) * (w / 5);
    const lx = (i + 0.75) * (w / 5);
    drawPentagon(ux, h * 0.34, 24);
    drawPentagon(lx, h * 0.66, 24);
  }

  return configureTexture(canvas);
}

const jerseyCache = new Map();

export function createJerseyTexture(primary, secondary, collar, number) {
  const key = `${primary}|${secondary}|${collar}|${number}`;
  if (jerseyCache.has(key)) return jerseyCache.get(key);

  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Base jersey cotton
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, w, h);

  // Subtle fabric weave vertical ribbing
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = 0; x < w; x += 6) ctx.fillRect(x, 0, 2, h);

  // Vintage 1974 shoulder / side trim stripes
  ctx.fillStyle = secondary;
  ctx.fillRect(0, 0, 14, h);
  ctx.fillRect(w - 14, 0, 14, h);
  ctx.fillRect(w * 0.5 - 7, 0, 14, h);

  // Collared neckline band at top
  ctx.fillStyle = collar;
  ctx.fillRect(0, 0, w, 24);
  ctx.fillStyle = '#18221B';
  ctx.fillRect(0, 23, w, 4);

  // Determine high-contrast number color
  const isLightJersey = primary.toUpperCase() === '#F3EFE6' || primary.toUpperCase() === '#EBB926' || primary.toUpperCase() === '#E8C547';
  const numColor = isLightJersey ? '#18221B' : '#FCFBF5';
  const numOutline = isLightJersey ? '#FCFBF5' : '#18221B';

  // Front number (left half of cylinder wrap) & Back number (right half)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Large back number
  ctx.font = '900 108px "Arial Black", "Helvetica Neue", sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = numOutline;
  ctx.strokeText(String(number), w * 0.75, h * 0.56);
  ctx.fillStyle = numColor;
  ctx.fillText(String(number), w * 0.75, h * 0.56);

  // Smaller chest number + classic crest dot
  ctx.font = '900 72px "Arial Black", "Helvetica Neue", sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeText(String(number), w * 0.25, h * 0.58);
  ctx.fillText(String(number), w * 0.25, h * 0.58);

  const tex = configureTexture(canvas);
  jerseyCache.set(key, tex);
  return tex;
}

export function createAdBoardTexture(text, bg, fg, accent) {
  const w = 512;
  const h = 112;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Top & bottom editorial accent bars
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 12, w, 12);

  // Crisp ink border
  ctx.strokeStyle = '#18221B';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, w - 6, h - 6);

  // Vintage 1974 bold sans headline
  ctx.fillStyle = fg;
  ctx.font = '900 44px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 2);

  return configureTexture(canvas);
}

export function createConcreteTexture() {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = createRng(7401);

  ctx.fillStyle = PALETTE.concrete;
  ctx.fillRect(0, 0, w, h);

  // Concrete step lines & joints
  for (let y = 0; y < h; y += 32) {
    ctx.fillStyle = 'rgba(40, 38, 32, 0.14)';
    ctx.fillRect(0, y, w, 4);
    ctx.fillStyle = 'rgba(255, 250, 240, 0.16)';
    ctx.fillRect(0, y + 4, w, 3);
  }
  for (let i = 0; i < 4500; i++) {
    const x = rng() * w;
    const y = rng() * h;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(30,28,24,0.09)';
    ctx.fillRect(x, y, 2, 2);
  }

  return configureTexture(canvas, { repeatX: 4, repeatY: 2 });
}

export function createNetTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(250, 248, 242, 0.92)';
  ctx.lineWidth = 5;
  const step = 32;
  for (let i = -size; i < size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, size);
    ctx.lineTo(i + size, 0);
    ctx.stroke();
  }

  return configureTexture(canvas, { repeatX: 5, repeatY: 2 });
}
