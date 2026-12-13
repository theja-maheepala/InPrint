import { pool, rows } from "../src/lib/stock/db";
import { generateProcurement } from "../src/lib/stock/workflows";
try {
  const [actor] = await rows(
    `SELECT id,name,email FROM "User" WHERE role='admin' ORDER BY id LIMIT 1`,
  );
  if (!actor)
    throw new Error("No administrator is available for the replenishment job.");
  let generated = 0,
    skipped = 0;
  for (const rule of await rows(
    `SELECT id FROM "InventoryReorderRule" WHERE active ORDER BY id`,
  )) {
    try {
      await generateProcurement(rule.id, {
        id: actor.id,
        name: actor.name,
        email: actor.email,
      });
      generated++;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/already exists|above the minimum/.test(message)) skipped++;
      else throw error;
    }
  }
  console.log({ generated, skipped });
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
