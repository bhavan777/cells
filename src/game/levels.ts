import type { Difficulty, Level, Position } from "./types";

const makeHamiltonianPath = (size: number, seed: number): Position[] | null => {
  let randomState = seed;
  const random = () => {
    randomState = (randomState * 1664525 + 1013904223) >>> 0;
    return randomState / 4294967296;
  };
  const visited = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const path: Position[] = [];
  let attempts = 0;
  const directions = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  const validNeighbors = (position: Position) => directions
    .map(([row, col]) => ({ row: position.row + row, col: position.col + col }))
    .filter((next) => next.row >= 0 && next.row < size && next.col >= 0 && next.col < size && !visited[next.row][next.col]);
  const search = (position: Position): boolean => {
    attempts += 1;
    if (attempts > 500000) return false;
    if (path.length === size * size) return true;

    const candidates = validNeighbors(position).map((next) => ({
      next,
      degree: validNeighbors(next).length,
      noise: random(),
    })).sort((a, b) => a.degree - b.degree || a.noise - b.noise);

    for (const { next } of candidates) {
      visited[next.row][next.col] = true;
      path.push(next);
      if (search(next)) return true;
      path.pop();
      visited[next.row][next.col] = false;
    }
    return false;
  };

  const start = { row: Math.floor(random() * size), col: Math.floor(random() * size) };
  visited[start.row][start.col] = true;
  path.push(start);
  return search(start) ? path : null;
};

const pathComplexity = (path: Position[]): number => {
  let turns = 0;
  for (let index = 2; index < path.length; index += 1) {
    const beforePrevious = path[index - 2];
    const previous = path[index - 1];
    const point = path[index];
    const previousDirection = {
      row: previous.row - beforePrevious.row,
      col: previous.col - beforePrevious.col,
    };
    const direction = {
      row: point.row - previous.row,
      col: point.col - previous.col,
    };
    if (direction.row !== previousDirection.row || direction.col !== previousDirection.col) turns += 1;
  }
  return turns;
};

const makeSolutionPath = (size: number, gameNumber: number): Position[] => {
  const minimumTurns = Math.max(8, Math.floor(size * size * 0.22));
  let bestPath: Position[] | null = null;
  let bestComplexity = -1;

  for (let attempt = 0; attempt < 12; attempt += 1) {
    const candidate = makeHamiltonianPath(size, 7919 + size * 97 + gameNumber * 1009 + attempt * 791);
    if (!candidate) continue;
    const complexity = pathComplexity(candidate);
    if (complexity > bestComplexity) {
      bestPath = candidate;
      bestComplexity = complexity;
    }
    if (complexity >= minimumTurns) return candidate;
  }

  if (bestPath && bestComplexity >= minimumTurns) return bestPath;
  throw new Error(`Unable to generate a complex ${size}x${size} level`);
};

const makeLevel = (difficulty: Difficulty, size: number, gameNumber: number): Level => {
  const solution = makeSolutionPath(size, gameNumber);
  const numberedCellCount = difficulty === "easy"
    ? size
    : difficulty === "medium"
      ? Math.ceil(size * 1.5)
      : size * 2;
  const checkpointIndexes = Array.from({ length: numberedCellCount }, (_, index) =>
    Math.round((index * (solution.length - 1)) / (numberedCellCount - 1)),
  );

  return {
    id: `${difficulty}-${gameNumber + 1}`,
    difficulty,
    size,
    solution,
    numberedCells: checkpointIndexes.map((pathIndex, number) => ({
      ...solution[pathIndex],
      number: number + 1,
    })),
  };
};

const makeLevelSet = (difficulty: Difficulty, size: number): Level[] =>
  Array.from({ length: 5 }, (_, gameNumber) => makeLevel(difficulty, size, gameNumber));

export const levels: Record<Difficulty, Level[]> = {
  easy: makeLevelSet("easy", 5),
  medium: makeLevelSet("medium", 7),
  hard: makeLevelSet("hard", 9),
};
