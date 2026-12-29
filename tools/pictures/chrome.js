// Google Chrome without a window, for the tools that draw. Set CHROME to its program file if it is not in the usual place.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = process.env.CHROME ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((file) => fs.existsSync(file));

// folder: a place for files that nobody needs afterwards.
// page(): an empty page. ask() gives it an order of the DevTools protocol, run() calls a function in it.
export async function openChrome(...options) {
  if (!CHROME) {
    console.error('Google Chrome was not found. Set CHROME to its program file.');
    process.exit(1);
  }
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pictures-'));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${folder}`, ...options, 'about:blank']);
  const address = await new Promise((done) => {
    let said = '';
    chrome.stderr.on('data', (part) => {
      said += part;
      const found = /ws:\/\/\S+/.exec(said);
      if (found) done(found[0]);
    });
  });
  const socket = new WebSocket(address);
  await new Promise((done) => socket.addEventListener('open', done));
  const waiting = new Map();
  socket.addEventListener('message', ({ data }) => {
    const { id, result, error } = JSON.parse(data);
    waiting.get(id)?.(result ?? { error });
    waiting.delete(id);
  });
  let asked = 0;
  const order = (method, params, sessionId) => new Promise((done) => {
    asked += 1;
    waiting.set(asked, done);
    socket.send(JSON.stringify({ id: asked, method, params, sessionId }));
  });

  return {
    folder,
    async page() {
      const { targetId } = await order('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await order('Target.attachToTarget', { targetId, flatten: true });
      return {
        ask: (method, params) => order(method, params, sessionId),
        async run(what, given) {
          const { result, exceptionDetails, error } = await order('Runtime.evaluate', { expression: `(${what})(${JSON.stringify(given)})`, awaitPromise: true, returnByValue: true }, sessionId);
          if (!result || exceptionDetails) throw new Error(exceptionDetails?.exception?.description ?? error?.message ?? 'no answer');
          return result.value;
        },
        close: () => order('Target.closeTarget', { targetId }),
      };
    },
    async close() {
      socket.close();
      const ended = new Promise((done) => chrome.on('exit', done));
      chrome.kill();
      await ended;
      fs.rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    },
  };
}
