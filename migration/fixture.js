const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function fixture() {
  const previous = process.env.PORTABLE_EXECUTABLE_DIR;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jozmoz-migration-'));
  process.env.PORTABLE_EXECUTABLE_DIR = dir;
  const root = path.join(dir, 'data', 'profiles_storage');
  fs.mkdirSync(root, { recursive: true });
  function put(name, size) {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.alloc(size, 7));
    return file;
  }
  function close() {
    if (previous === undefined) delete process.env.PORTABLE_EXECUTABLE_DIR;
    else process.env.PORTABLE_EXECUTABLE_DIR = previous;
    fs.rmSync(dir, { force: true, recursive: true });
  }
  return { root, dir, put, close };
}
module.exports = fixture;
