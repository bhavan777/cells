import type { Level, Position } from "./types";

export const samePosition = (a: Position, b: Position) =>
  a.row === b.row && a.col === b.col;

export const isAdjacent = (a: Position, b: Position) =>
  Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;

export const cellKey = ({ row, col }: Position) => `${row}:${col}`;

export const numberAt = (level: Level, position: Position) =>
  level.numberedCells.find((cell) => samePosition(cell, position))?.number;

export const canEnter = (
  level: Level,
  path: Position[],
  next: Position,
) => {
  const previous = path[path.length - 1];
  if (!previous || !isAdjacent(previous, next)) return false;
  if (path.some((position) => samePosition(position, next))) return false;
  if (!samePosition(level.solution[path.length], next)) return false;

  const number = numberAt(level, next);
  if (number === undefined) return true;

  const expected = path.reduce((highest, position) => {
    const visitedNumber = numberAt(level, position) ?? 0;
    return Math.max(highest, visitedNumber);
  }, 1);

  return number === expected + 1;
};

export const isSolved = (level: Level, path: Position[]) => {
  if (path.length !== level.size * level.size) return false;
  return level.numberedCells.every((cell, index) => {
    const pathIndex = path.findIndex((position) => samePosition(position, cell));
    const previousPathIndex = index === 0
      ? -1
      : path.findIndex((position) => samePosition(position, level.numberedCells[index - 1]));
    return pathIndex >= 0 && pathIndex > previousPathIndex;
  });
};
