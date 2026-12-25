# BUGR: Bug Report Helper

A one-page chat that turns a rough description of a problem into a bug report with a title, steps to reproduce, expected result and actual result.

Live: https://bug-report-helper.vercel.app

## How it works

- Plain TypeScript and Vite, no framework and no backend.
- The chat uses [`@tensorpass/aiconnect`](https://www.npmjs.com/package/@tensorpass/aiconnect): visitors answer with their own AI account, or try a few free answers first.
- The system prompt tells the model to use only facts the visitor gave, mark gaps as `[unknown]` and ask for the most important one.
- Model output is rendered as plain text, never as HTML.

## Run locally

```bash
npm install
cp .env.example .env.local   # add your TensorPass site key
npm run dev
```

Create a site key with `npx @tensorpass/aiconnect site-key <your-domain>`. It also works on localhost.

## Deploy

Set `VITE_TENSORPASS_SITE_KEY` in the Vercel project, then run `vercel deploy --prod`.
