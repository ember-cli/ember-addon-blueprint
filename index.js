'use strict';

const { sortPackageJson } = require('sort-package-json');

let date = new Date();

const description = 'The default blueprint for Embroider v2 addons.';

const ENGINE_TYPES = ['lazy', 'eager', 'routeless'];

// The package an engine extends and its host provides. ember-engines hasn't
// published a v2 runtime yet (ember-engines/ember-engines#924), so this is the
// name the spike there uses.
const ENGINE_RUNTIME = 'ember-engines-runtime';

const ENGINE_FILES = [
  'src/engine.__ext__',
  'src/routes.__ext__',
  'src/styles.css',
  'src/templates/application.g__ext__',
  'tests/engine-test.g__ext__',
];

function stringifyAndNormalize(contents) {
  return `${JSON.stringify(contents, null, 2)}\n`;
}

const replacers = {
  'package.json'(locals, content) {
    return this.updatePackageJson(locals, content);
  },
  '.try.mjs'(locals, content) {
    return locals.engine ? engineTryScenarios(content) : content;
  },
};

module.exports = {
  description,

  fileMapTokens(options) {
    let { ext } = options.locals;

    return {
      __ext__: () => ext,
    };
  },

  locals(options) {
    if (isYarn(options)) {
      throw new Error(
        `Please do not generate this project with --yarn. Omit '--yarn' when generating this blueprint'`,
      );
    }

    if (isInRepo(options)) {
      throw new Error(
        `This blueprint does not support --in-repo. In-repo addons are not supported for v2 addons. ` +
          `The recommended replacement is a monorepo: make your repo a workspace ` +
          `(using pnpm or npm workspaces) and generate the addon as its own real package inside it. ` +
          `Run this blueprint from the directory where the package should live, without '--in-repo', ` +
          `then add the addon to your app's dependencies. ` +
          `Consider '--no-build' if the addon will only be consumed within the monorepo.`,
      );
    }

    let noBuild = isNoBuild(options);
    let engine = engineType(options.engine);

    return {
      name: options.name,
      blueprintVersion: require('./package.json').version,
      year: date.getFullYear(),
      packageManager: options.packageManager,
      yarn: false,
      pnpm: isPnpm(options),
      npm: isNpm(options),
      runScript: isPnpm(options) ? 'pnpm' : 'npm run',
      typescript: options.typescript,
      ext: options.typescript ? 'ts' : 'js',
      blueprint: 'addon',
      blueprintOptions: buildBlueprintOptions({
        [`--ci-provider=${options.ciProvider}`]: options.ciProvider,
        '--pnpm': isPnpm(options),
        '--npm': isNpm(options),
        '--typescript': options.typescript,
        '--no-build': noBuild,
        [engine === 'lazy' ? '--engine' : `--engine=${engine}`]: Boolean(engine),
      }),
      ciProvider: options.ciProvider,
      noBuild,
      hasBuild: !noBuild,
      engine: Boolean(engine),
      lazyEngine: engine === 'lazy',
      routableEngine: engine === 'lazy' || engine === 'eager',
      routelessEngine: engine === 'routeless',
      engineRuntime: ENGINE_RUNTIME,
      engineClassName: engineClassName(options.name),
      // A route can't be called `@scope/name`, so a scoped engine mounts as `name`.
      engineMountName: options.name.split('/').pop(),
    };
  },

  files(options) {
    let files = this._super.files.apply(this, arguments);

    if (options.ciProvider !== 'github') {
      files = files.filter((file) => file.indexOf('.github') < 0);
    }

    if (!isPnpm(options)) {
      let ignoredFiles = ['pnpm-workspace.yaml'];

      files = files.filter((filename) => !ignoredFiles.includes(filename));
    }

    if (!options.typescript) {
      let ignoredFiles = ['tsconfig.json'];

      files = files.filter(
        (filename) => !filename.match(/.*\.ts$/) && !ignoredFiles.includes(filename),
      );
    }

    let engine = engineType(options.engine);

    if (engine) {
      let notForEngines = ['src/index.__ext__', 'src/template-registry.ts'];

      if (engine === 'routeless') {
        notForEngines.push('src/routes.__ext__');
      }

      files = files.filter((filename) => !notForEngines.includes(filename));
    } else {
      files = files.filter((filename) => !ENGINE_FILES.includes(filename));
    }

    if (isNoBuild(options)) {
      files = files.filter((filename) => {
        if (filename.endsWith('rollup.config.mjs')) return false;
        if (filename.endsWith('babel.publish.config.cjs')) return false;
        if (filename.endsWith('tsconfig.publish.json')) return false;
        if (filename.endsWith('push-dist.yml')) return false;

        return true;
      });
    }

    return files;
  },

  updatePackageJson(locals, content) {
    let contents = JSON.parse(content);

    if (locals.noBuild) {
      let extSuffix = locals.typescript ? 'ts' : 'js';

      contents.exports = {
        '.': `./src/index.${extSuffix}`,
        './addon-main.js': './addon-main.cjs',
        './*': './src/*',
        './*.css': './src/*.css',
      };

      contents.files = contents.files.filter((file) => file !== 'dist' && file !== 'declarations');

      delete contents.scripts.build;
      delete contents.scripts.prepack;
      delete contents.devDependencies['@embroider/addon-dev'];
      delete contents.devDependencies['@ember/library-tsconfig'];
      delete contents.devDependencies['rollup'];

      contents.scripts['lint:publish'] = 'publint run --level error';
    }

    if (locals.engine) {
      updateEnginePackageJson(locals, contents);
    }

    if (locals.npm) {
      /**
       * @rollup/plugin-babel has the peer `@babel/core ^7`.
       * pnpm only warns, but npm fails to install.
       */
      contents.overrides = {
        '@rollup/plugin-babel': { '@babel/core': '$@babel/core' },
      };
    }

    let sorted = sortPackageJson(contents);
    let normalized = stringifyAndNormalize(sorted);
    return normalized;
  },

  /**
   * @override
   *
   * This modification of buildFileInfo allows our differing
   * input files to output to a single file, depending on the options.
   * For example:
   *
   *   for javascript,
   *     _ts_eslint.config.mjs is deleted
   *     _js_eslint.config.mjs is renamed to eslint.config.mjs
   *
   *   for typescript,
   *     _js_eslint.config.mjs is deleted
   *     _ts_eslint.config.mjs is renamed to eslint.config.mjs
   */
  buildFileInfo(_intoDir, locals, file, _commandOptions) {
    let fileInfo = this._super.buildFileInfo.apply(this, arguments);

    if (file in replacers) {
      fileInfo.replacer = replacers[file].bind(this, locals);
    }

    return fileInfo;
  },
};

