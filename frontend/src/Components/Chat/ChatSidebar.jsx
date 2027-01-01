import { useNavigate } from "react-router-dom";
import React, { useEffect,useState } from "react";


function ChatSidebar({ selectedUser, setSelectedUser, unreadCounts, setUnreadCounts,currentUserId }) {
  const [search, setSearch] = useState("");
  const [users, setUsers] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
  const loadConversations = async () => {
    if (!currentUserId) return;

    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        `http://localhost:5000/api/chat/conversations/${currentUserId}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();
      console.log("CONVERSATION RESPONSE:", data);

      if (data.success) {
        console.log("CHAT CARDS:", data.data);
        setUsers(data.data);

        setUnreadCounts((prev) => {
          const updated = { ...prev };

          data.data.forEach((user) => {
            updated[user.userId] = user.unreadCount || 0;
          });

          return updated;
        });
        }
    } catch (error) {
      console.error("Failed to load conversations:", error);
    }
  };

  loadConversations();

  const handleNewChatMessage = () => {
  loadConversations();
};

window.addEventListener("newChatMessage", handleNewChatMessage);

return () => {
  window.removeEventListener("newChatMessage", handleNewChatMessage);
};
}, [currentUserId, setUnreadCounts]);
  

  const filteredUsers = users.filter((user) =>
    user.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <aside className="flex h-full w-full shrink-0 flex-col border-r border-gray-200 bg-white md:w-[240px]">
      <div className="flex h-[60px] items-center gap-2 border-b border-gray-200 px-4">
        <span className="text-sm text-gray-500">⌕</span>

        <input
          type="text"
          placeholder="Search chats..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full border-none bg-transparent text-[13px] outline-none placeholder:text-gray-500"
        />
      </div>

      <div className="flex flex-col">
        {filteredUsers.map((user) => (
          <div
            key={user.conversationId}
            onClick={() => {
              setSelectedUser({
                id: user.conversationId,
                conversationId: user.conversationId,
                userId: user.userId,
                name: user.name,
                image: user.image,
                productId: user.productId,
                status: "ACTIVE NEGOTIATION",
              });

              setUnreadCounts((prev) => ({
                ...prev,
                [user.userId]: 0,
              }));

              navigate(`/chat?recipient=${user.userId}&product=${user.productId}`);
            }}
            className={`flex cursor-pointer items-center gap-2 border-b border-gray-200 px-3 py-3 ${
              selectedUser.id === user.conversationId
                ? "bg-emerald-50"
                : "bg-white hover:bg-gray-50"
            }`}
          >
            <div className="relative h-10 w-10 shrink-0">

              <img
                src={user.image}
                alt={user.name}
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                  e.currentTarget.nextElementSibling.style.display = "flex";
                }}
                className="h-10 w-10 rounded-full object-cover"
                style={{ display: user.image ? "block" : "none" }}
              />

              <div
                className="h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-700"
                style={{ display: user.image ? "none" : "flex" }}
              >
                {(user.name || "U").trim().charAt(0).toUpperCase()}
              </div>

            </div>
            
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h4 className="truncate text-[13px] font-semibold text-gray-800">
                  {user.name}
                </h4>
                <div className="flex items-center gap-1">
                  {unreadCounts[user.userId] > 0 && (
                    <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-700 px-1 text-[7px] font-bold text-white">
                      {unreadCounts[user.userId]}
                    </span>
                  )}

                <span className="shrink-0 text-[7px] text-gray-500">
                  {user.time}
                </span>
              </div>
              </div>

              <p className="mt-0.5 line-clamp-2 text-[9px] leading-tight text-gray-600">
                {user.lastMessage}
              </p>
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}

export default ChatSidebar;