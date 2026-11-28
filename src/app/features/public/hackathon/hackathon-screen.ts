import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { HAIR, INK, SHIRT, SKIN } from '../raffle/components/raffle-world/raffle-world';

/** Lienzo lógico: se dibuja en "píxeles" de 480×270 y se agranda por un factor entero. */
export const W = 480;
export const H = 270;
/** Dónde termina la pared y empieza el piso. */
export const FLOOR = 150;
/** Cada cuánto cambia el escenario y el chiste, en segundos. */
const SCENE_S = 45;
const JOKE_S = 14;
/** Tamaño del "píxel" de los logos que pasean. */
const LOGO_U = 3;
const BOOKS = ['#B5462F', '#34A853', '#4285F4', '#C9A227', '#7B4EA3', '#E8B48A', '#27324F'];

const JOKES = [
  'Me quedé sin tokens a mitad de la fra',
  'No es un bug: es una alucinación dicha con mucha confianza.',
  'Mi ventana de contexto es más corta que mi paciencia.',
  'temperature = 0: hoy no improviso.',
  'El agente dijo "listo". El build opina distinto.',
  '99 bugs en el código… arreglas uno… 127 bugs en el código.',
  'Prompt engineering: pedir por favor, pero en YAML.',
  'En mi máquina funciona. Despleguemos mi máquina.',
  'El café es mi rate limit: sin él, 429 Too Many Requests.',
  'No estoy procrastinando: el modelo está pensando.',
  'Hay 10 tipos de personas: las que entienden binario y las que no.',
  'Cada "una cosita más" cuesta 4.000 tokens.',
  'git commit -m "arreglos": el prompt más honesto del mundo.',
  'rm -rf node_modules: el spa del programador.',
  'Antigravity: porque los bugs también merecen flotar.',
  '¿Funciona? No toques nada. Deploy.',
  'Stack Overflow caminó para que los LLM pudieran correr.',
  'Mi código se documenta solo. Lo que no hace es explicarse.',
];

const SAYS = [
  'git push --force',
  '¿quién rompió main?',
  'npm install…',
  'funciona en local',
  'más café',
  '429',
  'LGTM',
  'undefined is not a function',
  '¡compila!',
  'se acabaron los tokens',
  'prompt: "arréglalo"',
  'es culpa del caché',
];

/** Milisegundos hasta `fin` ("HH:MM" de hoy o una fecha ISO); null si no hay una hora válida. */
export function msUntil(fin: string | null, now: Date): number | null {
  if (!fin) return null;
  const hm = /^(\d{1,2}):(\d{2})$/.exec(fin);
  const end = hm ? new Date(now).setHours(+hm[1], +hm[2], 0, 0) : Date.parse(fin);
  return Number.isNaN(end) ? null : Math.max(0, end - now.getTime());
}

export function formatClock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

/** Pseudoazar estable: el mismo número da siempre el mismo detalle (libros, ventanas, luces). */
export const rnd = (n: number): number => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

export type Ctx = CanvasRenderingContext2D;

export const rect = (ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};

interface Sprite {
  rows: string[];
  colors: Record<string, string>;
}

const GOOGLE: Record<string, string> = { b: SHIRT[0], r: SHIRT[1], y: SHIRT[2], g: SHIRT[3] };

// Versiones en pixel art hechas a mano (no son los logos oficiales): el arco de Antigravity y la
// nube de Google Cloud.
const AGY: Sprite = {
  colors: GOOGLE,
  rows: [
    '.....yy.....',
    '....yyrr....',
    '....yyrr....',
    '...gg..rr...',
    '...gg..rr...',
    '..gg....bb..',
    '..gg....bb..',
    '.gg......bb.',
    '.bb......bb.',
    'bb........bb',
  ],
};
const CLOUD: Sprite = {
  colors: GOOGLE,
  rows: [
    '....rrrrr.....',
    '...rrrrrrrb...',
    '..yrr....rbb..',
    '.yyy......bbb.',
    'yyy........bbb',
    'yyy........bbb',
    '.yyggggggggbb.',
    '..ygggggggggb.',
  ],
};

function drawSprite(ctx: Ctx, s: Sprite, x: number, y: number, u: number): void {
  s.rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const color = s.colors[row[i]];
      if (color) rect(ctx, x + i * u, y + j * u, u, u, color);
    }
  });
}

export const pick = <T>(list: readonly T[], r: number): T => list[Math.floor(r * list.length)];

