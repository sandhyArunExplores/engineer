import { Buffer } from 'node:buffer';
import type {
  CheckRun,
  PullRequestData,
  PullRequestFile,
  PullRequestReference,
  RepositoryInstruction,
} from '../models/PullRequest';

const API_VERSION = '2026-03-10';
const MAX_DIFF_CHARACTERS = 60_000;
const MAX_INSTRUCTION_CHARACTERS = 20_000;
const INSTRUCTION_PATHS = [
  '.github/copilot-instructions.md',
  'copilot-instructions.md',
  'COPILOT.md',
];

/** Retrieves read-only PR evidence from GitHub's REST API. Public repositories work without authentication. */
export class GitHubPullRequestClient {
  public async getPullRequest(reference: PullRequestReference): Promise<PullRequestData> {
    const pullRequest = await this.getJson<PullRequestApi>(reference, `pulls/${reference.number}`);
    const [fileResult, checks, instructions] = await Promise.all([
      this.getFiles(reference, pullRequest.changed_files),
      this.getChecks(reference, pullRequest.head.sha),
      this.getRepositoryInstructions(reference, pullRequest.base.sha),
    ]);

    return {
      body: pullRequest.body ?? '',
      changedFiles: fileResult.files,
      changedFilesTruncated: fileResult.truncated || pullRequest.changed_files > fileResult.files.length,
      checkRuns: checks,
      headSha: pullRequest.head.sha,
      isDraft: pullRequest.draft,
      repositoryInstructions: instructions,
      title: pullRequest.title,
      url: pullRequest.html_url,
    };
  }

  private async getFiles(
    reference: PullRequestReference,
    changedFileCount: number,
  ): Promise<{ readonly files: readonly PullRequestFile[]; readonly truncated: boolean }> {
    const files = await this.getJson<readonly PullRequestFileApi[]>(reference, `pulls/${reference.number}/files?per_page=100`);
    let remainingCharacters = MAX_DIFF_CHARACTERS;
    let truncated = false;
    const reviewFiles: PullRequestFile[] = [];

    for (const file of files) {
      if (remainingCharacters <= 0) {
        truncated = true;
        break;
      }
      const patch = file.patch?.slice(0, remainingCharacters);
      if ((file.patch?.length ?? 0) > (patch?.length ?? 0)) {
        truncated = true;
      }
      remainingCharacters -= patch?.length ?? 0;
      reviewFiles.push({ path: file.filename, patch });
    }

    return { files: reviewFiles, truncated: truncated || files.length < changedFileCount };
  }

  private async getChecks(reference: PullRequestReference, headSha: string): Promise<readonly CheckRun[]> {
    const response = await this.getJson<CheckRunsApi>(reference, `commits/${headSha}/check-runs?per_page=100`);
    return response.check_runs.map((check) => ({
      conclusion: check.conclusion,
      name: check.name,
      status: check.status,
    }));
  }

  private async getRepositoryInstructions(
    reference: PullRequestReference,
    headSha: string,
  ): Promise<readonly RepositoryInstruction[]> {
    const results = await Promise.all(INSTRUCTION_PATHS.map(async (path) => {
      const response = await fetch(this.apiUrl(reference, `contents/${path}?ref=${headSha}`), { headers: this.headers() });
      if (response.status === 404) {
        return undefined;
      }
      if (!response.ok) {
        return undefined;
      }

      const file = await response.json() as ContentApi;
      return { content: Buffer.from(file.content, 'base64').toString('utf8'), path };
    }));

    let remainingCharacters = MAX_INSTRUCTION_CHARACTERS;
    return results.flatMap((result) => {
      if (!result || remainingCharacters <= 0) {
        return [];
      }
      const content = result.content.slice(0, remainingCharacters);
      remainingCharacters -= content.length;
      return [{ ...result, content }];
    });
  }

  private async getJson<T>(reference: PullRequestReference, path: string): Promise<T> {
    const response = await fetch(this.apiUrl(reference, path), { headers: this.headers() });
    if (!response.ok) {
      throw new Error(`GitHub returned ${response.status} while reading ${reference.url}. Private repositories require GitHub authentication.`);
    }
    return response.json() as Promise<T>;
  }

  private apiUrl(reference: PullRequestReference, path: string): string {
    return `https://api.github.com/repos/${encodeURIComponent(reference.owner)}/${encodeURIComponent(reference.repository)}/${path}`;
  }

  private headers(): Record<string, string> {
    return {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': API_VERSION,
    };
  }
}

interface PullRequestApi {
  readonly base: { readonly sha: string };
  readonly body: string | null;
  readonly changed_files: number;
  readonly draft: boolean;
  readonly head: { readonly sha: string };
  readonly html_url: string;
  readonly title: string;
}

interface PullRequestFileApi {
  readonly filename: string;
  readonly patch?: string;
}

interface CheckRunsApi {
  readonly check_runs: readonly { readonly conclusion: string | null; readonly name: string; readonly status: string }[];
}

interface ContentApi {
  readonly content: string;
}
