import { isCronOrServiceRole, isStaffCaller } from "../_shared/cron-auth.ts";

export async function canGenerateConvention(req: Request): Promise<boolean> {
  return await isCronOrServiceRole(req) || await isStaffCaller(req, "formations");
}