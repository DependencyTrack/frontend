import { describe, expect, it } from 'vitest';
import { cyclonedxVersionsFor } from './cyclonedx';

describe('cyclonedxVersionsFor', () => {
  it('offers JSON from version 1.2', () => {
    const versions = cyclonedxVersionsFor('JSON');
    expect(versions[0]).toBe('1.2');
    expect(versions).not.toContain('1.1');
  });

  it('offers every version as XML', () => {
    expect(cyclonedxVersionsFor('XML')).toEqual(
      expect.arrayContaining(['1.0', '1.1', ...cyclonedxVersionsFor('JSON')]),
    );
  });

  it('offers nothing for an unknown format', () => {
    expect(cyclonedxVersionsFor('YAML')).toEqual([]);
  });
});
