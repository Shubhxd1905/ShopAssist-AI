const body = $input.first().json.body ?? {};
const { requestId, sessionId } = body;
const message = typeof body.message === 'string' ? body.message.trim() : '';
const contactEmail = typeof body.contactEmail === 'string' ? body.contactEmail.trim() : '';
const isId = (value) => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const invalid = !isId(requestId) || !isId(sessionId) || !message || message.length > 1000 ||
  contactEmail.length > 254 || (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail));

if (invalid) {
  return [{ json: {
    valid: false,
    statusCode: 400,
    body: { error: 'Enter a message of 1 to 1,000 characters and check any email address.' },
  } }];
}

const faqs = /*__FAQS__*/ [];
const normalized = message.toLowerCase().replace(/[.!?]+$/, '').trim();
let selection = null;
if (/^(hi|hello|hey|good morning|good afternoon|good evening)$/.test(normalized)) {
  selection = 'greeting';
} else if (/^(thanks|thank you|many thanks|thank you very much)$/.test(normalized)) {
  selection = 'thanks';
} else if (/^(human support|human agent|live agent|real person)$/.test(normalized) ||
  /^(?:please )?(?:(?:i (?:want|need) to|can i) )?(?:talk|speak|connect me) (?:to|with) (?:a|an) (?:human|person|agent)(?: please)?$/.test(normalized)) {
  selection = 'human';
}

return [{ json: { valid: true, requestId, sessionId, message, contactEmail, faqs, selection } }];
