import { SetMetadata } from '@nestjs/common';

export const PUBLIC_KEY = 'public';

// Marks a route that anyone may call with no token (SP-05). The guards are per route, so this does
// not switch a guard off: it says "no guard here on purpose". routes.spec.ts fails when a route has
// neither this marker nor AuthGuard, so a write route can't be left open by mistake.
export const Public = () => SetMetadata(PUBLIC_KEY, true);
