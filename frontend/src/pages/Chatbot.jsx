import React, { useEffect, useRef, useState } from 'react';
import ChatHeader from '../components/chat/ChatHeader';
import ChatWindow from '../components/chat/ChatWindow';
import SuggestedQuestions from '../components/chat/SuggestedQuestions';
import ChatInput from '../components/chat/ChatInput';

const SUGGESTED_QUESTIONS = [
  'How can I track my order?',
  'What is your refund policy?',
  'How can I return a product?',
  'What payment methods are accepted?',
];

function Chatbot() {
  const [messages, setMessages] = useState([]);
  const [isTyping, setIsTyping] = useState(false);
  const [contactEmail, setContactEmail] = useState('');
  const [error, setError] = useState(null);
  const [demo, setDemo] = useState(false);
  const [sessionId, setSessionId] = useState(() => crypto.randomUUID());
  const currentRequest = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/health', { signal: controller.signal })
      .then(response => response.json())
      .then(result => setDemo(result.demo === true))
      .catch(() => {});
    return () => {
      controller.abort();
      currentRequest.current?.abort();
    };
  }, []);

  function addMessage(role, text) {
    setMessages(previous => [...previous, { id: crypto.randomUUID(), role, text, timestamp: Date.now() }]);
  }

  async function submit(turn) {
    if (currentRequest.current) return;
    const controller = new AbortController();
    currentRequest.current = controller;
    setError(null);
    setIsTyping(true);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(turn),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(32000)]),
      });
      const result = await response.json();
      if (currentRequest.current !== controller) return;
      if (!response.ok) {
        setError({ text: result.error, retry: response.status >= 500 ? turn : null });
        return;
      }
      const reference = result.ticketId ? '\n\nSupport reference: ' + result.ticketId : '';
      const noContact = result.ticketId && !turn.contactEmail
        ? '\nNo reply email was supplied. Keep this reference if you contact support.' : '';
      addMessage('bot', result.reply + reference + noContact);
    } catch {
      if (currentRequest.current === controller) {
        setError({ text: 'The chat service did not respond. Please try again.', retry: turn });
      }
    } finally {
      if (currentRequest.current === controller) {
        currentRequest.current = null;
        setIsTyping(false);
      }
    }
  }

  function handleSend(text) {
    if (currentRequest.current) return;
    const email = contactEmail.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError({ text: 'Check your reply email address or leave it blank.', retry: null });
      return false;
    }
    addMessage('user', text);
    void submit({ requestId: crypto.randomUUID(), sessionId, message: text, contactEmail: email });
  }

  function handleClear() {
    currentRequest.current?.abort();
    currentRequest.current = null;
    setSessionId(crypto.randomUUID());
    setMessages([]);
    setContactEmail('');
    setError(null);
    setIsTyping(false);
  }

  return (
    <div className="flex flex-col h-screen bg-slate-900">
      {/* Page-level header / branding strip */}
      <div className="bg-slate-950 border-b border-slate-800 px-4 py-2 flex items-center justify-center">
        <p className="text-slate-500 text-xs tracking-widest uppercase font-medium">
          ShopAssist AI · Customer Support
        </p>
      </div>

      {/* Centred chat card — full-height on mobile, constrained on desktop */}
      <div className="flex flex-1 items-start justify-center overflow-hidden p-0 sm:p-4 sm:py-6">
        <div className="flex flex-col w-full h-full sm:max-w-2xl sm:h-[85vh] sm:rounded-2xl sm:border sm:border-slate-700/60 sm:shadow-2xl sm:shadow-black/60 overflow-hidden bg-slate-800/50">
          {/* Header */}
          <ChatHeader onClear={handleClear} demo={demo} />

          {/* Message feed */}
          <ChatWindow messages={messages} isTyping={isTyping} />

          {/* Suggested quick-action chips */}
          {messages.length === 0 && !isTyping && (
            <SuggestedQuestions
              questions={SUGGESTED_QUESTIONS}
              onSelect={handleSend}
            />
          )}

          {/* Input bar */}
          {error && (
            <div role="alert" className="flex flex-wrap items-center gap-2 px-4 py-2 text-sm text-amber-200">
              <span>{error.text}</span>
              {error.retry && (
                <button type="button" className="underline" onClick={() => submit(error.retry)}>Retry</button>
              )}
            </div>
          )}
          <details className="px-4 py-2 text-xs text-slate-300">
            <summary className="w-fit cursor-pointer">Add a reply email for support (optional)</summary>
            <input
              type="email"
              aria-label="Reply email for support"
              autoComplete="email"
              maxLength={254}
              disabled={isTyping}
              value={contactEmail}
              onChange={event => setContactEmail(event.target.value)}
              className="mt-2 w-full rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-sm"
            />
          </details>
          <ChatInput onSend={handleSend} disabled={isTyping} />
        </div>
      </div>
    </div>
  );
}

export default Chatbot;
