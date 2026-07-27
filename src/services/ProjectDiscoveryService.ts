import * as path from 'node:path';
import * as vscode from 'vscode';
import type { DetectedProject, ProposedCheck } from '../models/ReviewPolicy';

/** Detects supported build systems and proposes their native checks without executing them. */
export class ProjectDiscoveryService {
  public async discover(): Promise<readonly DetectedProject[]> {
    const [nodeProjects, mavenProjects, gradleProjects, pythonProjects] = await Promise.all([
      this.discoverNodeProjects(),
      this.discoverManifestProjects('**/pom.xml', 'maven', 'Maven', this.mavenChecks.bind(this)),
      this.discoverManifestProjects('**/{build.gradle,build.gradle.kts}', 'gradle', 'Gradle', this.gradleChecks.bind(this)),
      this.discoverManifestProjects('**/pyproject.toml', 'python', 'Python', this.pythonChecks.bind(this)),
    ]);
    return [...nodeProjects, ...mavenProjects, ...gradleProjects, ...pythonProjects];
  }

  private async discoverNodeProjects(): Promise<readonly DetectedProject[]> {
    const manifests = await vscode.workspace.findFiles('**/package.json', '**/{node_modules,.git}/**');
    return Promise.all(manifests.map(async (manifest) => {
      const content = await vscode.workspace.fs.readFile(manifest);
      const packageJson = JSON.parse(Buffer.from(content).toString('utf8')) as { name?: string; scripts?: Record<string, string> };
      const root = path.dirname(manifest.fsPath);
      const packageManager = await this.detectNodePackageManager(root);
      const checks = this.nodeChecks(root, packageManager, packageJson.scripts ?? {});
      return this.projectFor(manifest, 'node', packageJson.name ?? 'Node project', checks);
    }));
  }

  private async discoverManifestProjects(
    pattern: string,
    adapterId: string,
    displayName: string,
    checksFor: (root: string) => Promise<readonly ProposedCheck[]>,
  ): Promise<readonly DetectedProject[]> {
    const manifests = await vscode.workspace.findFiles(pattern, '**/{.git,node_modules}/**');
    return Promise.all(manifests.map(async (manifest) => this.projectFor(
      manifest,
      adapterId,
      displayName,
      await checksFor(path.dirname(manifest.fsPath)),
    )));
  }

  private projectFor(manifest: vscode.Uri, adapterId: string, displayName: string, checks: readonly ProposedCheck[]): DetectedProject {
    const workspace = vscode.workspace.getWorkspaceFolder(manifest);
    const rootPath = path.dirname(manifest.fsPath);
    return {
      adapterId,
      checks,
      displayName,
      root: workspace ? path.relative(workspace.uri.fsPath, rootPath) || '.' : rootPath,
    };
  }

  private async detectNodePackageManager(root: string): Promise<string> {
    for (const [file, command] of [['pnpm-lock.yaml', 'pnpm'], ['yarn.lock', 'yarn'], ['bun.lockb', 'bun'], ['package-lock.json', 'npm']] as const) {
      try {
        await vscode.workspace.fs.stat(vscode.Uri.file(path.join(root, file)));
        return command;
      } catch {
        // Try the next supported lockfile.
      }
    }
    return 'npm';
  }

  private nodeChecks(root: string, packageManager: string, scripts: Readonly<Record<string, string>>): readonly ProposedCheck[] {
    return [
      this.findScriptCheck('test', ['test:ci', 'test'], root, packageManager, scripts),
      this.findScriptCheck('build', ['build', 'typecheck'], root, packageManager, scripts),
      this.findScriptCheck('lint', ['lint', 'format:check'], root, packageManager, scripts),
    ].flatMap((check) => check ? [check] : []);
  }

  private findScriptCheck(category: string, names: readonly string[], root: string, packageManager: string, scripts: Readonly<Record<string, string>>): ProposedCheck | undefined {
    const script = names.find((name) => scripts[name] !== undefined);
    return script ? { category, command: packageManager, arguments: ['run', script], workingDirectory: root } : undefined;
  }

  private async mavenChecks(root: string): Promise<readonly ProposedCheck[]> {
    const command = await this.hasFile(root, 'mvnw') ? './mvnw' : 'mvn';
    return [
      { category: 'tests', command, arguments: ['test'], workingDirectory: root },
      { category: 'build', command, arguments: ['verify'], workingDirectory: root },
    ];
  }

  private async gradleChecks(root: string): Promise<readonly ProposedCheck[]> {
    const command = await this.hasFile(root, 'gradlew') ? './gradlew' : 'gradle';
    return [
      { category: 'tests', command, arguments: ['test'], workingDirectory: root },
      { category: 'build', command, arguments: ['build'], workingDirectory: root },
    ];
  }

  private async pythonChecks(root: string): Promise<readonly ProposedCheck[]> {
    return [
      { category: 'tests', command: 'python', arguments: ['-m', 'pytest'], workingDirectory: root },
      { category: 'build', command: 'python', arguments: ['-m', 'build'], workingDirectory: root },
      { category: 'lint', command: 'ruff', arguments: ['check', '.'], workingDirectory: root },
    ];
  }

  private async hasFile(root: string, file: string): Promise<boolean> {
    try {
      await vscode.workspace.fs.stat(vscode.Uri.file(path.join(root, file)));
      return true;
    } catch {
      return false;
    }
  }
}
