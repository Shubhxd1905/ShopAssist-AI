# ShopAssist n8n workflow

The project launcher starts and publishes **ShopAssist AI Customer Support** locally. To open the canvas, visit http://127.0.0.1:5678 and open the latest published workflow from the workflows list. The included JSON also imports through **Import from File**. The imported workflow expects the project gateway internal API on port 3081 by default. Start it through the project launcher to use the default published workflow and scheduled trigger.

## Chat request

| Stage | Behavior |
| --- | --- |
| Chat Webhook | Accepts POST requests at /webhook/shopassist-chat. The browser uses the same-origin /api/chat gateway route. |
| Prepare Chat | Validates the IDs, text, and optional reply email. Loads the FAQ catalog and recognizes simple greetings, thanks, and explicit human requests. Invalid inputs return HTTP 400. |
| Classify with AI | Calls the local provider adapter over HTTP. The adapter sends the question and FAQ choices to an OpenRouter or OpenAI chat-completions API. It accepts only a catalog ID, human, or unknown. |
| Choose FAQ or Escalate | Returns the chosen FAQ's approved text. An unmatched question, human request, or provider failure produces a support reference. |
| Save Conversation | Saves the question and reply in SQLite. For an escalation, the same write creates the pending alert. A storage failure returns HTTP 503. |
| Send Support Alert | Attempts delivery to the configured Slack channel. The notification carries the support reference, reason, question, and optional reply email. |
| Respond to Chat | Returns the reply, status, FAQ ID or ticket, and notification state. |
| Every Minute | Retries due pending alerts. The timer also runs when there are no chat requests. |

A chat request contains **requestId**, **sessionId**, **message**, and optional **contactEmail**. The browser creates the IDs. A repeated request ID with the same content retrieves the saved answer. A repeated ID carrying different content returns HTTP 409. Concurrent identical requests share one in-flight operation through the gateway.

## Storage and support delivery

The SQLite **conversations** table uses **request_id** as its primary key. Each row stores the session, question, answer, optional contact email, FAQ ID, escalation reason, ticket ID, timestamp, and notification state.

| Notification state | Meaning |
| --- | --- |
| none | The conversation did not require human follow-up. |
| pending | A ticket exists and Slack has yet to accept its alert. |
| sent | The notification endpoint accepted the alert. |
| failed | All five delivery attempts failed. The ticket remains in SQLite. |

Retries wait roughly 1, 2, 4, then 8 minutes, plus the scheduler interval. Run **npm run tickets** to find pending or failed alerts and follow up manually. If Slack accepts an alert but the connection closes before confirmation, a retry may send a second alert with the same support reference.

The workflow uses a distinct local n8n instance for each mode, disables saving routine execution payloads, and holds application credentials in the gateway. The default ports are 3080 for the chat, 3081 for internal operations, and 5678 for n8n. You can override them with **SHOPASSIST_PORT**, **SHOPASSIST_INTERNAL_PORT**, and **SHOPASSIST_N8N_PORT**. All services bind to loopback. Only the gateway's chat route is intended for a customer-facing reverse proxy if you later deploy the project.
