import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { levels } from "./game/levels";
import { isAdjacent, isSolved, numberAt, samePosition } from "./game/rules";
import type { Difficulty, DrawPoint, Level, Position } from "./game/types";

const difficulties: Difficulty[] = ["easy", "medium", "hard"];
const tubeColors = ["#57e389", "#a855f7", "#6366f1", "#3b82f6", "#ef4444"];
const confettiColors = ["#57e389", "#a855f7", "#6366f1", "#22d3ee", "#facc15", "#fb7185"];

type Particle = { angle: number; distance: number; speed: number; size: number; color: string; rotation: number };

const makeParticles = (level: Level): Particle[] => Array.from({ length: 110 }, (_, index) => {
  const random = Math.sin((index + 1) * 999 + level.id.length * 77) * 43758.5453;
  const value = random - Math.floor(random);
  return {
    angle: (index / 110) * Math.PI * 2 + value * 0.35,
    distance: 0.35 + value * 1.25,
    speed: 0.72 + (index % 7) * 0.06,
    size: 0.045 + (index % 4) * 0.012,
    color: confettiColors[index % confettiColors.length],
    rotation: value * Math.PI * 8,
  };
});

const pointForEvent = (event: React.PointerEvent<HTMLCanvasElement>, canvas: HTMLCanvasElement, size: number): DrawPoint => {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - bounds.left) / bounds.width) * size,
    y: ((event.clientY - bounds.top) / bounds.height) * size,
  };
};

const positionForPoint = (point: DrawPoint, size: number): Position => ({
  row: Math.max(0, Math.min(size - 1, Math.floor(point.y))),
  col: Math.max(0, Math.min(size - 1, Math.floor(point.x))),
});

const colorAt = (amount: number) => {
  const scaled = Math.max(0, Math.min(amount, 1)) * (tubeColors.length - 1);
  const index = Math.min(Math.floor(scaled), tubeColors.length - 2);
  const mix = scaled - index;
  const from = tubeColors[index].slice(1);
  const to = tubeColors[index + 1].slice(1);
  const channel = (offset: number) => Math.round(
    Number.parseInt(from.slice(offset, offset + 2), 16) +
    (Number.parseInt(to.slice(offset, offset + 2), 16) - Number.parseInt(from.slice(offset, offset + 2), 16)) * mix,
  ).toString(16).padStart(2, "0");
  return `#${channel(0)}${channel(2)}${channel(4)}`;
};

const alignedCursor = (point: DrawPoint, path: Position[]): DrawPoint | null => {
  if (path.length < 2) return null;
  const previous = path[path.length - 2];
  const current = path[path.length - 1];
  return previous.row === current.row
    ? { x: point.x, y: current.row + 0.5 }
    : { x: current.col + 0.5, y: point.y };
};

const canDrawNext = (level: Level, path: Position[], next: Position) => {
  const previous = path[path.length - 1];
  if (!previous || !isAdjacent(previous, next)) return false;
  if (path.some((cell) => samePosition(cell, next))) return false;

  const number = numberAt(level, next);
  if (number === undefined) return true;
  const highestNumber = path.reduce((highest, cell) => Math.max(highest, numberAt(level, cell) ?? 0), 1);
  return number === highestNumber + 1;
};

const isWinningPath = (level: Level, path: Position[]) =>
  isSolved(level, path);

const drawGradientRoute = (context: CanvasRenderingContext2D, points: DrawPoint[]) => {
  const lengths = points.slice(1).map((point, index) => {
    const previous = points[index];
    return Math.abs(point.x - previous.x) + Math.abs(point.y - previous.y);
  });
  const totalLength = lengths.reduce((total, length) => total + length, 0);
  if (totalLength === 0) return;
  let distanceBefore = 0;

  points.slice(1).forEach((point, index) => {
    const previous = points[index];
    const length = lengths[index];
    const steps = Math.max(1, Math.ceil(length * 32));
    for (let step = 0; step < steps; step += 1) {
      const start = step / steps;
      const end = (step + 1) / steps;
      const startPoint = { x: previous.x + (point.x - previous.x) * start, y: previous.y + (point.y - previous.y) * start };
      const endPoint = { x: previous.x + (point.x - previous.x) * end, y: previous.y + (point.y - previous.y) * end };
      const midpoint = (distanceBefore + length * (start + end) / 2) / totalLength;
      context.beginPath();
      context.strokeStyle = colorAt(midpoint);
      context.moveTo(startPoint.x, startPoint.y);
      context.lineTo(endPoint.x, endPoint.y);
      context.stroke();
    }
    distanceBefore += length;
  });
};

