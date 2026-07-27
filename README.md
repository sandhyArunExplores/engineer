# Engineer

Engineer is a VS Code extension that augments GitHub Copilot Chat with repository context and engineering workflow knowledge. It does not replace Copilot: Engineer prepares grounded context and focused prompts; Copilot provides the answer.

## Current capability

Mention `@engineer` in VS Code Chat. Engineer includes the open workspace and active file in the request it passes to the chat model you selected, then streams that model's answer back into Chat.

### Pull-request review

Use the command with a GitHub pull request URL and optional reviewer guidance:

```text
@engineer /reviewPr https://github.com/owner/repository/pull/123 Focus on backwards compatibility and migration safety.
```

Engineer reads the PR metadata, changed-file patches, GitHub checks, and supported repository instruction files from the PR's base revision. It reports an **evidence confidence** score for identifiable test, build, and lint checks before Copilot provides a detailed review. The score measures available delivery evidence, not whether the code is certainly correct.

The first version supports public GitHub repositories. It does not execute PR code locally, so a review cannot be compromised by an untrusted build or test script. Private-repository authentication and broader repository-policy discovery are planned follow-up work.

### Review policy

Place `.engineer/review-policy.json` in the workspace to adapt confidence to the project. The initial schema controls GitHub-check treatment and local-plan discovery; local command execution will be added in the next increment.

```json
{
  "confidence": {
    "githubChecks": "optional",
    "categories": [
      { "id": "tests", "match": ["test", "spec"], "required": true, "missingPenalty": 15, "pendingPenalty": 15, "failurePenalty": 35 },
      { "id": "build", "match": ["build", "compile"], "required": true, "missingPenalty": 15, "pendingPenalty": 15, "failurePenalty": 30 }
    ]
  },
  "execution": {
    "localChecks": "disabled",
    "selection": "affected",
    "confirmation": "always"
  }
}
```

Supported discovery adapters are Node (`package.json`), Maven (`pom.xml`), Gradle (`build.gradle`), and Python (`pyproject.toml`). Engineer maps PR paths to project roots and exposes a proposed command plan; it does not guess when multiple projects are affected.

## Development

```bash
npm install
npm run compile
npm test
```

Open this folder in VS Code and press `F5` to launch an Extension Development Host. In the new window, open Chat and mention `@engineer`.

## Architecture

- `src/extension.ts` only composes and registers dependencies.
- `src/chat/EngineerParticipant.ts` owns Chat API orchestration.
- `src/services/ContextCollector.ts` gathers editor/workspace context.
- `src/services/PromptBuilder.ts` turns that context into an explicit model prompt.

The next vertical slice should add repository-aware context through a dedicated Git service, keeping Git process interaction outside the participant and prompt builder.
