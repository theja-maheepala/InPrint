import "server-only";
import { pool } from "./db";
export type IntegrationHandler = (
  payload: Record<string, unknown>,
  idempotencyKey: string,
) => Promise<void>;
/** Host modules own their consumers and scheduling. Consumers must deduplicate by reference. */
export async function dispatchInventoryEvents(
  handlers: Record<string, IntegrationHandler>,
  limit = 100,
) {
  const targets = Object.keys(handlers);
  if (!targets.length) return 0;
  let processed = 0;
  for (let i = 0; i < Math.min(limit, 1000); i++) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const { rows } = await client.query(
        `SELECT * FROM "InventoryIntegrationEvent" WHERE status='Pending' AND target=ANY($1::text[]) ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1`,
        [targets],
      );
      const event = rows[0];
      if (!event) {
        await client.query("COMMIT");
        break;
      }
      await handlers[event.target](JSON.parse(event.payload), event.reference);
      await client.query(
        `UPDATE "InventoryIntegrationEvent" SET status='Done',"processedAt"=now() WHERE id=$1`,
        [event.id],
      );
      await client.query("COMMIT");
      processed++;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
  return processed;
}
