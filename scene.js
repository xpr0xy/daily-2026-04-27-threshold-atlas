import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const GRID_SIZE = 112;
const TERRAIN_SPAN = 8.5;
const VERTEX_COUNT = GRID_SIZE * GRID_SIZE;
const SURFACE_COLOR = new THREE.Color();
const AMBER = new THREE.Color('#d0bc90');
const PEBBLE = new THREE.Color('#8b968b');
const CHARCOAL = new THREE.Color('#131516');

export function createScene(canvas, simulation) {
  const isMobile = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isMobile,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch (error) {
    throw new Error(`Renderer init failed: ${error.message}`);
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor('#0b0c0d', 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#0b0c0d', 8, 18);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
  camera.position.set(0, 2.85, 5.4);

  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.enableZoom = false;
  controls.minPolarAngle = 0.76;
  controls.maxPolarAngle = 1.16;
  controls.minAzimuthAngle = -0.5;
  controls.maxAzimuthAngle = 0.5;
  controls.target.set(0, 0.44, 0.14);

  const ambient = new THREE.HemisphereLight('#dce8e0', '#16191b', 1.1);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight('#f5efd8', 1.35);
  keyLight.position.set(4, 6, 3);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#7d8a88', 0.45);
  rimLight.position.set(-3, 2, -5);
  scene.add(rimLight);

  const geometry = new THREE.PlaneGeometry(TERRAIN_SPAN, TERRAIN_SPAN, GRID_SIZE - 1, GRID_SIZE - 1);
  geometry.rotateX(-Math.PI / 2);
  const colors = new Float32Array(VERTEX_COUNT * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.05,
    roughness: 0.94,
    flatShading: false,
  });

  const surface = new THREE.Mesh(geometry, material);
  scene.add(surface);

  const wireMaterial = new THREE.MeshBasicMaterial({
    color: '#171a1b',
    wireframe: true,
    transparent: true,
    opacity: 0.14,
  });
  const wire = new THREE.Mesh(geometry, wireMaterial);
  wire.position.y = 0.01;
  scene.add(wire);

  const indicatorGeometry = new THREE.CylinderGeometry(0.03, 0.03, 0.32, 10);
  const indicatorMaterial = new THREE.MeshStandardMaterial({ color: '#d8c9a1', emissive: '#4f4733', emissiveIntensity: 0.55 });
  const indicator = new THREE.Mesh(indicatorGeometry, indicatorMaterial);
  indicator.position.set(0, 0.4, 0);
  scene.add(indicator);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const pointerHit = new THREE.Vector3();

  function updateSurface() {
    const positions = geometry.attributes.position.array;
    const colorArray = geometry.attributes.color.array;
    const { chemB, memory, pulse } = simulation;

    let maxHeight = 0;
    let hottestIndex = 0;

    for (let i = 0; i < VERTEX_COUNT; i += 1) {
      const b = chemB[i];
      const m = memory[i];
      const p = pulse[i];
      const height = m * 0.92 + b * 0.72 + p * 0.28;
      positions[i * 3 + 1] = height;

      SURFACE_COLOR.copy(CHARCOAL)
        .lerp(PEBBLE, Math.min(1, 0.28 + m * 0.85))
        .lerp(AMBER, Math.min(1, b * 1.18 + p * 0.35));

      colorArray[i * 3] = SURFACE_COLOR.r;
      colorArray[i * 3 + 1] = SURFACE_COLOR.g;
      colorArray[i * 3 + 2] = SURFACE_COLOR.b;

      if (height > maxHeight) {
        maxHeight = height;
        hottestIndex = i;
      }
    }

    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
    geometry.computeVertexNormals();

    const hottestX = hottestIndex % GRID_SIZE;
    const hottestY = Math.floor(hottestIndex / GRID_SIZE);
    const step = TERRAIN_SPAN / (GRID_SIZE - 1);
    const edgeInset = 0.42;
    const indicatorX = THREE.MathUtils.clamp(
      -TERRAIN_SPAN / 2 + hottestX * step,
      -TERRAIN_SPAN / 2 + edgeInset,
      TERRAIN_SPAN / 2 - edgeInset,
    );
    const indicatorZ = THREE.MathUtils.clamp(
      -TERRAIN_SPAN / 2 + hottestY * step,
      -TERRAIN_SPAN / 2 + edgeInset,
      TERRAIN_SPAN / 2 - edgeInset,
    );
    indicator.position.set(indicatorX, maxHeight + 0.26, indicatorZ);
    indicator.scale.y = 0.82 + simulation.activity * 18;
    indicator.material.emissiveIntensity = 0.35 + simulation.activity * 8;
  }

  function resize() {
    const { clientWidth, clientHeight } = canvas;
    if (clientWidth === 0 || clientHeight === 0) return;
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(clientWidth, clientHeight, false);
  }

  function render(dt) {
    if (controls.update) controls.update(dt);
    indicator.rotation.y += dt * 0.25;
    updateSurface();
    renderer.render(scene, camera);
  }

  function projectPointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(surface, false);
    if (!hits.length) return null;
    pointerHit.copy(hits[0].point);
    return {
      x: (pointerHit.x + TERRAIN_SPAN / 2) / TERRAIN_SPAN,
      y: (pointerHit.z + TERRAIN_SPAN / 2) / TERRAIN_SPAN,
    };
  }

  window.addEventListener('resize', resize);
  new ResizeObserver(resize).observe(canvas);
  resize();
  updateSurface();

  return {
    canvas,
    render,
    resize,
    projectPointer,
    controls,
  };
}
