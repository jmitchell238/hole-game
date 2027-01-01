// The Medieval level. js/levels/medieval-plan.js rolls a new kingdom every match
// (which place is where, every item, what moves and the painted ground); this
// file hands it to the game. How to add a level: see city.js.
(function () {

let plan = null;

// world, spawns, zones, movers and loops are rolled every match.
function generate() {
  plan = planMedieval(() => rand(0, 1));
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

// A fresh storybook morning: clear blue sky, white-gold sun, green bounce light.
registerLevel({
  id: 'medieval',
  name: 'Medieval',
  sky: 0x9fd6f5,
  hemi: [0xe4f3ff, 0x7c9a4e, 0.9],
  sunColor: 0xfff1c8,
  soil: ['#7a5a38', '#2f2116'],
  skirtColor: MEDIEVAL_COLORS.grass,
  paintPad: MEDIEVAL_PAD,
  progressLabel: 'Kingdom devoured',
  startR: 8,
  generate,
  paintGround(p) { plan.paint(p); },
  populate,
});

})();
