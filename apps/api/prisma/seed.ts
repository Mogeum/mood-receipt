import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/** 카테고리. slug 는 코드에서 참조하는 고정값. */
const categories = [
  { slug: "movie", name: "영화", order: 1 },
  { slug: "exhibition", name: "전시", order: 2 },
  { slug: "book", name: "책", order: 3 },
  { slug: "performance", name: "공연", order: 4 },
  { slug: "cafe", name: "카페", order: 5 },
];

async function main() {
  for (const c of categories) {
    await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, order: c.order },
      create: c,
    });
  }
  console.log(`카테고리 ${categories.length}개 시드 완료`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
