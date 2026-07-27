import { describe, expect, it } from 'vitest';
import { PullRequestReferenceParser } from '../../src/services/PullRequestReferenceParser';

describe('PullRequestReferenceParser', () => {
  it('extracts a pull request URL and preserves optional reviewer instructions', () => {
    const result = new PullRequestReferenceParser().parse(
      'https://github.com/acme/widgets/pull/42 Focus on backwards compatibility.',
    );

    expect(result.reference).toEqual({
      owner: 'acme', repository: 'widgets', number: 42, url: 'https://github.com/acme/widgets/pull/42',
    });
    expect(result.additionalInstructions).toBe('Focus on backwards compatibility.');
  });

  it('rejects a request without a GitHub pull request URL', () => {
    expect(() => new PullRequestReferenceParser().parse('Review pull request 42')).toThrow('Provide a GitHub pull request URL');
  });
});
