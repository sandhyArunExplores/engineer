import type { PullRequestData } from '../models/PullRequest';
import { GitHubPullRequestClient } from './GitHubPullRequestClient';
import { PullRequestReferenceParser } from './PullRequestReferenceParser';
import { ReviewConfidenceCalculator } from './ReviewConfidenceCalculator';
import { ProjectDiscoveryService } from './ProjectDiscoveryService';
import { ReviewPlanBuilder } from './ReviewPlanBuilder';
import { ReviewPolicyLoader } from './ReviewPolicyLoader';

export interface PreparedPullRequestReview {
  readonly confidenceSummary: string;
  readonly prompt: string;
}

/** Coordinates the read-only evidence gathering required for a pull-request review. */
export class PullRequestReviewService {
  public constructor(
    private readonly referenceParser: PullRequestReferenceParser,
    private readonly pullRequestClient: GitHubPullRequestClient,
    private readonly confidenceCalculator: ReviewConfidenceCalculator,
    private readonly reviewPolicyLoader: ReviewPolicyLoader,
    private readonly projectDiscoveryService: ProjectDiscoveryService,
    private readonly reviewPlanBuilder: ReviewPlanBuilder,
  ) {}

  public async prepare(input: string): Promise<PreparedPullRequestReview> {
    const request = this.referenceParser.parse(input);
    const [pullRequest, policy, projects] = await Promise.all([
      this.pullRequestClient.getPullRequest(request.reference),
      this.reviewPolicyLoader.load(),
      this.projectDiscoveryService.discover(),
    ]);
    const confidence = this.confidenceCalculator.calculate(pullRequest, policy);
    const reviewPlan = this.reviewPlanBuilder.build(
      pullRequest.changedFiles.map((file) => file.path),
      projects,
      policy,
    );

    return {
      confidenceSummary: [
        `## Evidence confidence: ${confidence.score}/100`,
        '',
        ...confidence.evidence.map((item) => `- ${item}`),
        '',
        this.buildReviewPlanSummary(reviewPlan, policy.execution.localChecks),
        '',
        '_This measures the completeness and outcome of available delivery evidence, not a guarantee that the change is correct._',
      ].join('\n'),
      prompt: this.buildPrompt(pullRequest, request.additionalInstructions, confidence.score, reviewPlan),
    };
  }

  private buildPrompt(
    pullRequest: PullRequestData,
    additionalInstructions: string,
    confidence: number,
    reviewPlan: { readonly checks: readonly { readonly arguments: readonly string[]; readonly category: string; readonly command: string; readonly workingDirectory: string }[] },
  ): string {
    const instructions = pullRequest.repositoryInstructions.length > 0
      ? pullRequest.repositoryInstructions.map((instruction) => `### ${instruction.path}\n${instruction.content}`).join('\n\n')
      : 'No standard Copilot instruction file was found at the supported paths.';
    const files = pullRequest.changedFiles.map((file) => `### ${file.path}\n\`\`\`diff\n${file.patch ?? '[GitHub did not provide a textual patch for this file.]'}\n\`\`\``).join('\n\n');
    const checks = pullRequest.checkRuns.length > 0
      ? pullRequest.checkRuns.map((check) => `- ${check.name}: ${check.status}${check.conclusion ? ` (${check.conclusion})` : ''}`).join('\n')
      : 'No GitHub check runs were available.';
    const localChecks = reviewPlan.checks.length > 0
      ? reviewPlan.checks.map((check) => `- ${check.category}: ${check.command} ${check.arguments.join(' ')} (in ${check.workingDirectory})`).join('\n')
      : 'No local checks were selected from the current workspace.';

    return [
      'Perform a rigorous pull-request review. You are advising; do not make changes.',
      `Pull request: ${pullRequest.title} (${pullRequest.url})`,
      `Evidence confidence score: ${confidence}/100. Treat it as CI evidence completeness, not a code-quality verdict.`,
      `PR description:\n${pullRequest.body || '[No description provided.]'}`,
      `GitHub checks:\n${checks}`,
      `Proposed local checks (not executed):\n${localChecks}`,
      `Repository instructions from the PR base revision:\n${instructions}`,
      `Changed files and diff:\n${files}`,
      `Additional reviewer instructions:\n${additionalInstructions || '[None]'}`,
      'Review for correctness, regressions, security, data/privacy handling, API and schema compatibility, error handling, concurrency, performance, accessibility for UI changes, tests, documentation, dependency risk, and observability where relevant.',
      'Specifically assess component or utility reuse: call out duplicated functionality and name the existing reusable abstraction only when the supplied evidence supports it. If repository context is insufficient, say so.',
      'Check every applicable repository instruction above and report compliance or the exact gap. Do not claim an instruction was followed when the diff does not prove it.',
      'Return: (1) a concise verdict, (2) findings ordered by severity with file and line references where the patch permits, (3) CI and local-evidence gaps or failures, (4) instruction-compliance status, (5) reuse opportunities, and (6) focused next actions. Distinguish blocking findings from suggestions.',
    ].join('\n\n');
  }

  private buildReviewPlanSummary(
    reviewPlan: { readonly checks: readonly { readonly arguments: readonly string[]; readonly category: string; readonly command: string; readonly workingDirectory: string }[]; readonly projects: readonly { readonly adapterId: string; readonly displayName: string; readonly root: string }[]; readonly requiresSelection: boolean },
    localChecks: 'disabled' | 'enabled',
  ): string {
    if (reviewPlan.projects.length === 0) {
      return '## Local check plan\n\nNo affected supported project was detected in the current workspace.';
    }
    const projects = reviewPlan.projects.map((project) => `- ${project.displayName} (${project.adapterId}) at \`${project.root}\``);
    const checks = reviewPlan.checks.map((check) => `- ${check.category}: \`${check.command} ${check.arguments.join(' ')}\` in \`${check.workingDirectory}\``);
    const execution = localChecks === 'enabled'
      ? 'Local execution is enabled by policy, but is not implemented in this discovery-only increment.'
      : 'Local execution is disabled by policy.';
    const selection = reviewPlan.requiresSelection
      ? 'More than one project is plausible; a future execution step will require an explicit target selection.'
      : 'The plan was selected from changed-file paths.';

    return ['## Local check plan', '', ...projects, '', ...checks, '', selection, execution].join('\n');
  }
}
