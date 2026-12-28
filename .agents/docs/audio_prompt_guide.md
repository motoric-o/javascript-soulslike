# Audio Prompt Guide (ElevenLabs)

Written December 26, 2026. This guide is for a session that writes ElevenLabs prompts for Mnelum Kingdom: sound effects first, then voice lines if there's time. The user generates and picks the audio.

**Decided by the user on December 26, 2026:**
- **Free plan.** 10,000 credits a month, shared by everything. Downloads are MP3 only, the use is non-commercial, and ElevenLabs must be credited.
- **No ElevenLabs music**, because the free plan can't download it. Skip Section 5 unless the plan changes.
- **The user has already browsed voices**, and none are Default voices. Ask which voice belongs to which character before suggesting new ones.

**Deadlines:** feature freeze Saturday, January 9, 2027. Final deadline Tuesday, January 12.

The ElevenLabs facts were read from their site on December 26, 2026. The example prompts haven't been generated yet, so treat them as starting points.

---

## 1. Your job

1. Ask the user which sound, track or line to work on. If they have no preference, use the order in Section 8.
2. Read what the game needs (Section 2). Never guess what a sound is for from its file name.
3. Write the prompts in the format of Section 3.
4. The user generates them, listens and tells you what's wrong. Change one or two things per round, using the table in Section 4.
5. Record what worked in `.agents/docs/audio_prompts.md`, using Section 9. Create it the first time.

**Don't:**
- Edit game code. Adding a sound to the game is a coder task (Section 7).
- Say a sound is good. You can't hear it, so the user decides.
- Ask for the user's password or API key. They generate on the ElevenLabs website.
- Change the words of a story line. If a line doesn't fit its time, tell the user.
- Rename or delete files in `public/sounds/`.

## 2. What to read

| For | Read |
| :--- | :--- |
| Everything | Sections 1 to 3 and 5 of `.agents/docs/narration.md` |
| Which sounds play, and when | `SOUND_BANK` in `Game/audio/SoundFX.js` |
| Combat sounds the user wants replaced | The listening table in Phase 6 of `.agents/plans/COMBAT_AND_ANIMATION_POLISH_PLAN.md` |
| How long an attack or its windup is | The moveset in `Game/data/enemies/movesets/`, and `references/animation_timing_sheet.md` of the handoff skill |
| Voice lines and their timing | `Game/data/cutscenes/*.js`, and Section 6 here |
| What a cutscene shows | `../docs/Weekly Handoffs/CUTSCENE_DESIGN_DRAFT.md` (outside the repo) |
| Memories and inscriptions | `.agents/docs/memories_and_inscriptions.md` |

`.agents/plans/SOUND_ASSETS_PLAN.md` is outdated. Many sounds it calls missing are in the game now.

**Before each request, know:** what makes the sound, what it's made of, where it happens, how heavy it is, how long it may last, what plays at the same time, and how often the player hears it.

## 3. The sound of Mnelum

**In one sentence:** an abandoned kingdom that couldn't let go of its grief, heard from far away and through old stone.

| Always | Never |
| :--- | :--- |
| Dark, heavy, worn, close to real | Bright, shiny, cartoonish, arcade |
| Old iron, stone, leather, cloth, ash, breath | Clean new steel, electronic beeps, sci-fi |
| Quiet with a few big moments | Everything big all the time |
| Sad before scary | Horror screams, jump scares |
| Low and middle tones, soft highs | Sharp highs, glitter, sparkle |

Game sounds such as item pickups are where this went wrong before: they sounded cheerful. A pickup here is a small, sad discovery, not a reward jingle.

| Subject | Sound world |
| :--- | :--- |
| **Memories and echoes** | Soft breath, faint distant voices without words, glass-like hum in a low register. Warm when cherished, thin and unstable when painful |
| **Forest** | Damp, overgrown, distant birds, old wood |
| **Castle Town** | Empty streets, wind through stone, ash |
| **Lower Kingdom** | Deep, still, drips, long stone echoes |
| **Main chamber** | Vast, round, shallow water, almost holy |
| **Royal Guards** | Old plate armor, disciplined, tired human voices |
| **Remnants** | Once people. Growls with a trace of grief, wet and hollow, no words |
| **Geron** | Halberd, heavy armor, order and authority. Human |
| **The King** | Ancient, slow, solemn. Sounds like more than one person without being a monster |
| **First Remnant** | Orin's shape, with the King's weight and black fog behind it |

**Write prompts in this form.** One block per sound:

