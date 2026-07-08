require('dotenv').config();
const fetch = require('node-fetch');

async function main() {
  const apiKey = process.env.API_KEY;
  const model = process.env.MODEL;
  if (!apiKey || !model) {
    console.error('Missing API_KEY or MODEL in .env');
    process.exit(1);
  }

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: 'You are a test assistant.' },
        { role: 'user', content: 'Hello' },
      ],
      temperature: 0.7,
    }),
  });

  console.log('STATUS', res.status);
  const text = await res.text();
  console.log(text);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
