const { requestId, sessionId, message, contactEmail, faqs, selection } = $('Prepare Chat').first().json;
const modelSelection = selection ?? $input.first().json.selection;
const faq = faqs.find(({ id }) => id === modelSelection);
const canned = {
  greeting: 'Hello! Ask me about ShopAssist orders, refunds, returns, or payments.',
  thanks: 'You’re welcome. I’m here if you have another ShopAssist question.',
};
const reply = faq?.answer ?? (selection && Object.hasOwn(canned, selection) ? canned[selection] : null);
const reason = reply ? null
  : modelSelection === 'human' ? 'human_requested'
  : modelSelection === 'unknown' ? 'no_matching_faq'
  : 'model_unavailable';
const ticketId = reason ? 'SA-' + requestId.toUpperCase() : null;

return [{ json: {
  requestId, sessionId, message, contactEmail,
  status: reason ? 'escalated' : 'answered',
  reason,
  faqId: faq?.id ?? null,
  ticketId,
  reply: reply ?? (reason === 'human_requested'
    ? 'I’ve queued your message for our support team.'
    : 'I couldn’t answer this from the help center. I’ve queued your message for support.'),
} }];
