import { toNumber } from "@/lib/inventory";
import { db } from "@/prisma/db";

export async function adjustProductReserved(
  productId: number,
  delta: number,
) {
  if (!delta) return;

  const product = await db.orm.public.Product.where({ id: productId })
    .select("id", "reserved")
    .first();
  if (!product) {
    throw new Error(`Product ${productId} was not found.`);
  }

  const nextReserved = Math.max(0, toNumber(product.reserved) + delta);
  await db.orm.public.Product.where({ id: productId }).update({
    reserved: String(nextReserved),
  });
}

/** Consume reserved stock into actual on-hand deduction. */
export async function consumeReservedStock(productId: number, qty: number) {
  if (qty <= 0) return;

  const product = await db.orm.public.Product.where({ id: productId })
    .select("id", "onHand", "reserved")
    .first();
  if (!product) {
    throw new Error(`Product ${productId} was not found.`);
  }

  const onHand = toNumber(product.onHand);
  const reserved = toNumber(product.reserved);
  await db.orm.public.Product.where({ id: productId }).update({
    onHand: String(Math.max(0, onHand - qty)),
    reserved: String(Math.max(0, reserved - qty)),
  });
}
