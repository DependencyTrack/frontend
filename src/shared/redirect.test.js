import { afterEach, expect, it, vi } from 'vitest';
import { toAppPath } from './redirect';

afterEach(() => vi.unstubAllGlobals());

it.each([
  ['/projects/a?x=1#h', '/projects/a?x=1#h'],
  ['/projects/../../x', '/x'],
  ['/projects/%2e%2e/%2e%2e/x', '/x'],
  ['/.//other-host/x', undefined],
  ['/..//other-host/x', undefined],
  ['//other-host/projects', undefined],
  ['/\\other-host/projects', undefined],
  ['https://other-host/projects', undefined],
  ['projects', undefined],
  ['javascript:alert(1)', undefined],
  [undefined, undefined],
])('toAppPath(%s) -> %s', (url, expected) => {
  vi.stubGlobal('window', { location: { origin: 'http://localhost' } });
  expect(toAppPath(url)).toBe(expected);
});
