# Dungeon Slaughts VI · The Underkingdom

Open **dungeon-slaughts-vi.html** in a current WebGL browser. Keep the folder together. No build, network or Blender installation is needed to play. A web server can open the same launcher through `index.html`.

## Clockwork Cathedral

*The bell at the Chapel of Lost Minutes rings twice. The first toll shakes the dust from its rafters. The second puts it back.*

**[Try Borrowed Time](clock-demo.html)** with 45 fragments ready. The center cabinet shows Dragon, Crystal, Dragon. Tap **Borrow time** to preview the old dragon on the middle reel. **Rewind · +4 gold** completes the triple. Practice opens after five scripted sample spins. Subsequent spins use the ordinary random reels. Practice never touches your saved game.

![Blender preview of Clockwork Cathedral](cathedral-preview.png)

In the main game, press **U** and follow the outer bridges from Pip’s Landing. Light the beacon at the **Chapel of Lost Minutes** on the north island. Choose **Enter Clockwork Cathedral**. Existing saves with that beacon lit already have access.

- One gold wagered here earns one fragment. Five spins with all nine machines active buy one rewind at a constant stake. Extra fragments carry over.
- Press **T** or tap **Borrow time**. Each highlighted drum shows its extra payout. Select one directly or use the arrows. The most valuable offer is selected first. Review the original symbol, replacement and payout, then confirm or cancel. Escape cancels the preview.
- One rewind restores a single face from the preceding Cathedral spin. The cabinet must have spun both times and be active. A new pair returns one stake. A restored triple adds four stakes to the pair already paid. Natural triples pay the full paytable.
- A rewind costs 45 fragments per gold of the original coin setting. Changing the next bet cannot change the offer. You may revisit the vault before using it. Spinning here again or cashing out closes the previous offer. Keeping your fragments for a triple is always an option.
- The game saves the new face, fragment balance and extra gold together before the animation. Rewinding never advances the expedition or charges another wager.

The six natural triples pay 6, 8, 10, 14, 20 and 40 times the stake. The 90 pairs among the 216 equally likely outcomes bring the base return to 188/216, or 87.04%. Spending every 45 fragments on four extra gold can add at most 8.89 percentage points over time. In a seeded simulation of 100,000 nine-cabinet spins, taking the best available rewind whenever possible returned 92.84%. Waiting for triples returned 96.33% in that sample. Run `node source/clock-balance.cjs` to reproduce it.

## The Vaults Below

*The little dragon guarding the door insists he is the original Pip. The big one has started checking his pockets.*

**[Try all four vaults](vaults-demo.html)** in a separate practice expedition with 2,000 gold and three copies of each crystal. The shortcut goes straight into the Hoard. The main game keeps your existing VI save.

![Blender preview of Pip guarding the Hoard](hoard-preview.png)

Press **U** on the surface. Light the beacon at a vault island with free spins, then choose **Enter** or tap the miniature on that island. Travel between lit vaults at the top of the screen. **Look up** shows the underside of the island. **Island** takes you back out.

| Beacon | Vault | Special rule |
| --- | --- | --- |
| Pip’s Landing | The Dragon’s Hoard | A coin, crown and dragon in any order add twice the coin bet to Pip’s stash. Any triple releases it once, including new deposits. Look for the tiny door beside Pip. |
| Chapel of Lost Minutes | Clockwork Cathedral | Wind the clock and restore one previous symbol with Borrowed Time. |
| The Lantern Caps | The Spore Vault | A triple spreads to active machines directly above, below, left and right. Each losing neighbor that shows that symbol pays twice its coin, once. |
| The Ember Mill | The Multiplier Forge | Choose up to two crystals from keeper satchels. Their factors add to a maximum of 12×. The first winning cabinet in reading order uses the crystals, even on a pair. If every machine misses, you keep both crystals. |

Each vault remembers its own stake, active machines, last spin and best payout. Tap a cabinet or press **1–9** to switch it on or off. **Solo** selects the center cabinet. **All** restores all nine. The button shows the total cost in gold. Press **Space** or tap **Spin**. A pair refunds the individual stake. **Pays** lists each triple. Switching vaults clears any unspent selection and leaves your crystals in their satchels.

Your purse and treasury travel with you. **Spin net** measures the last pull in this vault. **Run** includes all expedition earnings and deducts the opening purse and treasury transfers. Cashing out keeps each vault’s history and Pip’s unclaimed stash. Vault spins leave surface reels, keeper travel and nudge charges alone.

