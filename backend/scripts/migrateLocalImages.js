import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import db from "../connect.js";
import { uploadToCloudinary } from "../utils/cloudinary.js";

dotenv.config();

const uploadsDir = path.resolve(process.cwd(), "uploads");

const localImagePath = (image) => {
  if (!image || /^https?:\/\//i.test(image)) return null;
  const filename = path.basename(String(image));
  const filePath = path.join(uploadsDir, filename);
  return fs.existsSync(filePath) ? filePath : null;
};

const migrate = async () => {
  const [products] = await db.promise().query("SELECT id, image FROM product WHERE image IS NOT NULL");
  for (const product of products) {
    let images = [];
    try {
      const parsed = JSON.parse(product.image);
      images = Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      images = [product.image];
    }

    const migrated = [];
    for (const image of images) {
      if (/^https?:\/\//i.test(String(image))) {
        migrated.push(image);
        continue;
      }
      const filePath = localImagePath(image);
      if (!filePath) {
        console.warn(`Skipping missing product ${product.id} image: ${image}`);
        continue;
      }
      const uploaded = await uploadToCloudinary(fs.readFileSync(filePath), "rewear/products");
      migrated.push(uploaded.secure_url);
    }
    if (migrated.length !== images.length) continue;
    await db.promise().query("UPDATE product SET image = ? WHERE id = ?", [JSON.stringify(migrated), product.id]);
  }

  const [categories] = await db.promise().query("SELECT id, image, cat_icon FROM category");
  for (const category of categories) {
    const localImage = category.image || category.cat_icon;
    if (!localImage || /^https?:\/\//i.test(String(localImage))) continue;
    const filePath = localImagePath(localImage);
    if (!filePath) {
      console.warn(`Skipping missing category ${category.id} image: ${localImage}`);
      continue;
    }
    const uploaded = await uploadToCloudinary(fs.readFileSync(filePath), "rewear/categories");
    await db.promise().query("UPDATE category SET image = ? WHERE id = ?", [uploaded.secure_url, category.id]);
  }
  console.log("Migration completed. Verify Cloudinary URLs before deleting local uploads.");
  db.end();
};

migrate().catch((error) => {
  console.error("Migration failed:", error);
  db.end();
  process.exitCode = 1;
});
