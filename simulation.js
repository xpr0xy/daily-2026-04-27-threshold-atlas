const GRID_SIZE = 112;
const CELL_COUNT = GRID_SIZE * GRID_SIZE;
const DIFFUSION_A = 0.18;
const DIFFUSION_B = 0.095;
const AMBIENT_FEED = 0.012;
const ACCRETION_DECAY = 0.993;
const MEMORY_FEEDBACK = 0.02;

function indexOf(x, y) {
  const wrappedX = (x + GRID_SIZE) % GRID_SIZE;
  const wrappedY = (y + GRID_SIZE) % GRID_SIZE;
  return wrappedY * GRID_SIZE + wrappedX;
}

export function createSimulation() {
  const chemA = new Float32Array(CELL_COUNT);
  const chemB = new Float32Array(CELL_COUNT);
  const nextA = new Float32Array(CELL_COUNT);
  const nextB = new Float32Array(CELL_COUNT);
  const memory = new Float32Array(CELL_COUNT);
  const pulse = new Float32Array(CELL_COUNT);

  const state = {
    gridSize: GRID_SIZE,
    chemA,
    chemB,
    nextA,
    nextB,
    memory,
    pulse,
    feedRate: 0.034,
    killRate: 0.056,
    memoryRetention: 0.72,
    activePreset: 'calm bloom',
    activity: 0,
    memoryAverage: 0,
    frame: 0,
  };

  resetField(state, true);
  return state;
}

export function resetField(state, randomize = false) {
  for (let i = 0; i < CELL_COUNT; i += 1) {
    state.chemA[i] = 1;
    state.chemB[i] = 0;
    state.nextA[i] = 1;
    state.nextB[i] = 0;
    state.memory[i] = randomize ? 0.025 * (i % 7 === 0 ? 1 : 0) : 0;
    state.pulse[i] = 0;
  }

  seedCircle(state, 0.5, 0.5, 0.085, 1.15);
  if (randomize) {
    seedCircle(state, 0.27, 0.36, 0.045, 0.9);
    seedCircle(state, 0.72, 0.62, 0.05, 0.8);
  }
}

export function applyPreset(state, preset) {
  state.activePreset = preset;
  if (preset === 'calm bloom') {
    state.feedRate = 0.034;
    state.killRate = 0.056;
    state.memoryRetention = 0.72;
    injectPulse(state, 0.48, 0.52, 0.08, 0.9);
    return;
  }

  state.feedRate = 0.061;
  state.killRate = 0.048;
  state.memoryRetention = 0.89;
  injectPulse(state, 0.36, 0.42, 0.08, 1.3);
  injectPulse(state, 0.62, 0.58, 0.07, 1.05);
}

export function injectPulse(state, nx, ny, radius = 0.05, strength = 1) {
  const centerX = Math.floor(nx * GRID_SIZE);
  const centerY = Math.floor(ny * GRID_SIZE);
  const cells = Math.max(2, Math.floor(radius * GRID_SIZE));

  for (let dy = -cells; dy <= cells; dy += 1) {
    for (let dx = -cells; dx <= cells; dx += 1) {
      const distance = Math.sqrt(dx * dx + dy * dy) / cells;
      if (distance > 1) continue;
      const idx = indexOf(centerX + dx, centerY + dy);
      const energy = (1 - distance) * strength;
      state.chemB[idx] = Math.min(1, state.chemB[idx] + energy * 0.95);
      state.chemA[idx] = Math.max(0, state.chemA[idx] - energy * 0.7);
      state.memory[idx] = Math.min(1, state.memory[idx] + energy * 0.16);
      state.pulse[idx] = Math.min(1, state.pulse[idx] + energy);
    }
  }
}

export function updateSimulation(state, dt) {
  const steps = Math.max(1, Math.min(4, Math.round(dt / 0.016)));
  const scaledDt = Math.min(0.05, dt) / steps;

  let totalActivity = 0;
  let totalMemory = 0;

  for (let step = 0; step < steps; step += 1) {
    for (let y = 0; y < GRID_SIZE; y += 1) {
      for (let x = 0; x < GRID_SIZE; x += 1) {
        const idx = indexOf(x, y);
        const a = state.chemA[idx];
        const b = state.chemB[idx];
        const m = state.memory[idx];
        const p = state.pulse[idx];

        const lapA =
          state.chemA[indexOf(x - 1, y)] +
          state.chemA[indexOf(x + 1, y)] +
          state.chemA[indexOf(x, y - 1)] +
          state.chemA[indexOf(x, y + 1)] -
          4 * a;

        const lapB =
          state.chemB[indexOf(x - 1, y)] +
          state.chemB[indexOf(x + 1, y)] +
          state.chemB[indexOf(x, y - 1)] +
          state.chemB[indexOf(x, y + 1)] -
          4 * b;

        const reaction = a * b * b;
        const feed = state.feedRate + AMBIENT_FEED * p + m * MEMORY_FEEDBACK;
        const kill = state.killRate + m * 0.012;

        const nextA = a + (DIFFUSION_A * lapA - reaction + feed * (1 - a)) * scaledDt * 7.5;
        const nextB = b + (DIFFUSION_B * lapB + reaction - (kill + feed) * b) * scaledDt * 7.5;

        state.nextA[idx] = Math.max(0, Math.min(1, nextA));
        state.nextB[idx] = Math.max(0, Math.min(1, nextB));

        const accreted = m * ACCRETION_DECAY * state.memoryRetention + nextB * 0.08;
        state.memory[idx] = Math.max(0, Math.min(1, accreted));
        state.pulse[idx] = p * 0.958;
      }
    }

    state.chemA.set(state.nextA);
    state.chemB.set(state.nextB);
  }

  for (let i = 0; i < CELL_COUNT; i += 1) {
    totalActivity += state.chemB[i];
    totalMemory += state.memory[i];
  }

  state.activity = totalActivity / CELL_COUNT;
  state.memoryAverage = totalMemory / CELL_COUNT;
  state.frame += 1;

  return state;
}

function seedCircle(state, nx, ny, radius, strength) {
  injectPulse(state, nx, ny, radius, strength);
}
