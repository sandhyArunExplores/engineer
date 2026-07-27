export type CheckSelection = 'affected' | 'all' | 'prompt';
export type GitHubCheckMode = 'ignore' | 'optional' | 'required';

export interface ConfidenceCategoryPolicy {
  readonly failurePenalty: number;
  readonly id: string;
  readonly match: readonly string[];
  readonly missingPenalty: number;
  readonly pendingPenalty: number;
  readonly required: boolean;
}

export interface ReviewPolicy {
  readonly confidence: {
    readonly categories: readonly ConfidenceCategoryPolicy[];
    readonly githubChecks: GitHubCheckMode;
  };
  readonly execution: {
    readonly confirmation: 'always' | 'never';
    readonly localChecks: 'disabled' | 'enabled';
    readonly selection: CheckSelection;
  };
}

export const DEFAULT_REVIEW_POLICY: ReviewPolicy = {
  confidence: {
    githubChecks: 'optional',
    categories: [
      { id: 'tests', match: ['test', 'spec', 'e2e', 'unit', 'integration'], required: false, missingPenalty: 12, pendingPenalty: 15, failurePenalty: 30 },
      { id: 'build', match: ['build', 'compile', 'typecheck', 'package'], required: false, missingPenalty: 12, pendingPenalty: 15, failurePenalty: 30 },
      { id: 'lint', match: ['lint', 'format', 'style'], required: false, missingPenalty: 12, pendingPenalty: 15, failurePenalty: 30 },
    ],
  },
  execution: { localChecks: 'disabled', selection: 'affected', confirmation: 'always' },
};

export interface ProposedCheck {
  readonly arguments: readonly string[];
  readonly category: string;
  readonly command: string;
  readonly workingDirectory: string;
}

export interface DetectedProject {
  readonly adapterId: string;
  readonly checks: readonly ProposedCheck[];
  readonly displayName: string;
  readonly root: string;
}

export interface ReviewPlan {
  readonly checks: readonly ProposedCheck[];
  readonly projects: readonly DetectedProject[];
  readonly requiresSelection: boolean;
}
