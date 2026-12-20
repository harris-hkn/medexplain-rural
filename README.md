# MedExplain Rural • Assignment 4.2.1

Choose one written medical report, review each page, hide personal details and ask follow-up questions about the AI explanation in English or Urdu. The app explains the report’s words for education. It cannot tell whether someone is safe, diagnose a condition, interpret scans or choose treatment.

## Start in VS Code on Windows

1. Extract the new ZIP into its own directory. Open the folder that contains package.json. Use Node.js 24 LTS (minimum 22.13).
2. Copy .env.example to .env.local next to package.json. If you already use a private .env.local file, keep a backup. Put your GEMINI_API_KEY in this file. Leave GEMINI_MODEL at gemini-flash-latest or use an available model ID that supports image input, generateContent and JSON schemas. For the example library use your existing MONGODB_URI. Keep all credentials out of public/ and Git.
3. Open the VS Code terminal in this folder and run these two commands.

```powershell
npm.cmd ci
npm.cmd run dev
```

4. Open http://127.0.0.1:3000. Use the address printed in the terminal if you set PORT. Keep the terminal running. After a settings change, press Ctrl+C and restart the server. Live Server and opening HTML directly skip the backend. The local server does not need Vercel CLI or Windows symlinks.

## Check the running version

The opening page should say **Understand your medical report** with a **Choose file** button. If it says **Make sense of a lab report**, the older sample site is running. Close that development server in its terminal with Ctrl+C, open the new project directory and start it there. Keep any private settings in .env.local next to the new package.json.

You can check the running site from a second terminal after installing the Chromium test browser. Run `npx.cmd playwright install chromium` once, then `npm.cmd run test:site -- 3000`. Use your actual port number. The test reports whether the server has a Gemini key. A configured key still needs a live request to verify provider access.

## Try it with fictional data first

* Without a key, **Try a sample report** shows a built-in example with two practice questions and prepared answers. File preview and covering also work locally. Without a configured key, Explain stops at a readiness check before transferring the images.
* With a key, choose test/fixtures/sample.pdf, a fictional two-page lab report. On the first page select Hide details, drag a rectangle over the example name and ID, and choose Done. Choose Review next page. Check the other page and select English or اردو. Confirm consent, then press Explain. Compare the numbers, units and page references with the file. The fictional photo.jpg tests the image path.
* Zoom in and scroll to inspect small text. Turn off drawing with Done before scrolling again. Undo affects the last cover on the current page. Review and resend if you want the other language. Changing the switch by itself does not send data.
* Print is optional. **Clear and start over** removes the working copy, answer and chat from the page. Close print previews, remove downloaded copies and clear shared devices separately.

## Ask a question about an uploaded report

1. Once the explanation appears, choose **Ask a question** or scroll below the findings. Use **Reply in** to choose English or اردو. You can change the reply language between questions without uploading the pages again.
2. Type a question or choose one of the suggested questions. For the fictional PDF, try “What does hemoglobin measure?” Press **Send** or Enter. Shift+Enter adds a line. Each message can contain up to 600 characters. Leave out names, addresses, record numbers and other identifying details.
3. Switch the reply language to اردو and ask “کیا یہ نتیجہ رپورٹ میں دی گئی حد کے اندر ہے؟” The assistant can use the previous question to understand what “this result” means. Select a page and test name below an answer to return to that finding. Check the original file for errors, including units, decimals and omitted results.
4. **Stop** cancels waiting and returns the question to the box. **Clear chat** keeps the report open. Reviewing the pages again, clearing the report or reloading the page ends the conversation. Print includes the explanation only.

The chatbot works with the findings extracted in the first step. It cannot read a missing row or check the original images. If a detail is missing, check your copy with a health professional. Each AI follow-up uses another Gemini request and can consume quota. Both features use the same server key.

## What can be uploaded?

One PDF of up to six pages, or one JPG, PNG or WebP image, up to 12 MiB. Use a clear copy of a **written** medical report. For multiple related pictures, combine them into one PDF first. Unlock a protected PDF locally. Export HEIC photos as JPEG. Use a current Chrome, Edge, Firefox or Safari version. Automated checks used Chromium.

PDF.js runs locally in a browser worker. The browser renders pages up to 2200 pixels on the long edge. It draws covers over the pixels and sends JPEG images of the reviewed pages. The original PDF, hidden text layer, filename and photo metadata are left out of the request. Very detailed pages may exceed the combined image budget of about 3 MB after compression. If prompted, send fewer pages at once. No page is silently dropped by the app. The AI may miss text and is asked to label incomplete readings. A single answer covers up to 30 findings. Review important values against the original.

## Privacy and medical limits

