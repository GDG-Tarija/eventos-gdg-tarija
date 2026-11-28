import { formatClock, msUntil } from './hackathon-screen';

describe('msUntil', () => {
  const now = new Date(2026, 10, 28, 15, 0, 0);

  it('sin hora o con una inválida no hay cuenta regresiva', () => {
    expect(msUntil(null, now)).toBeNull();
    expect(msUntil('mañana', now)).toBeNull();
  });

  it('cuenta hasta la HH:MM de hoy y no baja de cero', () => {
    expect(msUntil('18:30', now)).toBe(3.5 * 3600_000);
    expect(msUntil('14:00', now)).toBe(0);
  });

  it('acepta una fecha ISO (para hackathons que cruzan la medianoche)', () => {
    expect(msUntil(new Date(2026, 10, 29, 3, 0, 0).toISOString(), now)).toBe(12 * 3600_000);
  });
});

describe('formatClock', () => {
  it('muestra HH:MM:SS redondeando el segundo en curso hacia arriba', () => {
    expect(formatClock(3.5 * 3600_000)).toBe('03:30:00');
    expect(formatClock(59_001)).toBe('00:01:00');
  });
});
