import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const cached = globalForPrisma.prisma;
const isStale = cached
  ? !("purchaseLog" in cached) ||
    !("waChatHistory" in cached) ||
    !("waConversationState" in cached)
  : false;

export const prisma =
  !cached || isStale
    ? new PrismaClient({
        log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
      })
    : cached;

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
