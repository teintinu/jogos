import type { GameId } from '@jogos/shared';
import { type LazyExoticComponent, lazy } from 'react';
import type { GameModule } from './types';

type Loader = () => Promise<{ default: GameModule }>;

/**
 * Catálogo de módulos de jogo com code splitting.
 * Cada import() vira um chunk separado: o core só baixa o jogo quando ele é aberto.
 */
const loaders: Record<GameId, () => Promise<{ default: GameModule }>> = {
  tictactoe: () => import('./tictactoe'),
  connect4: () => import('./connect4'),
  checkers: () => import('./checkers'),
  reversi: () => import('./reversi'),
  gomoku: () => import('./gomoku'),
  morris: () => import('./morris'),
  go: () => import('./go'),
  dots: () => import('./dots'),
  battleship: () => import('./battleship'),
  ranks: () => import('./ranks'),
  chess: () => import('./chess'),
  backgammon: () => import('./backgammon'),
  ludo: () => import('./ludo'),
  truco: () => import('./truco'),
  buraco: () => import('./buraco'),
  tranca: () => import('./tranca'),
  hearts: () => import('./hearts'),
  sueca: () => import('./sueca'),
  bisca: () => import('./bisca'),
  escopa: () => import('./escopa'),
  fourcolors: () => import('./fourcolors'),
  maumau: () => import('./maumau'),
  burro: () => import('./burro'),
  pife: () => import('./pife'),
  poker: () => import('./poker'),
  rps: () => import('./rps'),
  wordduel: () => import('./wordduel'),
  stop: () => import('./stop'),
  werewolf: () => import('./werewolf'),
  spy: () => import('./spy'),
  arrows: () => import('./arrows'),
  rings: () => import('./rings'),
  lights: () => import('./lights'),
  jugs: () => import('./jugs'),
  differences: () => import('./differences'),
  simon: () => import('./simon'),
  blocks: () => import('./blocks'),
  mirror: () => import('./mirror'),
};

export const GameCatalog: Partial<Record<GameId, LazyExoticComponent<GameModule>>> =
  Object.fromEntries(Object.entries(loaders).map(([id, load]) => [id, lazy(load as Loader)]));

/** Pré-carrega o chunk (ex.: ao criar a sala na Loja) para abrir o jogo sem espera. */
export function preloadGame(id: GameId) {
  void (loaders as Partial<Record<GameId, Loader>>)[id]?.();
}
