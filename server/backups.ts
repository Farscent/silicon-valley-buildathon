import { DatabaseSync } from "node:sqlite";
import { mkdirSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
export function backupDatabase(db: DatabaseSync, destination: string) {
  const path = resolve(destination);
  if (existsSync(path))
    throw new Error(
      "Backup destination already exists; choose a new filename.",
    );
  mkdirSync(dirname(path), { recursive: true });
  db.prepare("VACUUM INTO ?").run(path);
  return path;
}
export function inspectBackup(path: string) {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    const rows = db.prepare("PRAGMA integrity_check").all();
    if (rows.some((row) => row.integrity_check !== "ok"))
      throw new Error("Backup integrity check failed.");
    return {
      integrity: "ok",
      users: Number(
        (db.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number })
          .n,
      ),
    };
  } finally {
    db.close();
  }
}
