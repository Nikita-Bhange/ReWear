import express from "express";
import {
  register,
  login,
  logout,
  requestPasswordReset,
  listPasswordResetRequests,
  issuePasswordResetLink,
  resetPassword,
} from "../controllers/auth.js";
import { protect, adminOnly } from "../middleware/authmiddleware.js";
import { db } from "../connect.js";

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/logout", logout);

router.get("/me", protect, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "Not authenticated" });
    const [rows] = await db.promise().query(
      "SELECT id, username, email, role FROM users WHERE id = ? LIMIT 1",
      [userId]
    );
    if (!rows.length) return res.status(404).json({ message: "User not found" });
    return res.json({ user: rows[0] });
  } catch (error) {
    return res.status(500).json({ message: "DB error", error: error.message });
  }
});

router.get("/admin", protect, adminOnly, (_req, res) => {
  res.json({ message: "Welcome Admin" });
});

router.post("/forgotPassword", requestPasswordReset);
router.post("/resetPassword", resetPassword);
router.get("/passwordResetRequests", protect, adminOnly, listPasswordResetRequests);
router.post(
  "/passwordResetRequests/:requestId/resetLink",
  protect,
  adminOnly,
  issuePasswordResetLink
);

export default router;
