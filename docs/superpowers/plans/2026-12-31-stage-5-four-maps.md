# Stage 5: Wild West, Medieval, Island, Winter

**Goal:** the other four maps reach the standard City has in 2.45.000: designed places made of kit items, something worth eating from the first second to the last, moving life, landmarks to chase at the end. Performance mode draws a late match at least as fast as 2.44.004 did.

**Dec 31, 6:50 PM: James chose Wild West only.** Medieval, Island and Winter stay as they are. Their drawn items wait, unfinished, on branch `other-maps-draft`.

**Spec:** `docs/superpowers/specs/2026-12-29-voidrush-overhaul-design.md` (stage 5, and the low-power part of stage 6). **How City was done:** `docs/superpowers/plans/2026-12-31-stage-3-4-look-and-city.md`; its kit contract, axes, art direction and constraints hold here too. Branch `four-maps`; nothing goes to `main` until James says yes. Version `2.46.000`.

## Tasks

| # | Task | Files |
|---|---|---|
| P | Performance mode speed | `js/batch.js`, `js/kit.js`, `js/config.js`, `js/engine.js`, `js/main.js`, `js/paint.js` |
| S | Shared layout tools, shared map checks | new `js/levels/plan-tools.js`, `js/levels/city-plan.js`, new `tests/unit/map-checks.js`, `tests/unit/city-map.test.js`, `index.html`, `sw.js`, `tests/unit/consistency.test.js` |
| W1, M1, I1, N1 | Items of one map | new `js/items/west.js`, `medieval.js`, `island.js`, `winter.js` (split in two files `-a`/`-b` only if over 900 lines) |
| W2, M2, I2, N2 | Layout of one map | new `js/levels/<map>-plan.js`, rewrite `js/levels/<desert, medieval, island, winter>.js`, new `tests/unit/<map>-map.test.js` |
| T | Pacing and full test run | tuning numbers, tests, docs |

Level ids stay `desert`, `medieval`, `island`, `winter` (they are saved). Display names stay.

## Shared layout tools (`js/levels/plan-tools.js`, pure, Node and browser, global scope)

Taken out of `city-plan.js`, which then uses them; City's layouts must come out byte-for-byte the same for the same random numbers.

```js
footprint(sizes, halfWidth, name, x, z, rot, out); footprintDistance(a, b); sampleLoop(loop, gap)
const P = makePlan(rng, { world, sizes, halfWidth, trunk, vehicles });
P.rng, P.pick(list), P.jit(a), P.shuffle(list)
P.place(name, x, z, rot, extra)        // true if the spot was free: no item, lane or kept-out spot in the way
P.addLoop(pts, radius, w)              // returns its index; w = half width kept clear. Add loops BEFORE items.
P.keepOut(x, z, r)                     // a round spot where nothing may be placed (spawns, doors, water)
P.allow = (name, x, z, r) => bool      // optional rule of the map, e.g. "only boats on water"
P.mover({ name, loop, s, speed, walk, headX })
P.zone(name, x, z, { ry, flip, half }) // a builder b in the zone's own coordinates, as in City: put, stack, rect, round,
                                       //   disc, ring, line, poly, ringArc, ringWalk; half = how far from its middle put() may reach (null = no limit)
P.topUp(names, spots, enough, inside, maxR)   // add small things at `spots` until `enough` food is inside(x, z)
P.fairStarts(spawns, names, { need, radius }) and P.fillCells(names, { need, skip })  // the two City top-ups, over the whole map
P.ground.push(p => ...)                // paint
P.finish({ zones, playerSpawn, botSpawns })   // the plan object City returns
```
`tests/unit/map-checks.js` exports `checkMap({ title, plan, sizes, halfWidth, trunk, itemFiles, stacks, skipCell, ... })`, which runs all of City's map checks over 40 layouts. `city-map.test.js` and each new map test call it.

## Map standards (checked)

World half-width 600-800. 1,300-1,600 items with movers. Radius under 5: 45-60%; 5-10: 20-30%; 10-20: 12-20%; 20-35: 3-6%; 35-60: 3-6 landmarks. At least 20 items of radius 10-20 in every quarter. Every spawn has 25 things of radius 8 or less within 125, and bots start over 200 from the player. No cell of an 8x8 grid under 8 items (Island: open water cells may have fewer, at most 10 such cells, and never an empty one: buoys, swimmers, boats, dolphins). No overlaps, nothing in a lane. 40 random numbers, 30+ different arrangements.

Every landmark must be worth a detour and stand well apart from the others. 30-70 things move.

