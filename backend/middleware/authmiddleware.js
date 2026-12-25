import jwt from "jsonwebtoken";
import { db } from "../connect.js";

export const adminOnly = (req, res, next) => {
  if (req.user.role !== "admin")
    return res.status(403).json({ message: "Admin only" });

  next();
};

export const protect = async (req, res, next) => {
  const authorization = req.headers.authorization;
  const token = req.cookies?.token || (authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : null);

  if (!token)
    return res.status(401).json({
      message: "Not authenticated",
    });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const [users] = await db.promise().query(
      "SELECT id, role, is_active FROM users WHERE id = ? LIMIT 1",
      [decoded.id]
    );

    if (!users.length) {
      return res.status(401).json({ message: "Account not found" });
    }
    if (users[0].is_active !== null && users[0].is_active !== undefined && Number(users[0].is_active) === 0) {
      return res.status(403).json({ message: "Account is blocked" });
    }

    req.user = {
      id: users[0].id,
      role: users[0].role,
    };
    next();
  } catch (error) {
    if (error?.code?.startsWith("ER_") || error?.code === "ECONNREFUSED") {
      return res.status(500).json({ message: "Authentication database unavailable" });
    }
    res.clearCookie("token", {
      path: "/",
      httpOnly: true,
      secure: false,
      sameSite: "lax",
    });

    res.status(401).json({
      message: "Invalid token",
    });
  }
};
