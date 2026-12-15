import { configure } from "arktype/config";

// Match the project's tsconfig: optional keys may be present with `undefined`,
// and undeclared GraphQL fields are stripped instead of leaking into the app.
configure({
  exactOptionalPropertyTypes: true,
  onUndeclaredKey: "delete",
});
