
import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { io } from "socket.io-client";
import "../styles/client.css";

const SOCKET_URL = `${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}`;

const ChatBox = ({ onClose, otherUsername, productName, chatId, currentUserId }) => {
console.log("CHAT PROPS:", {
  chatId,
  currentUserId,
  otherUsername,
});
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);

 



  const socketRef = useRef(null);
const messagesEndRef = useRef(null);

useEffect(() => {
  if (!chatId || !currentUserId) return;

  let ignore = false;

  // Create the socket immediately — no waiting on async work
  const socket = io(SOCKET_URL, {
    transports: ["websocket"],
    withCredentials: true,
  });
  socketRef.current = socket;

  socket.on("connect", () => {
    console.log("Socket connected:", socket.id);
    socket.emit("join_chat", { chatId });
  });

  socket.on("receive_message", (newMessage) => {
    if (ignore) return;
    const formattedMessage = {
      id: newMessage.id || Date.now(),
      sender: Number(newMessage.sender_id) === Number(currentUserId) ? "me" : "other",
      text: newMessage.message,
      time: new Date(newMessage.created_at || Date.now()).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    setMessages((prev) =>
      prev.some((m) => m.id === formattedMessage.id) ? prev : [...prev, formattedMessage]
    );
  });

  socket.on("connect_error", (err) => console.error("Socket connection error:", err));
  socket.on("disconnect", () => console.log("Socket disconnected"));

  // Fetch chat history independently — doesn't block/delay the socket
  (async () => {
    try {
      const response = await axios.get(`${SOCKET_URL}/api/chat/${chatId}/messages`, {
        withCredentials: true,
      });
      if (ignore) return;
      const dbMessages = response.data.messages || [];
      const formattedHistory = dbMessages.map((msg) => ({
          id: msg.id,
          sender: Number(msg.sender_id) === Number(currentUserId) ? "me" : "other",
          text: msg.message,
          time: new Date(msg.created_at).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        }));

      // Do not replace a message received through Socket.IO while this
      // history request was still in flight.
      setMessages((currentMessages) => {
        const messagesById = new Map(
          [...currentMessages, ...formattedHistory].map((item) => [item.id, item])
        );
        return [...messagesById.values()];
      });
    } catch (err) {
      console.error("Error fetching chat history:", err);
    }
  })();

  return () => {
    ignore = true;
    socket.emit("leave_chat", { chatId });
    socket.off(); // remove all listeners on this exact socket
    socket.disconnect();
    if (socketRef.current === socket) socketRef.current = null;
  };
}, [chatId, currentUserId]);
//auto scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

 
  const handleSendMessage = () => {
    if (!message.trim()) return;

    const socket = socketRef.current;

    if (!socket) {
        console.error(" Socket instance does not exist");
        return;
    }

    if (!socket.connected) {
        console.error(" Socket is not connected");
        return;
    }

    if (!chatId || !currentUserId) {
        console.error(" Chat ID or current user ID is missing");
        return;
    }
    console.log("Emitting chat message for chat:", chatId);

    socket.emit("send_message", {
        chatId: chatId,
        message: message.trim(),
    });

    setMessage("");
};

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
   <div className="rewear-chat-overlay">

      {/* Chat Window */}
      <div className="rewear-chat-window">
        <div className="rewear-chat-header">

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center">

              <svg
                className="w-5 h-5"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
              </svg>

            </div>

            <div>

              <h2 className="font-semibold text-sm">
                Chat with {otherUsername || "User"}
              </h2>

              <p className="text-xs text-white/70">
                Conversation
              </p>

            </div>

          </div>

          {/* Close */}

          <button
            onClick={onClose}
            className="rewear-chat-close"
          >

            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >

              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 6l12 12M18 6L6 18"
              />

            </svg>

          </button>

        </div>

        <div className="rewear-chat-context">

          <span>Chat about</span>

          <strong>
            {productName || "Product"}
          </strong>

        </div>

        {/* ================= MESSAGES ================= */}

        <div className="rewear-chat-messages">

          {/* Date */}

          <div className="flex justify-center">

            <span className="text-[11px] text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
              Today
            </span>

          </div>

          {/* Messages */}

          {messages.map((msg) => (

            <div
              key={msg.id}
              className={`rewear-message-row ${msg.sender === "me" ? "rewear-message-row--me" : "rewear-message-row--other"}`}
            >

              <div className="rewear-message">

                <p className="wrap-break-words">
                  {msg.text}
                </p>

                <div
                  className={`
                    text-[10px] mt-1
                    ${
                      msg.sender === "me"
                        ? "text-right text-slate-500"
                        : "text-left text-slate-400"
                    }
                  `}
                >
                  {msg.time}
                </div>

              </div>

            </div>

          ))}

          {/* Scroll target */}

          <div ref={messagesEndRef} />

        </div>

        {/* ================= INPUT ================= */}

        <div className="rewear-chat-composer">

          <div className="flex items-end gap-2">

            {/* Message textarea */}

            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              placeholder="Type a message..."
              className="
                rewear-chat-textarea
              "
            />

            {/* Send */}

            <button
              onClick={handleSendMessage}
            disabled={!message.trim() || !socketRef.current?.connected}
              className="
                rewear-chat-send
              "
            >

              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >

                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M22 2L11 13"
                />

                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M22 2L15 22L11 13L2 9L22 2Z"
                />

              </svg>

            </button>

          </div>

          <p className="text-[10px] text-slate-400 text-center mt-2">
            Press Enter to send
          </p>

        </div>

      </div>
    </div>
  );
};

export default ChatBox;

