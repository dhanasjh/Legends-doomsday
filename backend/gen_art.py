"""One-time generator for painted game backgrounds (Nano Banana)."""
import asyncio, base64, os, sys, uuid
from pathlib import Path
from dotenv import load_dotenv
from emergentintegrations.llm.chat import LlmChat, UserMessage

load_dotenv(Path(__file__).parent / ".env")
OUT = Path(__file__).parent / "static" / "game" / "assets"
STYLE = ("HD cartoon cinematic 2D video game background art, painterly, vibrant, dramatic lighting, "
         "wide 16:9 landscape, no text, no logos, no characters in foreground, original design.")
PROMPTS = {
    "bg_city": "Futuristic Metro City skyline at dusk under alien invasion: glowing skyscrapers, orange-magenta sunset sky, "
               "small alien drones in the distance, smoke plumes. Horizon in the lower third, open sky. " + STYLE,
    "bg_boss": "Ruined futuristic city plaza at night, a colossal purple-green alien command vehicle hovering in the stormy sky "
               "with glowing green energy beams, lightning, burning skyline silhouettes. " + STYLE,
    "menu_hero": "Epic key art of an ORIGINAL armored superhero named Titan Prime standing heroically on a rooftop at sunset over a "
                 "futuristic city: sleek blue metallic armor with gold trim, glowing cyan energy core on the chest, angular helmet "
                 "with glowing visor, golden triangular emblem, short cape. Alien ships in the sky. HD cartoon cinematic style, "
                 "hero on the right third, empty space on the left, no text, 16:9.",
}

async def gen(name, prompt):
    path = OUT / f"{name}.png"
    if path.exists():
        print("skip", name); return
    for attempt in range(3):
        try:
            chat = LlmChat(api_key=os.environ["EMERGENT_LLM_KEY"], session_id=str(uuid.uuid4()),
                           system_message="You are a game concept artist.")
            chat.with_model("gemini", "gemini-3.1-flash-image-preview").with_params(modalities=["image", "text"])
            _, images = await chat.send_message_multimodal_response(UserMessage(text=prompt))
            if images:
                path.write_bytes(base64.b64decode(images[0]["data"]))
                print("ok", name); return
        except Exception as e:
            print("err", name, attempt, str(e)[:200])
    print("FAILED", name)

async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    names = sys.argv[1:] or list(PROMPTS)
    await asyncio.gather(*(gen(n, PROMPTS[n]) for n in names))

asyncio.run(main())
