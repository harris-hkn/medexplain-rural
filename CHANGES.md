# Assignment 4.2.1 • browser and API checks

- Fixed the visual order of values in Urdu chat and report text. Chromium displayed the sample range as 16–12 even though the text read 12–16. A shared renderer keeps numbers with their units. Browser tests now compare on-screen positions.
- Added a test for an already running copy of the app. It checks the report route before starting so the older sample-only site is easy to spot.
- Fixed browser-tab icon requests on the test library, sample, community, visit and older upload pages. All now reference the same local brand image.
- Added three chat API tests covering separate simultaneous reports, a busy service with cancellation and recovery after a provider timeout. The chat and report prompts are unchanged.
- Updated TESTING.md with the verification commands, including the distinction between simulation and live provider access.

# Assignment 4.2 • English and Urdu follow-up chat

- Added **Ask a question** to each uploaded report. The chat has its own language choice, editable starter questions, an input, Send, Stop and Clear chat. Users can jump to a referenced finding or switch languages mid-conversation.
- Added /api/chat to the local Node server and Vercel. Both report endpoints share the Gemini connection, response handling and request limits. No additional key or database collection is needed.
- Limited follow-ups to the current extracted report and five recent exchanges. Chat stays out of the print view. Starting over or returning to page review removes messages and cancels pending replies. Sample mode uses two labelled practice questions.
- Added API and browser tests, an optional live follow-up using a fictional photo, and a prompt log. TESTING.md describes the coverage and limits.

# Assignment 4.1 • report uploads

- Simplified the homepage to a single drop area and language switch. Replaced the sidebar with compact navigation and preserved the test library, community, visit preparation and Atlas example cache. The original upload URL routes to the main reader or the requested sample.
- Added local PDF, JPG, PNG and WebP preview, page-by-page review and manual opaque covers. A follow-up layout check exposed a cropped desktop preview. Fit-page display is now the default, with optional zoom. Each page must be opened before consent and submission.
- Added a separate report API. Gemini receives only rendered pages for this workflow. Returned values, ranges, limitations, source page references and questions appear in English or Urdu. No personal report caching. Failed uploads do not silently use samples.
- Added a bilingual, clearly identified fictional example, print layout, cancel and clear controls. Self-hosted the PDF worker, fonts and supporting assets. Added a repeatable browser, API and optional provider verification path.
- Retained the Node development server to avoid dependency on Vercel CLI symlinks during Windows development. No changes were made to remote projects or account credentials.

# Earlier version • Assignment 4.0

## Baseline
The supplied WAD archive ends at Assignment3. No test runner, API, or database connection was included in that site. The Upload navigation led to a sample link, the instructions promised a file picker, and eight static results already had explanations. Kept the original examples, community guides and visit validation. Work in this copy does not incorporate local-only files from the Windows screenshots.

## Local runtime and integration
The Windows Vercel command failed while creating symlinks in its builder cache. Added a Node development server that uses the same API handler as Vercel without installing those builders. Only public/ is served. Kept credentials and documentation outside it.

## User experience
Replaced misleading upload instructions with a real selection flow. The original eight examples now use one shared catalog with Urdu explanations. Creatinine and hemoglobin can be explored without attaching a medical document. Range comparisons replace unsupported urgency labels. Search, sort, shortlist and details are still available. Each example opens the corresponding explainer. The example question travels via a URL fragment to the local visit form. The destination clears the fragment. Reset clears the summary. Added source labels for new AI, saved AI and built-in copy.

## Data
The API accepts only a listed example ID and en/ur. It reconstructs the sample server-side and never reads visit-form data. Saved AI responses use a fixed key per version, model, sample and language. The fallback has a separate key, so a temporary outage cannot overwrite AI output. Credentials stay server-side. A missing provider does not prevent study.

## Verification and follow-up fixes
Checked English and right-to-left Urdu on desktop and phone widths. Added the comparison back to the built-in response, disabled visit submission until local validation is installed, removed disruptive alerts, and softened the bright accent palette. Kept the team’s original illustration and navigation layout. Omitted six unused zero-byte teammate placeholders from the release. npm audit flagged the initial 6.x MongoDB driver. Updated to 7.10.1 and repeated the local database check. The Windows-friendly npm scripts use Node directly. No remote accounts or existing databases were modified.
