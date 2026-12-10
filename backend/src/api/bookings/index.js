import { BookingsHandler } from "./handler.js";
import routes from "./routes.js";

export function createBookingsRouter({ service, validator }) {
  const handler = new BookingsHandler(service, validator);
  return routes(handler);
}

