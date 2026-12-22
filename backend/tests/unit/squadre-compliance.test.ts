import { describe, expect, it } from 'vitest';
import { APPROVALS, isMinorBirthDate, isTeamPlayable, normalizeApprovalState, paymentStatus } from '../../src/modules/admin/squadre/squadre.compliance';
import fs from 'node:fs';
import path from 'node:path';

describe('conformita squadre - stati approvazione', () => {
  it('accetta gli stati richiesti (inclusi non_conforme ed esclusa)', () => {
    for (const status of ['in_attesa', 'approvata', 'respinta', 'sospesa', 'non_conforme', 'esclusa']) {
      expect(APPROVALS.has(status)).toBe(true);
      expect(normalizeApprovalState(status, false)).toBe(status);
    }
  });

  it('default coerente quando manca lo stato', () => {
    expect(normalizeApprovalState(undefined, false)).toBe('in_attesa');
    expect(normalizeApprovalState(undefined, true)).toBe('approvata');
  });

  it('rifiuta stati non validi', () => {
    expect(() => normalizeApprovalState('boh', false)).toThrow();
  });

  it('revoca/esclusione: squadra non giocabile se non approvata', () => {
    expect(isTeamPlayable('approvata')).toBe(true);
    expect(isTeamPlayable('in_attesa')).toBe(false);
    expect(isTeamPlayable('non_conforme')).toBe(false);
    expect(isTeamPlayable('esclusa')).toBe(false);
    expect(isTeamPlayable('respinta')).toBe(false);
    expect(isTeamPlayable('sospesa')).toBe(false);
  });
});

describe('conformita squadre - minorenne', () => {
  it('calcola minorenne rispetto alla data inizio torneo', () => {
    expect(isMinorBirthDate('2010-06-01', '2026-06-10')).toBe(true);  // 16 anni
    expect(isMinorBirthDate('2008-06-10', '2026-06-10')).toBe(false); // 18 anni il giorno stesso
    expect(isMinorBirthDate('2008-06-11', '2026-06-10')).toBe(true);  // 17 anni
    expect(isMinorBirthDate(null, '2026-06-10')).toBe(false);
  });
});

describe('pagamenti - calcolo automatico stato', () => {
  it('calcola non_pagato/parziale/pagato da quota e versato', () => {
    expect(paymentStatus(200, 0)).toBe('non_pagato');
    expect(paymentStatus(200, 50)).toBe('parziale');
    expect(paymentStatus(200, 199.99)).toBe('parziale');
    expect(paymentStatus(200, 200)).toBe('pagato');
    expect(paymentStatus(200, 250)).toBe('pagato');
  });
});

describe('privacy/public exposure', () => {
  it('i controller public non espongono conformita/stati check staff', () => {
    const dir = path.resolve(process.cwd(), 'src/modules/public');
    const files: string[] = [];
    const walk = (d: string) => {
      for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
        const full = path.join(d, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (full.endsWith('.ts')) files.push(full);
      }
    };
    walk(dir);
    const all = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
    expect(all).not.toMatch(/conformita|check_giocatori_ok|check_pagamento_ok|check_documenti_minori_ok|checked_by/);
  });
});

