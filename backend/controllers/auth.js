import bcrypt from "bcryptjs";
import { db } from "../connect.js";
import { generateToken } from "../utils/generateToken.js";
import {sendMail} from "../sendMail.js"
import { getCookieOptions } from "../utils/cookieOptions.js";



const normalizeEmail = (email = "") => email.trim().toLowerCase();
const normalizeName = (value = "") => value.trim();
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

  try {
    const [data] = await db.promise().query(
      "SELECT * FROM users WHERE email = ?", [email]
    );

    if (!data.length) return res.status(404).json("User not found");
    if (otpType === "register" && data[0].is_verified) {
      return res.status(400).json("User already verified");
    }

    const generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await db.promise().query(
      "UPDATE users SET otp=?, otp_expires_at=? WHERE email=?",
      [generatedOtp, otpExpiresAt, email]
    );

    await sendMail(
      email,
      otpType === "forgot" ? "Reset Your ReWear Password" : "OTP Verification",
      generatedOtp,
      otpType
    );
    return res.status(200).json({ message: "OTP resent", email });

  } catch (err) {
    console.error("Resend OTP email error:", {
      email,
      code: err.code,
      response: err.response,
      message: err.message,
    });
    return res.status(502).json({
      message: "OTP could not be sent. Please try again.",
      code: "OTP_EMAIL_FAILED",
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
      "SELECT id FROM users WHERE email = ? LIMIT 1",
      [email]
    );

    if (existing.length) {
      return res.status(400).json({
        message: "This email is already registered. Please sign in instead.",
        code: "EMAIL_ALREADY_REGISTERED",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    // FIX: no callback — use the returned result directly
    const [result] = await db.promise().query(
      `INSERT INTO users (username, email, password, role, otp, otp_expires_at, is_verified)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [username, email, hashedPassword, userRole, generatedOtp, otpExpiresAt, 0]
    );

    // FIX: send email after await, not inside a callback
    try {
      await sendMail(email, "OTP Verification", generatedOtp, "register");
    } catch (emailError) {
      console.error("Registration OTP email error:", {
        email,
        code: emailError.code,
        response: emailError.response,
        message: emailError.message,
      });
      return res.status(502).json({
        message: "Account created but OTP email could not be sent. Please use resend OTP.",
        code: "OTP_EMAIL_FAILED",
        email,
      });
    }

    return res.status(201).json({
      message: "OTP sent to email. Please verify.",
      email,
      user: {
        id: result.insertId,
        username,
        email,
        role: userRole,
      },
    });

  } catch (err) {
    console.error("Register error:", err);
    return res.status(500).json({ error: err.message });
  }
};
export const logout = (req, res) => {
  res.clearCookie("token", {
    ...getCookieOptions(),
  }).json({ message: "Logged out" });
};


export const forgotPassword = async (req, res) => {

    try {
        const email = normalizeEmail(req.body?.email);

        if (!email)  return res.status(400).json({ message: "Email is required"  });

        const [user] = await db.promise().query( "SELECT * FROM users WHERE email=?", [email]);

        if (user.length === 0) {  return res.status(404).json({ message: "Email not registered"})    }

        const otp = Math.floor(    100000 + Math.random() * 900000  ).toString();

        const expiry = new Date(  Date.now() + 10 * 60 * 1000 );

        await db.promise().query( `UPDATE users    SET otp=?,   otp_expires_at=?  WHERE email=?`, [otp, expiry, email]);

        await sendMail( email,  "Reset Your ReWear Password",  otp,  "forgot" );

        return res.status(200).json({
            message: "OTP sent successfully."
        });

    }
 catch (err) {
    console.error("Forgot-password OTP error:", {
      email: normalizeEmail(req.body?.email),
      code: err.code,
      response: err.response,
      message: err.message,
    });

        return res.status(502).json({
            message: "OTP could not be sent. Please try again.",
            code: "OTP_EMAIL_FAILED",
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

    const { email, password } = req.body;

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
