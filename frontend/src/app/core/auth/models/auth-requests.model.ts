/** identifier = username (staff) oppure email (capitano): un solo login per tutti */
export interface LoginRequest { identifier: string; password: string; }
export interface TokenResponse { accessToken: string; expiresIn: number; }
export interface RegisterCaptainRequest {
  nome: string; cognome: string; email: string; password: string; telefono?: string;
  data_nascita?: string; indirizzo?: string;
  nome_squadra: string; colore_squadra?: string; logo_url?: string; numero_giocatori_previsto: number;
  accetta_regolamento: boolean; accetta_privacy: boolean; accetta_foto?: boolean;
}
export interface PasswordResetRequest { token: string; password: string; }
export interface ChangePasswordRequest { currentPassword: string; newPassword: string; }
