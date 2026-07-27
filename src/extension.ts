import * as vscode from 'vscode';
import { EngineerParticipant } from './chat/EngineerParticipant';
import { ContextCollector } from './services/ContextCollector';
import { GitHubPullRequestClient } from './services/GitHubPullRequestClient';
import { PromptBuilder } from './services/PromptBuilder';
import { PullRequestReferenceParser } from './services/PullRequestReferenceParser';
import { PullRequestReviewService } from './services/PullRequestReviewService';
import { ProjectDiscoveryService } from './services/ProjectDiscoveryService';
import { ReviewPlanBuilder } from './services/ReviewPlanBuilder';
import { ReviewConfidenceCalculator } from './services/ReviewConfidenceCalculator';
import { ReviewPolicyLoader } from './services/ReviewPolicyLoader';

export function activate(context: vscode.ExtensionContext): void {
  const participant = new EngineerParticipant(
    new ContextCollector(),
    new PromptBuilder(),
    new PullRequestReviewService(
      new PullRequestReferenceParser(),
      new GitHubPullRequestClient(),
      new ReviewConfidenceCalculator(),
      new ReviewPolicyLoader(),
      new ProjectDiscoveryService(),
      new ReviewPlanBuilder(),
    ),
  );

  context.subscriptions.push(participant.register());
}

export function deactivate(): void {
  // VS Code disposes registered subscriptions during deactivation.
}
