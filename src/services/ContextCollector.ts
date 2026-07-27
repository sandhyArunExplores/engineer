import * as path from 'node:path';
import * as vscode from 'vscode';
import type { ActiveDocumentContext, EngineeringContext } from '../models/EngineeringContext';

/** Collects lightweight, local editor context that is safe to send to the selected chat model. */
export class ContextCollector {
  public collect(): EngineeringContext {
    const workspaceFolders = vscode.workspace.workspaceFolders ?? [];
    const activeDocument = this.collectActiveDocument(workspaceFolders);

    return {
      activeDocument,
      workspaceFolders: workspaceFolders.map((folder) => folder.name),
    };
  }

  private collectActiveDocument(
    workspaceFolders: readonly vscode.WorkspaceFolder[],
  ): ActiveDocumentContext | undefined {
    const document = vscode.window.activeTextEditor?.document;

    if (!document || document.uri.scheme !== 'file') {
      return undefined;
    }

    const folder = vscode.workspace.getWorkspaceFolder(document.uri) ?? workspaceFolders[0];
    const relativePath = folder
      ? path.relative(folder.uri.fsPath, document.uri.fsPath)
      : document.uri.fsPath;

    return { languageId: document.languageId, relativePath };
  }
}
