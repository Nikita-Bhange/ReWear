import express from "express"
import cors from 'cors'
import dotenv from 'dotenv'
import { fileURLToPath } from "url";
import {db} from "./connect.js"
import { initializeChatSocket } from "./socket/chatSocket.js";
import http from "http";
import { Server } from "socket.io";
import authRoutes from "./routes/authRoute.js";
import cartRoutes from "./routes/cartRoutes.js";
import postRoutes from "./routes/postRoutes.js"
import productRoutes from "./routes/productRoutes.js"
import orderRoutes from "./routes/orderRoutes.js"
import categoryRoutes from "./routes/categoryRoutes.js"
import adminRoutes from "./routes/adminRoutes.js"
import paymentRoutes from "./routes/payment.js"
import cookieParser from "cookie-parser";
import profileRoute from "./routes/profileRoute.js";
import chatRoutes from "./routes/chatRoutes.js";
import { ensureChatSchema } from "./utils/ensureChatSchema.js";
import { ensurePaymentSchema } from "./utils/ensurePaymentSchema.js";
import { ensureInvoiceSchema } from "./utils/ensureInvoiceSchema.js";
import { ensureUserSchema } from "./utils/ensureUserSchema.js";

// Load .env relative to this backend entry point, even when npm/node is
// launched from the repository root.
dotenv.config({ path: fileURLToPath(new URL(".env", import.meta.url)) });

const app = express()
app.use(express.json())
app.use(cookieParser())

const server = http.createServer(app);


const io = new Server(server, {
    cors: {
        origin: "http://localhost:5173",
        methods: ["GET", "POST","PUT","DELETE"],
        credentials: true
    }
});

// Register the Socket.IO chat event handlers on the same HTTP server that
// listens on port 8000. Without this, clients can connect to Socket.IO but
// `join_chat` and `send_message` have no backend listeners.
initializeChatSocket(io);

app.use(cors({
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
}))
 app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static("uploads"));


// app.use('/user', userRoutes);
app.use("/api/auth", authRoutes);

app.use("/api/profile", profileRoute);
app.use('/api/category', categoryRoutes);
app.use('/api/cart',cartRoutes)
app.use('/api/post',postRoutes)
app.use('/api/product',productRoutes)
app.use('/api/order',orderRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/payment', paymentRoutes)
app.use("/api/chat", chatRoutes);
// app.use("/api/order", historyRoutes)


app.get('/', (req, res) => {
    res.send('Server is alive!');
});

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

Promise.all([ensureChatSchema(), ensurePaymentSchema(), ensureInvoiceSchema(), ensureUserSchema()])
    .then(() => server.listen(port, () => console.log(`Server running on port ${port}`)))
    .catch((error) => {
        console.error("Unable to initialize server schema:", error.message);
        process.exitCode = 1;
    });
// app.listen(8000, () => console.log("Server running on port 8000"));

