import 'reflect-metadata';
import { GUARDS_METADATA, METHOD_METADATA, MODULE_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { AppModule } from './app.module';
import { AuthGuard } from './auth/auth.guard';
import { PUBLIC_KEY } from './common/public.decorator';

// Every route must say who may call it: AuthGuard (signed in) or @Public() (anyone).
// A new write route with neither fails here before it can ship open.

type Route = { name: string; guarded: boolean; isPublic: boolean };

function controllersOf(module: unknown, seen = new Set<unknown>()): Function[] {
  if (!module || seen.has(module)) return [];
  seen.add(module);
  const own: Function[] = Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, module as object) ?? [];
  const imports: unknown[] = Reflect.getMetadata(MODULE_METADATA.IMPORTS, module as object) ?? [];
  return [...own, ...imports.flatMap((m) => controllersOf(m, seen))];
}

function routesOf(controller: Function): Route[] {
  const proto = controller.prototype;
  const classGuards: unknown[] = Reflect.getMetadata(GUARDS_METADATA, controller) ?? [];
  const classPublic = Reflect.getMetadata(PUBLIC_KEY, controller) === true;
  return Object.getOwnPropertyNames(proto)
    .filter((key) => key !== 'constructor' && Reflect.getMetadata(PATH_METADATA, proto[key]) !== undefined)
    .map((key) => {
      const handler = proto[key];
      const guards: unknown[] = [...classGuards, ...(Reflect.getMetadata(GUARDS_METADATA, handler) ?? [])];
      const method = RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler) as number];
      return {
        name: `${controller.name}.${key} (${method})`,
        guarded: guards.includes(AuthGuard),
        isPublic: classPublic || Reflect.getMetadata(PUBLIC_KEY, handler) === true,
      };
    });
}

describe('routes', () => {
  const routes = controllersOf(AppModule).flatMap(routesOf);

  it('finds the routes', () => {
    expect(routes.length).toBeGreaterThan(0);
  });

  it.each(routes.map((r) => [r.name, r] as const))('%s says who may call it', (_name, route) => {
    // exactly one of the two: a public route with a guard is a mistake too
    expect(route.guarded !== route.isPublic).toBe(true);
  });
});
