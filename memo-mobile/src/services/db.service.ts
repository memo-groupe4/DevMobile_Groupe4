// Base locale (SQLite) : tout ce qui doit rester consultable hors ligne.
// Une seule table clé/valeur JSON ; « parent » sert à regrouper (messages d'une conversation,
// passages d'un document) et « search » à la recherche locale.
import { Platform } from 'react-native';
import * as SQLite from 'expo-sqlite';

export type Collection =
  | 'kv'
  | 'catalogue' // tous les documents accessibles (métadonnées)
  | 'downloads' // documents présents sur le téléphone
  | 'passages'
  | 'conversations'
  | 'messages'
  | 'queue'
  | 'saved'
  | 'notifications';

export type Row<T> = { id: string; data: T; parent?: string; search?: string };

type Stored = { id: string; parent: string; search: string; data: string };

let db: SQLite.SQLiteDatabase | null = null;
let opening: Promise<void> | null = null;
// Une seule transaction à la fois (la synchronisation et le chat peuvent écrire en même temps)
let writing: Promise<unknown> = Promise.resolve();
// Repli en mémoire (navigateur, pendant le développement)
const memory = new Map<Collection, Map<string, Stored>>();

function open() {
  opening ??= (async () => {
    if (Platform.OS === 'web') return;
    db = await SQLite.openDatabaseAsync('memo-v2.db');
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS records(
        collection TEXT NOT NULL,
        id TEXT NOT NULL,
        parent TEXT NOT NULL DEFAULT '',
        search TEXT NOT NULL DEFAULT '',
        data TEXT NOT NULL,
        PRIMARY KEY(collection, id)
      );
      CREATE INDEX IF NOT EXISTS records_parent ON records(collection, parent);
    `);
  })();
  return opening;
}

function bucket(collection: Collection) {
  let map = memory.get(collection);
  if (!map) memory.set(collection, (map = new Map()));
  return map;
}

/** Texte comparable : minuscules, sans accents. */
export function normalize(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

export const dbService = {
  init: open,

  async putAll<T>(collection: Collection, rows: Row<T>[]) {
    await open();
    const stored = rows.map((r) => ({ id: r.id, parent: r.parent ?? '', search: r.search ?? '', data: JSON.stringify(r.data) }));
    if (!db) {
      stored.forEach((s) => bucket(collection).set(s.id, s));
      return;
    }
    const write = writing.then(() =>
      db!.withTransactionAsync(async () => {
        for (const s of stored) {
          await db!.runAsync(
            'INSERT OR REPLACE INTO records (collection, id, parent, search, data) VALUES (?, ?, ?, ?, ?)',
            collection, s.id, s.parent, s.search, s.data
          );
        }
      })
    );
    writing = write.catch(() => null);
    await write;
  },

  put<T>(collection: Collection, row: Row<T>) {
    return this.putAll(collection, [row]);
  },

  async get<T>(collection: Collection, id: string): Promise<T | null> {
    await open();
    const row = db
      ? await db.getFirstAsync<{ data: string }>('SELECT data FROM records WHERE collection = ? AND id = ?', collection, id)
      : bucket(collection).get(id);
    return row ? (JSON.parse(row.data) as T) : null;
  },

  async all<T>(collection: Collection, parent?: string): Promise<T[]> {
    await open();
    let rows: { data: string }[];
    if (!db) rows = [...bucket(collection).values()].filter((r) => parent === undefined || r.parent === parent);
    else if (parent === undefined) rows = await db.getAllAsync('SELECT data FROM records WHERE collection = ?', collection);
    else rows = await db.getAllAsync('SELECT data FROM records WHERE collection = ? AND parent = ?', collection, parent);
    return rows.map((r) => JSON.parse(r.data) as T);
  },

  /** Lignes dont le texte contient TOUS les mots donnés (déjà normalisés). */
  async search<T>(collection: Collection, words: string[], limit = 30): Promise<T[]> {
    await open();
    if (words.length === 0) return [];
    let rows: { data: string }[];
    if (!db) {
      rows = [...bucket(collection).values()].filter((r) => words.every((w) => r.search.includes(w))).slice(0, limit);
    } else {
      const where = words.map(() => "search LIKE ? ESCAPE '\\'").join(' AND ');
      const params = words.map((w) => `%${w.replace(/[\\%_]/g, '\\$&')}%`);
      rows = await db.getAllAsync(`SELECT data FROM records WHERE collection = ? AND ${where} LIMIT ?`, [collection, ...params, limit]);
    }
    return rows.map((r) => JSON.parse(r.data) as T);
  },

  async remove(collection: Collection, id: string) {
    await open();
    if (!db) {
      bucket(collection).delete(id);
      return;
    }
    await db.runAsync('DELETE FROM records WHERE collection = ? AND id = ?', collection, id);
  },

  async removeByParent(collection: Collection, parent: string) {
    await open();
    if (!db) {
      for (const [id, row] of bucket(collection)) if (row.parent === parent) bucket(collection).delete(id);
      return;
    }
    await db.runAsync('DELETE FROM records WHERE collection = ? AND parent = ?', collection, parent);
  },

  async clear(collection?: Collection) {
    await open();
    if (!db) {
      if (collection) bucket(collection).clear();
      else memory.clear();
      return;
    }
    if (collection) await db.runAsync('DELETE FROM records WHERE collection = ?', collection);
    else await db.runAsync('DELETE FROM records');
  },

  // Valeurs isolées (profil, réglages, curseurs…)
  getValue<T>(key: string) {
    return this.get<T>('kv', key);
  },
  setValue<T>(key: string, value: T) {
    return this.put<T>('kv', { id: key, data: value });
  }
};
