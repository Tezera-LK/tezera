import 'reflect-metadata';
import { PageQuery, pageArgs, toPage } from './pagination';

const query = (limit: number, cursor?: string) => Object.assign(new PageQuery(), { limit, cursor });
const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `id-${i}` }));

describe('pagination', () => {
  it('asks for one row more than the page', () => {
    expect(pageArgs(query(20))).toEqual({ take: 21 });
    expect(pageArgs(query(5, 'abc'))).toEqual({ take: 6, cursor: { id: 'abc' }, skip: 1 });
  });

  it('gives a next cursor only when there is more', () => {
    expect(toPage(rows(6), query(5))).toEqual({ items: rows(5), nextCursor: 'id-4' });
    expect(toPage(rows(5), query(5))).toEqual({ items: rows(5), nextCursor: null });
  });

  it('maps the kept rows', () => {
    expect(toPage(rows(3), query(2), (r) => r.id)).toEqual({ items: ['id-0', 'id-1'], nextCursor: 'id-1' });
  });
});
