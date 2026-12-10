import { CatalogHandler } from "./handler.js";
import routes from "./routes.js";

export function createCatalogRouter({ service, validator }) {
  const handler = new CatalogHandler(service, validator);
  return routes(handler);
}

