import express from "express";
import multer from "multer";
import {
  getCategories,
  getAdminCategories,
  addCategory,
  updateCategory,
  setCategoryStatus,
  deleteCategory,
} from "../controllers/categoryController.js";
import { protect, adminOnly } from "../middleware/authmiddleware.js";

const router = express.Router();

const categoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      return cb(new multer.MulterError("LIMIT_UNEXPECTED_FILE", "Only JPG, PNG and WEBP images are allowed"));
    }
    cb(null, true);
  },
});

router.get("/", getCategories);
router.get("/admin/all", protect, adminOnly, getAdminCategories);
router.post("/", protect, adminOnly, categoryUpload.single("image"), addCategory);
router.put("/:id", protect, adminOnly, categoryUpload.single("image"), updateCategory);
router.patch("/:id/status", protect, adminOnly, setCategoryStatus);
router.delete("/:id", protect, adminOnly, deleteCategory);

router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({ error: error.code === "LIMIT_FILE_SIZE" ? "Category image exceeds 5MB" : "Invalid category image" });
  }
  return next(error);
});

export default router;
