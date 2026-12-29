import { useEffect, useRef, useState } from 'react';
import { JOBS, JOB_ORDER } from '../game/config.ts';
import { formatNumber } from '../game/format.ts';
import {
  getAutoChopIntervalSec,
  getTotalWorkers,
  getTownScore,
} from '../game/formulas.ts';
import {
  GRID_SIZE,
  TILE_H,
  TILE_W,
  TOWN_BUILDINGS,
  TOWN_BUILDING_MAP,
  createTownSim,
  getTownProps,
  getTownTiles,
  isoToWorld,
  stepTownSim,
  syncTownSimAgents,
  triggerBuildingTapEffect,
  triggerTreeChopEffect,
} from '../game/townSim.ts';
import type { TownAgent, TownBuildingDef, TownProp, TownTileKind } from '../game/townSim.ts';
import type { GameState } from '../game/types.ts';

interface TownSceneProps {
  state: GameState;
  onChop: () => number;
  hasOverlay: boolean;
}

const CHAR_SPRITES = [
  'sprites/woodcutter.png',
  'sprites/farmer.png',
  'sprites/miner.png',
  'sprites/innkeeper.png',
  'sprites/blacksmith.png',
  'sprites/receptionist.png',
  'sprites/alchemist.png',
  ...JOB_ORDER.map((j) => JOBS[j].sprite),
];

const PRELOAD_SPRITES = Array.from(
  new Set([
    ...TOWN_BUILDINGS.map((b) => b.sprite),
    ...CHAR_SPRITES,
    ...CHAR_SPRITES.map((s) => s.replace(/\.png$/, '_sheet.png')),
  ]),
);

function getTileColors(kind: TownTileKind): { fill: string; stroke: string } {
  switch (kind) {
    case 'grass':
      return { fill: '#79cf58', stroke: '#6bc04b' };
    case 'grass2':
      return { fill: '#6fc34f', stroke: '#64b545' };
    case 'dirt':
      return { fill: '#dcba7e', stroke: '#c8a366' };
    case 'road':
      return { fill: '#d6ccb4', stroke: '#b8ac92' };
    case 'water':
      return { fill: '#57b4e5', stroke: '#419bca' };
  }
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hw: number,
  hh: number,
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - hh);
  ctx.lineTo(cx + hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx - hw, cy);
  ctx.closePath();
}

