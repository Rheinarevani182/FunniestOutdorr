import { ClientError } from "./ClientError.js";

export class ConflictError extends ClientError {
  constructor(message = "Data sudah terdaftar atau terjadi konflik.") {
    super(message, 409);
    this.name = "ConflictError";
  }
}

