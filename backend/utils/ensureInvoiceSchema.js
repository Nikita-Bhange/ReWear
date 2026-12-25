import { db } from "../connect.js";

export const ensureInvoiceSchema = async () => {
  await db.promise().query(`
    CREATE TABLE IF NOT EXISTS invoice (
      id INT AUTO_INCREMENT PRIMARY KEY,
      order_id INT NOT NULL,
      invoice_number VARCHAR(50) NOT NULL UNIQUE,
      buyer_name VARCHAR(100) NOT NULL,
      buyer_email VARCHAR(255) NOT NULL,
      buyer_address VARCHAR(500) NOT NULL,
      product_name VARCHAR(255) NOT NULL,
      amount DECIMAL(10, 2) NOT NULL,
      payment_method VARCHAR(50) NOT NULL,
      invoice_date DATE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (order_id) REFERENCES order_detail(id) ON DELETE CASCADE
    )
  `);
};
