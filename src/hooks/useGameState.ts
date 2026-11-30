import { useCallback, useEffect, useMemo, useState } from "react";
import { canEnter, cellKey, isSolved, numberAt, samePosition } from "../game/rules";
import type { DrawPoint, Level, Position } from "../game/types";

export const useGameState = (level: Level) => {
  const [path, setPath] = useState<Position[]>([]);
  const [linePoints, setLinePoints] = useState<DrawPoint[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const finalNumber = level.numberedCells[level.numberedCells.length - 1].number;

  useEffect(() => {
    setPath([]);
    setLinePoints([]);
    setIsDrawing(false);
  }, [level.id]);

  const start = useCallback(
    (position: Position, point: DrawPoint) => {
      if (path.length > 0 && numberAt(level, path[path.length - 1]) === finalNumber) return;

      if (path.length === 0) {
        if (numberAt(level, position) !== 1) return;
        setPath([position]);
        setLinePoints([point]);
      } else if (!samePosition(path[path.length - 1], position)) {
        return;
      } else {
        setLinePoints((current) => [...current.slice(0, -1), point]);
      }

      setIsDrawing(true);
    },
    [finalNumber, level, path],
  );

  const enter = useCallback(
    (position: Position, point: DrawPoint) => {
      if (!isDrawing) return;
      if (path.length > 0 && numberAt(level, path[path.length - 1]) === finalNumber) {
        setIsDrawing(false);
        return;
      }

      const existingIndex = path.findIndex((current) => current.row === position.row && current.col === position.col);
      if (existingIndex >= 0) {
        // Backtracking is deliberately one cell at a time. Moving across the
        // board must never jump over cells and erase a larger section.
        if (existingIndex !== path.length - 2) return;
        setPath((current) => current.slice(0, existingIndex + 1));
        setLinePoints((current) => current.slice(0, existingIndex + 1));
        return;
      }

      if (!canEnter(level, path, position)) return;
      setPath((current) => [...current, position]);
      const lastPosition = path[path.length - 1];
      const previousPosition = path[path.length - 2];
      const wasHorizontal = previousPosition && lastPosition.row === previousPosition.row;
      const isHorizontal = lastPosition.row === position.row;
      const changesDirection = previousPosition && wasHorizontal !== isHorizontal;
      setLinePoints((current) => {
        if (!changesDirection) return [...current, point];
        return [
          ...current.slice(0, -1),
          { x: lastPosition.col + 0.5, y: lastPosition.row + 0.5 },
          point,
        ];
      });
    },
    [finalNumber, isDrawing, level, path],
  );

  const stop = useCallback(() => setIsDrawing(false), []);
  const reset = useCallback(() => {
    setPath([]);
    setLinePoints([]);
    setIsDrawing(false);
  }, []);

  const visited = useMemo(() => new Set(path.map(cellKey)), [path]);
  const solved = isSolved(level, path);

  useEffect(() => {
    if (solved) setIsDrawing(false);
  }, [solved]);

  return { path, linePoints, visited, isDrawing, solved, start, enter, stop, reset };
};
