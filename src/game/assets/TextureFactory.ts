import * as THREE from "three";

export interface ProceduralTextureSet {
  floorAlbedo: THREE.CanvasTexture;
  floorEmissive: THREE.CanvasTexture;
  pillarTexture: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(): ProceduralTextureSet {
  const floorCanvas = document.createElement("canvas");
  floorCanvas.width = 512;
  floorCanvas.height = 512;
  const fctx = floorCanvas.getContext("2d")!;

  fctx.fillStyle = "#101624";
  fctx.fillRect(0, 0, 512, 512);

  // Subtle stone tile grid
  fctx.strokeStyle = "#1e293b";
  fctx.lineWidth = 3;
  const step = 64;
  for (let x = 0; x <= 512; x += step) {
    fctx.beginPath();
    fctx.moveTo(x, 0);
    fctx.lineTo(x, 512);
    fctx.stroke();
  }
  for (let y = 0; y <= 512; y += step) {
    fctx.beginPath();
    fctx.moveTo(0, y);
    fctx.lineTo(512, y);
    fctx.stroke();
  }

  // Subtle stone grain
  for (let i = 0; i < 1600; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 512;
    const alpha = Math.random() * 0.06;
    fctx.fillStyle = i % 2 === 0 ? `rgba(148, 163, 184, ${alpha})` : `rgba(15, 23, 42, ${alpha})`;
    fctx.fillRect(gx, gy, 3, 3);
  }

  // Emissive rune lines
  const emissiveCanvas = document.createElement("canvas");
  emissiveCanvas.width = 512;
  emissiveCanvas.height = 512;
  const ectx = emissiveCanvas.getContext("2d")!;
  ectx.fillStyle = "#000000";
  ectx.fillRect(0, 0, 512, 512);
  ectx.strokeStyle = "#0ea5e9";
  ectx.lineWidth = 2;
  ectx.globalAlpha = 0.28;
  for (let x = 0; x <= 512; x += 128) {
    ectx.strokeRect(x + 8, 8, 112, 112);
    ectx.strokeRect(x + 8, 136, 112, 112);
    ectx.strokeRect(x + 8, 264, 112, 112);
    ectx.strokeRect(x + 8, 392, 112, 112);
  }

  // Pillar rune texture
  const pillarCanvas = document.createElement("canvas");
  pillarCanvas.width = 256;
  pillarCanvas.height = 256;
  const pctx = pillarCanvas.getContext("2d")!;
  pctx.fillStyle = "#161f33";
  pctx.fillRect(0, 0, 256, 256);
  pctx.fillStyle = "#24324d";
  for (let y = 0; y < 256; y += 32) {
    pctx.fillRect(0, y, 256, 4);
  }
  pctx.strokeStyle = "#f59e0b";
  pctx.lineWidth = 3;
  pctx.strokeRect(24, 24, 208, 208);
  pctx.beginPath();
  pctx.moveTo(128, 36);
  pctx.lineTo(192, 128);
  pctx.lineTo(128, 220);
  pctx.lineTo(64, 128);
  pctx.closePath();
  pctx.stroke();

  const floorAlbedo = new THREE.CanvasTexture(floorCanvas);
  floorAlbedo.wrapS = THREE.RepeatWrapping;
  floorAlbedo.wrapT = THREE.RepeatWrapping;
  floorAlbedo.repeat.set(6, 6);
  floorAlbedo.colorSpace = THREE.SRGBColorSpace;

  const floorEmissive = new THREE.CanvasTexture(emissiveCanvas);
  floorEmissive.wrapS = THREE.RepeatWrapping;
  floorEmissive.wrapT = THREE.RepeatWrapping;
  floorEmissive.repeat.set(6, 6);

  const pillarTexture = new THREE.CanvasTexture(pillarCanvas);
  pillarTexture.colorSpace = THREE.SRGBColorSpace;

  return {
    floorAlbedo,
    floorEmissive,
    pillarTexture,
    dispose: () => {
      floorAlbedo.dispose();
      floorEmissive.dispose();
      pillarTexture.dispose();
    },
  };
}
