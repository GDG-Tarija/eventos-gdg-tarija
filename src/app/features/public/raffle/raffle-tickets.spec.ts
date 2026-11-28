import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it, vi } from 'vitest';

import { AuthService } from '../../../core/auth/services/auth.service';
import { SUPABASE } from '../../../core/supabase/supabase.client';
import { PublicEventsService } from '../events/data/public-events.service';
import { MyTickets, RaffleService } from './data/raffle.service';
import { RaffleTickets } from './raffle-tickets';

/** Abre la página; por defecto como alguien del back-office: puede dar tickets pero no tiene inscripción propia. */
async function open(role: string, mine: Partial<MyTickets> = {}): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: 'e/:slug/tickets', component: RaffleTickets }]),
      { provide: SUPABASE, useValue: { auth: { onAuthStateChange: vi.fn() } } },
      {
        provide: PublicEventsService,
        useValue: { getBySlug: async () => ({ id: 'event', slug: 'devfest', title: 'DevFest' }) },
      },
      {
        provide: RaffleService,
        useValue: {
          myTickets: async () => ({
            registration_id: null,
            event_role: null,
            checked_in: false,
            can_award: true,
            net_count: 0,
            net_cap: 5,
            tickets: [],
            ...mine,
          }),
          activities: async () => [],
          myRole: async () => role,
        },
      },
    ],
  });
  const auth = TestBed.inject(AuthService);
  auth.user.set({
    id: 'staff',
    email: 'staff@example.test',
    first_name: 'Ana',
    last_name: 'Demo',
    avatar_url: null,
    phone: null,
    extra_info: null,
    is_staff: true,
    created_at: null,
    updated_at: null,
  });
  auth.loading.set(false);
  const harness = await RouterTestingHarness.create('/e/devfest/tickets');
  return harness.routeNativeElement as HTMLElement;
}

function button(page: HTMLElement, text: string): HTMLButtonElement | undefined {
  return [...page.querySelectorAll('button')].find((b) => b.textContent.trim() === text);
}

describe('Mis tickets del sorteo, sin inscripción propia', () => {
  it('el superadmin ve el modo networking y puede abrir la cámara', async () => {
    const page = await open('SUPERADMIN');
    await vi.waitFor(() =>
      expect(button(page, 'Networking')?.getAttribute('aria-pressed')).toBe('true'),
    );
    expect(button(page, 'Abrir cámara')?.disabled).toBe(false);
  });

  it('el resto del staff sigue solo con actividades', async () => {
    const page = await open('STAFF');
    await vi.waitFor(() => expect(page.textContent).toContain('todavía no tiene actividades'));
    expect(button(page, 'Networking')).toBeUndefined();
    expect(button(page, 'Abrir cámara')?.disabled).toBe(true);
  });
});

describe('Mis tickets del sorteo, con un rol que no es asistente', () => {
  it('la comunidad aliada ve la pantalla sin check-in y sabe que los tickets son solo para asistentes', async () => {
    const page = await open('', {
      registration_id: 'reg',
      event_role: 'PARTNER',
      can_award: false,
    });
    await vi.waitFor(() => expect(page.textContent).toContain('Estás como comunidad aliada'));
    expect(page.textContent).toContain('solo para asistentes');
    expect(page.textContent).not.toContain('Haz check-in');
    expect(page.textContent).not.toContain('Tus tickets');
    expect(page.textContent).not.toContain('los dos suman');
  });
});
