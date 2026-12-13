import { pool, rows } from "../src/lib/stock/db.ts";
import { initializeInventory } from "../src/lib/stock/initialize.ts";
try {
  const [actor] = await rows(
    `SELECT id,name,email FROM "User" WHERE role='admin' ORDER BY id LIMIT 1`,
  );
  if (!actor)
    throw new Error("Create an administrator before initializing inventory.");
  console.log(
    await initializeInventory({
      id: actor.id,
      name: actor.name,
      email: actor.email,
    }),
  );
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
