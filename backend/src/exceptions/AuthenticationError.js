import { ClientError } from "./ClientError.js";

export class AuthenticationError extends ClientError {
  constructor(message = "Silakan masuk terlebih dahulu.") {
    super(message, 401);
    this.name = "AuthenticationError";
  }
}

