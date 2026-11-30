export type Difficulty = "easy" | "medium" | "hard";

export type Position = {
  row: number;
  col: number;
};

export type DrawPoint = {
  x: number;
  y: number;
};

export type NumberedCell = Position & {
  number: number;
};

export type Level = {
  id: string;
  difficulty: Difficulty;
  size: number;
  numberedCells: NumberedCell[];
  solution: Position[];
};
