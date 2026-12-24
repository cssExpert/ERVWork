import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "./generated/client";

export { Prisma, type AuthTokenPurpose, type TokenScope } from "./generated/client";

const store = globalThis as unknown as { ervworkDb?: PrismaClient };

function connect(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

/**
 * Unrestricted client. Use it only for identity (users, sessions, tokens) and for finding or creating
 * a tenant before one is known. Everything inside an organization goes through `withTenant`.
 */
export function systemDb(): PrismaClient {
  return (store.ervworkDb ??= connect());
}

export type Tx = Prisma.TransactionClient;

/** Runs `work` in a transaction where row-level security exposes a single organization. */
export function withTenant<T>(organizationId: string, work: (tx: Tx) => Promise<T>): Promise<T> {
  return systemDb().$transaction(async (tx) => {
    // `true` makes both settings local to this transaction, so pooled connections stay clean.
    await tx.$queryRaw`SELECT set_config('app.organization_id', ${organizationId}, true), set_config('role', 'app_tenant', true)`;
    return work(tx);
  });
}
