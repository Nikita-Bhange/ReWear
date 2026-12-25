import express from "express";
import { createChat, getMessages, getMyChats, deleteChat } from "../controllers/chatController.js";
import { protect } from "../middleware/authmiddleware.js";

const router = express.Router();

router.use(protect);
router.post("/create", createChat);
router.get("/my-chats", getMyChats);
router.delete("/:chatId", deleteChat);
router.get("/:chatId/messages", getMessages);

export default router;
