/** Tipos de ação/visão: Batalha Naval, Pedra-Papel-Tesoura, Palavra Secreta e Stop. */

/* ------------------------------------------------------------------ Batalha Naval */

export const BS_SIZE = 10;
export const BS_FLEET = [5, 4, 3, 3, 2] as const;
export const BS_SHIP_NAMES: Record<number, string> = {
  5: 'Porta-aviões',
  4: 'Encouraçado',
  3: 'Cruzador',
  2: 'Destróier',
};

export interface ShipPlacement {
  row: number;
  col: number;
  len: number;
  dir: 'h' | 'v';
}

export type BattleshipAction =
  | { type: 'place'; ships: ShipPlacement[] }
  | { type: 'random' }
  | { type: 'fire'; cells: number[] };

export type ShotMark = 'miss' | 'hit' | 'sunk';

export interface BattleshipView {
  phase: 'setup' | 'battle' | 'over';
  me: string;
  opponent: string;
  ready: Record<string, boolean>;
  /** minha frota (índices das casas por navio) */
  myShips: { cells: number[]; sunk: boolean }[];
  /** tiros recebidos: casa → resultado */
  incoming: Record<number, ShotMark>;
  /** meus tiros: casa → resultado */
  outgoing: Record<number, ShotMark>;
  /** tamanhos dos navios inimigos já afundados */
  enemySunk: number[];
  shotsThisTurn: number;
  turn: string | null;
  winnerId: string | null;
  lastShots: { by: string; cells: number[] } | null;
}

/* ------------------------------------------------------------------ Pedra, papel e tesoura */

export const RPS_CHOICES = ['pedra', 'papel', 'tesoura', 'lagarto', 'spock'] as const;
export type RpsChoice = (typeof RPS_CHOICES)[number];
export type RpsAction = { type: 'choose'; choice: RpsChoice };

export interface RpsRound {
  choices: Record<string, RpsChoice>;
  winner: string | null;
}

export interface RpsView {
  me: string;
  options: RpsChoice[];
  target: number;
  score: Record<string, number>;
  myChoice: RpsChoice | null;
  /** quem já escolheu nesta rodada (sem revelar a escolha) */
  chosen: Record<string, boolean>;
  rounds: RpsRound[];
  winnerId: string | null;
}

/* ------------------------------------------------------------------ Palavra Secreta */

export const WORD_LEN = 5;
export const MAX_GUESSES = 6;
export type LetterMark = 'correct' | 'present' | 'absent';
export type WordAction = { type: 'guess'; word: string };

export interface WordGuess {
  word: string;
  marks: LetterMark[];
}

export interface WordDuelView {
  me: string;
  round: number;
  totalRounds: number;
  myGuesses: WordGuess[];
  /** dos outros: só as cores, nunca as letras */
  othersMarks: Record<string, LetterMark[][]>;
  done: Record<string, boolean>;
  solved: Record<string, boolean>;
  score: Record<string, number>;
  /** palavras das rodadas encerradas */
  revealed: string[];
  over: boolean;
}

/* ------------------------------------------------------------------ Stop */

export const STOP_CATEGORIES = [
  'Nome',
  'Lugar (cidade, estado, país)',
  'Animal',
  'Fruta, legume ou comida',
  'Objeto',
  'Profissão',
  'Cor',
  'Marca',
] as const;

export type StopAction =
  | { type: 'submit'; answers: string[] }
  | { type: 'review'; invalid: { player: string; category: number }[] };

export interface StopView {
  me: string;
  phase: 'answering' | 'review' | 'over';
  round: number;
  totalRounds: number;
  letter: string;
  categories: string[];
  submitted: Record<string, boolean>;
  reviewed: Record<string, boolean>;
  /** visível a partir da revisão: respostas de todos na rodada atual */
  answers: Record<string, string[]> | null;
  myAnswers: string[] | null;
  /** pontuação por jogador × categoria da última rodada pontuada */
  lastRound: { letter: string; points: Record<string, number[]>; answers: Record<string, string[]> } | null;
  score: Record<string, number>;
}
