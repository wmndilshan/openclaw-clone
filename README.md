# OpenClaw Clone

Multi-channel AI agent backend with chat memory, Slack, and WhatsApp Cloud API integrations.

## Stack

- **Runtime:** Node.js + TypeScript (Express)
- **LLM / agents:** LangChain
- **Memory:** Pinecone + custom memory pipelines
- **Auth:** Google OAuth + JWT
- **DB:** MongoDB
- **Channels:** Slack, WhatsApp (Meta Cloud API)

## Setup

```bash
npm install
cp .env.example .env
# Fill in values in .env
npm run dev
```

Server defaults to `http://localhost:5000`.

## Scripts

| Command        | Description              |
|----------------|--------------------------|
| `npm run dev`  | Dev server with nodemon  |
| `npm start`    | Start once               |
| `npm run build`| Compile TypeScript       |

## WhatsApp webhook

Point Meta’s callback URL at:

```text
https://<your-public-host>/whatsapp/events
```

(or `/whatsapp/webhook`). Verify token must match `WHATSAPP_VERIFY_TOKEN` in `.env`.

## Env

Copy `.env.example` and set at least:

- `DB_URL`, `PORT`
- LLM keys (`DEEPSEEK_API_KEY`, `COHERE_API_KEY`, etc.)
- Slack / WhatsApp credentials if you use those channels

**Never commit `.env`.**
