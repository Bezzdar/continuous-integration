import { DataSource } from "typeorm";
import { readFileSync } from "fs";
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
  try {
    await db.query(
      readFileSync(
        join(process.cwd(), "migrations", "001_initial.sql"),
        "utf8",
      ),
    );
  } finally {
    await db.destroy();
  }
}
void migrate();
