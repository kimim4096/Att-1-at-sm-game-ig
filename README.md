# Derelict

A small 2D action platformer prototype built with Phaser 3. Fight through twelve levels in two parts, each harder and more crowded than the last, built from rooms with five to seven floors that lead up, down and across: collect gems to open the gate, then beat the boss. Some bosses are mechs; others fight like you, with a lightsaber, a gun or both. Swing your saber just as an enemy's saber lands to block it. Saber bosses block 75% of shots. Mechs drop upgrades: health, speed, and gun and saber upgrades. You start with a blaster, and the level 1 Guardian drops a lightsaber. Food heals 1 health (2 from level 3, 3 from level 5) and grows back after 30 seconds. At full health you carry it instead, up to half your maximum health, and eat it later with E. Dying sends you back to the last checkpoint with exactly the health, food, gems and upgrades you had there. Outside each boss gate is as much food as you can carry. Nothing can hit you while you dash. A lightsaber combo is 3 swings, growing to 8 as you upgrade it, and takes 4 seconds to reset; blocking gives the swing back. Enemies with lightsabers have combos too. Bugs, mechs and saber enemies chase you and make low jumps, but stay on their own floor. Only flyers follow you to other floors: they find their way around walls and floors. Lightsabers do more than five times the damage of a normal blaster shot. Bosses hit harder than other enemies and have a lot of health, so fill your food bag at the pile first. You need 1.5 seconds between bites. Nothing can hurt you during a dash or an attack made in it. Touching a boss mech costs only 1 health, but its shots cost more. Air vents in the floor lift you for free when you stand or jump in them; hold Down to sink. The level 2 boss drops a jetpack: hold Space in the air to fly. From level 3, the third mech you beat in each level also drops a better jetpack (Twin, Turbo, Plasma, Star), which flies longer, lifts quicker and refills the tank. The first tank lasts 2 seconds, every level starts with one, and rare fuel cans refill it, including one right before each boss. If you arrive with few upgrades, you get some at the gate. The mech boss of level 3 only hurts you when it attacks, and red marks show what is coming. The level 5 boss starts throwing waves at half health. Each boss except the last gives two weapon upgrades of your choice.

## Part 2

Levels 7 to 12 are a run of their own, on the planet you crash on. Everyone starts it with the best gear of part 1: 40 health, a Darksaber, a Supernova, the Star Jetpack and the grappling hook (`PART2_START` in `game/levels.js`). Press P on the title screen to switch parts. Its first two mechs drop the shotgun and the boomerang blade. After that, mechs drop more health (up to 60) and upgrades for the saber, gun, shotgun and boomerang. After the Darksaber come the white Lightsaber and the black Eclipse Saber, and after the Supernova come the Hypernova and the Black Hole Cannon.

Some chasms have no floor underneath, and the storm above them stops jetpacks, so you have to swing from ring to ring. New enemies are hounds (fast), toads (leap at you), eyes (shoot from above) and tanks (slow, with a big cannon). Bosses can appear behind you, rain bolts or call for help.

## Weapons

In part 1, from level 2, the second mech you beat in a level drops the next gadget you don't have: a shotgun, a boomerang blade, then a grappling hook. The shotgun is strong up close and improves with your blaster. The boomerang hits on the way out and on the way back, and improves with your saber. Hold F to hook onto a ring, platform or wall ahead of you, and let go or jump to fly off.

## Daily challenge

Press Option+D (Alt+D on Windows) on the title screen. Every day has a new level that is nowhere else in the game, with its own map, colors, boss, twist and leaderboard. Everyone gets the same one, with the same gear. It is made from the date by `dailyLevel` in `game/levels.js`, and the twists are `TWISTS` in the same file.

## Play with a friend

Press F on the title screen. One player makes a room and gets a code, and the other types it in on their own computer. The one who made the room picks the level and difficulty.

Both players get every mech's upgrades, gems count for both, and bosses have 70% more health. When you go down, your friend can help you up by standing next to you. After 15 seconds you get up by yourself at the last checkpoint, but not in a boss fight. If you are both down, you both go back to the checkpoint. The game can't be paused. Press Enter to chat, and Enter again to send. Team runs are not on the leaderboard.

The two computers talk directly to each other (WebRTC), so each can see the other's internet address. The database is only used to find each other, and the room is deleted once both are connected. Some networks, such as at schools, block direct connections. The code is in `game/team.js`.

## Speedruns

The goal is to beat all six levels of a part as fast as you can. Each part has its own leaderboard. The clock runs while you play and while you are down after dying, and stops when a boss dies, between levels and while paused. After the last boss you can put a nickname on the leaderboard. Your fastest run is remembered, and each level tells you if you are ahead of it.

The online leaderboard is a Firebase Realtime Database. Its address goes in `game/leaderboard.js` and its rules are in `leaderboard-rules.json`. Times come from the players' own computers, so a determined cheater could send a fake one.

Every level also has its own best time and leaderboard. Levels beaten during a full run count. Once you have finished a part, press 1 to 6 on the title screen to play one of its levels, starting with the upgrades and food you had there in your fastest run.

## Difficulty, medals and suits

Press Left or Right on the title screen to pick easy, normal or hard. Easy gives you 10 health and fewer, weaker enemies, but your final time is multiplied by 4. Hard gives you 3 health and more, stronger enemies, and your final time is halved. All three share the same leaderboards, where easy and hard runs are marked. The settings are `MODES` in `game/levels.js`.

Every level gives a bronze, silver or gold medal for your final time. Press C on the title screen to change your suit; suits are unlocked by finishing part 1, beating a level without dying, getting gold in levels 1 to 6, finishing part 1 on hard and finishing part 2. In a single level, a see-through ghost replays your best run on that difficulty.

Levels 4 to 6 and most of part 2 have moving platforms and lasers. A laser blinks before it turns on, and you can dash through it.

## Tutorial

Press T on the title screen for an easy, optional tutorial. It has one small room for each move, from walking to a practice boss. You can skip any lesson with N, and it does not count for the leaderboard. The lessons are in `game/tutorial.js`.

## Play

Download the repository and open `game/index.html` in Chrome. There is nothing to install.

| Action | Keys |
|---|---|
| Move / crouch | Arrow keys or A/D / Down or S |
| Jump (hold to go higher) | Space, Up or W |
| Wall-slide / wall-jump | Hold toward a wall / Jump |
| Jetpack | Hold Space in the air (from level 3) |
| Dash | Shift or K |
| Drop through a floor | Down + Jump (any floor with another one below it) |
| Attack (hold to charge a gun) | J or X |
| Switch weapons | Q, or 1 to 4 |
| Grappling hook | Hold F |
| Eat carried food | E |
| Pause (stops the clock) | Esc |
| Start a new run (or restart a single level) | R while paused |
| Play a single level | 1 to 6 on the title screen, after finishing that part |
| Switch between part 1 and part 2 | P on the title screen |
| Daily challenge | Option+D (Alt+D) on the title screen |
| Play with a friend | F on the title screen |
| Chat in a team game | Enter |
| Leave a single level | T while paused or after winning |
| Tutorial | T on the title screen |
| Difficulty | Left / Right on the title screen |
| Change suit | C on the title screen |
| Leaderboard | L on the title screen or while paused, Left / Right for single levels |
| Music on/off | M |

Speed, jump, dash and weapon settings are at the top of `game/game.js`. Levels and their difficulty are in `game/levels.js`. The original design is in `SPEC.md`.

## Credits

- Art: Legacy Collection by Luis Zuno (Ansimuz), CC0
- Engine: [Phaser](https://phaser.io), MIT (see `game/lib/PHASER-LICENSE.md`)
