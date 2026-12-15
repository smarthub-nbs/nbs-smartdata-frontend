import { cpSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const output = join(root, 'dist/nbs-smartdata-frontend/nginx');

mkdirSync(output, { recursive: true });
for (const name of ['nbs-smartdata.conf', 'security-headers.conf']) {
  cpSync(join(root, 'deploy/nginx', name), join(output, name));
}