/** Estrellas que titilan dentro de un rectángulo. */
function stars(
  ctx: Ctx,
  t: number,
  count: number,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  for (let s = 0; s < count; s++) {
    if (Math.sin(t * (0.5 + rnd(s + x)) + s) > -0.5)
      rect(
        ctx,
        x + Math.floor(rnd(s + x + 0.1) * w),
        y + Math.floor(rnd(s + x + 0.2) * h),
        1,
        1,
        '#fff',
      );
  }
}

/** Maceta con la base en (x, y). */
function plant(ctx: Ctx, x: number, y: number): void {
  rect(ctx, x, y - 8, 8, 8, '#b5462f');
  rect(ctx, x - 1, y - 9, 10, 2, '#8f3523');
  rect(ctx, x - 3, y - 19, 14, 10, '#2d8f47');
  rect(ctx, x, y - 24, 8, 5, '#34A853');
  rect(ctx, x - 5, y - 15, 3, 4, '#34A853');
  rect(ctx, x + 10, y - 16, 3, 4, '#2d8f47');
}

function library(ctx: Ctx, t: number): void {
  rect(ctx, 0, 0, W, FLOOR, '#2b1d16');
  rect(ctx, 0, 0, W, 6, '#1d130e');
  for (let c = 0; c < 7; c++) {
    const x = 5 + c * 68;
    if (c === 3) {
      // En el medio, un ventanal a la noche con cortinas y una planta en el alféizar.
      rect(ctx, x + 4, 22, 52, 112, '#5c3a21');
      rect(ctx, x + 8, 26, 44, 104, '#0b1026');
      stars(ctx, t, 14, x + 8, 26, 44, 104);
      rect(ctx, x + 35, 92, 9, 9, '#f4e9c1');
      rect(ctx, x + 37, 94, 2, 2, '#d9cc9f');
      rect(ctx, x + 29, 26, 2, 104, '#5c3a21');
      rect(ctx, x + 8, 84, 44, 2, '#5c3a21');
      rect(ctx, x + 4, 22, 7, 112, '#7a2e2e');
      rect(ctx, x + 49, 22, 7, 112, '#7a2e2e');
      rect(ctx, x + 6, 22, 1, 112, '#5e2020');
      rect(ctx, x + 53, 22, 1, 112, '#5e2020');
      rect(ctx, x + 2, 134, 56, 3, '#70482c');
      rect(ctx, x + 14, 129, 5, 5, '#b5462f');
      rect(ctx, x + 13, 123, 7, 6, '#34A853');
      continue;
    }
    rect(ctx, x, 18, 60, 130, '#5c3a21');
    rect(ctx, x - 1, 16, 62, 3, '#70482c');
    for (let s = 0; s < 6; s++) {
      const y = 22 + s * 21;
      const item = rnd(c * 10 + s + 0.9);
      const end = x + (item > 0.72 ? 42 : 56);
      rect(ctx, x + 3, y, 54, 18, '#1a110c');
      for (let bx = x + 4, k = 0; bx < end - 1; k++) {
        const n = c * 100 + s * 20 + k;
        const wide = Math.min(2 + Math.floor(rnd(n) * 3), end - bx);
        const tall = 10 + Math.floor(rnd(n + 0.5) * 7);
        rect(ctx, bx, y + 18 - tall, wide, tall, pick(BOOKS, rnd(n + 0.3)));
        if (wide > 2) rect(ctx, bx, y + 20 - tall, wide, 1, 'rgba(255, 255, 255, 0.35)');
        bx += wide + (rnd(n + 0.7) > 0.85 ? 3 : 1);
      }
      // En algunos estantes, en vez de libros: un globo terráqueo, una planta o una pila acostada.
      if (item > 0.91) {
        rect(ctx, x + 45, y + 6, 8, 8, '#4285F4');
        rect(ctx, x + 47, y + 8, 3, 3, '#34A853');
        rect(ctx, x + 48, y + 14, 2, 4, '#c9a227');
      } else if (item > 0.81) {
        rect(ctx, x + 46, y + 12, 6, 6, '#b5462f');
        rect(ctx, x + 45, y + 6, 8, 6, '#34A853');
      } else if (item > 0.72) {
        for (let k = 0; k < 3; k++)
          rect(ctx, x + 44 + k, y + 15 - k * 3, 11 - k * 2, 3, pick(BOOKS, rnd(c + s + k * 0.3)));
      }
    }
  }
  // Escalera apoyada en el primer estante y un gato dormido arriba del último.
  rect(ctx, 44, 40, 2, 110, '#8a5a2b');
  rect(ctx, 56, 40, 2, 110, '#8a5a2b');
  for (let y = 48; y < 150; y += 12) rect(ctx, 46, y, 10, 1, '#8a5a2b');
  rect(ctx, 432, 11, 12, 5, '#2a2a2a');
  rect(ctx, 442, 8, 5, 5, '#2a2a2a');
  rect(ctx, 442, 7, 1, 1, '#2a2a2a');
  rect(ctx, 446, 7, 1, 1, '#2a2a2a');
  rect(ctx, 429, 12 + (Math.floor(t) % 2) * 2, 3, 1, '#2a2a2a');
  if (Math.sin(t * 0.7) > 0.8) rect(ctx, 444, 10, 1, 1, '#34A853');

  rect(ctx, 0, FLOOR, W, H - FLOOR, '#6b4a2f');
  for (let y = FLOOR, row = 0; y < H; y += 12, row++) {
    rect(ctx, 0, y, W, 1, '#5a3d26');
    for (let k = 0; k < 6; k++) rect(ctx, Math.floor(rnd(row * 7 + k) * W), y, 1, 12, '#5a3d26');
  }
  rect(ctx, 60, 186, 360, 70, '#7a2e2e');
  rect(ctx, 64, 190, 352, 62, '#b0624a');
  rect(ctx, 68, 194, 344, 54, '#7a2e2e');
  // Lámparas colgantes con su cono de luz, y polvo flotando.
  for (const x of [84, 240, 396]) {
    rect(ctx, x, 0, 1, 12, '#111');
    rect(ctx, x - 4, 12, 9, 4, '#FBBC05');
    ctx.fillStyle = `rgba(251, 188, 5, ${0.06 + 0.012 * Math.sin(t * 3 + x)})`;
    ctx.beginPath();
    ctx.moveTo(x - 4, 16);
    ctx.lineTo(x + 5, 16);
    ctx.lineTo(x + 66, H);
    ctx.lineTo(x - 66, H);
    ctx.fill();
  }
  for (let i = 0; i < 16; i++) {
    const x = (rnd(i) * W + t * 3 * (rnd(i + 0.5) - 0.5) + W) % W;
    rect(
      ctx,
      x,
      92 + rnd(i + 0.2) * 70 + Math.sin(t * 0.5 + i) * 4,
      1,
      1,
      'rgba(255, 230, 160, 0.5)',
    );
  }
}

