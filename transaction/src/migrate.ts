import { DataSource } from "typeorm";
import { readFileSync, readdirSync } from "fs";
import { join } from "path";
async function migrate() {
  const db = new DataSource({
    type: "postgres",
    host: process.env.DB_HOST ?? "localhost",
    port: Number(process.env.DB_PORT ?? 5432),
    username: process.env.DB_USER ?? "ci",
    password: process.env.DB_PASSWORD ?? "ci_local",
    database: process.env.DB_NAME ?? "transaction",
  });
  await db.initialize();
  const query = db.createQueryRunner();
  await query.connect();
  await query.startTransaction();
  try {
    await query.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
      "ci-transaction-migrations",
    ]);
    await query.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())",
    );
    for (const name of readdirSync(join(process.cwd(), "migrations"))
      .filter((name) => name.endsWith(".sql"))
      .sort()) {
      const rows: unknown[] = await query.query(
        "SELECT name FROM schema_migrations WHERE name=$1",
        [name],
      );
      if (rows.length) continue;
      await query.query(
        readFileSync(join(process.cwd(), "migrations", name), "utf8"),
      );
      await query.query("INSERT INTO schema_migrations(name) VALUES ($1)", [
        name,
      ]);
    }
    await query.commitTransaction();
  } catch (error) {
    await query.rollbackTransaction();
    throw error;
  } finally {
    await query.release();
    await db.destroy();
  }
}
void migrate();
