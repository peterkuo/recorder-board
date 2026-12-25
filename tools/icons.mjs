// Original minimalist wooden soprano recorder icon for recorder-board (MIT, TaiOne).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixColor(c1, c2, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(lerp(c1[0], c2[0], k)),
    Math.round(lerp(c1[1], c2[1], k)),
    Math.round(lerp(c1[2], c2[2], k))
  ];
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

const BG = [0x4c, 0x64, 0x52];         // Muji pine green backdrop
const WOOD_L = [0xeb, 0xd1, 0xa7];     // Warm maple wood highlight
const WOOD_R = [0xc5, 0x96, 0x5c];     // Warm pearwood shadow
const WOOD_RING = [0xf5, 0xe8, 0xce];  // Ivory joint ring
const HOLE_INK = [0x2a, 0x25, 0x1e];   // Closed hole charcoal
const HOLE_OPEN = [0xfa, 0xf6, 0xec];  // Open hole cream
const LABIUM = [0x5d, 0x42, 0x28];     // Dark inner windway window

function sdRoundRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function sample(u, v) {
  // Slight diagonal recorder angle (-22 deg) feels natural inside a square icon
  const rad = 0.36;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const dx = u - 0.5, dy = v - 0.5;
  const x = dx * cos - dy * sin;
  const y = dx * sin + dy * cos;

  let col = BG;
  // Subtle rounded inner card warmth ring
  const bgVignette = clamp01((u * u + v * v) * 0.12);
  col = mixColor(BG, [0x3d, 0x52, 0x43], bgVignette);

  // Recorder body width tapers slightly from headjoint to footjoint
  const halfW = lerp(0.088, 0.068, clamp01((y + 0.39) / 0.78));
  const bodyDist = sdRoundRect(x, y, 0, 0, halfW, 0.39, 0.028);
  const footBell = sdRoundRect(x, y, 0, 0.37, 0.082, 0.028, 0.016);
  const headBeak = sdRoundRect(x, y, 0, -0.37, 0.072, 0.048, 0.024);
  const dBody = Math.min(bodyDist, footBell, headBeak);

  if (dBody < 0.008) {
    const shade = clamp01((x / (halfW || 0.08) + 1) * 0.5);
    let wCol = mixColor(WOOD_L, WOOD_R, shade * 0.85 + 0.1);
    // Faint longitudinal highlight near left side
    const hi = Math.exp(-Math.pow((x + halfW * 0.38) / (halfW * 0.25), 2)) * 0.25;
    wCol = mixColor(wCol, [0xff, 0xf6, 0xe4], hi);

    // Joint ring near headjoint and footjoint
    if (Math.abs(y + 0.16) < 0.015 || Math.abs(y - 0.22) < 0.012) {
      wCol = WOOD_RING;
    }
    // Labium window
    const dWin = sdRoundRect(x, y, 0, -0.255, 0.031, 0.036, 0.006);
    if (dWin < 0.004) {
      const aWin = 1 - smoothstep(-0.002, 0.004, dWin);
      wCol = mixColor(wCol, LABIUM, aWin);
    }

    // 5 clear front holes (stylized for small icon legibility)
    const holes = [
      { cy: -0.09, r: 0.028, closed: true },
      { cy: -0.01, r: 0.028, closed: true },
      { cy:  0.07, r: 0.028, closed: true },
      { cy:  0.15, r: 0.028, closed: false },
      { cy:  0.27, r: 0.025, closed: true }
    ];
    for (const h of holes) {
      const dh = Math.hypot(x, y - h.cy) - h.r;
      if (dh < 0.005) {
        const inner = 1 - smoothstep(-0.002, 0.003, dh);
        const rim = 1 - smoothstep(0.002, 0.005, Math.abs(dh));
        const fill = h.closed ? HOLE_INK : HOLE_OPEN;
        wCol = mixColor(wCol, fill, inner);
        if (!h.closed) wCol = mixColor(wCol, HOLE_INK, rim * 0.7);
      }
    }

    const alpha = 1 - smoothstep(-0.003, 0.005, dBody);
    col = mixColor(col, wCol, alpha);
  }

  // Thumb hole badge offset to upper-left (classic recorder chart motif)
  const dt = Math.hypot(u - 0.23, v - 0.31) - 0.056;
  if (dt < 0.008) {
    const a = 1 - smoothstep(-0.003, 0.005, dt);
    col = mixColor(col, HOLE_OPEN, a);
    const ring = 1 - smoothstep(0.004, 0.010, Math.abs(dt));
    col = mixColor(col, WOOD_RING, ring * 0.9);
  }

  return col;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const rowBytes = n * 3 + 1;
  const data = Buffer.alloc(rowBytes * n);
  for (let y = 0; y < n; y++) {
    const base = y * rowBytes + 1;
    for (let x = 0; x < n; x++) {
      // 2x2 supersampling for crisp edges
      let r = 0, g = 0, b = 0;
      for (const oy of [0.25, 0.75]) {
        for (const ox of [0.25, 0.75]) {
          const [cr, cg, cb] = sample((x + ox) / n, (y + oy) / n);
          r += cr; g += cg; b += cb;
        }
      }
      data[base + x * 3] = Math.round(r / 4);
      data[base + x * 3 + 1] = Math.round(g / 4);
      data[base + x * 3 + 2] = Math.round(b / 4);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated icons/app-180.png, app-192.png, app-512.png');
