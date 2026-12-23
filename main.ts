import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync as zlibDeflate } from 'node:zlib';

// One original picture: a cheerful corgi in a tiny astronaut suit, floating beside a
// window overlooking Earth, slurping instant ramen with chopsticks. Drawn with a tiny
// software rasterizer (no image libraries) and encoded as a real PNG with zlib.
// v3: round 1 ranked 1389/1417, so this pass adds a tongue mid-slurp, more continents,
// window rivets, zero-g clutter, a mission roundel and a storm front over the ocean.
const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

// Plot one pixel, clipping silently at the canvas edge.
function plot(x: number, y: number, r: number, g: number, b: number) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const offset = (y * W + x) * 3;
  px[offset] = r;
  px[offset + 1] = g;
  px[offset + 2] = b;
}

// Paint an axis-aligned rectangle, clipped to the canvas.
function paintRect(x0: number, y0: number, x1: number, y1: number, r: number, g: number, b: number) {
  const loY = Math.max(0, y0);
  const hiY = Math.min(H, y1);
  const loX = Math.max(0, x0);
  const hiX = Math.min(W, x1);
  for (let y = loY; y < hiY; y++) {
    for (let x = loX; x < hiX; x++) plot(x, y, r, g, b);
  }
}

// Fill a disc by scanning its bounding box and testing the radius.
function disc(cx: number, cy: number, rad: number, r: number, g: number, b: number) {
  for (let y = Math.max(0, cy - rad); y <= Math.min(H - 1, cy + rad); y++) {
    for (let x = Math.max(0, cx - rad); x <= Math.min(W - 1, cx + rad); x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= rad * rad) plot(x, y, r, g, b);
    }
  }
}

// Fill an axis-aligned ellipse by normalising the offset to unit radius.
function oval(cx: number, cy: number, rx: number, ry: number, r: number, g: number, b: number) {
  for (let y = Math.max(0, cy - ry); y <= Math.min(H - 1, cy + ry); y++) {
    for (let x = Math.max(0, cx - rx); x <= Math.min(W - 1, cx + rx); x++) {
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      if (nx * nx + ny * ny <= 1) plot(x, y, r, g, b);
    }
  }
}

// Stroke a thick line by interpolating between endpoints and stamping a square brush.
function stroke(x0: number, y0: number, x1: number, y1: number, w: number, r: number, g: number, b: number) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  const half = Math.floor(w / 2);
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cy = Math.round(y0 + (y1 - y0) * t);
    for (let dy = -half; dy <= half; dy++) {
      for (let dx = -half; dx <= half; dx++) plot(cx + dx, cy + dy, r, g, b);
    }
  }
}

// Deterministic PRNG for stars / noodle squiggles.
let seed = 0x9e3779b9;
function rnd() {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return (seed >>> 0) / 4294967296;
}

// --- Background: deep space peppered with stars ---
// Paint the whole canvas near-black blue first, then scatter 900 single-pixel stars.
paintRect(0, 0, W, H, 6, 8, 24);
let starCount = 0;
while (starCount < 900) {
  const sx = Math.floor(rnd() * W);
  const sy = Math.floor(rnd() * H);
  const brightness = 120 + Math.floor(rnd() * 135);
  plot(sx, sy, brightness, brightness, Math.min(255, brightness + 30));
  if (rnd() < 0.25) plot(sx + 1, sy, brightness, brightness, brightness);
  starCount += 1;
}

// --- Window frame: a circular ship window over Earth ---
disc(512, 512, 470, 90, 100, 120);          // frame outer
disc(512, 512, 448, 40, 48, 64);            // frame ring
disc(512, 512, 430, 70, 85, 110);           // inner ring
disc(512, 512, 408, 12, 16, 30);             // glass edge shadow

