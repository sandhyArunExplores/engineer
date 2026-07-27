import type { PullRequestReference } from '../models/PullRequest';

export interface ParsedPullRequestRequest {
  readonly additionalInstructions: string;
  readonly reference: PullRequestReference;
}

/** Parses the pull request URL without coupling the review workflow to Chat APIs. */
export class PullRequestReferenceParser {
  public parse(input: string): ParsedPullRequestRequest {
    const match = /https:\/\/github\.com\/([^/\s]+)\/([^/\s]+)\/pull\/(\d+)(?:[/?#][^\s]*)?/i.exec(input);

    if (!match) {
      throw new PullRequestReferenceError(
        'Provide a GitHub pull request URL, for example: https://github.com/owner/repository/pull/123',
      );
    }

    const [url, owner, repository, pullNumber] = match;
    return {
      additionalInstructions: input.replace(url, '').trim(),
      reference: {
        owner,
        repository,
        number: Number(pullNumber),
        url,
      },
    };
  }
}

export class PullRequestReferenceError extends Error {}
