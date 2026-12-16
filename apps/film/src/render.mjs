// "Welcome to Owluna": a 10 second film drawn in code from one timeline.
// The moon waxes, hollows into the cycle dial, a folded note comes out of it,
// opens, closes, tucks back in, and the dial settles into the sign-in lockup.
//
//   node src/render.mjs --layout tall|wide [--fps 60] [--scale 0.5] [--out file.mp4] [--mute]
//   node src/render.mjs --layout tall --still 5.2 --out frame.png

import { createCanvas, GlobalFonts, Path2D } from '@napi-rs/canvas';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderAudio, rng } from './audio.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (name, fallback) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : fallback);
const layoutName = opt('layout', 'tall');
const fps = Number(opt('fps', 60));
const scale = Number(opt('scale', 1));
const still = opt('still');
const mute = argv.includes('--mute');
const copy = JSON.parse(readFileSync(resolve(opt('config', resolve(here, '../film.json'))), 'utf8'));
const out = resolve(opt('out', resolve(here, `../out/owluna-welcome-${layoutName}.${still ? 'png' : 'mp4'}`)));

// The app's own typeface, from the mobile app's install.
const fontDir = resolve(here, '../../mobile/node_modules/@expo-google-fonts/nunito-sans');
for (const [file, family] of [
  ['800ExtraBold/NunitoSans_800ExtraBold.ttf', 'Nunito ExtraBold'],
  ['700Bold/NunitoSans_700Bold.ttf', 'Nunito Bold'],
  ['600SemiBold/NunitoSans_600SemiBold.ttf', 'Nunito SemiBold'],
  ['600SemiBold_Italic/NunitoSans_600SemiBold_Italic.ttf', 'Nunito SemiBold Italic'],
]) {
  if (!GlobalFonts.registerFromPath(resolve(fontDir, file), family)) throw new Error(`Font missing: ${file}. Run pnpm install.`);
}

// mobileColors.light from @owluna/shared, plus the dial's arc colours from apps/mobile/src/lib/theme.ts.
const C = {
  night: '#22242C', background: '#F0F1F5', surface: '#F6F7FA', text: '#292B34', muted: '#5B6472',
  primary: '#E01472', accentStrong: '#B8155C', accent: '#FF85BC', coral: '#FF686F', blush: '#FFC2DC',
  arcEnd: '#FFA3A4', arcPink: '#FC63A8', highlight: '#FFFFFF', shade: '#BFC5D2',
  moon: '#FFF6E8', dawn: '#EFCFDC', paper: '#FFFDFB', flap: '#FFE6F0',
};

// Anchors per format. Dial poses are [x, y, size]; the card's y is its fold line.
const layouts = {
  tall: {
    W: 1080, H: 1920, moon: [540, 900, 520], note: [540, 520, 330], final: [540, 760, 300],
    card: { x: 540, y: 1180, w: 880, h: 600, font: 54, lift: [110, 0] }, word: { y: 1090, size: 124 }, tag: { y: 1172, size: 46 },
  },
  wide: {
    W: 1920, H: 1080, moon: [960, 540, 520], note: [560, 540, 380], final: [960, 390, 280],
    card: { x: 1270, y: 540, w: 860, h: 560, font: 50, lift: [0, 150] }, word: { y: 700, size: 116 }, tag: { y: 778, size: 44 },
  },
};
const L = layouts[layoutName];
if (!L) throw new Error(`Unknown layout ${layoutName}. Use tall or wide.`);

