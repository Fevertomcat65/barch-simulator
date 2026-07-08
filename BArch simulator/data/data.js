// data/data.js - data merger
// Load order: names.js -> npcs.js -> scenes_*.js -> data.js (last)

window.GAME_DATA = {
  names: window.GAME_NAMES,
  npcs: window.GAME_NPCS,
  scenes: [].concat(
    window.SCENES_INTRO || [],
    window.SCENES_Y1 || [],
    window.SCENES_Y2 || [],
    window.SCENES_Y3 || [],
    window.SCENES_Y4 || [],
    window.SCENES_Y5 || [],
    window.SCENES_FINALE || []
  )
};
