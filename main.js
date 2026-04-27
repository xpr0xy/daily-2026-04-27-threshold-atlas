import { createScene } from './scene.js';
import { createSimulation, updateSimulation, applyPreset } from './simulation.js';
import { bindUI } from './ui.js';

const canvas = document.getElementById('scene');
const simulation = createSimulation();
applyPreset(simulation, 'calm bloom');

const sceneApi = createScene(canvas, simulation);
const ui = bindUI(simulation, sceneApi);

let lastTime = performance.now();
let logCooldown = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  updateSimulation(simulation, dt);
  sceneApi.render(dt);
  ui.updateReadouts();

  logCooldown += dt;
  if (logCooldown > 2.5) {
    console.log('atlas-stats', simulation.activity.toFixed(3), simulation.memoryAverage.toFixed(3));
    logCooldown = 0;
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
