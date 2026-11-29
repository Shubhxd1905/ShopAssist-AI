/**
 * mockResponses.js
 * Intent-based mock response engine for ShopAssist AI.
 * No external API calls — safe for local development.
 *
 * ─── MATCHING PIPELINE (applied to every intent in priority order) ───────────
 *
 *  Step 0 — Negation guard (excludePhrases)
 *    If the message contains any phrase in an intent's `excludePhrases` list,
 *    that intent is SKIPPED entirely — even if it would otherwise match.
 *    This prevents "I don't want to cancel" from triggering cancel_order.
 *
 *  Step 1 — Phrase matching  (Pass 1)
 *    Multi-word substrings checked with simple `.includes()`.
 *    Phrases are already specific enough that substring matching is safe.
 *    e.g. "need support with" matches human_support before cancel_order.
 *
 *  Step 2 — Word-boundary keyword matching  (Pass 2)
 *    Single words checked with /\bword\b/ regex so that
 *    "highlight" does NOT match the keyword "hi".
 *
 *  Fallback — returned when nothing matches.
 *
 * ─── INTENT ORDER MATTERS ────────────────────────────────────────────────────
 *  Most specific / highest-priority intents must appear FIRST in the array.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Helper: word-boundary keyword test
// Escapes regex special chars in the keyword, then wraps with \b...\b.
// This prevents "hi" from matching inside "highlight", "this", "shipping", etc.
// ─────────────────────────────────────────────────────────────────────────────
function matchesKeyword(text, keyword) {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`).test(text);
}

const INTENTS = [
  // ───────────────────────────────────────────────────────────────────────────
  // PRIORITY 1 — Human escalation
  //   Must be first so "I need support with my order cancellation" is caught
  //   here before "cancellation" triggers cancel_order.
  // ───────────────────────────────────────────────────────────────────────────
  {
    name: 'human_support',
    phrases: [
      // classic escalation phrases
      'human support',
      'talk to an agent',
      'talk to agent',
      'connect me to a person',
      'connect to a person',
      'speak to customer service',
      'speak to an agent',
      'speak to a human',
      'talk to a human',
      'talk to someone',
      'real person',
      'live agent',
      'live support',
      'human agent',
      'need a person',
      // ✅ FIX (Case 2): catches "I need support with my order cancellation"
      //    "need support" is added here at Priority 1 so it fires before
      //    cancel_order's "cancellation" keyword can match.
      'need support',
      'want support',
      'get support',
    ],
    keywords: ['agent', 'escalate', 'escalation'],
    // No excludePhrases needed for human_support
    reply:
      "Of course! 🙋 I'll connect you with a human support agent right away.\n\nPlease use one of the channels below:\n• 📧 Email: support@shopassist.com\n• 💬 Live Chat: Available Mon–Sat, 9 AM – 7 PM IST\n• 📞 Phone: 1800-123-4567 (toll-free)\n\nA team member will be with you within 2 minutes. Is there anything else I can help you with in the meantime?",
  },

  // ───────────────────────────────────────────────────────────────────────────
  // PRIORITY 2 — Cancellation
  //   excludePhrases guard prevents negated inputs like
  //   "I don't want to cancel my order" from firing this intent.
  // ───────────────────────────────────────────────────────────────────────────
  {
    name: 'cancel_order',
    // ✅ FIX (Case 3): if the message contains any of these negation phrases,
    //    this entire intent is skipped even if "cancel" appears later.
    excludePhrases: [
      "don't want to cancel",
      "do not want to cancel",
      "doesn't want to cancel",
      "does not want to cancel",
      "not cancel",
      "not cancelling",
      "not canceling",
      "won't cancel",
      "will not cancel",
      "no need to cancel",
      "decided not to cancel",
    ],
    phrases: [
      'cancel my order',
      'cancel order',
      'want to cancel',
      'need to cancel',
      'how do i cancel',
      'how to cancel',
      'cancellation request',
      'stop my order',
    ],
    keywords: ['cancel', 'cancellation', 'cancelled', 'canceling'],
    reply:
      "I can help you cancel your order! ⏱️\n\nHere is how:\n1. Go to 'My Orders' in your account\n2. Select the order you want to cancel\n3. Click 'Cancel Order' and confirm\n\nImportant timings:\n• Orders can be cancelled for FREE within 1 hour of placing them.\n• After 1 hour, the order may already be packed — you will need to use our return process once it is delivered.\n\nShall I walk you through the return process as well?",
  },

  // ───────────────────────────────────────────────────────────────────────────
  // PRIORITY 3 — Refund
  // ───────────────────────────────────────────────────────────────────────────
  {
    name: 'refund',
    phrases: [
      'refund policy',
      'want a refund',
      'need a refund',
      'request refund',
      'get my money back',
      'money back',
      'payment returned',
    ],
    keywords: ['refund'],
    reply:
      'Our refund policy is simple and customer-friendly! 💳\n\n• Full refunds are available within 30 days of purchase.\n• Once approved, refunds are credited within 5–7 business days to your original payment method.\n• Digital wallet refunds are instant.\n\nTo request a refund, go to "My Orders" → Select item → "Request Refund". Would you like me to start a refund for a specific order?',
  },

  // ───────────────────────────────────────────────────────────────────────────
  // PRIORITY 4 — Returns / Exchanges
  // ───────────────────────────────────────────────────────────────────────────
  {
    name: 'return_product',
    phrases: [
      'return a product',
      'return my order',
      'send it back',
      'send back',
      'how to return',
      'how do i return',
    ],
    keywords: ['return', 'exchange', 'replace', 'replacement'],
    reply:
      'Returning a product is easy and free for orders over ₹500! 🔄\n\nSteps:\n1. Log into your account and go to "My Orders"\n2. Select the item and click "Return"\n3. Choose a reason and confirm\n4. Print the prepaid return label\n5. Drop it off at any empanelled courier location\n\nRefunds or replacements are processed within 7 business days of us receiving the item.',
  },

  // ───────────────────────────────────────────────────────────────────────────
  // PRIORITY 5 — Order Tracking
  //   The keyword "order" is intentionally absent to prevent collision with
  //   cancel_order phrases like "cancel my order".
  // ───────────────────────────────────────────────────────────────────────────
  {
    name: 'order_tracking',
    phrases: [
      'where is my order',
      "where's my order",
      'track my order',
      'order status',
      'order tracking',
      'when will my order',
      'when will i receive',
    ],
    keywords: ['track', 'tracking', 'shipped', 'delivery', 'dispatch', 'dispatched', 'shipment'],
    reply:
      'I can help you track your order! 📦\n\nTo check your order status:\n1. Go to "My Orders" in your account\n2. Click the order and select "Track"\n\nOr share your order number (e.g. #ORD-12345) and I will look it up for you. Orders typically ship within 1–2 business days and arrive in 3–7 days.',
  },

  // ───────────────────────────────────────────────────────────────────────────
  // PRIORITY 6 — Payment Methods
  // ───────────────────────────────────────────────────────────────────────────
  {
    name: 'payment_methods',
    phrases: [
      'payment methods',
      'how to pay',
      'how can i pay',
      'accepted payments',
    ],
    keywords: ['payment', 'upi', 'gpay', 'paytm', 'phonepe', 'card', 'credit', 'debit', 'netbanking', 'wallet', 'cod', 'cash on delivery'],
    reply:
      'We accept a wide range of payment methods! 💰\n• UPI (GPay, PhonePe, Paytm)\n• Credit & Debit Cards (Visa, Mastercard, RuPay)\n• Net Banking (all major banks)\n• Digital Wallets\n• Cash on Delivery (selected pincodes)\n\nAll transactions are secured with 256-bit SSL encryption. 🔒',
  },

  // ───────────────────────────────────────────────────────────────────────────
  // PRIORITY 7 — Greetings
  //   ✅ FIX (Case 1): keywords now use word-boundary matching (\bhi\b) so
  //   "highlight", "this", "shipping" do NOT trigger the greeting intent.
  // ───────────────────────────────────────────────────────────────────────────
  {
    name: 'greeting',
    phrases: ['good morning', 'good evening', 'good afternoon'],
    // 'hi', 'hey', etc. are matched with \b...\b in Pass 2, NOT .includes()
    keywords: ['hello', 'hi', 'hey', 'howdy', 'greetings', 'sup'],
    reply:
      'Hello! 👋 Welcome to ShopAssist AI. I am here to help you with orders, refunds, returns, payments, and much more. What can I assist you with today?',
  },

  // ───────────────────────────────────────────────────────────────────────────
  // PRIORITY 8 — Gratitude
  // ───────────────────────────────────────────────────────────────────────────
  {
    name: 'gratitude',
    phrases: ['thank you', 'thanks a lot', 'much appreciated'],
    keywords: ['thank', 'thanks', 'helpful', 'great', 'awesome', 'perfect', 'wonderful'],
    reply:
      'You are very welcome! 😊 Happy to help. Is there anything else you need assistance with today?',
  },

  // ───────────────────────────────────────────────────────────────────────────
  // PRIORITY 9 — Sizing
  // ───────────────────────────────────────────────────────────────────────────
  {
    name: 'sizing',
    phrases: ['size guide', 'size chart', 'what size', 'which size'],
    keywords: ['size', 'sizing', 'fit', 'fits', 'dimensions', 'measurements'],
    reply:
      'For sizing questions, check our Size Guide on any product page — just click the "Size Guide" link below the size selector. 📏\n\nIf you are between sizes, we recommend sizing up. All measurements are in centimetres.',
  },

  // ───────────────────────────────────────────────────────────────────────────
  // PRIORITY 10 — Discounts & Offers
  // ───────────────────────────────────────────────────────────────────────────
  {
    name: 'discounts',
    phrases: ['promo code', 'discount code', 'coupon code', 'any offers', 'any deals'],
    keywords: ['discount', 'coupon', 'promo', 'offer', 'sale', 'deals', 'voucher'],
    reply:
      'Great news! 🎉 We regularly run sales and promotions.\n• Subscribe to our newsletter for exclusive discount codes.\n• Check the "Offers" section on our homepage for current deals.\n• First-time shoppers get 10% off with code WELCOME10.',
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Fallback
// ─────────────────────────────────────────────────────────────────────────────
const FALLBACK =
  "I'm sorry, I didn't quite understand that. 🤔 Could you rephrase your question?\n\nYou can also:\n• Try one of the suggested questions below\n• Email us at support@shopassist.com\n• Ask to speak to a human agent";

// ─────────────────────────────────────────────────────────────────────────────
// Matching engine
// ─────────────────────────────────────────────────────────────────────────────

/**
 * getMockResponse(userMessage)
 *
 * Pipeline per intent (in INTENTS order):
 *   Step 0 — if any excludePhrase matches → skip this intent (negation guard)
 *   Step 1 — phrase pass: multi-word .includes() match
 *   Step 2 — keyword pass: single-word \bword\b regex match
 *
 * @param {string} userMessage
 * @returns {string} bot reply
 */