function servers(ctx: Ctx, t: number): void {
  rect(ctx, 0, 0, W, FLOOR, '#0d1330');
  rect(ctx, 0, 0, W, 8, '#070a1c');
  // Cables colgando de la bandeja del techo.
  for (let c = 0; c < 4; c++) {
    for (let x = 0; x < W; x += 3)
      rect(ctx, x, Math.round(12 + c * 2 + Math.sin(x / 40 + c * 2) * 3), 3, 1, SHIRT[c]);
  }
  for (let r = 0; r < 9; r++) {
    const x = 8 + r * 52;
    if (r === 4) {
      // En el medio, un monitor de pared con la terminal corriendo y el cartel de la región.
      rect(ctx, x - 6, 86, 52, 40, '#000');
      rect(ctx, x - 4, 88, 48, 36, '#04121a');
      for (let l = 0; l < 6; l++) {
        const n = Math.floor(t * 2) + l;
        rect(ctx, x - 2, 91 + l * 5, 6 + rnd(n) * 36, 2, l === 5 ? '#fff' : '#34A853');
      }
      ctx.font = '8px "Pixelify Sans", system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = Math.sin(t * 9) > -0.9 ? '#5ce1e6' : '#1d4a57';
      ctx.fillText('us-tarija1', x - 4, 138);
      continue;
    }
    rect(ctx, x, 22, 40, 126, '#1b2140');
    rect(ctx, x + 2, 24, 36, 122, '#0a0e22');
    for (let u = 0; u < 13; u++) {
      const y = 27 + u * 9;
      const n0 = r * 60 + u * 4;
      rect(ctx, x + 4, y, 32, 6, '#262d57');
      if (rnd(n0 + 0.6) > 0.7) {
        // Bandeja de discos.
        for (let d = 0; d < 7; d++) rect(ctx, x + 6 + d * 4, y + 1, 3, 4, '#3a4380');
        continue;
      }
      rect(ctx, x + 24, y + 2, 10, 2, '#3a4380');
      for (let l = 0; l < 4; l++) {
        const n = n0 + l;
        const on = Math.sin(t * (1 + rnd(n) * 5) + n) > 0;
        const color = rnd(n + 0.2) > 0.8 ? '#FBBC05' : '#34A853';
        rect(ctx, x + 6 + l * 4, y + 2, 2, 2, on ? color : '#10152f');
      }
    }
    rect(ctx, x, FLOOR, 40, 3, 'rgba(52, 168, 83, 0.14)');
  }
  for (const x of [20, 130, 300, 410]) rect(ctx, x, 8, 50, 2, '#bfe3ff');
  rect(ctx, 0, FLOOR, W, H - FLOOR, '#161e45');
  for (let y = FLOOR, row = 0; y < H; y += 12, row++) {
    for (let x = (row % 2) * 24; x < W; x += 48) rect(ctx, x, y, 24, 12, '#232e60');
  }
  SHIRT.forEach((color, i) => rect(ctx, (i * W) / 4, FLOOR - 2, W / 4, 2, color));
  // La aspiradora robot va y viene por detrás de las mesas.
  const lap = (t * 12) % (2 * (W - 20));
  const rx = Math.round(lap < W - 20 ? lap : 2 * (W - 20) - lap);
  rect(ctx, rx, 155, 10, 3, '#c9ced6');
  rect(ctx, rx + 4, 154, 2, 1, Math.floor(t * 2) % 2 ? '#EA4335' : '#555');
}

