# speedhumanizer-mcp

MCP server for the [SpeedHumanizer](https://speedhumanizer.ai) AI humanizer. Humanize AI-generated text so it reads naturally and passes AI detectors, and check text with an AI detector, straight from Claude Desktop, Cursor, VS Code, Windsurf or any MCP client.

This package runs locally over stdio and relays requests to the hosted server at `https://speedhumanizer.ai/mcp`. If your client supports remote MCP servers, you can also connect to that URL directly (Claude and ChatGPT can sign in with OAuth, no key needed).

## Tools

| Tool | What it does | Cost |
|---|---|---|
| `humanize_text` | Rewrites AI text so it sounds human-written and scores lower on detectors like GPTZero and ZeroGPT (results vary). Optional `mode: "paraphrase"`. Every result includes a report: AI score after the rewrite, length change, which numbers were kept, lost or added, and words left. | 1 word of balance per input word |
| `get_humanize_result` | Fetches a rewrite that was still running when `humanize_text` returned. | Free |
| `humanize_document` | Humanizes a whole Word `.docx` and keeps its formatting. Pass `file_path` (a file on your computer), `file_url` or `file_base64`. Headings, references and short lines are skipped for free. | 1 word per rewritten word |
| `get_document` | Progress of a document. When it is done you get a download link; add `save_to` (a file or folder) to save the result on your computer. | Free |
| `start_document` | Starts a document uploaded with `start: false`, or resumes one that paused when you ran out of words. | Free |
| `detect_ai_text` | AI likelihood (0 to 1) for the whole text and each paragraph. English only. | Free |
| `readability_score` | Flesch reading ease, grade level and the longest sentences. Works without an API key. | Free |
| `get_balance` | Your account email and words left. | Free |

Every new account includes free words.

Example prompt: *"Humanize ~/Documents/client-report.docx and save the result to ~/Documents when it's done."*

## Setup

1. Create an API key at https://speedhumanizer.ai/ai-humanizer-api
2. Add the server to your client.

### Claude Desktop, Cursor, Windsurf

```json
{
  "mcpServers": {
    "speedhumanizer": {
      "command": "npx",
      "args": ["-y", "speedhumanizer-mcp"],
      "env": { "SPEEDHUMANIZER_API_KEY": "YOUR_API_KEY" }
    }
  }
}
```

### VS Code

```json
{
  "inputs": [{ "type": "promptString", "id": "speedhumanizer-key", "description": "SpeedHumanizer API key", "password": true }],
  "servers": {
    "speedhumanizer": {
      "command": "npx",
      "args": ["-y", "speedhumanizer-mcp"],
      "env": { "SPEEDHUMANIZER_API_KEY": "${input:speedhumanizer-key}" }
    }
  }
}
```

### Claude Code

```bash
claude mcp add speedhumanizer --env SPEEDHUMANIZER_API_KEY=YOUR_API_KEY -- npx -y speedhumanizer-mcp
```

## Environment variables

| Name | Required | Description |
|---|---|---|
| `SPEEDHUMANIZER_API_KEY` | Yes, for tool calls | Your API key. Without it the tools are listed but return setup instructions. |
| `SPEEDHUMANIZER_MCP_URL` | No | Override the server URL (default `https://speedhumanizer.ai/mcp`). |

The older names `SPEEDAI_API_KEY` and `SPEEDAI_MCP_URL` are still accepted.

Requires Node.js 18 or newer. Pricing and limits: https://speedhumanizer.ai/ai-humanizer-api
