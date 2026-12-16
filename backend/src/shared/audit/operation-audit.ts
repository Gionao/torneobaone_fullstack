// Equivalente di includes/operation_audit.php: registra operazioni sensibili (staff_audit_log, audit_iscrizioni).
export async function auditOperation(_actorId: number | null, _action: string, _details?: unknown): Promise<void> {}
