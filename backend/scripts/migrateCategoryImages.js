import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import db from "../connect.js";
import { uploadToCloudinary } from "../utils/cloudinary.js";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });

const backendDir = path.dirname(fileURLToPath(new URL("../.env", import.meta.url)));
const uploadsDir = path.join(backendDir, "uploads");

const migrateCategoryImages = async () => {
  const [columns] = await db.promise().query("SHOW COLUMNS FROM category");
  const columnNames = new Set(columns.map((column) => column.Field));
  const imageColumn = columnNames.has("image") ? "image" : (columnNames.has("cat_icon") ? "cat_icon" : null);
  if (!imageColumn) throw new Error("Category table has no image or cat_icon column");

  const [categories] = await db.promise().query(`SELECT id, \`${imageColumn}\` AS image FROM category`);
  let migrated = 0;
  let skipped = 0;

  for (const category of categories) {
    const value = category.image;
    if (!value || /^https?:\/\//i.test(String(value))) {
      skipped++;
      continue;
    }

    const filePath = path.join(uploadsDir, path.basename(String(value)));
    if (!fs.existsSync(filePath)) {
      console.warn(`Category ${category.id}: local image not found (${value})`);
      skipped++;
      continue;
    }

    const uploaded = await uploadToCloudinary(fs.readFileSync(filePath), "rewear/categories");
    await db.promise().query(`UPDATE category SET \`${imageColumn}\` = ? WHERE id = ?`, [uploaded.secure_url, category.id]);
    migrated++;
    console.log(`Category ${category.id}: migrated to ${uploaded.secure_url}`);
  }

  console.log(`Category image migration complete: ${migrated} migrated, ${skipped} skipped.`);
  console.log("Verify the URLs in MySQL and in Cloudinary before deleting backend/uploads.");
  await db.promise().end();
};

migrateCategoryImages().catch((error) => {
  console.error("Category image migration failed:", error);
  process.exitCode = 1;
});
