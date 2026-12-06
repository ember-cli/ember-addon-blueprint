import fs from 'node:fs/promises';
import path from 'node:path';

import fse from 'fs-extra';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AddonHelper, dirContents } from '../helpers.js';

/**
 * These tests are to ensure that for typescript, we've configured the tsconfig.json correctly
 */
describe(`declarations-configuration`, () => {
  let declarationsDir = '';
  let helper = new AddonHelper({
    packageManager: 'pnpm',
    args: ['--typescript'],
    scenario: 'explicit-imports',
  });

  beforeAll(async () => {
    await helper.setup();
    await helper.installDeps();

    declarationsDir = path.join(helper.projectRoot, 'declarations');
  });

  afterAll(async () => {
    await helper.clean();
  });

  describe('rootDir', () => {
    it('there are no top-level files, only nested in folders', async () => {
      await fse.rm(path.join(helper.projectRoot, 'src'), { recursive: true });
      await fse.mkdirp(path.join(helper.projectRoot, 'src/components'));
      await fs.writeFile(
        path.join(helper.projectRoot, 'src/components/example.ts'),
        '/* empty file */',
      );

      let buildResult = await helper.build();

      expect(buildResult.exitCode).toEqual(0);

      expect(await dirContents(declarationsDir)).to.deep.equal(['components']);

      expect(await dirContents(path.join(declarationsDir, 'components'))).to.deep.equal([
        'example.d.ts',
        'example.d.ts.map',
      ]);
    });
  });

  describe('types', () => {
    it('knows import.meta.glob and CSS imports, like lint:types does', async () => {
      let src = path.join(helper.projectRoot, 'src');

      await fse.mkdirp(path.join(src, 'widgets'));
      await fs.writeFile(path.join(src, 'widgets/a.ts'), `export default 'a';\n`);
      await fs.writeFile(path.join(src, 'registry.css'), `.registry {}\n`);
      await fs.writeFile(
        path.join(src, 'registry.ts'),
        `import './registry.css';\n\nexport const widgets = import.meta.glob('./widgets/*.ts', { eager: true });\n`,
      );

      let buildResult = await helper.build();

      expect(buildResult.exitCode).toEqual(0);
      expect(await dirContents(declarationsDir)).toContain('registry.d.ts');
    });
  });
});
