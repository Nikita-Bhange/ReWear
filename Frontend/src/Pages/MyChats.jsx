import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { Clock3, Inbox, MessageCircle, Send, Tag, Trash2 } from "lucide-react";
import Navbar from "../Components/Navbar.jsx";

const getInitials = (name = "User") => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

const formatChatTime = (value) => {
  if (!value) return "New conversation";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString([], { month: "short", day: "numeric" });
};

const MyChats = () => {
  const [chats, setChats] = useState([]);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [deletingChatId, setDeletingChatId] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem("token");
    axios.get(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/chat/my-chats`, {
      withCredentials: true,
      headers: token && token !== "undefined" ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((response) => setChats(response.data.chats || []))
      .catch((err) => setError(err.response?.data?.message || "Could not load chats"))
      .finally(() => setIsLoading(false));
  }, []);

  const handleDeleteChat = async (event, chat) => {
    event.stopPropagation();
    if (!window.confirm(`Permanently delete the conversation about “${chat.productName || "this product"}” and its messages for both participants?`)) return;

    setDeletingChatId(chat.chatId);
    try {
      const token = localStorage.getItem("token");
      await axios.delete(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/chat/${chat.chatId}`, {
        withCredentials: true,
        headers: token && token !== "undefined" ? { Authorization: `Bearer ${token}` } : {},
      });
      setChats((current) => current.filter((item) => Number(item.chatId) !== Number(chat.chatId)));
    } catch (err) {
      alert(err.response?.data?.message || "Could not delete this conversation. Please try again.");
    } finally {
      setDeletingChatId(null);
    }
  };

  const filteredChats = chats;

  return (
    <>
      <Navbar />
      <main className="rewear-chats-page min-h-screen px-4 pb-14 pt-28 sm:px-6 lg:px-8">
        <section className="rewear-chats-container mx-auto max-w-6xl">
          <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3 sm:items-center">

              <div>
                <div className="rewear-chats-eyebrow mb-1 flex items-center gap-2"><MessageCircle className="h-4 w-4" /><span className="text-xs font-bold uppercase tracking-[0.18em]">ReWear messages</span></div>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900">My Chats</h1>
                <p className="mt-1 text-sm text-slate-500">Keep every buyer and seller conversation in one place.</p>
              </div>
            </div>
          </div>

          <div className="rewear-chats-filter mb-6 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold">
            <MessageCircle className="h-4 w-4" /> All chats
            {chats.length > 0 && <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">{chats.length}</span>}
          </div>

          {error ? <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{error}</div>
            : isLoading ? <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white" />)}</div>
            : filteredChats.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {filteredChats.map((chat) => (
                  <div key={chat.chatId} role="button" tabIndex={0} onClick={() => navigate(`/chat/${chat.chatId}`)} onKeyDown={(event) => { if (event.target !== event.currentTarget) return; if (event.key === "Enter" || event.key === " ") { event.preventDefault(); navigate(`/chat/${chat.chatId}`); } }} className="rewear-chat-card group relative min-h-56 cursor-pointer overflow-hidden rounded-2xl p-5 text-left">
                    <div className="absolute right-4 top-4 flex items-center gap-2">
                      <span className="rewear-chat-conversation rounded-full px-2.5 py-1 text-xs font-semibold">Conversation</span>
                      <button type="button" aria-label={`Delete conversation about ${chat.productName || "product"}`} title="Delete conversation" disabled={deletingChatId === chat.chatId} onClick={(event) => handleDeleteChat(event, chat)} className="grid h-8 w-8 place-items-center rounded-full border border-red-100 bg-white text-red-500 transition hover:bg-red-50 disabled:cursor-wait disabled:opacity-50">
                        {deletingChatId === chat.chatId ? <span className="text-xs">…</span> : <Trash2 className="h-4 w-4" />}
                      </button>
                    </div>
                    <div className="mb-5 flex items-start gap-3 pr-24">
                      <div className="rewear-chat-avatar grid h-12 w-12 shrink-0 place-items-center rounded-full text-sm font-bold">{getInitials(chat.otherUsername)}</div>
                      <div className="min-w-0"><p className="truncate font-semibold text-slate-900">{chat.otherUsername || "User"}</p><p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500"><Clock3 className="h-3.5 w-3.5" />{formatChatTime(chat.lastMessageTime)}</p></div>
                    </div>
                    <div className="rewear-chat-product mb-4 flex items-center gap-3 rounded-xl p-3">
                      <div className="rewear-chat-product-icon grid h-10 w-10 shrink-0 place-items-center rounded-lg shadow-sm"><Tag className="h-4 w-4" /></div>
                      <div className="min-w-0"><p className="text-xs font-medium text-slate-500">Chat about</p><p className="truncate text-sm font-semibold text-slate-800">{chat.productName || "Product"}</p></div>
                    </div>
                    <div className="flex items-end gap-3"><p className="line-clamp-2 flex-1 text-sm leading-5 text-slate-500">{chat.lastMessage || "No messages yet — say hello to start the conversation."}</p><span className="rewear-chat-send grid h-9 w-9 shrink-0 place-items-center rounded-full"><Send className="h-4 w-4" /></span></div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 text-center">
                <div className="rewear-chats-empty-icon mb-5 grid h-16 w-16 place-items-center rounded-2xl"><Inbox className="h-8 w-8" /></div>
                <h2 className="text-xl font-bold text-slate-900">No conversations yet</h2>
                <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">When you message a buyer or seller, that conversation will appear here.</p>
              </div>
            )}
        </section>
      </main>
    </>
  );
};

export default MyChats;