With all nine machines active, the theoretical returns per gold wagered are 94.91% in the Hoard including the eventual payout of the stash, 94.80% in the Spore Vault, and 94.44% at the Forge before crystals. The Spore Vault drops to 90.74% with a single cabinet. The formulas and all 216 equally likely symbol combinations are checked in `source/lower.test.cjs`. Individual runs can vary widely.

## The world beneath

*Pip finally spat it out. It was a door.*

On the surface, switch on sound for the bell score, then choose **Follow Pip** or press **U**. The first flight starts above the Nine Kingdoms and passes through five rotating brass rings. The real-time descent runs for about nine seconds. Space skips the flight. Reduced motion goes directly to the islands.

**[Start with the descent](descent-demo.html)** for an isolated practice run. This shortcut opens on the flight with sound off. Open the regular game to save your lamps.

![Blender view of the nine islands beneath the well](underkingdom-preview.png)

### Lighting the palace

1. At Pip’s Landing, tap **Spin · Free** or press Space. Three matching symbols light a beacon. A matching rune stays in place. Every spin guarantees at least one new match, with a 21% chance for each other unlit rune.
2. Choose a neighboring island along a bridge or tap **Next island**. Pick your own route around the perimeter. All eight outer lights unlock the central palace.
3. Light the palace to reveal what has been waiting in the crown. Try **Look up** for a view of the world through the well.

Drag the scene to orbit. Pinch or scroll to zoom. Tap a settlement, choose a tile on the small map, or use number keys 1–9 in map order. **M** switches between a settlement and the map. **L** looks up. **Flight** replays the descent. **Ascend** flies home. Escape returns immediately.

Island travel and beacon spins are free. Gold wagers begin only when you spin inside a vault. No surface achievement is required. A keeper's 21-spin expedition to the Underkingdom remains a separate route.

### Building the new scenes

Run these from the VI directory. The original 13 GLBs are reused on the surface. Three further models provide Pip, the well, all nine islands, the cavern and the four playable interiors. Regenerating the model also updates the offline mirror.

```sh
blender -b --python-exit-code 1 --python source/underkingdom.py
blender -b --python-exit-code 1 --python source/below.py
blender -b --python-exit-code 1 --python source/cathedral.py
node source/test.cjs --vaults-demo --art
blender -b --python-exit-code 1 --python source/flight.py -- halls
node source/test.cjs --descent-demo
node source/test.cjs --descent-demo --reduce
node source/depth.test.cjs
```

To render the six-second Cathedral short and its bell score, run `sh source/render-clock.sh`. It writes `/tmp/Clockwork-Cathedral.mp4`. Use `node source/test.cjs --clock-demo --art` followed by `blender -b -P source/flight.py -- halls cover` for the Cathedral still.

The preview is a separate Blender render using the camera and actor transforms exported from Three.js. Its lighting, water and portal are Blender approximations of the interactive shaders. To reproduce the movie with Blender 5.3, Node 22, Python 3 and FFmpeg, run `sh source/render-flight.sh`. Set the BLENDER environment variable to the executable if needed. The script writes frames to `/tmp/vi-reel` and the finished short to `/tmp/Pips-Descent.mp4`. The game uses the included `flight.mp3` and needs no rendering tools.

## The surface

**Try [Kingdom Expeditions](expeditions-demo.html)** to meet all nine keepers immediately. Press **Send Pip**, spin three times and open **Pip returned!** to read his report. Practice leaves your usual save untouched.

**Watch [The King’s Roads](roads-demo.html)** for a collision, a Silkvale split and three rare routes. Switch examples with **Next practice road**. The demo uses scripted spins in an isolated purse.

**Start with [kingdoms-demo.html](kingdoms-demo.html)** for a visit to all nine awakened capitals. This preview includes four sample monuments and two working replay portals. All practice modes run without reading or writing your regular save.

![Blender render of the nine capitals with shrines, keepers and monuments](nine-kingdoms.png)

## Kingdom Expeditions

Press **E** or open **Kingdom Expeditions** in the Atlas. Seven lifetime finds of the same relic awaken its keeper. Choose one keeper and one destination. Dispatch is free and a party moves through one real door per paid spin at any bet. You can keep playing while they travel. Nudges, Scavenge, free dungeon spins, Gambits and replays leave the trip alone.

| Destination | Paid spins | First visit | Souvenirs | Specialists |
| --- | ---: | ---: | --- | --- |
| Forgotten Cellars | 3 | 37 gold and one spare of the keeper’s home relic | Common relics | Pip, Meri, Porridge |
| Sunken Archives | 7 | 49 gold | Maps and artifacts | Minnow, Lace |
| The Shattered Road | 12 | 72 gold | Multiplier crystals | Tock, Flurry |
| The Underkingdom | 21 | 108 gold | Legendary treasures | The King, Pith |

