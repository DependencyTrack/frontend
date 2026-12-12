import { describe, expect, it } from 'vitest';
import { routerPath } from './routerPath';

describe('routerPath', () => {
  it.each([
    ['/projects/a', '', '/projects/a'],
    ['/ctx/projects/a', '/ctx', '/projects/a'],
    ['/ctx', '/ctx', '/'],
    ['/ctx/', '/ctx', '/'],
    ['/projects/a', '/ctx', '/projects/a'],
    ['/ctxother/projects/a', '/ctx', '/ctxother/projects/a'],
  ])('maps %s under base %j to %s', (pathname, base, expected) => {
    expect(routerPath(pathname, base)).toBe(expected);
  });
});
