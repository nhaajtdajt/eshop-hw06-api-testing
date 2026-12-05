import { performance } from 'node:perf_hooks';
import { STUDENT_ID } from './cases/shared.mjs';

function execute(event, pm) {
  try {
    new Function('pm', event.script.exec.join('\n'))(pm);
  } catch (error) {
    return {name: `Collection ${event.listen} script`, passed: false, reason: error.name};
  }
}

function* requests(folder) {
  for (const item of folder.item ?? []) {
    if (item.request) yield item;
    else yield* requests(item);
  }
}

export function observations(caseId, method, data) {
  if (caseId === 'A-ST-04' && Array.isArray(data)) return data.map(row => row.id);
  if (['A-ST-02', 'A-ST-05'].includes(caseId) && method === 'GET' && data) {
    const product = row => ({id: row.id, name: row.name, price: row.price, priceType: typeof row.price});
    return Array.isArray(data)
      ? data.filter(row => caseId !== 'A-ST-02' || [3, 4].includes(row.id)).map(product)
      : Number.isInteger(data.id) ? product(data) : {};
  }
  if (['B-ST-01', 'B-ST-04'].includes(caseId) && method === 'GET' && Array.isArray(data)) {
    return data.map(({id, quantity}) => ({id, quantity}));
  }
  if (['A-22', 'A-34'].includes(caseId) && data) {
    const product = Array.isArray(data) ? data[0] : data;
    if (product) return {id: product.id, price: product.price, priceType: typeof product.price};
  }
  if (['B-04', 'B-16', 'B-35'].includes(caseId) && method === 'GET' && Array.isArray(data)) {
    return data.map(({id, quantity}) => ({id, quantity}));
  }
}

export async function runLocal(collection, environment, send = fetch) {
  const values = new Map(environment.values.map(({key, value}) => [key, value]));
  const saved = new Map();
  const replace = value => value.replace(/\{\{([\w]+)\}\}/g, (_, key) => {
    if (saved.has(key)) return saved.get(key);
    if (values.has(key)) return values.get(key);
    throw new Error(`Missing fixture variable ${key}`);
  });
  const executions = [];
  for (const item of requests(collection)) {
    const {method, url, header, body} = item.request;
    const [caseId] = item.name.split(' | ', 1);
    const assertions = [];
    const headers = new Headers(header.map(({key, value}) => [key, replace(value)]));
    const pm = {
      request: {headers: {
        upsert: ({key, value}) => headers.set(key, value),
        get: key => headers.get(key),
      }},
      environment: {get: key => values.get(key)},
      collectionVariables: {get: key => saved.get(key), set: (key, value) => saved.set(key, String(value))},
      test(name, test) {
        try {
          test();
          assertions.push({name, passed: true});
        } catch {
          assertions.push({name, passed: false});
        }
      },
    };
    const events = [...collection.event, ...item.event];
    for (const event of events.filter(event => event.listen === 'prerequest')) {
      const failure = execute(event, pm);
      if (failure) assertions.push(failure);
    }
    const endpoint = new URL(replace(url));
    if (endpoint.origin !== 'http://localhost:3000' || headers.get('X-Student-Id') !== STUDENT_ID) {
      throw new Error('Request does not use the isolated SUT and student header.');
    }
    const address = endpoint.pathname + endpoint.search;
    const start = performance.now();
    try {
      if (assertions.some(assertion => !assertion.passed)) throw new Error('Request setup failed');
      const response = await send(endpoint, {
        method, headers, body: body ? replace(body.raw) : undefined, redirect: 'error', signal: AbortSignal.timeout(8000),
      });
      const responseTime = Math.round(performance.now() - start);
      const raw = await response.text();
      const json = () => JSON.parse(raw);
      pm.response = {code: response.status, headers: response.headers, json};
      for (const event of events.filter(event => event.listen === 'test')) {
        const failure = execute(event, pm);
        if (failure) assertions.push(failure);
      }
      let observed;
      if (response.headers.get('Content-Type')?.includes('application/json')) {
        observed = observations(caseId, method, json());
      }
      executions.push({caseId, method, address, status: response.status, responseTime, assertions, observed, studentId: headers.get('X-Student-Id')});
    } catch (error) {
      assertions.push({name: 'Request completed', passed: false, reason: error.name});
      executions.push({caseId, method, address, status: null, assertions, studentId: headers.get('X-Student-Id')});
    }
  }
  return executions;
}

export function runNewman(newman, collection, environment) {
  return new Promise((resolve, reject) => {
    const run = newman.run({collection, environment, reporters: [], timeoutRequest: 8000, ignoreRedirects: true},
      (error, summary) => {
        if (error) return reject(error);
        try {
          const executions = summary.run.executions.map(execution => {
            const [caseId] = execution.item.name.split(' | ', 1);
            const {method, url, headers} = execution.request;
            const endpoint = new URL(url.toString());
            const response = execution.response;
            let data;
            if (response?.headers.get('Content-Type')?.includes('application/json')) {
              try { data = JSON.parse(response.stream.toString('utf-8')); } catch {}
            }
            const assertions = (execution.assertions ?? []).map(assertion => ({
              name: assertion.assertion, passed: !assertion.error && !assertion.skipped,
            }));
            if (execution.requestError || !response) assertions.push({name: 'Request completed', passed: false});
            if (!assertions.length) assertions.push({name: 'Post-response assertions executed', passed: false});
            if (endpoint.origin !== 'http://localhost:3000' || headers.get('X-Student-Id') !== STUDENT_ID) {
              assertions.push({name: 'Localhost and student header verified', passed: false});
            }
            return {
              caseId, method, address: endpoint.pathname + endpoint.search, status: response?.code ?? null,
              responseTime: response?.responseTime ?? null, assertions, observed: observations(caseId, method, data),
              studentId: headers.get('X-Student-Id'),
            };
          });
          resolve(executions);
        } catch (reportError) { reject(reportError); }
      });
    run.on('console', (_error, event) => {
      for (const message of event.messages) {
        if (typeof message === 'string' && message.startsWith('Pre-request header check |')) console.log(message);
      }
    });
  });
}
