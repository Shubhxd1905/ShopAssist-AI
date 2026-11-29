import React from 'react';

/**
 * ChatHeader
 * Displays the chatbot name, online status, and a Clear Chat button.
 * Props:
 *   onClear — function called when the user clicks "Clear Chat"
 */
function ChatHeader({ onClear, demo }) {
  return (
    <div className="flex items-center justify-between px-4 py-3 bg-slate-800/80 backdrop-blur border-b border-slate-700/60">
      {/* Left: avatar + name + status */}
      <div className="flex items-center gap-3">
        {/* Bot avatar */}
        <div className="relative shrink-0">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-900/40">
            <span className="text-lg">🛒</span>
          </div>
          {/* Online dot */}
          <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-400 rounded-full border-2 border-slate-800 shadow-sm" />
        </div>

        {/* Name + status text */}
        <div>
          <h1 className="text-white font-semibold text-sm leading-tight tracking-wide">
            ShopAssist AI
          </h1>
          <p className="text-emerald-400 text-xs flex items-center gap-1 mt-0.5">
            <span className="inline-block w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
            {demo ? 'Local demo' : 'Customer support'}
          </p>
        </div>
      </div>

      {/* Right: Clear Chat button */}
      <button
        onClick={onClear}
        title="Start a new chat"
        className="text-xs text-slate-400 hover:text-rose-400 border border-slate-600 hover:border-rose-500/60 bg-slate-700/40 hover:bg-rose-500/10 px-3 py-1.5 rounded-lg transition-all duration-200 flex items-center gap-1.5"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6l-1 14H6L5 6" />
          <path d="M10 11v6M14 11v6" />
          <path d="M9 6V4h6v2" />
        </svg>
        Clear
      </button>
    </div>
  );
}

export default ChatHeader;
