import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { Pool, type PoolClient, type QueryResultRow } from "pg";

const globalDb = globalThis as unknown as { inventoryPool?: Pool };
export const pool =
  globalDb.inventoryPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 8,
    connectionTimeoutMillis: 5000,
  });
if (process.env.NODE_ENV !== "production") globalDb.inventoryPool = pool;
export type Tx = PoolClient;
const currentTransaction = new AsyncLocalStorage<Tx>();
const transactionQueues = new WeakMap<Tx, Promise<unknown>>();
export async function rows<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  values: unknown[] = [],
  tx?: Tx,
): Promise<T[]> {
  const client = tx ?? currentTransaction.getStore();
  if (!client) return (await pool.query<T>(sql, values)).rows;
  const previous = transactionQueues.get(client) ?? Promise.resolve();
  const query = previous.then(() => client.query<T>(sql, values));
  transactionQueues.set(
    client,
    query.then(
      () => undefined,
      () => undefined,
    ),
  );
  return (await query).rows;
}
export async function transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
  const existing = currentTransaction.getStore();
  if (existing) return work(existing);
  const tx = await pool.connect();
  try {
    await tx.query("BEGIN");
    // All inventory writers share this lock, including legacy/manufacturing adapters.
    // PostgreSQL releases it on commit/rollback; reservations cannot double allocate.
    await tx.query("SELECT pg_advisory_xact_lock(724911, 1)");
    const result = await currentTransaction.run(tx, () => work(tx));
    await tx.query("COMMIT");
    return result;
  } catch (error) {
    await tx.query("ROLLBACK");
    throw error;
  } finally {
    tx.release();
  }
}
export const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;
