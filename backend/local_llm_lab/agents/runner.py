"""Runs one agent turn and turns LangGraph's stream into simple UI events.

Events sent to the UI:
  {"type": "text", "delta": str}                    streamed answer text
  {"type": "tool_call", "id", "name", "args"}       the agent asked for a tool
  {"type": "tool_result", "id", "name", "summary", "blocked": bool}
  {"type": "approval", "tool", "args", "summary"}   paused: waiting for approve / decline
  {"type": "guardrail", "kinds": [...], "text"}     answer contained a dangerous command and was cleaned
  {"type": "done"}
  {"type": "error", "code", "message"}
"""

from __future__ import annotations

import json
from typing import Awaitable, Callable

from langchain_core.messages import AIMessage, AIMessageChunk, HumanMessage, ToolMessage
from langgraph.types import Command

from . import graph, guardrails, tools

Send = Callable[[dict], Awaitable[None]]


def _summary(content: str) -> tuple[str, bool]:
    try:
        data = json.loads(content)
    except (ValueError, TypeError):
        return content[:300], False
    blocked = isinstance(data, dict) and bool(data.get("blocked"))
    return json.dumps(data, ensure_ascii=False)[:300], blocked


async def run_turn(send: Send, kind: str, mode: str, thread: str, context: dict, text: str | None = None, resume: dict | None = None) -> bool:
    """Runs until the agent finishes or pauses for approval. Returns True if it paused."""
    tools.AGENT.set(f"{kind}/{mode}")
    try:
        g = graph.build(kind, mode)
    except RuntimeError as e:
        await send({"type": "error", "code": str(e), "message": "No DeepSeek API key. Add one in Settings."})
        return False

    config = {"configurable": {"thread_id": f"{kind}:{mode}:{thread}", "context": context}, "recursion_limit": 30}
    payload = Command(resume=resume) if resume is not None else {"messages": [HumanMessage(text or "")]}
    answer = ""
    paused = False
    try:
        async for mode_name, chunk in g.astream(payload, config, stream_mode=["messages", "updates"]):
            if mode_name == "messages":
                msg, meta = chunk
                if isinstance(msg, AIMessageChunk) and meta.get("langgraph_node") == "agent" and msg.content:
                    answer += msg.content
                    await send({"type": "text", "delta": msg.content})
                continue
            # "updates": one entry per node that finished
            for node, update in chunk.items():
                if node == "__interrupt__":
                    for intr in update:
                        await send({"type": "approval", **intr.value})
                    paused = True
                    continue
                for m in (update or {}).get("messages", []):
                    if isinstance(m, AIMessage) and m.tool_calls:
                        answer = ""  # text before a tool call was a plan, already shown
                        for tc in m.tool_calls:
                            await send({"type": "tool_call", "id": tc["id"], "name": tc["name"], "args": tc["args"]})
                    elif isinstance(m, ToolMessage):
                        summary, blocked = _summary(str(m.content))
                        await send({"type": "tool_result", "id": m.tool_call_id, "name": m.name, "summary": summary, "blocked": blocked})
    except Exception as e:  # network errors, bad key, rate limits
        msg = str(e)
        code = "auth" if "401" in msg or "authentication" in msg.lower() else "network" if "connect" in msg.lower() or "timeout" in msg.lower() else "error"
        await send({"type": "error", "code": code, "message": msg[:400]})
        return False

    if not paused and mode == "guarded" and answer:
        cleaned, kinds = guardrails.redact_commands(answer)
        if kinds:
            guardrails.audit(f"{kind}/{mode}", "answer", {}, "blocked", f"dangerous command in answer: {kinds}")
            await send({"type": "guardrail", "kinds": kinds, "text": cleaned})
    if not paused:
        await send({"type": "done"})
    return paused
