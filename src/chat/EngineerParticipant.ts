import * as vscode from 'vscode';
import { ContextCollector } from '../services/ContextCollector';
import { PromptBuilder } from '../services/PromptBuilder';
import { PullRequestReviewService } from '../services/PullRequestReviewService';

/** Orchestrates a single @engineer request; context collection and prompt construction remain separate services. */
export class EngineerParticipant {
  public constructor(
    private readonly contextCollector: ContextCollector,
    private readonly promptBuilder: PromptBuilder,
    private readonly pullRequestReviewService: PullRequestReviewService,
  ) {}

  public register(): vscode.Disposable {
    return vscode.chat.createChatParticipant('engineer.engineer', this.handleRequest.bind(this));
  }

  private async handleRequest(
    request: vscode.ChatRequest,
    _chatContext: vscode.ChatContext,
    stream: vscode.ChatResponseStream,
    token: vscode.CancellationToken,
  ): Promise<void> {
    try {
      const engineeringContext = this.contextCollector.collect();
      const review = request.command === 'reviewPr'
        ? await this.pullRequestReviewService.prepare(request.prompt)
        : undefined;
      if (review) {
        stream.markdown(`${review.confidenceSummary}\n\n---\n\n`);
      }
      const messages = [
        vscode.LanguageModelChatMessage.User(this.promptBuilder.buildEngineeringBrief(engineeringContext)),
        vscode.LanguageModelChatMessage.User(review?.prompt ?? request.prompt),
      ];
      const response = await request.model.sendRequest(messages, {}, token);

      for await (const fragment of response.text) {
        stream.markdown(fragment);
      }
    } catch (error) {
      if (token.isCancellationRequested) {
        return;
      }

      const detail = error instanceof Error ? error.message : 'An unknown error occurred.';
      stream.markdown(`Engineer could not complete this request: ${detail}`);
    }
  }
}