```text
Name:       heavy swing, version A
Goes to:    swingHeavy (public/sounds/Combat/Swings/Greatsword/)
Prompt:     <what the user pastes>
Settings:   model, duration, loop, prompt influence
Why:        <one line: which part of the game this answers>
Listen for: <what would make it wrong>
```

Give 2 or 3 versions that differ in one clear way, such as weight, material or distance. Put each prompt in its own code block so it can be copied.

---

## 4. Sound effects

### Settings

| Setting | Use |
| :--- | :--- |
| Model | **SFX v3** (`eleven_text_to_sound_v3`). v2 will be removed on March 1, 2027 |
| Duration | Always set it. The docs price it at 40 credits per second, against 200 credits for automatic length, so short sounds cost less. Safe minimum 0.5 s, maximum 30 s |
| Looping | On for ambience, hums and machines. Off for everything else |
| Prompt influence | Start at the default 30%. Raise it if the result ignores the prompt, lower it for more variety |
| Format | MP3 on the free plan |

**Budget:** a 0.5 s sound at a set length should cost about 20 credits, against 200 at automatic length. Check the first one in the app. Finish one sound before starting the next, and leave about 3,000 credits if voice lines are planned.

### Writing the prompt

- Describe **action, material, place and mood**, not a category. "A heavy greatsword cuts slowly through the air" is better than "sword swing sound effect".
- Order: **main sound → material and weight → how it ends → space**.
- One event per sound. Make layers, such as a hit and its thud, separately. The game already plays `hitThud` under every hit.
- Exact counts aren't reliable. Don't ask for "three hits".
- Useful words: *one-shot, impact, whoosh, drone, ambience, foley, close, dry, muffled, distant*.
- **Combat sounds must be dry.** The game plays them in the world, and built-in echo turns a fight to mud. Echo belongs in ambience and cutscenes.
- **They must start at once.** Ask for "immediate attack, no lead-in". Silence at the start makes a hit feel late.
- There's no box for things to avoid. Add "no music, no voices" to the prompt when it matters, and check if it helps.
- Don't write the names of games, films or people. Describe the sound instead.

### How long

| Sound | Length |
| :--- | :--- |
| Light swing, punch, block, hit | 0.5 s |
| Heavy swing | 0.6 to 0.9 s |
| Parry, guard break, posture break | 0.5 to 1.2 s |
| Hurt or attack grunt | 0.5 to 0.8 s |
| Boss attack voice | 0.8 to 1.2 s, loudest within the first 0.3 s |
| Roar, phase change, defeat | 2 to 5 s |
| Pickup, menu | 0.5 to 1 s |
| Ambience and hums | 20 to 30 s, looping |

The game changes the pitch a little on each play, but a sound heard every few seconds still needs **3 or more versions** with the same weight and loudness. Get one right first. Then reuse its prompt and change only a small detail.

### Example prompts

Heavy swing, 0.8 s:
```text
A massive old iron greatsword swings once through the air, slow and heavy, a deep low whoosh with a faint dull metal hum at the end. Close, dry, immediate attack, one-shot, no impact, no music.
```

Item pickup, 0.8 s:
```text
A small worn metal keepsake is lifted from dusty stone, soft cloth rustle, then a faint low breath of air like a fading memory. Quiet, intimate, melancholic, dry, one-shot. No chime, no sparkle, no music.
```

Remnant hurt, 0.7 s:
```text
A hollow creature that was once a man recoils in pain, a short broken growl with a trace of a sob underneath, wet and breathy. Close, dry, immediate attack, one-shot, no words.
```

First Remnant's shockwave, 1.5 s:
```text
A huge sword is driven into wet stone and a low wave of dark force rolls outward, deep ground impact followed by a rushing wall of heavy air and ash. Powerful low end, short dark tail, one-shot, no music.
```

Memory Echo hum, 25 s, looping:
```text
A very soft low glassy hum, slowly breathing in and out, with faint distant voices that never form words. Peaceful and sad, steady volume, seamless ambience, no melody.
```

### When it's wrong

| The user hears | Change |
| :--- | :--- |
| Too bright or cheap | Name the material: old iron, damp stone, thick leather. Add "muffled highs, dark tone" |
| Sounds like a cartoon or arcade game | Remove "magic", "fantasy" and "epic". Describe only physical things |
| Too weak | Add weight and size ("two-handed, taller than a man"), and "deep low end" |
| Too long or echoing | Shorter duration, "dry, close, dead room, stops abruptly" |
| Starts late | "Immediate attack", or cut the silence afterwards |
| Several sounds at once | Keep one action, remove the rest |
| Ignores part of the prompt | Shorten it to the most important 10 to 15 words, or raise prompt influence |
| Versions sound too different | Raise prompt influence and change fewer words |

