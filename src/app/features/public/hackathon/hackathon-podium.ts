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
import { ActivatedRoute, Router } from '@angular/router';

import { HAIR, INK, SKIN } from '../raffle/components/raffle-world/raffle-world';
import { Ctx, FLOOR, H, HAIRS, TOPS, W, pick, rect, rnd, rooftop } from './hackathon-screen';

/** Orden de los escalones en pantalla: 2º, 1º, 3º. `rank` 0 es el primer lugar. */
const STEPS = [
  { rank: 1, x: 85, h: 52, medal: '#c9ced6' },
  { rank: 0, x: 240, h: 68, medal: '#FBBC05' },
  { rank: 2, x: 395, h: 42, medal: '#cd7f32' },
];
const STEP_W = 150;
/** Cada podio lleva un equipo de 3; `f` es pelo largo. Todos los equipos mezclan mujeres y hombres. */
const TEAMS = [
  [true, false, true],
  [false, true, false],
  [true, false, false],
];
const BASE = 252;
/** Los tres tonos más claros: tez mestiza, sin los más morenos. */
const LIGHT_SKIN = SKIN.slice(0, 3);
const CONFETTI = ['#4285F4', '#EA4335', '#FBBC05', '#34A853', '#fff'];
const FONT = (px: number): string => `${px}px "Pixelify Sans", system-ui, sans-serif`;

/** Un ganador de pie con los brazos en alto, centrado en x y con los pies en y. */
function drawWinner(
  ctx: Ctx,
  x: number,
  y: number,
  n: number,
  t: number,
  long: boolean,
  crown: boolean,
  u = 3,
): void {
  const px = (dx: number, dy: number, w: number, h: number, color: string): void =>
    rect(ctx, x + dx * u, y + dy * u, w * u, h * u, color);
  const skin = pick(LIGHT_SKIN, rnd(n + 0.1));
  const hair = pick([...HAIR, ...HAIRS], rnd(n + 0.2));
  const top = pick(TOPS, rnd(n + 0.3));
  const wave = Math.floor(t * 4 + n) % 2;
  px(-3, -6, 2, 6, '#27324F');
  px(1, -6, 2, 6, '#27324F');
  px(-4, -1, 3, 1, INK);
  px(1, -1, 3, 1, INK);
  px(-4, -14, 8, 8, top);
  px(-6, -19 - wave, 2, 5 + wave, top);
  px(6 - 2, -19 - (1 - wave), 2, 5 + (1 - wave), top);
  px(-6, -21 - wave, 2, 2, skin);
  px(4, -21 - (1 - wave), 2, 2, skin);
  px(-3, -20, 6, 6, skin);
  px(-3, -21, 6, 2, hair);
  if (long) {
    px(-4, -21, 1, 8, hair);
    px(3, -21, 1, 8, hair);
  } else if (rnd(n + 0.6) > 0.7) {
    px(-3, -15, 6, 1, hair);
  }
  px(-2, -18, 1, 1, INK);
  px(1, -18, 1, 1, INK);
  px(-1, -16, 2, 1, '#9b3a2a');
  if (crown) {
    px(-3, -24, 6, 3, '#FBBC05');
    [-3, -1, 1].forEach((dx) => px(dx, -25, 1, 1, '#FBBC05'));
  }
}

/** Texto centrado que se achica hasta caber en `max`. */
function fitText(ctx: Ctx, text: string, x: number, y: number, max: number, size: number): void {
  let s = size;
  ctx.font = FONT(s);
  while (s > 5 && ctx.measureText(text).width > max) ctx.font = FONT(--s);
  ctx.fillText(text, x, y);
}

/**
 * Podio de fondo para proyectar: un equipo de tres (mixto) sobre cada escalón, con una lámina por
 * nombre. Los nombres vienen de la URL, separados por coma: `/hackathon/podio?p1=Ana,Luis,Marta&p2=...`.
 * Con un solo nombre por puesto (p. ej. el equipo) la lámina ocupa todo el escalón.
 */
