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

function set(x: number, y: number, r: number, g: number, b: number) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = r; px[i + 1] = g; px[i + 2] = b;
}

function fillRect(x0: number, y0: number, x1: number, y1: number, r: number, g: number, b: number) {
  for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) {
    for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) set(x, y, r, g, b);
  }
}

function circle(cx: number, cy: number, rad: number, r: number, g: number, b: number) {
  for (let y = Math.max(0, cy - rad); y <= Math.min(H - 1, cy + rad); y++) {
    for (let x = Math.max(0, cx - rad); x <= Math.min(W - 1, cx + rad); x++) {
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= rad * rad) set(x, y, r, g, b);
    }
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, r: number, g: number, b: number) {
  for (let y = Math.max(0, cy - ry); y <= Math.min(H - 1, cy + ry); y++) {
    for (let x = Math.max(0, cx - rx); x <= Math.min(W - 1, cx + rx); x++) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) set(x, y, r, g, b);
    }
  }
}

function line(x0: number, y0: number, x1: number, y1: number, w: number, r: number, g: number, b: number) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    const x = Math.round(x0 + (x1 - x0) * t);
    const y = Math.round(y0 + (y1 - y0) * t);
    for (let dy = -Math.floor(w / 2); dy <= Math.floor(w / 2); dy++) {
      for (let dx = -Math.floor(w / 2); dx <= Math.floor(w / 2); dx++) set(x + dx, y + dy, r, g, b);
    }
  }
}

// Deterministic PRNG for stars / noodle squiggles.
let seed = 0x9e3779b9;
function rnd() {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return (seed >>> 0) / 4294967296;
}

// --- Background: deep space with stars ---
fillRect(0, 0, W, H, 6, 8, 24);
for (let i = 0; i < 900; i++) {
  const x = Math.floor(rnd() * W);
  const y = Math.floor(rnd() * H);
  const v = 120 + Math.floor(rnd() * 135);
  set(x, y, v, v, Math.min(255, v + 30));
  if (rnd() < 0.25) set(x + 1, y, v, v, v);
}

// --- Window frame: a circular ship window over Earth ---
circle(512, 512, 470, 90, 100, 120);          // frame outer
circle(512, 512, 448, 40, 48, 64);            // frame ring
circle(512, 512, 430, 70, 85, 110);           // inner ring
circle(512, 512, 408, 12, 16, 30);             // glass edge shadow

// --- Earth seen through the window (lower-left quadrant) ---
ellipse(150, 880, 620, 620, 30, 110, 210);    // ocean
ellipse(300, 830, 240, 150, 46, 160, 90);     // landmass
ellipse(120, 980, 200, 110, 60, 170, 100);    // landmass 2
ellipse(480, 950, 180, 90, 46, 160, 90);     // landmass 3 (continents)
ellipse(60, 780, 140, 90, 60, 170, 100);      // landmass 4
ellipse(560, 880, 90, 60, 235, 240, 245);    // extra cloud mass
circle(430, 760, 60, 235, 240, 245);           // cloud
circle(500, 800, 45, 235, 240, 245);
circle(330, 900, 40, 235, 240, 245);
// A storm front curling over the ocean, lit from the west.
ellipse(230, 940, 170, 70, 200, 215, 235);
ellipse(120, 900, 120, 55, 175, 195, 220);
// Atmosphere glow ring
for (let a = 0; a < 3600; a++) {
  const th = (a / 3600) * Math.PI * 2;
  const x = Math.round(150 + Math.cos(th) * 610);
  const y = Math.round(880 + Math.sin(th) * 610);
  if (x >= 0 && x < W && y >= 0 && y < H) set(x, y, 120, 190, 255);
}

// Suit patch: a red-and-white mission roundel on the left sleeve.
circle(545, 430, 26, 230, 235, 245);
circle(545, 430, 18, 210, 50, 50);
circle(545, 430, 9, 230, 235, 245);
// --- Space station interior hint: control panel bottom-right ---
fillRect(760, 820, 1024, 1024, 55, 60, 72);
fillRect(780, 845, 1000, 990, 30, 34, 44);
for (let i = 0; i < 12; i++) {
  const col = i % 4;
  const row = Math.floor(i / 4);
  const cx = 810 + col * 50;
  const cy = 880 + row * 40;
  circle(cx, cy, 12, row === 1 && col === 2 ? 255 : 80 + row * 50, 120 + row * 40, 90);
}
line(760, 820, 1024, 820, 6, 110, 120, 140);

