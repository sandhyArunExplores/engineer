export interface PullRequestReference {
  readonly owner: string;
  readonly repository: string;
  readonly number: number;
  readonly url: string;
}

export interface PullRequestFile {
  readonly path: string;
  readonly patch?: string;
}

export interface CheckRun {
  readonly conclusion: string | null;
  readonly name: string;
  readonly status: string;
}

export interface PullRequestData {
  readonly body: string;
  readonly changedFiles: readonly PullRequestFile[];
  readonly changedFilesTruncated: boolean;
  readonly checkRuns: readonly CheckRun[];
  readonly headSha: string;
  readonly isDraft: boolean;
  readonly repositoryInstructions: readonly RepositoryInstruction[];
  readonly title: string;
  readonly url: string;
}

export interface RepositoryInstruction {
  readonly content: string;
  readonly path: string;
}
