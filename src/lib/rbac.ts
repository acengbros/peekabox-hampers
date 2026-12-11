import { getCurrentUser, type SessionUser } from "./auth";

export type UserRole = "OWNER" | "PACKER";

export async function getCurrentRole(): Promise<UserRole> {
  const user = await getCurrentUser();
  return user?.role === "OWNER" ? "OWNER" : "PACKER";
}

export async function requireAuthUser(): Promise<SessionUser | null> {
  return getCurrentUser();
}

export function isOwner(role: UserRole): boolean {
  return role === "OWNER";
}

export function getRoleLabel(role: UserRole): string {
  return role === "OWNER" ? "Owner (Admin Utama)" : "Packer (Tim Packing)";
}
