import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import mysql from "mysql2/promise";

dotenv.config();

const requiredEnvironment = [
  "DB_HOST",
  "DB_USER",
  "DB_PASSWORD",
  "DB_NAME",
  "ADMIN_EMAIL",
  "ADMIN_PASSWORD",
];

const missing = requiredEnvironment.filter((name) =>
  name === "DB_PASSWORD"
    ? process.env[name] === undefined
    : !process.env[name]
);
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(", ")}`);
  process.exit(1);
}

const connection = await mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

try {
  const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
  const [existing] = await connection.execute(
    "SELECT id FROM users WHERE email = ? LIMIT 1",
    [email]
  );

  if (existing.length) {
    console.log(`Admin seeding skipped: ${email} already exists.`);
  } else {
    const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);
    await connection.execute(
      `INSERT INTO users
       (username, email, password, role, is_active, is_verified)
       VALUES (?, ?, ?, 'admin', 1, 1)`,
      ["Administrator", email, passwordHash]
    );
    console.log(`Admin account seeded for ${email}.`);
  }
} finally {
  await connection.end();
}
