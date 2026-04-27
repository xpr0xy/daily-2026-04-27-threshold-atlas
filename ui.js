import { applyPreset, injectPulse, resetField } from './simulation.js';

function bindRange(input, output, getter, setter) {
  const sync = () => {
    const value = getter();
    input.value = String(value);
    output.textContent = Number(value).toFixed(input.step === '0.01' ? 2 : 3);
  };

  input.addEventListener('input', () => {
    setter(Number(input.value));
    output.textContent = Number(input.value).toFixed(input.step === '0.01' ? 2 : 3);
  });

  sync();
  return sync;
}

export function bindUI(simulation, sceneApi) {
  const feedRange = document.getElementById('feedRange');
  const killRange = document.getElementById('killRange');
  const memoryRange = document.getElementById('memoryRange');
  const modeReadout = document.getElementById('mode-readout');
  const activityReadout = document.getElementById('activity-readout');
  const memoryReadout = document.getElementById('memory-readout');
  const terrainReticle = document.getElementById('terrainReticle');
  const terrainHint = document.getElementById('terrainHint');

  const syncFeed = bindRange(feedRange, document.getElementById('feedValue'), () => simulation.feedRate, (value) => {
    simulation.feedRate = value;
    simulation.activePreset = 'custom';
  });
  const syncKill = bindRange(killRange, document.getElementById('killValue'), () => simulation.killRate, (value) => {
    simulation.killRate = value;
    simulation.activePreset = 'custom';
  });
  const syncMemory = bindRange(memoryRange, document.getElementById('memoryValue'), () => simulation.memoryRetention, (value) => {
    simulation.memoryRetention = value;
    simulation.activePreset = 'custom';
  });

  document.getElementById('calmBtn').addEventListener('click', () => {
    applyPreset(simulation, 'calm bloom');
    syncFeed();
    syncKill();
    syncMemory();
  });

  document.getElementById('ruptureBtn').addEventListener('click', () => {
    applyPreset(simulation, 'rupture wash');
    syncFeed();
    syncKill();
    syncMemory();
  });

  document.getElementById('pulseBtn').addEventListener('click', () => {
    injectPulse(simulation, 0.52, 0.48, 0.08, 1.2);
  });

  document.getElementById('resetBtn').addEventListener('click', () => {
    resetField(simulation, true);
    applyPreset(simulation, 'calm bloom');
    syncFeed();
    syncKill();
    syncMemory();
  });

  const flashReticle = () => {
    if (!terrainReticle) return;
    terrainReticle.classList.add('pulse');
    window.setTimeout(() => terrainReticle.classList.remove('pulse'), 180);
  };

  const moveReticle = (event) => {
    if (!terrainReticle) return;
    const rect = sceneApi.canvas.getBoundingClientRect();
    terrainReticle.style.setProperty('--reticle-x', `${event.clientX - rect.left}px`);
    terrainReticle.style.setProperty('--reticle-y', `${event.clientY - rect.top}px`);
    terrainReticle.classList.add('visible');
  };

  const hideReticle = () => {
    if (!terrainReticle) return;
    terrainReticle.classList.remove('visible', 'pulse');
  };

  const handlePointer = (event) => {
    moveReticle(event);
    const point = sceneApi.projectPointer(event);
    if (!point) return;
    injectPulse(simulation, point.x, point.y, 0.06, 1.15);
    if (terrainHint) terrainHint.textContent = 'Rupture injected. Let the archive drag reshape the next wave.';
    flashReticle();
  };

  sceneApi.canvas.addEventListener('pointermove', moveReticle);
  sceneApi.canvas.addEventListener('pointerleave', hideReticle);
  sceneApi.canvas.addEventListener('pointerdown', handlePointer);

  window.addEventListener('keydown', (event) => {
    if (event.key.toLowerCase() === 'r') {
      resetField(simulation, true);
      applyPreset(simulation, 'calm bloom');
      syncFeed();
      syncKill();
      syncMemory();
    }
    if (event.key.toLowerCase() === 'p') {
      injectPulse(simulation, 0.52, 0.48, 0.08, 1.2);
    }
  });

  return {
    updateReadouts() {
      modeReadout.textContent = simulation.activePreset;
      activityReadout.textContent = simulation.activity.toFixed(2);
      memoryReadout.textContent = simulation.memoryAverage.toFixed(2);
      if (terrainHint && simulation.activity < 0.028) {
        terrainHint.textContent = 'Field is settling. Inject a new rupture to wake the archive.';
      } else if (terrainHint && simulation.activity >= 0.028 && !terrainHint.textContent.includes('Rupture injected')) {
        terrainHint.textContent = 'Live field is evolving. Click or tap terrain to bend the next front.';
      }
    },
  };
}
