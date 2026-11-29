import React, { useEffect, useRef } from 'react';
import Message from './Message';
import TypingIndicator from './TypingIndicator';

/**
 * ChatWindow
 * Scrollable message feed.
 * Props:
 *   messages  — array of { id, role, text, timestamp }
 *   isTyping  — boolean, shows the TypingIndicator when true
 */
function ChatWindow({ messages, isTyping }) {
  const bottomRef = useRef(null);

  // Auto-scroll to the latest message whenever messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  return (
    <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 scroll-smooth">
      {messages.length === 0 && (
        <div className="flex flex-col items-center justify-center h-full text-center gap-3 py-16 select-none">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-3xl shadow-lg shadow-emerald-900/40">
            🛒
          </div>
          <div>
            <p className="text-white font-semibold text-lg">Hi, I am ShopAssist AI!</p>
            <p className="text-slate-400 text-sm mt-1">
              Ask me anything about your orders, refunds, or returns.
            </p>
          </div>
        </div>
      )}

      {messages.map((msg) => (
        <Message key={msg.id} role={msg.role} text={msg.text} timestamp={msg.timestamp} />
      ))}

      {isTyping && <TypingIndicator />}

      {/* Invisible anchor for auto-scroll */}
      <div ref={bottomRef} />
    </div>
  );
}

export default ChatWindow;