export function rooftop(ctx: Ctx, t: number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR);
  sky.addColorStop(0, '#0b1026');
  sky.addColorStop(1, '#4a3474');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, FLOOR);
  stars(ctx, t, 80, 0, 0, W, 100);
  rect(ctx, 428, 24, 14, 14, '#f4e9c1');
  rect(ctx, 431, 27, 3, 3, '#d9cc9f');
  rect(ctx, 437, 33, 2, 2, '#d9cc9f');
  // Una estrella fugaz cada tanto y un avión que cruza.
  const shoot = t % 11;
  if (shoot < 0.8) {
    rect(ctx, 20 + shoot * 200, 84 + shoot * 26, 3, 1, '#fff');
    rect(ctx, 14 + shoot * 200, 83 + shoot * 26, 6, 1, 'rgba(255, 255, 255, 0.4)');
  }
  const plane = ((t * 20) % (W + 100)) - 50;
  rect(ctx, plane, 90, 4, 1, '#c9ced6');
  if (Math.floor(t * 2) % 2) rect(ctx, plane + 4, 90, 1, 1, '#EA4335');
  for (let c = 0; c < 3; c++) {
    const x = ((rnd(c + 0.3) * W + t * (1.5 + c)) % (W + 60)) - 60;
    rect(ctx, x, 86 + c * 9, 44, 4, 'rgba(120, 130, 200, 0.18)');
    rect(ctx, x + 8, 83 + c * 9, 26, 3, 'rgba(120, 130, 200, 0.18)');
  }
  // Los cerros al fondo y dos filas de edificios.
  for (let x = 0; x < W; x += 4) {
    const tall = Math.round(34 + Math.sin(x / 37) * 9 + Math.sin(x / 13) * 4);
    rect(ctx, x, FLOOR - tall, 4, tall, '#1c2147');
  }
  for (let layer = 0; layer < 2; layer++) {
    for (let b = 0, x = layer * -9; x < W; b++) {
      const id = b + layer * 40;
      const wide = 18 + Math.floor(rnd(id) * 16);
      const tall = (layer ? 26 : 16) + Math.floor(rnd(id + 0.5) * (layer ? 40 : 26));
      const top = FLOOR - tall;
      rect(ctx, x, top, wide, tall, layer ? '#0f1430' : '#181e42');
      for (let wy = top + 4; wy < FLOOR - 10; wy += 6) {
        for (let wx = x + 3; wx < x + wide - 3; wx += 5) {
          const n = id * 97 + wx * 13 + wy * 7;
          // Se prenden y apagan de a poco.
          if (rnd(n + Math.floor(t / 6 + rnd(n) * 6)) > 0.55)
            rect(ctx, wx, wy, 2, 3, layer ? '#FBBC05' : '#8a7a3a');
        }
      }
      if (layer && rnd(id + 0.8) > 0.6) {
        rect(ctx, x + (wide >> 1), top - 8, 1, 8, '#555');
        if (Math.sin(t * 2 + id) > 0) rect(ctx, x + (wide >> 1), top - 9, 1, 1, '#EA4335');
      } else if (layer && rnd(id + 0.8) < 0.25) {
        rect(ctx, x + 3, top - 6, 8, 6, '#2a2f55');
      }
      x += wide + 2;
    }
  }
  // Guirnalda de luces entre dos postes, con los colores de Google.
  rect(ctx, 20, 94, 2, FLOOR - 94, '#555');
  rect(ctx, 458, 94, 2, FLOOR - 94, '#555');
  for (let i = 0; i <= 54; i++) {
    const x = 22 + i * 8;
    const y = Math.round(96 + Math.sin((i / 54) * Math.PI) * 13);
    rect(ctx, x, y, 8, 1, '#222');
    if (i % 2) continue;
    ctx.globalAlpha = (i / 2 + Math.floor(t * 2)) % 2 ? 1 : 0.35;
    rect(ctx, x, y + 1, 2, 2, SHIRT[(i / 2) % 4]);
    ctx.globalAlpha = 1;
  }
  rect(ctx, 0, FLOOR - 10, W, 1, '#8a8f9c');
  rect(ctx, 0, FLOOR - 5, W, 1, '#6a6f7c');
  for (let x = 0; x < W; x += 16) rect(ctx, x, FLOOR - 10, 1, 10, '#8a8f9c');
  rect(ctx, 0, FLOOR, W, H - FLOOR, '#3a3f4b');
  for (let y = FLOOR, row = 0; y < H; y += 8, row++) {
    rect(ctx, 0, y, W, 1, '#2d313b');
    for (let k = 0; k < 5; k++) rect(ctx, Math.floor(rnd(row * 5 + k) * W), y, 1, 8, '#2d313b');
  }
  plant(ctx, 40, FLOOR + 6);
  plant(ctx, 424, FLOOR + 6);
}