---

## 5. Music

**Not in use on the free plan.** The user finds the music elsewhere. The table of missing tracks below still works as a search brief.

### Rules that matter

- **Never write** the name of an artist, composer, song, album, publisher or record label in a prompt. ElevenLabs' terms forbid it. Leave out game titles too.
- Always write **"instrumental only"**. Otherwise most prompts produce lyrics. A choir without words is fine: ask for "wordless choir".
- Don't upload the soundtrack files we already have as an audio reference. That feature is meant for music you made yourself.

### Writing the prompt

Answer five questions, or the model picks the most average answer: **genre, mood, instruments, tempo, production**. Then describe the order: "start with just..., then..., bring in...".

- Give a BPM and a key. The model follows both closely, which makes loops and phase changes easier.
- **The tracks must loop.** The docs describe no loop switch for music. Ask for "steady tempo, no fade-in, no fade-out, same energy at the start and the end". The user then cuts it at whole bars: one bar of 4/4 lasts `240 ÷ BPM` seconds.
- Leave room for combat sounds. Avoid constant crashing cymbals and busy high strings.
- Boss music starts after the intro cutscene, so it can begin strong.

### What's missing

| Track | Story | Direction | Length |
| :--- | :--- | :--- | :--- |
| **Main menu** | A kingdom that only exists because it's remembered | Lonely and still. Solo cello or low woodwind, distant wordless choir. 50 to 60 BPM | 2 to 3 min |
| **The King** | A tired god who carries everyone's sorrow | A funeral that turns into a duel. Pipe organ, low male choir, slow heavy drums. 70 to 80 BPM | 2 min |
| **The First Remnant** | Orin fights what he could become | The King's theme broken apart, faster and personal. Solo violin or cello against choir and drums. 100 to 120 BPM, **same key as the King** | 3 min |

Boss music already exists for Geron, and the First Remnant has a 19.5 s transition track. Ask the user to describe their mood, so the new tracks fit.

Example, the King:
```text
Dark gothic orchestral boss battle, instrumental only, 72 BPM, D minor. Solemn and tragic, not heroic. Start with just a low pipe organ and a slow funeral drum, then bring in a wordless low male choir, then heavy low strings and deep war drums. Vast stone cathedral sound, dark warm mix, restrained highs. Steady tempo, no fade-in, no fade-out.
```

---

## 6. Voice lines

**Check with the user first.** On December 20 they decided the game has no spoken dialogue, only text. They're now considering it. Lines with exact timing are the riskiest audio to add this close to the freeze, so suggest one cutscene as a test: **the King's intro**.

### Settings

- **Model: Eleven v4.** It follows acting directions in square brackets.
- **Voices:** start with the ones the user picked. A community voice can be taken down by its owner, so finish and download a character's lines together. If none fits, use Voice Design. Only copy a real person's voice with their permission.
- **Stability:** lower gives more emotion, higher is steadier but can sound flat. Start in the middle.
- **Speed:** 0.7 to 1.2. Stay between 0.9 and 1.1 if possible.

- **Cost:** roughly one credit per character, directions probably included. One take of all 32 lines is about 1,200 credits.

### Designing the voices

Only needed for a character without a picked voice. The table below still describes how each one should sound.

ElevenLabs recommends this form:

```text
Native <language>. <Gender>, <age range>. <Quality level>.
Persona: <2 to 5 words>. Emotion: <2 to 3 adjectives>.
<1 or 2 sentences about the voice, its speed and delivery>
```

Leave out effect words such as "reverb" and "echo", because they make the voice worse. Add effects afterwards.

The ages and accent below are suggestions. **Ask the user to confirm them before generating.** One accent for everyone makes the kingdom feel like one place.

| Character | Voice | How they speak |
| :--- | :--- | :--- |
| **Orin** | Man, 30s, low and slightly rough | Few words, never raises his voice. Tired, but certain. He has already decided |
| **Geron** | Man, late 40s to 50s, deep and commanding | Polite contempt that covers hurt. He thinks he's the one who was betrayed |
| **The King** | Very old man, deep and dry | Slow, as if praying. Grief, not rage. He doesn't need to threaten |
| **First Remnant** | **Orin's voice**, because it takes his form | Colder and slower than Orin, and at the end almost pleading. It wants to be remembered |
| **Narrator (prologue)** | Not decided | The user must choose who speaks: a neutral voice, the King or an old Orin |

