import type { DetectedProject, ReviewPlan } from '../models/ReviewPolicy';
import type { ReviewPolicy } from '../models/ReviewPolicy';

/** Selects only the projects affected by a PR, unless the repository policy explicitly requests another strategy. */
export class ReviewPlanBuilder {
  public build(changedPaths: readonly string[], projects: readonly DetectedProject[], policy: ReviewPolicy): ReviewPlan {
    const selectedProjects = policy.execution.selection === 'all'
      ? projects
      : projects.filter((project) => this.isAffected(project.root, changedPaths));
    const requiresSelection = policy.execution.selection === 'prompt'
      ? selectedProjects.length > 0
      : selectedProjects.length !== 1 && projects.length > 1;

    return {
      projects: selectedProjects,
      checks: selectedProjects.flatMap((project) => project.checks),
      requiresSelection,
    };
  }

  private isAffected(root: string, changedPaths: readonly string[]): boolean {
    if (root === '.') {
      return true;
    }
    const normalizedRoot = `${root.replaceAll('\\', '/')}/`;
    return changedPaths.some((changedPath) => changedPath === root || changedPath.startsWith(normalizedRoot));
  }
}
