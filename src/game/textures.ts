import * as THREE from 'three';

export interface MansionTextureSet {
  woodFloorMap: THREE.CanvasTexture;
  woodFloorBump: THREE.CanvasTexture;
  wallpaperMap: THREE.CanvasTexture;
  wallpaperBump: THREE.CanvasTexture;
  hallwayWallMap: THREE.CanvasTexture;
  carpetMap: THREE.CanvasTexture;
  carpetBump: THREE.CanvasTexture;
  kitchenTileMap: THREE.CanvasTexture;
  brassBump: THREE.CanvasTexture;
  ceilingMap: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createMansionTextures(maxAnisotropy: number): MansionTextureSet {
  // 1. Dark Oak Wood Floor (Color + Bump)
  const [woodC, woodCtx] = makeCanvas(256, 256);
  const [woodBumpC, woodBumpCtx] = makeCanvas(256, 256);
  woodCtx.fillStyle = '#332218';
  woodCtx.fillRect(0, 0, 256, 256);
  woodBumpCtx.fillStyle = '#808080';
  woodBumpCtx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const tone = 38 + ((row * 17) % 18);
    woodCtx.fillStyle = `rgb(${tone + 14}, ${tone}, ${Math.max(12, tone - 14)})`;
    woodCtx.fillRect(0, y + 1, 256, 30);

    // Grain lines
    for (let g = 0; g < 14; g++) {
      const gy = y + 3 + ((g * 7) % 26);
      woodCtx.fillStyle = 'rgba(18, 10, 6, 0.26)';
      woodCtx.fillRect(0, gy, 256, 1);
      woodBumpCtx.fillStyle = '#6c6c6c';
      woodBumpCtx.fillRect(0, gy, 256, 1);
    }

    // Plank seam
    woodCtx.fillStyle = '#150d08';
    woodCtx.fillRect(0, y, 256, 2);
    woodBumpCtx.fillStyle = '#202020';
    woodBumpCtx.fillRect(0, y, 256, 2);

    const jointX = ((row * 97) % 200) + 24;
    woodCtx.fillRect(jointX, y, 2, 32);
    woodBumpCtx.fillRect(jointX, y, 2, 32);
  }

