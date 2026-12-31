import "./config/env.js";
import http from "http";
import { Server } from "socket.io";
import app from "./app.js";
import { db } from "./connect.js";
import { initializeChatSocket } from "./socket/chatSocket.js";
import { ensureChatSchema } from "./utils/ensureChatSchema.js";
import { ensurePaymentSchema } from "./utils/ensurePaymentSchema.js";
import { ensureInvoiceSchema } from "./utils/ensureInvoiceSchema.js";
import { ensureUserSchema } from "./utils/ensureUserSchema.js";

const initializeDatabaseConnection = async () => {
  const connection = await db.promise().getConnection();
  try {
    await connection.query("SELECT 1");
    console.log("Database connected successfully");

    const [columns] = await connection.query("SHOW COLUMNS FROM `users`");
    const hasVerifiedColumn = columns.some((column) => column.Field === "is_verified");
    const idColumn = columns.find((column) => column.Field === "id");

    if (!hasVerifiedColumn) {
      await connection.query("ALTER TABLE `users` ADD COLUMN `is_verified` TINYINT(1) NOT NULL DEFAULT 0");
      console.log("Added missing is_verified column to register table");
    }

    if (!idColumn?.Extra?.includes("auto_increment")) {
      try {
        await connection.query("ALTER TABLE `register` MODIFY `id` INT NOT NULL AUTO_INCREMENT");
        console.log("Updated register.id to AUTO_INCREMENT");
      } catch (error) {
        console.error("Failed to make id auto increment:", error.message);
      }
    }
  } finally {
    connection.release();
  }
};

const start = async () => {
  try {
    const smtpHost = process.env.SMTP_HOST || "smtp.gmail.com";
    const smtpPort = Number(process.env.SMTP_PORT || 587);
    console.log("SMTP configuration", {
      configured: Boolean(process.env.SMTP_USER && (process.env.SMTP_PASS || process.env.EMAIL_PASSWORD || process.env.EMAIL_PASS)),
      resendConfigured: Boolean(process.env.RESEND_API_KEY),
      host: smtpHost,
      port: smtpPort,
      secure: process.env.SMTP_SECURE
        ? process.env.SMTP_SECURE === "true"
        : smtpPort === 465,
      fromConfigured: Boolean(process.env.SMTP_FROM),
    });
    await initializeDatabaseConnection();
    await Promise.all([ensureChatSchema(), ensurePaymentSchema(), ensureInvoiceSchema(), ensureUserSchema()]);

    const server = http.createServer(app);
    const allowedSocketOrigins = new Set([
      "http://localhost:5173",
      "https://rewear-eta-wheat.vercel.app",
      process.env.FRONTEND_URL?.replace(/\/$/, ""),
    ].filter(Boolean));
    const io = new Server(server, {
      cors: {
        origin: (origin, callback) => callback(null, !origin || allowedSocketOrigins.has(origin)),
        methods: ["GET", "POST", "PUT", "DELETE"],
        credentials: true,
      },
    });
    initializeChatSocket(io);

    const port = Number(process.env.PORT) || 8000;
    server.on("error", (error) => {
      if (error.code === "EADDRINUSE") {
        console.error(`Port ${port} is already in use. Stop the other process or set PORT to another port.`);
        process.exitCode = 1;
        return;
      }
      console.error("Server error:", error.message);
      process.exitCode = 1;
    });

    server.listen(port, () => console.log(`Server running on port ${port}`));
  } catch (error) {
    console.error("Unable to initialize server:", error.message);
    process.exitCode = 1;
  }
};

start();
