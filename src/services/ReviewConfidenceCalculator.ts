import type { CheckRun, PullRequestData } from '../models/PullRequest';
import { DEFAULT_REVIEW_POLICY, type ConfidenceCategoryPolicy, type ReviewPolicy } from '../models/ReviewPolicy';

export interface ReviewConfidence {
  readonly evidence: readonly string[];
  readonly score: number;
}

/** Produces an explainable score from CI evidence; it deliberately does not claim to prove code correctness. */
export class ReviewConfidenceCalculator {
  public calculate(pullRequest: PullRequestData, policy: ReviewPolicy = DEFAULT_REVIEW_POLICY): ReviewConfidence {
    let score = 100;
    const evidence: string[] = [];

    if (pullRequest.isDraft) {
      score -= 20;
      evidence.push('The pull request is marked as draft.');
    }

    if (policy.confidence.githubChecks === 'ignore') {
      evidence.push('GitHub checks are ignored by the active review policy.');
    } else {
      for (const category of policy.confidence.categories) {
        const matcher = new RegExp(category.match.map(escapeRegExp).join('|'), 'i');
        const checks = pullRequest.checkRuns.filter((check) => matcher.test(check.name));
        this.applyCategoryScore(category, checks, evidence, (deduction) => { score -= deduction; });
      }
    }

    if (pullRequest.changedFilesTruncated) {
      score -= 10;
      evidence.push('Only the first 100 changed files were available for review.');
    }

    return { evidence, score: Math.max(0, score) };
  }

  private applyCategoryScore(
    category: ConfidenceCategoryPolicy,
    checks: readonly CheckRun[],
    evidence: string[],
    deduct: (amount: number) => void,
  ): void {
    if (checks.length === 0) {
      if (category.required || category.missingPenalty > 0) {
        deduct(category.missingPenalty);
        evidence.push(`No ${category.id} check could be identified from GitHub check names.`);
      }
      return;
    }

    if (checks.some((check) => check.status !== 'completed')) {
      deduct(category.pendingPenalty);
      evidence.push(`${capitalize(category.id)} checks are still running or queued.`);
      return;
    }

    if (checks.some((check) => check.conclusion !== 'success' && check.conclusion !== 'neutral' && check.conclusion !== 'skipped')) {
      deduct(category.failurePenalty);
      evidence.push(`${capitalize(category.id)} checks did not all pass.`);
      return;
    }

    evidence.push(`${capitalize(category.id)} checks passed: ${checks.map((check) => check.name).join(', ')}.`);
  }
}

function capitalize(value: string): string {
  return `${value[0]?.toUpperCase() ?? ''}${value.slice(1)}`;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
