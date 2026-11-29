# ShopAssist AI project report

## Objective

ShopAssist AI answers routine e-commerce policy questions and records unresolved requests for human follow-up. The project extends the supplied React chat interface with workflow orchestration, FAQ selection through an AI API, durable conversation storage, and support notifications.

## Implementation

React sends one JSON request per chat message to a local Node.js gateway. n8n validates each message and orchestrates model classification, reply selection, SQLite logging, and notification delivery. The AI classifies questions against ten sample FAQs from the original project's workbook. For a match, n8n replies with the text in the FAQ catalog. Greetings and short acknowledgments use fixed replies. Unmatched questions, requests for a person, and AI provider errors create tickets.

The project uses SQLite to store queries and chatbot responses without requiring a Google Sheets account. An unresolved conversation and its pending notification share one database row. n8n attempts an immediate Slack alert and periodically retries pending work. A support team member can reply using a customer-supplied email. The customer sees a reference that the team can match to the stored record.

## Requirement coverage

| Internship requirement | Implementation |
| --- | --- |
| n8n automation | Published POST webhook and one-minute retry schedule |
| AI API | OpenRouter and OpenAI adapters with JSON response validation |
| Chat interface | React page with quick questions, optional reply email, and retry action |
| Knowledge base | Versioned FAQ CSV embedded in the generated workflow |
| Grounded answers | Catalog IDs are validated and answer text comes from the FAQ |
| Query and answer storage | SQLite conversation and escalation records |
| Fallback | Tickets for ambiguity, unsupported questions, explicit handoff, and provider failure |
| Support notification | Slack incoming webhook with persisted retry state |
| Testing | Automated integration suite and repeatable live smoke-check steps |

## Scope

The FAQs contain sample policies and general instructions. The chatbot handles one question at a time. Order lookups, refunds, and cancellations that require access to a customer account go to human support. The live provider's routing quality depends on the selected model and the FAQ catalog. The local demonstration uses a deterministic fixture, so its results measure the automation paths and data handling.
