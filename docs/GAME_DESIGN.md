# BEYOND THE SILENCE — Game Design Document (v1.0)

*Some secrets should never be uncovered.*

## 1. Vision
A first-person, story-driven survival horror game that runs in any modern browser. The loop is
**Explore → Investigate → Discover → Solve → Encounter horror → Escape → Uncover the truth.**
There is **no shooting**. The player survives by listening, hiding, reading the environment and
solving puzzles. Chapter One is the polished, fully playable slice; Chapters Two to Five are also playable; all five chapters are built.

## 2. Story bible

**Protagonist — Elias Vance (34).** Six years ago his younger sister Mara vanished from a bus shelter.
Last night his phone rang from a number disconnected since 1994: *"Please… don't come looking for me. It's awake."*

**Mara Vance (24).** Found the Hale estate three years before the story and recorded everything.
She went underground to take someone's place. Her message on the tape is both a confession and a warning.

**The Hale family (1993).**
- **Dr. Augustin Hale** — built a *resonance chamber* under the estate and discovered it does not echo sound, it *answers* it. Funded by an unnamed Board.
- **Ines Hale** — made "a choice he could not forgive and could not stop".
- **Lily Hale (the Lost Child)** — went down to sing back to the chamber. The nursery lights have not turned off since.
- **Tobias Wren (the Caretaker)** — loyal groundskeeper turned guardian, half-blind, hears everything. His kitchen slate: *"Please do not breathe."*
- **Ruth Vance** — the family's nurse and **Elias and Mara's mother**. Tried to escape with a crying boy. That boy is Elias.

**The mystery (layered).**
1. *Ch.1:* the village is empty, something keeps the house; the chamber is real.
2. *Ch.1 reveal:* Elias is in the 1993 photograph. He was here as a toddler. The chamber *answered* him — and went quiet. That is what "it" wants: someone who can make it quiet.
3. *Later chapters:* the Board, the facility beneath the village, Mara's sacrifice, and who stays silent at the end (multiple endings; the Ch.1 choice — take Lily's hand or step back — is stored in the browser and colours Chapter 5's dialogue and ending epilogue).

**Clues are fair.** Safe code `0347` is deducible: the photograph's back says *"She stopped when the clock did"*; the dining-room clock is stopped at 3:47; Dr. Hale's journal explains why the kitchen fuse matters.

## 3. Chapter structure
| # | Title | Status |
|---|-------|--------|
| 1 | The Arrival | **Playable** — forest road, village, lodge, estate gate, Hale house (ground floor + upper floor), cellar, tape, ending choice |
| 2 | The Listening Rooms | **Playable** — underground facility: lift lobby, decontamination, sorting hall, records, control room, listening gallery; **The Hollow** |
| 3 | The Forest Has Eyes | **Playable** — deep forest, Watcher encounters, fetch three jeep parts, escape by jeep (a short scripted ending, not a drivable vehicle) |
| 4 | The House That Remembers | **Playable** — return to the lit Hale house, four memory echoes, the Caretaker hunts again, the cellar hatch opens |
| 5 | The Truth | **Playable** — the Chamber: free Mara, find the seal core, face the Listener; three endings |

### Chapter 1 critical path
`Car glovebox (flashlight) → village poster → Lodge: gate key (+ photo half A) → Gate → Hale house →
Study desk: brass key → Nursery (toy chest: photo half B) → combine photo → Dining clock (3:47) →
Living-room painting → wall safe 0347: cellar key → Kitchen cupboard: back-stair key → Back stairs (kitchen) →
Upper floor: playroom dolls' house (silver key) → Ines's room → jewellery box: fuse (the house reacts, the Caretaker climbs the stairs) →
Cellar door → Breaker panel → Steel door → Tape → Lily's choice.`
Optional: extra batteries, bandages, journal documents, hiding spots.

## 3b. The village of Merrow's End (optional exploration)
The main road leads from the car to the village square and the Hale estate. Beyond it:
- **Bus shelter** (road): where Mara missed her bus; her silver ring.
- **River** with a single **bridge** east of the square; the east bank holds **St. Alder's church** (parish book, offering box, vestry), the **graveyard** (the Hale plot, Lily's headstone with the time 03:47, a sealed mausoleum) and **Mara's camp** in a farmhouse (field notes that hint at the safe code and teach how to evade the Caretaker).
- **West path:** the **general store** (ledger, till, shelf) and **Tobias Wren's cottage** (diary describing how the Caretaker senses you).
- A ring of distant mountains and a larger, denser forest around the map.
All of it is optional; it rewards exploring with batteries, bandages, lore and a fallback hint for the safe.

