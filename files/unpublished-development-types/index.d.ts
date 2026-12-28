<% if (engine) { %>// The engine runtime's Vite plugin serves this to the demo app and tests.
declare module 'virtual:ember-engines' {
  export const modules: Record<string, unknown>;
}
<% } %>