The camera follows automatically. Drag, zoom or enter a room to take control. Press **E** and choose **Follow** to pick up the trail. Reduced motion offers **Find** for an instant view. Cashing out pauses the expedition until you start another run.

All rewards arrive automatically on the final paid spin. Tap the return notice for the keeper’s tale. The journal retains the last 36 trips across all keepers. Select any portrait to see that keeper’s entries and permanent satchel. Specialists bring back two different souvenirs. Other keepers bring one. Each keeper finds missing items first, with four to find per destination. Shattered Road crystals can be spent at the Ember Mill. Other souvenirs remain in the collection. The first Cellars spare goes straight to your Reliquary and can be used in a Gambit.

First-visit grants apply once per destination across the whole save, totaling 266 gold. Every 16 steps on completed trips adds one gold on return, carrying leftover steps forward. With continuous dispatch this recurring award adds at most 0.087 percentage points to long-run return at 72 gold per spin. The balance simulations below exclude keeper trips.

## The King’s Roads

A gold banner appears when a paid spin delivers a road bonus. The pilgrims carry gems over the map as soon as the reels settle. Press **B**, tap the banner or use **Last paid** to see the original winning rooms together. Choose a pilgrim to follow, switch back to **All rooms**, or replay the delivery. The music button toggles sound. Reduced motion shows the final delivery immediately.

The game credits the bonus once, along with the rest of the paid spin. You can spin again or cash out immediately. The receipt distinguishes the additional road gold from regular line prizes. A nudge can move a door or change a win, but the saved delivery still uses the original reel faces. The next paid spin replaces it.

| Winning neighbors | Gem | Multiplier |
| --- | --- | ---: |
| Ashwake and Brassfall | Dragonforged | 2× |
| Pelagos and Rimeglass | Frozen Tide | 3× |
| Briarwick and Rootspire | Wild Bloom | 3× |
| Aurelis and Veilcourt | The King’s Ransom | 5× |

The map wraps in both directions. Two qualifying pairs can combine if they share a room or have one winning door between them. One gem travels from each end to a shared destination. If a winning Silkvale room touches that destination outside the route, one copy travels there. A collision takes priority over a single gem, then a route with a copy wins a tie.

Each gem multiplies the first paying line at its destination. Rows are read top to bottom, then columns left to right. The bonus is the line prize at the current coin bet times the multiplier minus one copy of the line. Other lines, multiple-line doubling, five-crown jackpots, nine-seal sweeps and relic selection are unchanged.

In the first demo, Dragonforged and Frozen Tide become **6×** at room 36. Its 15-gold line now pays 90, adding 75. Silkvale copies the gem to room 27, turning a 6-gold line into 36. The receipt shows **105 extra gold**.

### Activation and rare routes

A single uniform roll on each paid spin checks for one event. The thresholds below are cumulative and apply only when the matching geometry exists. An unsuccessful special check falls through to the next eligible check.

| Roll below | Geometry in one connected group | Result |
| ---: | --- | --- |
| 0.08% | All nine kingdoms | Ascension · 50× |
| 0.25% | A simple loop of four to six rooms | The Crown Road · 12× |
| 0.5% | A triangle with three different kingdoms | Royal Convergence · 7× |
| 7% | At least one affinity pair | Single, collision or split |

The three special events pay a single destination. Ascension shows the first three steps of the group’s traversal, with the prize at the third landing. These checks only apply to paid spins. Free exploration, Scavenge, nudges, Gambits and replays never initiate them.

## Kingdom Awakening

Press **K** or tap **Kingdoms** to open the atlas. Choose a portrait, or use the left and right arrow keys. Drag the island to orbit, scroll to zoom or use the buttons. Tap a shrine, building or keeper for a story. Tap the ground to return to the founding legend. Each relic in the Reliquary also has a link to its homeland.

**Visit** takes you to one of that kingdom’s eight rooms on the 72-room map. Visiting again cycles to the next matching room. Tap a landmark in a focused room to inspect it. The atlas is free, and exploration leaves the current bet and reels alone.

