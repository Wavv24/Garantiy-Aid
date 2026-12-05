import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const team = path.join(root, 'team-updated');
const backend = path.join(team, 'backend');
const mobile = path.join(team, 'mobile');
const data = path.join(root, '.tmp', 'team-updated-data');
const databaseUrl = 'postgresql://postgres:postgres@127.0.0.1:51344/template1?sslmode=disable';
const npmCli = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
const children = new Set();
let stopping = false;

function start(command, args, cwd, env = {}) {
  const child = spawn(command, args, { cwd, env: { ...process.env, ...env }, stdio: 'inherit', windowsHide: true });
  children.add(child);
  child.on('error', error => console.error(error.message));
  child.on('exit', code => { children.delete(child); if (!stopping && code) void stop(code); });
  return child;
}
function run(command, args, cwd, env) {
  const child = start(command, args, cwd, env);
  return new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', code => code === 0 ? resolve() : reject(new Error(`Setup command exited with ${code}.`)));
  });
}
const npm = (args, cwd, env) => run(process.execPath, [npmCli, ...args], cwd, env);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const listening = port => new Promise(resolve => {
  const socket = net.connect({ host: '127.0.0.1', port });
  socket.setTimeout(500);
  socket.once('connect', () => { socket.destroy(); resolve(true); });
  const failed = () => { socket.destroy(); resolve(false); };
  socket.once('error', failed);
  socket.once('timeout', failed);
});
async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (process.platform === 'win32' && child.pid) {
      spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    } else child.kill('SIGTERM');
  }
  await sleep(400);
  process.exit(code);
}
process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());

async function main() {
  mkdirSync(data, { recursive: true });
  if (!existsSync(path.join(backend, 'package.json'))) {
    await run('git', ['clone', '--branch', 'sms-gate-and-real-face', '--single-branch', 'https://github.com/VanzBoi/GarantiyAid.git', team], root);
    await run('git', ['switch', '--detach', '9202a27'], team);
    await run('git', ['apply', path.join(root, 'integrations/shared-backend/vanz-dec1-local-fixes.patch')], team);
  }
  if (!existsSync(path.join(backend, 'node_modules', 'prisma', 'build', 'index.js'))) await npm(['ci', '--no-audit', '--no-fund'], backend);
  if (!existsSync(path.join(mobile, 'node_modules', 'expo', 'bin', 'cli'))) await npm(['ci', '--no-audit', '--no-fund'], mobile);

  const backendEnv = path.join(backend, '.env');
  const mobileEnv = path.join(mobile, '.env');
  if (!existsSync(backendEnv)) writeFileSync(backendEnv, [
    'NODE_ENV=development', 'PORT=3000', `DATABASE_URL=${databaseUrl}`,
    `AUTH_PEPPER=${randomBytes(32).toString('hex')}`,
    'CORS_ORIGINS=http://localhost:8765,http://127.0.0.1:8765',
    'FACE_PROCESSOR_MODE=SIMULATED', 'SMS_PROVIDER=development', '',
  ].join('\n'));
  // Migrations and the sample seed must only touch this launcher's dedicated local database.
  const dotenv = createRequire(path.join(backend, 'package.json'))('dotenv');
  const settings = dotenv.parse(readFileSync(backendEnv));
  if (settings.DATABASE_URL !== databaseUrl) throw new Error('The updated API .env points to a different database. Restore the dedicated local URL before using this launcher.');
  if (!existsSync(mobileEnv)) writeFileSync(mobileEnv, 'EXPO_PUBLIC_API_URL=http://127.0.0.1:3000\n');
  const device = dotenv.parse(readFileSync(mobileEnv));
  if (device.EXPO_PUBLIC_API_URL !== 'http://127.0.0.1:3000') throw new Error('This browser launcher expects team-updated/mobile/.env to use http://127.0.0.1:3000.');
  for (const port of [3000, 8765, 51343, 51344, 51345, 51346]) {
    if (await listening(port)) throw new Error(`Port ${port} is in use. Close the earlier updated-app terminal before running this launcher.`);
  }
  for (const dir of ['temp', 'local-app-data']) mkdirSync(path.join(data, dir), { recursive: true });
  const env = {
    ...settings, DATABASE_URL: databaseUrl,
    LOCALAPPDATA: path.join(data, 'local-app-data'), TEMP: path.join(data, 'temp'), TMP: path.join(data, 'temp'),
    NPM_CONFIG_CACHE: path.join(root, '.npm-cache'),
  };
  console.log('Starting the updated branch with a separate local test database...');
  // Reuse the installed runtime: the CLI otherwise checks the network on every start.
  const prismaCache = path.join(data, 'temp', '@prisma');
  const cachedRuntime = existsSync(prismaCache) && readdirSync(prismaCache)
    .filter(name => name.startsWith('cli-dev@')).sort()
    .map(name => path.join(prismaCache, name, 'node_modules/@prisma/dev/dist/index.js'))
    .find(file => existsSync(file));
  start(process.execPath, cachedRuntime
    ? [path.join(root, 'scripts/start-updated-db.mjs'), cachedRuntime]
    : [path.join(backend, 'node_modules/prisma/build/index.js'), 'dev', '--name', 'garantiyaid-team-dec1', '--port', '51343', '--db-port', '51344', '--shadow-db-port', '51345'], backend, env);
  let databaseReady = false;
  for (let attempt = 0; attempt < 120 && !stopping; attempt++) {
    if (await listening(51344)) { databaseReady = true; break; }
    await sleep(1000);
  }
  if (!databaseReady) throw new Error('The local database did not start. Check the Prisma message above.');
  await npm(['run', 'db:generate'], backend, env);
  await npm(['run', 'db:deploy'], backend, env);
  const initialized = path.join(data, 'initialized');
  if (!existsSync(initialized)) {
    await npm(['run', 'db:seed'], backend, env);
    await npm(['run', 'db:seed:barangays'], backend, env);
    const staffPassword = randomBytes(20).toString('hex') + 'Ga9!';
    await npm(['run', 'staff:create', '--', 'local.staff', 'Local Demo Staff'], backend, { ...env, STAFF_PASSWORD: staffPassword });
    writeFileSync(path.join(data, 'staff-login.txt'), `Local test staff only\nUsername: local.staff\nPassword: ${staffPassword}\nPage: http://localhost:3000/staff\n`);
    writeFileSync(initialized, 'Local demo initialized. Do not remove while preserving these test records.\n');
  }
  await npm(['run', 'face:assets'], mobile);
  start(process.execPath, ['--import', 'tsx', 'src/server.ts'], backend, env);
  start(process.execPath, ['node_modules/expo/bin/cli', 'start', '--web', '--port', '8765'], mobile, {
    EXPO_PUBLIC_API_URL: 'http://127.0.0.1:3000', EXPO_NO_DOTENV: '1',
    EXPO_PUBLIC_PREVIEW_TEST_PHONE: '0', BROWSER: 'none',
  });
  console.log('\nUpdated mobile: http://localhost:8765');
  console.log('Staff scanner: http://localhost:3000/staff');
  console.log('Staff password: .tmp/team-updated-data/staff-login.txt');
  console.log('This local setup displays test codes; SMSGate and real face matching need their private configuration.');
  console.log('Keep this terminal open. Press Ctrl+C to stop.\n');
}

main().catch(error => { console.error(error.message); void stop(1); });
