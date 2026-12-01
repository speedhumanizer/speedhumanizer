#!/usr/bin/env node
/**
 * speedhumanizer-mcp: stdio MCP server for SpeedHumanizer.
 *
 * It relays MCP JSON-RPC messages between a local MCP client (Claude Desktop, Cursor, VS Code, ...)
 * and the hosted server at https://speedhumanizer.ai/mcp, so the tool list always matches the hosted one.
 *
 * Environment:
 *   SPEEDHUMANIZER_API_KEY  required for tool calls. Create one at https://speedhumanizer.ai/ai-humanizer-api
 *   SPEEDHUMANIZER_MCP_URL  optional, defaults to https://speedhumanizer.ai/mcp
 *   (the older names SPEEDAI_API_KEY / SPEEDAI_MCP_URL still work)
 */
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { createInterface } from "node:readline";

const VERSION = "1.1.0";
const env = (name) => process.env[`SPEEDHUMANIZER_${name}`] || process.env[`SPEEDAI_${name}`] || "";
const MCP_URL = env("MCP_URL") || "https://speedhumanizer.ai/mcp";
const API_KEY = env("API_KEY").trim();
const KEY_HELP = "Set the SPEEDHUMANIZER_API_KEY environment variable in your MCP client config. Create a key at https://speedhumanizer.ai/ai-humanizer-api";
const TIMEOUT_MS = 150_000;
const LEGACY_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

let protocolVersion = "";

const log = (...args) => console.error("[speedhumanizer-mcp]", ...args);
const send = (msg) => process.stdout.write(`${JSON.stringify(msg)}\n`);
const errorReply = (id, code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });

/** Answer initialize locally when there is no key, so the client can still list tools and show setup help. */
function localInitialize(msg) {
  const asked = msg.params?.protocolVersion;
  return {
    jsonrpc: "2.0",
    id: msg.id,
    result: {
      protocolVersion: LEGACY_VERSIONS.includes(asked) ? asked : LEGACY_VERSIONS[0],
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: "speedhumanizer", title: "SpeedHumanizer", version: VERSION },
      instructions: `No API key configured. ${KEY_HELP}`,
    },
  };
}

async function forward(msg) {
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    "User-Agent": `speedhumanizer-mcp/${VERSION} (node ${process.version})`,
  };
  if (API_KEY) headers.Authorization = `Bearer ${API_KEY}`;
  if (protocolVersion) headers["MCP-Protocol-Version"] = protocolVersion;
  const res = await fetch(MCP_URL, { method: "POST", headers, body: JSON.stringify(msg), signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (res.status === 202 || msg.id === undefined) return null;
  if (res.status === 401) return errorReply(msg.id, -32001, API_KEY ? `Invalid or revoked API key. ${KEY_HELP}` : KEY_HELP);
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return errorReply(msg.id, -32603, `Unexpected response from ${MCP_URL} (HTTP ${res.status})`);
  }
}

const MAX_DOCX_BYTES = 10 * 1024 * 1024;
const expandPath = (p) => resolve(String(p).replace(/^~(?=$|[\\/])/, homedir()));
const toolError = (id, text) => ({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text }], isError: true } });

/** humanize_document with file_path: read the local file and send it as base64 (the hosted server cannot see this computer). */
async function inlineLocalFile(args) {
  const path = expandPath(args.file_path);
  if (extname(path).toLowerCase() !== ".docx") throw new Error(`Only .docx files are supported: ${path}`);
  const info = await stat(path).catch(() => null);
  if (!info?.isFile()) throw new Error(`File not found: ${path}`);
  if (info.size > MAX_DOCX_BYTES) throw new Error(`File is larger than 10 MB: ${path}`);
  const { file_path: _, ...rest } = args;
  return { ...rest, file_base64: (await readFile(path)).toString("base64"), file_name: basename(path) };
}

function fileNameFromDisposition(header) {
  const star = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(header ?? "");
  if (star) {
    try {
      return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ""));
    } catch {}
  }
  return /filename\s*=\s*"?([^";]+)"?/i.exec(header ?? "")?.[1] ?? "humanized.docx";
}

/** get_document with save_to: download the finished .docx and save it on this computer. */
async function saveDocument(doc, saveTo) {
  const res = await fetch(doc.downloadUrl, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`download failed (HTTP ${res.status})`);
  const data = Buffer.from(await res.arrayBuffer());
  let target = expandPath(saveTo);
  const isDir = /[\\/]$/.test(String(saveTo)) || (await stat(target).catch(() => null))?.isDirectory();
  if (isDir) {
    const name = basename(fileNameFromDisposition(res.headers.get("content-disposition")).replace(/[\\/]/g, "_"));
    target = join(target, name && name !== "." && name !== ".." ? name : "humanized.docx");
  }
  else if (extname(target).toLowerCase() !== ".docx") target += ".docx";
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, data);
  return target;
}

async function callTool(msg) {
  const name = msg.params?.name;
  const args = { ...(msg.params?.arguments ?? {}) };
  if (name === "humanize_document" && args.file_path) {
    try {
      msg = { ...msg, params: { ...msg.params, arguments: await inlineLocalFile(args) } };
    } catch (e) {
      return send(toolError(msg.id, e.message));
    }
  }
  const saveTo = name === "get_document" ? args.save_to : undefined;
  if (saveTo) {
    delete args.save_to;
    msg = { ...msg, params: { ...msg.params, arguments: args } };
  }
  const reply = await forward(msg);
  const doc = reply?.result?.structuredContent;
  if (saveTo && reply?.result && !reply.result.isError) {
    let note;
    if (doc?.status === "completed" && doc.downloadUrl) {
      try {
        note = `Saved the humanized document to ${await saveDocument(doc, saveTo)}`;
      } catch (e) {
        note = `Could not save to ${saveTo}: ${e.message}`;
      }
    } else {
      note = "The document is not finished yet, so nothing was saved. Call get_document again with save_to later.";
    }
    reply.result.content = [...(reply.result.content ?? []), { type: "text", text: note }];
  }
  if (reply) send(reply);
}

async function handle(msg) {
  const isRequest = msg.id !== undefined && typeof msg.method === "string";
  try {
    if (!API_KEY && isRequest) {
      if (msg.method === "initialize") return send(localInitialize(msg));
      // readability_score is free and works without an account
      if (msg.method === "tools/call" && msg.params?.name !== "readability_score") {
        return send({ jsonrpc: "2.0", id: msg.id, result: { content: [{ type: "text", text: KEY_HELP }], isError: true } });
      }
    }
    if (msg.method === "tools/call" && isRequest) return await callTool(msg);
    const reply = await forward(msg);
    if (msg.method === "initialize" && reply?.result?.protocolVersion) protocolVersion = reply.result.protocolVersion;
    if (reply && isRequest) send(reply);
  } catch (e) {
    log(`${msg.method ?? "message"} failed:`, e?.message ?? e);
    if (isRequest) send(errorReply(msg.id, -32603, `Could not reach ${MCP_URL}: ${e?.message ?? e}`));
  }
}

const pending = new Set();
const track = (p) => {
  pending.add(p);
  p.finally(() => pending.delete(p));
};

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  if (!line.trim()) return;
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return send(errorReply(null, -32700, "Parse error"));
  }
  for (const m of Array.isArray(msg) ? msg : [msg]) track(handle(m));
});
// stdin 关闭（客户端退出）后，等在途请求写完再退出
rl.on("close", () => {
  Promise.allSettled([...pending]).then(() => process.exit(0));
});
if (!API_KEY) log(`SPEEDHUMANIZER_API_KEY is not set: tools can be listed but not called. ${KEY_HELP}`);
