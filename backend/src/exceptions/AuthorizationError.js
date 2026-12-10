import { ClientError } from "./ClientError.js";

export class AuthorizationError extends ClientError {
  constructor(message = "Anda tidak memiliki izin untuk mengakses sumber daya ini.") {
    super(message, 403);
    this.name = "AuthorizationError";
  }
}

