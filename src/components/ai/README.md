# src/components/ai

Owner: Pruthvi (D3)

Concierge and eval UI components.

| File | What it does |
| --- | --- |
| `AskScreen.tsx` | `/ask`: a spoken or typed sentence → card → cart → "Place order" |
| `useSpeech.ts`, `VoicePanel.tsx` | Voice input with the browser's own speech recognition (D-026) |
| `recorder.ts` | Records one sentence when that recognition is missing or fails (D-029) |
| `ConstraintCard.tsx`, `ProposalCard.tsx`, `ConfirmSheet.tsx`, `OrderCard.tsx` | The steps of an order. `/reel` uses the last two as well |
| `EvalsScreen.tsx` | `/evals` |

## Voice

Not in the original PRD: Pruthvi decided to add it.

- Chrome, Edge and Safari recognise speech themselves, with live text. If that can't connect, never starts, or doesn't exist (Firefox), we record and `POST /api/ai/transcribe` writes it down. That needs `GROQ_API_KEY`; with `AI_PROVIDER=stub` it is off.
- The browser only allows the microphone on `https://` or `localhost`. A phone opening `http://192.168.x.x:3000` gets no mic: test on the Vercel preview.
- "Hindi or Hinglish" is the default and writes Hindi in Devanagari. The AI and our rules read both scripts.
- Chrome sends the audio to Google and Safari may send it to Apple to recognise it. Our server then only gets the text. A recording goes through our server to Groq and is not stored.
