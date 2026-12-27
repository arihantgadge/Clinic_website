// The site's data lives in small JSON files, so a clinic can back it up by copying one folder.
// A file is read again only when it has changed. What read() returns is shared: change it only on the way to write().
import fs from 'node:fs';
import path from 'node:path';

export function createStore(dir) {
  const file = (name) => path.join(dir, `${name}.json`);
  const kept = new Map();

  function read(name, fallback) {
    let stat;
    try {
      stat = fs.statSync(file(name));
    } catch (error) {
      if (error.code === 'ENOENT' && fallback !== undefined) return structuredClone(fallback);
      throw error;
    }
    const known = kept.get(name);
    if (known?.time === stat.mtimeMs && known.size === stat.size) return known.value;
    const raw = fs.readFileSync(file(name), 'utf8');
    try {
      const value = JSON.parse(raw);
      kept.set(name, { value, time: stat.mtimeMs, size: stat.size });
      return value;
    } catch (error) {
      throw Object.assign(new Error(`clinics/${path.basename(dir)}/${name}.json has a mistake: ${error.message}`), { file: name });
    }
  }

  // Write to a temporary file first, so a power cut never leaves half a list.
  function write(name, value) {
    kept.delete(name);
    const temporary = `${file(name)}.tmp`;
    fs.writeFileSync(temporary, `${JSON.stringify(value, null, 1)}\n`);
    for (let attempt = 1; ; attempt++) {
      try {
        fs.renameSync(temporary, file(name));
        const stat = fs.statSync(file(name));
        kept.set(name, { value, time: stat.mtimeMs, size: stat.size });
        return;
      } catch (error) {
        // On Windows a virus scanner can hold the file for a moment.
        if (attempt === 5 || !['EPERM', 'EACCES', 'EBUSY'].includes(error.code)) throw error;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 40);
      }
    }
  }

  // The names of the files that start with these letters, oldest first: visits-2026-11, visits-2026-12.
  const list = (start) => (fs.existsSync(dir) ? fs.readdirSync(dir) : [])
    .filter((name) => name.startsWith(start) && name.endsWith('.json')).map((name) => name.slice(0, -5)).sort();

  return { read, write, list, dir };
}

// The same, without files. Sample data is made in here first.
export function createMemory(files = {}) {
  return {
    read: (name, fallback) => files[name] ?? (fallback === undefined ? files[name] : structuredClone(fallback)),
    write: (name, value) => { files[name] = value; },
    list: (start) => Object.keys(files).filter((name) => name.startsWith(start)).sort(),
    files,
  };
}

// A clinic's data to play with: it reads the real files, but nothing written to it is kept.
export function createPlayground(store) {
  const mine = {};
  return {
    read: (name, fallback) => (mine[name] ??= structuredClone(store.read(name, fallback))),
    write: (name, value) => { mine[name] = value; },
    list: (start) => [...new Set([...store.list(start), ...Object.keys(mine).filter((name) => name.startsWith(start))])].sort(),
  };
}
