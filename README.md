# BUGR: Bug Report Helper

A one-page chat that turns a rough description of a problem into a bug report with a title, steps to reproduce, expected result and actual result.

Live: https://bug-report-helper.vercel.app

## How it works

- Plain TypeScript and Vite, no framework and no backend.
- The chat uses [`@tensorpass/aiconnect`](https://www.npmjs.com/package/@tensorpass/aiconnect): visitors answer with their own AI account, or try a few free answers first.
- The system prompt tells the model to fill in obvious details, invent no specifics and ask one follow-up question.
- Reports are shown as headings and lists built from text nodes, so model output is never read as HTML.
- While you type, up to four common bug phrases that match the word are suggested. This runs in the browser, without AI.

## Run locally

```bash
npm install
cp .env.example .env.local   # add your TensorPass site key
npm run dev
```

Create a site key with `npx @tensorpass/aiconnect site-key <your-domain>`. It also works on localhost.

## Deploy

Set `VITE_TENSORPASS_SITE_KEY` in the Vercel project, then run `vercel deploy --prod`.
