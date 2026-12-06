import { createApp } from '../server/src/server.js';
import { openTursoDb } from '../server/src/db.js';

let appPromise;

async function getApp() {
  if (!appPromise) {
    appPromise = (async () => {
      if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
        throw new Error('JWT_SECRET must be set to a random value of at least 32 characters');
      }
      const db = await openTursoDb({
        url: process.env.TURSO_DATABASE_URL,
        authToken: process.env.TURSO_AUTH_TOKEN,
      });
      return createApp({ db, env: process.env });
    })();
  }
  return appPromise;
}

export default async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const route = url.searchParams.get('__path');
  if (route !== null) {
    url.searchParams.delete('__path');
    const pathname = route.startsWith('/') ? route : `/${route}`;
    const query = url.searchParams.toString();
    req.url = `/api${pathname}${query ? `?${query}` : ''}`;
  }

  try {
    const app = await getApp();
    app.emit('request', req, res);
  } catch (error) {
    console.error('[BizFlow] Backend initialization failed:', error.message);
    appPromise = undefined;
    if (!res.headersSent) res.statusCode = 500;
    res.end('Backend initialization failed');
  }
}
