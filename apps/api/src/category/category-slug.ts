import type { CategorySlug } from '@mood-receipt/types';

const SLUGS: readonly CategorySlug[] = [
  'movie',
  'exhibition',
  'book',
  'performance',
  'cafe',
];

/** DB 의 slug 는 string 이다. 아는 값인지 확인해서 좁힌다 */
export function toSlug(slug: string): CategorySlug {
  const found = SLUGS.find((s) => s === slug);
  if (!found) {
    throw new Error(`알 수 없는 카테고리 slug: ${slug}`);
  }
  return found;
}
