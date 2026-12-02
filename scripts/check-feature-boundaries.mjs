#!/usr/bin/env node
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'src/app');
const FEATURES = join(APP, 'features');

const IMPORT_RE = /from\s+['"]([^'"]+)['"]/g;
const DYNAMIC_IMPORT_RE = /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      walk(path, files);
    } else if (path.endsWith('.ts')) {
      files.push(path);
    }
  }
  return files;
}

function featureFromFile(filePath) {
  const rel = relative(FEATURES, filePath);
  if (rel.startsWith('..')) {
    return null;
  }
  return rel.split(/[/\\]/)[0] ?? null;
}

function featureFromAppImport(spec) {
  const prefix = '@app/features/';
  if (!spec.startsWith(prefix)) {
    return null;
  }
  const rest = spec.slice(prefix.length);
  return rest.split('/')[0] ?? null;
}

function featureFromRelativeImport(importerPath, spec) {
  if (!spec.startsWith('.')) {
    return null;
  }
  const resolved = resolve(dirname(importerPath), spec);
  return featureFromFile(resolved);
}

function targetFeature(importerPath, spec) {
  return (
    featureFromAppImport(spec) ?? featureFromRelativeImport(importerPath, spec)
  );
}

function isDataImport(spec) {
  return spec.includes('/data/') || spec.includes('\\data\\');
}

function isMockImport(spec) {
  return /\/data\/mock-/.test(spec.replace(/\\/g, '/'));
}

function isBarrelImport(importerPath, spec) {
  if (
    /^@app\/features\/[^/]+$/.test(spec) ||
    /^@app\/features\/[^/]+\/index$/.test(spec)
  ) {
    return true;
  }
  if (!spec.startsWith('.')) {
    return false;
  }
  const resolved = relative(
    FEATURES,
    resolve(dirname(importerPath), spec),
  ).replace(/\\/g, '/');
  const parts = resolved.split('/');
  return (
    parts.length === 1 ||
    (parts.length === 2 && (parts[1] === 'index' || parts[1] === 'index.ts'))
  );
}

function isAllowedMockImporter(importerPath, ownerFeature) {
  const rel = relative(APP, importerPath).replace(/\\/g, '/');
  const allowed = [
    `features/${ownerFeature}/data/`,
    `features/${ownerFeature}/adapters/`,
  ];
  return allowed.some((prefix) => rel.startsWith(prefix));
}

function importSpecifiers(content) {
  return [
    ...[...content.matchAll(IMPORT_RE)].map((match) => match[1]),
    ...[...content.matchAll(DYNAMIC_IMPORT_RE)].map((match) => match[1]),
  ];
}

function checkFile(filePath, content = readFileSync(filePath, 'utf8')) {
  const importerFeature = featureFromFile(filePath);
  const violations = [];

  for (const spec of importSpecifiers(content)) {
    const importedFeature = targetFeature(filePath, spec);
    if (!importedFeature) {
      continue;
    }

    if (
      importerFeature &&
      importedFeature !== importerFeature &&
      !isBarrelImport(filePath, spec)
    ) {
      violations.push({
        rule: 'feature-barrel-only',
        message: `Cross-feature import must use the feature barrel: ${relative(ROOT, filePath)} imports ${spec}`,
      });
    }

    if (
      importerFeature &&
      importedFeature !== importerFeature &&
      isDataImport(spec)
    ) {
      violations.push({
        rule: 'no-cross-feature-data',
        message: `Cross-feature data import: ${relative(ROOT, filePath)} imports ${spec}`,
      });
    }

    if (isMockImport(spec)) {
      const owner = importedFeature;
      if (!isAllowedMockImporter(filePath, owner)) {
        violations.push({
          rule: 'mock-import-boundary',
          message: `mock-* import outside data/adapters: ${relative(ROOT, filePath)} imports ${spec}`,
        });
      }
    }
  }

  return violations;
}

const files = walk(APP);
const violations = files.flatMap((filePath) => checkFile(filePath));

function report(found) {
  if (found.length > 0) {
    console.error('Feature boundary check failed:\n');
    for (const v of found) {
      console.error(`  [${v.rule}] ${v.message}`);
    }
    console.error(`\n${found.length} violation(s).`);
    process.exit(1);
  }

  console.log(`Feature boundary check passed (${files.length} files scanned).`);
}

const isDirectRun =
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  report(violations);
}

export { checkFile, importSpecifiers };
