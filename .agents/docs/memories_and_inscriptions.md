# Memories & Inscriptions — Text

*Written from `narration.md` (Cut Storyline, January 12). For GavMS to place in the world. Writer: FerdinandBrian.*

The ready-to-use data is in `Game/data/lore.js` (same text, with marker and position). This file is the readable version.

## How the text should read

- **Memories** are fragments of someone's life. They have no consciousness, so they are written as one remembered moment, in the voice of the person who kept it. Short: 2 to 4 lines.
- **Inscriptions** are carved by the kingdom. Formal, impersonal, one or two sentences. The two from the narration are used word for word.
- The text never explains the plot. It hints, and the player puts it together. Names stay rare: Geron, Orin and the King appear only where the narration supports it.
- English, because the rest of the game's text is English.
- Suggested prompt when the player is near: **"Remember"** for a Memory, **"Read"** for an inscription.

---

## Memories (discoverable)

The first three use the Memory sites that already have VFX (`WorldMemories.js`). The rest are optional: place them only if there is time.

| # | Marker / place | Title | Text |
| :--- | :--- | :--- | :--- |
| M1 | `MEMORY_1` — Forest Trail (A1) | A Traveller's Memory | *We left before dawn, so the children would not see the town behind us. I told them we would come back for the harvest. I did not say which one.* |
| M2 | `MEMORY_C02_01` — Castle Town plaza (A2) | A Merchant's Memory | *The baker always kept the last loaf for the guard at the corner. One morning the guard did not come, and the baker kept it anyway. It went stale on the sill.* |
| M3 | `MEMORY_ECHO_L06` — Gallery of Remembrance (A3) | A Mother's Memory | *Her first word was not "mother." It was the name of the bird on the windowsill. I laughed so hard I kept this. I wanted to laugh like that again.* |
| M4 | *Optional* — Outer Gate (C01) | A Guard's Memory | *Geron clapped my shoulder at the gate and said I would make a fine guard one day. I was so proud I did not ask what a fine guard was.* |
| M5 | *Optional* — Geron's Approach (C04) | A Civilian's Memory | *The guard raised his hand and the street went silent. Then the other one stepped between us. I never learned his name. I only remember that he did not look away.* |
| M6 | *Optional* — Sealed Wing (L08) | A Widower's Memory | *I gave the Keepers this one so I would stop seeing it at night. Now I come here to see it every day.* |
| M7 | *Optional* — Broken Archive (L09) | A Keeper's Memory | *We stopped asking people why they wanted to keep a memory. There were too many. The shelves grew heavier, and the King grew quieter.* |

**Notes**
- M5 is the civilian Orin protected. It is the only Memory that hints at Orin's story; keep it off the main path so finding it feels earned.
- M1 matches the Forest Reminiscence Echo ("left in the forest by those who fled Mnelum") without repeating it.

---

## Inscriptions

The Gallery and Sealed Wing lines are taken word for word from the narration. The others are new and follow the same voice.

| # | Place | Text |
| :--- | :--- | :--- |
| I1 | Outer Gate (C01), on the gate arch | *"Enter Mnelum, where nothing dear is ever lost."* |
| I2 | Castle Town (C02), fountain or market plaza | *"By decree of the Crown: every household may entrust its Memories to the Keepers beneath the castle."* |
| I3 | Castle Courtyard (C05), beside the gate Geron guards | *"The Royal Guard stands so the Crown need not."* |
| I4 | Upper Lift Room (L03), on the lift mechanism | *"Descend in silence. Below are the Memories of the kingdom."* |
| I5 | Guard Hall (L05), on the wall above the Memory Echo | *"Rest, keeper. The Memories are watched."* |
| I6 | Gallery of Remembrance (L06) **(narration)** | *"Here, the people entrusted their most cherished moments, believing that no happiness should ever be lost to time."* |
| I7 | Memory Alcoves (L07), on a cracked display | *"Each alcove keeps one life. Touch nothing that is not yours to remember."* |
| I8 | Sealed Wing (L08) **(narration)** | *"Not all that was kept was cherished. Some memories were preserved not out of love, but because their owners could not bear to let them go."* |
| I9 | Broken Archive (L09), on a fallen shelf | *"Kept for the King. Kept by the King. Kept from the King."* |
| I10 | Main Chamber Threshold (T01), above the chamber door | *"From these Memories the first King was born. To these Memories every King returns."* |

**Notes**
- I3 foreshadows Geron: the guard stands in the way.
- I9 hints at the Remnant: the King was shaped by what was kept, including what was hidden from him. Scratched-out words would suit it.
- I10 sets up the final chamber, where the first Gestalt emerged.
