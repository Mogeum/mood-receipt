/**
 * E2E 가 뒷정리를 하지 않아 쌓인 테스트 영수증을 치운다.
 *
 * 왜 필요한가: 테스트 계정에 100장 넘게 쌓여 /notes HTML 이 2MB 가 되고
 * "새로고침 연타" E2E 가 30초 타임아웃으로 터졌다.
 * 재발은 e2e/fixtures.ts 의 seedReceipt 자동 정리로 막았고,
 * 이 스크립트는 이미 쌓인 것을 한 번 치우는 용도다.
 *
 * 안전장치
 *   - 테스트 계정(TEST_EMAIL) 소유만 지운다
 *   - 제목이 아래 목록과 정확히 일치하는 것만 지운다
 *   - 사람이 만든 기록은 제목이 달라 걸리지 않는다
 *   - 기본은 미리보기다. 실제로 지우려면 --delete 를 붙인다
 *
 * 실행
 *   node prisma/cleanup-e2e.cjs            무엇이 지워질지만 본다
 *   node prisma/cleanup-e2e.cjs --delete   실제로 지운다
 */
const { PrismaClient } = require("@prisma/client");

const TEST_EMAIL = "test@mood-receipt.local";

/** E2E 가 만드는 제목. 정확히 일치하는 것만 지운다 */
const TITLES = [
  "E2E 영수증",
  "목록에서 누를 영수증",
  "고친 뒤 제목",
  "읽기 전용 확인",
  "취소 확인용",
  "성능 측정",
];

const prisma = new PrismaClient();
const dryRun = !process.argv.includes("--delete");

(async () => {
  const user = await prisma.user.findUnique({
    where: { email: TEST_EMAIL },
    select: { id: true, email: true },
  });
  if (!user) {
    console.error(`테스트 계정을 찾지 못했습니다: ${TEST_EMAIL}`);
    process.exit(1);
  }

  const where = { userId: user.id, title: { in: TITLES } };
  const targets = await prisma.receipt.findMany({
    where,
    select: { title: true },
  });

  if (targets.length === 0) {
    console.log("치울 것이 없습니다.");
    await prisma.$disconnect();
    return;
  }

  const counts = {};
  for (const t of targets) counts[t.title] = (counts[t.title] ?? 0) + 1;

  console.log(`대상 계정: ${user.email} (id ${user.id})`);
  console.log("지울 영수증:");
  for (const [title, n] of Object.entries(counts)) {
    console.log(`  ${title.padEnd(24)} ${String(n).padStart(4)}장`);
  }
  console.log(`  ${"합계".padEnd(24)} ${String(targets.length).padStart(4)}장`);

  const others = await prisma.receipt.groupBy({
    by: ["userId"],
    where: { deletedAt: null, NOT: { userId: user.id } },
    _count: true,
  });
  console.log("\n건드리지 않는 것:");
  for (const o of others) {
    console.log(`  user ${String(o.userId).padStart(4)}  ${o._count}장`);
  }

  if (dryRun) {
    console.log("\n미리보기입니다. 실제로 지우려면 --delete 를 붙이세요.");
    await prisma.$disconnect();
    return;
  }

  const { count } = await prisma.receipt.deleteMany({ where });
  console.log(`\n삭제 완료: ${count}장`);
  console.log(
    `살아있는 영수증: ${await prisma.receipt.count({ where: { deletedAt: null } })}장`,
  );
  await prisma.$disconnect();
})().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