| Kingdom | Chamber | Settlement | Keeper |
| --- | --- | --- | --- |
| Ashwake | Ember Drake | Cinder Cradle | Pip, the last hatchling |
| Aurelis | Gilded Hoard | The Mint of Bells | Meri, the wandering factor |
| Briarwick | Briar Kitchen | Lanterncap Village | Porridge, the spore cook |
| Veilcourt | Hollow Court | The Unfinished Palace | The king who stepped down |
| Pelagos | Tide Gate | The Highwater Arch | Minnow, courier of rain |
| Silkvale | Silk Hollow | The Loom Between | Lace, keeper of lost paths |
| Brassfall | Cinder Forge | The Clock Foundry | Tock, the spare minute |
| Rimeglass | Rime Cavern | The Choir of Ice | Flurry, listener in snow |
| Rootspire | Root Sentinel | The First Orchard | Pith, gardener of worlds |

The first find raises a shrine. Three finds build the settlement. Seven bring the keeper home. Each milestone appears in the capital and all eight associated chambers. The count uses lifetime finds so staking a spare preserves your buildings and inhabitants.

The deepest Echo earned with that relic determines the monument. Three or four wins raise a golden star that opens the matching trophy in the Hall. Five or more create a portal straight into that recorded route. When two runs tie, the latest one is featured. The Hall still holds both.

## Continuing from V

VI copies a valid V save once on first opening when both launchers share the same browser origin and profile. This includes the balance, collection, active Gambit, keeper journey, Worldseed and Hall. VI writes only its own save. Browsers may isolate local files, ports and profiles. If the V save is unavailable, VI starts with 2,000 gold. The original V folder is independent.

## Hall of Echoes

Press **R → Hall of Echoes**. For a preview, open **echoes-demo.html**. It starts with four example trophies, runs entirely in practice mode and never reads or writes your regular save.

Opening the third chest of a Relic Gambit records a trophy immediately. The same trophy grows with each deeper win. Extracting, losing a later bet, cashing out or starting another expedition keeps the winning route in the Hall. The highest offer is the value of the last chest won. Only extraction credits gold to your purse.

| Chests won | Trophy | What changes |
| --- | --- | --- |
| 3 | Triple Crown | A gilded miniature of the opening ring surrounds your relic. |
| 4 | Nested Crown | A second, smaller ring shows the next floor inside the first one. |
| 5 | Legendary | Six violet jewels orbit the nested rooms. |
| 6–8 | The Infinite | A moving blue vortex and interlocking hoops surround the dungeon. |

Select a trophy and tap its miniature or **Enter the echo**. Follow the highlighted room, the central chest or the button below the scene. Ascend to revisit earlier rooms. Use **Hall ×** to return to the same trophy. Replay shows the original final reel faces at each won chest, the path and the gold offered. It cannot change the outcome or spend anything.

The Hall shares the browser save with the collection. In-progress gambits from earlier IV versions retain any recorded wins. Already completed gambits from versions without the Hall have no surviving room history to import.

## Relic Gambit

Open **gambit-demo.html** for practice with four of every relic. Practice never reads or writes your regular save. Open the main launcher to play with your own collection.

Press **R**, select a relic with a spare and choose **Relic Gambit**. You can also reach it from the free Worldseed. Confirming the stake spends exactly one spare. Your first copy and ranks earned at three and seven lifetime finds are protected. The shelf shows copies still held. The selected relic shows its lifetime count.

For each of the first two chests, light three of six rooms before you run out of spins. Lit rooms stay lit for the rest of that depth. A normal first chest gives you three spins for 5 gold. Your relic can change these terms. At every open chest the game shows the net result of your expedition if you extract now.

- **Extract** moves the entire prize into your purse once. **Cash out** then opens the treasury confirmation. Check the green Cash Out button for your net profit whenever you are ahead.
- **Descend** by choosing a lit room and tapping a path. Risk applies to the whole unclaimed prize. Missing the goal pays zero. No gold is deducted from your purse. You cannot ascend during a gambit.
- **Pause** saves the route and stake for later. Reopen the Reliquary and choose **Resume**. A paused run survives cash-out and can resume in the next expedition. Only one gambit can be active at a time. Free worlds and paid reels are independent.
- Space spins the remaining rooms. At a gambit decision, use the displayed buttons to extract or descend.

### Triple Crown

One open chest counts as one win. The third chest in a row is the **Triple Crown**. All six rooms must light, so each path gives you two extra spins compared with the second chest. Win and the whole prize multiplies. You can extract it immediately. On the fourth chest and beyond, four lights open the chest.

| Path | Second chest · 3 lights | Triple Crown · 6 lights | Fourth onward · 4 lights |
| --- | --- | --- | --- |
| Verdant | 3 spins · 76.2% · 1.28× | 5 spins · 17.2% · 6× | 3 spins · 46.3% · 2.1× |
| Arcane | 2 spins · 50.1% · 1.96× | 4 spins · 8.7% · 12× | 2 spins · 21.1% · 4.6× |
| Infernal | 1 spin · 15.3% · 6.2× | 3 spins · 3.1% · 32× | 1 spin · 3.2% · 30× |