## 4. Threat types
| Threat | Behaviour | Audio identity | Counterplay |
|---|---|---|---|
| **The Caretaker** | Full state machine: *Idle → Patrol → Investigate → Chase → Lose → Search → Attack → return to Patrol*. Hears footsteps/doors/items by radius (walls muffle), sees by distance × cone × light × crouch × flashlight × hiding. Opens doors, checks hiding places, sometimes relocates out of sight. Awareness meter (eye icon) is shown to keep it fair. | Heavy wet footsteps, low breathing drone, growl | Crouch, break line of sight, close doors, hide **after** losing him (if he saw you hide, he comes straight for you) |
| **The Watcher** | (Chapter 3: it spawns repeatedly and, after the first sighting, often in *stalk* mode; sight lines ignore trees.) Stands in the distance, in windows and mirrors; vanishes if stared at. In *stalk* mode it only moves when you are not looking (and is repelled by the flashlight beam). Contact = damage. | Whispers, thump | Keep eyes on it, shine the flashlight |
| **Lily, the Lost Child** | Appears, hums a music-box lullaby, runs across yards, points toward objectives, and delivers one scripted jump scare. | Music box, giggle | Mostly guidance; the scare is one-off |
| **The Hollow** | Chapter 2 only. Blind: it hunts by sound alone. Hearing radius depends on your movement (still ~1.3 m, crouch-walk 1.8 m, walk 3.6 m, run 7 m, hidden 0.7 m). It investigates noise (including the relays you reset), then searches the area. | Low 54 Hz presence hum, head-twitch clicks | Stand still, crouch-walk, throw noise away from you via the control-room tone broadcasts |

## 5. Horror direction
- Scripted beats (phone ringing in the study, front door slam, mirror, toy-chest scare, the "fake safe moment" after the safe opens, chase in the cellar).
- A random-event pool with cooldowns, no immediate repeats, condition checks (indoors/outdoors, story stage) and a *grace window* after every major scare so tension builds instead of spamming.
- Sudden silence is a tool: ambience is cut for several seconds before key moments.

## 6. Tech architecture (`src/game`)
| Module | Responsibility |
|---|---|
| `Game.ts` | Renderer, loop, player controller, inventory, interaction, lighting pool, saves, quality scaling |
| `director.ts` | Horror director: scripted events + random event pool |
| `enemies.ts` | Waypoint navigation (A*), Caretaker AI, Watcher, Lost Child |
| `world.ts`, `house.ts`, `cellar.ts`, `builder.ts` | Level construction (walls with openings, doors, furniture, lamps, hiding spots, zones) |
| `merge.ts` | Static-geometry merging → ~5× fewer draw calls |
| `audio.ts` | 100 % synthesised Web Audio (positional HRTF, reverb, enemy sound identities) |
| `textures.ts`, `models.ts` | Procedural textures; character/prop models |
| `input.ts` | Keyboard, mouse (pointer lock), touch, gamepad |
| `store.ts`, `data.ts` | UI state, settings, story data |
| `src/ui/*` | React UI: menu, HUD, inventory, documents, keypad, settings, touch controls |

Design choices: **React for UI only**; plain Three.js for the 3D (lighter than React Three Fiber for a game loop);
**no Rapier** — circle-vs-AABB collision with a spatial grid is enough for this game and saves ~2 MB.
Only `three`, `react`, `react-dom` are runtime dependencies.

## 7. Assets
No third-party assets. Everything is generated:
- **Textures** — canvas-generated at load (ground, bark, planks, wallpaper, brick, tile, clock face, painting…).
- **Models** — composed from Three.js primitives (lathe, capsule, extrusion). Characters are stylised, not photoreal.
- **Audio** — oscillators, filtered noise and convolution reverb in the Web Audio API.

*Upgrade path:* swap procedural models for optimised GLB files (Draco/meshopt + KTX2 textures) and recorded audio when
a licensed asset pack is chosen; the loaders are the only missing piece.


## 6b. Chapter 2 — The Listening Rooms
Elias takes the lift down. The lift is dead: reset three relays (decontamination, records, control). Each relay is loud and draws the Hollow. Control-room tone broadcasts (decontamination, records, gallery speakers) lure it away, with a cooldown. After relay 3 the lift works; calling it ends the chapter. Catches follow the same mercy rule as the Caretaker (two survivable grabs, the third is fatal).

## 6c. Chapter 3 — The Forest Has Eyes
Elias wakes at a surface hatch in a forest region (world x≈500). Mara's red cloth marks a trail. The old jeep at its end needs fuel (ranger hut), a battery (hunter's camp) and a key (logger's lean-to), found in any order. The Caretaker and the Hollow are absent; the Watcher is the only threat. It appears every 16–36 s (faster as parts are collected). Facing it freezes it, the flashlight drives it off, and contact costs 35 health (health regenerates slowly to 60%). Pairs of red eyes in the trees blink out when looked at. Starting the jeep ends the chapter.

## 6d. Chapter 4 — The House That Remembers
Elias returns to the Hale house with every door unlocked and the power on. Four glowing memory points (nursery, study, dining room, Ines's room upstairs) replay the Hale family's last night as voiced subtitles and audio; there are no animated ghost scenes except Lily in the nursery. Each echo makes noise and calls the Caretaker, who patrols both floors and the cellar with the usual mercy rule. After all four, the sealed hatch in the cellar tape room opens and ends the chapter. Reveals: Elias was the child test subject ("the boy"); Mara carried him out; Ines stayed behind.

## 6e. Chapter 5 — The Truth
The hatch leads down to the Chamber (world x≈700). The Hollow patrols (blind, sound-based, same mercy rule). Hale's laboratory leads west to the cells (Mara, locked; needs the cell key from the lab) and east to the console room (the seal core). The pit at the far end holds the Listener, which mimics Elias's voice and lures with it. At the console: *Answer the voice* (always possible; ending **The Answer**), *Seal the chamber from inside* (needs the core placed; ending **The Quiet**), or *Seal it from the hatch and leave together* (needs the core placed **and** Mara freed; ending **The Silence**). The Chapter 1 choice is not yet carried into Chapter 5.
