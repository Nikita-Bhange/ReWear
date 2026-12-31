import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "crypto";
import { db } from "../connect.js";
import { generateToken } from "../utils/generateToken.js";
import { getCookieOptions } from "../utils/cookieOptions.js";

const normalizeEmail = (email = "") => String(email).trim().toLowerCase();
const normalizeName = (value = "") => String(value).trim();
const passwordIsValid = (password) =>
  typeof password === "string" &&
  password.length >= 8 &&
  /[A-Z]/.test(password) &&
  /[0-9]/.test(password);

const makeResetToken = () => {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: createHash("sha256").update(token).digest("hex"),
  };
};

export const login = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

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
    if (!(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Invalid credentials" });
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
  } catch (error) {
    console.error("Login failed", error.code || error.message);
    return res.status(500).json({ message: "Login could not be completed" });
  }
};

export const register = async (req, res) => {
  try {
    const username = normalizeName(req.body?.username);
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    if (username.length < 2 || !email || !passwordIsValid(password)) {
      return res.status(400).json({
        message: "Provide a name, valid email, and password with at least 8 characters, one uppercase letter, and one number.",
      });
    }

    const [existing] = await db.promise().query(
      "SELECT id FROM users WHERE email = ? LIMIT 1",
      [email]
    );
    if (existing.length) {
      return res.status(409).json({
        message: "This email is already registered. Please sign in instead.",
        code: "EMAIL_ALREADY_REGISTERED",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const [result] = await db.promise().query(
      "INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, 'user')",
      [username, email, hashedPassword]
    );
    return res.status(201).json({
      message: "Account created. Please sign in.",
      user: { id: result.insertId, username, email, role: "user" },
    });
  } catch (error) {
    console.error("Registration failed", error.code || error.message);
    return res.status(500).json({ message: "Registration could not be completed." });
  }
};

export const logout = (req, res) => {
  res.clearCookie("token", { ...getCookieOptions() }).json({ message: "Logged out" });
};

export const requestPasswordReset = async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!email) return res.status(400).json({ message: "Email is required" });

  try {
    const [users] = await db.promise().query(
      "SELECT id FROM users WHERE email = ? LIMIT 1",
      [email]
    );
    if (users.length) {
      const [recentRequests] = await db.promise().query(
        `SELECT id FROM password_reset_requests
         WHERE user_id = ? AND requested_at > DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 15 MINUTE)
         LIMIT 1`,
        [users[0].id]
      );
      if (!recentRequests.length) {
        await db.promise().query(
          "INSERT INTO password_reset_requests (user_id) VALUES (?)",
          [users[0].id]
        );
      }
    }
    return res.status(202).json({
      message: "If the account is eligible, ReWear support can verify the request and provide a secure reset link.",
    });
  } catch (error) {
    console.error("Password reset request failed", error.code || error.message);
    return res.status(500).json({ message: "Password reset request could not be recorded." });
  }
};

export const listPasswordResetRequests = async (_req, res) => {
  try {
    const [requests] = await db.promise().query(
      `SELECT r.id, u.email, r.requested_at
       FROM password_reset_requests r
       JOIN users u ON u.id = r.user_id
       WHERE r.status = 'pending'
         AND r.requested_at > DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 7 DAY)
       ORDER BY r.requested_at ASC`
    );
    return res.json({ requests });
  } catch (error) {
    console.error("Password reset request lookup failed", error.code || error.message);
    return res.status(500).json({ message: "Password reset requests could not be loaded." });
  }
};

export const issuePasswordResetLink = async (req, res) => {
  const requestId = Number(req.params.requestId);
  if (!Number.isSafeInteger(requestId) || requestId < 1) {
    return res.status(400).json({ message: "Invalid password reset request" });
  }

  let resetUrl;
  try {
    const frontendUrl = process.env.FRONTEND_URL?.trim();
    if (!frontendUrl) throw new Error("FRONTEND_URL is not configured");
    resetUrl = new URL("/reset-password", frontendUrl);
    if (!["http:", "https:"].includes(resetUrl.protocol)) {
      throw new Error("FRONTEND_URL must use HTTP or HTTPS");
    }
    const origin = req.get("origin");
    if (origin && origin !== new URL(frontendUrl).origin) {
      return res.status(403).json({ message: "Reset links can only be issued from the ReWear frontend." });
    }
  } catch {
    return res.status(500).json({ message: "Password reset link configuration is unavailable." });
  }

  const connection = await db.promise().getConnection();
  try {
    await connection.beginTransaction();
    const [requests] = await connection.query(
      `SELECT r.id, r.user_id
       FROM password_reset_requests r
       WHERE r.id = ? AND r.status = 'pending'
         AND r.requested_at > DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 7 DAY)
       FOR UPDATE`,
      [requestId]
    );
    if (!requests.length) {
      await connection.rollback();
      return res.status(404).json({ message: "Pending password reset request not found." });
    }

    const { token, tokenHash } = makeResetToken();
    await connection.query(
      `UPDATE password_reset_tokens
       SET used_at = CURRENT_TIMESTAMP
       WHERE user_id = ? AND used_at IS NULL`,
      [requests[0].user_id]
    );
    await connection.query(
      `INSERT INTO password_reset_tokens (user_id, request_id, token_hash, expires_at)
       VALUES (?, ?, ?, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 30 MINUTE))`,
      [requests[0].user_id, requestId, tokenHash]
    );
    await connection.query(
      "UPDATE password_reset_requests SET status = 'link_issued' WHERE id = ?",
      [requestId]
    );
    await connection.commit();

    resetUrl.hash = new URLSearchParams({ token }).toString();
    return res.json({
      message: "Verify the requester through a trusted channel before sharing this link.",
      resetLink: resetUrl.toString(),
      expiresInMinutes: 30,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Password reset link issuance failed", error.code || error.message);
    return res.status(500).json({ message: "Password reset link could not be issued." });
  } finally {
    connection.release();
  }
};

export const resetPassword = async (req, res) => {
  const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
  const password = req.body?.password;
  if (!token || !passwordIsValid(password)) {
    return res.status(400).json({
      message: "A valid reset link and password with at least 8 characters, one uppercase letter, and one number are required.",
    });
  }

  const tokenHash = createHash("sha256").update(token).digest("hex");
  const connection = await db.promise().getConnection();
  try {
    await connection.beginTransaction();
    const [tokens] = await connection.query(
      `SELECT id, user_id
       FROM password_reset_tokens
       WHERE token_hash = ? AND used_at IS NULL AND expires_at > CURRENT_TIMESTAMP
       FOR UPDATE`,
      [tokenHash]
    );
    if (!tokens.length) {
      await connection.rollback();
      return res.status(400).json({ message: "This password reset link is invalid, expired, or already used." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await connection.query("UPDATE users SET password = ? WHERE id = ?", [
      passwordHash,
      tokens[0].user_id,
    ]);
    await connection.query(
      "UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE id = ?",
      [tokens[0].id]
    );
    await connection.commit();
    return res.json({ message: "Password updated. Please sign in with your new password." });
  } catch (error) {
    await connection.rollback();
    console.error("Password reset failed", error.code || error.message);
    return res.status(500).json({ message: "Password could not be reset." });
  } finally {
    connection.release();
  }
};
