import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      results.push(full);
    }
  }
  return results;
}

describe('Engine Architectural Isolation (AGENTS.md Rule 2)', () => {
  it('contains zero imports outside src/engine/ and src/model/ and zero DOM/React/Zustand references', () => {
    const engineDir = resolve(process.cwd(), 'src/engine');
    const modelDir = resolve(process.cwd(), 'src/model');
    const files = collectTsFiles(engineDir);
    expect(files.length).toBeGreaterThan(0);

    const importRegex = /(?:from|import)\s+['"]([^'"]+)['"]/g;
    const forbiddenGlobals = /\b(window|document|localStorage|sessionStorage)\b/;

    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      let match: RegExpExecArray | null;
      while ((match = importRegex.exec(content)) !== null) {
        const specifier = match[1]!;
        const isRelative = specifier.startsWith('.');
        const resolved = isRelative
          ? resolve(dirname(file), specifier)
          : '';
        const insideAllowedDir =
          isRelative &&
          (resolved === engineDir ||
            resolved.startsWith(`${engineDir}/`) ||
            resolved === modelDir ||
            resolved.startsWith(`${modelDir}/`));
        expect(
          insideAllowedDir,
          `Forbidden import "${specifier}" in ${file}`
        ).toBe(true);
      }

      expect(
        forbiddenGlobals.test(content),
        `Forbidden DOM global reference in ${file}`
      ).toBe(false);
    }
  });
});
