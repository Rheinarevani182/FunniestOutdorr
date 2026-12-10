import { HealthHandler } from "./handler.js";
import routes from "./routes.js";

export function createHealthRouter() {
  const handler = new HealthHandler();
  return routes(handler);
}

