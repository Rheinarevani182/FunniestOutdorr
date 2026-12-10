import { AiHandler } from "./handler.js";
import routes from "./routes.js";

export function createAiRouter({ service, validator }) {
  const handler = new AiHandler(service, validator);
  return routes(handler);
}

