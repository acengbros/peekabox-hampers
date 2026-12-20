import { prisma } from "./prisma";

export interface ActivityLogInput {
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  description: string;
}

/**
 * Mencatat aktivitas penting Owner & Packer ke tabel activity_logs.
 * Bersifat fail-safe agar tidak menggagalkan operasi utama bila logging gagal.
 */
export async function logActivity(input: ActivityLogInput): Promise<void> {
  try {
    await prisma.activityLog.create({
      data: {
        actor_id: input.actorId,
        actor_name: input.actorName,
        actor_role: input.actorRole,
        action: input.action,
        entity_type: input.entityType ?? null,
        entity_id: input.entityId ?? null,
        description: input.description,
      },
    });
  } catch (err) {
    console.error("Gagal mencatat activity log:", err);
  }
}
