# Live demonstration outline

Allow about five minutes. Start the local demo before presenting and open the editor and chat in separate tabs.

1. **Project overview.** Describe the e-commerce questions the chatbot can answer and how it hands off other questions.
2. **Known question.** Ask “What is your refund policy?” Locate the returned text in the refund CSV row. Explain how n8n uses the model's FAQ choice.
3. **Escalation.** Enter a fictional reply email and ask “Does ShopAssist repair bicycles?” Read the support reference from the response.
4. **Automation and storage.** Show the published n8n canvas. Trace validation, model classification, conversation storage, the Slack alert, and the retry schedule. Run npm run tickets -- --demo in the terminal and match the stored support reference to the chat.
5. **Testing and live setup.** Summarize the exercised error paths with the testing report. For a live demo with configured services, open the test Slack channel and show the alert there. Demo mode sends the alert to a local receiver.
