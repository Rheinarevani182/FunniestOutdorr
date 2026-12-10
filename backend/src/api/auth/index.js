import { AuthHandler } from "./handler.js";
import routes from "./routes.js";

export function createAuthRouter({ service, validator }) {
  const handler = new AuthHandler(service, validator);
  return routes(handler);
}

