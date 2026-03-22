import { useEffect, useRef, useCallback } from "react";
import { GameState } from "@/game/types";
import {
  createInitialState,
  resetRound,
  update,
  handleMouseDown,
  handleMouseUp,
  handleMouseMove,
  handleKeyDown,
  handleKeyUp,
} from "@/game/engine";
import { render } from "@/game/renderer";
import { CANVAS_WIDTH, CANVAS_HEIGHT } from "@/game/constants";

export default function Game() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState | null>(null);
  const animFrameRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);

  const getCanvasPos = useCallback((e: MouseEvent | React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_WIDTH / rect.width;
    const scaleY = CANVAS_HEIGHT / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    stateRef.current = createInitialState();
    lastTimeRef.current = performance.now();

    const loop = (time: number) => {
      const rawDt = Math.min((time - lastTimeRef.current) / 1000, 0.05);
      lastTimeRef.current = time;
      const state = stateRef.current;

      if (state) {
        update(state, rawDt);
        render(ctx, state);
      }

      animFrameRef.current = requestAnimationFrame(loop);
    };

    animFrameRef.current = requestAnimationFrame(loop);

    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      const state = stateRef.current;
      if (!state) return;

      if ((e.key === "r" || e.key === "R") && state.phase === "roundOver") {
        resetRound(state);
        return;
      }
      handleKeyDown(state, e.key);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const state = stateRef.current;
      if (!state) return;
      handleKeyUp(state, e.key);
    };

    const onMouseMove = (e: MouseEvent) => {
      const state = stateRef.current;
      if (!state) return;
      const pos = getCanvasPos(e);
      handleMouseMove(state, pos.x, pos.y);
    };

    const onMouseDown = (e: MouseEvent) => {
      const state = stateRef.current;
      if (!state) return;
      if (state.phase === "roundOver") {
        resetRound(state);
        return;
      }
      const pos = getCanvasPos(e);
      handleMouseDown(state, e.button, pos.x, pos.y);
    };

    const onMouseUp = (e: MouseEvent) => {
      const state = stateRef.current;
      if (!state) return;
      handleMouseUp(state, e.button);
    };

    const onContextMenu = (e: Event) => e.preventDefault();

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("mousemove", onMouseMove);
    canvas.addEventListener("mousedown", onMouseDown);
    canvas.addEventListener("mouseup", onMouseUp);
    canvas.addEventListener("contextmenu", onContextMenu);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("mousedown", onMouseDown);
      canvas.removeEventListener("mouseup", onMouseUp);
      canvas.removeEventListener("contextmenu", onContextMenu);
    };
  }, [getCanvasPos]);

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100vw",
        height: "100vh",
        background: "#0d0d1a",
        overflow: "hidden",
      }}
    >
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        style={{
          maxWidth: "100%",
          maxHeight: "100%",
          aspectRatio: `${CANVAS_WIDTH} / ${CANVAS_HEIGHT}`,
          cursor: "crosshair",
          display: "block",
          imageRendering: "pixelated",
        }}
      />
    </div>
  );
}
