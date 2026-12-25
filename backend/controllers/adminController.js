import db from "../connect.js";

// Get dashboard stats
export const getDashboardStats = async (req, res) => {
  try {
    const countQuery = async (sql) => {
      try {
        const [rows] = await db.promise().query(sql);
        return rows[0]?.count ?? 0;
      } catch (error) {
        console.error("Dashboard count query failed:", error.code || error.message);
        return 0;
      }
    };

    const [
      totalUsers,
      totalProducts,
      soldProducts,
      pendingOrders,
      activeSellers,
      pendingReports,
    ] = await Promise.all([
      countQuery("SELECT COUNT(*) as count FROM users WHERE role = 'user'"),
      countQuery("SELECT COUNT(*) as count FROM product"),
      countQuery("SELECT COUNT(*) as count FROM product WHERE status = 'sold'"),
      countQuery("SELECT COUNT(*) as count FROM order_detail WHERE status = 'Pending'"),
      countQuery("SELECT COUNT(DISTINCT seller_id) as count FROM product"),
      countQuery("SELECT COUNT(*) as count FROM user_reports WHERE status = 'pending'"),
    ]);

    let revenue = 0;
    try {
      const [rows] = await db.promise().query(
        "SELECT SUM(amount) as total FROM order_detail WHERE status = 'Delivered'"
      );
      revenue = rows[0]?.total || 0;
    } catch (error) {
      console.error("Dashboard revenue query failed:", error.code || error.message);
    }

    res.json({
      totalUsers,
      totalProducts,
      soldProducts,
      pendingOrders,
      revenue,
      activeSellers,
      reports: pendingReports,
    });
  } catch (error) {
    console.error("Dashboard stats error:", error);
    res.status(500).json({ error: "Server error" });
  }
};

// Get all users
export const getAllUsers = async (req, res) => {
  try {
    const [users] = await db.promise().query(
      "SELECT id, username, email, role, created_at FROM users ORDER BY created_at DESC"
    );
    res.json({ users });
  } catch (error) {
    console.error("Get users error:", error);
    res.status(500).json({ error: "Server error" });
  }
};

// Get all products (admin)
export const getAllProducts = async (req, res) => {
  try {
    const [products] = await db.promise().query(
      `SELECT p.*, u.username as seller_name 
       FROM product p 
       JOIN users u ON p.seller_id = u.id 
       ORDER BY p.created_at DESC`
    );
    res.json({ products });
  } catch (error) {
    console.error("Get products error:", error);
    res.status(500).json({ error: "Server error" });
  }
};

// Get all orders (admin)
export const getAllOrders = async (req, res) => {
  try {
    const [orders] = await db.promise().query(
      `SELECT o.*, p.p_name, seller.username as seller_name, buyer.username as buyer_name
       FROM order_detail o
       JOIN product p ON o.p_id = p.id
       JOIN users seller ON o.seller_id = seller.id
       JOIN users buyer ON o.buyer_id = buyer.id
       ORDER BY o.created_at DESC`
    );
    res.json({ orders });
  } catch (error) {
    console.error("Get orders error:", error);
    res.status(500).json({ error: "Server error" });
  }
};

// Block/Unblock user
export const toggleUserBlock = async (req, res) => {
  try {
    const { userId } = req.params;
    const { action } = req.body; // 'block' or 'unblock'
    if (!["block", "unblock"].includes(action)) {
      return res.status(400).json({ error: "Action must be block or unblock" });
    }
    await db.promise().query(
      "UPDATE users SET is_active = ? WHERE id = ?",
      [action === "block" ? 0 : 1, userId]
    );

    res.json({ message: `User ${action}ed successfully` });
  } catch (error) {
    console.error("Toggle user block error:", error);
    res.status(500).json({ error: "Server error" });
  }
};

// Delete product (admin)
export const deleteProduct = async (req, res) => {
  try {
    const { productId } = req.params;

    await db.promise().query("DELETE FROM order_detail WHERE p_id = ?", [productId]);
    await db.promise().query("DELETE FROM product WHERE id = ?", [productId]);

    res.json({ message: "Product deleted successfully" });
  } catch (error) {
    console.error("Delete product error:", error);
    res.status(500).json({ error: "Server error" });
  }
};

// Get reports
export const getReports = async (req, res) => {
  try {
    const [reports] = await db.promise().query(
      `SELECT r.*, 
              reporter.username as reporter_name, 
              reported.username as reported_name
       FROM user_reports r
       JOIN users reporter ON r.reporter_id = reporter.id
       JOIN users reported ON r.reported_id = reported.id
       ORDER BY r.created_at DESC`
    );
    res.json({ reports });
  } catch (error) {
    console.error("Get reports error:", error);
    res.status(500).json({ error: "Server error" });
  }
};

// Update report status
export const updateReportStatus = async (req, res) => {
  try {
    const { reportId } = req.params;
    const { status, adminNotes } = req.body;

    await db.promise().query(
      "UPDATE user_reports SET status = ?, admin_notes = ? WHERE id = ?",
      [status, adminNotes, reportId]
    );

    res.json({ message: "Report updated successfully" });
  } catch (error) {
    console.error("Update report error:", error);
    res.status(500).json({ error: "Server error" });
  }
};

// Get payment transactions
export const getPaymentTransactions = async (req, res) => {
  try {
    const [transactions] = await db.promise().query(
      `SELECT pt.*, u.username, o.p_id
       FROM payment_transactions pt
       JOIN users u ON pt.user_id = u.id
       LEFT JOIN order_detail o ON pt.order_id = o.id
       ORDER BY pt.created_at DESC`
    );
    res.json({ transactions });
  } catch (error) {
    console.error("Get transactions error:", error);
    res.status(500).json({ error: "Server error" });
  }
};

// Get seller payouts
export const getSellerPayouts = async (req, res) => {
  try {
    const [payouts] = await db.promise().query(
      `SELECT sp.*, u.username as seller_name
       FROM seller_payouts sp
       JOIN users u ON sp.seller_id = u.id
       ORDER BY sp.created_at DESC`
    );
    res.json({ payouts });
  } catch (error) {
    console.error("Get payouts error:", error);
    res.status(500).json({ error: "Server error" });
  }
};