export function getMockResponse(userMessage) {
  const lower = userMessage.toLowerCase().trim();

  // ── Pass 1: phrase matching ──────────────────────────────────────────────
  for (const intent of INTENTS) {
    // Step 0: negation guard
    if (intent.excludePhrases?.some((ep) => lower.includes(ep))) continue;

    if (intent.phrases.some((phrase) => lower.includes(phrase))) {
      return intent.reply;
    }
  }

  // ── Pass 2: word-boundary keyword matching ───────────────────────────────
  for (const intent of INTENTS) {
    // Step 0: negation guard applies here too
    if (intent.excludePhrases?.some((ep) => lower.includes(ep))) continue;

    if (intent.keywords.some((kw) => matchesKeyword(lower, kw))) {
      return intent.reply;
    }
  }

  return FALLBACK;
}

// ─────────────────────────────────────────────────────────────────────────────
// TEST SUITE
// Run from browser console during `npm run dev`:
//   import('/src/utils/mockResponses.js').then(m => m.runMockResponseTests())
// ─────────────────────────────────────────────────────────────────────────────
export function runMockResponseTests() {
  const cases = [
    // ── Existing positive tests ─────────────────────────────────────────────
    { input: 'I want to cancel my order',           expect: 'cancel_order',      note: 'clear cancellation intent' },
    { input: 'How do I cancel?',                    expect: 'cancel_order',      note: 'keyword cancel alone' },
    { input: 'cancellation request',                expect: 'cancel_order',      note: 'keyword cancellation' },

    { input: 'I need human support',                expect: 'human_support',     note: 'explicit phrase' },
    { input: 'talk to an agent',                    expect: 'human_support',     note: 'phrase' },
    { input: 'connect me to a person',              expect: 'human_support',     note: 'phrase' },
    { input: 'speak to customer service',           expect: 'human_support',     note: 'phrase' },
    { input: 'I want to speak to a human',          expect: 'human_support',     note: 'phrase' },

    { input: 'Where is my order?',                  expect: 'order_tracking',    note: 'must NOT match cancel' },
    { input: 'track my order',                      expect: 'order_tracking',    note: 'phrase' },
    { input: 'Has my order shipped?',               expect: 'order_tracking',    note: 'keyword shipped' },

    { input: 'What is your refund policy?',         expect: 'refund',            note: 'phrase' },
    { input: 'How can I return a product?',         expect: 'return_product',    note: 'phrase' },
    { input: 'What payment methods are accepted?',  expect: 'payment_methods',   note: 'phrase' },
    { input: 'Hello',                               expect: 'greeting',          note: 'keyword hello' },
    { input: 'Thank you so much!',                  expect: 'gratitude',         note: 'phrase thank you' },
    { input: 'What size should I order?',           expect: 'sizing',            note: 'keyword size' },
    { input: 'Do you have any discount codes?',     expect: 'discounts',         note: 'keyword discount' },
    { input: 'xyzzy gibberish',                     expect: null,                note: 'fallback' },

    // ── NEW negative / edge-case tests ──────────────────────────────────────

    // Case 1: "hi" inside "highlight" must NOT trigger greeting
    {
      input: 'This is a highlight',
      expect: null,
      note: 'NEGATIVE: "hi" is a substring of "highlight" — must NOT trigger greeting',
    },

    // Case 2: "I need support with my order cancellation" must trigger human_support,
    //         NOT cancel_order (even though "cancellation" keyword is present)
    {
      input: 'I need support with my order cancellation',
      expect: 'human_support',
      note: 'PRIORITY: "need support" phrase fires before "cancellation" keyword',
    },

    // Case 3: Negated cancellation must NOT trigger cancel_order
    {
      input: "I don't want to cancel my order",
      expect: null,
      note: 'NEGATIVE: negation guard prevents cancel_order despite "cancel my order" phrase',
    },

    // ── Additional edge cases worth locking in ───────────────────────────────
    { input: 'This shipment is on the way',         expect: 'order_tracking',    note: 'keyword shipment w/ word boundary' },
    { input: 'I said hi to the agent',              expect: 'human_support',     note: '"agent" keyword wins over greeting "hi"' },
    { input: 'Do not cancel please',                expect: null,                note: 'NEGATIVE: excludePhrase "not cancel" blocks cancel_order' },
  ];

  let passed = 0;
  let failed = 0;

  console.group('🧪 ShopAssist AI — Mock Response Tests');
  cases.forEach(({ input, expect: expectedIntent, note }) => {
    const reply = getMockResponse(input);
    const matched = INTENTS.find((i) => i.reply === reply);
    const matchedName = matched ? matched.name : null;
    const ok = matchedName === expectedIntent;
    if (ok) {
      passed++;
      console.log(`✅ PASS | "${input}"\n         → ${matchedName ?? 'fallback'}  [${note}]`);
    } else {
      failed++;
      console.warn(
        `❌ FAIL | "${input}"\n         → expected: ${expectedIntent ?? 'fallback'}, got: ${matchedName ?? 'fallback'}\n         → note: ${note}\n         → reply: "${reply.slice(0, 70)}..."`
      );
    }
  });
  console.groupEnd();
  console.log(`\nResults: ${passed}/${cases.length} passed, ${failed} failed.`);

  return { passed, failed, total: cases.length };
}
