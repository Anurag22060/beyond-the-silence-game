import * as THREE from 'three';

// Procedural canvas textures: no external assets, no licensing, tiny download.
let seed = 1337;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')!];
}

function tex(c: HTMLCanvasElement, repeat = 1, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function noise(ctx: CanvasRenderingContext2D, size: number, amount: number, alpha = 1) {
  const img = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * amount;
    img.data[i] = Math.max(0, Math.min(255, img.data[i] + n));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + n));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + n));
    img.data[i + 3] = 255 * alpha;
  }
  ctx.putImageData(img, 0, 0);
}

function blotches(ctx: CanvasRenderingContext2D, size: number, n: number, color: string, minR: number, maxR: number, a: number) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * size, y = rnd() * size, r = minR + rnd() * (maxR - minR);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color.replace('A', String(a)));
    g.addColorStop(1, color.replace('A', '0'));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

export interface TexSet {
  ground: THREE.Texture; road: THREE.Texture; bark: THREE.Texture; wood: THREE.Texture;
  woodDark: THREE.Texture; wallpaper: THREE.Texture; wallpaper2: THREE.Texture; plaster: THREE.Texture;
  brick: THREE.Texture; concrete: THREE.Texture; roof: THREE.Texture; floorTile: THREE.Texture;
  planks: THREE.Texture; leaves: THREE.Texture; metal: THREE.Texture; fabric: THREE.Texture;
  clockFace: THREE.Texture; painting: THREE.Texture; mirror: THREE.Texture; skin: THREE.Texture; burlap: THREE.Texture;
  bumpNoise: THREE.Texture;
}

