/** identifier = username (staff) oppure email (capitano): un solo login per tutti */
export interface LoginRequest { identifier: string; password: string; }
export interface TokenResponse { accessToken: string; expiresIn: number; }
export interface RegisterCaptainRequest { nome: string; cognome: string; email: string; password: string; telefono?: string; squadra?: string; }
export interface PasswordResetRequest { token: string; password: string; }
export interface ChangePasswordRequest { currentPassword: string; newPassword: string; }
