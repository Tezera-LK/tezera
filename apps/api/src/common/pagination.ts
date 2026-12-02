import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

// The query of every list route (SP-05): ?limit=20&cursor=<id of the last item you have>.
export class PageQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  @IsOptional()
  @IsUUID()
  cursor?: string;
}

// What every list route returns. `nextCursor` is null on the last page.
export type Page<T> = { items: T[]; nextCursor: string | null };

// The Prisma arguments for one page. Ask for one row more than the page, so `toPage` knows if
// there is a next page. The order must end with `id`, so rows with the same date keep one order.
export function pageArgs(query: PageQuery) {
  return {
    take: query.limit + 1,
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
  };
}

export function toPage<T extends { id: string }, R = T>(rows: T[], query: PageQuery, map?: (row: T) => R): Page<R> {
  const more = rows.length > query.limit;
  const kept = more ? rows.slice(0, query.limit) : rows;
  return {
    items: map ? kept.map(map) : (kept as unknown as R[]),
    nextCursor: more ? kept[kept.length - 1].id : null,
  };
}
