import "../config/env.js";
import { db } from "../connect.js";

const legacyFields = [
  "is_verified",
  "verification_token",
  "verification_token_expires_at",
  "verified_at",
  "otp",
  "otp_expires_at",
];

try {
  const [columns] = await db.promise().query("SHOW COLUMNS FROM users");
  const existing = new Set(columns.map((column) => column.Field));
  for (const field of legacyFields) {
    if (existing.has(field)) {
      await db.promise().query(`ALTER TABLE users DROP COLUMN \`${field}\``);
      console.log(`Removed obsolete users.${field} column`);
    }
  }
  console.log("Email verification field migration complete");
} finally {
  await db.promise().end();
}
