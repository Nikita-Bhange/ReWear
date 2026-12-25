import db from "../connect.js";
import jwt from "jsonwebtoken";

// Generate invoice number
const generateInvoiceNumber = () => {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 10000);
    return `INV-${timestamp}-${random}`;
};

// Create invoice
export const createInvoice = async (req, res) => {
    try {
        const token = req.cookies?.token || req.headers.authorization?.replace("Bearer ", "");
        
        if (!token) {
            return res.status(401).json({ error: "Not logged in!" });
        }

        const userInfo = jwt.verify(token, process.env.JWT_SECRET);

        const orderId = Number(req.body?.order_id);
        if (!Number.isInteger(orderId) || orderId < 1) {
            return res.status(400).json({ error: "A valid order_id is required" });
        }

        // Read invoice details from the saved order and account so missing or
        // stale frontend fields do not cause the required invoice columns to fail.
        const [orders] = await db.promise().query(
            `SELECT u.username AS buyer_name, u.email AS buyer_email,
                    p.p_name AS product_name, o.amount, o.payment_method,
                    CONCAT_WS(', ', NULLIF(pr.address, ''), NULLIF(pr.city, ''),
                      NULLIF(pr.state, ''), NULLIF(pr.pincode, '')) AS buyer_address
             FROM order_detail o
             JOIN users u ON u.id = o.buyer_id
             JOIN product p ON p.id = o.p_id
             LEFT JOIN profiles pr ON pr.userid = u.id
             WHERE o.id = ? AND o.buyer_id = ? LIMIT 1`,
            [orderId, userInfo.id]
        );
        if (!orders.length) {
            return res.status(404).json({ error: "Order not found" });
        }
        const order = orders[0];
        const buyerAddress = order.buyer_address || "Not provided";

        const invoiceNumber = generateInvoiceNumber();

        const q = `INSERT INTO invoice 
            (order_id, invoice_number, buyer_name, buyer_email, buyer_address, product_name, amount, payment_method, invoice_date) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURDATE())`;

        const [result] = await db.promise().query(q, [
            orderId,
            invoiceNumber,
            order.buyer_name,
            order.buyer_email,
            buyerAddress,
            order.product_name,
            order.amount,
            order.payment_method || "cod"
        ]);
        return res.status(201).json({
            message: "Invoice created successfully",
            invoiceId: result.insertId,
            invoiceNumber,
        });
    } catch (error) {
        console.error("Server Error:", error);
        if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
            return res.status(401).json({ error: "Invalid or expired token" });
        }
        res.status(500).json({ error: "Server error" });
    }
};

// Get invoice by order ID
export const getInvoice = async (req, res) => {
    try {
        const { orderId } = req.params;

        const q = "SELECT * FROM invoice WHERE order_id = ?";
        db.query(q, [orderId], (err, result) => {
            if (err) {
                console.error("Database Error:", err);
                return res.status(500).json({ error: "Database error" });
            }
            if (result.length === 0) {
                return res.status(404).json({ error: "Invoice not found" });
            }
            res.status(200).json({ invoice: result[0] });
        });
    } catch (error) {
        console.error("Server Error:", error);
        res.status(500).json({ error: "Server error" });
    }
};

// Get all invoices for a user
export const getUserInvoices = async (req, res) => {
    try {
        const token = req.cookies?.token || req.headers.authorization?.replace("Bearer ", "");
        
        if (!token) {
            return res.status(401).json({ error: "Not logged in!" });
        }

        const userInfo = jwt.verify(token, process.env.JWT_SECRET);

        const q = `SELECT i.* FROM invoice i 
            JOIN order_detail o ON i.order_id = o.id 
            WHERE o.buyer_id = ? OR o.seller_id = ?
            ORDER BY i.created_at DESC`;

        db.query(q, [userInfo.id, userInfo.id], (err, result) => {
            if (err) {
                console.error("Database Error:", err);
                return res.status(500).json({ error: "Database error" });
            }
            res.status(200).json({ invoices: result });
        });
    } catch (error) {
        console.error("Server Error:", error);
        if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
            return res.status(401).json({ error: "Invalid or expired token" });
        }
        res.status(500).json({ error: "Server error" });
    }
};