const SECONDS = 10;
const T = {
  moonIn: [0, 0.7], wax: [0.15, 1.9], drain: [1.9, 2.6], day: [1.85, 2.8], split: [2.6, 3.15], tint: [2.6, 3.0],
  face: [2.95, 3.45], icon: [3.1, 3.7], star: [3.55, 3.8], toNote: [3.45, 4.05], emerge: [3.7, 4.4], unfold: [4.4, 4.9],
  lines: [[4.9, 5.35], [5.15, 5.6], [5.5, 5.95]], fold: [7.2, 7.55], tuck: [7.55, 8.05], settle: [7.75, 8.6],
  word: [8.35, 8.85], tag: 8.6,
};
const pan = (L.card.x / L.W) * 2 - 1;
const events = [
  { at: 0.05, voice: 'air', gain: 0.25 },
  { at: 1.92, voice: 'slide', gain: 0.5 },
  { at: 3.1, voice: 'tap', gain: 0.5, pan: -0.15 },
  { at: 3.3, voice: 'thump', gain: 0.45 },
  { at: 3.72, voice: 'slide', gain: 0.6, pan },
  { at: 4.42, voice: 'crinkle', gain: 0.7, pan },
  { at: 7.2, voice: 'crinkle', gain: 0.5, pan },
  { at: 7.56, voice: 'slide', gain: 0.45, pan: pan / 2 },
  { at: 8.4, voice: 'chime', gain: 0.35 },
];

const TAU = Math.PI * 2;
const clamp = (x) => Math.min(1, Math.max(0, x));
const at = (t, [a, b]) => clamp((t - a) / (b - a));
const smooth = (u) => u * u * (3 - 2 * u);
const out4 = (u) => 1 - (1 - u) ** 4;
const overshoot = (u) => 1 + 2.32 * (u - 1) ** 3 + 1.32 * (u - 1) ** 2;
const lerp = (a, b, u) => a + (b - a) * u;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, u, alpha = 1) => `rgba(${hex(a).map((v, i) => Math.round(lerp(v, hex(b)[i], u))).join(',')},${alpha})`;
const rgba = (h, alpha) => mix(h, h, 0, alpha);

const r = rng(3);
const stars = Array.from({ length: 46 }, () => ({ x: r() * L.W, y: r() * L.H, s: 1.2 + r() * 2.4, phase: r() * TAU }));
const moonStar = ['M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401', 'M18 5h4', 'M20 3v4'].map((d) => new Path2D(d));
const heart = new Path2D('M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.6 1.2 5.3 3.1 1.7-1.9 3.1-3.1 5.3-3.1 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z');

function shadowed(ctx, color, ox, oy, blur, draw) {
  ctx.save();
  Object.assign(ctx, { shadowColor: color, shadowOffsetX: ox * scale, shadowOffsetY: oy * scale, shadowBlur: blur * scale });
  draw();
  ctx.restore();
}

// Shadow cast inward from the rim, like the app's `inset` box shadows.
function insetCircle(ctx, x, y, rad, color, ox, oy, blur) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, TAU);
  ctx.clip();
  shadowed(ctx, color, ox, oy, blur, () => {
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.rect(x - 3 * rad, y - 3 * rad, 6 * rad, 6 * rad);
    ctx.arc(x, y, rad, 0, TAU, true);
    ctx.fill();
  });
  ctx.restore();
}

function arc(ctx, x, y, rad, width, a, b, style) {
  if (b <= a) return;
  ctx.beginPath();
  ctx.arc(x, y, rad, -Math.PI / 2 + TAU * a, -Math.PI / 2 + TAU * b);
  Object.assign(ctx, { lineWidth: width, lineCap: 'round', strokeStyle: style });
  ctx.stroke();
}

function revealText(ctx, text, x, y, size, family, color, u, align = 'center') {
  if (u <= 0) return;
  ctx.save();
  ctx.font = `${size}px "${family}"`;
  Object.assign(ctx, { textAlign: align, fillStyle: color, letterSpacing: family.includes('ExtraBold') ? `${-0.03 * size}px` : '0px' });
  ctx.beginPath();
  ctx.rect(-1e4, y - size * 1.3, 2e4, size * 1.6); // baseline mask with room for descenders
  ctx.clip();
  ctx.globalAlpha *= clamp(u * 1.6);
  ctx.fillText(text, x, y + size * 0.7 * (1 - out4(u)));
  ctx.restore();
}

// Shrink a line only if the copy is longer than the space, measured in the real face.
function fit(ctx, text, family, size, maxWidth) {
  ctx.font = `${size}px "${family}"`;
  const width = ctx.measureText(text).width;
  return width > maxWidth ? size * (maxWidth / width) : size;
}

