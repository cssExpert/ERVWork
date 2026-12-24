import { Prisma } from "@ervwork/database";

export type ErrorCode = "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT" | "INVALID" | "RATE_LIMITED";

/** An expected failure whose message is safe to show to the person who caused it. */
export class AppError extends Error {
  constructor(readonly code: ErrorCode, message: string, readonly field?: string) {
    super(message);
    this.name = "AppError";
  }
}

export const notFound = (what: string) => new AppError("NOT_FOUND", `${what} was not found`);

/** Turns a unique-constraint violation into a readable error. */
export async function orConflict<T>(work: Promise<T>, message: string, field?: string): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError("CONFLICT", message, field);
    }
    throw error;
  }
}
