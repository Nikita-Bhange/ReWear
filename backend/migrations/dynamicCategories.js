import dotenv from "dotenv";
import mysql from "mysql2/promise";

dotenv.config();

const connection = await mysql.createConnection({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD ?? "root123",
  database: process.env.DB_NAME || "secondhandstoredb",
  connectTimeout: 5000,
});

const ensureColumn = async (column, definition) => {
  const [columns] = await connection.query("SHOW COLUMNS FROM category");
  if (!columns.some((item) => item.Field === column)) {
    await connection.query(`ALTER TABLE category ADD COLUMN \`${column}\` ${definition}`);
  }
};

const ensureIndex = async (indexName, column) => {
  const [indexes] = await connection.query("SHOW INDEX FROM category");
  if (!indexes.some((item) => item.Key_name === indexName)) {
    await connection.query(`CREATE INDEX \`${indexName}\` ON category(\`${column}\`)`);
  }
};

try {
  console.log("Adding category columns...");
  await ensureColumn("description", "TEXT NULL");
  await ensureColumn("image", "VARCHAR(500) NULL");
  await ensureColumn("status", "ENUM('active','inactive') NOT NULL DEFAULT 'active'");
  await ensureColumn("is_admin_created", "TINYINT(1) NOT NULL DEFAULT 0");
  await ensureColumn("created_at", "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP");
  await ensureColumn("updated_at", "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP");
  console.log("Adding category indexes...");
  await ensureIndex("idx_category_status", "status");
  await ensureIndex("idx_category_admin_created", "is_admin_created");
  await ensureIndex("idx_category_name", "cat_name");
  console.log("Dynamic category migration completed.");
} finally {
  await connection.end();
}