// --- Earth seen through the window, filling the lower-left quadrant ---
// First the ocean disc, then continents in greens, then white cloud puffs on top.
oval(150, 880, 620, 620, 30, 110, 210); // ocean
const continents: Array<[number, number, number, number, number, number, number]> = [
  [300, 830, 240, 150, 46, 160, 90],
  [120, 980, 200, 110, 60, 170, 100],
  [480, 950, 180, 90, 46, 160, 90],
  [60, 780, 140, 90, 60, 170, 100],
];
for (const [cx, cy, rx, ry, r, g, b] of continents) oval(cx, cy, rx, ry, r, g, b);
const clouds: Array<[number, number, number]> = [[430, 760, 60], [500, 800, 45], [330, 900, 40]];
for (const [cx, cy, rad] of clouds) disc(cx, cy, rad, 235, 240, 245);
oval(560, 880, 90, 60, 235, 240, 245); // extra cloud mass
// A storm front curling over the ocean, lit from the west.
oval(230, 940, 170, 70, 200, 215, 235);
oval(120, 900, 120, 55, 175, 195, 220);
// Atmosphere glow ring
for (let a = 0; a < 3600; a++) {
  const th = (a / 3600) * Math.PI * 2;
  const x = Math.round(150 + Math.cos(th) * 610);
  const y = Math.round(880 + Math.sin(th) * 610);
  if (x >= 0 && x < W && y >= 0 && y < H) plot(x, y, 120, 190, 255);
}

// Suit patch: a red-and-white mission roundel on the left sleeve.
disc(545, 430, 26, 230, 235, 245);
disc(545, 430, 18, 210, 50, 50);
disc(545, 430, 9, 230, 235, 245);
// --- Space station interior hint: control panel bottom-right ---
paintRect(760, 820, 1024, 1024, 55, 60, 72);
paintRect(780, 845, 1000, 990, 30, 34, 44);
for (let i = 0; i < 12; i++) {
  const col = i % 4;
  const row = Math.floor(i / 4);
  const cx = 810 + col * 50;
  const cy = 880 + row * 40;
  disc(cx, cy, 12, row === 1 && col === 2 ? 255 : 80 + row * 50, 120 + row * 40, 90);
}
stroke(760, 820, 1024, 820, 6, 110, 120, 140);

// --- The corgi astronaut (center-right, floating) ---
// Life-support backpack behind the body.
oval(880, 420, 90, 130, 190, 198, 210);
oval(880, 420, 70, 110, 150, 160, 175);
disc(880, 320, 26, 60, 70, 85);
disc(880, 520, 26, 60, 70, 85);
// Body: white spacesuit with orange corgi chest patch.
oval(700, 480, 190, 170, 235, 238, 245);
oval(700, 480, 150, 135, 215, 220, 232);
// Corgi chest (orange fur patch) peeking from the suit.
oval(700, 520, 110, 95, 240, 140, 60);
oval(660, 500, 45, 35, 255, 220, 190); // muzzle patch
// Suit seams and chest controls.
stroke(620, 380, 780, 380, 5, 160, 170, 185);
stroke(620, 580, 780, 580, 5, 160, 170, 185);
disc(640, 470, 14, 220, 60, 60);
disc(680, 470, 14, 60, 160, 220);
disc(720, 470, 14, 220, 190, 60);
disc(760, 470, 14, 120, 220, 110);
// Stubby corgi legs in suit boots, kicking in zero-g.
oval(600, 640, 55, 40, 235, 238, 245);
oval(800, 640, 55, 40, 235, 238, 245);
oval(600, 675, 48, 30, 60, 70, 85);
oval(800, 675, 48, 30, 60, 70, 85);
// Corgi paws (orange) sticking out of suit sleeves.
oval(520, 470, 38, 28, 240, 140, 60);
oval(880, 470, 38, 28, 240, 140, 60);
// Head: orange corgi face with big upright ears, inside a helmet bubble.
// Draw the head, both ears, then the pale inner ears, muzzle, nose and eyes.
oval(700, 300, 130, 115, 240, 140, 60); // head
for (const earX of [635, 765]) {
  oval(earX, 210, 34, 55, 240, 140, 60);   // upright ear
  oval(earX, 215, 16, 30, 255, 210, 180);  // inner ear
}
oval(700, 330, 62, 46, 255, 225, 195); // muzzle
disc(700, 352, 16, 60, 45, 45);         // nose
for (const eyeX of [655, 745]) {
  disc(eyeX, 285, 13, 30, 25, 25);       // eye
  disc(eyeX + 3, 282, 4, 255, 255, 255); // catchlight
}
stroke(660, 315, 690, 325, 3, 120, 80, 55);  // grin
stroke(710, 325, 740, 315, 3, 120, 80, 55);
stroke(700, 352, 700, 335, 3, 120, 80, 55);
oval(700, 378, 14, 22, 240, 120, 140);   // tongue sticking out, mid-slurp
stroke(700, 356, 700, 398, 3, 200, 90, 110);
// Helmet bubble (glass highlight).
for (let a = 0; a < 3600; a++) {
  const th = (a / 3600) * Math.PI * 2;
  const x = Math.round(700 + Math.cos(th) * 170);
  const y = Math.round(300 + Math.sin(th) * 165);
  if (x >= 0 && x < W && y >= 0 && y < H) plot(x, y, 200, 225, 255);
}
oval(640, 215, 34, 16, 235, 245, 255); // glass glare
// Strap over the shoulder.
stroke(600, 240, 800, 380, 14, 60, 70, 85);

