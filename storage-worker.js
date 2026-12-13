'use strict';
const path = require('node:path');
const { spawn } = require('node:child_process');

function binary() {
  return __dirname.includes('.asar')
    ? path.join(process.resourcesPath, 'jozmoz-worker.exe')
    : path.join(__dirname, 'target', 'release', 'jozmoz-worker.exe');
}

function createWorker(root, executable = binary()) {
  const child = spawn(executable, [root], {
    windowsHide: true, shell: false, stdio: ['pipe', 'pipe', 'ignore'],
    env: { SystemRoot: process.env.SystemRoot }
  });
  let sequence = 0;
  let closed = false;
  let buffer = Buffer.alloc(0);
  const pending = new Map();
  function close(code = 'CANCELLED') {
    if (closed) return;
    closed = true;
    for (const p of pending.values()) {
      clearTimeout(p.timer);
      p.reject(new Error(code));
    }
    pending.clear();
    child.stdin.destroy();
    child.kill();
  }
  function failed() { close('WORKER_UNAVAILABLE'); }
  child.once('error', failed);
  child.once('exit', failed);
  child.stdin.on('error', failed);
  child.stdout.on('error', failed);
  child.stdout.on('data', chunk => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 4) {
      const size = buffer.readUInt32LE();
      if (!size || size > 192) return failed();
      if (buffer.length < size + 4) return;
      const [version, seq, ...values] = buffer.toString('utf8',4,4+size).split('\t');
      buffer = buffer.subarray(4+size);
      const p = pending.get(seq);
      if (version !== 'storage-v1' || !p) return failed();
      let result;
      if (values.length === 1 && ['BLOCKED','IO'].includes(values[0])) {
        result = { ok: false, error: values[0] === 'BLOCKED' ? 'SYMLINK_CONTAINMENT_BLOCKED' : 'STORAGE_READ_FAILED' };
      } else {
        if (values.length !== 5 || !/^[01]$/.test(values[0]) ||
            !values.every(v => /^\d+$/.test(v) && Number.isSafeInteger(Number(v)))) return failed();
        const [exists,totalBytes,cacheBytes,cookiesBytes,extensionsBytes] = values.map(Number);
        const otherBytes = totalBytes - cacheBytes - cookiesBytes - extensionsBytes;
        if (otherBytes < 0 || (!exists && totalBytes)) return failed();
        result = { ok: true, profileId: p.id, exists: Boolean(exists), totalBytes,
          cacheBytes, cookiesBytes, extensionsBytes, otherBytes };
      }
      pending.delete(seq);
      clearTimeout(p.timer);
      p.resolve(result);
    }
  });

  function info(id) {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      return Promise.resolve({ ok: false, error: 'INVALID_ID' });
    }
    if (closed) return Promise.reject(new Error('WORKER_UNAVAILABLE'));
    if (pending.size >= 200) return Promise.reject(new Error('WORKER_BUSY'));
    const seq = String(sequence = (sequence+1) >>> 0);
    const body = Buffer.from(['storage-v1',seq,id].join('\t'));
    const frame = Buffer.alloc(4+body.length);
    frame.writeUInt32LE(body.length);
    body.copy(frame,4);
    return new Promise((resolve,reject) => {
      const timer = setTimeout(() => close('TIMEOUT'), 30000);
      pending.set(seq,{id,resolve,reject,timer});
      child.stdin.write(frame);
    });
  }
  return { info, close, pid: child.pid, get closed() { return closed; } };
}
module.exports = { createWorker, binary };
