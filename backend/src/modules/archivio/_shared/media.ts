import crypto from 'node:crypto';
import path from 'node:path';
import { env } from '../../../config/env';
import { badRequest } from '../../../common/errors';

export function parseId(value: unknown, label = 'ID'): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) throw badRequest(`${label} non valido`);
  return id;
}

export function parsePositiveInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  const i = Math.trunc(n);
  if (i < min) return min;
  if (i > max) return max;
  return i;
}

export function mediaRoot(): string {
  return path.resolve(process.cwd(), env.STORAGE_DIR, 'media');
}

export function mediaPath(...parts: string[]): string {
  return path.join(mediaRoot(), ...parts);
}

export function safeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 120) || 'file';
}

export function extOf(filename: string): string {
  const ext = path.extname(filename).toLowerCase().replace('.', '');
  return ext.slice(0, 10);
}

export function uuid(): string {
  return crypto.randomUUID();
}

export function sha256Hex(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export const IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);
export const VIDEO_MIME = new Set(['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska']);

export function mediaTipo(mime: string): 'foto' | 'video' | null {
  if (IMAGE_MIME.has(mime)) return 'foto';
  if (VIDEO_MIME.has(mime)) return 'video';
  return null;
}
