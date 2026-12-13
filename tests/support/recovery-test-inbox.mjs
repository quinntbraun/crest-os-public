import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { createServer as http } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import { randomUUID } from 'node:crypto';

function bind(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

// Standalone loopback inbox. Accepts only the randomly selected .example
// recipient, never delivers or relays, and does not retain messages.
export async function recoveryTestInbox(email) {
  assert.equal(process.env.CREST_ENV, 'test');
  assert(/^synthetic-[0-9a-f-]{36}@example\.com$/.test(email));
  let code = null;
  const sockets = new Set();
  const inbox = createServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => socket.destroy());
    socket.setTimeout(10000, () => socket.destroy());
    socket.setEncoding('ascii');
    socket.write('220 localhost test\r\n');
    let total = 0,
      recipient = false,
      data = false,
      buffer = '',
      message = '';
    socket.on('data', (chunk) => {
      total += chunk.length;
      if (total > 65536) return socket.destroy();
      buffer += chunk;
      while (buffer.includes('\r\n')) {
        const pos = buffer.indexOf('\r\n'),
          line = buffer.slice(0, pos);
        buffer = buffer.slice(pos + 2);
        if (data) {
          if (line !== '.') {
            message += line + '\n';
            continue;
          }
          const body = message.replace(/=\n/g, '');
          code = /Owner proof (\d{6,10})\b/.exec(body)?.[1] ?? null;
          message = '';
          data = false;
          recipient = false;
          socket.write('250 OK\r\n');
        } else if (/^(EHLO |HELO |MAIL FROM:|RSET)/i.test(line)) socket.write('250 localhost\r\n');
        else if (line.toLowerCase() === 'rcpt to:<' + email + '>') {
          recipient = true;
          socket.write('250 OK\r\n');
        } else if (line === 'DATA' && recipient) {
          data = true;
          socket.write('354 Continue\r\n');
        } else if (line === 'QUIT') socket.end('221 Closing\r\n');
        else socket.end('550 Refused\r\n');
      }
    });
  });
  const path = '/' + randomUUID();
  const server = http((req, res) => {
    if (req.url !== path || req.method !== 'GET') {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end('<p>Owner proof {{ .Token }}</p>');
  });
  const mailPort = await bind(inbox),
    templatePort = await bind(server);
  return {
    settings: { mailPort, templatePort, path },
    async take() {
      for (let i = 0; !code && i < 40; i++) await delay(100);
      const value = code;
      code = null;
      assert(value, 'Expected one private local recovery email');
      return value;
    },
    async close() {
      code = null;
      server.closeAllConnections();
      for (const socket of sockets) socket.destroy();
      await Promise.all([server, inbox].map((s) => new Promise((resolve) => s.close(resolve))));
    },
  };
}
