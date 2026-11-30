import type { Prisma, PrismaClient } from "@prisma/client";

type DbClient = PrismaClient | Prisma.TransactionClient;

export async function writeAuditLog(
  db: DbClient,
  input: {
    action: string;
    entityType: string;
    entityId: string;
    details?: string;
  }
): Promise<void> {
  const details = (input.details ?? "").slice(0, 200);
  await db.auditLog.create({
    data: {
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      details: details || null,
    },
  });
}