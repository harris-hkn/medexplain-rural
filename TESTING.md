# Verification • MedExplain Rural 4.2.1

Run from a clean extraction with Node 24 after npm ci. Tests use invented data only. Use npm.cmd and npx.cmd on Windows if PowerShell blocks scripts.

## Automated checks

- `npm test` — 24 tests passed. Seven cover the library and local server. Seven cover report readiness, method/size/consent restrictions, multi-page Gemini payload construction, structured output, Urdu, missing pages, rejected content and upstream errors. Ten cover the chat endpoint, input and history limits, the text-only request, multilingual follow-ups, health advice and off-topic redirects, invalid references, parallel conversations, cancellation at the concurrency limit, timeout recovery and provider errors. Expected warnings exercise failures in the example route.
- `npx playwright install chromium`, then `npm run test:ui` — passed in Chromium at 1366, 390 and 320 CSS pixels. Linux uses /usr/bin/chromium when installed. The suite exercises the actual browser, PDF.js, local HTTP server and report handler. It replaces the outbound Google call with a test response. It checks that consent is required, the two pages are distinct, and the solid cover is still present when the outgoing JPEG is decoded. It exercises undo, zoom, language switching, partial answers, output escaping, clearing, the sample and original library, health tips, questions and visit form. The desktop run also checks wrong file types, a locked PDF, a seven-page PDF, an oversize file, PNG/WebP drag and drop, cancellation and missing credentials. The JPG path simulates an unreadable report.
- The same browser suite tests starter questions, typing and sending, English and Urdu in one conversation, references that focus the correct finding, a clean history after clearing or reviewing the report, cancellation during a delayed reply and print visibility. Browser tests check the actual horizontal positions of 12, 16 and g/dL in Urdu sample chat, generated report text and follow-up messages. Desktop checks also cover the five-exchange limit, escaping chat text and retrying after a simulated busy response.
- `node test/local-mongo.js` — passed against a disposable local MongoDB 8.0.12 on 127.0.0.1:28943 using a synthetic AI answer. Uses a dedicated test instance. This checks sample cache writes and reads only.
- `npm audit` — no known vulnerabilities reported at verification time.

## Check a running server

Start the app with `npm run dev` in the extracted folder. From a second terminal run `npm run test:site -- 3000` after installing Chromium as described above. Use the port printed by the first terminal. A missing /api/report route usually means an older project is running.

The site check inspects the report and chat routes, five main pages, links, image loads, browser errors and old upload links. It exercises English and Urdu, the two practice questions, source links, consent, clearing, the fictional PDF and photo. It checks that no images leave the browser when the key is missing. It skips sending a file when a key is configured. It does not ask Gemini to generate an answer.

The clean local run passed with 13 unique internal links and viewports of 320×568, 390×844, 768×1024 and 1440×900. The first three used emulated touch input. A missing icon caused a browser request for /favicon.ico in the older pages. After adding the existing SVG icon to those pages, the rerun had no failing assets or console errors.

The optional `--samples` flag checks all 16 built-in test and language combinations when no provider key is set. We tested with no database configured for this step. Use the flag only with no database or a disposable one because the example route can save cache records.

## Optional live check

With an approved key in .env.local, `npm run test:live -- en` or `npm run test:live -- ur` makes one real Gemini request with the included fictional photo. This uses quota and may incur charges. Compare the printed result with test/fixtures/photo.jpg. For example, the hemoglobin value is 11.2 g/dL. For PDF processing use test/fixtures/sample.pdf in the UI and inspect both pages. Never share a screenshot of a key or health data.

Add `--chat` to the command, for example `npm run test:live -- ur --chat`, to make a second Gemini request about the fictional hemoglobin result. Compare its answer and linked finding with the uploaded example. For a manual check, ask an English follow-up, switch the reply language to Urdu, and ask about the same finding again. Clear the conversation before trying another report.

The automated tests did not use a real provider key, patient file, Atlas credentials or Vercel deployment. Medical and translation accuracy require separate review. Physical phone cameras, the Windows Vercel CLI and the operating system print dialog were not tested.
