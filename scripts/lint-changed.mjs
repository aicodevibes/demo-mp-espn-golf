import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const LINTABLE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs']);

export function toPosixPath(filePath) {
  return filePath.replace(/\\/g, '/');
}

/**
 * Parses unified diff output (`git diff -U0`) into a map of repo-relative
 * POSIX file paths to arrays of 1-based inclusive `[start, end]` changed line ranges.
 */
export function parseUnifiedDiffHunks(diffText) {
  const rangesByFile = new Map();
  if (!diffText) return rangesByFile;

  let currentFile = null;
  const lines = diffText.split(/\r?\n/);

  for (const line of lines) {
    if (line.startsWith('+++ ')) {
      const target = line.slice(4).trim();
      if (target === '/dev/null') {
        currentFile = null;
      } else {
        const normalized = toPosixPath(target.startsWith('b/') ? target.slice(2) : target);
        currentFile = normalized;
        if (!rangesByFile.has(currentFile)) {
          rangesByFile.set(currentFile, []);
        }
      }
      continue;
    }

    if (line.startsWith('@@ ') && currentFile) {
      const match = /\+(\d+)(?:,(\d+))?/.exec(line);
      if (!match) continue;
      const start = Number(match[1]);
      const count = match[2] !== undefined ? Number(match[2]) : 1;
      if (count > 0 && start > 0) {
        rangesByFile.get(currentFile).push([start, start + count - 1]);
      }
    }
  }

  return rangesByFile;
}

/**
 * Returns true if any line in `[line, endLine ?? line]` overlaps a changed range.
 */
export function isLineInChangedRanges(line, endLine, ranges) {
  if (!Array.isArray(ranges) || ranges.length === 0) return false;
  const msgStart = typeof line === 'number' && line > 0 ? line : 1;
  const msgEnd = typeof endLine === 'number' && endLine >= msgStart ? endLine : msgStart;

  return ranges.some(([start, end]) => msgStart <= end && msgEnd >= start);
}

function isLintableSourceFile(relPath) {
  const norm = toPosixPath(relPath);
  if (!norm.startsWith('src/') && !norm.startsWith('scripts/')) return false;
  return LINTABLE_EXTENSIONS.has(path.posix.extname(norm));
}

function runGit(args, cwd) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trimEnd();
}

function tryGit(args, cwd) {
  try {
    return runGit(args, cwd);
  } catch {
    return '';
  }
}

function resolveDefaultBaseRef(cwd) {
  for (const candidate of ['origin/main', 'main']) {
    if (tryGit(['rev-parse', '--verify', candidate], cwd)) {
      return candidate;
    }
  }
  return 'HEAD';
}

function collectDiffChanges(diffArgs, newFilesSet, rangesByFile, cwd) {
  const statusOut = tryGit([...diffArgs, '--name-status'], cwd);
  for (const rawLine of statusOut.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    const parts = rawLine.split('\t');
    const status = parts[0] || '';
    const filePath = toPosixPath(parts[parts.length - 1] || '');
    if (!isLintableSourceFile(filePath)) continue;
    if (status.startsWith('A')) {
      newFilesSet.add(filePath);
    }
  }

  const patchText = tryGit([...diffArgs, '-U0'], cwd);
  const parsed = parseUnifiedDiffHunks(patchText);
  for (const [file, ranges] of parsed.entries()) {
    if (!isLintableSourceFile(file)) continue;
    const existing = rangesByFile.get(file) || [];
    rangesByFile.set(file, [...existing, ...ranges]);
  }
}

function parseCliArgs(argv) {
  let staged = false;
  let baseRef = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--staged') {
      staged = true;
    } else if (arg === '--base' && argv[i + 1]) {
      baseRef = argv[++i];
    }
  }

  return { staged, baseRef };
}

