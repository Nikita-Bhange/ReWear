import { db } from "../connect.js";

// Keep the live users table compatible with registration and OTP verification.
export const ensureUserSchema = async () => {
  const [columns] = await db.promise().query("SHOW COLUMNS FROM users");
  const existing = new Set(columns.map((column) => column.Field));
  const required = [
    ["is_verified", "TINYINT(1) NOT NULL DEFAULT 0"],
    ["verification_token", "VARCHAR(255) DEFAULT NULL"],
    ["verification_token_expires_at", "DATETIME DEFAULT NULL"],
    ["verified_at", "DATETIME DEFAULT NULL"],
    ["otp", "VARCHAR(6) DEFAULT NULL"],
    ["otp_expires_at", "DATETIME DEFAULT NULL"],
  ];

  for (const [name, definition] of required) {
    if (!existing.has(name)) {
      await db.promise().query(`ALTER TABLE users ADD COLUMN \`${name}\` ${definition}`);
    }
  }
};