## Items

Names carry the map's prefix because item names are global. Maps may also use City's items where they fit (`crate`, `pup`, `kid`, `lamp`, `bench2`, `treepine`, `hedge`, `shrub`, `flowerbed`, `picnic`, ...). People, animals and vehicles look along +x; everything else faces +z. Name: radius / height.

### Wild West (`ww`), sunny red-rock desert, warm and dusty but saturated
- under 5: wwtumble 1.9/3.8, wwbottle 1.3/3.4, wwbucket 1.5/3, wwsack 2/3.4, wwhen 1.7/3, wwskull 1.9/2.4, wwsign 2/9, wwlantern 1.8/16, wwbarrel 2.4/5.4, wwpricklypear 2.5/6, wwcowboy 3/10.5 (tinted), wwlady 3/10, wwcoyote 3/5, wwcrates 3.6/7, wwcalf 3.8/5.6, wwtrough 4.4/4, wwagave 3/4
- 5-10: wwcampfire 5/5, wwcactus 5.2/21, wwhay 5.4/6, wwhorse 5.6/10 (tinted), wwlonghorn 6/8, wwrock 6/7, wwminecart 6.2/7, wwhitch 6.4/5 (long thin), wwfence 7/5 (long thin), wwdeadtree 7/23, wwhandcar 7.2/8, wwwindpump 7.8/40, wwoutcrop 9/14
- 10-20: wwwagon 11/14, wwtipi 11/25, wwwatertower 11/42, wwtent 11.5/14, wwstagecoach 12.5/14, wwbarber 13/22, wwhouse 14/20, wwjail 14/18, wwstore 15.5/24, wwcoach 16.5/15 (train car, long thin), wwbutte 18.5/36
- 20-35: wwengine 20.5/19 (steam engine, long thin), wwbank 22/30, wwchurch 22.5/56, wwsaloon 24/34, wwhotel 26/42, wwstable 26/28, wwminehead 27/48
- 35-60: wwstation 40/36, wwarch 41/54, wwfort 50/42, wwmesa 56/64
- Areas: main street (false fronts, hitching rails, boardwalks), railroad and station with a train going round, ranch, mine, tipi camp (respectful: a camp, no people in headdress), canyon with mesa and arch, fort. Movers: train (engine + coaches on a loop), stagecoaches and wagons, riders, cattle drive, tumbleweeds.

### Medieval (`md`), bright storybook countryside
- under 5: mdcabbage 1.5/2.4, mdbasket 1.7/3, mdgoose 1.8/4, mdchick 1.3/2, mdbeehive 2/5, mdbanner 2/18 (tinted), mdbarrel 2.4/5.4, mdtorch 1.6/11, mdstump 2.5/3, mdshieldrack 3.6/7, mdpeasant 3/10 (tinted), mdlady 3/10, mdmonk 3/10, mdknight 3.2/11 (tinted), mdtarget 3.2/8, mdsheep 3.6/6, mdpig 3.3/4.6, mdscarecrow 3/11
- 5-10: mdanvil 5/6, mdfence 7/5 (long thin), mdwell 5.8/13, mdhay 5.6/7, mdrider 5.8/13 (knight on horse, tinted), mdcow 6/8, mdcart 7/8, mdrock 6.5/8, mdstatue 6/20, mdbush 5.2/7, mdapple 7.5/24, mdoak 9/32, mdstall 8.5/14 (tinted awning), mdtent 9/19 (tinted)
- 10-20: mdwagon 11/12, mdcottage 14/23, mdhouse 13.5/36, mdforge 15.5/24, mdbarn 18/27, mdcatapult 13/17, mdtrebuchet 16/36, mdtower 13/48, mdwall 15/20 (long thin), mdstones 18/17 (standing stones)
- 20-35: mdgatehouse 25/46, mdtavern 22/36, mdwindmill 21/58, mdwatermill 24/32, mdmanor 27/42, mdchapel 24/54, mdguild 26/46
- 35-60: mdcathedral 47/94, mdcastle 58/96, mdjoust 48/24, mdabbey 41/48
- Areas: castle town inside walls, market square, farms with striped fields, forest with a path and standing stones, tournament ground with tents, siege camp, river with bridges and a watermill, abbey. Movers: carts, riders on patrol, geese and sheep in lines, villagers.