function pose(t) {
  const [m, n, f] = [L.moon, L.note, L.final];
  const a = smooth(at(t, [T.toNote[0], T.toNote[1]]));
  const b = at(t, T.settle);
  return [
    lerp(lerp(m[0], n[0], a), f[0], smooth(b)),
    lerp(lerp(m[1], n[1], a), f[1], smooth(b)),
    lerp(lerp(m[2], n[2], a), f[2], overshoot(b)),
  ];
}

function drawMoon(ctx, x, y, rad, phase, glow) {
  ctx.fillStyle = rgba(C.moon, 0.07); // earthshine on the dark side
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, TAU);
  ctx.fill();
  const lit = new Path2D();
  lit.arc(x, y, rad, -Math.PI / 2, Math.PI / 2, false);
  lit.ellipse(x, y, Math.max(0.01, rad * Math.abs(1 - 2 * phase)), rad, 0, Math.PI / 2, -Math.PI / 2, phase < 0.5);
  lit.closePath();
  shadowed(ctx, rgba('#FFE9C9', 0.55 * glow), 0, 0, rad * 0.5, () => {
    ctx.fillStyle = C.moon;
    ctx.fill(lit);
  });
  ctx.save();
  ctx.clip(lit);
  ctx.fillStyle = rgba('#EADCC8', 0.45);
  for (const [cx, cy, cr] of [[0.28, -0.3, 0.16], [-0.22, 0.25, 0.11], [0.4, 0.32, 0.08], [-0.05, -0.05, 0.06]]) {
    ctx.beginPath();
    ctx.arc(x + cx * rad, y + cy * rad, cr * rad, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawDial(ctx, t, x, y, S) {
  const day = smooth(at(t, T.day));
  const R = S / 2;
  const ringR = S * 0.445;
  const stroke = S * 0.098;
  const k = S / 300; // the app's shadows are tuned for a dial about 300 px wide

  ctx.save();
  ctx.globalAlpha = out4(at(t, T.moonIn));
  if (day > 0) {
    ctx.save();
    ctx.globalAlpha *= day;
    ctx.fillStyle = C.background;
    ctx.beginPath();
    ctx.arc(x, y, R, 0, TAU);
    ctx.fill();
    insetCircle(ctx, x, y, R, rgba(C.shade, 0.75), 5 * k, 7 * k, 12 * k);
    insetCircle(ctx, x, y, R, C.highlight, -6 * k, -7 * k, 12 * k);
    ctx.restore();
  }

  const drain = smooth(at(t, T.drain));
  if (drain === 0) {
    drawMoon(ctx, x, y, R, lerp(0.12, 1, smooth(at(t, T.wax))), 1);
  } else if (drain < 1) {
    // The light drains from the middle and leaves a ring exactly where the dial's track sits.
    shadowed(ctx, rgba('#FFE9C9', 0.55 * (1 - day)), 0, 0, R * 0.5, () => {
      ctx.fillStyle = mix(C.moon, C.blush, drain);
      ctx.beginPath();
      ctx.arc(x, y, lerp(R, ringR + stroke / 2, drain), 0, TAU);
      ctx.arc(x, y, lerp(0, ringR - stroke / 2, drain), 0, TAU, true);
      ctx.fill();
    });
  } else {
    // The ring parts into the period arc and the cycle-so-far arc, as on the home dial.
    const split = smooth(at(t, T.split));
    const tint = smooth(at(t, T.tint));
    const gap = (split * stroke * 0.78) / (TAU * ringR);
    const end = lerp(1, 0.8, split);
    const box = (fx, fy) => [x - ringR + 2 * ringR * fx, y - ringR + 2 * ringR * fy];
    const period = ctx.createLinearGradient(...box(1, 0.5), ...box(0.76, 0.92));
    period.addColorStop(0, C.coral);
    period.addColorStop(1, C.arcEnd);
    const cycle = ctx.createLinearGradient(...box(0, 0.5), ...box(0.88, 0.7));
    cycle.addColorStop(0, C.blush);
    cycle.addColorStop(0.65, C.accent);
    cycle.addColorStop(1, C.arcPink);
    for (const [alpha, p, c] of [[1 - tint, C.blush, C.blush], [tint, period, cycle]]) {
      if (alpha <= 0) continue;
      ctx.save();
      ctx.globalAlpha *= alpha;
      arc(ctx, x, y, ringR, stroke, 0, 0.2 - gap, p);
      arc(ctx, x, y, ringR, stroke, 0.2 + gap, end, c);
      ctx.restore();
    }
  }

  const face = at(t, T.face);
  if (face > 0) {
    const fr = S * 0.37 * lerp(0.82, 1, overshoot(face));
    ctx.save();
    ctx.globalAlpha *= out4(face);
    const disc = () => {
      ctx.fillStyle = C.surface;
      ctx.beginPath();
      ctx.arc(x, y, fr, 0, TAU);
      ctx.fill();
    };
    shadowed(ctx, C.highlight, -4 * k, -4 * k, 10 * k, disc);
    shadowed(ctx, rgba(C.shade, 0.53), 5 * k, 6 * k, 13 * k, disc);
    const size = S * 0.393;
    ctx.translate(x - size / 2, y - size / 2);
    ctx.scale(size / 24, size / 24);
    Object.assign(ctx, { lineWidth: 1.6, lineCap: 'round', lineJoin: 'round', strokeStyle: C.accentStrong });
    ctx.setLineDash([70 * smooth(at(t, T.icon)), 200]);
    ctx.stroke(moonStar[0]);
    ctx.setLineDash([]);
    ctx.globalAlpha *= at(t, T.star);
    moonStar.slice(1).forEach((p) => ctx.stroke(p));
    ctx.restore();
  }
  ctx.restore();
}

function drawCard(ctx, t, [fromX, fromY]) {
  const emerge = at(t, T.emerge);
  const tuck = at(t, T.tuck);
  if (emerge <= 0 || tuck >= 1) return;
  const { x, y, w, h, font, lift } = L.card;
  const u = tuck > 0 ? 1 - smooth(tuck) : out4(emerge);
  const s = lerp(0.15, 1, u);
  const half = h / 2;
  const rad = 28;
  const k = (w / 600) * s; // shadows ignore the transform, so scale them by hand
  const theta = Math.PI * (smooth(at(t, T.unfold)) - smooth(at(t, T.fold)));
  const c = Math.cos(theta);

  ctx.save();
  ctx.globalAlpha = tuck > 0 ? clamp((1 - tuck) / 0.35) : clamp(emerge / 0.25);
  ctx.translate(lerp(fromX, x, u) + lift[0] * Math.sin(Math.PI * u), lerp(fromY, y, u) - lift[1] * Math.sin(Math.PI * u));
  ctx.scale(s, s);

  // One silhouette for the shadow, so the fold line never shows a seam.
  const top = c < 0 ? -half * -c : 0;
  const silhouette = () => {
    ctx.fillStyle = C.paper;
    ctx.beginPath();
    ctx.roundRect(-w / 2, top, w, half - top, [rad * Math.max(0, -c), rad * Math.max(0, -c), rad, rad]);
    ctx.fill();
  };
  shadowed(ctx, C.highlight, -4 * k, -4 * k, 10 * k, silhouette);
  shadowed(ctx, rgba(C.shade, 0.6), 6 * k, 8 * k, 18 * k, silhouette);

  const lineSize = fit(ctx, copy.note[0], 'Nunito SemiBold Italic', font, w * 0.84);
  const line2Size = fit(ctx, copy.note[1] ?? '', 'Nunito SemiBold Italic', font, w * 0.84);
  revealText(ctx, copy.note[1] ?? '', 0, h * 0.1, Math.min(lineSize, line2Size), 'Nunito SemiBold Italic', C.text, at(t, T.lines[1]));
  revealText(ctx, copy.signoff, w * 0.36, h * 0.32, font * 0.8, 'Nunito Bold', C.primary, at(t, T.lines[2]), 'right');
  ctx.fillStyle = rgba(C.shade, 0.35);
  ctx.fillRect(-w / 2 + rad, -1, w - 2 * rad, 2); // crease

  if (c > 1e-4) {
    // Closed flap, outside face up: blush paper with a small heart.
    ctx.save();
    ctx.scale(1, c);
    ctx.fillStyle = C.flap;
    ctx.beginPath();
    ctx.roundRect(-w / 2, 0, w, half, [0, 0, rad, rad]);
    ctx.fill();
    ctx.translate(-54, half / 2 - 54);
    ctx.scale(4.5, 4.5);
    ctx.fillStyle = C.primary;
    ctx.fill(heart);
    ctx.restore();
  } else if (c < -1e-4) {
    // Open flap, inside face up: the first line of the note.
    ctx.save();
    ctx.scale(1, -c);
    ctx.fillStyle = C.paper;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -half, w, half, [rad, rad, 0, 0]);
    ctx.fill();
    revealText(ctx, copy.note[0], 0, -h * 0.12, Math.min(lineSize, line2Size), 'Nunito SemiBold Italic', C.text, at(t, T.lines[0]));
    ctx.restore();
  }
  // Light falls off the flap as it turns edge-on.
  if (Math.abs(c) < 1) {
    ctx.fillStyle = `rgba(41,43,52,${0.12 * Math.sin(theta)})`;
    ctx.beginPath();
    ctx.rect(-w / 2, c > 0 ? 0 : -half * -c, w, half * Math.abs(c));
    ctx.fill();
  }
  ctx.restore();
}

function drawLockup(ctx, t) {
  revealText(ctx, copy.wordmark, L.W / 2, L.word.y, L.word.size, 'Nunito ExtraBold', C.text, at(t, T.word));
  const size = fit(ctx, copy.tagline, 'Nunito SemiBold', L.tag.size, L.W * 0.86);
  ctx.font = `${size}px "Nunito SemiBold"`;
  const words = copy.tagline.split(' ');
  const space = ctx.measureText(' ').width;
  let x = L.W / 2 - ctx.measureText(copy.tagline).width / 2;
  words.forEach((word, i) => {
    revealText(ctx, word, x, L.tag.y, size, 'Nunito SemiBold', C.muted, at(t, [T.tag + i * 0.1, T.tag + i * 0.1 + 0.45]), 'left');
    ctx.font = `${size}px "Nunito SemiBold"`;
    x += ctx.measureText(word).width + space;
  });
}

const W = Math.round(L.W * scale / 2) * 2;
const H = Math.round(L.H * scale / 2) * 2;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');

function frame(t) {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.globalAlpha = 1;
  const day = smooth(at(t, T.day));
  // Night to day through a pink dawn, so the midpoint is never a flat grey.
  ctx.fillStyle = day < 0.5 ? mix(C.night, C.dawn, day * 2) : mix(C.dawn, C.background, day * 2 - 1);
  ctx.fillRect(0, 0, L.W, L.H);
  const twinkleIn = out4(at(t, T.moonIn)) * (1 - day);
  for (const star of stars) {
    if (twinkleIn <= 0) break;
    ctx.fillStyle = rgba(C.moon, twinkleIn * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.2 + star.phase))));
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.s, 0, TAU);
    ctx.fill();
  }
  const [x, y, S] = pose(t);
  drawCard(ctx, t, [x, y]); // under the dial, so the note slides out from behind it
  drawDial(ctx, t, x, y, S);
  drawLockup(ctx, t);
}

mkdirSync(dirname(out), { recursive: true });
if (still !== undefined) {
  frame(Number(still));
  writeFileSync(out, canvas.encodeSync('png'));
  console.log(out);
} else {
  const wav = out.replace(/\.mp4$/, '.wav');
  if (!mute) writeFileSync(wav, renderAudio(events, SECONDS));
  const ff = spawn('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(fps), '-i', '-',
    ...(mute ? [] : ['-i', wav, '-c:a', 'aac', '-b:a', '256k', '-ar', '48000']),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-t', String(SECONDS), '-movflags', '+faststart', out,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const total = Math.round(SECONDS * fps);
  for (let i = 0; i < total; i++) {
    frame(i / fps);
    if (!ff.stdin.write(canvas.data())) await once(ff.stdin, 'drain');
    if (i % fps === 0) process.stdout.write(`\r${i}/${total}`);
  }
  ff.stdin.end();
  const [code] = await once(ff, 'close');
  if (code !== 0) throw new Error(`ffmpeg exited with ${code}`);
  console.log(`\r${out}`);
}
