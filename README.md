# InPrint

A Next.js and PostgreSQL manufacturing, inventory and warehouse application.

```sh
npm ci
# Configure DATABASE_URL and SESSION_SECRET in .env using .env.example.
npm run seed:admin
npx --no-install prisma db migrate --yes
npm run inventory:init
npm run dev
```

Open [the local app](http://localhost:3000). Inventory opens the inventory workspace; the original material register remains available to users who can view costs.

See [inventory setup, workflows, permissions and integration boundaries](docs/inventory.md) for migrations, operating instructions, acceptance checks, replenishment scheduling, backup/restore and deployment limitations.

```sh
npm run test:inventory
npx --no-install tsc --noEmit
npm run lint
npm run build
```

See [the Prisma 8 project guide](prisma-8.md) before changing the contract or migrations, and read the installed Next.js docs referenced by `AGENTS.md` before changing application behavior.

## Manufacturing workspace

Open `/manufacturing/manage/overview` for approved BOM/routing revisions, controlled manufacturing orders, work-order timing, partial production, quality-held stock release, capacity planning, MPS, subcontracting, maintenance, engineering changes, documents and reports. See [the manufacturing guide](docs/manufacturing.md) for setup, permissions, workflow, costing, validation and current boundaries.

```bash
npm run manufacturing:init
npm run test:manufacturing
```

Apply the checked-in migration packages before initialization. Manufacturing document storage at `data/production-documents` must be persisted and backed up with the database.
