import React,{useEffect, useRef,useState } from "react";

function MessageList({ messages,isTyping,typingUser,onDeleteMessage }) {
  const messagesEndRef = useRef(null);
  const [activeMenu, setActiveMenu] = useState(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "auto",block:"end", });
  }, [messages, isTyping]);

  return (
    <div
        onClick={() => setActiveMenu(null)}
        className="min-h-0 flex-1 overflow-y-auto bg-[#F0FDF4] px-5 py-4"
      >
      {messages.map((message) => {
        const isMe = message.sender === "me";
        const SIX_HOURS = 6 * 60 * 60 * 1000;

        const canDeleteForEveryone =
          message.createdAt &&
          Date.now() - new Date(message.createdAt).getTime() <= SIX_HOURS;

        return (
          <div
            key={message.id}
            className={`mb-4 flex flex-col ${
              isMe ? "items-end" : "items-start"
            }`}
          >

            <div
              className={`relative max-w-[72%] rounded-xl px-3 py-2 pr-9 text-[14px] leading-relaxed ${
                isMe
                  ? "border border-emerald-200 bg-[#DCFCE7] text-emerald-950 shadow-sm"
                  : "border border-gray-200 bg-white text-gray-800 shadow-sm"
              }`}
            >
            <button
              onClick={(e) => {
                e.stopPropagation();
                setActiveMenu(activeMenu === message.id ? null : message.id);
              }}
              className="absolute right-2 top-2 rounded-full px-2 text-gray-500 hover:bg-gray-200"
            >
              ⋮
            </button>

            {activeMenu === message.id && (
              <div
                  onClick={(e) => e.stopPropagation()}
                  className={`absolute top-9 z-20 min-w-[170px] rounded-lg border border-gray-200 bg-white py-2 shadow-xl ${
                  isMe ? "right-2" : "left-full ml-2"
                }`}
                >

                <button
                  onClick={() => {
                    onDeleteMessage(message.id, "me");
                    setActiveMenu(null);
                  }}
                  className="block w-full px-4 py-2 text-left text-xs text-gray-700 hover:bg-gray-100"
                >
                  🗑️ Delete for Me
                </button>

                {isMe && canDeleteForEveryone && (
                    <button
                      onClick={() => {
                        onDeleteMessage(message.id, "everyone");
                        setActiveMenu(null);
                      }}
                      className="block w-full px-4 py-2 text-left text-xs text-red-600 hover:bg-red-50"
                    >
                      🗑️ Delete for Everyone
                    </button>
                  )}
              </div>
            )}  
            {message.fileUrl && message.messageType === "image" ? (
              <img
                src={message.fileUrl}
                alt={message.fileName || "Chat image"}
                className="max-h-64 max-w-full rounded-lg object-contain"
              />
            ) : message.fileUrl && message.messageType === "document" ? (
              <a
                href={message.fileUrl}
                target="_blank"
                rel="noreferrer"
                download={message.fileName}
                className="flex items-center gap-2 rounded-lg bg-gray-100 p-3 text-blue-600 hover:bg-gray-200"
              >
                📄
                <span className="break-all">
                  {message.fileName || "Download document"}
                </span>
              </a>
            ) : (
              message.text || message.message
            )}

            </div>

            <span
              className={`mt-1 text-[8px] text-gray-400 ${
                isMe ? "mr-1" : "ml-1"
              }`}
            >
              {message.time}

              {isMe && (
                <span
                  className={`ml-1 font-semibold ${
                    message.isRead ? "text-blue-500" : "text-gray-400"
                  }`}
                >
                  {message.isRead ? "✓✓" : "✓"}
                </span>
              )}

            </span>
          </div>
        );
      })}

    
      {isTyping && (
        <div className="mb-3 ml-1 text-[8px] italic text-gray-400">
          {typingUser} is typing...
        </div>
      )}

      <div className="mx-auto mt-2 w-fit rounded-full border border-emerald-300 px-4 py-1 text-[9px] text-emerald-600">
        Negotiation is trending 15% below market average for this region
      </div>
      <div ref={messagesEndRef} />
    </div>
  );
}

export default MessageList;