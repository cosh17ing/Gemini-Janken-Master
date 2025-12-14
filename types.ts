export enum JankenMove {
  ROCK = 'ROCK',
  PAPER = 'PAPER',
  SCISSORS = 'SCISSORS',
  UNKNOWN = 'UNKNOWN'
}

export enum GameResult {
  WIN = 'WIN',
  LOSE = 'LOSE',
  DRAW = 'DRAW',
  PENDING = 'PENDING'
}

export interface GameState {
  score: number;
  playerMove: JankenMove | null;
  aiMove: JankenMove | null;
  result: GameResult;
  history: GameResult[];
  isProcessing: boolean;
  commentary: string;
}

export interface AnalysisResult {
  move: JankenMove;
  description: string;
}