function CanvasBoard({ level, onBackHome }: { level: Level; onBackHome: () => void }) {
  const boardCanvasRef = useRef<HTMLCanvasElement>(null);
  const linesCanvasRef = useRef<HTMLCanvasElement>(null);
  const numbersCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const resultCanvasRef = useRef<HTMLCanvasElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const winMessageTimerRef = useRef<number | null>(null);
  const stateRef = useRef({ path: [] as Position[], points: [] as DrawPoint[], drawing: false, wonAt: 0, cursor: null as DrawPoint | null });
  const [renderState, setRenderState] = useState(0);
  const [showWinMessage, setShowWinMessage] = useState(false);
  const particles = useMemo(() => makeParticles(level), [level]);
  const solved = isWinningPath(level, stateRef.current.path);

  const reset = useCallback(() => {
    if (winMessageTimerRef.current !== null) window.clearTimeout(winMessageTimerRef.current);
    stateRef.current = { path: [], points: [], drawing: false, wonAt: 0, cursor: null };
    setShowWinMessage(false);
    setRenderState((value) => value + 1);
  }, []);

  useEffect(() => reset(), [level.id, reset]);

  const move = useCallback((event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const state = stateRef.current;
    if (!canvas || !state.drawing || state.path.length === 0 || solved) return;
    const point = pointForEvent(event, canvas, level.size);
    const position = positionForPoint(point, level.size);
    const current = state.path[state.path.length - 1];
    if (samePosition(current, position)) {
      state.cursor = alignedCursor(point, state.path);
      setRenderState((value) => value + 1);
      return;
    }

    // Consume every crossed cell in order. This keeps a quick drag from
    // becoming a preview-only line or skipping directly to a distant cell.
    const rowStep = Math.sign(position.row - current.row);
    const colStep = Math.sign(position.col - current.col);
    if (rowStep !== 0 && colStep !== 0) {
      state.cursor = null;
      setRenderState((value) => value + 1);
      return;
    }

    const distance = Math.max(Math.abs(position.row - current.row), Math.abs(position.col - current.col));
    for (let step = 1; step <= distance; step += 1) {
      const next = {
        row: current.row + rowStep * step,
        col: current.col + colStep * step,
      };
      const existingIndex = state.path.findIndex((cell) => samePosition(cell, next));
      if (existingIndex >= 0) {
        if (existingIndex === state.path.length - 2) {
          state.path.pop();
          state.points.pop();
          continue;
        }
        break;
      }
      if (!canDrawNext(level, state.path, next)) break;

      const previous = state.path[state.path.length - 1];
      const beforePrevious = state.path[state.path.length - 2];
      const changesDirection = beforePrevious && (beforePrevious.row === previous.row) !== (previous.row === next.row);
      if (changesDirection) state.points[state.points.length - 1] = { x: previous.col + 0.5, y: previous.row + 0.5 };
      state.path.push(next);
      // Committed geometry always uses cell centers. Raw pointer samples are
      // used only for the one live segment, never stored in the route.
      state.points.push({ x: next.col + 0.5, y: next.row + 0.5 });
    }

    state.cursor = samePosition(state.path[state.path.length - 1], position)
      ? alignedCursor(point, state.path)
      : null;
    if (isWinningPath(level, state.path)) {
      state.drawing = false;
      state.wonAt = performance.now();
      setShowWinMessage(false);
      // Three one-second visual phases, then reveal the CTA.
      winMessageTimerRef.current = window.setTimeout(() => setShowWinMessage(true), 3000);
    }
    setRenderState((value) => value + 1);
  }, [level, solved]);

  const start = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    const canvas = event.currentTarget;
    if (!canvas || solved) return;
    const point = pointForEvent(event, canvas, level.size);
    const position = positionForPoint(point, level.size);
    const state = stateRef.current;
    if (state.path.length === 0) {
      if (numberAt(level, position) !== 1) return;
      state.path.push(position);
      state.points.push({ x: position.col + 0.5, y: position.row + 0.5 });
    } else if (!samePosition(state.path[state.path.length - 1], position)) return;
    state.drawing = true;
    state.cursor = alignedCursor(point, state.path);
    event.currentTarget.setPointerCapture(event.pointerId);
    setRenderState((value) => value + 1);
  };

  const finish = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    stateRef.current.drawing = false;
    stateRef.current.cursor = null;
    setRenderState((value) => value + 1);
  };

  useEffect(() => {
    const canvases = [boardCanvasRef.current, linesCanvasRef.current, numbersCanvasRef.current, overlayCanvasRef.current, resultCanvasRef.current];
    const shell = shellRef.current;
    if (canvases.some((canvas) => !canvas) || !shell) return;
    const contexts = canvases.map((canvas) => canvas?.getContext("2d"));
    if (contexts.some((context) => !context)) return;
    const [boardContext, linesContext, numbersContext, overlayContext, resultContext] = contexts as CanvasRenderingContext2D[];
    const draw = (now: number) => {
      const size = shell.clientWidth;
      const pixelRatio = window.devicePixelRatio || 1;
      canvases.forEach((canvas) => {
        if (!canvas) return;
        if (canvas.width !== size * pixelRatio) canvas.width = size * pixelRatio;
        if (canvas.height !== size * pixelRatio) canvas.height = size * pixelRatio;
      });
      const scale = pixelRatio * size / level.size;
      contexts.forEach((context) => {
        context?.setTransform(scale, 0, 0, scale, 0, 0);
        context?.clearRect(0, 0, level.size, level.size);
      });

      // Layer 0: board and cell marking.
      boardContext.fillStyle = "#151a2b";
      boardContext.fillRect(0, 0, level.size, level.size);
      const cellSize = 1;
      for (let row = 0; row < level.size; row += 1) for (let col = 0; col < level.size; col += 1) {
        const visited = stateRef.current.path.some((cell) => cell.row === row && cell.col === col);
        boardContext.fillStyle = visited ? "#202942" : "#171d31";
        boardContext.shadowColor = "#33406a55";
        boardContext.shadowBlur = 0.08;
        boardContext.fillRect(col, row, cellSize, cellSize);
        boardContext.shadowBlur = 0;
      }
      boardContext.beginPath();
      for (let index = 1; index < level.size; index += 1) {
        boardContext.moveTo(index, 0);
        boardContext.lineTo(index, level.size);
        boardContext.moveTo(0, index);
        boardContext.lineTo(level.size, index);
      }
      boardContext.strokeStyle = "rgba(83, 97, 135, 0.24)";
      boardContext.lineWidth = 0.012;
      boardContext.stroke();

      // Layer 1: one continuous route tube.
      const routePoints = [...stateRef.current.points];
      if (stateRef.current.drawing && stateRef.current.cursor) routePoints.push(stateRef.current.cursor);
      if (routePoints.length > 1) {
        const winElapsed = stateRef.current.wonAt ? now - stateRef.current.wonAt : -1;
        const animationProgress = Math.max(0, Math.min(winElapsed / 3000, 1));
        const scaleProgress = animationProgress < 1 / 3
          ? animationProgress * 3
          : animationProgress > 2 / 3
            ? (1 - animationProgress) * 3
            : 1;
        const scale = 1 + 0.14 * Math.max(0, scaleProgress);
        const skewProgress = Math.max(0, Math.min((animationProgress - 1 / 3) * 3, 1));
        const skewDegrees = skewProgress > 0 && skewProgress < 1
          ? Math.sin(skewProgress * Math.PI * 2) * 5
          : 0;
        const center = level.size / 2;
        linesContext.save();
        linesContext.translate(center, center);
        linesContext.scale(scale, scale);
        linesContext.transform(1, 0, Math.tan((skewDegrees * Math.PI) / 180), 1, 0, 0);
        linesContext.translate(-center, -center);
        linesContext.lineWidth = 0.38;
        linesContext.lineCap = "round";
        linesContext.lineJoin = "round";
        drawGradientRoute(linesContext, routePoints);
        linesContext.restore();
      }

      // Layer 2: numbered circles always sit above the route.
      level.numberedCells.forEach((cell) => {
        numbersContext.beginPath();
        numbersContext.fillStyle = "rgba(0, 0, 0, 0.5)";
        numbersContext.arc(cell.col + 0.5, cell.row + 0.5, 0.27, 0, Math.PI * 2);
        numbersContext.fill();
        numbersContext.fillStyle = "#f5f5ff";
        numbersContext.font = "600 0.2px Manrope, sans-serif";
        numbersContext.textAlign = "center";
        numbersContext.textBaseline = "middle";
        numbersContext.fillText(String(cell.number), cell.col + 0.5, cell.row + 0.5);
      });

      // Layer 3: the overlay is transparent and interaction-only. Its route
      // constraints are enforced in move(), which accepts axis-aligned cells.
      overlayContext.clearRect(0, 0, level.size, level.size);

      // Layer 4: win-only effects.
      if (stateRef.current.wonAt) {
        const elapsed = now - stateRef.current.wonAt;
        const confettiProgress = Math.min(elapsed / 2600, 1);
        resultContext.save();
        resultContext.translate(level.size / 2, level.size / 2);
        particles.forEach((particle) => {
          const distance = particle.distance * level.size * confettiProgress;
          resultContext.save();
          resultContext.translate(Math.cos(particle.angle) * distance, Math.sin(particle.angle) * distance);
          resultContext.rotate(particle.rotation * confettiProgress + elapsed / 1600);
          resultContext.fillStyle = particle.color;
          resultContext.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size * 1.7);
          resultContext.restore();
        });
        resultContext.restore();
      }
      if (stateRef.current.wonAt) requestAnimationFrame(draw);
    };
    draw(performance.now());
  }, [level, particles, renderState]);

  return <div className="v2-board-shell" ref={shellRef}>
    <canvas ref={boardCanvasRef} className="v2-layer v2-layer-board" aria-hidden="true" />
    <canvas ref={linesCanvasRef} className="v2-layer v2-layer-lines" aria-hidden="true" />
    <canvas ref={numbersCanvasRef} className="v2-layer v2-layer-numbers" aria-hidden="true" />
    <canvas ref={overlayCanvasRef} className="v2-layer v2-layer-overlay" onContextMenu={(event) => event.preventDefault()} onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} aria-label="Draw the path" />
    <canvas ref={resultCanvasRef} className="v2-layer v2-layer-result" aria-hidden="true" />
    {showWinMessage && <div className="v2-win-message">Complete<span>Beautiful path.</span><button type="button" onClick={onBackHome}>Back home <b>→</b></button></div>}
    {!solved && <button className="v2-reset" type="button" onClick={reset}>Reset path</button>}
  </div>;
}

