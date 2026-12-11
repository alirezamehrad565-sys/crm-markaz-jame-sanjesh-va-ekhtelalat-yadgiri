import re
from pathlib import Path

root = Path('/home/z/my-project')

def patch(path, old, new, must=1):
    p = root / path
    s = p.read_text(encoding='utf-8')
    n = s.count(old)
    if n != must:
        raise SystemExit(f'{path}: found {n} occurrences (expected {must})')
    p.write_text(s.replace(old, new), encoding='utf-8')
    print(f'ok {path}')

SORT_ORDER = """): { sql: string; params: unknown[] } {
  const sort = filters.sort === 'newest' || filters.sort === 'oldest' || filters.sort === 'status' ? filters.sort : 'name';
  const orderBy = sort === 'newest'
    ? 'ORDER BY s.created_at DESC, s.last_name, s.first_name'
    : sort === 'oldest'
      ? 'ORDER BY s.created_at ASC, s.last_name, s.first_name'
      : sort === 'status'
        ? 'ORDER BY s.active DESC, s.last_name, s.first_name'
        : 'ORDER BY s.last_name, s.first_name';"""

patch('src/domain/student-profile/repository.ts',
      "  staffScope?: string;\n}): { sql: string; params: unknown[] } {",
      "  staffScope?: string;\n  sort?: 'name' | 'newest' | 'oldest' | 'status';\n" + SORT_ORDER)

patch('src/domain/student-profile/repository.ts',
      " LEFT JOIN classes c ON c.id = s.class_id ${where} ORDER BY s.last_name, s.first_name LIMIT ? OFFSET ?`,",
      " LEFT JOIN classes c ON c.id = s.class_id ${where} ${orderBy} LIMIT ? OFFSET ?`,")

patch('src/domain/student-profile/service.ts',
      "        ownerId: filters.ownerId,\n        staffScope: filters.staffScope\n      });",
      "        ownerId: filters.ownerId,\n        staffScope: filters.staffScope,\n        sort: filters.sort\n      });")

patch('src/domain/student-profile/types.ts',
      "  ownerId?: string;\n  staffScope?: string;\n  page: number;\n  pageSize: number;\n}",
      "  ownerId?: string;\n  staffScope?: string;\n  sort?: 'name' | 'newest' | 'oldest' | 'status';\n  page: number;\n  pageSize: number;\n}")

patch('src/domain/student-profile/routes.ts',
      "      ownerId,\n      staffScope,\n      page,\n      pageSize\n    });",
      "      ownerId,\n      staffScope,\n      sort: ['newest', 'oldest', 'status'].includes(c.req.query('sort') ?? '')\n        ? (c.req.query('sort') as 'newest' | 'oldest' | 'status')\n        : undefined,\n      page,\n      pageSize\n    });")
print('all server patches applied')
