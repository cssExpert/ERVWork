import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import pg from "pg";

/** Creates and migrates the test database. Refuses anything not clearly named as one. */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL is not set");
  const target = new URL(url);
  const name = target.pathname.slice(1);
  if (!/^[a-z0-9_]+_test$/.test(name)) throw new Error("The test database name must end in _test");
  target.pathname = "/postgres";
  const client = new pg.Client({ connectionString: target.href });
  await client.connect();
  const found = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
  if (found.rowCount === 0) await client.query(`CREATE DATABASE "${name}"`);
  await client.end();
  execFileSync("pnpm", ["migrate:deploy"], {
    cwd: fileURLToPath(new URL("../../database", import.meta.url)),
    env: { ...process.env, DATABASE_URL: url },
    stdio: "pipe",
  });
}
