import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { adminCases } from './cases/admin.mjs';
import { cartCases } from './cases/cart.mjs';
import { catalogCases } from './cases/catalog.mjs';
import { reviewCases } from './cases/student-revised.mjs';
import { check, jsonContent, request, scope, status, STUDENT_ID, SUT_COMMIT } from './cases/shared.mjs';

export const cases = [...catalogCases, ...cartCases, ...adminCases];
export const BASE_URL = 'http://localhost:3000';

const fixtureNames = ['cart_main', 'cart_other', 'cart_invalid', 'cart_repeat', 'delete_a', 'delete_b'];
export const environment = {
  name: 'HW06 | Local isolated EShop',
  values: [
    {key: 'base_url', value: BASE_URL},
    {key: 'student_id', value: STUDENT_ID},
    {key: 'fixture_password', value: 'LocalHW06Fixture-23120231!'},
    {key: 'admin_email', value: 'admin@eshop.com'},
    {key: 'admin_fixture_password', value: 'Admin123!'},
    ...fixtureNames.map(name => ({key: `email_${name}`, value: `hw06.${name}@example.test`})),
  ].map(variable => ({...variable, enabled: true})),
  _postman_variable_scope: 'environment',
};

function login(email, password, token) {
  return request('POST', '/api/login', {
    body: {email, password},
    checks: [status(200), jsonContent, check('Login token was returned', 'typeof json?.token === "string" && json.token.length > 0')],
    capture: {key: token, expression: 'json.token'},
  });
}

function fixtures(profile) {
  const entries = [
    {label: 'Seeded admin login', step: login('{{admin_email}}', '{{admin_fixture_password}}', 'token_admin')},
  ];
  for (const name of fixtureNames) {
    if (profile === 'ci' && ['cart_invalid', 'cart_repeat'].includes(name)) continue;
    const email = `{{email_${name}}}`;
    entries.push({label: `Register ${name}`, step: request('POST', '/api/register', {
      body: {name: `HW06 fixture ${name}`, email, password: '{{fixture_password}}'},
      checks: [status(200), jsonContent, check('Fixture ID is a positive integer', 'Number.isInteger(json?.id) && json.id > 2')],
      capture: {key: `id_${name}`, expression: 'json.id'},
    })});
    if (name.startsWith('cart_')) {
      entries.push({label: `Login ${name}`, step: login(email, '{{fixture_password}}', `token_${name}`)});
    }
  }
  return entries.map(({label, step}, index) =>
    makeItem(`BOOT-${String(index + 1).padStart(2, '0')}`, label, step, index === 0));
}

function urlFor({path, query = []}) {
  const queryString = new URLSearchParams(query).toString();
  return '{{base_url}}' + path + (queryString ? '?' + queryString : '');
}

function makeItem(id, name, step, first = false) {
  const header = [];
  if (step.account) {
    const token = step.account === 'invalid' ? 'invalid-fixture-token' : `{{token_${step.account}}}`;
    header.push({key: 'Authorization', value: `Bearer ${token}`});
  }
  const input = {method: step.method, header, url: urlFor(step), description: name};
  if (step.body !== undefined || step.rawBody !== undefined) {
    header.push({key: 'Content-Type', value: 'application/json'});
    input.body = {mode: 'raw', raw: step.rawBody ?? JSON.stringify(step.body, null, 2), options: {raw: {language: 'json'}}};
  }
  const assertionScript = [
    'const status = pm.response.code;',
    'const contentType = pm.response.headers.get("Content-Type") || "";',
    'let json;',
    'try { json = pm.response.json(); } catch (error) { json = undefined; }',
    'const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);',
    'const hasKeys = (value, keys) => keys.some(key => Object.prototype.hasOwnProperty.call(value, key));',
    'const exactKeys = (value, keys) => isObject(value) && Object.keys(value).length === keys.length && keys.every(key => Object.prototype.hasOwnProperty.call(value, key));',
    'const read = key => pm.collectionVariables.get(key);',
    ...step.checks.map(({label, expression}) =>
      `pm.test(${JSON.stringify(label)}, () => { if (!(${expression})) throw new Error("Contract check failed"); });`),
  ];
  if (step.capture) {
    const {key, expression} = step.capture;
    const stored = key.startsWith('token_') ? 'value' : 'JSON.stringify(value)';
    assertionScript.push(
      `if (status === 200 && json !== undefined) { const value = ${expression}; if (value !== undefined) pm.collectionVariables.set(${JSON.stringify(key)}, ${stored}); }`,
    );
  }
  const event = [{listen: 'test', script: {type: 'text/javascript', exec: assertionScript}}];
  if (first) {
    event.unshift({listen: 'prerequest', script: {type: 'text/javascript', exec: [
      'console.log("Pre-request header check | X-Student-Id: " + pm.request.headers.get("X-Student-Id"));',
    ]}});
  }
  return {name: `${id} | ${name}`, request: input, event};
}

export function casesForProfile(profile) {
  if (profile === 'full') return cases;
  if (profile === 'ci') return cases.filter(entry => entry.baseline);
  if (profile === 'student-review') return reviewCases;
  throw new Error(`Unknown collection profile ${profile}`);
}

export function makeCollection(profile = 'full', negative = false) {
  const selected = casesForProfile(profile);
  const groups = Object.entries(scope).map(([group, {title, fr, routes}]) => ({
    name: title,
    description: `${fr}\n${routes}`,
    item: selected.filter(entry => entry.group === group).map(entry => ({
      name: `${entry.id} | ${entry.title}`,
      description: `${entry.dimension} | ${entry.reference}`,
      item: entry.steps.map((step, index) => {
        const controlled = profile === 'ci' && negative && entry.id === 'A-01' && index === 0;
        const input = controlled ? {...step, checks: [status(299), ...step.checks.slice(1)]} : step;
        return makeItem(entry.id, `#${index + 1} ${step.method} ${step.path}`, input);
      }),
    })),
  }));
  return {
    info: {
      name: `HW06 | 23120231 | EShop ${profile}`,
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
      description: `SUT ${SUT_COMMIT}. Use only with an isolated localhost instance containing synthetic fixtures.`,
    },
    event: [{listen: 'prerequest', script: {type: 'text/javascript', exec: [
      'const base = pm.environment.get("base_url");',
      'if (base !== "http://localhost:3000") { throw new Error("Use the isolated localhost fixture."); }',
      'const student = pm.environment.get("student_id");',
      `if (student !== "${STUDENT_ID}") { throw new Error("Student ID does not match this collection."); }`,
      'pm.request.headers.upsert({key: "X-Student-Id", value: student});',
    ]}}],
    item: [{name: 'Fixture setup', item: fixtures(profile)}, ...groups],
  };
}

async function build() {
  const dir = resolve('postman');
  await mkdir(dir, {recursive: true});
  const files = [
    ['hw06.postman_collection.json', makeCollection()],
    ['hw06.local.postman_environment.json', environment],
    ['cases.json', cases],
    ['hw06.student-review.postman_collection.json', makeCollection('student-review')],
    ['student-review.cases.json', reviewCases],
  ];
  await Promise.all(files.map(([name, file]) => writeFile(resolve(dir, name), JSON.stringify(file, null, 2) + '\n')));
  console.log(`Built ${cases.length} cases and the Postman collection in ${dir}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await build();