const SCENES = [library, servers, rooftop];

/** Lo que hay en todos los escenarios: banner, pizarra con notas, mesa de café y pizza, plantas. */
function props(ctx: Ctx, t: number): void {
  rect(ctx, 8, 106, 24, 58, '#f5f5f5');
  SHIRT.forEach((color, i) => rect(ctx, 8 + i * 6, 106, 6, 4, color));
  SHIRT.forEach((color, i) => rect(ctx, 12 + i * 4, 122, 4, 4, color));
  ctx.font = '8px "Pixelify Sans", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.fillText('GDG', 20, 138);
  ctx.textAlign = 'left';
  rect(ctx, 6, 164, 28, 2, '#555');

  rect(ctx, 440, 108, 36, 30, '#8a8f9c');
  rect(ctx, 442, 110, 32, 26, '#f5f5f5');
  for (let i = 0; i < 8; i++)
    rect(ctx, 444 + (i % 4) * 8, 112 + (i >> 2) * 12, 5, 5, pick(SHIRT, rnd(i + 0.4)));
  rect(ctx, 444, 138, 1, 26, '#8a8f9c');
  rect(ctx, 471, 138, 1, 26, '#8a8f9c');

  rect(ctx, 438, 208, 42, 3, '#a06a35');
  rect(ctx, 438, 211, 42, 12, '#70482c');
  rect(ctx, 441, 193, 9, 15, '#22252e');
  rect(ctx, 443, 201, 5, 5, '#3b2a20');
  rect(ctx, 448, 195, 1, 1, Math.floor(t) % 2 ? '#EA4335' : '#555');
  if (Math.floor(t * 2) % 2) rect(ctx, 445, 190, 1, 2, 'rgba(255, 255, 255, 0.5)');
  rect(ctx, 453, 201, 3, 7, '#fff');
  for (let k = 0; k < 3; k++) {
    rect(ctx, 459, 205 - k * 3, 18, 3, k % 2 ? '#b8905a' : '#c9a36a');
    rect(ctx, 466, 206 - k * 3, 3, 1, '#EA4335');
  }
  plant(ctx, 12, 228);
}

export const TOPS = [
  ...SHIRT,
  '#2b2b33',
  '#f1f1f1',
  '#7B4EA3',
  '#1f9e9e',
  '#e36fa8',
  '#ff8a3d',
  '#5a6b3a',
];
export const HAIRS = [...HAIR, '#9a9a9a', '#e36fa8', '#3f6fd1', '#e8e2d0'];
const CAPS = ['#EA4335', '#4285F4', '#22252e', '#34A853', '#f1f1f1'];
const HIJABS = ['#7B4EA3', '#1f9e9e', '#e8e2d0', '#e36fa8', '#27324F'];
const LIDS = ['#c9ced6', '#2b2b33', '#e8e2d0'];

/** Mesas: centro, piso y tamaño del "píxel" (la fila de adelante más grande). Dos personas por mesa. */
const DESKS = [
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ x: 80 + i * 64, y: 176, u: 2 })),
  ...[0, 1, 2, 3, 4].map((i) => ({ x: 104 + i * 68, y: 208, u: 2 })),
  ...[0, 1, 2].map((i) => ({ x: 120 + i * 120, y: 243, u: 3 })),
];
/** Cuánto se corre cada persona del centro de su mesa, en "píxeles" de la mesa. */
const seatX = (seat: number): number => (seat % 2 ? 7 : -7);

