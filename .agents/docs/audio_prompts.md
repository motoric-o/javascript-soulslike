# Finished Audio

Audio the user kept. See `audio_prompt_guide.md` for how it's made. File names are filled in once the files are in `public/sounds/`.

## Voice: The King

Julian (Deep, Rich and Mature), Eleven v4, Stability 40%, Similarity 75%, Clone strength at the lowest, Language Auto, no effects. MP3 44.1 kHz. One line per generation. Free plan.

## King's intro (kept December 28, 2026)

No time limits: the user will adjust the animations to fit the lines. The subtitle times in `Game/data/cutscenes/king_intro.js` need to follow.

| File | Length | Prompt |
| :--- | :--- | :--- |
| Not added yet | | `[old, weary voice, barely above a whisper] [slow exhale] They still... whisper. [long pause] [slowly, with grief] Every sorrow... this kingdom ever buried.` |
| Not added yet | | `[old, weary voice, low and bitter] The living... chose to forget. [long pause] [softer, lonely] Only I... stayed to listen.` |
| Not added yet | | `[old, weary voice, soft, almost tender] Tell me... [long pause] would silence... bring you peace?` |
| Not added yet | | `[sighs] [old, weary voice, resigned] ...Then. [short pause] Let us settle this.` |
| Not added yet | | `[old voice, deep and cold, slowly rising] See where this foolishness... [long pause] TAKES you.` |

## What we learned

- 50% Stability was slightly flat for Julian; 40% was better.
- One line per generation, so each length can be read and retaken on its own.
- Ellipses and `[long pause]` inside lines gave a dramatic pace the user liked.

## Bosses' last words (wired December 28, 2026)

Files in `public/sounds/CutsceneLines/GeronLastWords/` and `RemnantLastWords/`. Geron's middle sentence ("You threw away everything...") was left out: the user did not like how it was spoken. Text, recording and length per line are in `lastWords` in `Game/data/bosses/`.

## First Remnant voice effects (in code, December 29, 2026)

The recordings are unchanged. `remnantVoice()` and the `swell` entries in `Game/audio/SoundFX.js` add, when the game loads: a deeper copy (the King), two slightly detuned copies (many voices), copies far below and far above, three short echoes (a whisper layer was removed: it sounded like a distortion), a stone-hall reverb, and a reverse swell before the first line of each ending. The extra layers fade across his last words. Not yet judged by ear.

## Helmet and spirit voices (in code, December 29, 2026)

`helmet: true` entries (Orin and Geron, `addHelmet()` in `Game/audio/voiceEffects.js`): clearer and hollow, 75% strength, with a low boost the user asked for. `SPIRIT_VOICE` in `SoundFX.js` (the level-up NPC): doubles, a faint octave above, soft echo, long hall. Spirit not yet judged by ear.
