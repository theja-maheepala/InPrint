import "dotenv/config";
import { spawnSync } from "node:child_process";
import { access } from "node:fs/promises";
import path from "node:path";
const filename = process.argv.find((arg) => arg.endsWith(".dump"));
if (!filename || !process.argv.includes("--confirm-restore")) {
  console.log(
    "Usage: npm run database:restore -- /absolute/path/backup.dump --confirm-restore\nRestores into DATABASE_URL. Existing data is replaced. Use a separate recovery database for verification.",
  );
  process.exit(process.argv.includes("--help") ? 0 : 1);
}
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
await access(filename);
const result = spawnSync(
  "pg_restore",
  [
    "--clean",
    "--if-exists",
    "--no-owner",
    "--no-privileges",
    "--exit-on-error",
    "--single-transaction",
    "--dbname",
    process.env.DATABASE_URL,
    path.resolve(filename),
  ],
  { stdio: "inherit" },
);
if (result.error || result.status !== 0)
  throw new Error("Restore failed. Review pg_restore diagnostics.");
console.log("Database restore completed.");
