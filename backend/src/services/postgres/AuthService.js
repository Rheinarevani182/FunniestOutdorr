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

  async verifyUserCredential({ username, password }) {
    const normalizedUsername = username.trim().toLowerCase();
    const { rows } = await query(
      "SELECT id, name, username, email, role, password_hash FROM users WHERE LOWER(username) = $1",
      [normalizedUsername],
    );
    const row = rows[0];
    if (!row || !(await bcrypt.compare(password, row.password_hash))) {
      throw new AuthenticationError("Username atau kata sandi salah.");
    }

    return {
      id: row.id,
      name: row.name,
      username: row.username,
      role: row.role,
    };
  }

  async createStaffUser({ name, username, password, role }) {
    const normalizedUsername = username.toLowerCase();
    const exists = await query("SELECT id FROM users WHERE LOWER(username) = $1", [
      normalizedUsername,
    ]);
    if (exists.rows[0]) {
      throw new ConflictError("Username sudah dipakai.");
    }

    const id = `usr-${crypto.randomUUID()}`;
    const passwordHash = await bcrypt.hash(password, 10);

    const { rows } = await query(
      `INSERT INTO users (id, name, username, password_hash, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, username, role`,
      [id, name, normalizedUsername, passwordHash, role],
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