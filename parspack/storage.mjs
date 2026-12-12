import { createReadStream } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';

export async function openDatabase(dataDir) {
  const db = new DatabaseSync(join(dataDir, 'site.sqlite'));
  db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;');
  db.exec('CREATE TABLE IF NOT EXISTS applied_migrations (name TEXT PRIMARY KEY)');
  const transaction = operation => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = operation();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  };

  const migrations = new URL('../drizzle/', import.meta.url);
  for (const name of (await readdir(migrations)).filter(name => /^\d+_.*\.sql$/.test(name)).sort()) {
    const sql = await readFile(new URL(name, migrations), 'utf8');
    transaction(() => {
      if (db.prepare('SELECT name FROM applied_migrations WHERE name = ?').get(name)) return;
      db.exec(sql);
      db.prepare('INSERT INTO applied_migrations (name) VALUES (?)').run(name);
    });
  }

  db.exec('PRAGMA foreign_keys = ON;');
  const prepare = (sql, params = []) => {
    const statement = db.prepare(sql);
    const execute = () => {
      if (statement.columns().length) return { results: statement.all(...params), meta: { changes: 0 } };
      return { results: [], meta: { changes: statement.run(...params).changes } };
    };
    return {
      bind: (...values) => prepare(sql, values),
      first: () => statement.get(...params) ?? null,
      run: execute,
      all: execute,
    };
  };
  return {
    prepare,
    batch: statements => transaction(() => statements.map(statement => statement.run())),
  };
}

export function videoStorage(dataDir) {
  const videoDir = join(dataDir, 'videos');
  function filePath(key) {
    if (!/^[a-z0-9-]+\/[a-f0-9-]+\.(?:mp4|webm)$/i.test(key)) throw new Error('Invalid video key');
    return join(videoDir, key);
  }
  async function head(key) {
    try {
      const file = await stat(filePath(key));
      return {
        size: file.size,
        httpEtag: `"${file.size}-${file.mtimeMs}"`,
        httpMetadata: { contentType: key.endsWith('.webm') ? 'video/webm' : 'video/mp4' },
      };
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      throw error;
    }
  }
  return {
    head,
    async put(key, bytes) {
      const path = filePath(key);
      const temporaryPath = path + '.upload';
      await mkdir(join(videoDir, key.split('/')[0]), { recursive: true, mode: 0o700 });
      try {
        await writeFile(temporaryPath, Buffer.from(bytes), { mode: 0o600, flag: 'wx' });
        await rename(temporaryPath, path);
      } finally {
        await rm(temporaryPath, { force: true });
      }
    },
    async get(key, options) {
      if (!await head(key)) return null;
      const range = options?.range;
      const stream = createReadStream(filePath(key), range && {
        start: range.offset,
        end: range.offset + range.length - 1,
      });
      return { body: Readable.toWeb(stream) };
    },
    delete: key => rm(filePath(key), { force: true }),
  };
}
