import { AdminHandler } from "./handler.js";
import routes from "./routes.js";

export function createAdminRouter({ service, validator }) {
  const handler = new AdminHandler(service, validator);
  return routes(handler);
}

