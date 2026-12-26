# Sound Assets Checklist

- **Status:** DRAFT
- **Target:** find the sounds the game still needs, and fix the files that need work
- **Written:** 2026-12-20
- **Issues file:** `.agents/issues/SOUND_ASSETS_ISSUES.md` (create only when escalating)

This is an asset checklist, not an implementation plan. It doesn't cover wiring sounds into the game. Write a separate phased plan for that.

---

## Context

- **Sorted sounds:** `public/sounds/`. 118 `.ogg` files, plus `World/Castle Collapse/NOTE.txt`. Copied on 2026-12-20 from `../soulslike assets/sounds_reorganized/`, outside this repository. Put new sounds in `public/sounds/`.
- **Original folder:** `../soulslike assets/Sounds/`. Same files in the old layout. Leave it untouched.
- No game code plays a sound yet. In code, load a file as `/sounds/...`, matching upper and lower case exactly.
- "Missing" was judged against the game code, `markers.json`, the story and the team checklist.
- Every file decodes, and none are exact duplicates. Length, loudness and silence were measured, but **nobody has checked the files by ear for this list**. Sorting followed the original folders and file names.

| Folder | Contents |
| :--- | :--- |
| `Music` | Forest camp, Geron, First Remnant transition, credits |
| `Ambience` | Forest camp, Lower Kingdom, First Remnant arena |
| `Player` | Footsteps, roll, hurt, flask, You Died |
| `Combat` | Swings, hits, parry, shield, critical hits, posture break, telegraph, body drop, death dissolve |
| `Enemies` | Death voices |
| `Bosses` | First Remnant, shockwave, Rumination Vanquished |
| `World` | Memory Echo, fog gate, memory consume, weapon upgrade, castle collapse |
| `UI` | Tick, confirm, back, equip |

## Decisions (confirmed by the user, 2026-12-20)

1. **Voice lines are out of scope.** Dialogue stays text only. Grunts, growls and death cries are still wanted.
2. **`Grunt 2.ogg` is split in code.** Don't cut the file.
3. **`player_death_heavy_drop_01` and `_02` are trimmed in code.** Don't cut the files.
4. **`heavy_flesh_crunch_*` and `ripout_flesh_tear_*` both stay**, even though they seem to be the same recordings. The separate names show which sound is used where: crunch for the roll, tear for the body drop. Don't merge them.
5. **`dissolve_air_exhale_01` plays on every death**, for the player and for enemies.
6. **Sources and licenses are handled by teammates**, who have the notes and credits for every asset. Nothing to do here.

Also: don't rename any audio files.

## Who does what

Dates are in the team checklist.

- **Lead:** all missing music (the **Music** section, plus the Enduring Kingdom track if it's needed).
- **Hans-Maulana:** torch and fountain loops.
- **FerdinandBrian:** everything else, and playing every sound in the game. Wait for the Lead's movesets before finding boss sounds.

---

## Missing: needed to finish the game

### Music
- [x] Main menu
- [x] The King's fight (intro and loop, in `Boss - First Remnant/Phase 1`)
- [x] The First Remnant's fight (`Boss - First Remnant/Phase 2`)

### Ambience
- [ ] Forest trail, outside the camp
- [ ] Castle Town
- [ ] Geron's arena

### Doors and machinery
- [ ] Lever pull
- [ ] Gate opening
- [ ] Shortcut door opening
- [ ] Locked door
- [ ] Lift: start, moving loop, stop

### Pickups
- [ ] Item pickup
- [ ] "Item acquired" popup
- [ ] Recovering lost memories

### Player
- [ ] Landing
- [ ] Backstep
- [ ] Shield bash

### Enemies
- [ ] Footsteps
- [ ] Attack voices
- [ ] Alert voices
- [ ] Remnant growls
- [ ] Remnant claw swipes

### Bosses
- [ ] Geron: attacks, hurt, phase change, defeat
- [ ] The King: attacks, hurt, transformation, defeat

### Menus and levelling
- [ ] Menu open and close
- [ ] Level up
- [ ] Error, or not enough memories

## Missing: adds polish

### World loops
- [ ] Torch or brazier
- [ ] Fountain (C05)
- [ ] Memory Echo hum
- [ ] Spirit hum
- [ ] Fog gate idle

### Footsteps
- [ ] Wood
- [ ] Gravel or dirt
- [ ] Shallow water (pool in the final arena)

### Player
- [ ] Low stamina breathing
- [ ] Death cry
- [ ] Armour rustle
- [ ] Sheathing a weapon, or switching to two hands

### Bosses
- [ ] Grab: catch and release (grabs are a stretch goal)

### Story and endings
- [ ] Final choice appearing
- [ ] Releasing the Memories
- [ ] Absorbing the Memories
- [ ] Reading an inscription or Memory
- [ ] Area name banner
- [ ] Dialogue text advancing (an interface sound, not a voice)
- [ ] Verdant epilogue ambience
- [ ] Enduring Kingdom music, only if it shouldn't share the "Bad or Neutral" credits track

## Too few variations

These play often enough to sound repetitive. Aim for at least three of each.

- [ ] Sword swing (has 1; `Combat/Swings/General` has 3 more that may fit)
- [ ] Shield block (has 1)
- [ ] Posture break (has 1)
- [ ] Flask drink (has 1)
- [ ] Riposte impale (has 1)
- [ ] Grass footsteps (has 2)

---

## Adjustments to make in code

Paths are inside `public/sounds/`. Times are in seconds, measured from loudness in 20 ms steps, so confirm each cut by ear.

- [ ] **Split `Player/Hurt/Grunt 2.ogg`** (6.58 s). Pick one segment at random per hit. It's also distorted from being too loud, which code can't repair.

  | Segment | Start | End | Loudness |
  | :--- | :--- | :--- | :--- |
  | 1 | 0.24 | 0.44 | Loud |
  | 2 | 0.96 | 1.42 | Quiet, possibly a breath |
  | 3 | 2.16 | 2.66 | Loud |
  | 4 | 3.58 | 3.98 | Quiet, possibly a breath |
  | 5 | 4.98 | 6.42 | Loud and long, may be several grunts or a death cry |

- [ ] **Skip the near silence at the start of `Player/Roll/Layer 1/player_death_heavy_drop_01.ogg` and `_02.ogg`**, or the roll sound plays late. Start `_01` at about 0.62 and `_02` at about 0.72.
- [ ] **Turn down `Ambience/Boss Arena - First Remnant/echo_hum_*.ogg`** (3 files). They average about 12 dB louder than the camp ambience. Start at about 0.25 volume.
- [ ] **Play `Combat/Death Dissolve/dissolve_air_exhale_01.ogg` on every death**, player and enemy. It's 1.6 s long, the same as the enemy death fade.

**How to play part of a file:** `AudioObject` (`Engine/GameObjects/Audio/AudioObject.js`) has no start or length option, but its `root` is a Three.js `Audio`, which has `offset` and `duration` properties in seconds. Setting `audio.root.offset` and `audio.root.duration` from game code before `play()` should avoid an `Engine/` edit. This is untested. If it needs an `Engine/` change after all, ask the user first.

## Check by ear

- [ ] Music and ambience tracks loop without a click or a jump
- [ ] `Combat/Hits/Metal` and `Combat/Parry` are sorted correctly (they were split by file name)
- [ ] Each file suits the folder it's in