/**
 * Una persona sentada con su laptop, centrada en x. Todo su aspecto sale de `n`: piel, pelo y
 * peinado (corto, largo, rodete, afro, rapado, gorra, hiyab, coleta), lentes, audífonos y barba.
 */
function drawPerson(ctx: Ctx, x: number, y: number, u: number, n: number, t: number): void {
  const px = (dx: number, dy: number, w: number, h: number, color: string): void =>
    rect(ctx, x + dx * u, y + dy * u, w * u, h * u, color);
  const skin = pick(SKIN, rnd(n + 0.1));
  const hair = pick(HAIRS, rnd(n + 0.2));
  const style = Math.floor(rnd(n + 0.4) * 8);
  // De vez en cuando cabecea y parpadea.
  const nod = Math.sin(t * 0.9 + n * 2.1) > 0.93 ? 1 : 0;
  const hd = (dx: number, dy: number, w: number, h: number, color: string): void =>
    px(dx, dy + nod, w, h, color);

  px(-4, -11, 8, 6, pick(TOPS, rnd(n + 0.3)));
  if (rnd(n + 0.5) > 0.6) px(-1, -11, 2, 1, skin);
  hd(-3, -16, 6, 5, skin);
  if (style === 3) {
    hd(-4, -19, 8, 4, hair);
    hd(-4, -15, 1, 2, hair);
    hd(3, -15, 1, 2, hair);
  } else if (style === 5) {
    const cap = pick(CAPS, rnd(n + 0.45));
    hd(-3, -18, 6, 2, cap);
    hd(-4, -16, 8, 1, cap);
  } else if (style === 6) {
    const veil = pick(HIJABS, rnd(n + 0.45));
    hd(-4, -18, 8, 3, veil);
    hd(-4, -15, 1, 5, veil);
    hd(3, -15, 1, 5, veil);
    hd(-3, -11, 6, 1, veil);
  } else if (style !== 4) {
    hd(-3, -17, 6, 2, hair);
    if (style === 1) {
      hd(-4, -16, 1, 6, hair);
      hd(3, -16, 1, 6, hair);
    } else if (style === 2) {
      hd(-1, -19, 2, 2, hair);
    } else if (style === 7) {
      hd(-3, -15, 2, 1, hair);
      hd(3, -17, 2, 5, hair);
    }
  }
  const glasses = rnd(n + 0.6) > 0.65;
  if (glasses) hd(-3, -14, 6, 1, '#22252e');
  if (Math.sin(t * 1.3 + n) < 0.97) {
    hd(-2, -14, 1, 1, glasses ? '#cfe8ff' : INK);
    hd(1, -14, 1, 1, glasses ? '#cfe8ff' : INK);
  }
  if (style !== 6 && rnd(n + 0.7) > 0.72) {
    const cup = pick(CAPS, rnd(n + 0.75));
    hd(-3, -18, 6, 1, '#22252e');
    hd(-4, -16, 1, 3, cup);
    hd(3, -16, 1, 3, cup);
  }
  if (style !== 6 && style !== 1 && rnd(n + 0.8) > 0.8) hd(-3, -12, 6, 1, hair);
  // La laptop (se ve la tapa, con su sticker) y las manos turnándose al teclear.
  px(-3, -10, 6, 4, pick(LIDS, rnd(n + 0.9)));
  px(-1, -9, 2, 2, SHIRT[(n + Math.floor(t / 3)) % SHIRT.length]);
  px(Math.floor(t * 8 + n * 1.7) % 2 ? -4 : 3, -7, 1, 1, skin);
}

