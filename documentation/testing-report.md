# ShopAssist AI testing report

**Environment** Windows, Node.js 24.20.0, Vite 6.4.6, n8n 2.49.8, and local SQLite. The integration suite uses an OpenAI-compatible HTTP fixture and a local Slack-compatible alert receiver. Test data is isolated from demo and live records.

**Final result** All 10 integration scenarios passed through the published n8n workflow. The Node.js reporter counted 11 passes including the enclosing suite, with zero failures. The final run took about 3 minutes and included initialization of a fresh n8n database.

## Build and component checks

| Check | Result |
| --- | --- |
| Frontend production build | Passed |
| FAQ import | All ten questions and answers matched the original workbook. FAQ IDs were normalized to lowercase. |
| Exported workflow | The 13 node names and their connection targets validated. Code node logic ran against the gateway in a component check. |
| Gateway components | The refund answer, SQLite write, support ticket, duplicate-alert handling, and frontend delivery passed local checks. |

## Published workflow test cases

Run **npm test** after building the frontend. The test launches n8n, imports and publishes the workflow, starts the gateway, and sends requests through the regular chat endpoint.

On first startup, n8n reported healthy before its published webhook accepted requests. The launcher now checks both the health endpoint and the chat webhook before announcing the demo URL. The retry test marks the failed alert due before waiting for n8n to run its next scheduled retry.

| Case | Verified behavior |
| --- | --- |
| Chat page and script | The gateway serves the built frontend and bundle. |
| Refund FAQ | The exact workbook answer and FAQ ID are returned. SQLite stores the question and answer. |
| Other FAQ entries | The other nine source questions resolve to their respective catalog IDs. |
| Greeting | A fixed reply is recorded without calling the AI adapter. |
| Unmatched question with email | One ticket and one alert are produced across concurrent duplicate requests. A changed message using the same request ID receives HTTP 409. |
| Request for a human | The workflow creates a ticket without calling the AI adapter. |
| Specific order lookup | The workflow creates a ticket instead of inventing a shipment status. |
| AI provider errors | HTTP errors, malformed JSON, and unlisted FAQ IDs become support tickets. |
| Notification recovery | A rejected alert stays pending in SQLite. The n8n timer delivers it after the test receiver recovers. |
| Invalid input | Empty and over-limit messages and malformed emails return HTTP 400 without creating rows. |

## Live verification

Live provider and Slack delivery checks are pending account configuration. After setting **.env**, run **npm start**, ask the refund question, and confirm the workbook answer. In a Slack test channel, submit an unmatched question with a fictional reply address. Match the ticket reference in the chat, Slack message, and **npm run tickets**. This checks live provider routing and delivery with your accounts.
