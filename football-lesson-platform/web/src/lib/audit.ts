import { db } from "./db";
export async function audit(actorId: string, action: string, target: string, detail?: unknown) {
  await db.auditLog.create({ data: { actorId, action, target, detail: detail === undefined ? null : JSON.stringify(detail) } });
}
