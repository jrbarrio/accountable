"""What the Copilot's tests share: scripted replies from the stand-in model, and reading the chat's events."""

import json


def says(text: str) -> dict:
    return {"content": text}


def calls(*tools: tuple[str, dict], text: str | None = None) -> dict:
    """A reply in which the model asks for tools, each as a (name, arguments) pair."""
    made = [
        {"id": f"call_{number}", "type": "function", "function": {"name": name, "arguments": json.dumps(arguments)}}
        for number, (name, arguments) in enumerate(tools)
    ]
    return {"content": text, "tool_calls": made}


def chat(client, *texts: str, **options):
    """Asks the Copilot, and gives its events. Several texts are a conversation that ends with the last."""
    messages = [{"role": "user" if i % 2 == 0 else "assistant", "content": text} for i, text in enumerate(texts)]
    response = client.post("/api/copilot/chat", json={"messages": messages}, **options)
    assert response.status_code == 200, response.text
    return [json.loads(line) for line in response.text.splitlines()]


def kinds(events: list[dict]) -> list[str]:
    return [event["type"] for event in events]


def answer(events: list[dict]) -> str:
    return next(event["text"] for event in events if event["type"] == "text")


def error_event(events: list[dict]) -> dict:
    return next(event for event in events if event["type"] == "error")


def error(events: list[dict]) -> str:
    return error_event(events)["message"]


def tool_messages(sent: dict) -> list[dict]:
    """What the model was sent in reply to its tool calls"""
    return [message for message in sent["body"]["messages"] if message["role"] == "tool"]


def use_tool(client, model, name: str, **arguments):
    """Has the model call one tool, and gives its events and what the model was told the tool found."""
    model.script = [calls((name, arguments)), says("Done.")]
    events = chat(client, "Do it")
    [told] = tool_messages(model.requests[-1])
    return events, json.loads(told["content"])
