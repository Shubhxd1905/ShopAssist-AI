import React, { useState, useRef } from 'react';

/**
 * ChatInput
 * Text input with a Send button.
 * Props:
 *   onSend    — callback(messageString) triggered on submit
 *   disabled  — boolean, disables input while bot is typing
 */
function ChatInput({ onSend, disabled }) {
  const [value, setValue] = useState('');
  const inputRef = useRef(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    if (onSend(trimmed) === false) return;
    setValue('');
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    // Send on Enter; Shift+Enter creates a new line (future multi-line support)
    if (e.key === 'Enter' && !e.shiftKey) {
      handleSubmit(e);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-2 px-3 py-3 bg-slate-800/80 backdrop-blur border-t border-slate-700/60"
    >
      <input
        ref={inputRef}
        type="text"
        aria-label="Message"
        maxLength={1000}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        placeholder={disabled ? 'ShopAssist AI is typing…' : 'Ask me anything about your order…'}
        className="flex-1 bg-slate-700/50 text-slate-100 placeholder-slate-500 text-sm px-4 py-2.5 rounded-xl border border-slate-600/50 focus:outline-none focus:border-emerald-500/70 focus:ring-1 focus:ring-emerald-500/40 disabled:opacity-50 transition"
      />

      {/* Send button */}
      <button
        type="submit"
        disabled={disabled || !value.trim()}
        className="shrink-0 w-10 h-10 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-600 disabled:cursor-not-allowed text-slate-950 flex items-center justify-center transition-all duration-150 shadow hover:shadow-emerald-700/40 active:scale-95"
        title="Send message"
      >
        {/* Paper plane icon */}
        <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
          <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
        </svg>
      </button>
    </form>
  );
}

export default ChatInput;
