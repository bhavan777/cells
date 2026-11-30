import { useMemo, useRef, useState } from "react";
import type { DrawPoint, Level, Position } from "../game/types";
import { cellKey, isAdjacent, numberAt } from "../game/rules";

const gradientColors = ["#a855f7", "#6366f1", "#3b82f6", "#ef4444"];
const confettiColors = ["#57e389", "#a855f7", "#6366f1", "#22d3ee", "#facc15", "#fb7185"];

const orthogonalPoints = (from: DrawPoint, to: DrawPoint) =>
  from.x === to.x || from.y === to.y
    ? `${from.x},${from.y} ${to.x},${to.y}`
    : `${from.x},${from.y} ${to.x},${from.y} ${to.x},${to.y}`;

const orthogonalRoutePoints = (points: DrawPoint[]) => points.slice(1).reduce<string[]>((route, point, index) => {
  const segment = orthogonalPoints(points[index], point).split(" ");
  route.push(...segment.slice(route.length ? 1 : 0));
  return route;
}, points.length ? [`${points[0].x},${points[0].y}`] : []).join(" ");

type GameBoardProps = {
  level: Level;
  path: Position[];
  linePoints: DrawPoint[];
  visited: Set<string>;
  isDrawing: boolean;
  solved: boolean;
  onBackHome: () => void;
  onStart: (position: Position, point: DrawPoint) => void;
  onEnter: (position: Position, point: DrawPoint) => void;
  onStop: () => void;
};

