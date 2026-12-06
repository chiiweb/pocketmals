// Pocketmals 2.5D environment layer.
// Three.js renders raised scenery; the existing 320x240 canvas remains responsible
// for crisp Pocketmal / trainer sprites, UI, dialogue, and the original tile ground.
export async function createPocketmalsWorld3D(canvas) {
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: 'low-power',
    depth: true,
    stencil: false,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(320, 240, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-6.667, 6.667, 5, -5, 0.1, 80);
  camera.up.set(0, 0, -1);
  const hemi = new THREE.HemisphereLight(0xe8f5ff, 0x435d42, 2.05);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d2, 2.15);
  sun.position.set(-7, 15, -9);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x9dc9ff, 0.55);
  fill.position.set(8, 8, 7);
  scene.add(fill);

  const materials = {
    bark: new THREE.MeshStandardMaterial({ color: 0x795039, roughness: 1, flatShading: true }),
    barkLight: new THREE.MeshStandardMaterial({ color: 0xa8794e, roughness: 1, flatShading: true }),
    leafDark: new THREE.MeshStandardMaterial({ color: 0x174b35, roughness: 1, flatShading: true }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x2c7044, roughness: 1, flatShading: true }),
    leafLight: new THREE.MeshStandardMaterial({ color: 0x559653, roughness: 1, flatShading: true }),
    rock: new THREE.MeshStandardMaterial({ color: 0x8b887b, roughness: 1, flatShading: true }),
    rockLight: new THREE.MeshStandardMaterial({ color: 0xb8ad91, roughness: 1, flatShading: true }),
    grass: new THREE.MeshStandardMaterial({ color: 0x398b49, roughness: 1, flatShading: true }),
    flowerPink: new THREE.MeshStandardMaterial({ color: 0xf39aa5, roughness: 1, flatShading: true }),
    flowerGold: new THREE.MeshStandardMaterial({ color: 0xf5d77f, roughness: 1, flatShading: true }),
    wall: new THREE.MeshStandardMaterial({ color: 0xe8d9b8, roughness: 1, flatShading: true }),
    wallShade: new THREE.MeshStandardMaterial({ color: 0xb9a98c, roughness: 1, flatShading: true }),
    roofRed: new THREE.MeshStandardMaterial({ color: 0xb95d43, roughness: 1, flatShading: true }),
    roofBlue: new THREE.MeshStandardMaterial({ color: 0x477fae, roughness: 1, flatShading: true }),
    roofTeal: new THREE.MeshStandardMaterial({ color: 0x398c7b, roughness: 1, flatShading: true }),
    roofPurple: new THREE.MeshStandardMaterial({ color: 0x7568a3, roughness: 1, flatShading: true }),
    roofGold: new THREE.MeshStandardMaterial({ color: 0x9b7740, roughness: 1, flatShading: true }),
  };

  const scenery = new THREE.Group();
  scene.add(scenery);
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const coneGeo = new THREE.ConeGeometry(1, 1, 7, 1);
  const cylinderGeo = new THREE.CylinderGeometry(0.12, 0.16, 1, 6, 1);
  const smallRockGeo = new THREE.DodecahedronGeometry(0.34, 0);
  const cliffRockGeo = new THREE.DodecahedronGeometry(0.48, 0);
  const grassBladeGeo = new THREE.ConeGeometry(0.08, 0.48, 4);
  const flowerGeo = new THREE.DodecahedronGeometry(0.12, 0);
  let activeMap = '';

  function addBox(parent, x, y, z, sx, sy, sz, material, rotation = 0) {
    const mesh = new THREE.Mesh(boxGeo, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.y = rotation;
    parent.add(mesh);
    return mesh;
  }

  function addTree(x, z, seed) {
    const tree = new THREE.Group();
    tree.position.set(x + 0.5, 0, z + 0.5);
    const height = 1.35 + (seed % 4) * 0.11;
    const width = 0.83 + (seed % 3) * 0.1;
    const trunk = new THREE.Mesh(cylinderGeo, materials.bark);
    trunk.position.y = 0.36;
    trunk.scale.y = 0.72;
    tree.add(trunk);
    const root = addBox(tree, 0, 0.08, 0, 0.48, 0.12, 0.48, materials.barkLight, seed % 2 ? 0.35 : -0.35);
    root.position.y = 0.08;
    const lower = new THREE.Mesh(coneGeo, materials.leafDark);
    lower.position.y = height * 0.58;
    lower.scale.set(width, height * 0.72, width);
    tree.add(lower);
    const middle = new THREE.Mesh(coneGeo, materials.leaf);
    middle.position.y = height * 0.86;
    middle.scale.set(width * 0.78, height * 0.61, width * 0.78);
    tree.add(middle);
    const crown = new THREE.Mesh(coneGeo, materials.leafLight);
    crown.position.y = height * 1.08;
    crown.scale.set(width * 0.53, height * 0.43, width * 0.53);
    tree.add(crown);
    tree.rotation.y = (seed % 6) * 0.31;
    scenery.add(tree);
  }

  function addBuilding(x, z, width, depth, kind) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const roof = kind === 'L' || kind === 'S' ? materials.roofBlue
      : kind === 'C' ? materials.roofTeal
        : kind === 'Y' ? materials.roofPurple
          : kind === 'D' || kind === 'E' ? materials.roofGold : materials.roofRed;
    addBox(group, 0, 0.36, 0, width * 0.86, 0.72, depth * 0.82, materials.wall);
    addBox(group, 0, 0.14, depth * 0.42, width * 0.22, 0.34, 0.07, materials.wallShade);
    addBox(group, 0, 0.42, 0, width + 0.12, 0.25, depth + 0.12, roof);
    // Raised ridge and eaves make the roof read as a small DS-era building.
    addBox(group, 0, 0.58, 0, width * 0.78, 0.1, 0.12, materials.roofGold);
    addBox(group, -width * 0.42, 0.28, 0, 0.1, 0.22, depth + 0.18, materials.wallShade);
    addBox(group, width * 0.42, 0.28, 0, 0.1, 0.22, depth + 0.18, materials.wallShade);
    scenery.add(group);
  }

  function rebuild(map) {
    scenery.clear();
    const rows = map?.rows || [];
    const h = rows.length;
    const w = Math.max(0, ...rows.map(row => row.length));
    const visited = new Set();
    const key = (x, y) => x + ',' + y;
    // A tree is placed on selected forest tiles, leaving clear gaps and paths.
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < rows[y].length; x++) {
        if (rows[y][x] !== 'T') continue;
        const seed = (x * 17 + y * 31) >>> 0;
        if (seed % 3 === 0 || (x % 4 === 1 && y % 3 === 1)) addTree(x, y, seed);
      }
    }
    // Turn connected building tiles into one raised structure rather than a grid of boxes.
    const buildingChars = new Set(['H', 'L', 'C', 'S', 'Y', 'D', 'E']);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < rows[y].length; x++) {
        const kind = rows[y][x];
        if (!buildingChars.has(kind) || visited.has(key(x, y))) continue;
        const stack = [[x, y]], cells = [];
        visited.add(key(x, y));
        while (stack.length) {
          const [cx, cy] = stack.pop();
          cells.push([cx, cy]);
          for (const [nx, ny] of [[cx+1,cy],[cx-1,cy],[cx,cy+1],[cx,cy-1]]) {
            if (ny < 0 || ny >= h || nx < 0 || nx >= rows[ny].length) continue;
            if (!buildingChars.has(rows[ny][nx]) || visited.has(key(nx, ny))) continue;
            visited.add(key(nx, ny)); stack.push([nx, ny]);
          }
        }
        const xs = cells.map(p => p[0]), ys = cells.map(p => p[1]);
        const minX = Math.min(...xs), maxX = Math.max(...xs);
        const minY = Math.min(...ys), maxY = Math.max(...ys);
        const roofKind = cells.map(([cx, cy]) => rows[cy][cx]).find(tile => tile !== 'D' && tile !== 'E') || kind;
        addBuilding((minX + maxX + 1) / 2, (minY + maxY + 1) / 2,
          Math.max(1.05, maxX - minX + 0.78), Math.max(1.05, maxY - minY + 0.78), roofKind);
      }
    }
    // Small rocks, stumps and tall grass receive actual height and faceted shading.
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < rows[y].length; x++) {
        const t = rows[y][x], seed = (x * 17 + y * 31) >>> 0;
        if (t === 'B' || t === 'K') {
          const rock = new THREE.Mesh(t === 'K' ? cliffRockGeo : smallRockGeo, t === 'K' ? materials.rock : materials.rockLight);
          rock.position.set(x + 0.5, t === 'K' ? 0.42 : 0.24, y + 0.5);
          rock.scale.set(1, t === 'K' ? 1.2 : 0.8, 0.9);
          scenery.add(rock);
        } else if (t === 'R') {
          addBox(scenery, x + 0.5, 0.14, y + 0.5, 0.64, 0.25, 0.64, materials.bark, seed % 2 ? 0.4 : -0.4);
        } else if (t === 'G') {
          for (let blade = 0; blade < 4; blade++) {
            const tuft = new THREE.Mesh(grassBladeGeo, materials.grass);
            tuft.position.set(x + 0.25 + (blade % 2) * 0.42, 0.23, y + 0.3 + Math.floor(blade / 2) * 0.38);
            tuft.rotation.z = (blade % 2 ? -0.22 : 0.22);
            scenery.add(tuft);
          }
        } else if (t === 'F') {
          const flowerMat = (seed % 2) ? materials.flowerPink : materials.flowerGold;
          const stem = addBox(scenery, x + 0.5, 0.13, y + 0.5, 0.045, 0.25, 0.045, materials.grass);
          const bloom = new THREE.Mesh(flowerGeo, flowerMat);
          bloom.position.set(x + 0.5, 0.29, y + 0.5);
          scenery.add(bloom);
        }
      }
    }
    activeMap = map?.name || '';
  }

  function update(map, playerX, playerY, zoom = 1.5, frame = 0) {
    if (!map || !Array.isArray(map.rows)) return;
    if (activeMap !== map.name) rebuild(map);
    const halfW = 320 / (16 * zoom) / 2;
    const halfH = 240 / (16 * zoom) / 2;
    camera.left = -halfW; camera.right = halfW;
    camera.top = halfH; camera.bottom = -halfH;
    camera.updateProjectionMatrix();
    // A very shallow tilt reveals the height of the trees and rooftops while
    // keeping the tile grid close to the existing DS camera alignment.
    camera.position.set(playerX, 24, playerY + 4.2);
    camera.lookAt(playerX, 0, playerY);
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
  }

  function resize(width, height) {
    renderer.setSize(width, height, false);
  }
  return { update, resize, renderer };
}