// --- The corgi astronaut (center-right, floating) ---
// Life-support backpack behind the body.
ellipse(880, 420, 90, 130, 190, 198, 210);
ellipse(880, 420, 70, 110, 150, 160, 175);
circle(880, 320, 26, 60, 70, 85);
circle(880, 520, 26, 60, 70, 85);
// Body: white spacesuit with orange corgi chest patch.
ellipse(700, 480, 190, 170, 235, 238, 245);
ellipse(700, 480, 150, 135, 215, 220, 232);
// Corgi chest (orange fur patch) peeking from the suit.
ellipse(700, 520, 110, 95, 240, 140, 60);
ellipse(660, 500, 45, 35, 255, 220, 190); // muzzle patch
// Suit seams and chest controls.
line(620, 380, 780, 380, 5, 160, 170, 185);
line(620, 580, 780, 580, 5, 160, 170, 185);
circle(640, 470, 14, 220, 60, 60);
circle(680, 470, 14, 60, 160, 220);
circle(720, 470, 14, 220, 190, 60);
circle(760, 470, 14, 120, 220, 110);
// Stubby corgi legs in suit boots, kicking in zero-g.
ellipse(600, 640, 55, 40, 235, 238, 245);
ellipse(800, 640, 55, 40, 235, 238, 245);
ellipse(600, 675, 48, 30, 60, 70, 85);
ellipse(800, 675, 48, 30, 60, 70, 85);
// Corgi paws (orange) sticking out of suit sleeves.
ellipse(520, 470, 38, 28, 240, 140, 60);
ellipse(880, 470, 38, 28, 240, 140, 60);
// Head: orange corgi face with big upright ears, inside a helmet bubble.
ellipse(700, 300, 130, 115, 240, 140, 60); // head
ellipse(635, 210, 34, 55, 240, 140, 60);   // left ear
ellipse(765, 210, 34, 55, 240, 140, 60);   // right ear
ellipse(635, 215, 16, 30, 255, 210, 180);  // inner ear
ellipse(765, 215, 16, 30, 255, 210, 180);
ellipse(700, 330, 62, 46, 255, 225, 195);  // muzzle
circle(700, 352, 16, 60, 45, 45);          // nose
circle(655, 285, 13, 30, 25, 25);          // eyes
circle(745, 285, 13, 30, 25, 25);
circle(658, 282, 4, 255, 255, 255);
circle(748, 282, 4, 255, 255, 255);
line(660, 315, 690, 325, 3, 120, 80, 55);  // grin
line(710, 325, 740, 315, 3, 120, 80, 55);
line(700, 352, 700, 335, 3, 120, 80, 55);
ellipse(700, 378, 14, 22, 240, 120, 140);   // tongue sticking out, mid-slurp
line(700, 356, 700, 398, 3, 200, 90, 110);
// Helmet bubble (glass highlight).
for (let a = 0; a < 3600; a++) {
  const th = (a / 3600) * Math.PI * 2;
  const x = Math.round(700 + Math.cos(th) * 170);
  const y = Math.round(300 + Math.sin(th) * 165);
  if (x >= 0 && x < W && y >= 0 && y < H) set(x, y, 200, 225, 255);
}
ellipse(640, 215, 34, 16, 235, 245, 255); // glass glare
// Strap over the shoulder.
line(600, 240, 800, 380, 14, 60, 70, 85);

// --- Floating ramen bowl with chopsticks (bottom-left of corgi) ---
ellipse(430, 760, 150, 60, 200, 205, 215); // bowl rim shadow
ellipse(430, 740, 150, 60, 230, 235, 245); // bowl rim
ellipse(430, 730, 128, 48, 255, 150, 60);  // broth
// Noodle squiggles in the broth.
for (let i = 0; i < 26; i++) {
  const sx = 330 + rnd() * 200;
  const sy = 705 + rnd() * 45;
  line(sx, sy, sx + 20 + rnd() * 30, sy + 6 - rnd() * 12, 5, 245, 220, 130);
}
// Chopsticks held by the corgi's right paw, dipping into the bowl.
line(880, 470, 560, 690, 7, 150, 110, 70);
line(895, 480, 575, 700, 7, 170, 125, 80);
// Steam curls above the bowl.
for (let i = 0; i < 3; i++) {
  const bx = 380 + i * 50;
  for (let t = 0; t < 40; t++) {
    const x = Math.round(bx + Math.sin(t / 6) * 10);
    const y = 690 - t * 3;
    set(x, y, 220, 230, 245);
    set(x + 1, y, 220, 230, 245);
  }
}
// Floating noodle strands drifting in zero-g.
for (let i = 0; i < 8; i++) {
  const sx = 300 + rnd() * 200;
  const sy = 600 + rnd() * 80;
  line(sx, sy, sx + 30 + rnd() * 40, sy - 12 + rnd() * 24, 5, 245, 220, 130);
}
// Window rivets around the frame ring.
for (let a = 0; a < 24; a++) {
  const th = (a / 24) * Math.PI * 2;
  const x = Math.round(512 + Math.cos(th) * 439);
  const y = Math.round(512 + Math.sin(th) * 439);
  circle(x, y, 7, 160, 175, 200);
  circle(x - 2, y - 2, 3, 220, 230, 245);
}
// A floating wrench and a snack packet: zero-g clutter sells the scene.
line(180, 300, 260, 380, 12, 190, 198, 210);
line(180, 300, 260, 380, 6, 120, 130, 145);
ellipse(320, 220, 55, 34, 220, 60, 60);
line(290, 220, 350, 220, 4, 240, 240, 240);

// Floating crumbs and a dropped spoon: the corgi has been at this a while.
circle(260, 520, 6, 245, 220, 130);
circle(300, 560, 5, 245, 220, 130);
line(420, 560, 500, 620, 7, 190, 198, 210);
line(420, 560, 500, 620, 4, 140, 150, 165);
// A warning sticker on the window frame, top right.
fillRect(920, 90, 1000, 130, 230, 190, 60);
fillRect(928, 98, 992, 122, 230, 235, 245);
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

function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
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
