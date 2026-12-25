// ── ALL imports must come first in ES modules ──────────────────────────────
import express from "express";
import Razorpay from "razorpay";
import crypto from "crypto";
import db from "../connect.js";
import jwt from "jsonwebtoken";
import { protect } from "../middleware/authmiddleware.js";
import dotenv from "dotenv";
dotenv.config();
// ── Router & Razorpay instance ─────────────────────────────────────────────
const router = express.Router();

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,       // loaded by dotenv in index.js
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});


// ── POST /api/payment/create-order ─────────────────────────────────────────
// Creates a Razorpay order and inserts a pending payment row in DB
router.post("/create-order", protect, async (req, res) => {
  const userInfo = req.user;
  const { amount, order_id, payment_method } = req.body;

  if (!order_id || !["cod", "upi", "card", "net_banking"].includes(payment_method)) {
    return res.status(400).json({ message: "A valid order and payment method are required" });
  }

  let paymentStage = "Create Razorpay order";
  try {
    const [orders] = await db.promise().query(
      "SELECT id, p_id, amount FROM order_detail WHERE id = ? AND buyer_id = ? LIMIT 1",
      [order_id, userInfo.id]
    );
    if (!orders.length) return res.status(404).json({ message: "Order not found" });
    const order = orders[0];
    const orderAmount = Number(order.amount);
    if (!Number.isFinite(orderAmount) || orderAmount <= 0 || Number(amount) !== orderAmount) {
      return res.status(400).json({ message: "Order amount does not match the product price" });
    }

  // ── COD: just save record, no Razorpay order needed ─────────────────────────
  if (payment_method === "cod") {
      await db.promise().query(
      
        `INSERT INTO payment_transactions
           (order_id, user_id, amount, payment_method, transaction_id, status, gateway_response, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'pending', ?, NOW(), NOW())`,
        [order_id, userInfo.id, orderAmount, payment_method, null, null]
      );
      await db.promise().query(
        "UPDATE product SET status = 'sold' WHERE id = ? AND status <> 'sold'",
        [order.p_id]
      );
      return res.json({ message: "COD order saved" });
  }

  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    return res.status(503).json({ message: "Online payments are not configured on this server" });
  }

  // ── Online Payment: create Razorpay order ───────────────────────────────────
  try {
    const amountInPaise = Math.round(orderAmount * 100); // 200.00 → 20000

    if (!amountInPaise || amountInPaise <= 0) {
      return res.status(400).json({ error: "Invalid amount" });
    }

    const options = {
      amount: amountInPaise,
      currency: "INR",
      receipt: `receipt_order_${order_id}`,
    };

    const razorpayOrder = await razorpay.orders.create(options);

    paymentStage = "Save payment transaction";
    await db.promise().query(
      `INSERT INTO payment_transactions
         (order_id, user_id, amount, payment_method, transaction_id, status, gateway_response, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'pending', ?, NOW(), NOW())`,
      [
        order_id,
        userInfo.id,
        orderAmount,
        payment_method,
        razorpayOrder.id,                 // store Razorpay's order id as transaction_id for now
        JSON.stringify(razorpayOrder),     // gateway_response: raw response for debugging/audit
      ]
    );

    res.json({
      razorpay_order_id: razorpayOrder.id,
      amount: razorpayOrder.amount,      // in paise — Razorpay needs this
      currency: razorpayOrder.currency,
      key_id: process.env.RAZORPAY_KEY_ID,
    });

  } catch (error) {
    const gatewayError = error?.error || error?.response?.data?.error;
    const message = gatewayError?.description || error.message || "Payment provider request failed";
    const status = paymentStage === "Create Razorpay order" ? 502 : 500;
    console.error(`${paymentStage} failed:`, {
      statusCode: error.statusCode || error.response?.status,
      code: gatewayError?.code,
      message,
    });
    res.status(status).json({ message, stage: paymentStage, code: gatewayError?.code });
  }
  } catch (error) {
    console.error("Payment order validation error:", error.message);
    return res.status(500).json({ message: "Could not validate this order" });
  }
});

// ── POST /api/payment/verify ───────────────────────────────────────────────
// Verifies Razorpay signature and updates payment status in DB
router.post("/verify", protect, async (req, res) => {
  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    order_id,
    payment_method,
    failed,          // true if frontend is reporting a hard failure
  } = req.body;

  // Handle explicit failure from frontend (card declined etc.)
  if (failed) {
    await db.promise().query(
      `UPDATE payment_transactions SET status='failed', updated_at=NOW() WHERE order_id=? AND user_id=? AND status='pending'`,
      [order_id, req.user.id]
    );
    return res.json({ success: false });
  }

  try {
    if (!process.env.RAZORPAY_KEY_SECRET) {
      return res.status(503).json({ message: "Online payments are not configured on this server" });
    }
    const [orders] = await db.promise().query(
      `SELECT pt.transaction_id, o.p_id FROM payment_transactions pt
       JOIN order_detail o ON o.id = pt.order_id
       WHERE pt.order_id = ? AND pt.user_id = ? AND o.buyer_id = ? LIMIT 1`,
      [order_id, req.user.id, req.user.id]
    );
    if (!orders.length || orders[0].transaction_id !== razorpay_order_id) {
      return res.status(400).json({ message: "Payment order could not be matched" });
    }

    // Re-create the signature using your key_secret and compare
    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      await db.promise().query(
        `UPDATE payment_transactions SET status='failed', updated_at=NOW() WHERE order_id=?`,
        [order_id]
      );
      return res.status(400).json({ message: "Payment verification failed" });
    }

    // Fetch full payment details from Razorpay to store in gateway_response
    if (!["upi", "card", "net_banking"].includes(payment_method)) {
      return res.status(400).json({ message: "Invalid payment method" });
    }

    await db.promise().query(
      `UPDATE payment_transactions
       SET status='success',
           transaction_id=?,
           payment_method=?,
           gateway_response=?,
           updated_at=NOW()
       WHERE order_id=?`,
      [
        razorpay_payment_id,
        payment_method,
        JSON.stringify({ razorpay_order_id, razorpay_payment_id }),
        order_id,
      ]
    );

    await db.promise().query(
      "UPDATE order_detail SET payment_status = 'Completed' WHERE id = ? AND buyer_id = ?",
      [order_id, req.user.id]
    );
    await db.promise().query(
      "UPDATE product SET status = 'sold' WHERE id = ? AND status <> 'sold'",
      [orders[0].p_id]
    );

    res.json({ success: true, payment_id: razorpay_payment_id });
  } catch (error) {
    console.error("Verify error:", error.message);
    res.status(500).json({ message: error.message });
  }
});

// ── POST /api/payment/webhook ──────────────────────────────────────────────
// Razorpay calls this server-to-server for reliable status updates
router.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = req.headers["x-razorpay-signature"];

    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(req.body)           // req.body is raw Buffer here (express.raw)
      .digest("hex");

    if (signature === expectedSignature) {
      const event = JSON.parse(req.body.toString());

      if (event.event === "payment.failed") {
        await db.promise().query(
          `UPDATE payment_transactions SET status='failed', updated_at=NOW() WHERE transaction_id=?`,
          [event.payload.payment.entity.id]
        );
      }
    }

    res.json({ status: "ok" });
  }
);

export default router;