export default function App() {
  const [started, setStarted] = useState(false);
  const [name, setName] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [levelIndex, setLevelIndex] = useState(0);
  const level = levels[difficulty][levelIndex];
  if (!started) return <main className="v2-home"><p className="v2-eyebrow">canvas edition</p><h1>cells<span>.</span></h1><p>Connect every cell in sequence. Find the whole path.</p><input value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" /><div className="v2-difficulties">{difficulties.map((option) => <button className={difficulty === option ? "active" : ""} key={option} type="button" onClick={() => setDifficulty(option)}>{option}</button>)}</div><button className="v2-primary" disabled={!name.trim()} type="button" onClick={() => { setLevelIndex(Math.floor(Math.random() * 5)); setStarted(true); }}>Begin puzzle →</button></main>;
  return <main className="v2-game"><header><button type="button" onClick={() => setStarted(false)}>cells<span>.</span></button><span>{name}</span></header><section className="v2-layout"><div><p className="v2-eyebrow">{difficulty} / canvas v2</p><h2>Find the<br /><em>whole path.</em></h2><p>Start at <strong>1</strong> and reach <strong>{level.numberedCells.length}</strong>.</p><div className="v2-picker">{levels[difficulty].map((_, index) => <button className={index === levelIndex ? "active" : ""} key={index} type="button" onClick={() => setLevelIndex(index)}>game {String(index + 1).padStart(2, "0")}</button>)}</div></div><CanvasBoard level={level} onBackHome={() => setStarted(false)} /></section></main>;
}
