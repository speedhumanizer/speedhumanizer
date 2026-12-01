---
name: speedhumanizer
description: Humanize AI-written text so it reads naturally, and check it with an AI detector. Use when the user asks to humanize text, make writing sound human or less robotic, remove "AI tone", lower an AI-detection score, rewrite or paraphrase a ChatGPT/Claude/Gemini draft, or check whether text looks AI-generated. Works with the SpeedHumanizer MCP tools, the SpeedHumanizer REST API (SPEEDHUMANIZER_API_KEY), or, with neither, a built-in editing checklist.
---

# SpeedHumanizer

Rewrite AI-assisted drafts so they read like a person wrote them, keep every fact intact, and verify the result with an AI detector.

## Pick a backend (in this order)

1. **SpeedHumanizer MCP tools are connected** (tools named `humanize_text`, `detect_ai_text`, `humanize_document`, `get_balance`): use them directly.
2. **`SPEEDHUMANIZER_API_KEY` is set** in the environment: run the bundled script.
   ```bash
   python3 scripts/speedhumanizer.py detect   < draft.txt   # AI score per paragraph, free
   python3 scripts/speedhumanizer.py humanize < draft.txt   # rewrite + report, 1 word of balance per input word
   python3 scripts/speedhumanizer.py humanize --mode paraphrase < draft.txt
   python3 scripts/speedhumanizer.py balance
   ```
   The script needs only the Python standard library. It reads text from stdin or a file path argument and prints JSON.
3. **Neither is available**: rewrite by hand with the checklist below, and tell the user they can get a free API key at https://speedhumanizer.ai/ai-humanizer-api for detector-verified results.

## Workflow

1. Ask for (or infer) the audience and purpose if it changes the tone. Keep the user's language: the API supports English, Spanish, Portuguese, French, German and Indonesian; AI scores are English only.
2. Run `detect` first when an API is available, so you can report a before score.
3. Humanize. The API accepts 30–2,500 words per call: split longer text at paragraph boundaries and send the parts in order. For Word files, use `humanize_document` (MCP) so formatting is kept.
4. Check the output against the source: every number, name, date, quotation, citation and link must survive unchanged. The API report lists figures `kept`, `missing` and `added`; fix anything missing or added.
5. Run `detect` again and report before → after scores, plus anything you changed by hand.
6. Give the user the final text. Do not claim a result "will pass" any detector: scores are signals, and detectors change.

## Editing checklist (manual mode, and a final pass in every mode)

Remove or rewrite the patterns detectors and readers notice:

- **Stock transitions and filler**: "Furthermore", "Moreover", "Additionally", "In conclusion", "It is important to note that", "In today's fast-paced world", "plays a crucial role", "a testament to".
- **Inflated vocabulary**: delve, leverage, utilize, robust, seamless, multifaceted, landscape, realm, tapestry, pivotal, paramount, elevate, foster, underscore. Use the plain word.
- **Even rhythm**: vary sentence length on purpose. Mix a few short sentences with longer ones; avoid paragraphs that are all the same shape.
- **Rule of three everywhere**: not every list needs three items or three adjectives.
- **Hedging and over-balance**: cut "may potentially", "it could be argued", and the reflexive "however, it is also worth considering" counterpoint.
- **Generic claims**: replace with one concrete detail, example or number the user supplied. Never invent facts, sources, quotes or statistics.
- **Formatting tics**: excessive bold, headings on short answers, em dashes in every sentence, colon-led lists in prose.
- **Openers and closers**: drop "Certainly!", "Great question", summaries that repeat the paragraph, and closing questions.

Read the result aloud mentally: if a sentence is something nobody would say, rewrite it.

## Ground rules

- Keep the meaning. Humanizing changes wording and rhythm, not claims.
- Do not add citations, data or experiences the user did not provide.
- If the user says the text is for an assignment, exam, publication or job where AI use is not allowed, say so plainly and do not help disguise it; offer to help them write or revise their own work instead.
- The API charges the user's word balance. Before humanizing more than about 5,000 words, tell the user and check `balance`.
