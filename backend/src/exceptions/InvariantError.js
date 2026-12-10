import { ClientError } from "./ClientError.js";

export class InvariantError extends ClientError {
  constructor(message, details = undefined) {
    super(message, 400, details);
    this.name = "InvariantError";
  }
}