export function GameBoard({
  level,
  path,
  linePoints,
  visited,
  isDrawing,
  solved,
  onBackHome,
  onStart,
  onEnter,
  onStop,
}: GameBoardProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [cursorPoint, setCursorPoint] = useState<{ x: number; y: number } | null>(null);
  const gradientStops = useMemo(
    () => {
      const middle = gradientColors[Math.floor(Math.random() * gradientColors.length)];
      const finish = gradientColors[Math.floor(Math.random() * gradientColors.length)];
      return ["#57e389", middle, finish];
    },
    [level.id],
  );
  const confetti = useMemo(
    () => Array.from({ length: 90 }, (_, index) => {
      const x = (Math.random() - 0.5) * 230;
      const y = (Math.random() - 0.5) * 230;
      const rotation = (Math.random() - 0.5) * 1200;
      return {
        id: `${level.id}-confetti-${index}`,
        color: confettiColors[index % confettiColors.length],
        x: `${x.toFixed(1)}%`,
        y: `${y.toFixed(1)}%`,
        x20: `${(x * 0.12 + (Math.random() - 0.5) * 8).toFixed(1)}%`,
        y20: `${(y * 0.12 + (Math.random() - 0.5) * 8).toFixed(1)}%`,
        x45: `${(x * 0.35 + (Math.random() - 0.5) * 12).toFixed(1)}%`,
        y45: `${(y * 0.35 + (Math.random() - 0.5) * 12).toFixed(1)}%`,
        x70: `${(x * 0.65 + (Math.random() - 0.5) * 10).toFixed(1)}%`,
        y70: `${(y * 0.65 + (Math.random() - 0.5) * 10).toFixed(1)}%`,
        rotation: `${rotation.toFixed(1)}deg`,
        rotation20: `${(rotation * 0.18).toFixed(1)}deg`,
        rotation45: `${(rotation * 0.5).toFixed(1)}deg`,
        rotation70: `${(rotation * 0.78).toFixed(1)}deg`,
        width: `${Math.round(4 + Math.random() * 5)}px`,
        height: `${Math.round(7 + Math.random() * 8)}px`,
        radius: Math.random() > 0.7 ? "50%" : "1px",
      };
    }),
    [level.id],
  );

  const updateCursorPoint = (event: React.PointerEvent<HTMLDivElement>) => {
    const point = getSvgPoint(event);
    if (!point || path.length === 0) {
      setCursorPoint(null);
      return;
    }

    const position = {
      row: Math.floor(point.y),
      col: Math.floor(point.x),
    };
    const current = path[path.length - 1];
    const isCurrentCell = current.row === position.row && current.col === position.col;
    const isImmediateNeighbor = isAdjacent(current, position);

    // Do not render a preview line across unrelated cells. The route only
    // advances when the pointer actually enters the next adjacent cell.
    setCursorPoint(isCurrentCell || isImmediateNeighbor ? snapToAxis(point, position) : null);
  };

  const getSvgPoint = (event: React.PointerEvent<HTMLElement>) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const bounds = svg.getBoundingClientRect();
    return {
      x: ((event.clientX - bounds.left) / bounds.width) * level.size,
      y: ((event.clientY - bounds.top) / bounds.height) * level.size,
    };
  };

  const snapToAxis = (point: DrawPoint, position?: Position) => {
    if (position && numberAt(level, position) !== undefined) {
      return { x: position.col + 0.5, y: position.row + 0.5 };
    }

    if (linePoints.length === 0) {
      return position ? { x: position.col + 0.5, y: position.row + 0.5 } : point;
    }
    const last = linePoints[linePoints.length - 1];
    const previousPosition = path[path.length - 2];
    const lastPosition = path[path.length - 1];

    if (position && (position.row !== lastPosition.row || position.col !== lastPosition.col)) {
      return lastPosition.row === position.row
        ? { x: point.x, y: lastPosition.row + 0.5 }
        : { x: lastPosition.col + 0.5, y: point.y };
    }

    if (previousPosition && lastPosition) {
      return previousPosition.row === lastPosition.row
        ? { x: point.x, y: lastPosition.row + 0.5 }
        : { x: lastPosition.col + 0.5, y: point.y };
    }

    return Math.abs(point.x - last.x) >= Math.abs(point.y - last.y)
      ? { x: point.x, y: last.y }
      : { x: last.x, y: point.y };
  };
  return (
    <div
      className="board-shell"
      style={{ "--grid-size": level.size } as React.CSSProperties}
      onPointerMove={updateCursorPoint}
      onPointerUp={onStop}
      onPointerLeave={() => {
        onStop();
        setCursorPoint(null);
      }}
    >
      <svg ref={svgRef} className={`path-layer${solved ? " path-layer--won" : ""}`} viewBox={`0 0 ${level.size} ${level.size}`} aria-hidden="true">
        <defs>
          {linePoints.length > 0 && (
            <linearGradient
              id={`path-gradient-${level.id}`}
              gradientUnits="userSpaceOnUse"
              x1={linePoints[0].x}
              y1={linePoints[0].y}
              x2={(cursorPoint && isDrawing ? cursorPoint : linePoints[linePoints.length - 1]).x}
              y2={(cursorPoint && isDrawing ? cursorPoint : linePoints[linePoints.length - 1]).y}
            >
              <stop offset="0%" stopColor={gradientStops[0]} />
              <stop offset="50%" stopColor={gradientStops[1]} />
              <stop offset="100%" stopColor={gradientStops[2]} />
            </linearGradient>
          )}
        </defs>
        {linePoints.length > 1 && (
          <polyline
            className="path-tube"
            points={orthogonalRoutePoints(linePoints)}
            fill="none"
            stroke={`url(#path-gradient-${level.id})`}
            strokeWidth="0.38"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {isDrawing && linePoints.length > 0 && cursorPoint && (
          <polyline
            className="path-tube"
            points={orthogonalPoints(linePoints[linePoints.length - 1], cursorPoint)}
            fill="none"
            stroke={`url(#path-gradient-${level.id})`}
            strokeWidth="0.38"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
      <div className="grid" role="grid" aria-label={`${level.size} by ${level.size} puzzle grid`}>
        {Array.from({ length: level.size * level.size }, (_, index) => {
          const position = { row: Math.floor(index / level.size), col: index % level.size };
          const number = numberAt(level, position);
          const isVisited = visited.has(cellKey(position));
          return (
            <div
              className={`cell${isVisited ? " cell--visited" : ""}${number ? " cell--numbered" : ""}`}
              key={cellKey(position)}
              onPointerDown={(event) => {
                const point = getSvgPoint(event);
                if (point) onStart(position, snapToAxis(point, position));
              }}
              onPointerEnter={(event) => {
                const point = getSvgPoint(event);
                if (point) onEnter(position, snapToAxis(point, position));
              }}
              onPointerUp={onStop}
            >
            </div>
          );
        })}
      </div>
      <div className="number-layer" aria-hidden="true">
        {level.numberedCells.map((cell) => (
          <span
            className="cell-number"
            key={`marker-${cell.number}`}
            style={{ gridRow: cell.row + 1, gridColumn: cell.col + 1 }}
          >
            {cell.number}
          </span>
        ))}
      </div>
      {solved && (
        <div className="confetti-layer" aria-hidden="true">
          <span className="confetti-flash" />
          {confetti.map((piece) => (
            <span
              className="confetti-piece"
              key={piece.id}
              style={{
                "--confetti-color": piece.color,
                "--confetti-x": piece.x,
                "--confetti-y": piece.y,
                "--confetti-x20": piece.x20,
                "--confetti-y20": piece.y20,
                "--confetti-x45": piece.x45,
                "--confetti-y45": piece.y45,
                "--confetti-x70": piece.x70,
                "--confetti-y70": piece.y70,
                "--confetti-rotation": piece.rotation,
                "--confetti-rotation20": piece.rotation20,
                "--confetti-rotation45": piece.rotation45,
                "--confetti-rotation70": piece.rotation70,
                width: piece.width,
                height: piece.height,
                borderRadius: piece.radius,
              } as React.CSSProperties}
            />
          ))}
        </div>
      )}
      {solved && (
        <div className="win-message">
          Complete
          <span>Beautiful path.</span>
          <button className="win-home-button" onClick={onBackHome} type="button">Back home <b>→</b></button>
        </div>
      )}
      {isDrawing && <span className="drawing-label">drawing</span>}
    </div>
  );
}