@Component({
  selector: 'app-hackathon-podium',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <canvas #canvas aria-hidden="true"></canvas>
    <button
      type="button"
      class="edit fs"
      aria-label="Pantalla completa"
      (click)="toggleFullscreen()"
    >
      <span class="material-symbols-rounded" aria-hidden="true">fullscreen</span>
    </button>
    <button
      type="button"
      class="edit"
      aria-label="Editar nombres de los equipos"
      [attr.aria-expanded]="editing()"
      (click)="editing.set(!editing())"
    >
      <span class="material-symbols-rounded" aria-hidden="true">{{
        editing() ? 'close' : 'edit'
      }}</span>
    </button>
    @if (editing()) {
      <form class="panel" (submit)="$event.preventDefault()">
        @for (place of places; track place) {
          <label>
            {{ place }}º lugar
            <input
              type="text"
              maxlength="40"
              [value]="names()[place - 1]"
              [placeholder]="'Equipo ' + place"
              (input)="rename(place - 1, $any($event.target).value)"
            />
          </label>
        }
      </form>
    }
  `,
  styles: `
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
    }

    .edit {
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

    .fs {
      right: 4.5rem;
    }

    :host:fullscreen {
      .edit,
      .panel {
        display: none;
      }
    }

    .panel {
      position: absolute;
      top: 4.5rem;
      right: 1rem;
      display: grid;
      gap: 0.75rem;
      width: min(20rem, calc(100% - 2rem));
      padding: 1rem;
      border-radius: 1.5rem;
      background: rgb(7 11 28 / 90%);
      color: #fff;
      font:
        0.875rem system-ui,
        sans-serif;
    }

    label {
      display: grid;
      gap: 0.25rem;
    }

    input {
      padding: 0.5rem 0.75rem;
      border: 1px solid #4a5aa8;
      border-radius: 0.75rem;
      background: #14182b;
      color: #fff;
      font: inherit;
    }

    canvas {
      width: 100%;
      height: 100%;
      object-fit: cover;
      image-rendering: pixelated;
    }
  `,
})
export class HackathonPodium implements OnDestroy {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly route = inject(ActivatedRoute).snapshot;
  /** Nombre del equipo de cada puesto: `?p1=...&p2=...&p3=...`. */
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly places = [1, 2, 3];
  protected readonly editing = signal(false);
  /** Lo que se escribió en cada puesto (vacío = nombre por defecto). */
  protected readonly names = signal(
    this.places.map((n) => this.route.queryParamMap.get(`p${n}`)?.trim().slice(0, 40) ?? ''),
  );
  /** Con `/podio/:puesto` (1 a 3) se muestra solo la lámina de ese puesto; sin él, el podio completo. */
  private readonly puesto = ((n) => (n >= 1 && n <= 3 ? n - 1 : null))(
    Number(this.route.paramMap.get('puesto')),
  );
  private readonly still =
    globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  private ctx: Ctx | null = null;
  private observer?: ResizeObserver;
  private frame = 0;
  private time = 0;
  private last = 0;

  constructor() {
    afterNextRender(() => this.start());
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    this.observer?.disconnect();
  }

  protected async toggleFullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await this.host.nativeElement.requestFullscreen();
    } catch (e) {
      console.error('[Podio] fullscreen failed:', e);
    }
  }

  private name(rank: number): string {
    return this.names()[rank] || `Equipo ${rank + 1}`;
  }

  /** Guarda lo tipeado en la URL (así sobrevive a recargar) y redibuja. */
  protected rename(rank: number, value: string): void {
    this.names.update((all) => all.map((n, i) => (i === rank ? value.slice(0, 40) : n)));
    void this.router.navigate([], {
      queryParams: { [`p${rank + 1}`]: value.trim() || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    this.render();
  }

  private start(): void {
    const canvas = this.canvas().nativeElement;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) return;
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.resize();
    // Sin la fuente cargada el nombre saldría en otra tipografía; con movimiento reducido solo se pinta una vez.
    void document.fonts.load(FONT(8)).then(() => (this.still ? this.render() : null));
    if (!this.still) this.frame = requestAnimationFrame(this.tick);
  }

  private resize(): void {
    const canvas = this.canvas().nativeElement;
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
    this.time += Math.min(0.05, (now - this.last) / 1000 || 0);
    this.last = now;
    this.render();
    this.frame = requestAnimationFrame(this.tick);
  };

  private render(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = this.time;
    rooftop(ctx, t);
    rect(ctx, 0, FLOOR, W, H - FLOOR, '#1c2140');
    for (let i = 0; i < 30; i++) {
      const x = Math.floor(rnd(i) * W);
      const y = (rnd(i + 0.5) * H + t * (14 + rnd(i + 0.7) * 16)) % H;
      rect(ctx, x, Math.floor(y), 2, 2, CONFETTI[i % CONFETTI.length]);
    }

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    if (this.puesto !== null) return this.renderSlide(ctx, t, this.puesto);
    ctx.fillStyle = '#fff';
    ctx.font = FONT(16);
    ctx.fillText('TOP 3', W / 2, 22);

    for (const step of STEPS) {
      const left = step.x - STEP_W / 2;
      const top = BASE - step.h;
      TEAMS[step.rank].forEach((long, slot) =>
        drawWinner(
          ctx,
          step.x + (slot - 1) * 40,
          top,
          step.rank * 3 + slot + 3,
          t + slot,
          long,
          slot === 1 && step.rank === 0,
        ),
      );
      rect(ctx, left, top, STEP_W, step.h, '#2b3566');
      rect(ctx, left, top, STEP_W, 3, '#4a5aa8');
      rect(ctx, left, top, 2, step.h, '#1d2548');
      // La lámina del nombre y la medalla con el puesto.
      rect(ctx, left + 6, top + 8, STEP_W - 12, 16, '#f5f5f5');
      rect(ctx, left + 6, top + 22, STEP_W - 12, 2, step.medal);
      ctx.fillStyle = INK;
      fitText(ctx, this.name(step.rank), step.x, top + 15, STEP_W - 20, 10);
      ctx.fillStyle = step.medal;
      ctx.font = FONT(14);
      if (step.h > 38) ctx.fillText(String(step.rank + 1), step.x, top + 36);
    }
    rect(ctx, 0, BASE, W, H - BASE, '#0f1328');
  }

  /** Lámina de un solo puesto: el equipo ganador celebrando, con su nombre en grande. */
  private renderSlide(ctx: Ctx, t: number, rank: number): void {
    const { medal } = STEPS.find((s) => s.rank === rank) ?? STEPS[0];
    ctx.fillStyle = medal;
    ctx.font = FONT(22);
    ctx.fillText(['1ER LUGAR', '2DO LUGAR', '3ER LUGAR'][rank], W / 2, 36);
    rect(ctx, 40, 70, W - 80, 44, '#f5f5f5');
    rect(ctx, 40, 110, W - 80, 4, medal);
    ctx.fillStyle = INK;
    fitText(ctx, this.name(rank), W / 2, 90, W - 100, 30);
    TEAMS[rank].forEach((long, slot) =>
      drawWinner(
        ctx,
        W / 2 + (slot - 1) * 70,
        252,
        rank * 3 + slot + 3,
        t + slot,
        long,
        slot === 1 && rank === 0,
        5,
      ),
    );
  }
}
