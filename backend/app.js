import "./config/env.js";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "path";
import { fileURLToPath } from "url";
import authRoutes from "./routes/authRoute.js";
import cartRoutes from "./routes/cartRoutes.js";
import postRoutes from "./routes/postRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import paymentRoutes from "./routes/payment.js";
import profileRoute from "./routes/profileRoute.js";
import chatRoutes from "./routes/chatRoutes.js";

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(cors({
  origin: (origin, callback) => {
    const allowedOrigins = new Set([
      "http://localhost:5173",
      "https://rewear-eta-wheat.vercel.app",
      process.env.FRONTEND_URL?.replace(/\/$/, ""),
    ].filter(Boolean));
    callback(null, !origin || allowedOrigins.has(origin));
  },
  methods: ["GET", "POST", "PUT", "DELETE"],
  credentials: true,
}));
app.use(express.urlencoded({ extended: true }));

const backendDir = path.dirname(fileURLToPath(import.meta.url));
app.use("/uploads", express.static(path.join(backendDir, "uploads")));

app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoute);
app.use("/api/category", categoryRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/post", postRoutes);
app.use("/api/product", productRoutes);
app.use("/api/order", orderRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/chat", chatRoutes);

app.get("/", (req, res) => {
  res.send("Server is alive!");
});

export { app };
export default app;
