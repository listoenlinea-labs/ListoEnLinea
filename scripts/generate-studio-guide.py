#!/usr/bin/env python3
"""Offline narrator generator. Never invoked by the website or CI."""
import argparse
import base64
import json
import os
from pathlib import Path
import re
import time
import wave

ROOT = Path(__file__).resolve().parents[1]

def narration():
    source = (ROOT / "assets/js/studio-experience.js").read_text(encoding="utf-8")
    pairs = re.findall(r"title:'([^']*)', text:'([^']*)'", source)
    if len(pairs) != 4:
        raise RuntimeError("Expected exactly four guide steps; review the script.")
    return [" ".join(pair) for pair in pairs]

def generate(text, key, path):
    from websocket import create_connection
    ws = create_connection(
        "wss://api.openai.com/v1/realtime?model=gpt-realtime-2.1-mini",
        header=["Authorization: Bearer " + key], timeout=30,
    )
    def send(event):
        ws.send(json.dumps(event, ensure_ascii=False))
    def receive():
        msg = json.loads(ws.recv())
        if msg.get("type") == "error":
            raise RuntimeError("Realtime API returned an error; check model access and billing.")
        return msg
    try:
        deadline = time.monotonic() + 120
        while time.monotonic() < deadline:
            if receive().get("type") == "session.created":
                break
        else:
            raise TimeoutError("Session not created")
        send({"type":"session.update","session":{
            "type":"realtime", "output_modalities":["audio"],
            "audio":{"output":{"format":{"type":"audio/pcm","rate":24000},"voice":"cedar"}},
            "instructions":"Eres un locutor de marca. Voz masculina cálida, natural, profesional, acento mexicano neutro. Pausas breves, sin tono de anuncio exagerado. Lee exactamente el guion indicado y nada más."
        }})
        while time.monotonic() < deadline:
            if receive().get("type") == "session.updated":
                break
        else:
            raise TimeoutError("Session update not acknowledged")
        send({"type":"response.create","response":{
            "input":[], "output_modalities":["audio"],
            "instructions":"Lee exactamente este texto en español de México, sin añadir palabras: " + text
        }})
        chunks = []
        while time.monotonic() < deadline:
            msg = receive()
            if msg.get("type") == "response.output_audio.delta":
                chunks.append(base64.b64decode(msg["delta"], validate=True))
            if msg.get("type") == "response.done":
                if msg.get("response", {}).get("status") != "completed":
                    raise RuntimeError("Narration did not complete")
                break
        else:
            raise TimeoutError("Narration timed out")
        pcm = b"".join(chunks)
        if not pcm or len(pcm) % 2:
            raise RuntimeError("Empty or invalid PCM")
        tmp = path.with_suffix(".wav.tmp")
        with wave.open(str(tmp), "wb") as out:
            out.setnchannels(1)
            out.setsampwidth(2)
            out.setframerate(24000)
            out.writeframes(pcm)
        tmp.replace(path)
    finally:
        ws.close()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--generate", action="store_true", help="Make four billable API requests.")
    args = parser.parse_args()
    texts = narration()
    if not args.generate:
        for i, text in enumerate(texts, 1):
            print(f"{i}: {text}")
        return
    key = os.environ.get("OPENAI_API_KEY")
    if not key:
        parser.error("Set OPENAI_API_KEY privately in your local shell.")
    for i, text in enumerate(texts, 1):
        path = ROOT / "assets/media" / f"guide-{i}.wav"
        if path.exists():
            print("Already exists, skipping:", path.name)
            continue
        generate(text, key, path)
        print("Created:", path.name)
    print("Listen to all four files before enabling them in studio-media.json.")

if __name__ == "__main__":
    main()
