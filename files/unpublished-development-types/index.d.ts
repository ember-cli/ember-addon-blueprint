<% if (engine) { %>// `src/engine.ts` builds its module map with this. The build expands it
// (addon-dev's `importMetaGlob()`), so it never reaches dist.
interface ImportMeta {
  glob(
    pattern: string | string[],
    options: { eager: true },
  ): Record<string, Record<string, unknown>>;
}

// `src/engine.ts` imports its stylesheet for the side effect.
declare module '*.css';
<% } %>