Each percentage is the chance of opening **that chest** from a fresh ring. The Tide Compass adjusts the second-chest odds for its forecast. Prizes replace the previous offer and round down to whole gold. You can switch paths after each win. Here is what repeating the same path pays from a standard first chest.

| Path | Win 1 | Win 2 | Win 3 | Win 4 |
| --- | ---: | ---: | ---: | ---: |
| Verdant | 5 | 6 | 36 | 75 |
| Arcane | 5 | 9 | 108 | 496 |
| Infernal | 5 | 31 | 992 | 4,000 |

The last chest requires extraction at depth 7 or 4,000 gold, whichever comes first. The Worldseed extends these limits to depth 8 and 8,000 gold. If several paths hit the same ceiling, only the highest chance is shown. A saved bet from an earlier version keeps its agreed target, spin count and prize. The next path uses the new rules.

| Relic | Power |
| --- | --- |
| Emberheart | Double the first prize if the drake lights by the time the chest opens. |
| Key of Plenty | The Gilded Hoard lights on the first spin. |
| Briar Cordial | On depth 1, refund the first spin that lights no new rooms. |
| The Unworn Crown | Start at 6 gold. |
| Tide Compass | At the first chest, see if the first room on the next spin will win. The forecast travels with you. |
| Weaver’s Brooch | On depth 1, hold the first matching adjacent pair of reel columns in each unlit room. |
| Pocket Sun | After the first spin, light a random dark room if one remains. |
| Winterglass | Take four spins on depth 1. |
| Worldseed | Explore the eighth depth with the higher prize ceiling. |

### Balance checks

These seeded simulations use fictional gold. The starting coin bet is one per room, or 72 per paid spin. Gambit prizes are fixed regardless of the coin bet. They contribute a smaller percentage of the wager at higher bets.

In 1,000,000 gambits split evenly across relics, 83.28% opened the first chest. Immediate extraction averaged 4.49 gold per spare, including losses. A second policy extracted at 35% of open chests and otherwise chose a uniformly random path until extraction, loss or a limit. It paid something in 38.76% of runs and averaged 3.89 gold per spare. Of 165,994 attempts at the Triple Crown, 16,041 opened it (9.66%).

Across 500,000 paid spins with a persistent collection, 20,714 spins (4.14%) delivered a road bonus. There were 2,170 collisions, 5,502 splits, 1,324 Royal Convergences, 440 Crown Roads and 10 Ascensions. Splits and collisions can coincide. Road prizes totaled 204,242 gold, about 0.41 gold per spin.

The same grids returned 94.26% before roads and 94.82% with roads. Choosing the highest expected value between extraction and all paths at every Gambit chest, including the Compass forecast, raised the estimated combined return to 98.44%. This estimate excludes nudges. Perfect use of every earned nudge would add at most about 1.39 percentage points over a long run at that bet. Return measures gold per wager. The table below measures how often a player finished ahead.

A separate test paired 20,000 fresh expeditions on identical paid grids. Each started at 2,000 gold with an empty collection and made 25 paid spins without nudges. The second player staked every newly found spare and extracted at the first open chest.

| Result | Paid spins alone | With first-chest extraction |
| --- | ---: | ---: |
| Ahead at least once | 62.79% | 64.16% |
| Ahead by 100 or more at least once | 28.62% | 29.21% |
| Ahead after 25 spins | 28.38% | 29.55% |
| Median net after 25 spins | −206 | −172 |
| Mean net after 25 spins | −93.64 | −62.50 |

The main change in these short sessions was a smaller typical loss. An early opportunity to cash out ahead remained more common than finishing ahead.

## The Droste Dungeon

Tap the **Worldseed** beside the Reliquary, or press **D**. The seed is available from your first visit. You can also select the Worldseed in the display case, or enter a winning Gilded Hoard chamber and tap the miniature dungeon hovering above its coins. The entrances pause during Scavenge and reel selection.

![A miniature dungeon inside an open coffer](droste-preview.png)

*Offscreen view of the 3D scene with simplified reel symbols. The game adds the controls, win markers and particles.*

