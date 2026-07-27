export interface ActiveDocumentContext {
  readonly languageId: string;
  readonly relativePath: string;
}

export interface EngineeringContext {
  readonly activeDocument?: ActiveDocumentContext;
  readonly workspaceFolders: readonly string[];
}
