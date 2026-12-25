import { db } from "../connect.js";

export const ensurePaymentSchema = async () => {
  await db.promise().query(`
    CREATE TABLE IF NOT EXISTS payment_transactions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      order_id INT NULL,
      user_id INT NOT NULL,
      amount DECIMAL(10, 2) NOT NULL,
      payment_method ENUM('cod', 'upi', 'card', 'net_banking') NOT NULL,
      transaction_id VARCHAR(255) UNIQUE NULL,
      status ENUM('pending', 'success', 'failed', 'refunded') DEFAULT 'pending',
      gateway_response TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (order_id) REFERENCES order_detail(id) ON DELETE SET NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  const [columns] = await db.promise().query("SHOW COLUMNS FROM payment_transactions");
  const idColumn = columns.find((column) => column.Field === "id");
  if (idColumn && !String(idColumn.Extra).toLowerCase().includes("auto_increment")) {
    await db.promise().query(
      "ALTER TABLE payment_transactions MODIFY COLUMN id INT NOT NULL AUTO_INCREMENT"
    );
  }
};
