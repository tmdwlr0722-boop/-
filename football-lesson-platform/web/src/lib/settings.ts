import { db } from "./db";
import { DEFAULT_FEE_RATE } from "./constants";

export async function getDefaultFeeRate() {
  const s = await db.setting.findUnique({ where: { key: "feeRate" } });
  return s ? Number(s.value) : DEFAULT_FEE_RATE;
}
export async function setDefaultFeeRate(rate: number) {
  await db.setting.upsert({ where: { key: "feeRate" }, update: { value: String(rate) }, create: { key: "feeRate", value: String(rate) } });
}