function drawDesk(ctx: Ctx, desk: (typeof DESKS)[number], index: number, t: number): void {
  const { x, y, u } = desk;
  const px = (dx: number, dy: number, w: number, h: number, color: string): void =>
    rect(ctx, x + dx * u, y + dy * u, w * u, h * u, color);

  for (const k of [0, 1]) drawPerson(ctx, x + seatX(k) * u, y, u, index * 2 + k, t);
  px(-13, -6, 26, 2, '#a06a35');
  px(-13, -4, 26, 4, '#70482c');
  px(-12, 0, 1, 1, '#3b2a20');
  px(11, 0, 1, 1, '#3b2a20');
  // Una mochila al costado y algo distinto en el medio de cada mesa.
  px(index % 2 ? 14 : -17, -4, 3, 4, pick(TOPS, rnd(index + 0.15)));
  switch (index % 4) {
    case 0:
      // Taza con vapor.
      px(-1, -8, 2, 2, '#fff');
      if (Math.floor(t * 2 + index) % 2) px(-1, -10, 1, 1, 'rgba(255, 255, 255, 0.5)');
      break;
    case 1:
      // El patito de goma para depurar.
      px(-1, -8, 2, 2, '#FBBC05');
      px(0, -9, 1, 1, '#FBBC05');
      px(1, -9, 1, 1, '#ff8a3d');
      break;
    case 2:
      // Lata de energizante.
      px(-1, -9, 1, 3, '#34A853');
      px(0, -8, 1, 2, '#c9ced6');
      break;
    default:
      // Plantita.
      px(-1, -7, 2, 1, '#b5462f');
      px(-1, -9, 2, 2, '#34A853');
  }
}

