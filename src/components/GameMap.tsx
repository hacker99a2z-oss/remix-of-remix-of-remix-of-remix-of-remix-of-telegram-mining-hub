import { useCallback, useEffect, useRef, useState } from "react";
import { MachineDrumLever } from "./MachineDrumLever";
import { WaterPumpControl } from "./WaterPumpControl";
import { PlayerCharacter } from "./PlayerCharacter";
import { PlayerJoystick } from "./PlayerJoystick";
import type { MoveInput } from "@/game/sim/player";
import mapImage from "@/assets/mining_map_reference_open_infield.png.asset.json";
import { MiningAttendant } from './MiningAttendant';
import { WaterKeeper } from './WaterKeeper';
import { createMiningRuntime } from '@/game/sim/mining-runtime';
import { TransformWrapper, TransformComponent, type ReactZoomPanPinchRef } from 'react-zoom-pan-pinch';
import { Maximize, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fitMapScale, followMapPlayer, wheelMapView } from '@/game/map-view';

// Map world size in px; the screen shows a part of it and the player drags to see more.
const WORLD_WIDTH = 1882;
const WORLD_HEIGHT = 1671;
const WORLD = { width: WORLD_WIDTH, height: WORLD_HEIGHT };
const MAX_ZOOM = 3;

export function GameMap() {
  const viewRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<ReactZoomPanPinchRef>(null);
  const gesture = useRef(false);
  const [minZoom, setMinZoom] = useState(.1);
  const [zoom, setZoom] = useState(1);
  const playerInput = useRef<MoveInput>({ x: 0, y: 0 });
  const followRef = useRef<((x: number, y: number) => void) | null>(null);
  const runtime = useRef(createMiningRuntime());
  const [miningOn, setMiningOn] = useState(false);
  const changeMining = useCallback((on: boolean) => { runtime.current.on = on; setMiningOn(on); }, []);
  const [waterOn, setWaterOn] = useState(false);
  const changeWater = useCallback((on: boolean) => { runtime.current.waterOn = on; setWaterOn(on); }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    let wheelTimer: ReturnType<typeof setTimeout> | undefined;
    const wheel = (event: WheelEvent) => {
      if (event.target instanceof Element && event.target.closest('button, [data-map-control]')) return;
      event.preventDefault();
      const api = zoomRef.current;
      if (!api || event.deltaY === 0) return;
      gesture.current = true;
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => { gesture.current = false; }, 160);
      const rect = view.getBoundingClientRect();
      const { positionX, positionY, scale } = api.state;
      const next = wheelMapView({ x: positionX, y: positionY, scale }, { width: view.clientWidth, height: view.clientHeight }, WORLD, { x: event.clientX - rect.left, y: event.clientY - rect.top }, event.deltaY, event.deltaMode, MAX_ZOOM);
      void api.setTransform(next.x, next.y, next.scale, 0);
    };
    const resize = () => {
      const nextMin = Math.min(MAX_ZOOM, fitMapScale({ width: view.clientWidth, height: view.clientHeight }, WORLD));
      setMinZoom(nextMin);
      const api = zoomRef.current;
      if (api && api.state.scale < nextMin) void api.centerView(nextMin, 0);
    };
    followRef.current = (x, y) => {
      const api = zoomRef.current;
      if (!api || gesture.current) return;
      const { positionX, positionY, scale } = api.state;
      const next = followMapPlayer({ x: positionX, y: positionY, scale }, { width: view.clientWidth, height: view.clientHeight }, WORLD, { x, y });
      if (Math.abs(next.x - positionX) > .01 || Math.abs(next.y - positionY) > .01) {
        void api.setTransform(next.x, next.y, scale, 0);
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(view);
    view.addEventListener('wheel', wheel, { passive: false });
    return () => {
      followRef.current = null;
      observer.disconnect();
      clearTimeout(wheelTimer);
      view.removeEventListener('wheel', wheel);
    };
  }, []);

  return (
    <div
      ref={viewRef}
      data-testid="game-map"
      className="fixed inset-0 cursor-grab touch-none overflow-hidden bg-background select-none active:cursor-grabbing"
    >
      <TransformWrapper
        ref={zoomRef}
        initialScale={1}
        minScale={minZoom}
        maxScale={MAX_ZOOM}
        centerZoomedOut
        disablePadding
        wheel={{ disabled: true }}
        panning={{ excluded: ['button'] }}
        pinch={{ excluded: ['button'] }}
        doubleClick={{ disabled: true }}
        onTransform={(_, state) => setZoom(state.scale)}
        onPanningStart={() => { gesture.current = true; }}
        onPanningStop={() => { gesture.current = false; }}
        onPinchStart={() => { gesture.current = true; }}
        onPinchStop={() => { gesture.current = false; }}
      >
      <TransformComponent wrapperClass="map-zoom-viewport" contentClass="map-zoom-content">
      <div
        data-testid="map-world"
        className="relative shrink-0"
        style={{ width: WORLD_WIDTH, height: WORLD_HEIGHT }}
        onMouseDownCapture={event => {
          if (event.target instanceof Element && event.target.closest('button, [data-map-control]')) event.stopPropagation();
        }}
        onTouchStartCapture={event => {
          if (event.target instanceof Element && event.target.closest('button, [data-map-control]')) event.stopPropagation();
        }}
      >
        <img
          src={mapImage.url}
          alt="Gold mine, water pond and winding race track with an open green infield"
          draggable={false}
          fetchPriority="high"
          className="pointer-events-none absolute top-0 left-0"
          width={WORLD_WIDTH}
          height={WORLD_HEIGHT}
        />
        <MachineDrumLever on={miningOn} onChange={changeMining} miner={runtime} />
        <WaterPumpControl on={waterOn} onChange={changeWater} runtime={runtime} />
        <PlayerCharacter input={playerInput} follow={followRef} runtime={runtime} onMiningChange={changeMining} onWaterChange={changeWater} />
        <MiningAttendant runtime={runtime} />
        <WaterKeeper runtime={runtime} />
      </div>
      </TransformComponent>
      </TransformWrapper>
      <div data-map-control className="absolute top-4 right-4 z-50 flex flex-col items-center gap-1 rounded-md border border-border bg-background/95 p-1 shadow-sm">
        <Button variant="ghost" size="icon" aria-label="ম্যাপ বড় করুন" title="ম্যাপ বড় করুন" disabled={zoom >= MAX_ZOOM - .001} onClick={() => { void zoomRef.current?.zoomIn(.25, 0); }}><Plus /></Button>
        <span className="w-11 text-center text-xs tabular-nums text-foreground" aria-live="off">{Math.round(zoom * 100)}%</span>
        <Button variant="ghost" size="icon" aria-label="ম্যাপ ছোট করুন" title="ম্যাপ ছোট করুন" disabled={zoom <= minZoom + .001} onClick={() => { void zoomRef.current?.zoomOut(.25, 0); }}><Minus /></Button>
        <Button variant="ghost" size="icon" aria-label="পুরো ম্যাপ দেখুন" title="পুরো ম্যাপ দেখুন" onClick={() => { void zoomRef.current?.centerView(minZoom, 0); }}><Maximize /></Button>
      </div>
      <PlayerJoystick input={playerInput} />
    </div>
  );
}
