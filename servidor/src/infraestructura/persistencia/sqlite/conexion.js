import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';

const ESQUEMA = new URL('../../../../../basedatos/esquema.sql', import.meta.url);

export function abrirBaseDatos(ruta) {
  if (ruta !== ':memory:') mkdirSync(dirname(ruta), { recursive: true });
  const db = new DatabaseSync(ruta);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec(readFileSync(ESQUEMA, 'utf8'));
  return db;
}

export function enTransaccion(db, trabajo) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = trabajo(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
