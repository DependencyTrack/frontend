import { describe, expect, it } from 'vitest';
import common from '@/shared/common';

describe('formatExternalReferenceLink', () => {
  it('preserves existing percent-encoded sequences in the href', () => {
    const input =
      'https://foo.bar.com/dashboard?id=bar.foo.common%3Aservice-common';
    expect(common.formatExternalReferenceLink(input)).toBe(
      `<a href="${input}">${input}</a>`,
    );
  });

  it('preserves mixed-case percent encodings and already-encoded percent signs', () => {
    const mixed = 'https://example.com/a%20b/c%2Fd?x=1%262&y=3%3a4#sec%231';
    expect(common.formatExternalReferenceLink(mixed)).toBe(
      `<a href="${mixed}">${mixed}</a>`,
    );

    const nested = 'https://example.com/?rate=100%25&nested=%253A';
    expect(common.formatExternalReferenceLink(nested)).toBe(
      `<a href="${nested}">${nested}</a>`,
    );

    const strayBeforeEncoded = 'https://example.com/?a=100%%3A';
    expect(common.formatExternalReferenceLink(strayBeforeEncoded)).toBe(
      '<a href="https://example.com/?a=100%25%3A">https://example.com/?a=100%%3A</a>',
    );
  });

  it('encodes unencoded unsafe characters and stray percent signs', () => {
    const input = 'https://example.com/path with spaces?q=50%off&x="><script>';
    expect(common.formatExternalReferenceLink(input)).toBe(
      '<a href="https://example.com/path%20with%20spaces?q=50%25off&x=%22%3E%3Cscript%3E">' +
        'https://example.com/path with spaces?q=50%off&x=">&lt;script></a>',
    );
  });

  it('preserves IPv6 host brackets alongside percent-encoded queries', () => {
    const input = 'https://[2001:db8::1]/dashboard?id=a%3Ab';
    expect(common.formatExternalReferenceLink(input)).toBe(
      `<a href="${input}">${input}</a>`,
    );
  });

  it.each([
    ['javascript:alert(1)', 'x-javascript:alert(1)'],
    ['vbscript:msgbox(1)', 'x-vbscript:msgbox(1)'],
    [
      'data:text/html,<script>alert(1)</script>',
      'x-data:text/html,%3Cscript%3Ealert(1)%3C/script%3E',
    ],
    ['&#x6a;avascript:alert(1)', 'x-&#x6a;avascript:alert(1)'],
    ['javascript&colon;alert(1)', 'x-javascript&colon;alert(1)'],
  ])('neutralizes dangerous scheme %s in href', (input, expectedHref) => {
    const result = common.formatExternalReferenceLink(input);
    expect(result).toContain(`href="${expectedHref}"`);
  });

  it.each(['', null, undefined])(
    'returns empty string for empty input %s',
    (input) => {
      expect(common.formatExternalReferenceLink(input)).toBe('');
    },
  );
});
