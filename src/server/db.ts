// SQLite via Node's built-in `node:sqlite` (no dependency). Server-only module.
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { MIGRATIONS } from "./migrations";

export type Db = DatabaseSync;

/** Opens a database and applies pending migrations (tracked with PRAGMA user_version). */
export function openDb(path: string): Db {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA foreign_keys = ON;");
  if (path !== ":memory:") db.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
  migrate(db);
  return db;
}

export function migrate(db: Db): void {
  const row = db.prepare("PRAGMA user_version").get() as { user_version: number };
  for (let v = row.user_version; v < MIGRATIONS.length; v++) {
    db.exec("BEGIN");
    try {
      db.exec(MIGRATIONS[v] as string);
      db.exec(`PRAGMA user_version = ${v + 1}`);
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
}

let instance: Db | null = null;

/**
 * DB_PATH, or ./data/fatuescacs.db outside production. Production requires DB_PATH: hosts
 * that redeploy into a fresh folder (e.g. Hostinger) would otherwise silently drop the data.
 */
export function dbPath(env: Partial<Record<string, string>>): string {
  if (env.DB_PATH) return env.DB_PATH;
  if (env.NODE_ENV === "production") {
    throw new Error(
      "DB_PATH no está definido. En producción indica la ruta del fichero SQLite, " +
        "fuera de la carpeta de despliegue (p. ej. /home/<usuario>/fatuescacs-data/fatuescacs.db).",
    );
  }
  return "data/fatuescacs.db";
}

/** Process-wide database at dbPath(process.env). */
export function getDb(): Db {
  if (!instance) {
    // The DB file lives outside the build: tell Turbopack not to trace it.
    instance = openDb(resolve(/*turbopackIgnore: true*/ dbPath(process.env)));
  }
  return instance;
}
