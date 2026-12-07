# <%= name %>

[Short description of the addon.]

## Compatibility

- Ember.js <% if (engine) { %>v7.2<% } else { %>v5.8<% } %> or above
- <% if (engine) { %>Embroider with Vite<% } else { %>Embroider or ember-auto-import v2<% } %>

## Installation

```
ember install <%= name %>
```

## Usage
<% if (engine) { %>
<% if (routableEngine) { %>Mount the engine in the host's router:

```js
Router.map(function () {
  this.mount('<%= name %>'<% if (engineMountName !== name) { %>, {
    as: '<%= engineMountName %>',
  }<% } %>);
});
```
<% } else { %>Render the engine with `{{mount}}`:

```hbs
{{mount "<%= name %>"}}
```
<% } %>
The host registers the engine with the engine runtime's Vite plugin:

```js
// vite.config.mjs
import { engines } from '<%= engineRuntime %>/vite';

export default defineConfig({
  plugins: [
    ember(),
    engines(),
    // ...the app's other plugins
  ],
});
```

Then it adds the engine's modules to its own, and provides what `dependencies` in `src/engine` asks for under its `engines` map:

```js
// app/app.js
import Application from '@ember/application';
import { modules as engineModules } from 'virtual:ember-engines';

export default class App extends Application {
  modules = {
    // ...the app's own modules
    ...engineModules,
  };

  engines = {
    '<%= name %>': {
      dependencies: { services: [], externalRoutes: {} },
    },
  };
}
```

<details>
<summary>Hosts that use ember-resolver</summary>

A host that uses ember-resolver registers the engine through `@embroider/compat` instead of the Vite plugin, and declares the same `engines` map.<% if (routableEngine) { %> It needs ember-resolver 13.3 or later to accept the plain-function route map that `src/routes` exports.<% } %>

</details>

Things to know:
<% if (lazyEngine) { %>
- Laziness is package metadata (`lazy-engine` in `package.json`), so the engine is lazy in every environment.<% } %><% if (routableEngine) { %>
- Import CSS from `src/engine`, never from `src/routes`. Hosts load the route map eagerly, so CSS imported there ends up in the host's CSS.
- A routable engine nested in another is built from the host's root owner, so its route map and `dependencies` live on the host.<% } %>
- Add the addon services the engine looks up by name to `modules` in `src/engine`. Nothing merges an addon's app tree into the engine, and a missing entry renders nothing, without an error.
- The mount point is the host's choice, and one engine can be mounted more than once.
<% } else { %>
[Longer description of how to use the addon in apps.]

> TODO: Document the package's public API.
>
> For each public api (including components, helpers, modifiers, and other apis) include:
>
> - The import path for a consumer (e.g. `import MyAddonsComponent from 'my-addon/components/my-addons-component'`)
> - What it does
> - Parameters/options
> - Return value
> - Example usage
<% } %>
## Contributing

See the [Contributing](CONTRIBUTING.md) guide for details.

## License

This project is licensed under the [MIT License](LICENSE.md).
