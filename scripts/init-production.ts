import { pool, rows } from "../src/lib/stock/db";
import { initializeProduction } from "../src/lib/production/initialize";
import { GRANTS } from "../src/lib/production/domain";
try {
  const [actor] = await rows(
    `SELECT id,name,email FROM "User" WHERE role='admin' ORDER BY id LIMIT 1`,
  );
  if (!actor) throw new Error("Create an administrator first.");
  console.log(await initializeProduction({ ...actor, grants: GRANTS }));
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
