# SpeedHumanizer

[![SpeedHumanizer MCP connector](https://glama.ai/mcp/connectors/ai.speedhumanizer/humanizer/badges/score.svg)](https://glama.ai/mcp/connectors/ai.speedhumanizer/humanizer)

Agent Skill and MCP server for [SpeedHumanizer](https://speedhumanizer.ai), an AI humanizer and AI detector. Rewrite AI-assisted drafts so they read naturally, keep every fact intact, and check the result with an AI detector, from Claude, ChatGPT, Cursor, VS Code or any MCP client.

| Folder | What it is |
|---|---|
| [`skills/speedhumanizer`](skills/speedhumanizer) | Agent Skill (`SKILL.md`): workflow, editing checklist, and a stdlib-only Python client for the REST API |
| [`mcp`](mcp) | Source of the [`speedhumanizer-mcp`](https://www.npmjs.com/package/speedhumanizer-mcp) npm package, a stdio relay to the hosted MCP server |

## MCP server

The hosted server is at `https://speedhumanizer.ai/mcp` (streamable HTTP). Claude and ChatGPT can connect with OAuth, so no API key is needed; other clients send `Authorization: Bearer <API key>`.

**Claude Code**

```bash
claude mcp add --transport http speedhumanizer https://speedhumanizer.ai/mcp
```

**Clients that only run local servers** (Claude Desktop, Cursor, Windsurf) use the npm package:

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

Tools: `humanize_text`, `humanize_document` (Word .docx, formatting kept), `detect_ai_text`, `readability_score`, `get_balance` and helpers. See [`mcp/README.md`](mcp/README.md) for the full list and setup for VS Code.

Registry name: `ai.speedhumanizer/humanizer` in the [official MCP Registry](https://registry.modelcontextprotocol.io/).

## Agent Skill

```bash
npx skills add speedhumanizer/speedhumanizer
```

Or copy `skills/speedhumanizer` into `~/.claude/skills/`, or download the zip for Claude.ai from <https://speedhumanizer.ai/humanizer-skill> (steps on that page).

The skill uses the MCP tools when they are connected, the REST API when `SPEEDHUMANIZER_API_KEY` is set, and otherwise a built-in editing checklist, so it is useful without an account.

## API key and pricing

Create an API key at <https://speedhumanizer.ai/ai-humanizer-api>. New accounts include free words; detection and readability checks are free.

## Responsible use

Humanizing changes wording and rhythm, not claims. The skill tells the agent not to invent facts or sources, and not to help disguise work where AI use is not allowed. See the [acceptable use policy](https://speedhumanizer.ai/acceptable-use).

## License

[MIT](LICENSE)
