import {io} from "socket.io-client";

import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import ChatSidebar from "../../Components/Chat/ChatSidebar";
import ChatHeader from "../../Components/Chat/ChatHeader";
import MessageList from "../../Components/Chat/MessageList";
import MessageInput from "../../Components/Chat/MessageInput";
import Sidebar from "../Seller/Components/Sidebar";
import Nav from "../../Components/Nav";



// Mark conversation messages as read

const markConversationAsRead = async (conversationId, token) => {
  if (!conversationId || !token) return;

  try {
    const response = await fetch(
      `http://localhost:5000/api/chat/read/${conversationId}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();
    console.log("Messages marked as read:", data);

    if (data.success) {
      window.dispatchEvent(new Event("newChatMessage"));
    }

  } catch (error) {
    console.error("Error marking messages as read:", error);
  }
};

const socket = io("http://localhost:5000", {
  autoConnect: false,
  auth: { token: localStorage.getItem("token") },
});
function ChatPage() {
const params = new URLSearchParams(window.location.search);
const navigate = useNavigate();

// Values ​​coming from the ProductDetails page
const recipientId = params.get("recipient");
const productId = params.get("product");
const recipientName = params.get("name") || "Seller";
const recipientImage = params.get("image") || "";


// Logged-in user's real MongoDB ID
const token = localStorage.getItem("token");
let currentUserId = null;
let currentUserRole = null;

if (token) {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    currentUserId = payload.id || payload._id;
    currentUserRole = payload.role;
  } catch (error) {
    console.error("Invalid token:", error);
  }
}

console.log("CURRENT USER:", currentUserId);
console.log("RECIPIENT:", recipientId);
console.log("PRODUCT:", productId);

const [selectedUser, setSelectedUser] = useState({
  userId: recipientId,
  productId: productId,
  name: recipientName,
  image: recipientImage,
  status: "ACTIVE NEGOTIATION",
});
useEffect(() => {
  const loadSelectedUser = async () => {
    if (!currentUserId || !recipientId) return;

    try {
      const response = await fetch(
        `http://localhost:5000/api/chat/conversations/${currentUserId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (data.success) {
        const chatUser = data.data.find(
          (user) => String(user.userId) === String(recipientId)
        );

        if (chatUser) {
          setSelectedUser({
            id: chatUser.conversationId,
            userId: chatUser.userId,
            name: chatUser.name || recipientName,
            image: chatUser.image || recipientImage,
            productId: productId || chatUser.productId,
            status: "ACTIVE NEGOTIATION",
          });
        }
      }
    } catch (error) {
      console.error("Failed to load selected user:", error);
    }
  };

  loadSelectedUser();
}, [currentUserId, recipientId, productId, recipientName, recipientImage, token]);

  const selectedUserId = selectedUser.userId;
  const selectedProductId = selectedUser.productId || productId;

 
  // Report selected user - Buyer and Seller
  const handleReport = () => {
  if (!selectedUserId) {
    alert("Please select a user first.");
    return;
  }

  if (!currentUserRole || !["buyer", "seller"].includes(currentUserRole)) {
    alert("Invalid user role. Please log in again.");
    return;
  }

  const reportedUserRole =
    currentUserRole === "buyer" ? "seller" : "buyer";

  navigate(
    `/report?reportedUserId=${encodeURIComponent(selectedUserId)}&reportedUserName=${encodeURIComponent(
      selectedUser.name || ""
    )}&reporterRole=${currentUserRole}&reportedUserRole=${reportedUserRole}`
  );
};

  const [messages, setMessages] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [isTyping, setIsTyping] = useState(false);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [showChatOnMobile, setShowChatOnMobile] = useState(Boolean(recipientId));
  const handleSelectUser = (user) => {
  setSelectedUser(user);
  setShowChatOnMobile(true);
};

   // Socket.IO useEffect

   useEffect(() => {
  const handleOnlineUsers = (users) => {
    console.log("Online users:", users);
    setOnlineUsers(users);
  };

  const handleReceiveMessage = (data) => {
    console.log("Received message:", data);
    if (data.senderId !== selectedUserId){
      window.dispatchEvent(new CustomEvent("newChatMessage", { detail: data
      })
      );
      setUnreadCounts((prev) => ({
        ...prev,
        [data.senderId]: (prev[data.senderId] || 0) + 1,
      }));

      return;
    }
    
// If chat is currently open, mark incoming message as read
const conversationId =
  selectedUser.id || selectedUser.conversationId;
  console.log("READ CONVERSATION ID:", conversationId);
  console.log("READ USER ID:", selectedUserId);

if (conversationId) {
  markConversationAsRead(conversationId, token);
}
    
const newMessage = {
  id: data._id || data.id,
  sender: "other",
  text: data.message,
  message: data.message,
  messageType: data.messageType,
  fileUrl: data.fileUrl,
  fileName: data.fileName,
  isRead: data.isRead || false,
  createdAt: data.createdAt,
  time: new Date(data.createdAt || Date.now()).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    
  }),
};

setMessages((prevMessages) => {
  const alreadyExists = prevMessages.some(
    (msg) => String(msg.id) === String(newMessage.id)
  );

  if (alreadyExists) return prevMessages;

  return [...prevMessages, newMessage];
});
};



  // Typing started
  const handleTyping = (data) => {
    if (data.senderId === selectedUserId) {
      setIsTyping(true);
    }
  };

  // Typing stopped
  const handleStopTyping = (data) => {
    if (data.senderId === selectedUserId) {
      setIsTyping(false);
    }
  };

  // Listener first
  socket.on("onlineUsers", handleOnlineUsers);
  socket.on("receiveMessage", handleReceiveMessage);
  // Handle deleted messages
  const handleMessageDeleted = (data) => {
    if (
      String(data.conversationId) !==
      String(selectedUser.id || selectedUser.conversationId)
    ) {
      return;
    }

    setMessages((prevMessages) =>
      prevMessages.filter(
        (msg) => String(msg.id) !== String(data.messageId)
      )
    );
  };

  socket.on("messageDeleted", handleMessageDeleted);
    const handleMessagesSeen = (data) => {
    if (
      String(data.conversationId) !==
      String(selectedUser.id || selectedUser.conversationId)
    ) {
      return;
    }

    setMessages((prevMessages) =>
      prevMessages.map((msg) => ({
        ...msg,
        isRead: msg.sender === "me" ? true : msg.isRead,
      }))
    );
  };

  socket.on("messagesSeen", handleMessagesSeen);
  socket.on("typing", handleTyping);
  socket.on("stopTyping", handleStopTyping);

  // Then join room
