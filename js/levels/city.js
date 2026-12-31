// The City level. js/levels/city-plan.js rolls a new town every match (which
// block is what, every item, the traffic and the painted ground); this file
// hands it to the game.
//
// ---- HOW TO ADD A NEW LEVEL ----
// 1. Draw its items with the kit (js/kit.js) in js/items/<name>-*.js.
// 2. Copy city-plan.js: a pure function that returns items, movers, loops and
//    paint, so tests/unit/city-map.test.js can check it without a browser.
// 3. Copy this file and call registerLevel({...}) with:
//      id / name        - key + label shown on the level-select buttons
//      sky, hemi, sunColor - atmosphere (hemi: [skyColor, groundColor, intensity])
//      soil             - [rimColor, deepColor] for the pit walls
//      skirtColor       - everything beyond the painted ground
//      paintPad         - how far the painted shapes run past the map edge
//      progressLabel    - results-screen text, e.g. 'City devoured'
//      generate()       - called at the start of every match: roll the layout and
//                         set this.world (half-width), this.playerSpawn ([x, z]),
//                         this.botSpawns ([[x, z], ...]) and, for traffic,
//                         this.movers and this.loops (js/traffic.js)
//      paintGround(p)   - draw the ground as shapes (js/paint.js)
//      populate(addProp) - place every item
// 4. Add the files to index.html and to ASSETS in sw.js.
// -------------------------------------------------------------------------------
(function () {

let plan = null;

// world, spawns, zones, movers and loops are rolled every match.
function generate() {
  plan = planCity(() => rand(0, 1));
  this.world = plan.world;
  this.playerSpawn = plan.playerSpawn;
  this.botSpawns = plan.botSpawns;
  this.movers = plan.movers;
  this.loops = plan.loops;
  this.zones = plan.zones;
}

function populate(addProp) {
  for (const o of plan.items) {
    const tints = KIT[o.name] && KIT[o.name].tints;
    addProp(o.name, o.x, o.z, o.rot, {
      y: o.y, stackId: o.stackId, variant: o.v,
      tint: o.t !== undefined && tints ? tints[o.t % tints.length] : undefined,
    });
  }
}

registerLevel({
  id: 'city',
  name: 'City',
  sky: 0xa8d8f0,
  hemi: [0xcfe8ff, 0x7a9a6a, 0.85],
  sunColor: 0xfff2d8,
  soil: ['#8a6a4a', '#4a3524'],
  skirtColor: CITY_COLORS.deep,
  paintPad: CITY_PAD,
  progressLabel: 'City devoured',
  startR: 8,
  generate,
  paintGround(p) { plan.paint(p); },
  populate,
});

})();