  // 2. Mansion Victorian Damask Wallpaper
  const [wallC, wallCtx] = makeCanvas(256, 256);
  const [wallBumpC, wallBumpCtx] = makeCanvas(256, 256);
  wallCtx.fillStyle = '#252126';
  wallCtx.fillRect(0, 0, 256, 256);
  wallBumpCtx.fillStyle = '#707070';
  wallBumpCtx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 32) {
    wallCtx.fillStyle = x % 64 === 0 ? 'rgba(48, 36, 42, 0.55)' : 'rgba(22, 18, 24, 0.45)';
    wallCtx.fillRect(x, 0, 16, 256);
    wallBumpCtx.fillStyle = x % 64 === 0 ? '#909090' : '#656565';
    wallBumpCtx.fillRect(x, 0, 16, 256);
  }
  // Damask diamond motifs
  wallCtx.strokeStyle = 'rgba(128, 96, 62, 0.22)';
  wallCtx.lineWidth = 1.5;
  for (let y = 16; y < 256; y += 48) {
    for (let x = 16; x < 256; x += 48) {
      wallCtx.beginPath();
      wallCtx.moveTo(x, y - 12);
      wallCtx.lineTo(x + 10, y);
      wallCtx.lineTo(x, y + 12);
      wallCtx.lineTo(x - 10, y);
      wallCtx.closePath();
      wallCtx.stroke();
    }
  }
  // Wainscoting lower wood trim
  wallCtx.fillStyle = '#1b120d';
  wallCtx.fillRect(0, 190, 256, 66);
  wallCtx.fillStyle = '#473020';
  wallCtx.fillRect(0, 188, 256, 4);

  // 3. Special Dark Hallway Brown Paneled Wall
  const [hWallC, hWallCtx] = makeCanvas(256, 256);
  hWallCtx.fillStyle = '#362116';
  hWallCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 64) {
    hWallCtx.fillStyle = '#28170e';
    hWallCtx.fillRect(x + 4, 16, 56, 160);
    hWallCtx.strokeStyle = '#4b3020';
    hWallCtx.lineWidth = 3;
    hWallCtx.strokeRect(x + 8, 20, 48, 152);
  }
  hWallCtx.fillStyle = '#1c100a';
  hWallCtx.fillRect(0, 186, 256, 70);
  hWallCtx.fillStyle = '#5a3a24';
  hWallCtx.fillRect(0, 184, 256, 5);

  // 4. Crimson Red Carpet (for Special Dark Hallway)
  const [carpC, carpCtx] = makeCanvas(256, 256);
  const [carpBumpC, carpBumpCtx] = makeCanvas(256, 256);
  carpCtx.fillStyle = '#5c1016';
  carpCtx.fillRect(0, 0, 256, 256);
  carpBumpCtx.fillStyle = '#808080';
  carpBumpCtx.fillRect(0, 0, 256, 256);

  // Gold border runners
  carpCtx.fillStyle = '#8f6b2c';
  carpCtx.fillRect(10, 0, 8, 256);
  carpCtx.fillRect(238, 0, 8, 256);
  carpCtx.fillStyle = '#3d090d';
  carpCtx.fillRect(26, 0, 204, 256);

  // Subtle weave & ornate diamond center
  carpCtx.strokeStyle = 'rgba(175, 130, 56, 0.35)';
  carpCtx.lineWidth = 2;
  for (let y = 32; y < 256; y += 64) {
    carpCtx.beginPath();
    carpCtx.moveTo(128, y - 22);
    carpCtx.lineTo(170, y);
    carpCtx.lineTo(128, y + 22);
    carpCtx.lineTo(86, y);
    carpCtx.closePath();
    carpCtx.stroke();
  }
  for (let i = 0; i < 600; i++) {
    const nx = (i * 53) % 256;
    const ny = (i * 97) % 256;
    carpBumpCtx.fillStyle = i % 2 === 0 ? '#969696' : '#6a6a6a';
    carpBumpCtx.fillRect(nx, ny, 2, 2);
  }

  // 5. Kitchen Checkerboard Stone Tile
  const [tileC, tileCtx] = makeCanvas(256, 256);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      tileCtx.fillStyle = (x + y) % 2 === 0 ? '#2b2b30' : '#18181b';
      tileCtx.fillRect(x * 64, y * 64, 64, 64);
      tileCtx.strokeStyle = '#0e0e10';
      tileCtx.lineWidth = 2;
      tileCtx.strokeRect(x * 64, y * 64, 64, 64);
    }
  }

  // 6. Ceiling Wood Coffer
  const [ceilC, ceilCtx] = makeCanvas(256, 256);
  ceilCtx.fillStyle = '#141013';
  ceilCtx.fillRect(0, 0, 256, 256);
  ceilCtx.strokeStyle = '#241a16';
  ceilCtx.lineWidth = 10;
  ceilCtx.strokeRect(8, 8, 240, 240);
  ceilCtx.strokeRect(64, 64, 128, 128);

  // 7. Brushed Brass Bump
  const [brassC, brassCtx] = makeCanvas(128, 128);
  brassCtx.fillStyle = '#808080';
  brassCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    brassCtx.fillStyle = y % 4 === 0 ? '#949494' : '#707070';
    brassCtx.fillRect(0, y, 128, 1);
  }

  return {
    woodFloorMap: configureTexture(woodC, true, 1, 1, maxAnisotropy),
    woodFloorBump: configureTexture(woodBumpC, false, 1, 1, maxAnisotropy),
    wallpaperMap: configureTexture(wallC, true, 1, 1, maxAnisotropy),
    wallpaperBump: configureTexture(wallBumpC, false, 1, 1, maxAnisotropy),
    hallwayWallMap: configureTexture(hWallC, true, 1, 1, maxAnisotropy),
    carpetMap: configureTexture(carpC, true, 1, 1, maxAnisotropy),
    carpetBump: configureTexture(carpBumpC, false, 1, 1, maxAnisotropy),
    kitchenTileMap: configureTexture(tileC, true, 1, 1, maxAnisotropy),
    brassBump: configureTexture(brassC, false, 1, 1, maxAnisotropy),
    ceilingMap: configureTexture(ceilC, true, 1, 1, maxAnisotropy),
  };
}