For the First Remnant, generate the line once with Orin's voice and once with the King's, then place the King's version quietly underneath.

Example, the King:
```text
Native English, British. Male, 70s. Studio quality.
Persona: ancient grieving king. Emotion: solemn, weary, resigned.
A deep, dry, weathered voice that speaks slowly and quietly, as if in prayer, with long breaths between thoughts. Calm authority, never shouting.
```

### Directing a line

- Put a short direction before the line: `[low, weary, almost a whisper]`. Describe the **voice**. Words that could be a noise may become a sound effect.
- Pause with `...`, `[short pause]` or `[long pause]`. v4 doesn't understand `<break>` tags.
- CAPITALS add stress. Use them rarely here.
- Keep it restrained. One direction per line is usually enough.
- Generate a character's whole scene in one go so the mood stays even, then cut it into one file per line.
- For a name it says wrong, v4 reads IPA between slashes. **Ask the user how to say Mnelum, Orin and Geron.** Nothing in the documents says so.

Example, the King's intro:
```text
[low, weary, as if in prayer] They still whisper. [short pause] Every sorrow this kingdom ever buried.
```

### The lines and their time

**On screen** is how long the subtitle shows. **Until the next line** is the hard limit, because voices would overlap after that. Everything runs at 30 fps. The text is copied from `Game/data/cutscenes/`. If a file there has changed, the file is right.

**Geron's intro**

| Who | Line | On screen | Until the next line |
| :--- | :--- | :--- | :--- |
| Geron | "Well, look who has returned." | 2.0 s | 2.1 s |
| Geron | "I thought the kingdom had seen the last of you." | 2.7 s | 3.6 s |
| Orin | "Stand aside, Geron." | 1.4 s | 4.9 s |
| Geron | "Still the same, I see." | 1.7 s | 1.9 s |
| Geron | "Always believing yourself to be in the right." | 2.5 s | 3.1 s |
| Orin | "Move." | 1.4 s | 2.0 s |
| Orin | "I have no intention of fighting you." | 2.1 s | 3.1 s |
| Geron | "Then you should have stayed away." | 2.1 s | Last line |

**The King's intro**

| Who | Line | On screen | Until the next line |
| :--- | :--- | :--- | :--- |
| King | "They still whisper. Every sorrow this kingdom ever buried." | 4.2 s | 4.4 s |
| King | "The living chose to forget. Only I stayed to listen." | 3.3 s | 3.5 s |
| King | "Tell me, would silence bring you peace?" | 2.5 s | 2.7 s |
| King | "Then let us settle this." | 1.5 s | 6.2 s |
| King | "See where this foolishness takes you." | 2.8 s | Last line |

**The transformation.** The King speaks at first, and the voice becomes the First Remnant's when the fog clears.

| Who | Line | On screen | Until the next line |
| :--- | :--- | :--- | :--- |
| King | "The same wounds. The same silence." | 2.9 s | 3.2 s |
| King, in the fog | "Every shame, every regret." | 2.1 s | 3.4 s |
| King, in the fog | "I built a kingdom out of them." | 3.0 s | 3.7 s |
| First Remnant | "And you would call it foolish to stay." | 2.7 s | 3.2 s |
| First Remnant | "Where else would someone like us belong?" | 2.8 s | Last line |

**Ending: Verdant**

| Who | Line | On screen | Until the next line |
| :--- | :--- | :--- | :--- |
| First Remnant | "Was I truly wrong... to wish that someone would remember?" | 5.2 s | 6.7 s |
| Orin | "No. But it's okay." | 2.3 s | 2.9 s |
| Orin | "And I forgive you." | 2.7 s | Last line |

**Ending: Ashen**

| Who | Line | On screen | Until the next line |
| :--- | :--- | :--- | :--- |
| First Remnant | "And what of me?" | 1.7 s | 1.8 s |
| First Remnant | "After all that I have carried... will you simply let me disappear?" | 4.7 s | 5.8 s |
| Orin | "I cannot carry you forever." | 2.4 s | 3.6 s |
| Orin | "But that does not mean you never mattered." | 3.6 s | Last line |

**Ending: Enduring Kingdom**

| Who | Line | On screen | Until the next line |
| :--- | :--- | :--- | :--- |
| First Remnant | "Then you would preserve it?" | 2.1 s | 2.2 s |
| First Remnant | "Even knowing what it has become?" | 2.4 s | 2.5 s |
| First Remnant | "Even knowing what it has done to us?" | 2.3 s | 3.0 s |
| Orin | "I will not let it all be lost." | 2.4 s | 3.1 s |
| Orin | "Their Memories... their suffering... everything that brought us here." | 4.2 s | 6.5 s |
| First Remnant | "Then perhaps... you understand me after all." | 3.3 s | 8.2 s |
| Orin | "I will carry it all." | 2.3 s | Last line |