/** Cada tanto alguien dice algo: quién y qué sale del reloj, sin estado. */
function drawBubble(ctx: Ctx, t: number): void {
  const turn = Math.floor(t / 6);
  if (t % 6 > 4) return;
  const seat = Math.floor(rnd(turn + 0.3) * DESKS.length * 2);
  const desk = DESKS[seat >> 1];
  const text = SAYS[Math.floor(rnd(turn + 0.6) * SAYS.length)];
  ctx.font = '8px "Pixelify Sans", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  const wide = Math.ceil(ctx.measureText(text).width) + 6;
  const cx = desk.x + seatX(seat) * desk.u;
  const left = Math.round(Math.min(W - wide - 2, Math.max(2, cx - wide / 2)));
  const top = desk.y - 20 * desk.u - 13;
  rect(ctx, left, top, wide, 11, '#fff');
  rect(ctx, cx - 1, top + 11, 2, 2, '#fff');
  ctx.fillStyle = INK;
  ctx.fillText(text, left + 3, top + 6);
}
/** Fondo animado para proyectar durante la hackathon: escenarios en pixel art, reloj y chistes. */
@Component({
  selector: 'app-hackathon-screen',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <canvas #canvas aria-hidden="true"></canvas>
    <div class="hud">
      <p class="label">{{ label() }}</p>
      <p class="clock" role="timer">{{ clock() }}</p>
    </div>
    <p class="joke">
      <span aria-hidden="true">&gt; </span>{{ joke()
      }}<span class="cursor" aria-hidden="true">_</span>
    </p>
    <button type="button" class="fs" aria-label="Pantalla completa" (click)="toggleFullscreen()">
      <span class="material-symbols-rounded" aria-hidden="true">fullscreen</span>
    </button>
  `,
  styles: `
    @font-face {
      font-family: 'Press Start 2P';
      src: url('/assets/fonts/pixel/PressStart2P-latin.woff2') format('woff2');
      font-display: swap;
    }

    @font-face {
      font-family: 'Pixelify Sans';
      src: url('/assets/fonts/pixel/PixelifySans-latin.woff2') format('woff2');
      font-weight: 400 700;
      font-display: swap;
    }

    :host {
      position: fixed;
      inset: 0;
      display: block;
      overflow: hidden;
      background: #000;
      color: #fff;
      text-align: center;
    }

    canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      image-rendering: pixelated;
    }

    p {
      margin: 0;
    }

    .hud {
      position: absolute;
      inset: 4vh 0 auto;
      width: fit-content;
      margin: 0 auto;
      padding: 2vh 3vw;
      border: 4px solid #000;
      outline: 4px solid #2b3566;
      background: rgb(7 11 28 / 85%);
    }

    .label {
      font:
        clamp(0.625rem, 1.4vw, 1.25rem) / 1.6 'Press Start 2P',
        monospace;
      letter-spacing: 0.15em;
      color: #8ab4f8;
    }

    .clock {
      font:
        clamp(2rem, 8vw, 8rem) / 1.2 'Press Start 2P',
        monospace;
      color: #fbbc05;
    }

    .joke {
      position: absolute;
      inset: auto 0 0;
      padding: 1.5vh 3vw;
      background: rgb(7 11 28 / 85%);
      font:
        clamp(1rem, 2.6vw, 2.75rem) / 1.3 'Pixelify Sans',
        system-ui,
        sans-serif;
      color: #c6f6d5;
    }

    .cursor {
      animation: blink 1s steps(2) infinite;
    }

    .fs {
      position: absolute;
      top: 1rem;
      right: 1rem;
      display: grid;
      place-items: center;
      width: 2.75rem;
      height: 2.75rem;
      border: 0;
      border-radius: 9999px;
      background: rgb(7 11 28 / 60%);
      color: #fff;
      cursor: pointer;
      opacity: 0.4;

      &:hover,
      &:focus-visible {
        opacity: 1;
      }
    }

    :host:fullscreen .fs {
      display: none;
    }

    @keyframes blink {
      50% {
        opacity: 0;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .cursor {
        animation: none;
      }
    }
  `,
})
export class HackathonScreen implements OnDestroy {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  /** Hora de cierre: `?fin=18:00` (hoy) o una fecha ISO. Sin ella se muestra la hora. */
  private readonly fin = inject(ActivatedRoute).snapshot.queryParamMap.get('fin');
  private readonly still =
    globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  private ctx: Ctx | null = null;
  private observer?: ResizeObserver;
  private timer?: ReturnType<typeof setInterval>;
  private frame = 0;
  private last = 0;
  private time = 0;
  /** Los logos que pasean rebotando por la pantalla. */
  private readonly logos = [
    { sprite: AGY, x: 30, y: 100, vx: 17, vy: 11 },
    { sprite: CLOUD, x: 380, y: 60, vx: -14, vy: 15 },
  ];

  readonly label = signal('');
  readonly clock = signal('');
  readonly joke = signal('');

  constructor() {
    this.second();
    afterNextRender(() => this.start());
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    clearInterval(this.timer);
    this.observer?.disconnect();
  }

  async toggleFullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await this.host.nativeElement.requestFullscreen();
    } catch (e) {
      console.error('[Hackathon] fullscreen failed:', e);
    }
  }

  private start(): void {
    const canvas = this.canvas().nativeElement;
    this.ctx = canvas.getContext('2d');
    this.timer = setInterval(() => this.second(), 1000);
    if (!this.ctx) return;
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.resize();
    if (!this.still) this.frame = requestAnimationFrame(this.tick);
  }

  /** Una vez por segundo: reloj, chiste y, sin animación, un cuadro quieto del escenario. */
  private second(): void {
    const now = new Date();
    const left = msUntil(this.fin, now);
    if (left === null) {
      this.label.set('HACKATHON EN CURSO');
      this.clock.set(
        now.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit', hour12: false }),
      );
    } else {
      this.label.set(left ? 'TIEMPO RESTANTE' : 'MANOS FUERA DEL TECLADO');
      this.clock.set(left ? formatClock(left) : '¡TIEMPO!');
    }
    this.joke.set(JOKES[Math.floor(now.getTime() / 1000 / JOKE_S) % JOKES.length]);
    if (this.still) {
      this.time = performance.now() / 1000;
      this.render();
    }
  }

  private resize(): void {
    const canvas = this.canvas().nativeElement;
    // Factor entero: los "píxeles" quedan nítidos y el texto del lienzo se dibuja a resolución real.
    const scale = Math.min(
      8,
      Math.max(1, Math.ceil(Math.max(canvas.clientWidth / W, canvas.clientHeight / H))),
    );
    canvas.width = W * scale;
    canvas.height = H * scale;
    this.ctx?.setTransform(scale, 0, 0, scale, 0, 0);
    this.render();
  }

  private readonly tick = (now: number): void => {
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0);
    this.last = now;
    this.time += dt;
    for (const l of this.logos) {
      const wide = l.sprite.rows[0].length * LOGO_U;
      const tall = l.sprite.rows.length * LOGO_U;
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      if (l.x < 0 || l.x > W - wide) l.vx = Math.abs(l.vx) * (l.x < 0 ? 1 : -1);
      if (l.y < 0 || l.y > H - tall) l.vy = Math.abs(l.vy) * (l.y < 0 ? 1 : -1);
    }
    this.render();
    this.frame = requestAnimationFrame(this.tick);
  };

  private render(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = this.time;
    const into = t % SCENE_S;
    SCENES[Math.floor(t / SCENE_S) % SCENES.length](ctx, t);
    props(ctx, t);
    DESKS.forEach((desk, i) => drawDesk(ctx, desk, i, t));
    drawBubble(ctx, t);
    for (const l of this.logos) drawSprite(ctx, l.sprite, Math.round(l.x), Math.round(l.y), LOGO_U);
    // El cambio de escenario pasa por negro (sin animación, cambia de golpe).
    const fade = this.still ? 0 : Math.max(1 - into, into - (SCENE_S - 1), 0);
    if (fade > 0) rect(ctx, 0, 0, W, H, `rgba(0, 0, 0, ${fade})`);
  }
}
