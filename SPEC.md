# 2D Action Platformer: 3-Milestone Playable Spec

**Pitch:** A space marine fights through an overgrown alien facility, collecting enough gems to unlock the boss gate, then destroys the mech guarding it.

## Decisions

| Topic | Choice | Source |
|---|---|---|
| Combat | Blaster with charge shot | You chose this |
| Win condition | Collect gems, then beat the boss | You chose this |
| Hero and world | Space Marine, sci-fi | **Assumed** |
| Movement | Tight and responsive | **Assumed** |
| Levels | One polished side-scrolling level | **Assumed** |

Movement is cheap to change at any time. Change the hero or level structure before Milestone 2, when level building starts.

## Technical setup

> **Prototype note:** the build in `game/` has grown past this spec. It uses plain JavaScript with no build step and has six levels (`levels.js`), each with more enemies, and more enemy health, speed and damage. Rooms have five or more layers and lead up, down or across. The hero can dash, wall-slide and wall-jump. They start with a blaster, get a lightsaber from the level 1 Guardian, and nothing can hit them during a dash. The gun reloads for 0.5 seconds; saber combos are 3 to 8 swings with a 4 second reset, for the player and for enemies (2.5 seconds for bosses). Mechs drop health, speed and weapon upgrades that carry over between levels, and each boss except the last gives two weapon upgrades of the player's choice. Bosses in levels 2, 4, 5 and 6 fight like the player; saber strikes are blocked by swinging at the same time. They follow the player onto platforms, dash to close the distance, dodge, and aim ahead of a running player. Food heals 1 to 3 health, depending on the level, and can be carried (up to half of max health), and dying returns the player to the last checkpoint in the state they reached it. A map sits in the top right corner and music is generated in `music.js`.

- Phaser 3, TypeScript, Vite, Arcade Physics. Level built in Tiled and exported as JSON.
- 320x176 game view (matches the 176 px tall backgrounds), integer scaling, `pixelArt: true`.
- 16x16 tile grid. The world is two screens tall (352 px) to allow upper and lower routes.
- Copy only the assets used into `public/assets/`. Leave `Legacy Collection/` untouched.
- All tuning numbers live in one config file.

**Controls:** arrows or A/D to move, Down or S to crouch, Space to jump, J or X to shoot (hold to charge), Esc to pause.

## Assets

Paths are relative to `Legacy Collection/Assets/`. All are CC0.

| Use | Source |
|---|---|
| Hero | `Warped/Characters/space-marine-lite/Sprites/` (75x48 frames) |
| Normal shot | `space-marine-lite/Sprites/Misc/bullet1-2.png`, `wall-impact-blast1-2.png` |
| Charge shot | `Explosions and Magic/Warped shooting fx/charged/spritesheet.png` (6 frames, 63x48) |
| Tiles and backdrop | `Warped/Environments/alien-environment/PNG/layers/` |
| Walking alien | `Warped/Characters/alien-walking-enemy/Spritesheets/` |
| Flying alien | `Warped/Characters/alien-flying-enemy/spritesheet.png` |
| Bipedal walker | `Warped/Characters/bipedal-Unit/spritesheet.png` |
| Boss mech | `Warped/Characters/mech-unit/spritesheet/mech-unit.png` (10 walk frames, 96x80) |
| Enemy and boss shots | `Explosions and Magic/Warped shooting fx/` (Bolt, Pulse) |
| Explosions | `Explosions and Magic/EnemyDeath/`, `Explosions pack/` |
| Gems | `Misc/gems/spritesheets/gems-spritesheet.png` (16x16) |

**Known art gaps**
- The marine has no hurt frames: use a white flash and knockback.
- The mech has no attack frames: pause and flash it before each attack.
- There is no art for the gate, checkpoints or HUD: build these from tiles and simple shapes.
- No audio was found in the collection, so the music is made in code. There are no sound effects.

---

## Milestone 1: Movement and shooting feel good

A small test room with platforms, gaps and target dummies.

**Build**
- Idle, run, jump, crouch, shoot and crouch-shoot animations
- Camera follow, tile collision and parallax backdrop
- Normal and charged shots

**Starting values**

| Setting | Value |
|---|---|
| Run speed | 130 px/s, reached in about 0.08 s |
| Full jump | 64 px (4 tiles), 0.36 s to the top |
| Gravity / jump velocity | 990 / 356 px/s; falling gravity x1.3 |
| Early jump release | Cuts upward speed by half |
| Coyote time / jump buffer | 100 ms / 100 ms |
| Normal shot | 1 damage, 280 px/s, 5 per second |
| Charge shot | Ready after 0.7 s, 4 damage, passes through regular enemies |

**Done when**
- [ ] A tap gives a clearly lower jump than a hold
- [ ] A 4-tile gap is comfortable to clear
- [ ] The player can move, jump and charge at the same time, and can tell when the charge is ready
- [ ] Shots leave from the gun in both directions, standing and crouched
- [ ] No sticking to walls or falling through floors

## Milestone 2: Full level with enemies and gems

The complete route from start to boss gate.

**Player:** 5 health, 1 second of invulnerability after a hit. Death or a pit returns the player to the last checkpoint with full health.

| Enemy | Health | Behavior |
|---|---|---|
| Walking alien | 2 | Patrols and turns at ledges |
| Flying alien | 2 | Hovers in a wave, swoops when the player is near |
| Bipedal walker | 6 | Advances slowly, stops and flashes, then fires |

**Level (about 12 screens wide)**
1. **Entry:** safe jumps, first gems, one walking alien
2. **Overgrown decks:** upper and lower routes, flying aliens, checkpoint 1
3. **Machine hall:** bipedal walkers and mixed enemy groups, checkpoint 2
4. **Boss gate:** shows the gem count and opens at the target

**Gems:** 30 in the level, 20 needed. About 18 are on the main route and 12 on side paths. Collected gems are kept after death, and every area stays reachable from the gate, so the player can never get stuck.

**Done when**
- [ ] The level can be completed from start to gate
- [ ] The gate stays shut at 19 gems and opens at 20
- [ ] Each enemy appears alone before it appears in a group
- [ ] Respawning restores health and enemies but keeps gems
- [ ] The HUD shows health, gems and charge

## Milestone 3: Boss, win state and polish

A complete game from title screen to victory.

**Boss mech:** 60 health, single-screen arena with two small platforms. The gate locks behind the player, with a checkpoint just outside.

| Phase | Health | Attacks |
|---|---|---|
| 1 | 60-31 | Walks toward the player; single aimed bolt |
| 2 | 30-0 | Moves faster; three-shot spread; charge across the arena |

Each attack has a visible warning of at least 0.5 s. After its charge attack, the mech is stunned for 1.5 s, which is the best time for a charge shot.

**Also build**
- Title, pause, death and victory screens
- Victory screen showing time, gems out of 30, and deaths
- Screen shake, hit pause, explosions and gem sparkle
- Production build that runs as a static site

**Done when**
- [ ] Beating the boss always leads to the victory screen, and the game can restart cleanly
- [ ] Every boss attack can be avoided without taking damage
- [ ] Dying to the boss resets the fight but keeps the gems
- [ ] Steady 60 fps in desktop Chrome and Safari, with no console errors

---

## Not in this version

Extra levels, upgrades, saving, mobile controls, gamepad support and audio.
