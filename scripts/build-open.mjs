// Builds Open Studio (openhiggsfield/, our copy of the open-source Open Generative AI studio) into
// public/open so the web app serves it at /open, behind the same login as everything else.
import { execSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';

const run = (cmd, opts = {}) => execSync(cmd, { stdio: 'inherit', ...opts });
const cwd = new URL('../openhiggsfield/', import.meta.url).pathname;

// Its build tools are devDependencies; hosts that build with NODE_ENV=production skip those unless asked.
if (!existsSync(`${cwd}node_modules/.bin/vite`)) run('npm ci --include=dev --no-audit --no-fund', { cwd });
rmSync(new URL('../public/open', import.meta.url).pathname, { recursive: true, force: true });
run('npx vite build --outDir ../public/open --emptyOutDir', { cwd, env: { ...process.env, OPEN_BASE: '/open/' } });
