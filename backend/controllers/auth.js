import bcrypt from "bcryptjs";
import { db } from "../connect.js";
import { generateToken } from "../utils/generateToken.js";
import {sendMail} from "../sendMail.js"
import { getCookieOptions } from "../utils/cookieOptions.js";



const normalizeEmail = (email = "") => email.trim().toLowerCase();
const normalizeName = (value = "") => value.trim();

const smtpErrorDetails = (error) => ({
  code: error?.code,
  command: error?.command,
  responseCode: error?.responseCode,
  response: error?.response,
  message: error?.message,
});
export const login = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }
     
    //if we export db.promise() in db function when we can use
    const [users] = await db.promise().query(
      "SELECT * FROM users WHERE email = ? LIMIT 1",
      [email]
    );

    if (!users.length) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const user = users[0];

    if (user.is_active !== null && user.is_active !== undefined && Number(user.is_active) === 0) {
      return res.status(403).json({ message: "Account is blocked" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }
    if (Number(user.is_verified) !== 1) {
      return res.status(403).json({ message: "Email verification required" });
    }

    const token = generateToken(user);

    res.cookie("token", token, {
      ...getCookieOptions(),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.json({
      message: "Login successful",
      user: {
        id: user.id,
        token,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};



// ─── VERIFY OTP ──────────────────────────────────────────────────────────────
export const verifyOtp = (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const otp = String(req.body?.otp || "").trim();

  if (!email || !otp) {
    return res.status(400).json("Email and OTP are required");
  }

  const query = "SELECT * FROM users WHERE email=?";

  db.query(query, [email], (err, data) => {
    if (err) {
      console.error(err);
      return res.status(500).json("Database error");
    }

    if (data.length === 0) {
      return res.status(404).json("User not found");
    }

    const user = data[0];

    if (user.is_verified) {
      return res.status(400).json("User already verified");
    }

    if (user.otp !== otp) {
      return res.status(400).json("Invalid OTP");
    }

    if (new Date() > new Date(user.otp_expires_at)) {
      return res.status(400).json("OTP has expired");
    }

    const updateQuery =
      "UPDATE users SET is_verified=1, verified_at=NOW(), otp=NULL, otp_expires_at=NULL WHERE email=?";

    db.query(updateQuery, [email], (err) => {
      if (err) {
        console.error(err);
        return res.status(500).json("Failed to verify user");
      }
      return res.status(200).json("Email verified successfully");
    });
  });
}

// ─── RESEND OTP ──────────────────────────────────────────────────────────────
// auth.js - sendOtp / resendOtp controller
export const sendOtp = async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const otpType = req.body?.type === "forgot" ? "forgot" : "register";
  if (!email) return res.status(400).json("Email is required");

  let generatedOtp;
  try {
    const [data] = await db.promise().query(
      "SELECT * FROM users WHERE email = ?", [email]
    );

    if (!data.length) return res.status(404).json("User not found");
    if (otpType === "register" && data[0].is_verified) {
      return res.status(400).json("User already verified");
    }

    generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await db.promise().query(
      "UPDATE users SET otp=?, otp_expires_at=? WHERE email=?",
      [generatedOtp, otpExpiresAt, email]
    );
  } catch (err) {
    console.error("Resend OTP database failure", {
      email,
      stage: "DATABASE",
      code: err?.code,
      errno: err?.errno,
      sqlState: err?.sqlState,
      message: err?.message,
    });
    return res.status(500).json({
      message: "OTP could not be updated.",
      code: "OTP_DATABASE_FAILED",
      stage: "DATABASE",
      error: err?.code || err?.message,
    });
  }

  try {
    await sendMail(
      email,
      otpType === "forgot" ? "Reset Your ReWear Password" : "OTP Verification",
      generatedOtp,
      otpType
    );
    return res.status(200).json({ message: "OTP resent", email });

  } catch (err) {
    const details = smtpErrorDetails(err);
    console.error("Resend OTP SMTP failure", {
      email,
      stage: "EMAIL_API",
      ...details,
    });
    return res.status(503).json({
      message: "OTP could not be sent. Please try again.",
      code: "OTP_EMAIL_FAILED",
      stage: "EMAIL_API",
      error: details.code || details.message,
      responseStatus: details.responseCode,
      details: details.response,
    });
  }
};


export const register = async (req, res) => {
  try {
    const username = normalizeName(req.body?.username);
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    const userRole = "user";

    if (!username || !email || !password) {
      return res.status(400).json({ message: "Please provide name, email, and password" });
    }

    const [existing] = await db.promise().query(
      "SELECT id, is_verified FROM users WHERE email = ? LIMIT 1",
      [email]
    );

    if (existing.length && Number(existing[0].is_verified) === 1) {
      return res.status(400).json({
        message: "This email is already registered. Please sign in instead.",
        code: "EMAIL_ALREADY_REGISTERED",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    let userId;
    if (existing.length) {
      await db.promise().query(
        `UPDATE users
         SET username=?, password=?, role=?, otp=?, otp_expires_at=?, is_verified=0
         WHERE email=?`,
        [username, hashedPassword, userRole, generatedOtp, otpExpiresAt, email]
      );
      userId = existing[0].id;
    } else {
      const [result] = await db.promise().query(
        `INSERT INTO users (username, email, password, role, otp, otp_expires_at, is_verified)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [username, email, hashedPassword, userRole, generatedOtp, otpExpiresAt, 0]
      );
      userId = result.insertId;
    }

    try {
      await sendMail(email, "OTP Verification", generatedOtp, "register");
    } catch (emailError) {
      const details = smtpErrorDetails(emailError);
      console.error("Registration OTP email error", {
        email,
        stage: "EMAIL_API",
        ...details,
      });
      return res.status(503).json({
        message: "Account created but OTP email could not be sent. Please use resend OTP.",
        code: "OTP_EMAIL_FAILED",
        stage: "EMAIL_API",
        error: details.code || details.message,
        responseStatus: details.responseCode,
        details: details.response,
        email,
      });
    }

    return res.status(201).json({
      message: "OTP sent to email. Please verify.",
      email,
      user: {
        id: userId,
        username,
        email,
        role: userRole,
      },
    });

  } catch (err) {
    console.error("Registration failure", {
      email: normalizeEmail(req.body?.email),
      stage: "DATABASE",
      code: err?.code,
      errno: err?.errno,
      sqlState: err?.sqlState,
      message: err?.message,
    });
    return res.status(500).json({
      message: "Registration could not be completed.",
      code: "REGISTRATION_FAILED",
      stage: "DATABASE",
      error: err?.code || err?.message,
    });
  }
};
export const logout = (req, res) => {
  res.clearCookie("token", {
    ...getCookieOptions(),
  }).json({ message: "Logged out" });
};


export const forgotPassword = async (req, res) => {
  const email = normalizeEmail(req.body?.email);

  if (!email) {
    return res.status(400).json({ message: "Email is required" });
  }

  let otp;
  try {
    const [user] = await db.promise().query(
      "SELECT id FROM users WHERE email=? LIMIT 1",
      [email]
    );

    if (user.length === 0) {
      return res.status(404).json({ message: "Email not registered" });
    }

    otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiry = new Date(Date.now() + 10 * 60 * 1000);

    await db.promise().query(
      "UPDATE users SET otp=?, otp_expires_at=? WHERE email=?",
      [otp, expiry, email]
    );
  } catch (err) {
    console.error("Forgot-password database failure", {
      email,
      stage: "DATABASE",
      code: err?.code,
      errno: err?.errno,
      sqlState: err?.sqlState,
      message: err?.message,
    });
    return res.status(500).json({
      message: "Password recovery could not be started.",
      code: "FORGOT_PASSWORD_DATABASE_FAILED",
      stage: "DATABASE",
      error: err?.code || err?.message,
    });
  }

  try {
    await sendMail(email, "Reset Your ReWear Password", otp, "forgot");
    return res.status(200).json({ message: "OTP sent successfully." });
  } catch (err) {
    const details = smtpErrorDetails(err);
    console.error("Forgot-password SMTP failure", {
      email,
      stage: "EMAIL_API",
      ...details,
    });
    return res.status(503).json({
      message: "OTP could not be sent. Please try again.",
      code: "OTP_EMAIL_FAILED",
      stage: "EMAIL_API",
      error: details.code || details.message,
      responseStatus: details.responseCode,
      details: details.response,
    });
  }
}

export const verifyForgotOtp = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const otp = String(req.body?.otp || "").trim();

    if (!email || !otp) {
      return res.status(400).json("Email and OTP are required");
    }

    const [data] = await db.promise().query(
      "SELECT * FROM users WHERE email=?",
      [email]
    );

    if (data.length === 0) {
      return res.status(404).json("User not found");
    }

    const user = data[0];

    if (user.otp !== otp) {
      return res.status(400).json("Invalid OTP");
    }

    if (new Date() > new Date(user.otp_expires_at)) {
      return res.status(400).json("OTP has expired");
    }

    return res.status(200).json({
      message: "OTP verified successfully",
    });

  } catch (err) {
    console.log(err);
    return res.status(500).json("Internal Server Error");
  }
};



export const resetPassword = async (req, res) => {

  try {
    const email = normalizeEmail(req.body?.email);
    const { password } = req.body;

    if (!email || !password) {
      return res.status(400).json("All fields are required");
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await db.promise().query(
      `UPDATE users
       SET password=?,
           otp=NULL,
           otp_expires_at=NULL
       WHERE email=?`,
      [hashedPassword, email]
    );

    return res.status(200).json({
      message: "Password updated successfully",
    });

  } catch (err) {

    console.log(err);

    return res.status(500).json("Internal Server Error");

  }

};
