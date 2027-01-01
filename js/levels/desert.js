// The Wild West level. js/levels/desert-plan.js rolls a new frontier every match
// (which place is where, every item, what moves and the painted ground); this
// file hands it to the game. How to add a level: see city.js.
(function () {

let plan = null;

// world, spawns, zones, movers and loops are rolled every match.
function generate() {
  plan = planWest(() => rand(0, 1));
  this.world = plan.world;
  this.playerSpawn = plan.playerSpawn;
  this.botSpawns = plan.botSpawns;
  this.movers = plan.movers;
  this.loops = plan.loops;
  this.zones = plan.zones;
}

function populate(addProp) {
  for (const o of plan.items) addProp(o.name, o.x, o.z, o.rot, { variant: o.v });
}

registerLevel({
  id: 'desert',
  name: 'Wild West',
  sky: 0xf9d9a4,
  hemi: [0xffeccb, 0xb98a5c, 0.9],
  sunColor: 0xffe6b8,
  soil: ['#b8763f', '#5a3320'],
  skirtColor: WEST_COLORS.sand,
  paintPad: WEST_PAD,
  progressLabel: 'Frontier devoured',
  startR: 8,
  generate,
  paintGround(p) { plan.paint(p); },
  populate,
});

})();
