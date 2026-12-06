import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const spawnOpts = { stdio: 'inherit', cwd: projectRoot };
const npmSpawnOpts =
  process.platform === 'win32' ? { ...spawnOpts, shell: true } : spawnOpts;

const children = [
  spawn(process.execPath, ['--watch', 'server/src/index.js'], spawnOpts),
  spawn(npm, ['run', 'dev', '--workspace', 'client'], npmSpawnOpts)
];
const stop = () => { children.forEach(p => p.kill()); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
children.forEach(p => p.on('exit', (code) => { if (code && code !== 0) { console.error('Development process exited:', code); stop(); process.exitCode = code; } }));