1. **Spin free** or press Space. Six rooms surround the chest. A matching line of three or more symbols lights the room and holds its reels on future spins.
2. Light at least three distinct rooms over any number of spins. The coffer opens to reveal the next dungeon. The gold diamond marks the selected room. Tap a different lit room to change the preview.
3. Tap the chest or press Space to fly into the chosen world. The room you picked sets the theme and appears in its ring. Each world has its own six reel panels and another chest.
4. **Ascend** or press Esc to step back one level when idle. You can follow another branch or revisit the same world with its reels intact. **Exit** returns to your original view from any depth. Opening the Worldseed again resumes at the world you left.

The dungeon tracks your current depth and number of distinct worlds visited. Free spins never spend or award gold, relics, seals or nudge charges. The next outcome and current branch are saved before each animation, so closing mid-spin keeps the outcome. The tree lives in the V save through cash-outs and restarts. Only the current world and up to two miniature levels are rendered. Browser storage limits still apply to very large trees. Reduced motion skips the camera flights.

## The Reliquary

Press **R** or tap the jewel at the top right of the map. Pick any of the nine sculptures. Drag to turn it, or focus the model and use the arrow keys. Pause and play control automatic rotation. Undiscovered relics appear in stone until the pilgrim brings them home.

![The nine relics, rendered from the game models](relics-preview.png)

A paid spin with **six or more connected winning rooms** awards one relic. The largest trail's pilgrim carries it above their hood. The highest-paying chamber on that trail determines the relic. If groups tie in size, the group containing the lowest room number wins. Ties between chamber prizes rotate by spin number in trail order. The last-spin receipt records the find.

The first copy unlocks the relic's colors and story. Three copies add a gold halo (**Awakened**). Seven add orbiting jewels (**Radiant**). More copies still count. The collection stays in your V save through cash-outs, new expeditions and recovery. You can spin again immediately. Walking, nudging, reloading and Scavenge cannot award another copy. Relic powers apply only during a gambit.

## The Living Dungeon

Look for the **amber pilgrim** crossing the stepping stones near the drake. This opening patrol runs before your first bet. The blue pilgrims stay in their rooms to face the guardians.

After a spin, each pair of adjacent winning chambers opens a door marked by a glowing diamond. The map wraps, so a path can cross either edge. One pilgrim walks each connected group, returning along branches to visit every room. A lone win still pays. The doors reflect the current room results, including changes from nudges. Walking a trail is free. The King’s Roads bonus is determined by the original paid spin.

- Tap **Follow pilgrim** or press **F** to track the largest group. The number shows how many rooms belong to it. Tap **›** to switch groups.
- Press **F** or **Esc** to return to your previous view. Drag or zoom to take control where you are. Entering a chamber also releases the camera.
- With reduced motion enabled, **Find pilgrim** jumps to a still view. Scavenge uses its own lantern and hides the trails.

## Scavenge

Open **scavenge-demo.html** for a practice run starting at zero. You can also open it from the help panel. Practice runs never read or update the saved game. Use **Return to game** to leave practice.

In a normal expedition, **Scavenge** replaces Spin if the purse and treasury together hold less than 72 gold. The treasury also offers Scavenge after cashing out below 72. The old restart option remains available there.

1. Follow the lantern to the one illuminated room. Tap it, choose **Search · Free**, or press Space. **Find room** brings it back into view after panning.
2. Each free search finds 3 gold. Add four times the usual one-coin line prizes, including the normal doubling for multiple lines. A triple finds 11 gold in total. Crowns pay as ordinary symbols. Paid jackpots, seals and nudge charges stay separate.
3. Search the same room again after a miss. After a match, choose **Next room** to light a different type of chamber. The progress bar tracks the purse during an expedition or the treasury if you already cashed out.
4. At 72 or more, **Reopen vault** returns you to the paid board at the one-coin setting without placing a bet. If you cashed out, **New expedition** lets you choose a purse. You keep all excess gold. Even with no matches, recovery takes at most 24 searches.
5. **Leave** keeps the gold found so far. If the purse and treasury together can now fund a spin, you can refill directly from the treasury. Closing the browser during a normal search preserves the resolved outcome and the lantern location when saving is available.

## Wager and cash out

You start with **2,000 fictional gold**. Choose 1, 2, 3, 5 or 10 coins per room with the − and + controls. Space spins all 72 rooms together, including rooms outside the current view. The button displays the total price of 72, 144, 216, 360 or 720 gold.