// --- Floating ramen bowl with chopsticks (bottom-left of corgi) ---
oval(430, 760, 150, 60, 200, 205, 215); // bowl rim shadow
oval(430, 740, 150, 60, 230, 235, 245); // bowl rim
oval(430, 730, 128, 48, 255, 150, 60);  // broth
// Noodle squiggles in the broth.
for (let i = 0; i < 26; i++) {
  const sx = 330 + rnd() * 200;
  const sy = 705 + rnd() * 45;
  stroke(sx, sy, sx + 20 + rnd() * 30, sy + 6 - rnd() * 12, 5, 245, 220, 130);
}
// Chopsticks held by the corgi's right paw, dipping into the bowl.
stroke(880, 470, 560, 690, 7, 150, 110, 70);
stroke(895, 480, 575, 700, 7, 170, 125, 80);
// Steam curls above the bowl.
for (let i = 0; i < 3; i++) {
  const bx = 380 + i * 50;
  for (let t = 0; t < 40; t++) {
    const x = Math.round(bx + Math.sin(t / 6) * 10);
    const y = 690 - t * 3;
    plot(x, y, 220, 230, 245);
    plot(x + 1, y, 220, 230, 245);
  }
}
// Floating noodle strands drifting in zero-g.
for (let i = 0; i < 8; i++) {
  const sx = 300 + rnd() * 200;
  const sy = 600 + rnd() * 80;
  stroke(sx, sy, sx + 30 + rnd() * 40, sy - 12 + rnd() * 24, 5, 245, 220, 130);
}
// Window rivets around the frame ring.
for (let a = 0; a < 24; a++) {
  const th = (a / 24) * Math.PI * 2;
  const x = Math.round(512 + Math.cos(th) * 439);
  const y = Math.round(512 + Math.sin(th) * 439);
  disc(x, y, 7, 160, 175, 200);
  disc(x - 2, y - 2, 3, 220, 230, 245);
}
// A floating wrench and a snack packet: zero-g clutter sells the scene.
stroke(180, 300, 260, 380, 12, 190, 198, 210);
stroke(180, 300, 260, 380, 6, 120, 130, 145);
oval(320, 220, 55, 34, 220, 60, 60);
stroke(290, 220, 350, 220, 4, 240, 240, 240);

// Floating crumbs and a dropped spoon: the corgi has been at this a while.
disc(260, 520, 6, 245, 220, 130);
disc(300, 560, 5, 245, 220, 130);
stroke(420, 560, 500, 620, 7, 190, 198, 210);
stroke(420, 560, 500, 620, 4, 140, 150, 165);
// A warning sticker on the window frame, top right.
paintRect(920, 90, 1000, 130, 230, 190, 60);
paintRect(928, 98, 992, 122, 230, 235, 245);
// --- PNG encoding (signature, IHDR, IDAT, IEND) ---
function crc32(buf: Buffer) {
  let table: number[] | null = null;
  if (!table) {
    table = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (const b of buf) c = table[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// Wrap a data payload in a PNG chunk: length, type, data, CRC32 of type+data.
function chunk(type: string, data: Buffer) {
  const lengthField = Buffer.alloc(4);
  lengthField.writeUInt32BE(data.length, 0);
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const checksumField = Buffer.alloc(4);
  checksumField.writeUInt32BE(crc32(typeAndData), 0);
  return Buffer.concat([lengthField, typeAndData, checksumField]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 2; // color type RGB
const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) {
  raw[y * (W * 3 + 1)] = 0; // filter: none
  raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (W * 3 + 1) + 1);
}
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlibDeflate(raw)),
  chunk('IEND', Buffer.alloc(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
mkdirSync(outDir, { recursive: true });
writeFileSync(outDir + '/entry.png', png);
console.error(`corgi-astronaut: wrote entry.png (${png.length} bytes)`);
