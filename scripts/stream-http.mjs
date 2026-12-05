import http from 'node:http';
import Module, { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { Duplex } from 'node:stream';

class StreamSocket extends Duplex {
  _read() {}
  _write(chunk, _encoding, callback) {
    this.peer.push(chunk);
    callback();
  }
  _final(callback) {
    this.peer.push(null);
    callback();
  }
  setTimeout() { return this; }
  setNoDelay() { return this; }
  setKeepAlive() { return this; }
  destroySoon() { this.end(); }
}

// Give Node's HTTP client and server a pair of in-process streams. HTTP parsing,
// Express routing, handlers, and SQLite still execute. No TCP connection is made.
export function startStreamBackend({dir, deps}) {
  process.env.NODE_PATH = deps;
  Module._initPaths();
  const require = createRequire(resolve(dir, 'launcher.cjs'));
  const originalListen = http.Server.prototype.listen;
  let server;
  try {
    http.Server.prototype.listen = function () {
      server = this;
      return this;
    };
    require('./server.js');
  } finally {
    http.Server.prototype.listen = originalListen;
  }
  if (!server) throw new Error('The SUT did not create an HTTP server.');
  const db = require('./database.js');
  return {
    send(endpoint, {method, headers, body, signal}) {
      return new Promise((resolve, reject) => {
        const client = new StreamSocket();
        const inbound = new StreamSocket();
        client.peer = inbound;
        inbound.peer = client;
        client.once('close', () => inbound.destroy());
        inbound.on('error', reject);
        server.emit('connection', inbound);
        const agent = new http.Agent({keepAlive: false});
        agent.createConnection = () => client;
        const requestHeaders = Object.fromEntries(headers);
        if (body !== undefined) requestHeaders['Content-Length'] = Buffer.byteLength(body);
        const request = http.request(endpoint, {method, headers: requestHeaders, agent, signal}, response => {
          const chunks = [];
          response.on('data', chunk => chunks.push(chunk));
          response.on('error', reject);
          response.on('end', () => {
            const raw = Buffer.concat(chunks).toString('utf-8');
            resolve({
              status: response.statusCode,
              headers: new Headers(response.headers),
              text: async () => raw,
            });
          });
        });
        request.on('error', reject);
        request.end(body);
      });
    },
    close() {
      return new Promise((resolve, reject) => db.close(error => error ? reject(error) : resolve()));
    },
  };
}
