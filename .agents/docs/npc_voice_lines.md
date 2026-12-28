# NPC Voice Lines

Written December 28, 2026. The 12 spoken lines of the two camp NPCs, for a session that makes their voice lines. Nothing here is recorded yet.

- **How to write prompts:** follow `audio_prompt_guide.md` (Sections 1, 3 and 6). Where it differs from `audio_prompts.md`, the newer notes there win.
- **Source of the text:** `Game/data/npcDialogues.js`. If it differs from this file, the code is right.
- **Don't change the words.** If a line doesn't work when spoken, tell the user.

## When they are heard

Orin talks to an NPC at the forest camp. After the last line the NPC's menu fades in.

- **Introduction:** all three lines in order, only the first time in a game. If Orin dies before the end, it is told again.
- **Greetings:** every later visit plays **one** line, in turn. They are heard often, so keep them short and calm.
- Only the text is shown, without a name. The voice has to make clear who speaks.
- Orin doesn't answer. The player can go on to the next line early, and can walk and fight meanwhile.
- There is **no time limit**. Today a line stays on screen for 0.06 s per letter; with a recording, it stays as long as the recording.

## The Spirit

Opens the level-up menu ("Strengthen"). A white, see-through woman with long hair and a flowing gown, standing beside the Memory Echo. She is what remains of someone whose name is forgotten, and she exists only as long as someone remembers her. She weaves the Memories Orin collects into him.

**Voice (suggestion, the user decides):** a woman, soft and distant, slow, gentle without being cheerful. She has accepted that she will fade.

| Id | Used as | Line | On screen now |
| :--- | :--- | :--- | :--- |
| `spirit_intro_1` | Introduction 1 | "Footsteps... The forest had almost forgotten the sound." | 3.3 s |
| `spirit_intro_2` | Introduction 2 | "I am only what someone still remembers of me. My name left long before I will." | 4.7 s |
| `spirit_intro_3` | Introduction 3 | "The Memories you carry are heavy. Let me weave them into you, and you will stand a little longer." | 5.8 s |
| `spirit_greeting_1` | Greeting 1 | "The Memories cling to you. Shall I weave them in?" | 2.9 s |
| `spirit_greeting_2` | Greeting 2 | "You are still walking. Then let me lighten what you carry." | 3.5 s |
| `spirit_greeting_3` | Greeting 3 | "All strength belonged to someone, once. Do not forget them." | 3.5 s |

## The Blacksmith

Opens the weapon upgrade menu. A living man, not a ghost, who stayed at the camp's old forge after everyone else was gone. He strengthens weapons for Smith Shards and Memories.

**Voice (suggestion, the user decides):** a man, middle-aged or older, low and rough, dry and practical. Few words, with some warmth under them. He sounds more solid and closer than the Spirit.

| Id | Used as | Line | On screen now |
| :--- | :--- | :--- | :--- |
| `blacksmith_intro_1` | Introduction 1 | "Hm. Not many faces come by this camp anymore." | 2.7 s |
| `blacksmith_intro_2` | Introduction 2 | "I kept the forge warm. Old habit. Nobody was left to tell me to stop." | 4.1 s |
| `blacksmith_intro_3` | Introduction 3 | "Bring me Smith Shards, and Memories for my trouble. I'll see what that steel can still become." | 5.6 s |
| `blacksmith_greeting_1` | Greeting 1 | "Back in one piece. Let's see the blade." | 2.3 s |
| `blacksmith_greeting_2` | Greeting 2 | "Steel remembers every blow. Hand it here." | 2.5 s |
| `blacksmith_greeting_3` | Greeting 3 | "The forge is warm. What do you need?" | 2.2 s |

## Still to ask the user

- Which voice each NPC gets. Nobody has picked one yet.

"Memories" is the name of the game's currency, so it needs no special stress.

## Recordings

One MP3 per line, named after its id, for example `spirit_intro_1.mp3`. Suggested folders: `public/sounds/CutsceneLines/Spirit/` and `CutsceneLines/Blacksmith/`. Keep them inside `CutsceneLines/`, because the game recognizes voice lines by that folder.

All 12 lines together are about 720 characters, so one take of everything costs roughly that many credits, plus the acting directions.

## For the coder who adds them

1. Add an entry per line to `SOUND_BANK` in `Game/audio/SoundFX.js`, like `geronLastLine1`.
2. In `Game/data/npcDialogues.js`, replace each text with `{ text, voice, seconds }`, like `lastWords` in `Game/data/bosses/geron.js`. `voice` is the `SOUND_BANK` name and `seconds` the length of the recording. `SpokenLines.js` already plays this format.
3. **Needs a small fix first:** when the player goes on early, `SpokenLines.update()` starts the next recording without stopping the one that still plays, so two would overlap.
