import type { GameId } from '@jogos/shared';
import { arrowsEngine } from './arrows/engine.ts';
import { backgammonEngine } from './backgammon/engine.ts';
import { battleshipEngine } from './battleship/engine.ts';
import { biscaEngine } from './bisca/engine.ts';
import { blocksEngine } from './blocks/engine.ts';
import { buracoEngine } from './buraco/engine.ts';
import { burroEngine } from './burro/engine.ts';
import { differencesEngine } from './differences/engine.ts';
import { escopaEngine } from './escopa/engine.ts';
import { fourColorsEngine } from './fourcolors/engine.ts';
import { heartsEngine } from './hearts/engine.ts';
import { jugsEngine } from './jugs/engine.ts';
import { lightsEngine } from './lights/engine.ts';
import { ludoEngine } from './ludo/engine.ts';
import { mauMauEngine } from './maumau/engine.ts';
import { mirrorEngine } from './mirror/engine.ts';
import { pifeEngine } from './pife/engine.ts';
import { ranksEngine } from './ranks/engine.ts';
import { ringsEngine } from './rings/engine.ts';
import { rpsEngine } from './rps/engine.ts';
import { simonEngine } from './simon/engine.ts';
import { spyEngine } from './spy/engine.ts';
import { stopEngine } from './stop/engine.ts';
import { suecaEngine } from './sueca/engine.ts';
import { trancaEngine } from './tranca/engine.ts';
import { trucoEngine } from './truco/engine.ts';
import type { HiddenGameEngine } from './types.ts';
import { werewolfEngine } from './werewolf/engine.ts';
import { wordDuelEngine } from './wordduel/engine.ts';

/**
 * Engines server-side (informação oculta, aleatoriedade ou jogadas simultâneas).
 * Jogos de informação perfeita NÃO têm engine aqui: o servidor é só uma fila de mensagens.
 */
export const HIDDEN_ENGINES: Partial<Record<GameId, HiddenGameEngine>> = {
  truco: trucoEngine as HiddenGameEngine,
  battleship: battleshipEngine as HiddenGameEngine,
  rps: rpsEngine as HiddenGameEngine,
  wordduel: wordDuelEngine as HiddenGameEngine,
  stop: stopEngine as HiddenGameEngine,
  hearts: heartsEngine as HiddenGameEngine,
  sueca: suecaEngine as HiddenGameEngine,
  bisca: biscaEngine as HiddenGameEngine,
  escopa: escopaEngine as HiddenGameEngine,
  fourcolors: fourColorsEngine as HiddenGameEngine,
  maumau: mauMauEngine as HiddenGameEngine,
  burro: burroEngine as HiddenGameEngine,
  pife: pifeEngine as HiddenGameEngine,
  buraco: buracoEngine as HiddenGameEngine,
  tranca: trancaEngine as HiddenGameEngine,
  backgammon: backgammonEngine as HiddenGameEngine,
  ludo: ludoEngine as HiddenGameEngine,
  ranks: ranksEngine as HiddenGameEngine,
  werewolf: werewolfEngine as HiddenGameEngine,
  spy: spyEngine as HiddenGameEngine,
  arrows: arrowsEngine as HiddenGameEngine,
  rings: ringsEngine as HiddenGameEngine,
  lights: lightsEngine as HiddenGameEngine,
  jugs: jugsEngine as HiddenGameEngine,
  differences: differencesEngine as HiddenGameEngine,
  simon: simonEngine as HiddenGameEngine,
  blocks: blocksEngine as HiddenGameEngine,
  mirror: mirrorEngine as HiddenGameEngine,
};

export function getHiddenEngine(gameId: GameId): HiddenGameEngine | undefined {
  return HIDDEN_ENGINES[gameId];
}
