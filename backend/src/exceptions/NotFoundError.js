import { ClientError } from "./ClientError.js";

export class NotFoundError extends ClientError {
  constructor(message = "Sumber daya tidak ditemukan.") {
    super(message, 404);
    this.name = "NotFoundError";
  }
}

