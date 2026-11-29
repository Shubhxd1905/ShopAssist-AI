import React from 'react';

/**
 * Message
 * Renders a single chat bubble — either a user or a bot message.
 * Props:
 *   role      — "user" | "bot"
 *   text      — string content of the message
 *   timestamp — optional JS Date (or timestamp number) to display time
 */
function Message({ role, text, timestamp }) {
  const isUser = role === 'user';

  const time = timestamp
    ? new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <div className={`flex gap-2 items-end ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
      {/* Avatar */}
      {!isUser && (
        <div className="shrink-0 w-7 h-7 rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-xs shadow mb-0.5">
          🛒
        </div>
      )}

      {/* Bubble */}
      <div className={`flex flex-col gap-1 max-w-[75%] ${isUser ? 'items-end' : 'items-start'}`}>
        <div
          className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed shadow-sm break-words whitespace-pre-wrap
            ${isUser
              ? 'bg-emerald-500 text-slate-950 rounded-br-sm font-medium'
              : 'bg-slate-700/70 text-slate-100 rounded-bl-sm border border-slate-600/50'
            }`}
        >
          {text}
        </div>
        {time && (
          <span className="text-[10px] text-slate-500 px-1">{time}</span>
        )}
      </div>
    </div>
  );
}

export default Message;