export function makeTextures(size = 256): TexSet {
  seed = 1337;
  // ---- ground: damp dark earth + moss + leaf litter
  let [c, g] = canvas(size);
  g.fillStyle = '#2b3427'; g.fillRect(0, 0, size, size);
  blotches(g, size, 60, 'rgba(60,80,46,A)', 8, 40, 0.5);
  blotches(g, size, 40, 'rgba(60,44,28,A)', 5, 25, 0.45);
  blotches(g, size, 30, 'rgba(10,12,10,A)', 8, 30, 0.5);
  noise(g, size, 38);
  const ground = tex(c, 90);

  // ---- road asphalt
  [c, g] = canvas(size);
  g.fillStyle = '#383b40'; g.fillRect(0, 0, size, size);
  blotches(g, size, 40, 'rgba(10,10,12,A)', 10, 40, 0.4);
  blotches(g, size, 40, 'rgba(70,72,76,A)', 6, 22, 0.25);
  noise(g, size, 55);
  g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) { g.beginPath(); let x = rnd() * size, y = rnd() * size; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 40; y += (rnd() - 0.2) * 30; g.lineTo(x, y); } g.stroke(); }
  const road = tex(c, 1);

  // ---- bark
  [c, g] = canvas(size);
  g.fillStyle = '#3d3329'; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(${10 + rnd() * 25},${8 + rnd() * 15},${6 + rnd() * 12},0.55)`;
    g.fillRect(rnd() * size, 0, 2 + rnd() * 6, size);
  }
  noise(g, size, 40);
  const bark = tex(c, 1);

  // ---- wood (furniture) and dark wood
  const makeWood = (base: string, line: string): THREE.Texture => {
    const [cc, gg] = canvas(size);
    gg.fillStyle = base; gg.fillRect(0, 0, size, size);
    for (let i = 0; i < 70; i++) {
      gg.strokeStyle = line.replace('A', String(0.12 + rnd() * 0.25));
      gg.lineWidth = 1 + rnd() * 2;
      gg.beginPath(); const y = rnd() * size; gg.moveTo(0, y);
      gg.bezierCurveTo(size * 0.3, y + (rnd() - 0.5) * 12, size * 0.7, y + (rnd() - 0.5) * 12, size, y + (rnd() - 0.5) * 8);
      gg.stroke();
    }
    noise(gg, size, 22);
    return tex(cc, 1);
  };
  const wood = makeWood('#4a3524', 'rgba(20,12,6,A)');
  const woodDark = makeWood('#2a1d15', 'rgba(0,0,0,A)');

  // ---- floor planks
  [c, g] = canvas(size);
  g.fillStyle = '#3a2b1f'; g.fillRect(0, 0, size, size);
  const pw = size / 6;
  for (let i = 0; i < 6; i++) {
    g.fillStyle = `rgb(${50 + rnd() * 22},${36 + rnd() * 16},${24 + rnd() * 12})`;
    g.fillRect(i * pw + 1, 0, pw - 2, size);
    for (let k = 0; k < 8; k++) { g.strokeStyle = 'rgba(15,8,4,0.25)'; g.beginPath(); const y = rnd() * size; g.moveTo(i * pw, y); g.lineTo(i * pw + pw, y + (rnd() - 0.5) * 6); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(i * pw, 0, 1.5, size);
    const sy = rnd() * size; g.fillRect(i * pw, sy, pw, 1.5);
  }
  noise(g, size, 24);
  blotches(g, size, 14, 'rgba(0,0,0,A)', 12, 40, 0.3);
  const planks = tex(c, 1);

  // ---- wallpaper (faded damask stripe) x2
  const makePaper = (a: string, b: string, stain: string): THREE.Texture => {
    const [cc, gg] = canvas(size);
    gg.fillStyle = a; gg.fillRect(0, 0, size, size);
    const step = size / 4;
    for (let x = 0; x < 4; x++) {
      gg.fillStyle = b; gg.fillRect(x * step + step * 0.42, 0, step * 0.16, size);
      for (let y = 0; y < 8; y++) {
        gg.beginPath(); gg.ellipse(x * step + step / 2, y * (size / 8) + size / 16, step * 0.14, size / 28, 0, 0, Math.PI * 2);
        gg.fillStyle = b; gg.globalAlpha = 0.7; gg.fill(); gg.globalAlpha = 1;
      }
    }
    blotches(gg, size, 22, stain, 20, 70, 0.3);
    noise(gg, size, 20);
    return tex(cc, 1);
  };
  const wallpaper = makePaper('#4a4f56', '#3d424a', 'rgba(8,10,6,A)');
  const wallpaper2 = makePaper('#51423d', '#463832', 'rgba(14,10,6,A)');

  // ---- plaster (exterior walls)
  [c, g] = canvas(size);
  g.fillStyle = '#585d60'; g.fillRect(0, 0, size, size);
  blotches(g, size, 50, 'rgba(20,28,22,A)', 12, 60, 0.45);
  blotches(g, size, 30, 'rgba(90,94,96,A)', 8, 40, 0.3);
  noise(g, size, 32);
  const plaster = tex(c, 1);

  // ---- brick
  [c, g] = canvas(size);
  g.fillStyle = '#2a2220'; g.fillRect(0, 0, size, size);
  const bh = size / 10, bw = size / 4;
  for (let y = 0; y < 10; y++) for (let x = -1; x < 5; x++) {
    g.fillStyle = `rgb(${88 + rnd() * 32},${46 + rnd() * 20},${38 + rnd() * 16})`;
    g.fillRect(x * bw + (y % 2) * bw / 2 + 2, y * bh + 2, bw - 4, bh - 4);
  }
  blotches(g, size, 30, 'rgba(10,14,10,A)', 16, 50, 0.5);
  noise(g, size, 28);
  const brick = tex(c, 1);

  // ---- concrete
  [c, g] = canvas(size);
  g.fillStyle = '#4a4d50'; g.fillRect(0, 0, size, size);
  blotches(g, size, 40, 'rgba(20,22,24,A)', 10, 60, 0.4);
  blotches(g, size, 25, 'rgba(100,104,108,A)', 8, 30, 0.25);
  noise(g, size, 34);
  const concrete = tex(c, 1);

  // ---- roof shingles
  [c, g] = canvas(size);
  g.fillStyle = '#1d2024'; g.fillRect(0, 0, size, size);
  const sh = size / 12;
  for (let y = 0; y < 12; y++) for (let x = 0; x < 9; x++) {
    const v = 26 + rnd() * 20;
    g.fillStyle = `rgb(${v},${v + 3},${v + 6})`;
    g.fillRect(x * (size / 8) + (y % 2) * (size / 16), y * sh, size / 8 - 2, sh - 2);
  }
  blotches(g, size, 25, 'rgba(30,50,30,A)', 10, 40, 0.35);
  noise(g, size, 22);
  const roof = tex(c, 1);

  // ---- floor tile (kitchen / cellar)
  [c, g] = canvas(size);
  g.fillStyle = '#16181a'; g.fillRect(0, 0, size, size);
  const ts = size / 4;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const v = ((x + y) % 2) ? 58 : 72;
    g.fillStyle = `rgb(${v + rnd() * 6},${v + 4 + rnd() * 6},${v + 8 + rnd() * 6})`;
    g.fillRect(x * ts + 2, y * ts + 2, ts - 4, ts - 4);
  }
  blotches(g, size, 30, 'rgba(8,8,8,A)', 14, 50, 0.5);
  noise(g, size, 22);
  const floorTile = tex(c, 1);

  // ---- leaves (canopy)
  [c, g] = canvas(size);
  g.fillStyle = '#1b3022'; g.fillRect(0, 0, size, size);
  blotches(g, size, 120, 'rgba(44,84,52,A)', 4, 22, 0.55);
  blotches(g, size, 60, 'rgba(6,14,10,A)', 6, 24, 0.55);
  noise(g, size, 30);
  const leaves = tex(c, 1);

  // ---- metal
  [c, g] = canvas(size);
  g.fillStyle = '#3b4146'; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 80; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.05})`; g.fillRect(0, rnd() * size, size, 1 + rnd() * 2); }
  blotches(g, size, 24, 'rgba(90,50,24,A)', 8, 36, 0.4);
  noise(g, size, 28);
  const metal = tex(c, 1);

  // ---- fabric (bed/sofa)
  [c, g] = canvas(size);
  g.fillStyle = '#4a2f33'; g.fillRect(0, 0, size, size);
  for (let i = 0; i < size; i += 3) { g.fillStyle = `rgba(0,0,0,${0.08 + rnd() * 0.1})`; g.fillRect(i, 0, 1, size); g.fillRect(0, i, size, 1); }
  blotches(g, size, 20, 'rgba(10,6,6,A)', 14, 50, 0.4);
  noise(g, size, 22);
  const fabric = tex(c, 1);

  // ---- clock face (stopped at 3:47)
  [c, g] = canvas(256);
  g.fillStyle = '#c9c2b0'; g.beginPath(); g.arc(128, 128, 120, 0, Math.PI * 2); g.fill();
  blotches(g, 256, 12, 'rgba(60,40,10,A)', 20, 60, 0.4);
  g.strokeStyle = '#22180f'; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 118, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#22180f'; g.font = 'bold 26px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const rom = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  rom.forEach((t, i) => { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; g.fillText(t, 128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); });
  const hand = (ang: number, len: number, w: number) => { g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(ang) * len, 128 + Math.sin(ang) * len); g.stroke(); };
  hand(((3 + 47 / 60) / 12) * Math.PI * 2 - Math.PI / 2, 52, 9);
  hand((47 / 60) * Math.PI * 2 - Math.PI / 2, 82, 6);
  const clockFace = tex(c, 1);

  // ---- painting (portrait with scratched face)
  [c, g] = canvas(256);
  g.fillStyle = '#1d1a14'; g.fillRect(0, 0, 256, 256);
  const bgG = g.createLinearGradient(0, 0, 0, 256); bgG.addColorStop(0, '#2c3228'); bgG.addColorStop(1, '#14170f');
  g.fillStyle = bgG; g.fillRect(8, 8, 240, 240);
  g.fillStyle = '#0b0c0b'; g.beginPath(); g.ellipse(128, 215, 78, 62, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#8c8574'; g.beginPath(); g.ellipse(128, 105, 36, 46, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#0a0a0a'; g.lineWidth = 3;
  for (let i = 0; i < 22; i++) { g.beginPath(); g.moveTo(88 + rnd() * 80, 66 + rnd() * 80); g.lineTo(88 + rnd() * 80, 66 + rnd() * 80); g.stroke(); }
  noise(g, 256, 36);
  const painting = tex(c, 1);

  // ---- mirror (dark glass, subtle gradient)
  [c, g] = canvas(128);
  const mg = g.createLinearGradient(0, 0, 128, 128); mg.addColorStop(0, '#2a3138'); mg.addColorStop(0.5, '#0e1216'); mg.addColorStop(1, '#222a31');
  g.fillStyle = mg; g.fillRect(0, 0, 128, 128);
  blotches(g, 128, 8, 'rgba(120,140,150,A)', 10, 40, 0.15);
  const mirror = tex(c, 1);

  // ---- skin (pale, for characters) and burlap
  [c, g] = canvas(128);
  g.fillStyle = '#9b9a95'; g.fillRect(0, 0, 128, 128);
  blotches(g, 128, 20, 'rgba(60,70,80,A)', 8, 30, 0.4);
  noise(g, 128, 24);
  const skin = tex(c, 1);
  [c, g] = canvas(128);
  g.fillStyle = '#5e4f38'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 128; i += 2) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.25})`; g.fillRect(i, 0, 1, 128); g.fillRect(0, i, 128, 1); }
  noise(g, 128, 30);
  const burlap = tex(c, 1);

  // ---- bump noise (grayscale) used for roughness variation / bump
  [c, g] = canvas(size);
  g.fillStyle = '#808080'; g.fillRect(0, 0, size, size);
  noise(g, size, 120);
  const bumpNoise = tex(c, 1, false);

  return { ground, road, bark, wood, woodDark, wallpaper, wallpaper2, plaster, brick, concrete, roof, floorTile, planks, leaves, metal, fabric, clockFace, painting, mirror, skin, burlap, bumpNoise };
}
