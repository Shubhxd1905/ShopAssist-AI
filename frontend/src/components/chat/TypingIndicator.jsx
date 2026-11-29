import React from 'react';

/**
 * TypingIndicator
 * Animated three-dot indicator shown while the bot is "thinking".
 */
function TypingIndicator() {
  return (
    <div className="flex gap-2 items-end">
      {/* Bot avatar */}
      <div className="shrink-0 w-7 h-7 rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-xs shadow mb-0.5">
        🛒
      </div>

      {/* Animated dots */}
      <div className="bg-slate-700/70 border border-slate-600/50 rounded-2xl rounded-bl-sm px-4 py-3 flex gap-1.5 items-center shadow-sm">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce"
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </div>
    </div>
  );
}

export default TypingIndicator;
