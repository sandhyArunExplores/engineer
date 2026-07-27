import { describe, expect, it } from 'vitest';
import { PromptBuilder } from '../../src/services/PromptBuilder';

describe('PromptBuilder', () => {
  it('adds workspace and active-document context to the engineering brief', () => {
    const brief = new PromptBuilder().buildEngineeringBrief({
      workspaceFolders: ['engineer'],
      activeDocument: { relativePath: 'src/extension.ts', languageId: 'typescript' },
    });

    expect(brief).toContain('Workspace: engineer');
    expect(brief).toContain('Active document: src/extension.ts (typescript)');
  });
});
