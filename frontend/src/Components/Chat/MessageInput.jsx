import React, { useState } from "react";

function MessageInput({
  sendMessage,
  onTyping,
  onStopTyping,
}) {
  const [message, setMessage] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const fileInputRef = React.useRef(null);

  const handleSend = () => {
    if (!message.trim() && !selectedFile) return;

    sendMessage(message, selectedFile);

    onStopTyping();

    setMessage("");
    setSelectedFile(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      handleSend();
    }
  };

  const handleChange = (e) => {
    const value = e.target.value;

    setMessage(value);

    if (value.trim()) {
      console.log("Typing...");
      onTyping();
    } else {
      console.log("Stopped typing");
      onStopTyping();
    }
  };

  return (
    <div className="flex h-[72px] shrink-0 items-center gap-2 border-t border-emerald-100 bg-white px-4">

      <button
        type="button"
        onClick={() => fileInputRef.current.click()}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-white text-lg text-emerald-700 hover:bg-emerald-50"
      >
        +
      </button>

     <input
        type="file"
        ref={fileInputRef}
        accept="image/*,.pdf,.doc,.docx"
        hidden
        onChange={(e) => {
          const file = e.target.files[0];

          if (file) {
            setSelectedFile(file);
          }
        }}
      />

      {selectedFile && (
        <div className="flex max-w-[150px] items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1">
          <span className="truncate text-xs text-emerald-700">
            📎 {selectedFile.name}
          </span>

          <button
            type="button"
            onClick={() => {
              setSelectedFile(null);
              fileInputRef.current.value = "";
            }}
            className="text-red-500"
          >
            ×
          </button>
        </div>
      )}
      <div className="flex h-10 flex-1 items-center rounded-full border border-emerald-200 bg-white px-3 focus-within:border-emerald-500">
        <input
          type="text"
          value={message}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="Type your message or counter-offer..."
          className="h-full min-w-0 flex-1 border-none bg-transparent text-[13px] text-gray-700 outline-none placeholder:text-gray-400"
        />

        <button
          type="button"
          className="ml-2 bg-transparent text-sm font-size:1.87rem"
        >
          ☺
        </button>

      </div>

      <button
        type="button"
        onClick={handleSend}
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#047857] text-sm text-white hover:bg-[#065F46]"
      >
        ➤
      </button>

    </div>
  );
}

export default MessageInput;