### Island (`is`), turquoise lagoon, golden sand
- under 5: isshell 1.3/1.4, isstarfish 1.5/1, iscoconut 1.4/2.6, iscrab 1.8/2.2, ispail 1.5/3, isgull 1.7/3.2, isflipflops 1.5/0.8, isbuoy 2.4/7.5, istorch 1.7/12, issurfboard 2.6/14 (tinted), isturtle 3/3, isswimmer 3/4 (in a ring, at the water line, tinted), istourist 3/10 (tinted), issandcastle 4/6, isfern 4/6, isbarrel 2.4/5.4, iscooler 2.4/4
- 5-10: islounger 5/5 (tinted), isparasol 5.6/12 (tinted, with towel), ispalm 7.2/34, ispalmyoung 5.4/20, iskayak 6/3.4 (long thin, tinted), isjetski 5/6, isrowboat 7/5, isdolphin 5/7, istiki 5/17, isrock 7/9, isvolley 9.5/9 (long thin), ishammock 8/11, isfishrack 5.6/8, isbanana 5.4/8
- 10-20: ishut 12/21, istikibar 14/23, isstall 10.5/15 (tinted awning), isspeedboat 11/9 (tinted), isfishboat 15/25, issailboat 13/42 (tinted), iscatamaran 15.5/38, ispier 14/5 (long thin), islifeguard 10.5/23, isstilthut 14/23, isbungalow 15/22, isreef 16/10
- 20-35: isbeachbar 22/27, isvilla 24/32, islighthouse 20/86, isferry 30/34 (long thin), iswing 27/54 (hotel wing), istemple 27/46, iswreck 28/36
- 35-60: isvolcano 58/86, isliner 58/62 (cruise ship, long thin), isresort 43/72, isgalleon 40/68 (old sailing ship, plain flag)
- Areas: one big home island with a village, resort beach, harbour, jungle with temple, volcano; two or three smaller ones (lighthouse islet, reef, sandbar party); boats and swimmers between. Movers: boats round the bays, swimmers, dolphins, beach walkers.

### Winter (`wi`), crisp blue-white snow town at dusk-bright daylight, warm windows, lots of red and green accents
- under 5: wisnowball 1.7/2.4 (small pile), wigift 2/3.6 (tinted), wicane 1.5/9, wipenguin 1.7/4.6, wicandle 1.6/6, wilantern 2/18, wibarrel 2.4/5.4, wisled 3.4/4, wilogs 3.6/4, wisnowman 3.4/9.5, wikid 2.5/7.5 (tinted, wrapped up), wiwalker 3/10 (tinted, scarf and hat), wiskater 3/10 (tinted), wihusky 3/5, wifox 2.9/4.6, wiskis 2.2/12
- 5-10: wifirepit 5/5.5, wibench 5.5/5.4, wipinesmall 5/17, wipine 7.6/33, wireindeer 5.6/12 (no red nose), wisnowmobile 5.5/7 (tinted), wiicesculpt 6/21, wihedge 8/6.4, wifort 8/7, wisleigh 8/9, wistall 8.6/15 (tinted awning), wiigloo 9.6/9, wicar 9.8/9.5 (snow on the roof, tinted)
- 10-20: wibirch 10/30 (group of bare birches), wihut 11/17, wilift 11/44 (ski lift pylon with chairs), wiplough 13/14, wibus 17/15 (long thin), wicabin 14/25, wishop 14/25, witownhouse 12/39, wichalet 16/31, wicarousel 16/26
- 20-35: wibakery 21/36, wiclocktower 20.5/80, witoyshop 24/45, wichurch 24/60, wihotel 27/80, wigingerbread 22/37, wiskijump 30/56
- 35-60: wilodge 46/54, witree 36/104 (giant lit tree), wiicepalace 48/82, wirink 50/14 (skating rink with stands: its floor is open ice, so skaters move round it; layout keeps others off)
- Areas: market square with the giant tree, rink, old town streets, ski slope with lift and lodge, pine forest with cabins, ice park with palace and sculptures, sledding hill. Movers: skaters, sleighs, buses and ploughs, walkers, huskies pulling.

Triangles, full / lite: under 5: 160 / 60; to 10: 260 / 110; vehicles 420 / 150; 10-20: 500 / 200; 20-35: 900 / 350; landmarks 3000 / 1000.

## Done when
- Items: inside their radius and height, on the ground, recognizable from the game camera, no two things look copied from a known brand or character.
- Maps: the checks pass over 40 layouts; no wall of sameness, no bare ground from the game camera at any size.
- Pacing over 8 matches a map at level 5: no player goes 15 s without growing, 10% or more of the food left at 2:15.
- Speed: phone and Performance mode no slower than 2.45.000, and City in Performance mode back to 2.44.004's time at hole radius 60 and 90.
