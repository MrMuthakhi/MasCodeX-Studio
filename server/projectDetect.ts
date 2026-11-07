/** Read-only project identification. No package scripts, build tools or generated code are executed here. */
export type ProjectFile = { path: string; content?: string };
export type ProjectKind = 'react-vite' | 'node-typescript' | 'node-javascript' | 'java-maven' | 'java-gradle' | 'python' | 'java-plain' | 'unknown';
export type ProjectAction = { id: string; label: string; command: string; availability: 'planned' | 'manual'; note: string };
export type ProjectDetection = { kind: ProjectKind; title: string; confidence: 'high' | 'medium' | 'low'; evidence: string[]; actions: ProjectAction[]; warnings: string[]; fileCount: number; executionEnabled: false };
function action(id: string, label: string, command: string, note: string): ProjectAction {
  return { id, label, command, availability: 'manual', note };
}
export function detectProject(files: ProjectFile[]): ProjectDetection {
  const paths = new Set(files.map(f => f.path));
  const evidence: string[] = [];
  const warnings: string[] = [];
  let kind: ProjectKind = 'unknown';
  let title = 'Unrecognized project';
  let confidence: ProjectDetection['confidence'] = 'low';
  let actions: ProjectAction[] = [];
  const pkg = files.find(f => f.path === 'package.json')?.content;
  let scripts: Record<string, string> = {};
  let depNames: string[] = [];
  if (pkg) {
    try {
      const parsed: unknown = JSON.parse(pkg);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const data = parsed as { scripts?: unknown; dependencies?: unknown; devDependencies?: unknown };
        if (data.scripts && typeof data.scripts === 'object' && !Array.isArray(data.scripts)) {
          scripts = Object.fromEntries(Object.entries(data.scripts).filter(([,v]) => typeof v === 'string')) as Record<string,string>;
        }
        for (const deps of [data.dependencies, data.devDependencies]) {
          if (deps && typeof deps === 'object' && !Array.isArray(deps)) depNames.push(...Object.keys(deps));
        }
      }
    } catch { warnings.push('package.json could not be parsed; fix its JSON before running Node tooling.'); }
  }
  const has = (p: string) => paths.has(p);
  const any = (re: RegExp) => files.some(f => re.test(f.path));
  const hasMaven = has('pom.xml');
  const hasGradle = has('build.gradle') || has('build.gradle.kts') || has('settings.gradle') || has('settings.gradle.kts');
  if (hasMaven) {
    kind = 'java-maven'; title = 'Java / Maven'; confidence = 'high'; evidence.push('pom.xml');
    actions = [action('maven-build','Build','mvn -B -ntp -DskipTests package','Maven project build (requires a provisioned, isolated runner and dependencies).'), action('maven-test','Test','mvn -B -ntp test','Maven unit tests (may execute project-defined code).')];
  } else if (hasGradle) {
    kind = 'java-gradle'; title = 'Java / Gradle'; confidence = 'high'; evidence.push(has('build.gradle.kts') ? 'build.gradle.kts' : 'build.gradle');
    actions = [action('gradle-build','Build','gradle --offline --no-daemon assemble','Gradle build, including build scripts (requires isolation).'), action('gradle-test','Test','gradle --offline --no-daemon test','Gradle tests (may execute project-defined code).')];
  } else if (has('package.json')) {
    evidence.push('package.json'); confidence = 'high';
    if (depNames.includes('react') && (depNames.includes('vite') || has('vite.config.ts') || has('vite.config.js'))) {
      kind = 'react-vite'; title = 'React / Vite'; evidence.push('React and Vite dependencies');
    } else if (any(/\.tsx?$/)) {
      kind = 'node-typescript'; title = 'Node.js / TypeScript'; evidence.push('TypeScript sources');
    } else { kind = 'node-javascript'; title = 'Node.js / JavaScript'; }
    if (has('package-lock.json')) evidence.push('package-lock.json');
    if (has('pnpm-lock.yaml') || has('yarn.lock')) warnings.push('Alternate package manager lockfile found. Check your package manager before installing dependencies.');
    for (const id of ['build','test','lint','typecheck']) {
      if (scripts[id]) actions.push(action(`npm-${id}`, id[0].toUpperCase()+id.slice(1), `npm run ${id}`, `Defined in package.json as a script. Do not run untrusted package scripts on your Mac.`));
    }
    if (!actions.length) warnings.push('No standard build/test/lint/typecheck scripts were detected in package.json.');
  } else if (has('pyproject.toml') || has('requirements.txt') || any(/\.py$/)) {
    kind = 'python'; title = 'Python'; confidence = has('pyproject.toml') ? 'high' : 'medium';
    evidence.push(has('pyproject.toml') ? 'pyproject.toml' : has('requirements.txt') ? 'requirements.txt' : 'Python source files');
    actions = [action('python-unittest','Unit tests','python3 -I -m unittest discover -s tests','Runs Python test code. Requires an isolated environment and dependencies.')];
  } else if (any(/\.java$/)) {
    kind = 'java-plain'; title = 'Java source files'; confidence = 'medium'; evidence.push('Java sources without Maven/Gradle');
    actions = [action('plain-java','Compile','javac -proc:none ...','Use the existing Compile Java button for local javac; no classes are executed.')];
  }
  if (has('Dockerfile')) warnings.push('Dockerfile detected. Dockerfiles are untrusted project instructions and will never be executed automatically.');
  if (has('Makefile')) warnings.push('Makefile detected. Arbitrary make targets are not permitted.');
  if (!files.length) warnings.push('Add or import project files to detect the project type.');
  return { kind, title, confidence, evidence, actions, warnings, fileCount: files.length, executionEnabled: false };
}
