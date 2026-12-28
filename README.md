# @ember/addon-blueprint

Blueprint for scaffolding ember v2 addons

For migrating a v1 addon to a v2 addon, you may follow _[Porting Addons to V2](https://github.com/embroider-build/embroider/blob/main/PORTING-ADDONS-TO-V2.md)_ and
this blog post [Migrating an Ember addon to the next-gen v2 format
](https://www.kaliber5.de/de/blog/v2-addon_en).

> [!NOTE]
> This is not yet the default blueprint. For discussion on strategy around this becoming the default, see [the RFC](https://github.com/emberjs/rfcs/pull/985)

## Usage

```bash
pnpm dlx ember-cli@latest addon my-addon -b @ember/addon-blueprint --pnpm
```

### Options

For all these options, you'll see a warning printed from `ember-cli` about unsupported options.
`ember-cli` doesn't have a way to detect if flags are used by a blueprint.

#### `--pnpm`

Sets up the new addon with [`pnpm`](https://pnpm.io/) as a default package manager.

Example:

```bash
npx ember-cli@latest addon my-addon -b @ember/addon-blueprint --pnpm
cd my-addon
```

#### `--npm`

Sets up the new addon with `npm` as a default.

Example:

```bash
npx ember-cli@latest addon my-addon -b @ember/addon-blueprint --npm
cd my-addon
```

#### `--typescript`

Sets up the new addon with [`typescript`](https://www.typescriptlang.org/) support.

Example:

```bash
npx ember-cli@latest addon my-addon -b @ember/addon-blueprint --typescript
```

#### `--no-build`

Sets up the new addon without a build step. The addon publishes its `src` directory directly, and its `package.json` `exports` point at `src` instead of `dist`.

This option is **appropriate for a private addon** that is consumed directly in a monorepo, where the added step of publishing to NPM is not needed and where you can guarantee that the app's build configuration is in sync with the addon's requirements.

This option is **not appropriate for a public addon** that's published to NPM, because it's better to pay the cost and complexity of building your addon once at publish time instead of making every consuming app do it separately. 

This leaves out `rollup.config.mjs`, `babel.publish.config.cjs`, `tsconfig.publish.json`, and the `push-dist.yml` workflow, along with the `build` and `prepack` scripts, the `dist` and `declarations` entries in `files`, and the `@embroider/addon-dev`, `@ember/library-tsconfig`, and `rollup` dev dependencies.

Example:

```bash
npx ember-cli@latest addon my-addon -b @ember/addon-blueprint --no-build
```

#### `--engine`

Sets up the new addon as an engine. `--engine` makes a lazy, routable engine; `--engine=eager` makes a routable engine that loads with the host, and `--engine=routeless` one the host renders with `{{mount}}`. The `=` is required: ember-cli reads `--engine routeless` as a file pattern.

Engines extend a runtime that isn't published yet ([ember-engines#924](https://github.com/ember-engines/ember-engines/pull/924)), so a generated engine can't install its dependencies until it is.

Example:

```bash
npx ember-cli@latest addon my-engine -b @ember/addon-blueprint --engine
```

### Updating the addon

The blueprint supports `ember-cli-update` to update your addon with any changes that occurred in the blueprint since you created the addon. So to update your addons boilerplate, simply run `ember-cli-update` (or `npx ember-cli-update` if you haven't installed it globally).

For additional instructions, please consult its [documentation](https://github.com/ember-cli/ember-cli-update).

## License

This project is licensed under the [MIT License](LICENSE.md).