* Start with the fictional fixtures. Remove identifying details **on every page**, including headers, QR codes and handwritten notes. Covering is manual and can miss details. Contents can still be sensitive after removing names. Never use someone else's document without authorization.
* Google prohibits sensitive or personal data on its unpaid Gemini services. Only use real information with a service and deployment approved for that data. Check [Gemini API terms](https://ai.google.dev/gemini-api/terms), local requirements, account eligibility and retention. A paid account alone does not establish compliance. If unsure, keep using synthetic files. The app cannot determine your account tier.
* After consent, the server receives the images and sends them inline to Google Gemini. When you press Send, Gemini receives the question, the extracted summary, limitations, findings and the last five completed question and answer pairs at most. Chat requests omit page images. The app keeps reports, questions and replies in memory and does not save them in MongoDB, browser storage, logs or URLs. Google and your hosting provider have their own policies. Clearing or cancelling cannot recall pages or messages already sent.
* The site is a coursework prototype. It does not provide clinical care. The AI can misread numbers, decimal points, units and languages. Ask a qualified professional to explain decisions. Use under appropriate supervision. Do not depend on this for emergencies.

## Assignment walkthrough

| File | Role |
| --- | --- |
| public/index.html, index.css, report.css | Single upload screen, mobile layout and Urdu direction |
| public/report.js | Language switch, page review, cover tool, consent, cancellation and results |
| public/pages.js | Loads a local PDF or image, paints solid covers and encodes reviewed pixels |
| public/reading.js | English and Urdu messages, static sample, text-only rendering and page references |
| public/measurements.js | Keeps values, ranges and units in left-to-right order inside Urdu sentences |
| public/chat.js, public/chat.css | Follow-up form, language choice, recent exchanges and links to findings |
| api/chat.js, lib/chat.js | Validate the report context, ask Gemini a follow-up and check the referenced findings |
| lib/gemini.js, lib/private-api.js | Shared Gemini connection, timeouts, privacy headers and errors |
| api/report.js | GET readiness, POST validation, request concurrency limit, no-store response and safe errors |
| lib/report.js | Shapes Gemini request, validates output and rejects unreadable or unrelated submissions |
| public/pages/html/results.html and sample.html | Previous test library, temporary shortlist and individual fictional examples |
| api/explain.js, lib/agent.js, lib/mongodb.js | Fictional test examples only. Read/write the Atlas sample cache |
| public/pages/html/community.html, public/formValidation/ | Health tips, clinic lookup and local visit form |
| build.js and server.js | Copy PDF.js and fonts from npm and serve local files and API routes |

The report request is POST /api/report with JSON containing language ("en" or "ur"), consent (true) and pages (an array of Base64 JPEG strings). This upload request has no free-text questions, remote file URLs or patient identity fields. The interface creates all payloads. A successful result includes a summary, findings with source page numbers, possible reading limitations and questions. Text is rendered via textContent. If an AI service fails the upload flow displays an error. Only the separate fictional examples can fall back to prepared text.

The follow-up request is POST /api/chat. The browser sends the selected language, question, report and recent history as JSON. The server checks the fields and sizes, assigns each finding a number and requests a structured answer from Gemini. It checks each returned reference against the current list. The references help with navigation. They cannot verify the medical accuracy of an answer. The model is instructed to identify requests for diagnosis, treatment, emergencies, missing information and unrelated topics. The server uses prepared responses in the selected language for these categories. The model may misclassify a request.

## Atlas and Vercel

1. Use your existing Atlas cluster. Give a database user read/write access to medexplain, allow the deployment’s outbound network, and URL-encode credentials in the Drivers connection string. Use MONGODB_URI on the server. No new cluster is necessary.
2. Follow Test library → Explain this test and request one fictional explanation. Check the /api/explain response in Network for stored true. Check medexplain.explanations in Atlas. A saved AI response is reused when you repeat that example and language. Uploading a personal report never uses this collection.
3. In Vercel select the folder containing package.json as the project root. Use framework Other. The included vercel.json runs npm run build and serves public/. Keep api/ alongside public/. Configure the variables from .env.example privately in Preview and Production. Redeploy after changes.
4. Test privately with the fictional PDF first. Limit access to approved users, use HTTPS, enforce authentication and rate limits at your hosting layer, set API spending quotas, and disable body logging and session recording before considering sensitive uploads. The per-instance concurrency cap does not provide authentication or a global quota. No public deployment is included.

## Troubleshooting

* Missing settings or rejected credentials — confirm the key is set on the server, the selected model is enabled and the service is available to the account. Restart after editing .env.local.
* Busy or timed out — check quota, try again later or split the report. Avoid repeatedly submitting a sensitive report.
* PDF preview fails — rerun npm.cmd ci and npm.cmd run dev, update the browser, then try a clear photo or unprotected PDF.
* Port in use — in PowerShell run `$env:PORT=3001` and then restart.

See TESTING.md for the test commands, CHANGES.md for the implementation history and AI_PROMPTS.md for the prompt record.
