import db from "../connect.js";
import { destroyCloudinaryImage, uploadToCloudinary } from "../utils/cloudinary.js";

const normalizeName = (value = "") => value.trim();

const categorySelect = (includeInactive = false) => {
  const statusFilter = includeInactive ? "" : "WHERE COALESCE(status, 'active') = 'active'";
  return `SELECT id, cat_name AS name, cat_name,
                 description, COALESCE(NULLIF(image, ''), NULLIF(cat_icon, '')) AS image,
                 COALESCE(status, 'active') AS status, created_at, updated_at
          FROM category
          ${statusFilter}
          ORDER BY cat_name`;
};

const ensureCategoryColumns = async () => {
  const [columns] = await db.promise().query("SHOW COLUMNS FROM category");
  const names = new Set(columns.map((column) => column.Field));
  if (!["description", "image", "status", "created_at", "updated_at"].every((name) => names.has(name))) {
    const error = new Error("Category migration has not been applied.");
    error.code = "CATEGORY_SCHEMA_MISSING";
    throw error;
  }
};

export const getCategories = async (req, res) => {
  try {
    await ensureCategoryColumns();
    const [categories] = await db.promise().query(`
      SELECT c.id, c.cat_name AS name, c.description,
             COALESCE(NULLIF(c.image, ''), NULLIF(c.cat_icon, '')) AS image,
             COALESCE(c.status, 'active') AS status, c.created_at, c.updated_at,
             EXISTS (
               SELECT 1 FROM product p WHERE p.c_id = c.id OR p.category_id = c.id
             ) AS has_products
      FROM category c
      WHERE COALESCE(c.status, 'active') = 'active'
      ORDER BY c.cat_name, c.id
    `);
    const uniqueCategories = [];
    const seen = new Map();
    for (const category of categories) {
      const key = String(category.name).trim().toLowerCase();
      const existingIndex = seen.get(key);
      if (existingIndex === undefined) {
        seen.set(key, uniqueCategories.length);
        uniqueCategories.push(category);
        continue;
      }
      const existing = uniqueCategories[existingIndex];
      if (Number(category.has_products) && !Number(existing.has_products)) {
        uniqueCategories[existingIndex] = category;
      }
    }
    return res.status(200).json(uniqueCategories.map(({ has_products, ...category }) => category));
  } catch (error) {
    console.error("Get categories error:", error);
    return res.status(error.code === "CATEGORY_SCHEMA_MISSING" ? 503 : 500).json({
      error: error.code === "CATEGORY_SCHEMA_MISSING" ? "Category migration is required." : "Database error",
    });
  }
};

export const getAdminCategories = async (req, res) => {
  try {
    await ensureCategoryColumns();
    const [categories] = await db.promise().query(
      `SELECT id, cat_name AS name, cat_name,
              description, COALESCE(NULLIF(image, ''), NULLIF(cat_icon, '')) AS image,
              COALESCE(status, 'active') AS status, created_at, updated_at
       FROM category
       ORDER BY cat_name, id`
    );
    return res.status(200).json(categories);
  } catch (error) {
    console.error("Get admin categories error:", error);
    return res.status(500).json({ error: "Database error" });
  }
};

const findDuplicateName = async (name, excludeId = null) => {
  const sql = excludeId
    ? "SELECT id FROM category WHERE LOWER(TRIM(cat_name)) = LOWER(?) AND id <> ? LIMIT 1"
    : "SELECT id FROM category WHERE LOWER(TRIM(cat_name)) = LOWER(?) LIMIT 1";
  const values = excludeId ? [name, excludeId] : [name];
  const [rows] = await db.promise().query(sql, values);
  return rows.length > 0;
};