- **Purse** is available gold for this expedition. **Run net** subtracts the starting purse and all treasury transfers from the current purse.
- **Last paid** includes all prizes from the previous spin and its nudges. Click it for an itemized receipt. **Spin net** deducts that spin’s wager.
- **Cash out** between spins to move the entire purse into the treasury. Unspent nudge charges expire. Choose how much of your treasury to take on the next expedition. Any gold left in the treasury is safe from wagers.
- If the purse runs short, tap **Yes** on the transfer prompt. It refills up to the starting purse or the current spin cost, whichever is greater, limited to the available treasury. **Later** dismisses the offer. Tap the treasury balance to bring it back or refill early. The transfer preserves the board, nudges and expedition. It never starts a spin.
- If your combined gold covers the 72 minimum but the selected bet is too high, the prompt offers to set the coin bet to 1 when your purse is below 72. If the purse already covers a smaller bet, lower the wager yourself. If the entire treasury has less than 72 gold after cashing out, you can scavenge or restart with 2,000 gold.
- All currency is fictional. There are no purchases or real-money withdrawals.

## Payouts

All multipliers apply to the coin bet on **one room**. Only the longest contiguous horizontal or vertical run pays within each line. Diagonals do not count.

| Event | Prize |
| --- | --- |
| Three identical symbols | 2× |
| Four identical symbols | 6× |
| Five identical symbols | 15× |
| Multiple winning lines in one room | Twice the sum of those line prizes |
| Each five-crown row | An additional 500×, outside the doubling |
| All nine room types win on the same spin | An additional 24× once |
| A nudge creates one or more new lines | 2× once, using the previous spin’s coin bet |

For example, a two-coin spin costs 144 gold. A room with a five-crown row and a matching vertical triple returns (15 + 2) × 2 × 2 + 500 × 2 = 1,068 gold. Other room wins and the nine-seal bonus add to that payout.

Seals reset on each paid spin. The last missing room type pulses when eight have won. Click the seal display to see the paytable or jump to a room. A crown jackpot brings its room into focus unless reduced motion is enabled.

## Controls and saving

- Drag across the map and tap a chamber to enter. Drag inside to orbit. Scroll or pinch to zoom. Arrow keys change rooms. Esc returns to the map.
- After a paid spin, press **N** to inspect the reels. Click a column or press **1–5** to advance one stop. Esc cancels. Each run starts with one charge and recovers one every two paid spins, up to three. A specific run of matching symbols pays only once per board. Nudges never add seals or jackpots.
- Sound starts muted. The browser saves the treasury, purse, current board, nudge history and latest receipt in local storage. The resolved outcome is saved before the reels finish moving so reloading cannot replay the same bet.
- Reopen the same file or server address in the same browser profile. Changing address, moving the HTML file or clearing site data may give you a fresh balance. If saving is unavailable, a session-only warning appears.

## Work on the scenes

Double-click play uses a compressed mirror of the models in `models/offline.js` because browsers restrict local file fetching. After editing GLBs in Blender, run `python3 source/pack.py` from this directory to refresh the mirror. This preserves your edits.

