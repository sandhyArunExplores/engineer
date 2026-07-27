import { describe, expect, it } from 'vitest';
import { ReviewConfidenceCalculator } from '../../src/services/ReviewConfidenceCalculator';

describe('ReviewConfidenceCalculator', () => {
  it('awards full confidence when identifiable delivery checks pass', () => {
    const confidence = new ReviewConfidenceCalculator().calculate({
      body: '', changedFiles: [], changedFilesTruncated: false, headSha: 'abc', isDraft: false,
      repositoryInstructions: [], title: 'Update', url: 'https://github.com/acme/widgets/pull/42',
      checkRuns: [
        { name: 'unit tests', status: 'completed', conclusion: 'success' },
        { name: 'build', status: 'completed', conclusion: 'success' },
        { name: 'lint', status: 'completed', conclusion: 'success' },
      ],
    });

    expect(confidence.score).toBe(100);
  });

  it('deducts confidence for failed and missing evidence', () => {
    const confidence = new ReviewConfidenceCalculator().calculate({
      body: '', changedFiles: [], changedFilesTruncated: false, headSha: 'abc', isDraft: false,
      repositoryInstructions: [], title: 'Update', url: 'https://github.com/acme/widgets/pull/42',
      checkRuns: [{ name: 'build', status: 'completed', conclusion: 'failure' }],
    });

    expect(confidence.score).toBe(46);
    expect(confidence.evidence).toContain('Build checks did not all pass.');
  });
});
