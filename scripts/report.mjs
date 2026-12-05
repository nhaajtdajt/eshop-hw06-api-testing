import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { cases, BASE_URL } from './build.mjs';
import { scope, STUDENT_ID, SUT_COMMIT } from './cases/shared.mjs';

export function summarize(executions, profile) {
  const selected = cases.filter(test => profile === 'full' || test.baseline);
  return selected.map(test => {
    const run = executions.filter(entry => entry.caseId === test.id);
    const assertions = run.flatMap(entry => entry.assertions);
    const executed = run.length === test.steps.length;
    const passed = executed && run.every(entry => entry.assertions.length > 0)
      && assertions.every(assertion => assertion.passed);
    return {
      id: test.id, group: test.group, title: test.title, dimension: test.dimension,
      status: executed ? (passed ? 'PASS' : 'FAIL') : 'NOT RUN',
      requests: run.length,
      actual: run.map(entry => `${entry.method} ${entry.address}: ${entry.status ?? 'request error'}`),
      failedChecks: assertions.filter(assertion => !assertion.passed).map(assertion => assertion.name),
    };
  });
}

function htmlEscape(value) {
  return String(value ?? '').replace(/[&<>"']/g, character =>
    ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));
}

function html({engine, profile, startedAt, executions, cases: results}) {
  const failures = results.filter(result => result.status === 'FAIL');
  const passed = results.filter(result => result.status === 'PASS');
  const headers = executions.filter(entry => entry.studentId === STUDENT_ID).length;
  const groups = Object.entries(scope).map(([group, {title}]) => {
    const groupCases = results.filter(result => result.group === group);
    const rows = groupCases.map(result => `<tr id="${result.id}"><td>${result.id}</td><td>${htmlEscape(result.title)}</td><td class="${result.status === 'PASS' ? 'pass' : 'fail'}">${result.status}</td><td>${
      result.actual.map(value => `<div>${htmlEscape(value)}</div>`).join('')
    }${result.failedChecks.map(value => `<div class="fail">${htmlEscape(value)}</div>`).join('')}</td></tr>`).join('');
    return `<h2>${htmlEscape(title)}</h2><table><thead><tr><th>Case</th><th>Title</th><th>Result</th><th>Actual HTTP and failed assertions</th></tr></thead><tbody>${rows}</tbody></table>`;
  }).join('');
  const observed = executions.filter(entry => entry.observed !== undefined).map(entry =>
    `<tr><td><a href="#${entry.caseId}">${entry.caseId}</a></td><td>${entry.method} ${htmlEscape(entry.address)}</td><td>${entry.status}</td><td><code>${htmlEscape(JSON.stringify(entry.observed))}</code></td></tr>`).join('');
  const setup = executions.filter(entry => entry.caseId.startsWith('BOOT-')).map(entry =>
    `<tr><td>${entry.caseId}</td><td>${entry.method} ${htmlEscape(entry.address)}</td><td>${entry.status}</td><td>${entry.assertions.map(assertion => `<div class="${assertion.passed ? 'pass' : 'fail'}">${assertion.passed ? 'PASS' : 'FAIL'} · ${htmlEscape(assertion.name)}</div>`).join('')}</td></tr>`).join('');
  const transport = engine.includes('no TCP') ? 'HTTP target used by collection (in-process only)' : 'Connected SUT';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>EShop HW06 test results</title>
<style>
:root{font-family:system-ui,sans-serif;color:#1b2834;background:#f7f9fc}
main{margin:2.6rem auto;max-width:1100px;padding:0 1.5rem}
h1{margin:0 0 .5rem} h2{margin-top:2rem} a{color:#155085}
table{border-collapse:collapse;width:100%;background:white;font-size:.92rem}
th,td{padding:.55rem .65rem;border-bottom:1px solid #d8e0e9;text-align:left;vertical-align:top;overflow-wrap:anywhere}
th{background:#e7eef6}
.pass{color:#175c3b}.fail{color:#a52726}.meta{color:#465766}code{font-size:.9em}
</style></head><body><main>
<h1>EShop HW06 · API test results</h1>
<p class="meta">${htmlEscape(engine)} · ${htmlEscape(profile)} · ${htmlEscape(startedAt)}</p>
<p>${transport} <code>${BASE_URL}</code></p>
<p>Source commit <code>${SUT_COMMIT}</code></p>
<p><strong>${results.length} cases · ${passed.length} passed · ${failures.length} failed</strong> · ${executions.length} requests</p>
<p>Observed <code>X-Student-Id: ${STUDENT_ID}</code> on ${headers}/${executions.length} collection requests.</p>
${observed ? `<h2>Selected observations</h2><table><thead><tr><th>Case</th><th>Request</th><th>Response</th><th>Observed fields</th></tr></thead><tbody>${observed}</tbody></table>` : ''}
${groups}
<h2>Fixture setup</h2><table><thead><tr><th>ID</th><th>Request</th><th>HTTP</th><th>Assertions</th></tr></thead><tbody>${setup}</tbody></table>
</main></body></html>\n`;
}

export async function writeRun(output, engine, profile, startedAt, executions) {
  const results = summarize(executions, profile);
  const summary = {engine, profile, startedAt, sutCommit: SUT_COMMIT, baseUrl: BASE_URL, cases: results, executions};
  const folder = resolve(output);
  await mkdir(folder, {recursive: true});
  const lines = [
    `Engine: ${engine}`,
    `Profile: ${profile}`,
    `SUT: ${BASE_URL} (${SUT_COMMIT})`,
    `Started: ${startedAt}`,
    ...executions.map(entry => `${entry.caseId.padEnd(8)} ${entry.method.padEnd(6)} ${entry.address} -> ${entry.status ?? 'error'} | X-Student-Id: ${entry.studentId ?? 'missing'}`),
    ...results.filter(result => result.status !== 'PASS').map(result => `${result.status} ${result.id}: ${result.failedChecks.join('; ')}`),
  ];
  await Promise.all([
    writeFile(resolve(folder, 'results.json'), JSON.stringify(summary, null, 2) + '\n'),
    writeFile(resolve(folder, 'report.html'), html(summary)),
    writeFile(resolve(folder, 'requests.txt'), lines.join('\n') + '\n'),
  ]);
  return results;
}