**Not timed yet:** the lines after both boss fights (in `narration.md`, GavMS adds them as dialogue) and the prologue, which has no finished cutscene. The prologue could be timed to the voice instead of the other way around.

If a voice is slightly too long, try speed 1.1 or a calmer direction first. Moving the subtitle times comes after that.

---

## 7. From ElevenLabs to the game

1. **Download** the MP3 right away.
2. **Clean up** in an audio editor such as Audacity: cut the silence at the start, fade the last few milliseconds, and match the loudness of the file it replaces.
3. **Check loops** by playing them twice in a row. MP3 can add a tiny gap at the join, so cut it in the editor.
4. **Export as `.ogg`**, like every other sound in the game. Mono for sounds placed in the world, stereo for music.
5. **Name it** in lowercase with a number, in the matching folder of `public/sounds/`, for example `Combat/Swings/Greatsword/heavy_swing_01.ogg`. Keep the old file until the user agrees to delete it.
6. **Record it** in `audio_prompts.md` (Section 9). The credits need the source.
7. **Add it to the game.** Combat sounds go through Phase 6 of the polish plan. FerdinandBrian adds the other sounds and the music. Nothing plays voice lines yet, so that needs its own plan.

The user judges every sound **in the game**, not only in the browser. A sound that is impressive alone is often too much in a fight.

### Plans and rights

| | Free | Starter ($6 a month, $1 for the first month until January 12) |
| :--- | :--- | :--- |
| Credits | 10,000 a month | 30,000 a month |
| Sound effects | About 50 at automatic length, MP3 only | About 150, MP3 and WAV |
| Music | **Can't be downloaded** | 30 minutes of downloads a month |
| Use | Personal, non-commercial only | Commercial license |
| Credit | **Required** | Not required |

- On the free plan, published audio must credit ElevenLabs, and their help page asks for "elevenlabs.io" in the title. Ask the user to check how that applies to a game's credits screen.
- A sound keeps the rules of the plan it was made on. Paying later may not free the older ones, so the credit stays required for everything made on the free plan.
- The game is a free college project, so the "Studio Game" limit in the music terms doesn't seem to apply. It only covers games that earn money.
- The credits should list ElevenLabs on any plan. The user should also check if the course has rules about AI-generated work.
- Their pages disagree on some limits, so trust the number shown in the app.

---

## 8. Suggested order

Ask the user which of these are still open.

1. **Sounds marked Replace** in the Phase 6 listening table. If it's empty, start with the frequent sounds that have only one file: `swingHeavy`, `playerHurt`, `postureBreak`, then `itemPickup` and `itemAcquired`, which don't fit the mood.
2. **Bosses:** a First Remnant attack voice of his own. He shares the normal Remnants' growl. His hurt, charge and shockwave sounds have files that aren't in the game yet, so listen to those before making new ones.
3. **Polish:** hums for the Memory Echo and the Spirit, and footsteps in the final arena's shallow water.
4. **Voice test, if there's time:** the King's intro.

FerdinandBrian also searches for missing sounds. Before starting on something outside combat and music, the user should tell him, so the work isn't done twice.

## 9. Record of finished audio

Use this in `.agents/docs/audio_prompts.md`. Add a row only for sounds the user kept.

| File | Made with | Plan | Date | Prompt and settings | User's note |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `Combat/Swings/Greatsword/heavy_swing_01.ogg` | SFX v3 | Free | Dec 27, 2026 | "A massive old iron greatsword..." 0.8 s, influence 30% | Example row, delete it |

Below the table, keep a short **What we learned** list: words that gave good results, words that gave bad ones, and the final voice settings of each character.

## Sources

- [Sound effects](https://elevenlabs.io/docs/overview/capabilities/sound-effects)
- [Music prompting](https://elevenlabs.io/docs/overview/capabilities/music/best-practices)
- [Speech prompting, including v4](https://elevenlabs.io/docs/overview/capabilities/text-to-speech/best-practices)
- [Voice Design](https://elevenlabs.io/docs/eleven-creative/voices/voice-design)
- [Voices](https://elevenlabs.io/docs/overview/capabilities/voices)
- [Pricing](https://elevenlabs.io/pricing)
- [Music terms](https://elevenlabs.io/music-terms)
- [Publishing generated content](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform)
