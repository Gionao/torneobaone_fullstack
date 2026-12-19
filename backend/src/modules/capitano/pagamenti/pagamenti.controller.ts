import { RequestHandler } from 'express';
import { query, queryOne } from '../../../db/pool';

/** GET /api/capitano/pagamenti - riepilogo pagamenti della propria squadra. */
export const list: RequestHandler = async (req, res) => {
  const teamId = Number(res.locals.captainTeam?.id ?? (req.principal as any)?.squadraId);
  const squadra = await queryOne(
    `SELECT s.id, s.nome, s.stato_pagamento, s.quota_iscrizione
       FROM squadre s WHERE s.id = $1 LIMIT 1`,
    [teamId],
  );
  const transazioni = await query(
    `SELECT t.id, t.importo, t.data_pagamento, t.stato, t.note, t.registrato_at,
            mp.nome AS metodo_nome
       FROM transazioni t
       LEFT JOIN metodi_pagamento mp ON mp.id = t.id_metodo_pagamento
      WHERE t.id_squadra = $1
      ORDER BY t.data_pagamento DESC, t.registrato_at DESC, t.id DESC`,
    [teamId],
  );
  const totalePagato = transazioni
    .filter((t) => t.stato === 'confermata')
    .reduce((sum, t) => sum + Number(t.importo || 0), 0);
  const quota = Number(squadra?.quota_iscrizione ?? 0);
  const residuo = Math.max(0, quota - totalePagato);
  res.json({
    squadra: squadra ?? null,
    totale_pagato: totalePagato,
    quota_residua: residuo,
    transazioni,
  });
};
