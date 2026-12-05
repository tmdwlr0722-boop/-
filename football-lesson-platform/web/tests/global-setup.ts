import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** 테스트 전용 SQLite 파일(prisma/test.db)을 지우고 스키마로 새로 만든다. */
export default function setup() {
  const testDb = fileURLToPath(new URL("../prisma/test.db", import.meta.url));
  rmSync(testDb, { force: true });
  rmSync(testDb + "-journal", { force: true });
  const env = { ...process.env, DATABASE_URL: "file:../test.db" };
  execSync("node scripts/prepare-db.mjs && npx prisma db push --skip-generate --schema prisma/generated/schema.prisma", {
    env,
    stdio: "ignore",
  });
}
