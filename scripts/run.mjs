import { spawn, spawnSync } from 'node:child_process';
import { access, mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { BASE_URL, environment, makeCollection } from './build.mjs';
import { STUDENT_ID, SUT_COMMIT } from './cases/shared.mjs';
import { runLocal, runNewman } from './local-runner.mjs';
import { writeRun } from './report.mjs';
import { startStreamBackend } from './stream-http.mjs';

const {values: args} = parseArgs({options: {
  engine: {type: 'string', default: 'newman'},
  profile: {type: 'string', default: 'full'},
  sut: {type: 'string', default: '../eshop-sut'},
  output: {type: 'string'},
  'backend-deps': {type: 'string'},
  'negative-control': {type: 'boolean', default: false},
}});

const engine = {
  newman: 'Newman over TCP',
  node: 'Node.js collection runner over TCP',
  stream: 'Node.js in-process HTTP stream runner (no TCP)',
}[args.engine];
const profile = args.profile;
const output = args.output ?? `evidence/${args.engine}-${profile}${args['negative-control'] ? '-negative' : ''}`;

function command(program, inputs, options = {}) {
  const result = spawnSync(program, inputs, {maxBuffer: 3 * 1024 ** 2, ...options});
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const error = result.stderr?.toString().trim();
    throw new Error(`${program} exited with status ${result.status}${error ? ': ' + error : ''}`);
  }
  return result.stdout;
}

async function verifyLocalPort() {
  const probe = createServer();
  try {
    await new Promise((resolve, reject) => {
      probe.once('error', reject);
      probe.listen(3000, resolve);
    });
  } catch (error) {
    throw new Error('Port 3000 is in use or unavailable. Stop the existing local server before starting this isolated fixture.', {cause: error});
  }
  await new Promise(resolve => probe.close(resolve));
}

async function prepareBackend() {
  const repo = resolve(args.sut);
  const commit = command('git', ['-C', repo, 'rev-parse', 'HEAD']).toString().trim();
  if (commit !== SUT_COMMIT) throw new Error(`Expected SUT commit ${SUT_COMMIT}, found ${commit}`);
  await mkdir('.runtime', {recursive: true});
  const dir = await mkdtemp(resolve('.runtime', 'backend-'));
  for (const filename of ['server.js', 'database.js', 'package.json', 'package-lock.json']) {
    const content = command('git', ['-C', repo, 'show', `${commit}:backend/${filename}`]);
    await writeFile(resolve(dir, filename), content);
  }
  // The upstream fixed port listener is limited to loopback by the fixture launcher.
  await writeFile(resolve(dir, 'launcher.cjs'), `
const net = require('node:net');
const listen = net.Server.prototype.listen;
net.Server.prototype.listen = function (port, callback) {
  return listen.call(this, port, 'localhost', callback);
};
require('./server.js');
`);
  let deps = args['backend-deps'] && resolve(args['backend-deps']);
  if (!deps) {
    const repoDeps = resolve(repo, 'backend', 'node_modules');
    try { await access(repoDeps); deps = repoDeps; } catch {}
  }
  if (!deps) {
    const windows = process.platform === 'win32';
    command(windows ? 'cmd.exe' : 'npm',
      windows ? ['/d', '/c', 'npm ci --no-audit --no-fund'] : ['ci', '--no-audit', '--no-fund'], {
        cwd: dir, stdio: 'inherit',
      });
    deps = resolve(dir, 'node_modules');
  }
  return {dir, deps};
}

async function waitForBackend(server, state) {
  let lastProbe;
  for (let i = 0; i < 100; i++) {
    if (state.error || server.exitCode !== null || server.signalCode) {
      throw new Error(`Backend stopped during startup. ${state.stderr.trim().slice(0, 700)}`, {cause: state.error});
    }
    if (state.ready) {
      try {
        const response = await fetch(`${BASE_URL}/api/products`, {
          headers: {'X-Student-Id': STUDENT_ID}, signal: AbortSignal.timeout(700), redirect: 'error',
        });
        if (response.ok && (await response.json())?.length === 5) return;
        lastProbe = `HTTP ${response.status}`;
      } catch (error) {
        lastProbe = error.cause?.code ?? error.name;
        if (lastProbe === 'EACCES') break;
      }
    }
    await delay(150);
  }
  throw new Error(`Backend did not become ready. Last loopback probe: ${lastProbe ?? 'not attempted'}. ${state.stderr.trim().slice(0, 700)}`);
}

async function executeRun(run, startedAt) {
  console.log(`${engine} | ${profile} | isolated EShop ${SUT_COMMIT.slice(0, 7)}`);
  const executions = await run();
  const results = await writeRun(output, engine, profile, startedAt, executions);
  const passed = results.filter(result => result.status === 'PASS').length;
  const setupFailed = executions.filter(execution =>
    execution.caseId.startsWith('BOOT-') && execution.assertions.some(assertion => !assertion.passed));
  console.log(`${passed}/${results.length} API cases passed | ${setupFailed.length} fixture request(s) failed | ${executions.length} requests`);
  for (const result of results.filter(result => result.status !== 'PASS')) console.log(`${result.id}: ${result.failedChecks.join(', ')}`);
  console.log(`Report: ${resolve(output, 'report.html')}`);
  if (passed !== results.length || setupFailed.length || executions.some(run => run.studentId !== STUDENT_ID)) process.exitCode = 1;
}

async function main() {
  if (!engine) throw new Error(`Unknown engine ${args.engine}`);
  if (args['negative-control'] && profile !== 'ci') throw new Error('The negative control is for the CI profile.');
  const collection = makeCollection(profile, args['negative-control']);
  let newman;
  if (args.engine === 'newman') {
    try {
      newman = (await import('newman')).default;
    } catch (error) {
      throw new Error('Newman is unavailable. Install project dependencies to use this engine.', {cause: error});
    }
  }
  if (args.engine !== 'stream') await verifyLocalPort();
  const {dir, deps} = await prepareBackend();
  const startedAt = new Date().toISOString();
  if (args.engine === 'stream') {
    const fixture = startStreamBackend({dir, deps});
    try {
      await executeRun(() => runLocal(collection, environment, fixture.send), startedAt);
    } finally {
      await fixture.close();
    }
    return;
  }
  const state = {stderr: '', ready: false};
  const server = spawn(process.execPath, ['launcher.cjs'], {cwd: dir, env: {...process.env, NODE_PATH: deps}, windowsHide: true});
  server.on('error', error => { state.error = error; });
  server.stdout.setEncoding('utf-8').on('data', chunk => { if (chunk.includes('Server is running')) state.ready = true; });
  server.stderr.setEncoding('utf-8').on('data', chunk => { state.stderr += chunk; });
  const closed = new Promise(resolve => server.once('close', resolve));
  try {
    await waitForBackend(server, state);
    await executeRun(() => newman ? runNewman(newman, collection, environment) : runLocal(collection, environment), startedAt);
  } finally {
    if (server.exitCode === null && !server.signalCode && server.pid) server.kill();
    await closed;
  }
}

await main();
