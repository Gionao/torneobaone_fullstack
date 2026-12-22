import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(8080),
  DATABASE_URL: z.string().min(1),
  APP_URL: z.string().url().default('http://localhost:4200'),
  CORS_ORIGINS: z.string().default('http://localhost:4200'),

  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET deve avere almeno 32 caratteri'),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  JWT_ISSUER: z.string().default('torneobaone'),
  JWT_AUDIENCE: z.string().default('torneobaone-app'),
  REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(30),
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),

  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().default(1025),
  SMTP_USERNAME: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_SECURE: z.enum(['true', 'false']).default('false'),
  MAIL_FROM_ADDRESS: z.string().default('noreply@torneobaone.it'),
  MAIL_FROM_NAME: z.string().default('Torneo Baone'),

  MAX_SQUADRE: z.coerce.number().int().positive().default(20),
  QUOTA_ISCRIZIONE: z.coerce.number().positive().default(200),
  ISCRIZIONI_APERTURA: z.string().trim().optional().default(''),
  ISCRIZIONI_CHIUSURA: z.string().trim().optional().default(''),
  STORAGE_DIR: z.string().default('./storage'),
});

export const env = schema.parse(process.env);
export const isProd = env.NODE_ENV === 'production';
export const corsOrigins = env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
