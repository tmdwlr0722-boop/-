// DATABASE_URL 이 postgres 주소이면 PostgreSQL용 스키마를 만들어 사용한다.
// - PC(로컬): file:./dev.db → SQLite 그대로 (prisma/schema.prisma)
// - 온라인(Vercel): postgresql://... → prisma/generated/schema.prisma (provider만 교체)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const url = process.env.DATABASE_URL ?? "";
const isPg = url.startsWith("postgres://") || url.startsWith("postgresql://");
const src = readFileSync("prisma/schema.prisma", "utf8");
const out = isPg ? src.replace('provider = "sqlite"', 'provider = "postgresql"') : src;
mkdirSync("prisma/generated", { recursive: true });
writeFileSync("prisma/generated/schema.prisma", out);
console.log(`[prepare-db] ${isPg ? "PostgreSQL" : "SQLite"} 스키마 사용`);
