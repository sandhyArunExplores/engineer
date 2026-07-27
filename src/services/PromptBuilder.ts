import type { EngineeringContext } from '../models/EngineeringContext';

/** Translates Engineer's repository knowledge into a focused, platform-independent engineering brief. */
export class PromptBuilder {
  public buildEngineeringBrief(context: EngineeringContext): string {
    const workspace = context.workspaceFolders.length > 0
      ? context.workspaceFolders.join(', ')
      : 'No workspace folder is open.';
    const activeDocument = context.activeDocument
      ? `${context.activeDocument.relativePath} (${context.activeDocument.languageId})`
      : 'No file is active.';

    return [
      'You are GitHub Copilot, augmented by Engineer.',
      'Engineer supplies repository context and engineering judgment; you remain responsible for reasoning and answering.',
      'Give practical, explainable recommendations grounded in the available repository context. Do not invent repository facts.',
      `Workspace: ${workspace}`,
      `Active document: ${activeDocument}`,
    ].join('\n');
  }
}
