import { describe, expect, it } from 'vitest';
import { MAX_GIOCATORI_PREVISTI, MAX_GIOCATORI_SQUADRA } from '../../src/config/torneo';
import { registerCaptainBody } from '../../src/modules/auth/auth.schemas';

const base = {
  nome: 'Mario',
  cognome: 'Rossi',
  email: 'mario.rossi@example.com',
  password: 'Password1234!',
  nome_squadra: 'Leoni',
  accetta_regolamento: true,
  accetta_privacy: true,
};

describe('limite rosa (A2)', () => {
  it('costanti coerenti (12 totali, 11 oltre al capitano)', () => {
    expect(MAX_GIOCATORI_SQUADRA).toBe(12);
    expect(MAX_GIOCATORI_PREVISTI).toBe(11);
  });

  it('registrazione capitano accetta 11 giocatori previsti', () => {
    const parsed = registerCaptainBody.safeParse({ ...base, numero_giocatori_previsto: 11 });
    expect(parsed.success).toBe(true);
  });

  it('registrazione capitano rifiuta 12 giocatori previsti', () => {
    const parsed = registerCaptainBody.safeParse({ ...base, numero_giocatori_previsto: 12 });
    expect(parsed.success).toBe(false);
  });
});
