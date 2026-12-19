import type { Principal } from '../modules/auth/principal.types';

declare global {
  namespace Express {
    interface Request { principal?: Principal }
  }
}
export {};