function engineType(engine) {
  if (engine === undefined || engine === false) {
    return undefined;
  }

  if (engine === true || engine === '') {
    return 'lazy';
  }

  if (ENGINE_TYPES.includes(engine)) {
    return engine;
  }

  throw new Error(
    `Unknown engine type '${engine}'. Use --engine for a lazy routable engine, --engine=eager or --engine=routeless.`,
  );
}

function engineClassName(name) {
  let base = name
    .split('/')
    .pop()
    .replace(/(^|[-_.])(\w)/g, (_, _separator, char) => char.toUpperCase());

  // `Engine` alone would shadow the class it extends.
  if (base.endsWith('Engine') && base !== 'Engine') {
    return base;
  }

  return `${base}Engine`;
}

/**
 * Engines need Ember 7.2, the first with the strict resolver's `modules`, so
 * they skip the older LTS scenarios. Without those, nothing uses the compat
 * build setup at the top of the file either.
 */
function engineTryScenarios(content) {
  let start = content.indexOf('export default {');
  let tooOld = /^ {4}\{\n {6}name: 'ember-lts-(\d+)\.(\d+)',\n[\s\S]*?^ {4}\},\n/gm;
  let config = content.slice(start).replace(tooOld, (scenario, major, minor) => {
    let supported = Number(major) > 7 || (Number(major) === 7 && Number(minor) >= 2);

    return supported ? scenario : '';
  });

  if (/compat(Files|Deps)/.test(config)) {
    return content.slice(0, start) + config;
  }

  return config;
}

/**
 * An engine's public API is its `engine` module and, if it's routable, its
 * route map. Hosts reach everything else through the engine's own `modules`,
 * so it has no index, no app re-exports and no wildcard exports.
 */
function updateEnginePackageJson(locals, contents) {
  let entry = (name) => {
    if (locals.noBuild) {
      return `./src/${name}.${locals.ext}`;
    }

    if (locals.typescript) {
      return { types: `./declarations/${name}.d.ts`, default: `./dist/${name}.js` };
    }

    return `./dist/${name}.js`;
  };

  contents.keywords.push('ember-engine');

  contents.exports = {
    './engine': entry('engine'),
    './engine.js': entry('engine'),
  };

  if (locals.routableEngine) {
    contents.exports['./routes'] = entry('routes');
    contents.exports['./routes.js'] = entry('routes');

    // Hosts load the route map with the app, even when the engine is lazy.
    contents['ember-addon']['implicit-modules'] = ['./routes.js'];
  }

  contents.exports['./addon-main.js'] = './addon-main.cjs';

  if (locals.lazyEngine) {
    contents['ember-addon']['lazy-engine'] = true;
  }

  // An unbuilt engine publishes an unexpanded import.meta.glob, which RFC 939
  // doesn't allow.
  if (locals.noBuild) {
    contents.private = true;
  }

  // There's no published version to depend on yet.
  contents.peerDependencies = {
    ...contents.peerDependencies,
    [ENGINE_RUNTIME]: '*',
  };
  contents.devDependencies[ENGINE_RUNTIME] = '*';
}

function buildBlueprintOptions(blueprintOptions) {
  let blueprintOptionsFiltered = Object.keys(blueprintOptions).filter((option) => {
    return Boolean(blueprintOptions[option]);
  });

  if (blueprintOptionsFiltered.length > 0) {
    return (
      `\n            ` +
      blueprintOptionsFiltered.map((option) => `"${option}"`).join(',\n            ') +
      `\n          `
    );
  }

  return '';
}

// ember-cli parses `--no-build` as `build: false`, so there is no `noBuild` option.
function isNoBuild(options) {
  return options.build === false;
}

// The classic addon blueprint accepted `--in-repo`. Depending on the command,
// ember-cli hands it to us as `inRepo` or, where it's registered as an alias
// of `--in-repo-addon`, as `inRepoAddon`.
function isInRepo(options) {
  return Boolean(options.inRepo || options.inRepoAddon);
}

// These methods exist because in ember-cli 5.4, package manager handling
// had changed to solely use the packageManager key, however
// prior to ember-cli 5.4, pnpm, yarn, and npm, had their own booleans on
// the options object.
function isPnpm(options) {
  return options.packageManager === 'pnpm' || options.pnpm;
}

function isYarn(options) {
  return options.packageManager === 'yarn' || options.yarn;
}

function isNpm(options) {
  return options.packageManager === 'npm' || options.npm;
}
