import { describe, expect, it } from 'vitest';
import type { DetectedProject, ReviewPolicy } from '../../src/models/ReviewPolicy';
import { ReviewPlanBuilder } from '../../src/services/ReviewPlanBuilder';

const policy: ReviewPolicy = {
  confidence: { githubChecks: 'optional', categories: [] },
  execution: { localChecks: 'disabled', selection: 'affected', confirmation: 'always' },
};

const projects: readonly DetectedProject[] = [
  { adapterId: 'node', displayName: 'Web', root: 'apps/web', checks: [{ category: 'test', command: 'pnpm', arguments: ['run', 'test'], workingDirectory: '/repo/apps/web' }] },
  { adapterId: 'maven', displayName: 'Orders', root: 'services/orders', checks: [{ category: 'tests', command: './mvnw', arguments: ['test'], workingDirectory: '/repo/services/orders' }] },
];

describe('ReviewPlanBuilder', () => {
  it('selects only the project containing a changed file', () => {
    const plan = new ReviewPlanBuilder().build(['services/orders/src/Order.java'], projects, policy);

    expect(plan.projects.map((project) => project.adapterId)).toEqual(['maven']);
    expect(plan.requiresSelection).toBe(false);
  });

  it('requires selection for ambiguous multi-project changes', () => {
    const plan = new ReviewPlanBuilder().build(['apps/web/src/App.tsx', 'services/orders/src/Order.java'], projects, policy);

    expect(plan.projects).toHaveLength(2);
    expect(plan.requiresSelection).toBe(true);
  });
});
