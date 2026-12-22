import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { mediaRoot } from './media';

function run(cmd: string, args: string[]): Promise<boolean> {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { stdio: 'ignore' });
    p.on('error', () => resolve(false));
    p.on('close', (code) => resolve(code === 0));
  });
}

async function exists(cmd: string): Promise<boolean> {
  const which = process.platform === 'win32' ? 'where' : 'which';
  return run(which, [cmd]);
}

/** Best-effort thumbnail generation. Returns relative thumbnail path or null. */
export async function generateThumbnail(absSource: string, relSource: string, tipo: 'foto' | 'video'): Promise<string | null> {
  const relThumb = relSource.replace(/(\.[^.]+)?$/, '_thumb.jpg');
  const absThumb = path.join(mediaRoot(), relThumb);
  await fs.mkdir(path.dirname(absThumb), { recursive: true }).catch(() => {});

  if (tipo === 'foto') {
    // Try ImageMagick (magick or convert)
    if (await run('magick', [absSource, '-auto-orient', '-thumbnail', '800x800>', '-quality', '82', absThumb])) return relThumb;
    if (await run('convert', [absSource, '-auto-orient', '-thumbnail', '800x800>', '-quality', '82', absThumb])) return relThumb;
  } else {
    // video: try ffmpeg
    if (await run('ffmpeg', ['-y', '-i', absSource, '-ss', '00:00:01', '-vframes', '1', '-vf', 'scale=800:-2', absThumb])) return relThumb;
    if (await run('ffmpeg', ['-y', '-i', absSource, '-ss', '00:00:00', '-vframes', '1', '-vf', 'scale=800:-2', absThumb])) return relThumb;
  }
  // cleanup failed/empty
  await fs.unlink(absThumb).catch(() => {});
  return null;
}
