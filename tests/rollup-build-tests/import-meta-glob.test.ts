import fs from 'node:fs/promises';
import path from 'node:path';

import fse from 'fs-extra';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AddonHelper } from '../helpers.js';

describe('rollup-build | import.meta.glob', () => {
  let helper = new AddonHelper({ packageManager: 'pnpm' });

  beforeAll(async () => {
    await helper.setup();
    await helper.installDeps();
  });

  afterAll(async () => {
    await helper.clean();
  });

  it('expands import.meta.glob in the published output', async () => {
    let src = path.join(helper.projectRoot, 'src');

    await fse.mkdirp(path.join(src, 'widgets'));
    await fs.writeFile(path.join(src, 'widgets/a.js'), `export default 'a';\n`);
    await fs.writeFile(path.join(src, 'widgets/b.js'), `export default 'b';\n`);
    await fs.writeFile(
      path.join(src, 'registry.js'),
      `export const widgets = import.meta.glob('./widgets/*.js', { eager: true });\n`,
    );

    let buildResult = await helper.build();

    expect(buildResult.exitCode).toEqual(0);

    let registry = await fs.readFile(path.join(helper.projectRoot, 'dist/registry.js'), 'utf8');

    expect(registry).not.toContain('import.meta.glob');
    expect(registry).toContain('"./widgets/a.js"');
    expect(registry).toContain('"./widgets/b.js"');
  });
});
