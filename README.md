# ShopAssist AI

ShopAssist AI is an e-commerce support chatbot built with React, n8n, an OpenAI-compatible API, SQLite, and Slack. It answers supported policy questions from a predefined FAQ and queues other questions for a human team member.

## Run the local demonstration

Use Node.js 22.13 or newer in the 22.x or 24.x series and npm. From the extracted project folder, run:

~~~sh
npm ci
npm ci --prefix frontend
npm run build
npm run demo
~~~

In PowerShell, use **npm.cmd** in place of **npm** if script execution is blocked.

The first launch can take a few minutes while n8n initializes its database and registers the workflow. Once the launcher prints the chat URL, open **http://127.0.0.1:3080**. The demo runs the real n8n workflow and SQLite database. A local HTTP fixture supplies model responses and captures Slack alerts, so the demo needs no service credentials.

1. Ask **What is your refund policy?** The chatbot returns the refund policy from the FAQ.
2. Ask **Does ShopAssist repair bicycles?** The chatbot shows a support reference.
3. Optionally add an email before sending the second question. Use a fictional address in the demo.
4. In another terminal, run **npm run tickets -- --demo** to see the recorded ticket, delivery status, and any supplied reply email. The **sent** status means the local alert receiver accepted the demo alert.
5. Open **http://127.0.0.1:5678** to show the n8n canvas. n8n may prompt you to create a local owner account before you can open the editor. The app uses the published webhook.

## Connect live services

Copy **.env.example** to **.env** in the project root. Configure the four values, then stop demo mode and run **npm start**.

| Variable | Value |
| --- | --- |
| AI_PROVIDER | openrouter or openai |
| AI_API_KEY | A key for the provider you chose |
| AI_MODEL | An available model that supports JSON object response format. The defaults are openai/gpt-4o-mini for OpenRouter and gpt-4o-mini for OpenAI. |
| SUPPORT_SLACK_WEBHOOK_URL | A Slack incoming webhook for the support team's channel |

The gateway keeps both credentials on the server. Use a Slack test channel for the live smoke check. Confirm that a known question displays the expected FAQ answer, then send an unrelated question with a fictional address. Match its displayed support reference to the Slack message and **npm run tickets**. The support team can use a supplied email to follow up.

## FAQ maintenance and project files

- **knowledge-base/faqs.csv** contains ten FAQs from the **FAQs** sheet of the original **AI_Customer_Support_Database.xlsx**. Confirm the sample policies and support email before real customer use. Keep each FAQ on one line and double-quote its four fields. Escape literal double quotes by doubling them.
- **n8n/customer-support-workflow.json** is the importable workflow. Run **npm run workflow** after editing the FAQ CSV or Code node sources. The launch script generates and publishes a runtime copy on each start. Export canvas edits separately if you want to keep them.
- **frontend/** contains the chat interface. **server/** contains the local gateway, provider adapters, and SQLite operations.
- **n8n/workflow-documentation.md** explains the branches, data model, retries, and port settings.
- **documentation/** contains the project report, testing report, and demonstration outline.

Tests run with **npm test** after the frontend build. The test uses isolated temporary data and local fixtures. Demo and live data default to **.shopassist/demo/** and **.shopassist/live/**, respectively. These folders contain conversation text and any reply emails supplied by users.
