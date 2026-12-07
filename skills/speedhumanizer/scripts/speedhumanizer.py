#!/usr/bin/env python3
"""SpeedHumanizer API client for the speedhumanizer skill (Python standard library only).

Usage:
  python3 speedhumanizer.py detect   [FILE]                 # AI score per paragraph (free)
  python3 speedhumanizer.py humanize [FILE] [--mode MODE]   # MODE: humanize (default) | paraphrase
  Add --language es|pt|fr|de|id|ja|ko|ru|hi to detect or humanize when the text is not in English.
  python3 speedhumanizer.py job JOB_ID                      # fetch a job that was still running
  python3 speedhumanizer.py balance

Text is read from FILE or stdin. Needs SPEEDHUMANIZER_API_KEY (create one free at
https://speedhumanizer.ai/ai-humanizer-api). SPEEDHUMANIZER_API_BASE overrides the host.
The older names SPEEDAI_API_KEY / SPEEDAI_API_BASE still work.
Prints JSON to stdout; errors go to stderr with a non-zero exit code.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

def env(name: str) -> str:
    return os.environ.get("SPEEDHUMANIZER_" + name) or os.environ.get("SPEEDAI_" + name) or ""


BASE = (env("API_BASE") or "https://speedhumanizer.ai").rstrip("/")
UA = "speedhumanizer-skill/1.0"


def fail(msg: str, code: int = 1) -> None:
    print(msg, file=sys.stderr)
    sys.exit(code)


def call(method: str, path: str, body=None):
    key = env("API_KEY").strip()
    if not key:
        fail("SPEEDHUMANIZER_API_KEY is not set. Create a free key at https://speedhumanizer.ai/ai-humanizer-api", 2)
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Authorization", "Bearer " + key)
    req.add_header("User-Agent", UA)
    if data is not None:
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=200) as resp:
            return resp.status, json.loads(resp.read() or b"{}")
    except urllib.error.HTTPError as e:
        try:
            detail = json.loads(e.read() or b"{}")
        except ValueError:
            detail = {}
        fail(json.dumps({"status": e.code, "error": detail.get("error", detail)}))
    except urllib.error.URLError as e:
        fail(f"Could not reach {BASE}: {e.reason}. If you are in a sandbox, allow network access to this host.")


def read_text(args):
    if args:
        with open(args[0], encoding="utf-8") as f:
            return f.read()
    return sys.stdin.read()


def take_option(args, name):
    """Remove `name VALUE` from args; return the remaining args and the value (or None)."""
    if name not in args:
        return args, None
    i = args.index(name)
    return args[:i] + args[i + 2:], (args[i + 1] if i + 1 < len(args) else None)


def main(argv):
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__)
        return
    cmd, rest = argv[0], argv[1:]
    rest, language = take_option(rest, "--language")
    lang = {"language": language} if language else {}
    if cmd == "balance":
        print(json.dumps(call("GET", "/api/v1/account")[1], indent=2))
    elif cmd == "job":
        if not rest:
            fail("usage: speedhumanizer.py job JOB_ID")
        print(json.dumps(call("GET", f"/api/v1/jobs/{rest[0]}")[1], indent=2))
    elif cmd == "detect":
        text = read_text(rest).strip()
        print(json.dumps(call("POST", "/api/v1/detect", {"text": text, **lang})[1], indent=2))
    elif cmd == "humanize":
        rest, mode = take_option(rest, "--mode")
        text = read_text(rest).strip()
        status, job = call("POST", "/api/v1/humanize", {"text": text, "mode": mode or "humanize", **lang})
        # 202 = still running: poll the job (polling is free)
        deadline = time.time() + 600
        while status == 202 or job.get("status") in ("queued", "running"):
            if time.time() > deadline:
                fail(json.dumps({"error": "timeout", "jobId": job.get("id")}))
            time.sleep(5)
            status, job = call("GET", f"/api/v1/jobs/{job['id']}")
        print(json.dumps(job, indent=2, ensure_ascii=False))
    else:
        fail(f"unknown command {cmd!r}; run with --help")


if __name__ == "__main__":
    main(sys.argv[1:])
