import { createApp } from './app';
import { env } from './config/env';
import { pool } from './db/pool';

const app = createApp();
const server = app.listen(env.PORT, () => console.log(`API in ascolto su :${env.PORT}`));

const shutdown = () => server.close(async () => { await pool.end(); process.exit(0); });
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
