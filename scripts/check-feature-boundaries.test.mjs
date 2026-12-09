import assert from "node:assert/strict";
import { test } from "node:test";
import { checkFile } from "./check-feature-boundaries.mjs";

const importer =
  "/Users/lee/dev/nbs/nbs-smartdata-frontend/src/app/features/explore/adapters/example.component.ts";

test("flags a static deep import and allows a barrel", () => {
  const violations = checkFile(
    importer,
    `import { x } from '@app/features/datasets/services/dataset.service';
     import { DatasetCardComponent } from '@app/features/datasets';`,
  );
  assert.equal(violations.length, 1);
  assert.equal(violations[0].rule, "feature-barrel-only");
});

test("flags a dynamic deep import the same way", () => {
  const violations = checkFile(
    importer,
    `const loaded = import('@app/features/datasets/services/dataset.service');
     const barrel = import('@app/features/datasets');`,
  );
  assert.equal(violations.length, 1);
  assert.match(violations[0].message, /dataset.service/);
});