function drawProp(
  ctx: CanvasRenderingContext2D,
  prop: TownProp,
  sx: number,
  sy: number,
  zoom: number,
): void {
  const s = zoom;
  if (prop.kind === 'flower') {
    const color = prop.variant === 0 ? '#fff5a8' : prop.variant === 1 ? '#ffb7cc' : '#ffffff';
    ctx.fillStyle = '#3f8c2d';
    ctx.fillRect(Math.round(sx - 5 * s), Math.round(sy - 2 * s), Math.round(3 * s), Math.round(3 * s));
    ctx.fillRect(Math.round(sx + 2 * s), Math.round(sy + 1 * s), Math.round(3 * s), Math.round(3 * s));
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(sx - 5 * s), Math.round(sy - 4 * s), Math.round(3 * s), Math.round(2 * s));
    ctx.fillRect(Math.round(sx + 2 * s), Math.round(sy - 1 * s), Math.round(3 * s), Math.round(2 * s));
    return;
  }
  if (prop.kind === 'tuft') {
    ctx.fillStyle = '#4c9e36';
    ctx.fillRect(Math.round(sx - 4 * s), Math.round(sy - 3 * s), Math.round(2 * s), Math.round(4 * s));
    ctx.fillRect(Math.round(sx), Math.round(sy - 5 * s), Math.round(2 * s), Math.round(6 * s));
    ctx.fillRect(Math.round(sx + 3 * s), Math.round(sy - 2 * s), Math.round(2 * s), Math.round(3 * s));
    return;
  }
  if (prop.kind === 'bush') {
    ctx.fillStyle = 'rgba(35, 65, 25, 0.25)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 2 * s, 11 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2d6e29';
    ctx.beginPath();
    ctx.arc(sx, sy - 4 * s, 9 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = prop.variant === 0 ? '#4ca338' : '#57b042';
    ctx.beginPath();
    ctx.arc(sx - 2 * s, sy - 6 * s, 7 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7ad45e';
    ctx.fillRect(Math.round(sx - 5 * s), Math.round(sy - 10 * s), Math.round(4 * s), Math.round(3 * s));
    return;
  }
  if (prop.kind === 'fence') {
    ctx.fillStyle = '#6d4726';
    ctx.fillRect(Math.round(sx - 10 * s), Math.round(sy - 9 * s), Math.round(4 * s), Math.round(10 * s));
    ctx.fillRect(Math.round(sx + 6 * s), Math.round(sy - 9 * s), Math.round(4 * s), Math.round(10 * s));
    ctx.fillStyle = '#9c6c3d';
    ctx.fillRect(Math.round(sx - 10 * s), Math.round(sy - 8 * s), Math.round(20 * s), Math.round(3 * s));
    ctx.fillRect(Math.round(sx - 10 * s), Math.round(sy - 4 * s), Math.round(20 * s), Math.round(2 * s));
    return;
  }
  if (prop.kind === 'lamp') {
    ctx.fillStyle = 'rgba(30, 40, 20, 0.25)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 1 * s, 5 * s, 2.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f3834';
    ctx.fillRect(Math.round(sx - 1.5 * s), Math.round(sy - 20 * s), Math.round(3 * s), Math.round(21 * s));
    ctx.fillRect(Math.round(sx - 4 * s), Math.round(sy - 22 * s), Math.round(8 * s), Math.round(3 * s));
    ctx.fillStyle = '#ffe995';
    ctx.fillRect(Math.round(sx - 3 * s), Math.round(sy - 19 * s), Math.round(6 * s), Math.round(5 * s));
    ctx.fillStyle = 'rgba(255, 232, 130, 0.22)';
    ctx.beginPath();
    ctx.arc(sx, sy - 16 * s, 11 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function TownScene({ state, onChop, hasOverlay }: TownSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const simRef = useRef(createTownSim());
  const spritesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const sizeRef = useRef({ width: 390, height: 600 });
  const panRef = useRef({ x: 0, y: 0 });
  const zoomFactorRef = useRef(1);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    startPanX: 0,
    startPanY: 0,
    moved: false,
  });

  const [zoomFactor, setZoomFactor] = useState(1);
  const [isPanned, setIsPanned] = useState(false);

  stateRef.current = state;
  zoomFactorRef.current = zoomFactor;

  // Preload all sprites once
  useEffect(() => {
    const map = spritesRef.current;
    for (const src of PRELOAD_SPRITES) {
      if (map.has(src)) continue;
      const img = new Image();
      img.src = src;
      map.set(src, img);
    }
  }, []);

  // Sync agents whenever state changes
  useEffect(() => {
    syncTownSimAgents(simRef.current, state);
  }, [
    state.facilities.cabin,
    state.facilities.farm,
    state.facilities.mine,
    state.facilities.inn,
    state.facilities.weaponShop,
    state.facilities.armorShop,
    state.facilities.guild,
    state.facilities.arcaneLab,
    state.roster.length,
    state.visitors.length,
    state.dungeon.status,
    state.partyIds.join(','),
  ]);

  const getCamera = () => {
    const { width, height } = sizeRef.current;
    const baseZoom = width < 380 ? 0.84 : width < 440 ? 0.88 : 0.98;
    const zoom = baseZoom * zoomFactorRef.current;
    const treeWorld = isoToWorld(TOWN_BUILDING_MAP.tree.gx, TOWN_BUILDING_MAP.tree.gy);
    // Place the Beginning Tree horizontally centered and slightly below vertical center.
    const camX = treeWorld.x + panRef.current.x;
    const camY = treeWorld.y - (height * 0.1) / zoom + panRef.current.y;
    return { width, height, zoom, camX, camY };
  };

  // Main Canvas 2D RAF loop + ResizeObserver
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(100, Math.round(rect.width));
      const height = Math.max(100, Math.round(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      sizeRef.current = { width, height };
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    syncTownSimAgents(simRef.current, stateRef.current);

    let lastMs = performance.now();
    let rafId = 0;

    const renderFrame = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      const s = stateRef.current;
      const sim = simRef.current;
      stepTownSim(sim, s, dt);

      const { width, height, zoom, camX, camY } = getCamera();
      const toScreen = (wx: number, wy: number) => ({
        x: width / 2 + (wx - camX) * zoom,
        y: height / 2 + (wy - camY) * zoom,
      });

      // Sky & warm emerald island surround
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#59b5ec');
      sky.addColorStop(0.28, '#97dbf8');
      sky.addColorStop(0.45, '#59a64e');
      sky.addColorStop(1, '#36753b');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // Gentle drifting pixel clouds in sky band
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      for (let i = 0; i < 3; i++) {
        const cx = ((sim.elapsed * (10 + i * 4) + i * 170) % (width + 120)) - 60;
        const cy = 28 + i * 24;
        ctx.fillRect(Math.round(cx), cy, 42, 10);
        ctx.fillRect(Math.round(cx + 8), cy - 8, 26, 8);
      }

      const hw = (TILE_W / 2) * zoom;
      const hh = (TILE_H / 2) * zoom;
      const tiles = getTownTiles(s);

      // Draw floating Kairosoft island cliff edges on bottom sides (gx = 13 and gy = 13)
      const cliffDepth = 22 * zoom;
      for (let i = 0; i < GRID_SIZE; i++) {
        // Southwest face (gy = GRID_SIZE - 1)
        const sw = isoToWorld(i, GRID_SIZE - 1);
        const psw = toScreen(sw.x, sw.y);
        ctx.fillStyle = '#8b5e36';
        ctx.beginPath();
        ctx.moveTo(psw.x - hw, psw.y);
        ctx.lineTo(psw.x, psw.y + hh);
        ctx.lineTo(psw.x, psw.y + hh + cliffDepth);
        ctx.lineTo(psw.x - hw, psw.y + cliffDepth);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#6f4726';
        ctx.fillRect(psw.x - hw * 0.65, psw.y + hh * 0.6 + 6 * zoom, hw * 0.4, 5 * zoom);

        // Southeast face (gx = GRID_SIZE - 1)
        const se = isoToWorld(GRID_SIZE - 1, i);
        const pse = toScreen(se.x, se.y);
        ctx.fillStyle = '#6e4727';
        ctx.beginPath();
        ctx.moveTo(pse.x, pse.y + hh);
        ctx.lineTo(pse.x + hw, pse.y);
        ctx.lineTo(pse.x + hw, pse.y + cliffDepth);
        ctx.lineTo(pse.x, pse.y + hh + cliffDepth);
        ctx.closePath();
        ctx.fill();
      }

      // Draw isometric diamond ground tiles
      for (let gy = 0; gy < GRID_SIZE; gy++) {
        for (let gx = 0; gx < GRID_SIZE; gx++) {
          const kind = tiles[gy][gx];
          const wp = isoToWorld(gx, gy);
          const sp = toScreen(wp.x, wp.y);
          const { fill, stroke } = getTileColors(kind);
          drawDiamond(ctx, sp.x, sp.y, hw + 0.5, hh + 0.5);
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1;
          ctx.stroke();

          if (kind === 'road') {
            ctx.fillStyle = '#ebe3ce';
            ctx.fillRect(Math.round(sp.x - 5 * zoom), Math.round(sp.y - 2 * zoom), Math.round(4 * zoom), Math.round(2 * zoom));
            ctx.fillRect(Math.round(sp.x + 2 * zoom), Math.round(sp.y + 1 * zoom), Math.round(5 * zoom), Math.round(2 * zoom));
          } else if (kind === 'water') {
            const shimmer = Math.sin(sim.elapsed * 3 + gx + gy) > 0.25 ? 0.55 : 0.25;
            ctx.fillStyle = `rgba(255, 255, 255, ${shimmer})`;
            ctx.fillRect(Math.round(sp.x - 7 * zoom), Math.round(sp.y - 2 * zoom), Math.round(7 * zoom), Math.round(2 * zoom));
            ctx.fillRect(Math.round(sp.x + 1 * zoom), Math.round(sp.y + 3 * zoom), Math.round(5 * zoom), Math.round(1.5 * zoom));
          }
        }
      }

      // Collect depth-sorted drawables (props, buildings, active residents)
      type DrawItem = { depth: number; draw: () => void };
      const drawList: DrawItem[] = [];
      const props = getTownProps(s, tiles);
      for (const prop of props) {
        drawList.push({
          depth: prop.gx + prop.gy - 0.1,
          draw: () => {
            const wp = isoToWorld(prop.gx, prop.gy);
            const sp = toScreen(wp.x, wp.y);
            drawProp(ctx, prop, sp.x, sp.y, zoom);
          },
        });
      }

      const visibleBuildings = TOWN_BUILDINGS.filter((b) => b.isVisible(s));
      for (const b of visibleBuildings) {
        drawList.push({
          depth: b.gx + b.gy,
          draw: () => {
            const wp = isoToWorld(b.gx, b.gy);
            const sp = toScreen(wp.x, wp.y);
            const drawSize = b.drawSize * zoom;

            // Ground shadow
            ctx.fillStyle = 'rgba(28, 52, 22, 0.28)';
            ctx.beginPath();
            ctx.ellipse(sp.x, sp.y + 3 * zoom, drawSize * 0.34, drawSize * 0.14, 0, 0, Math.PI * 2);
            ctx.fill();

            // Dungeon active pulse aura at the gate
            if (b.id === 'dungeonGate' && s.dungeon.status === 'running') {
              const pulse = 0.24 + Math.sin(sim.elapsed * 5) * 0.12;
              ctx.fillStyle = `rgba(255, 217, 112, ${pulse})`;
              ctx.beginPath();
              ctx.arc(sp.x, sp.y - drawSize * 0.36, drawSize * 0.44, 0, Math.PI * 2);
              ctx.fill();
            }

            const img = spritesRef.current.get(b.sprite);
            if (img && img.complete && img.naturalWidth > 0) {
              ctx.save();
              ctx.translate(sp.x, sp.y + TILE_H * 0.22 * zoom);
              if (b.id === 'tree' && sim.treeBounce > 0) {
                const t = sim.treeBounce / 0.22;
                const sx = 1 + Math.sin(t * Math.PI) * 0.09;
                const sy = 1 - Math.sin(t * Math.PI) * 0.08;
                ctx.scale(sx, sy);
                ctx.rotate(Math.sin(t * Math.PI * 2) * 0.04);
              }
              ctx.drawImage(img, -drawSize / 2, -drawSize, drawSize, drawSize);
              ctx.restore();
            }

            // Dungeon running floor badge directly above gate
            if (b.id === 'dungeonGate' && s.dungeon.status === 'running' && s.dungeon.currentFloor) {
              const label = `${s.dungeon.currentFloor.floor}F`;
              ctx.font = `bold ${Math.max(10, Math.round(11 * zoom))}px "DotGothic16", monospace`;
              const tw = ctx.measureText(label).width;
              const bx = sp.x - tw / 2 - 5;
              const by = sp.y - drawSize - 10;
              ctx.fillStyle = 'rgba(42, 26, 14, 0.88)';
              ctx.fillRect(bx, by, tw + 10, 17);
              ctx.strokeStyle = '#ffd970';
              ctx.lineWidth = 1.5;
              ctx.strokeRect(bx, by, tw + 10, 17);
              ctx.fillStyle = '#ffe38a';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(label, sp.x, by + 8.5);
            }
          },
        });
      }

      for (const agent of sim.agents) {
        if (agent.state === 'dungeon') continue;
        drawList.push({
          depth: agent.gx + agent.gy + 0.14,
          draw: () => drawAgent(ctx, agent, spritesRef.current, toScreen, zoom),
        });
      }

      drawList.sort((a, b) => a.depth - b.depth);
      for (const item of drawList) {
        item.draw();
      }

      // Particles (wood chips & leaves)
      for (const p of sim.particles) {
        const sp = toScreen(p.wx, p.wy);
        ctx.globalAlpha = Math.max(0, p.ttl / p.maxTtl);
        ctx.fillStyle = p.color;
        ctx.fillRect(
          Math.round(sp.x - (p.size * zoom) / 2),
          Math.round(sp.y - (p.size * zoom) / 2),
          Math.round(p.size * zoom),
          Math.round(p.size * zoom),
        );
      }
      ctx.globalAlpha = 1;

      // Floating texts (+wood pop & building tap nameplate)
      for (const ft of sim.floatingTexts) {
        const sp = toScreen(ft.wx, ft.wy);
        const alpha = Math.min(1, (ft.ttl / ft.maxTtl) * 1.4);
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        if (ft.bg) {
          ctx.font = `bold 12px "DotGothic16", monospace`;
          const tw = ctx.measureText(ft.text).width;
          const bw = tw + 14;
          const bh = 22;
          ctx.fillStyle = 'rgba(48, 30, 17, 0.92)';
          ctx.fillRect(sp.x - bw / 2, sp.y - bh / 2, bw, bh);
          ctx.strokeStyle = '#e5be67';
          ctx.lineWidth = 2;
          ctx.strokeRect(sp.x - bw / 2, sp.y - bh / 2, bw, bh);
          ctx.fillStyle = ft.color;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ft.text, sp.x, sp.y + 0.5);
        } else {
          ctx.font = `bold ${Math.round(16 * Math.max(0.95, zoom))}px "DotGothic16", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#382315';
          ctx.strokeText(ft.text, sp.x, sp.y);
          ctx.fillStyle = ft.color;
          ctx.fillText(ft.text, sp.x, sp.y);
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startPanX: panRef.current.x,
      startPanY: panRef.current.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 8) {
      drag.moved = true;
    }
    if (!drag.moved) return;

    const { zoom } = getCamera();
    const nx = Math.max(-200, Math.min(200, drag.startPanX - dx / zoom));
    const ny = Math.max(-140, Math.min(140, drag.startPanY - dy / zoom));
    panRef.current = { x: nx, y: ny };
    setIsPanned(Math.hypot(nx, ny) > 8);
  };

  const handleTap = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const { width, height, zoom, camX, camY } = getCamera();
    const toScreen = (wx: number, wy: number) => ({
      x: width / 2 + (wx - camX) * zoom,
      y: height / 2 + (wy - camY) * zoom,
    });

    // Generous hitbox for Beginning Tree (crown + trunk)
    const treeDef = TOWN_BUILDING_MAP.tree;
    const treeWp = isoToWorld(treeDef.gx, treeDef.gy);
    const treeSp = toScreen(treeWp.x, treeWp.y);
    const treeCenterY = treeSp.y - treeDef.drawSize * 0.42 * zoom;
    const rx = 46 * zoom;
    const ry = 54 * zoom;
    const nx = (sx - treeSp.x) / rx;
    const ny = (sy - treeCenterY) / ry;
    if (nx * nx + ny * ny <= 1) {
      const gained = onChop();
      triggerTreeChopEffect(simRef.current, gained);
      return;
    }

    // Check other visible buildings front-to-back
    const s = stateRef.current;
    const others: TownBuildingDef[] = TOWN_BUILDINGS.filter(
      (b) => b.id !== 'tree' && b.isVisible(s),
    ).sort((a, b) => b.gx + b.gy - (a.gx + a.gy));
    for (const b of others) {
      const wp = isoToWorld(b.gx, b.gy);
      const sp = toScreen(wp.x, wp.y);
      const half = (b.drawSize * 0.44) * zoom;
      const top = sp.y - b.drawSize * 0.92 * zoom;
      const bot = sp.y + TILE_H * 0.28 * zoom;
      if (sx >= sp.x - half && sx <= sp.x + half && sy >= top && sy <= bot) {
        triggerBuildingTapEffect(simRef.current, b, s);
        return;
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    drag.active = false;
    if (!drag.moved) {
      handleTap(e.clientX, e.clientY);
    }
  };

  const handleRecenter = () => {
    panRef.current = { x: 0, y: 0 };
    setIsPanned(false);
  };

  const score = getTownScore(state);
  const workers = getTotalWorkers(state);
  const interval = getAutoChopIntervalSec(state);
  const showAutoChop = state.facilities.cabin >= 1 && Number.isFinite(interval);
  const autoProgress = showAutoChop
    ? Math.max(0, Math.min(100, (state.autoChopTimer / interval) * 100))
    : 0;
  const remainingSec = showAutoChop ? Math.max(0, interval - state.autoChopTimer) : 0;

  return (
    <div className="town-canvas-wrap" ref={containerRef} id="town-scene">
      <canvas
        ref={canvasRef}
        id="town-canvas"
        className="town-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      />

      <div className="town-hud-overlay">
        <div className="town-stat-pill">
          発展度 {score} ・ 住民 {workers}人
        </div>
        {showAutoChop && (
          <div className="town-autochop-chip" id="autochop-pill">
            <span>
              {interval >= 1
                ? `自動伐採 ${remainingSec.toFixed(1)}秒`
                : `自動伐採 ${(1 / interval).toFixed(1)}/秒`}
            </span>
            {interval >= 1 && (
              <div className="autochop-track">
                <div className="autochop-fill" style={{ width: `${autoProgress}%` }} />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="town-zoom-controls">
        {isPanned && (
          <button
            type="button"
            id="town-recenter-btn"
            className="town-ctrl-btn"
            onClick={handleRecenter}
          >
            中央
          </button>
        )}
        <button
          type="button"
          id="town-zoom-btn"
          className="town-ctrl-btn"
          onClick={() => setZoomFactor((z) => (z === 1 ? 1.4 : 1))}
        >
          {zoomFactor === 1 ? '🔍 1x' : '🔍 1.4x'}
        </button>
      </div>

      {!hasOverlay && state.totalChops < 5 && (
        <div className="tree-tap-hint" id="tree-tap-hint">
          ▲ 木をタップして伐採（+{formatNumber(1 + state.buffs.tapBoost)}）
        </div>
      )}
    </div>
  );
}

function drawAgent(
  ctx: CanvasRenderingContext2D,
  agent: TownAgent,
  sprites: Map<string, HTMLImageElement>,
  toScreen: (wx: number, wy: number) => { x: number; y: number },
  zoom: number,
): void {
  const wp = isoToWorld(agent.gx, agent.gy);
  const sp = toScreen(wp.x, wp.y);
  const size = 28 * zoom;
  const hop = agent.animFrame === 1 || agent.animFrame === 2 ? 1.5 * zoom : 0;

  // Ground shadow
  ctx.fillStyle = 'rgba(26, 48, 20, 0.34)';
  ctx.beginPath();
  ctx.ellipse(sp.x, sp.y + 1 * zoom, 7 * zoom, 3 * zoom, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.imageSmoothingEnabled = false;
  const sheetImg = sprites.get(agent.sheet);
  const fallbackImg = sprites.get(agent.sprite);
  if (sheetImg && sheetImg.complete && sheetImg.naturalWidth >= 80) {
    ctx.save();
    ctx.translate(sp.x, sp.y - hop);
    ctx.scale(agent.facing, 1);
    ctx.drawImage(
      sheetImg,
      agent.animFrame * 16,
      0,
      16,
      16,
      -size / 2,
      -size + 2 * zoom,
      size,
      size,
    );
    ctx.restore();
  } else if (fallbackImg && fallbackImg.complete && fallbackImg.naturalWidth > 0) {
    ctx.save();
    ctx.translate(sp.x, sp.y - hop);
    ctx.scale(agent.facing, 1);
    ctx.drawImage(fallbackImg, -size / 2, -size + 2 * zoom, size, size);
    ctx.restore();
  }

  // Kairosoft-style mini emote speech bubble with crisp canvas-drawn icon
  if (agent.emote && agent.emoteTimer > 0) {
    const bx = sp.x;
    const by = sp.y - size - hop - 7 * zoom;
    const r = Math.max(8, 9 * zoom);
    ctx.save();
    ctx.fillStyle = '#fffdf5';
    ctx.strokeStyle = '#382315';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawEmoteIcon(ctx, agent.emote, bx, by, r * 0.62);
    ctx.restore();
  }
}

function drawEmoteIcon(
  ctx: CanvasRenderingContext2D,
  emote: string,
  cx: number,
  cy: number,
  u: number,
): void {
  const px = (dx: number, dy: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(cx + dx * u), Math.round(cy + dy * u), Math.max(1, Math.round(w * u)), Math.max(1, Math.round(h * u)));
  };
  switch (emote) {
    case '🌲':
      px(-0.2, 0.25, 0.4, 0.6, '#7a4b26');
      px(-0.7, -0.15, 1.4, 0.45, '#3d8f30');
      px(-0.5, -0.55, 1.0, 0.45, '#59b545');
      px(-0.25, -0.85, 0.5, 0.35, '#7ad45e');
      return;
    case '🌾':
      px(-0.1, -0.1, 0.22, 0.95, '#a87d28');
      px(-0.55, -0.55, 0.45, 0.35, '#e8be3a');
      px(0.1, -0.55, 0.45, 0.35, '#e8be3a');
      px(-0.3, -0.85, 0.6, 0.35, '#f5d256');
      return;
    case '⛏':
      px(-0.12, -0.25, 0.24, 1.05, '#7a4b26');
      px(-0.75, -0.65, 1.5, 0.32, '#5e7688');
      px(-0.85, -0.42, 0.32, 0.32, '#8aa3b8');
      px(0.52, -0.42, 0.32, 0.32, '#8aa3b8');
      return;
    case '⚔':
      px(-0.15, -0.85, 0.3, 1.15, '#9ab0c4');
      px(-0.5, 0.2, 1.0, 0.25, '#c78a10');
      px(-0.15, 0.45, 0.3, 0.4, '#6e4727');
      return;
    case '🛡':
      px(-0.6, -0.7, 1.2, 0.9, '#4c7cb0');
      px(-0.4, 0.2, 0.8, 0.4, '#4c7cb0');
      px(-0.2, 0.55, 0.4, 0.25, '#30547a');
      px(-0.15, -0.5, 0.3, 0.75, '#f2d36b');
      return;
    case '🍺':
      px(-0.45, -0.35, 0.85, 1.05, '#d69738');
      px(0.35, -0.15, 0.32, 0.6, '#b87d3b');
      px(-0.52, -0.72, 1.0, 0.4, '#fff8df');
      return;
    case '📜':
      px(-0.55, -0.72, 1.1, 1.44, '#e8cfa0');
      px(-0.32, -0.35, 0.65, 0.18, '#6c4f37');
      px(-0.32, 0.0, 0.65, 0.18, '#6c4f37');
      px(-0.32, 0.35, 0.48, 0.18, '#6c4f37');
      return;
    case '✨':
      px(-0.16, -0.82, 0.32, 1.64, '#f0be2e');
      px(-0.82, -0.16, 1.64, 0.32, '#f0be2e');
      px(-0.32, -0.32, 0.64, 0.64, '#fff6a6');
      return;
    case '♥':
      px(-0.68, -0.55, 0.58, 0.52, '#e04f4a');
      px(0.1, -0.55, 0.58, 0.52, '#e04f4a');
      px(-0.52, -0.12, 1.04, 0.48, '#e04f4a');
      px(-0.26, 0.34, 0.52, 0.38, '#c93832');
      return;
    case '🍖':
      px(-0.82, -0.12, 1.64, 0.28, '#e6dcc8');
      px(-0.48, -0.52, 0.96, 1.0, '#c45b33');
      px(-0.3, -0.35, 0.5, 0.3, '#e88b5d');
      return;
    case '💤':
      ctx.fillStyle = '#3f6fa8';
      ctx.font = `bold ${Math.max(8, Math.round(u * 1.45))}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Z', cx - u * 0.22, cy + u * 0.16);
      ctx.font = `bold ${Math.max(6, Math.round(u * 1.05))}px monospace`;
      ctx.fillText('z', cx + u * 0.36, cy - u * 0.32);
      return;
    case '♪':
    default:
      px(0.12, -0.72, 0.24, 1.15, '#3b6ca8');
      px(0.12, -0.72, 0.58, 0.26, '#3b6ca8');
      px(-0.46, 0.18, 0.68, 0.52, '#4f8bd4');
      return;
  }
}
