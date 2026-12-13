import "dotenv/config";
import { spawnSync } from "node:child_process";
import { mkdir, readdir, stat, unlink, chmod } from "node:fs/promises";
import path from "node:path";
if (process.argv.includes("--help")) {
  console.log(
    "Usage: npm run database:backup\nRequires PostgreSQL pg_dump. Configure DATABASE_URL, BACKUP_DIR and BACKUP_RETENTION_DAYS.",
  );
  process.exit(0);
}
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
const directory = path.resolve(process.env.BACKUP_DIR || "backups");
const retention = Number(process.env.BACKUP_RETENTION_DAYS || 30);
if (!Number.isInteger(retention) || retention < 1)
  throw new Error("BACKUP_RETENTION_DAYS must be a positive integer.");
await mkdir(directory, { recursive: true, mode: 0o700 });
const filename = path.join(
  directory,
  `inprint-${new Date().toISOString().replaceAll(":", "-")}.dump`,
);
const result = spawnSync(
  "pg_dump",
  ["--format=custom", "--no-owner", "--file", filename],
  {
    env: { ...process.env, PGDATABASE: process.env.DATABASE_URL },
    stdio: "inherit",
  },
);
if (result.error || result.status !== 0) {
  await unlink(filename).catch(() => {});
  throw new Error(
    "Backup failed. Install a compatible pg_dump and check database access.",
  );
}
await chmod(filename, 0o600);
for (const entry of await readdir(directory, { withFileTypes: true })) {
  if (!entry.isFile() || !/^inprint-[0-9T.Z-]+\.dump$/.test(entry.name))
    continue;
  const candidate = path.join(directory, entry.name);
  const info = await stat(candidate);
  if (Date.now() - info.mtimeMs > retention * 86400000) await unlink(candidate);
}
console.log(`Created database backup: ${filename}`);