if (!socket.connected) {
  socket.connect();
}

  return () => {
    
    socket.off("onlineUsers", handleOnlineUsers);
    socket.off("receiveMessage", handleReceiveMessage);
    socket.off("typing", handleTyping);
    socket.off("stopTyping", handleStopTyping);
    socket.off("messagesSeen", handleMessagesSeen);
    socket.off("messageDeleted", handleMessageDeleted);

  };
}, [currentUserId, selectedUserId,selectedUser.id, selectedUser.conversationId,token]);
    

  // Load messages from backend
  useEffect(() => {
    const loadMessages = async () => {
      try {
        console.log("Loading messages...");

        if (!currentUserId || !selectedUserId) {
          console.log("Waiting for valid user IDs...");
          setMessages([]);
          return;
        }

        const response = await fetch(
          `http://localhost:5000/api/chat/${currentUserId}/${selectedUserId}?productId=${selectedProductId || ""}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        console.log("Backend response:", data);

        if (data.success) {
          const formattedMessages = data.data.map((msg) => ({
          id: msg._id,
          sender: msg.senderId === currentUserId ? "me" : "other",
          text: msg.message,
          message: msg.message,
          messageType: msg.messageType,
          fileUrl: msg.fileUrl,
          fileName: msg.fileName,
          isRead: msg.isRead,
          createdAt: msg.createdAt,
          time: new Date(msg.createdAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        }));

          console.log("Formatted messages:", formattedMessages);

          setMessages(formattedMessages);
        }
      } catch (error) {
        console.error("Error loading messages:", error);
      }
    };

    loadMessages();
  }, [selectedUserId, selectedProductId, currentUserId, token]);

  // Automatically mark messages as read when chat opens
  useEffect(() => {
    const conversationId =
      selectedUser.id || selectedUser.conversationId;

    if (!conversationId || !selectedUserId) return;

    markConversationAsRead(conversationId, token);

    setUnreadCounts((prev) => ({
      ...prev,
      [selectedUserId]: 0,
    }));

  }, [selectedUser.id, selectedUser.conversationId, selectedUserId, token]);

  // Send message
  const sendMessage = async (message, selectedFile) => {
    try {
      const formData = new FormData();

      formData.append("receiverId", selectedUserId);
      formData.append("message", message);
      formData.append("productId", selectedProductId || "");

      if (selectedFile) {
        formData.append("file", selectedFile);
      }

      const response = await fetch(
        "http://localhost:5000/api/chat/send",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
           }
          );

      const data = await response.json();

      console.log("Send response:", data);

      if (data.success) {
        const savedMessage = data.data;

        const newMessage = {
          id: savedMessage._id,
          sender: "me",
          text: savedMessage.message,
          message: savedMessage.message,
          messageType: savedMessage.messageType,
          fileUrl: savedMessage.fileUrl,
          fileName: savedMessage.fileName,
          isRead: savedMessage.isRead,
          createdAt: savedMessage.createdAt,
          time: new Date(savedMessage.createdAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };

       
        setMessages((prevMessages) => {
          const alreadyExists = prevMessages.some(
            (msg) => String(msg.id) === String(newMessage.id)
          );

          if (alreadyExists) return prevMessages;

          return [...prevMessages, newMessage];
        });

        

      }
    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

    // Delete Message
  const deleteMessage = async (messageId, deleteType) => {
    try {
      const response = await fetch(
        `http://localhost:5000/api/chat/message/${messageId}`,
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ deleteType }),
        }
      );

      const data = await response.json();

      if (data.success) {
        if (deleteType === "me" || deleteType === "everyone") {
          setMessages((prevMessages) =>
            prevMessages.filter(
              (msg) => String(msg.id) !== String(messageId)
            )
          );
        }
      } else {
        alert(data.message || "Failed to delete message");
      }
    } catch (error) {
      console.error("Delete message error:", error);
      alert("Failed to delete message");
    }
  };

 return (
  <div className="flex h-dvh w-full overflow-hidden bg-white">

    {/* MAIN SELLER SIDEBAR - SELLER ONLY */}
    {currentUserRole === "seller" && (
      <Sidebar
        unreadCount={Object.values(unreadCounts).reduce(
          (total, count) => total + Number(count || 0),
          0
        )}
      />
    )}

    
          {/* CHAT MAIN CONTENT */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">

        {/* BUYER NAVIGATION BAR ONLY */}
        {currentUserRole === "buyer" && <Nav />}

        <div className="flex min-h-0 flex-1 w-full overflow-hidden">

        {/* CHAT CONVERSATION LIST */}
        {(currentUserRole === "seller" ||
          currentUserRole === "buyer") && (
            <div
              className={`${
                showChatOnMobile ? "hidden md:flex" : "flex w-full md:w-auto"
              } h-full shrink-0`}
            >

          <ChatSidebar
            selectedUser={selectedUser}
            setSelectedUser={handleSelectUser}
            unreadCounts={unreadCounts}
            setUnreadCounts={setUnreadCounts}
            currentUserId={currentUserId}
          />
            </div>
        )}

        {/* CHAT WINDOW */}
        <div
          className={`${
            showChatOnMobile ? "flex" : "hidden md:flex"
            } min-w-0 flex-1 flex-col`}
        >
            <button
              type="button"
              onClick={() => setShowChatOnMobile(false)}
              className="md:hidden flex items-center gap-2 border-b border-gray-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700"
            >
              ← Back to Chats
            </button>


          <ChatHeader
            user={selectedUser}
            isOnline={onlineUsers.includes(selectedUserId)}
            onReport={handleReport}
            showReport={true}
          />

          <MessageList
            messages={messages}
            isTyping={isTyping}
            typingUser={selectedUser.name}
            onDeleteMessage={deleteMessage}
          />

          <MessageInput
            sendMessage={sendMessage}
            onTyping={() => {
              socket.emit("typing", {
                senderId: currentUserId,
                receiverId: selectedUserId,
              });
            }}
            onStopTyping={() => {
              socket.emit("stopTyping", {
                senderId: currentUserId,
                receiverId: selectedUserId,
              });
            }}
          />

        </div>
      </div>
    </div>
  </div>
);
}

export default ChatPage;