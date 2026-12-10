"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  applyPlayerAppearance,
  createPlayerRig,
  createSwordPreviewGroup,
} from "@/game/assets/MeshFactory";
import {
  getCharacterById,
  getEquipmentById,
  getSkinById,
} from "@/game/config/catalog";

interface Shop3DPreviewProps {
  mode: "character" | "weapon";
  characterId: string;
  weaponId: string;
  skinId: string;
  accentColor: string;
}

export const Shop3DPreview = React.memo(function Shop3DPreview({
  mode,
  characterId,
  weaponId,
  skinId,
  accentColor,
}: Shop3DPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
      renderer.setClearColor(0x000000, 0);
    } catch {
      setFallback(true);
      return;
    }

    const width = el.clientWidth || 220;
    const height = el.clientHeight || 190;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(width, height);
    el.innerHTML = "";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    camera.position.set(0, mode === "character" ? 1.55 : 0.25, mode === "character" ? 3.9 : 3.2);
    camera.lookAt(0, mode === "character" ? 1.05 : 0.1, 0);

    const amb = new THREE.AmbientLight("#bae6fd", 1.15);
    const key = new THREE.DirectionalLight("#fffbeb", 2.1);
    key.position.set(2.5, 4, 3);
    const rim = new THREE.DirectionalLight(accentColor, 1.5);
    rim.position.set(-3, 2, -2);
    scene.add(amb, key, rim);

    const pedGeo = new THREE.CylinderGeometry(1.05, 1.2, 0.16, 28);
    const pedMat = new THREE.MeshStandardMaterial({
      color: "#0f172a",
      metalness: 0.7,
      roughness: 0.25,
    });
    const pedestal = new THREE.Mesh(pedGeo, pedMat);
    pedestal.position.y = mode === "character" ? -0.1 : -1.45;
    scene.add(pedestal);

    const subject = new THREE.Group();
    scene.add(subject);

    const weaponDef = getEquipmentById(weaponId);
    if (mode === "character") {
      const rig = createPlayerRig();
      const charDef = getCharacterById(characterId);
      const skinDef = getSkinById(skinId);
      applyPlayerAppearance(rig, skinDef, weaponDef, charDef);
      rig.root.position.y = 0.02;
      subject.add(rig.root);
    } else if (weaponDef) {
      const sword = createSwordPreviewGroup(weaponDef);
      sword.position.y = 0.15;
      subject.add(sword);
    }

    let dragging = false;
    let lastX = 0;
    let yaw = 0.35;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      yaw += dx * 0.015;
    };
    const onUp = () => {
      dragging = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    // Render first frame synchronously to avoid blank white flash on mount
    renderer.render(scene, camera);

    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      if (!dragging) {
        yaw += dt * 0.85;
      }
      subject.rotation.y = yaw;
      if (mode === "weapon") {
        subject.position.y = Math.sin(now * 0.0025) * 0.08;
      }
      renderer?.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      dom.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      pedGeo.dispose();
      pedMat.dispose();
      renderer?.dispose();
      renderer?.domElement.remove();
    };
  }, [mode, characterId, weaponId, skinId, accentColor]);

  return (
    <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-sm border border-sky-400/30 bg-gradient-to-b from-slate-900/90 to-slate-950/95">
      {fallback ? (
        <div className="text-xs text-slate-400">3D Preview</div>
      ) : (
        <div
          ref={containerRef}
          className="h-full w-full cursor-grab active:cursor-grabbing"
          aria-label="3D Item Preview"
        />
      )}
      <span className="pointer-events-none absolute bottom-1.5 right-2 rounded-xs bg-slate-950/80 px-1.5 py-0.5 text-[10px] text-slate-400">
        Drag to turn 3D
      </span>
    </div>
  );
});
