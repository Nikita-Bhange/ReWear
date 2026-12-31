import express from "express";
import { verifySmtp } from "../sendMail.js";
import {
  register,
  login,
  logout,
  verifyOtp,
  sendOtp,
  forgotPassword,
  verifyForgotOtp,
  resetPassword,
} from "../controllers/auth.js";
import { protect, adminOnly } from "../middleware/authmiddleware.js";
import { db } from "../connect.js";
const router = express.Router();

router.get("/email-status", (req, res) => {
  const smtpUser = process.env.SMTP_USER?.trim() || process.env.EMAIL_USER?.trim();
  const smtpPass =
    process.env.SMTP_PASS?.trim() ||
    process.env.EMAIL_PASSWORD?.trim() ||
    process.env.EMAIL_PASS?.trim();
  const smtpPort = Number(process.env.SMTP_PORT || 587);

  res.json({
    smtpConfigured: Boolean(smtpUser && smtpPass),
    resendConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
    smtpUserConfigured: Boolean(smtpUser),
    smtpPasswordConfigured: Boolean(smtpPass),
    smtpHost: process.env.SMTP_HOST?.trim() || "smtp.gmail.com",
    smtpPort,
    smtpSecure: process.env.SMTP_SECURE
      ? process.env.SMTP_SECURE === "true"
      : smtpPort === 465,
  });
});

router.get("/smtp-verify", async (req, res) => {
  try {
    const requestedPort = Number(req.query.port);
    await verifySmtp(requestedPort);
    return res.json({
      smtpVerified: true,
      stage: "AUTHENTICATION",
    });
  } catch (error) {
    console.error("SMTP verify failed", {
      stage: error?.code?.startsWith("SMTP_VERIFY")
        ? "CONNECTION"
        : error?.command === "CONN"
          ? "CONNECTION"
          : error?.code === "EAUTH"
            ? "AUTHENTICATION"
            : "CONNECTION",
      code: error?.code,
      command: error?.command,
      responseCode: error?.responseCode,
      response: error?.response,
      message: error?.message,
    });

    return res.status(503).json({
      smtpVerified: false,
      stage: error?.code?.startsWith("SMTP_VERIFY")
        ? "CONNECTION"
        : error?.command === "CONN"
          ? "CONNECTION"
          : error?.code === "EAUTH"
            ? "AUTHENTICATION"
            : "CONNECTION",
      code: error?.code,
      command: error?.command,
      responseCode: error?.responseCode,
      response: error?.response,
    });
  }
});

router.post("/register", register);
router.post("/login", login);
router.post("/logout", logout);

// protected route: return full user details from DB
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
  } catch (err) {
    return res.status(500).json({ message: "DB error", error: err.message });
  }
});

router.get("/admin", protect, adminOnly, (req, res) => {
  res.json({ message: "Welcome Admin" });
});   

// ─── VERIFY OTP ──────────────────────────────────────────────────────────────
router.post("/verifyOtp", verifyOtp)
 

// ─── RESEND OTP ──────────────────────────────────────────────────────────────
router.post("/sendOtp", sendOtp)

router.post("/resendOtp", sendOtp);



router.post("/forgotPassword", forgotPassword);

router.post("/verifyForgotOtp", verifyForgotOtp);

router.post("/resetPassword", resetPassword);

export default router;