export const addCategory = async (req, res) => {
  let uploadedUrl;
  try {
    await ensureCategoryColumns();
    const name = normalizeName(req.body?.name ?? req.body?.cat_name);
    const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";
    const status = req.body?.status === "inactive" ? "inactive" : "active";

    if (!name) return res.status(400).json({ error: "Category name is required" });
    if (name.length > 45) return res.status(400).json({ error: "Category name must be 45 characters or fewer" });
    if (await findDuplicateName(name)) return res.status(409).json({ error: "Category name already exists" });

    let image = "";
    if (req.file) {
      const uploadedImage = await uploadToCloudinary(req.file.buffer, "rewear/categories");
      uploadedUrl = uploadedImage.secure_url;
      image = uploadedUrl;
    }
    const [[maxRow]] = await db.promise().query("SELECT COALESCE(MAX(id), 0) AS maxId FROM category");
    const id = Number(maxRow.maxId) + 1;
    const [columns] = await db.promise().query("SHOW COLUMNS FROM category");
    const hasAdminCreated = columns.some((column) => column.Field === "is_admin_created");
    const [result] = hasAdminCreated
      ? await db.promise().query(
          "INSERT INTO category (id, cat_name, description, image, status, is_admin_created) VALUES (?, ?, ?, ?, ?, 1)",
          [id, name, description || null, image || null, status]
        )
      : await db.promise().query(
          "INSERT INTO category (id, cat_name, description, image, status) VALUES (?, ?, ?, ?, ?)",
          [id, name, description || null, image || null, status]
        );
    return res.status(201).json({ message: "Category added successfully", id });
  } catch (error) {
    console.error("Add category error:", error);
    if (uploadedUrl) await destroyCloudinaryImage(uploadedUrl);
    if (error.code === "CLOUDINARY_CONFIG_ERROR") {
      return res.status(500).json({ error: "Cloudinary configuration error" });
    }
    if (error.http_code || error.message?.toLowerCase().includes("cloudinary")) {
      return res.status(502).json({ error: "Cloudinary upload failed" });
    }
    return res.status(500).json({ error: "Database error" });
  }
};

export const updateCategory = async (req, res) => {
  try {
    await ensureCategoryColumns();
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid category id" });

    const [existing] = await db.promise().query("SELECT id, image FROM category WHERE id = ? LIMIT 1", [id]);
    if (!existing.length) return res.status(404).json({ error: "Category not found" });

    const name = normalizeName(req.body?.name ?? req.body?.cat_name ?? "");
    if (!name) return res.status(400).json({ error: "Category name is required" });
    if (name.length > 45) return res.status(400).json({ error: "Category name must be 45 characters or fewer" });
    if (await findDuplicateName(name, id)) return res.status(409).json({ error: "Category name already exists" });

    const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";
    const status = ["active", "inactive"].includes(req.body?.status) ? req.body.status : undefined;
    let image = existing[0].image;
    let uploadedUrl;
    if (req.file) {
      const uploaded = await uploadToCloudinary(req.file.buffer, "rewear/categories");
      uploadedUrl = uploaded.secure_url;
      image = uploadedUrl;
    }

    try {
      if (status) {
        await db.promise().query(
          "UPDATE category SET cat_name = ?, description = ?, image = ?, status = ? WHERE id = ?",
          [name, description || null, image || null, status, id]
        );
      } else {
        await db.promise().query(
          "UPDATE category SET cat_name = ?, description = ?, image = ? WHERE id = ?",
          [name, description || null, image || null, id]
        );
      }
    } catch (error) {
      if (uploadedUrl) await destroyCloudinaryImage(uploadedUrl);
      throw error;
    }
    if (uploadedUrl && existing[0].image) await destroyCloudinaryImage(existing[0].image);
    return res.status(200).json({ message: "Category updated successfully" });
  } catch (error) {
    console.error("Update category error:", error);
    if (error.code === "CLOUDINARY_CONFIG_ERROR") {
      return res.status(500).json({ error: "Cloudinary configuration error" });
    }
    if (error.http_code || error.message?.toLowerCase().includes("cloudinary")) {
      return res.status(502).json({ error: "Cloudinary upload failed" });
    }
    return res.status(500).json({ error: "Database error" });
  }
};

export const setCategoryStatus = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const status = req.body?.status;
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid category id" });
    if (!["active", "inactive"].includes(status)) return res.status(400).json({ error: "Status must be active or inactive" });

    const [result] = await db.promise().query("UPDATE category SET status = ? WHERE id = ?", [status, id]);
    if (!result.affectedRows) return res.status(404).json({ error: "Category not found" });
    return res.status(200).json({ message: `Category ${status}` });
  } catch (error) {
    console.error("Set category status error:", error);
    return res.status(500).json({ error: "Database error" });
  }
};

export const deleteCategory = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid category id" });

    const [products] = await db.promise().query(
      "SELECT id FROM product WHERE c_id = ? OR category_id = ? LIMIT 1",
      [id, id]
    );
    if (products.length) {
      return res.status(409).json({ error: "Category is associated with products and cannot be deleted" });
    }

    const [categories] = await db.promise().query(
      "SELECT image FROM category WHERE id = ? LIMIT 1",
      [id]
    );
    if (!categories.length) return res.status(404).json({ error: "Category not found" });

    const [result] = await db.promise().query("DELETE FROM category WHERE id = ?", [id]);
    if (!result.affectedRows) return res.status(404).json({ error: "Category not found" });

    if (categories[0].image) await destroyCloudinaryImage(categories[0].image);

    return res.status(200).json({ message: "Category deleted successfully" });
  } catch (error) {
    console.error("Delete category error:", error);
    return res.status(500).json({ error: "Database error" });
  }
};