For live GLB iteration, run `python3 -m http.server 8000 --bind 127.0.0.1` from this folder and visit [the local game](http://127.0.0.1:8000/dungeon-slaughts-vi.html). HTTP mode reads the sixteen individual GLBs directly.

| File | Role |
| --- | --- |
| `lower-rules.js` | Wagers, paytables, crystal inventory and save verification |
| `halls.js` | Vault cameras, cabinets, HUD and animated awards |
| `models/cathedral.glb` | Clock face, stained glass, pendulums, gears and articulated hands |
| `source/cathedral.py` | Blender source for the Cathedral |
| `models/below.glb` | Three halls, six-symbol drums, treasure, doors and clockwork |
| `source/below.py` | Blender source for the vault interiors |
| `underworld.js` | Flight, beacons, free spins, camera and navigation |
| `models/underkingdom.glb` | Pip, wings, gearwork, well, landmarks and islands |
| `source/underkingdom.py` | Blender source for the lower world |
| `economy.js` | Paytable, road resolution, scoring, purse and treasury calculations |
| `roads.js` | Gem carriers, delivery animation, replay camera and practice examples |
| `kingdoms.js` | Atlas, island navigation, growth, histories, roaming keepers and physical portals |
| `models/kingdoms.glb` | Shared floating island, shrine, star, monument and nine sets of landscapes, settlements and keepers |
| `source/kingdoms.py` | Procedural Blender sculptures |
| `game.js` | Spin timing, saved state, seals, HUD and sound |
| `gambit.js` | Stake, powers, odds, paths, prizes and saved gambit checks, trophy records |
| `echoes.js` | Hall of Echoes, miniature chambers, trophy selection and personal records |
| `droste.js` | Saved world tree, free spins, nested 3D views and travel |
| `models/coffer.glb` | Floating island, treasure chest and hinged canopy |
| `source/coffer.py` | Worldseed coffer sculpture |
| `relics.js` | Display case, shaders, rank effects and pilgrim cargo |
| `models/relics.glb` | Nine collectible sculptures with shared material conventions |
| `source/relics.py` | Relic geometry generated by the Blender script |
| `living.js` | Wrapping routes, animated pilgrims, stepping stones and tracking camera |
| `vault.js` | GLB loading, WebGL materials, camera, reels, interactions and effects |
| `vault.css` | Responsive interface |
| `models/vault.glb` | Shared stone shell, brass bezel and traveler |
| `models/ember.glb` through `models/root.glb` | Nine sets of scenery and animated props |
| `source/sculpt.py` | Blender generator, chamber artwork and mesh exporter |
| `vendor/` | Local Three.js r128 and matching GLTFLoader, MIT license included |

Each themed GLB overlays the shared chamber at the origin. Import both into Blender to see the complete architecture. The reels, glow, vortex, contact shadows and outcome effects are added at runtime. The Blender floor spans −3.4 to +3.4 on X and Y, with Z up. Keep mesh names and origins when editing. The app moves `Pilgrim`, `Guardian`, `Lid` and `Hammer` independently. Vertex colors contain the palette and baked occlusion. The first UV coordinate selects the surface finish (0 diffuse, 0.25 stone, 0.5 metal, 0.75 luminous, 1 crystal).

### Rebuild from the procedural source

This command **replaces the thirteen surface models and the offline mirror**. Back up hand-edited models first. The generator was developed with Blender 5.3 on macOS.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --factory-startup -b --python-exit-code 1 -P source/sculpt.py
```

To build just the kingdoms and repack the offline mirror, append `-- --kingdoms-only` to the Blender command. The atlas uses `Land0` through `Land8`, `Town0` through `Town8` and `Soul0` through `Soul8`. The keeper origins sit at their feet. To regenerate the Blender contact sheet from the exported models, run Blender from this directory with `-b -P source/kingdoms-preview.py`.

To rebuild only the relics and refresh the offline mirror, append `-- --relics-only` to the Blender command. Keep the nine mesh names in sync with `relicCatalog` in `relics.js`.

To rebuild just the Worldseed coffer and refresh the offline mirror, append `-- --coffer-only` to the Blender command. The lid is named `Canopy` and its pivot is set at runtime.

### Check changes

With Node 22 or newer, run these from the project folder.

```sh
node source/lower.test.cjs
node source/clock.test.cjs
node source/test.cjs --clock-demo
node source/test.cjs --clock-demo --reduce
node source/test.cjs --vaults-demo
node source/test.cjs --vaults-demo --reduce
node source/depth.test.cjs
node source/test.cjs --descent-demo
node source/test.cjs --descent-demo --reduce
node source/practice.test.cjs
node source/economy.test.cjs
node source/test.cjs
node source/test.cjs --reduce
node source/test.cjs --gambit-demo
node source/test.cjs --echoes-demo
node source/voyages.test.cjs
node source/test.cjs --expeditions-demo
node source/test.cjs --expeditions-demo --reduce
node source/roads.test.cjs
node source/test.cjs --roads-demo
node source/test.cjs --roads-demo --reduce
node source/kingdoms.test.cjs
node source/test.cjs --kingdoms-demo
node source/test.cjs --kingdoms-demo --reduce
node source/balance.cjs 1000000
node source/gambit-balance.cjs 1000000 500000
node source/expeditions.cjs
```

The rule tests check practice isolation, Scavenge recovery, payouts and treasury arithmetic. The game tests load the real models, check the offline mirror and exercise all 432 directed neighbor steps, trail changes, the nine relics, collection persistence, rank effects, Worldseed branches through 129 levels, preview alignment, chamber entry, camera tracking, projection, all 405 reel picks across three screen sizes, saved balances and UI actions using a mock DOM and renderer. The kingdom checks cover first-visit import, independent saves, progression, island ray picking, all nine sets of meshes, reduced motion, and trophy and replay destinations. The three balance scripts simulate the main paid game, gambit outcomes and paired expeditions. The gambit script also checks the displayed odds by counting possible reel grids.

In a separate baseline simulation of 1,000,000 one-coin spins without road or relic bonuses, the paid-spin return was 94.069%, with 30.800% profitable spins and 12,616 spins with at least one crown jackpot. This is a sample, not a guaranteed outcome. Nudges are optional and excluded from that measured return. At a constant coin bet, using every earned charge successfully adds at most about 1.39 percentage points over the long run, since each pair of paid spins earns one charge worth at most two coins.
