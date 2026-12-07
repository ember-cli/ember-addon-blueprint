import fs from 'node:fs/promises';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { createAddon, createTmp, filesMatching, packageJsonAt } from '../helpers.js';

// The runtime engines extend isn't published yet (ember-engines/ember-engines#924),
// so these check what gets generated without installing it.
async function generate(args: string[], name = 'my-engine') {
  let cwd = await createTmp();
  await createAddon({ name, args, options: { cwd } });
  // ember-cli turns `@scope/name` into a `scope-name` directory.
  let dir = path.join(cwd, name.replace(/^@/, '').replace('/', '-'));

  return {
    dir,
    pkg: await packageJsonAt(dir),
    files: await filesMatching('{src,tests,demo-app}/**/*', dir),
    read: (file: string) => fs.readFile(path.join(dir, file), 'utf8'),
    tryScenarios: async () => {
      let { default: config } = await import(path.join(dir, '.try.mjs'));

      return config.scenarios.map((scenario: { name: string }) => scenario.name);
    },
  };
}

describe('--engine', () => {
  it('generates a lazy, routable engine', async () => {
    let { pkg, files, read } = await generate(['--engine', '--pnpm']);

    expect(files).toEqual([
      'demo-app/app.gjs',
      'demo-app/styles.css',
      'demo-app/templates/application.gjs',
      'src/engine.js',
      'src/routes.js',
      'src/styles.css',
      'src/templates/application.gjs',
      'tests/engine-test.gjs',
      'tests/index.html',
      'tests/test-helper.js',
    ]);
    expect(pkg.keywords).toEqual(['ember-addon', 'ember-engine']);
    expect(pkg.exports).toEqual({
      './engine': './dist/engine.js',
      './engine.js': './dist/engine.js',
      './routes': './dist/routes.js',
      './routes.js': './dist/routes.js',
      './addon-main.js': './addon-main.cjs',
    });
    expect(pkg['ember-addon']['implicit-modules']).toEqual(['./routes.js']);
    expect(pkg['ember-addon']['lazy-engine']).toBe(true);
    expect(pkg.peerDependencies['ember-engines-runtime']).toBeDefined();
    expect(pkg.private).toBeUndefined();

    let rollup = await read('rollup.config.mjs');
    expect(rollup).toContain(`addon.publicEntrypoints(['engine.js', 'routes.js'])`);
    expect(rollup).not.toContain('appReexports');

    expect(await read('src/engine.js')).toContain('export default class MyEngine extends Engine');
    expect(await read('src/engine.js')).not.toMatch(/^\s*dependencies =/m);
    expect(await read('src/routes.js')).toBe('export default function () {}\n');

    let vite = await read('vite.config.mjs');
    expect(vite).toContain(`import { engines } from 'ember-engines-runtime/vite';`);
    expect(vite).toContain('engines(),');
    for (let app of ['demo-app/app.gjs', 'tests/test-helper.js']) {
      let source = await read(app);
      expect(source).toContain(`import { modules as engineModules } from 'virtual:ember-engines';`);
      expect(source).toContain('...engineModules,');
      expect(source).not.toContain('engines = {');
    }
  });

  it('only tries Ember versions an engine supports', async () => {
    let { tryScenarios, read } = await generate(['--engine', '--pnpm']);

    expect(await tryScenarios()).toEqual(['ember-latest', 'ember-beta', 'ember-alpha']);
    expect(await read('.try.mjs')).not.toContain('compatFiles');
  });

  it('generates an eager engine', async () => {
    let { pkg } = await generate(['--engine=eager', '--pnpm']);

    expect(pkg['ember-addon']['implicit-modules']).toEqual(['./routes.js']);
    expect(pkg['ember-addon']['lazy-engine']).toBeUndefined();
  });

  it('generates a routeless engine', async () => {
    let { pkg, files, read } = await generate(['--engine=routeless', '--pnpm']);

    expect(files).not.toContain('src/routes.js');
    expect(Object.keys(pkg.exports)).toEqual(['./engine', './engine.js', './addon-main.js']);
    expect(pkg['ember-addon']['implicit-modules']).toBeUndefined();
    expect(pkg['ember-addon']['lazy-engine']).toBeUndefined();
    expect(await read('rollup.config.mjs')).toContain(`addon.publicEntrypoints(['engine.js'])`);
    expect(await read('demo-app/templates/application.gjs')).toContain('{{mount "my-engine"}}');
  });

  it('generates a TypeScript engine', async () => {
    let { pkg, files, read } = await generate(['--engine', '--typescript', '--pnpm']);

    expect(files).toContain('src/engine.ts');
    expect(files).not.toContain('src/template-registry.ts');
    expect(pkg.exports['./engine']).toEqual({
      types: './declarations/engine.d.ts',
      default: './dist/engine.js',
    });
    let publish = await read('tsconfig.publish.json');
    expect(publish).toContain('"./src/engine.ts"');
    expect(publish).toContain('"./src/routes.ts"');
    expect(publish).not.toContain('"./src/**/*"');
    let devTypes = await read('unpublished-development-types/index.d.ts');
    expect(devTypes).toContain(`declare module 'virtual:ember-engines'`);
    expect(devTypes).not.toContain('ImportMeta');
  });

  it('generates a routeless TypeScript engine', async () => {
    let { files, read } = await generate(['--engine=routeless', '--typescript', '--pnpm']);

    expect(files).not.toContain('src/routes.ts');
    expect(await read('src/templates/application.gts')).toContain('precompileTemplate(');
    expect(await read('tsconfig.publish.json')).toContain(
      '"include": ["./src/engine.ts", "./unpublished-development-types/**/*"]',
    );
  });

  it('generates an engine without a build', async () => {
    let { pkg, read } = await generate(['--engine', '--no-build', '--pnpm']);

    expect(pkg.exports['./engine']).toEqual('./src/engine.js');
    expect(pkg.private).toBe(true);
    await expect(read('rollup.config.mjs')).rejects.toThrow(/ENOENT/);

    let ecu = JSON.parse(await read('config/ember-cli-update.json'));
    expect(ecu.packages[0].blueprints[0].options).toEqual(
      expect.arrayContaining(['--engine', '--no-build']),
    );
  });

  it('mounts a scoped engine under its own name', async () => {
    let { read } = await generate(['--engine', '--pnpm'], '@scope/my-engine');

    expect(await read('tests/test-helper.js')).toContain(
      `this.mount('@scope/my-engine', {\n    as: 'my-engine',\n  });`,
    );
    expect(await read('tests/engine-test.gjs')).toContain(`await visit('/my-engine');`);
    expect(await read('src/engine.js')).toContain('export default class MyEngine extends Engine');
  });

  it("doesn't shadow the class it extends", async () => {
    let { read } = await generate(['--engine', '--pnpm'], 'engine');

    expect(await read('src/engine.js')).toContain(
      'export default class EngineEngine extends Engine',
    );
  });

  it('leaves a regular addon alone', async () => {
    let { files, tryScenarios } = await generate(['--pnpm'], 'my-addon');

    expect(files.filter((file) => file.includes('engine'))).toEqual([]);
    expect(await tryScenarios()).toContain('ember-lts-5.8');
  });

  it('rejects an unknown engine type', async () => {
    await expect(generate(['--engine=bogus', '--pnpm'])).rejects.toThrow(
      /Unknown engine type 'bogus'/,
    );
  });
});
