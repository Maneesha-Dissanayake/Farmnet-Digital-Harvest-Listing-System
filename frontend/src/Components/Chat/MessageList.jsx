import React,{useEffect, useRef } from "react";

function MessageList({ messages,isTyping,typingUser }) {
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "auto",block:"end", });
  }, [messages, isTyping]);

  return (
    <div className=" min-h-0 flex-1 overflow-y-auto bg-white px-5 py-4">
      {messages.map((message) => {
        const isMe = message.sender === "me";

        return (
          <div
            key={message.id}
            className={`mb-4 flex flex-col ${
              isMe ? "items-end" : "items-start"
            }`}
          >

            <div
              className={`max-w-[72%] rounded-xl px-3 py-2 text-[14px] leading-relaxed ${
                isMe
                  ? "border border-emerald-50 bg-emerald-50/30 text-emerald-950 shadow-sm"
                  : "border border-gray-200 bg-white text-gray-800 shadow-sm"
              }`}
            >
              
            {message.fileUrl && message.messageType === "image" ? (
              <img
                src={`http://localhost:5000${message.fileUrl}`}
                alt={message.fileName || "Chat image"}
                className="max-h-64 max-w-full rounded-lg object-contain"
              />
            ) : message.fileUrl && message.messageType === "document" ? (
              <a
                href={`http://localhost:5000${message.fileUrl}`}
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