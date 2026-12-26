
import "./config/env.js";
import mysql from "mysql2";

export const db = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || "secondhandstoredb",
    waitForConnections: true,
     ssl: process.env.DB_HOST
        ? { minVersion: "TLSv1.2" }
        : undefined,
});

export default db;
