import "dotenv/config";

import bcrypt from "bcryptjs";

import { db } from "../src/prisma/db.ts";

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@inprint.local";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "Admin123!";
const ADMIN_NAME = process.env.SEED_ADMIN_NAME ?? "Admin";

async function main() {
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  const existing = await db.orm.public.User.where({ email: ADMIN_EMAIL }).first();

  if (existing) {
    await db.orm.public.User.where({ id: existing.id }).update({
      name: ADMIN_NAME,
      passwordHash,
      role: "admin",
      mustChangePassword: false,
    });
    console.log(`Updated admin: ${ADMIN_EMAIL}`);
  } else {
    await db.orm.public.User.create({
      email: ADMIN_EMAIL,
      name: ADMIN_NAME,
      passwordHash,
      role: "admin",
      mustChangePassword: false,
    });
    console.log(`Created admin: ${ADMIN_EMAIL}`);
  }

  console.log(`Password: ${ADMIN_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.close();
  });
