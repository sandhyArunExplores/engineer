import * as path from 'node:path';
import * as vscode from 'vscode';
import { DEFAULT_REVIEW_POLICY, type ConfidenceCategoryPolicy, type ReviewPolicy } from '../models/ReviewPolicy';

const POLICY_PATH = '.engineer/review-policy.json';

/** Loads the workspace-owned review policy; malformed policy files fail closed rather than silently changing review rules. */
export class ReviewPolicyLoader {
  public async load(): Promise<ReviewPolicy> {
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    if (!workspaceFolder) {
      return DEFAULT_REVIEW_POLICY;
    }

    const policyUri = vscode.Uri.joinPath(workspaceFolder.uri, POLICY_PATH);
    try {
      const raw = await vscode.workspace.fs.readFile(policyUri);
      return parseReviewPolicy(Buffer.from(raw).toString('utf8'));
    } catch (error) {
      if (error instanceof vscode.FileSystemError && error.code === 'FileNotFound') {
        return DEFAULT_REVIEW_POLICY;
      }
      if (error instanceof SyntaxError || error instanceof ReviewPolicyError) {
        throw error;
      }
      throw new ReviewPolicyError(`Could not read ${path.join(workspaceFolder.name, POLICY_PATH)}.`);
    }
  }
}

export function parseReviewPolicy(raw: string): ReviewPolicy {
  const document = JSON.parse(raw) as unknown;
  if (!isRecord(document)) {
    throw new ReviewPolicyError('Review policy must be a JSON object.');
  }

  const confidence = isRecord(document.confidence) ? document.confidence : {};
  const execution = isRecord(document.execution) ? document.execution : {};
  const githubChecks = readEnum(confidence.githubChecks, ['ignore', 'optional', 'required'], DEFAULT_REVIEW_POLICY.confidence.githubChecks, 'confidence.githubChecks');
  const categories = confidence.categories === undefined
    ? DEFAULT_REVIEW_POLICY.confidence.categories
    : parseCategories(confidence.categories);

  return {
    confidence: { githubChecks, categories },
    execution: {
      localChecks: readEnum(execution.localChecks, ['disabled', 'enabled'], DEFAULT_REVIEW_POLICY.execution.localChecks, 'execution.localChecks'),
      selection: readEnum(execution.selection, ['affected', 'all', 'prompt'], DEFAULT_REVIEW_POLICY.execution.selection, 'execution.selection'),
      confirmation: readEnum(execution.confirmation, ['always', 'never'], DEFAULT_REVIEW_POLICY.execution.confirmation, 'execution.confirmation'),
    },
  };
}

function parseCategories(value: unknown): readonly ConfidenceCategoryPolicy[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new ReviewPolicyError('confidence.categories must be a non-empty array.');
  }

  return value.map((category, index) => {
    if (!isRecord(category) || typeof category.id !== 'string' || !Array.isArray(category.match) || !category.match.every((item) => typeof item === 'string')) {
      throw new ReviewPolicyError(`confidence.categories[${index}] requires string id and match values.`);
    }
    return {
      id: category.id,
      match: category.match,
      required: typeof category.required === 'boolean' ? category.required : true,
      missingPenalty: readPenalty(category.missingPenalty, `confidence.categories[${index}].missingPenalty`),
      pendingPenalty: readPenalty(category.pendingPenalty, `confidence.categories[${index}].pendingPenalty`),
      failurePenalty: readPenalty(category.failurePenalty, `confidence.categories[${index}].failurePenalty`),
    };
  });
}

function readPenalty(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) {
    throw new ReviewPolicyError(`${field} must be a number from 0 to 100.`);
  }
  return value;
}

function readEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T, field: string): T {
  if (value === undefined) {
    return fallback;
  }
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new ReviewPolicyError(`${field} must be one of: ${allowed.join(', ')}.`);
  }
  return value as T;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export class ReviewPolicyError extends Error {}