function lintFiles(eslintBin, repoRoot, files, staged) {
  if (files.length === 0) return [];

  if (!staged) {
    const eslintRes = spawnSync(
      process.execPath,
      [eslintBin, '--format', 'json', '--', ...files],
      { cwd: repoRoot, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 }
    );
    if (eslintRes.error) {
      throw eslintRes.error;
    }
    return JSON.parse(eslintRes.stdout || '[]');
  }

  // For --staged, lint the exact staged index blob when a file also has unstaged edits.
  const unstagedOut = tryGit(['diff', '--name-only', '--', ...files], repoRoot);
  const partiallyStaged = new Set(
    unstagedOut
      .split(/\r?\n/)
      .map((line) => toPosixPath(line.trim()))
      .filter(Boolean)
  );

  const cleanStagedFiles = files.filter((f) => !partiallyStaged.has(f));
  const results = [];

  if (cleanStagedFiles.length > 0) {
    const eslintRes = spawnSync(
      process.execPath,
      [eslintBin, '--format', 'json', '--', ...cleanStagedFiles],
      { cwd: repoRoot, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 }
    );
    if (eslintRes.error) throw eslintRes.error;
    results.push(...JSON.parse(eslintRes.stdout || '[]'));
  }

  for (const file of partiallyStaged) {
    const stagedContent = tryGit(['show', `:${file}`], repoRoot);
    const eslintRes = spawnSync(
      process.execPath,
      [eslintBin, '--format', 'json', '--stdin', '--stdin-filename', path.resolve(repoRoot, file)],
      { cwd: repoRoot, input: stagedContent, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 }
    );
    if (eslintRes.error) throw eslintRes.error;
    results.push(...JSON.parse(eslintRes.stdout || '[]'));
  }

  return results;
}

export function runLintChanged(argv = process.argv.slice(2)) {
  const { staged, baseRef } = parseCliArgs(argv);
  const repoRoot = runGit(['rev-parse', '--show-toplevel'], process.cwd());
  const newFiles = new Set();
  const rangesByFile = new Map();

  if (staged) {
    collectDiffChanges(['diff', '--cached', '--diff-filter=ACMR'], newFiles, rangesByFile, repoRoot);
  } else {
    const resolvedBase = baseRef || resolveDefaultBaseRef(repoRoot);
    const mergeBase = tryGit(['merge-base', resolvedBase, 'HEAD'], repoRoot);
    const headSha = tryGit(['rev-parse', 'HEAD'], repoRoot);

    if (mergeBase && headSha && mergeBase !== headSha) {
      collectDiffChanges(['diff', `${mergeBase}...HEAD`, '--diff-filter=ACMR'], newFiles, rangesByFile, repoRoot);
    }

    collectDiffChanges(['diff', 'HEAD', '--diff-filter=ACMR'], newFiles, rangesByFile, repoRoot);

    const untracked = tryGit(['ls-files', '--others', '--exclude-standard', '--', 'src/', 'scripts/'], repoRoot);
    for (const line of untracked.split(/\r?\n/)) {
      const file = toPosixPath(line.trim());
      if (file && isLintableSourceFile(file)) {
        newFiles.add(file);
      }
    }
  }

  const filesToLint = Array.from(new Set([...newFiles, ...rangesByFile.keys()]));
  if (filesToLint.length === 0) {
    console.log('[lint-changed] No changed source files under src/ or scripts/ to lint.');
    return 0;
  }

  const eslintBin = path.resolve(repoRoot, 'node_modules/eslint/bin/eslint.js');
  let results;
  try {
    results = lintFiles(eslintBin, repoRoot, filesToLint, staged);
  } catch (err) {
    console.error('[lint-changed] Failed to execute or parse eslint:', err instanceof Error ? err.message : String(err));
    return 1;
  }

  const violations = [];

  for (const fileResult of results) {
    const relPath = toPosixPath(path.relative(repoRoot, fileResult.filePath));
    const isNewFile = newFiles.has(relPath);
    const changedRanges = rangesByFile.get(relPath) || [];

    for (const msg of fileResult.messages || []) {
      if (msg.severity !== 2) continue;
      if (isNewFile || isLineInChangedRanges(msg.line, msg.endLine, changedRanges)) {
        violations.push({
          file: relPath,
          line: msg.line || 1,
          column: msg.column || 1,
          ruleId: msg.ruleId || 'eslint',
          message: msg.message,
        });
      }
    }
  }

  if (violations.length > 0) {
    console.error(`[lint-changed] Found ${violations.length} ESLint error(s) in changed lines/files:`);
    for (const v of violations) {
      console.error(`  ${v.file}:${v.line}:${v.column} [${v.ruleId}] ${v.message}`);
    }
    return 1;
  }

  console.log(`[lint-changed] Passed (${filesToLint.length} changed file(s) checked, 0 errors on touched lines).`);
  return 0;
}

const isDirectExecution =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  process.exit(runLintChanged());
}
