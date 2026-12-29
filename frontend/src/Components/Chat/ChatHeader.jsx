import React from "react";

function ChatHeader({ user, isOnline,onReport,showReport }) {
  return (
    <header className="flex h-[60px] shrink-0 items-center justify-between border-b border-gray-200 bg-white px-4">
      <div className="flex items-center gap-2">
        <div className="relative h-12 w-12 shrink-0">

          <img
            src={user.image}
            alt={user.name}
            onError={(e) => {
              e.currentTarget.style.display = "none";
              e.currentTarget.nextElementSibling.style.display = "flex";
            }}
            className="h-12 w-12 rounded-full object-cover"
            style={{ display: user.image ? "block" : "none" }}
          />

          <div
            className="h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-lg font-bold text-emerald-700"
            style={{ display: user.image ? "none" : "flex" }}
          >
            {(user.name || "U").trim().charAt(0).toUpperCase()}
          </div>

        </div>

        <div>
          <h3 className="text-[14px] font-semibold leading-tight text-gray-900">
            {user.name}
          </h3>

         <p
              className={`mt-0.5 text-[7px] font-bold ${
                isOnline ? "text-green-600" : "text-gray-400"
              }`}
            >
              {isOnline ? "ONLINE" : "OFFLINE"}
          </p>
        </div>
      </div>

      {showReport && (
        <div className="flex items-center gap-3">
          <button
            onClick={onReport}
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
            title="Report User"
          >
            <span>⚑</span>
            Report
          </button>
        </div>
      )}
    </header>
  );
}

export default ChatHeader;