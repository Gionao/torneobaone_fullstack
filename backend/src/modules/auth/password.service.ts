import bcrypt from 'bcryptjs';

// Gli hash PHP password_hash() ($2y$) sono compatibili: gli utenti esistenti non devono reimpostare la password.
const COST = 12;
const DUMMY = bcrypt.hashSync('dummy-password-timing', COST);

export const hashPassword = (plain: string) => bcrypt.hash(plain, COST);
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);
/** Confronto a vuoto: evita di rivelare con i tempi di risposta se l'utente esiste. */
export const fakeVerify = (plain: string) => bcrypt.compare(plain, DUMMY).then(() => false);
