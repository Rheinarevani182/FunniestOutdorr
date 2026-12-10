import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { query } from "../../config/db.js";
import {
  AuthenticationError,
  ConflictError,
  InvariantError,
} from "../../exceptions/index.js";

export class AuthService {
  async registerCustomer({ name, email, password }) {
    const normalizedEmail = email.toLowerCase();
    const exists = await query("SELECT id FROM users WHERE LOWER(email) = $1", [normalizedEmail]);
    if (exists.rows[0]) {
      throw new ConflictError("Email sudah terdaftar. Silakan masuk.");
    }

    const id = `usr-${crypto.randomUUID()}`;
    const passwordHash = await bcrypt.hash(password, 10);

    const { rows } = await query(
      `INSERT INTO users (id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, 'customer')
       RETURNING id, name, email, role`,
      [id, name, normalizedEmail, passwordHash],
    );

    return rows[0];
  }

  async verifyUserCredential({ email, password }) {
    const normalizedEmail = email.toLowerCase();
    const { rows } = await query(
      "SELECT id, name, email, role, password_hash FROM users WHERE LOWER(email) = $1",
      [normalizedEmail],
    );
    const row = rows[0];
    if (!row || !(await bcrypt.compare(password, row.password_hash))) {
      throw new AuthenticationError("Email atau kata sandi salah.");
    }

    return {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
    };
  }

  async createStaffUser({ name, email, password, role }) {
    const normalizedEmail = email.toLowerCase();
    const exists = await query("SELECT id FROM users WHERE LOWER(email) = $1", [normalizedEmail]);
    if (exists.rows[0]) {
      throw new ConflictError("Email staf sudah terdaftar.");
    }

    const id = `usr-${crypto.randomUUID()}`;
    const passwordHash = await bcrypt.hash(password, 10);

    const { rows } = await query(
      `INSERT INTO users (id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, email, role`,
      [id, name, normalizedEmail, passwordHash, role],
    );

    return rows[0];
  }

  async changePassword(userId, { current, next }) {
    const { rows } = await query("SELECT password_hash FROM users WHERE id = $1", [userId]);
    if (!rows[0] || !(await bcrypt.compare(current, rows[0].password_hash))) {
      throw new InvariantError("Kata sandi saat ini tidak sesuai.");
    }

    const nextHash = await bcrypt.hash(next, 10);
    await query("UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2", [
      nextHash,
      userId,
    ]);

    return { ok: true };
  }
}

