# Head in the Cloud: world notes

Prototype lives at `/lab/world/` (noindex). The homepage is untouched until we're happy with it.

## The pitch
A small, dark, rain-soaked city stacked in tiers above an abyss. Each tier is a level of the career, built
on top of the last one. At the top a lift pierces the cloud deck, and above it is the literal *head in the cloud*:
a terminal where visitors ask the machine to build something and it gets built in front of them.

Influences, held at arm's length: Blade Runner (rain, neon, kanji signage, spinners crossing the canyon),
Ghost in the Shell (the giant wireframe head, the idea of a mind in the network), and the disc duel from
Tron: Legacy (the thrown ring that ricochets and always comes back, and the sparring opponent). No light
cycles, no blue-grid-on-black cliché, no names.

## Map (north is up the screen)
| Tier | Name | Career | Interaction |
|---|---|---|---|
| 01 · y=0 | Trailhead 足跡 | Strava infra | GPS routes with runners; **sparring ring** with the Echo (optional duel, drops a bonus memory) |
| 02 · y=6 | Autonomy Yard 自律 | Uber self-driving | wireframe cars loop the yard emitting lidar rings, and they bump you if you wander into traffic |
| 03 · y=12 | The Fork 分岐 | Eppo → Datadog | an A/B "experiment tree"; 8 feature flags you toggle by hitting them with the ring (all on = rolled out to 100%) |
| ∞ · y=70 | Head in the Cloud 雲の上 | imagination | the head, the colophon plaque, the **ask terminal** (prompt → procedural construct, saved per visitor) |

Recovering 3 career memories (hit or touch the shards, which have tall light beams visible from afar) unlocks the lift.

## Controls
WASD/arrows move · click throws the ring at the cursor · right-click walks to a point · space dashes (and gives i-frames vs. the Echo)
· E interacts · M toggles sound · Esc jacks out to text mode. Touch: tap to walk, tap a glowing thing to throw, plus throw/act buttons.

## Tech
Single ES module (`world.js`) + vendored three.js r170. Everything is procedural: geometry, canvas textures, and
WebAudio-synthesized sound (drone, rain, wind, every SFX). `?at=start|arena|yard|fork|lift|sky` teleports for testing;
`window.__world` exposes state for automated play-tests.

## Copy
Memory text is placeholder written from the About page. Edit `MEMORIES` in `world.js`.
