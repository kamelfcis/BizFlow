import fs from 'node:fs';
import path from 'node:path';
// Tiny .env reader: no runtime dependency and does not override process environment.
export function loadEnv(file=path.join(process.cwd(), 'server', '.env')) {
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim(); if (!line || line.startsWith('#')) continue;
    const i = line.indexOf('='); if (i < 1) continue;
    const key = line.slice(0, i).trim();
    let value = line.slice(i+1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1,-1);
    if (!(key in process.env)) process.env[key] = value;
  }
}
