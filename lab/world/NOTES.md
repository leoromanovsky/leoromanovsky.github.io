# Head in the Cloud: world notes

Prototype lives at `/lab/world/` (noindex). The homepage is untouched until we're happy with it.

## The pitch
A small, dark, rain-soaked city stacked in tiers above an abyss. Each tier is a level of the career, built
on top of the last one. At the top a lift pierces the cloud deck, and above it is the literal *head in the cloud*:
a terminal where visitors ask the machine to build something and it gets built in front of them.

Influences, held at arm's length: Blade Runner (rain, neon, spinners crossing the canyon),
Ghost in the Shell (the giant wireframe head, the idea of a mind in the network), and the disc duel from
Tron: Legacy (the thrown ring that ricochets and always comes back, and the sparring opponent). No light
cycles, no blue-grid-on-black cliché, no names.

## Map (north is up the screen)
| Tier | Name | Career | Interaction |
|---|---|---|---|
| 01 · y=0 | Trailhead | Strava infra | GPS routes with runners; **sparring ring** with the Echo (optional duel, drops a bonus memory) |
| 02 · y=6 | Autonomy Yard | Uber self-driving | wireframe cars loop the yard emitting lidar rings, and they bump you if you wander into traffic |
| 03 · y=12 | The Fork | Eppo → Datadog | an A/B "experiment tree"; 8 feature flags you toggle by hitting them with the ring (all on = rolled out to 100%) |
| ∞ · y=70 | Head in the Cloud | imagination | the head, the colophon plaque, the **ask terminal** (prompt → procedural construct, saved per visitor) |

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

## Iteration log

### v1 → v2: three visitor play-tests
Three simulated visitors played v1 in headless Chromium: a hiring manager on a laptop, a creative technologist trying
to break things, and a non-technical friend on a phone.

| | Hiring manager | Creative technologist | Phone visitor |
|---|---|---|---|
| Fun | 6/10 | 6.5/10 | 5/10 (7 if walking worked) |
| Vibe | dark, lovely | 8/10: "the head's slanted eye glows are genuinely eerie" | 8/10 |
| Best moment | the career climbing in levels | the ring ricochet; the lift up through the clouds | the oracle prompt ideas |

What changed in v2:
- **Snags on the main route.** A sparring post sat on the center lane and the experiment tree had a collider, and tap-to-walk
  got stuck "walking" in place. The arena moved off the path, the tree no longer collides, `tryMove` reports real progress,
  and tap-to-walk steers around small obstacles.
- **Duel.** It's opt-in now (`[E] challenge the echo`), and light walls rise from the ring when it starts. You can parry its rings
  with yours. It telegraphs its throws, leads its aim once hurt, and banks rings off the wall when it's losing. Each throw now
  scores at most one hit (a return pass used to hit 3–6 times). "DEREZZED" became "SIGNAL LOST": the Tron nod was too blatant.
- **Oracle.** It read as "a seeded screensaver". It now *listens*: it combines a body plan with features (wings, eyes, ears, wheels,
  rain, fire, flags, crown, moons, beacon), understands colors, sizes and emoji, and **says back what it heard**. New builds
  appear on a stage in front of the head instead of behind the camera. The seed examples persist.
- **Flags** only roll forward, because ricochets used to flip them back off. Each district shows a one-time hint.
- **Era continuity.** Glowing pulses climb each ramp and change color from one era to the next (orange → cyan → magenta),
  and a `01 ▸ 02 ▸ 03 ▸ ∞` strip sits in the HUD.
- **Escape.** Esc asks before leaving; the on-screen button still jumps straight to text mode.
- **Phone.** The HUD no longer overlaps in portrait, the splash shows touch hints, buttons are thumb-sized, and the field of view is wider on tall screens.
- **Recruiters.** Every memory panel links to the plain About page, GitHub and text mode.

Still open:
- **Recruiters want years and concrete impact** in each memory. Leo needs to supply these; I didn't want to invent them.
- The oracle is still a keyword grammar. The next step up is a real model behind a tiny proxy (Cloudflare Worker)
  that returns a JSON "construct spec" composed from the same parts.
- Integrate with `/`: serve the text homepage as the HTML (for SEO and no-JS visitors) and mount the world over it,
  with Esc hiding the canvas instead of navigating away. Remember the visitor's choice.

### v2.1
- Removed all Japanese text: it read as borrowed exoticism. The signage is now the city's own vernacular, drawn from
  Leo's world: `200 OK`, `P99`, `ON CALL`, `RETRY`, `KM 42`, `NIGHT SHIFT`, `UPTIME`. Short words hang vertically like hotel signs.

### v3: cyberpunk restyle, bug hunt, keyboard-only, copy pass
- **Look.** The Tron vocabulary is gone (glowing edge outlines, floor grid, light walls). Buildings are solid lit concrete
  with rooftop clutter and blinking antennas. Streets are wet asphalt with puddle gloss and light streaks.
  Video ads light the street, sodium lamps hang light cones in the rain, there's low smog, steam and bloom.
  Memories are projector holograms marked by searchlights sweeping the clouds. The head is a dark stone sculpture lit from below.
- **No fighting.** The duel is replaced by **the anomaly**: a long-tail bug that flickers into view now and then.
  Lamps stutter and static rises near it. Tag it with your tracer while it's visible; three repros as it moves up the levels.
- **Keyboard only.** Space throws (aimed where you face, with a soft lock onto the nearest target ahead), Shift dashes,
  E interacts, Esc twice leaves. Mouse and touch still work but aren't needed.
- **Copy.** A copywriter pass stripped the sentimental lines. Memories state facts plainly, and the terminal says it
  "matched" keywords rather than claiming to understand.
- Still needed from Leo: years and one concrete thing built at each company, his role at Uber in one line, one real long-tail bug story.

### v4: one street, low camera, real content
- **Camera.** Low and wide, over the right shoulder at about head height, 76° field of view (92° on phones). A/D turn and W/S walk, so the city towers over you.
- **Layout.** The three levels collapsed into one dense street. Every storefront is a section of the site:
  WORK, WRITING, READING, PROJECTS, ABOUT, plus the lift to the roof at the end. Number keys **1–6** jump straight to each
  one and open it, so nobody has to walk to read.
- **Real content.** `lab/world/content.json` is generated by Jekyll from `_posts`, `_data/projects.yml` and the new
  `_data/reading.yml`, so the storefronts fill in as Leo publishes.
- **Spectacle.** A kneeling colossus with red eyes at the end of the street, holding a light in an open palm. A bronze hand rises from the
  abyss holding a lantern. A giant hologram runner strides over a low plaza. Wedge-shaped hover cars with light strips and underglow
  are parked at the curbs and fly in six lanes of traffic. A neon environment map gives the paint and glass something to reflect.
- **Next.** The hand and the runner are hard to spot from street level. Place them where the camera naturally looks.
