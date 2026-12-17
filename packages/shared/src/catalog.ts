import type { GameId, GameKind, SyncMode } from './types.ts';

export interface GameVariant {
  id: string;
  name: string;
  description?: string;
}

export type GameCategory = 'tabuleiro' | 'cartas' | 'dados' | 'palavras' | 'social' | 'puzzle';

export const CATEGORY_LABEL: Record<GameCategory, string> = {
  tabuleiro: 'Tabuleiro',
  cartas: 'Cartas',
  dados: 'Dados & corrida',
  palavras: 'Palavras & rapidez',
  social: 'Dedução social',
  puzzle: 'Puzzles',
};

export interface GameCatalogEntry {
  id: GameId;
  name: string;
  description: string;
  emoji: string;
  kind: GameKind;
  category: GameCategory;
  minPlayers: number;
  maxPlayers: number;
  /** Valores permitidos de lugares quando não é um intervalo contínuo (ex.: 2 ou 4). */
  seatOptions?: number[];
  modes: SyncMode[];
  variants: GameVariant[];
  /** Duplas: jogadores 1+3 contra 2+4. */
  teams?: boolean;
  /** Chat em destaque (jogos de conversa/dedução). */
  chat?: boolean;
  /** false = aparece na Loja como "Em breve" e não permite criar sala. */
  available: boolean;
  /** Tempo limite por jogada sugerido ao criar a sala (padrão: primeira opção do modo). */
  defaultTimeoutSec?: number;
}

/** Opções de limite de tempo por jogada (rótulo curto; a UI mostra "Limite de tempo por jogada"). */
export const TURN_TIMEOUT_OPTIONS: Record<SyncMode, { label: string; seconds: number }[]> = {
  sync: [
    { label: '30 s', seconds: 30 },
    { label: '1 min', seconds: 60 },
    { label: '5 min', seconds: 300 },
  ],
  async: [
    { label: '24 h', seconds: 24 * 3600 },
    { label: '48 h', seconds: 48 * 3600 },
    { label: '7 dias', seconds: 7 * 24 * 3600 },
  ],
};

const BOTH: SyncMode[] = ['sync', 'async'];
const SYNC: SyncMode[] = ['sync'];

/**
 * Catálogo estático da Loja. Para adicionar um jogo:
 *  1. adicione o GameId em types.ts
 *  2. adicione a entrada aqui
 *  3. crie apps/web/src/games/<id>/ e registre o import dinâmico em apps/web/src/games/registry.ts
 *  4. se kind = 'hidden-info', crie o engine em apps/server/src/games/<id>/ e registre em apps/server/src/games/registry.ts
 */
export const GAME_CATALOG: GameCatalogEntry[] = [
  /* ------------------------------------------------------------ tabuleiro */
  {
    id: 'tictactoe',
    name: 'Jogo da Velha',
    description: 'O clássico 3×3. Alinhe três símbolos para vencer.',
    emoji: '❌',
    kind: 'perfect-info',
    category: 'tabuleiro',
    minPlayers: 2,
    maxPlayers: 2,
    modes: BOTH,
    variants: [
      { id: 'classic', name: 'Clássico', description: 'X sempre começa.' },
      { id: 'misere', name: 'Misère', description: 'Quem alinhar três PERDE.' },
    ],
    available: true,
  },
  {
    id: 'connect4',
    name: 'Lig 4',
    description: 'Solte fichas nas colunas e conecte quatro em linha.',
    emoji: '🔴',
    kind: 'perfect-info',
    category: 'tabuleiro',
    minPlayers: 2,
    maxPlayers: 2,
    modes: BOTH,
    variants: [
      { id: 'classic', name: 'Clássico 7×6' },
      { id: 'large', name: 'Grande 9×7', description: 'Mais espaço, partidas mais longas.' },
    ],
    available: true,
  },
  {
    id: 'checkers',
    name: 'Damas',
    description: 'Damas com captura obrigatória pela lei da maioria e dama voadora.',
    emoji: '⚫',
    kind: 'perfect-info',
    category: 'tabuleiro',
    minPlayers: 2,
    maxPlayers: 2,
    modes: BOTH,
    variants: [
      { id: 'brasileira', name: 'Brasileira 8×8' },
      { id: 'internacional', name: 'Internacional 10×10' },
    ],
    available: true,
  },
  {
    id: 'reversi',
    name: 'Reversi',
    description: 'Cerque as peças do oponente para virá-las. Termina com mais peças.',
    emoji: '⚪',
    kind: 'perfect-info',
    category: 'tabuleiro',
    minPlayers: 2,
    maxPlayers: 2,
    modes: BOTH,
    variants: [{ id: 'classic', name: 'Clássico 8×8' }],
    available: true,
  },
  {
    id: 'gomoku',
    name: 'Gomoku',
    description: 'Cinco em linha num tabuleiro 15×15.',
    emoji: '⭕',
    kind: 'perfect-info',
    category: 'tabuleiro',
    minPlayers: 2,
    maxPlayers: 2,
    modes: BOTH,
    variants: [
      { id: 'livre', name: 'Livre', description: 'Cinco ou mais em linha vencem.' },
      {
        id: 'exato',
        name: 'Exato',
        description: 'Somente exatamente cinco vence (seis não conta).',
      },
    ],
    available: true,
  },
  {
    id: 'morris',
    name: 'Trilha',
    description: 'Moinho de nove peças: forme trilhas e capture as peças do oponente.',
    emoji: '🔷',
    kind: 'perfect-info',
    category: 'tabuleiro',
    minPlayers: 2,
    maxPlayers: 2,
    modes: BOTH,
    variants: [{ id: 'nove', name: 'Nove peças', description: 'Com "voo" ao restarem 3 peças.' }],
    available: true,
  },
  {
    id: 'go',
    name: 'Go',
    description: 'Cerque território. Contagem por área com komi.',
    emoji: '⚪',
    kind: 'perfect-info',
    category: 'tabuleiro',
    minPlayers: 2,
    maxPlayers: 2,
    modes: BOTH,
    variants: [
      { id: '9', name: '9×9' },
      { id: '13', name: '13×13' },
      { id: '19', name: '19×19' },
    ],
    available: true,
  },
  {
    id: 'dots',
    name: 'Pontos e Caixinhas',
    description: 'Ligue pontos; quem fecha uma caixinha marca e joga de novo.',
    emoji: '🟦',
    kind: 'perfect-info',
    category: 'tabuleiro',
    minPlayers: 2,
    maxPlayers: 2,
    modes: BOTH,
    variants: [
      { id: '3', name: '3×3 caixas' },
      { id: '5', name: '5×5 caixas' },
      { id: '7', name: '7×7 caixas' },
    ],
    available: true,
  },
  {
    id: 'battleship',
    name: 'Batalha Naval',
    description: 'Posicione a frota e afunde a do oponente. Navios ocultos no servidor.',
    emoji: '🚢',
    kind: 'hidden-info',
    category: 'tabuleiro',
    minPlayers: 2,
    maxPlayers: 2,
    modes: BOTH,
    variants: [
      { id: 'classica', name: 'Clássica', description: 'Uma tentativa por vez.' },
      { id: 'salva', name: 'Salva', description: 'Um tiro por navio ainda à tona.' },
    ],
    available: true,
  },
  {
    id: 'ranks',
    name: 'Patentes',
    description: 'Exército oculto: capture a bandeira inimiga. Patentes reveladas só no combate.',
    emoji: '🎖️',
    kind: 'hidden-info',
    category: 'tabuleiro',
    minPlayers: 2,
    maxPlayers: 2,
    modes: BOTH,
    variants: [{ id: 'rapido', name: 'Rápido 8×8', description: '20 peças por lado.' }],
    available: true,
  },
  {
    id: 'chess',
    name: 'Xadrez',
    description: 'Xadrez completo — e a variante Caracol, com um caracol imortal caçando os reis.',
    emoji: '♟️',
    kind: 'perfect-info',
    category: 'tabuleiro',
    minPlayers: 2,
    maxPlayers: 2,
    modes: BOTH,
    variants: [
      { id: 'standard', name: 'Padrão', description: 'Regras FIDE.' },
      {
        id: 'snail',
        name: 'Caracol (Immortal Snail)',
        description:
          'Após cada lance, um caracol imortal anda 1 casa atrás do rei de quem jogou. Se pisar no rei, esse jogador perde.',
      },
    ],
    available: true,
  },

  /* ------------------------------------------------------------ dados */
  {
    id: 'backgammon',
    name: 'Gamão',
    description: 'Corrida de 15 peças com dados sorteados pelo servidor.',
    emoji: '🎲',
    kind: 'hidden-info',
    category: 'dados',
    minPlayers: 2,
    maxPlayers: 2,
    modes: BOTH,
    variants: [{ id: 'classico', name: 'Clássico', description: 'Sem cubo de dobra.' }],
    available: true,
  },
  {
    id: 'ludo',
    name: 'Ludo',
    description: 'Leve seus 4 peões até a casa. Dado honesto do servidor.',
    emoji: '🟡',
    kind: 'hidden-info',
    category: 'dados',
    minPlayers: 2,
    maxPlayers: 4,
    modes: BOTH,
    variants: [
      { id: 'classico', name: 'Clássico', description: 'Sai com 6; tirou 6 joga de novo.' },
      { id: 'rapido', name: 'Rápido', description: 'Sai com 1 ou 6.' },
    ],
    available: true,
  },

  /* ------------------------------------------------------------ cartas */
  {
    id: 'truco',
    name: 'Truco Paulista',
    description: 'Truco 1×1 com vira e manilhas. Cartas ocultas ficam só no servidor.',
    emoji: '🃏',
    kind: 'hidden-info',
    category: 'cartas',
    minPlayers: 2,
    maxPlayers: 2,
    modes: BOTH,
    variants: [{ id: 'paulista', name: 'Paulista (vira)', description: 'Manilhas pela vira.' }],
    available: true,
  },
  {
    id: 'buraco',
    name: 'Buraco',
    description: 'Forme jogos e canastras, pegue o morto. Individual ou em duplas.',
    emoji: '🂡',
    kind: 'hidden-info',
    category: 'cartas',
    minPlayers: 2,
    maxPlayers: 4,
    seatOptions: [2, 4],
    teams: true,
    modes: BOTH,
    variants: [
      { id: 'fechado', name: 'Fechado', description: 'Só compra o lixo inteiro se usar o topo.' },
      { id: 'aberto', name: 'Aberto', description: 'Pode comprar o lixo inteiro livremente.' },
    ],
    available: true,
  },
  {
    id: 'tranca',
    name: 'Tranca',
    description: 'Parente do Buraco: 3 pretos trancam o lixo e 3 vermelhos valem bônus.',
    emoji: '🂱',
    kind: 'hidden-info',
    category: 'cartas',
    minPlayers: 2,
    maxPlayers: 4,
    seatOptions: [2, 4],
    teams: true,
    modes: BOTH,
    variants: [{ id: 'classica', name: 'Clássica' }],
    available: true,
  },
  {
    id: 'hearts',
    name: 'Copas',
    description: 'Evite copas e a dama de espadas — ou tente "dar o tiro na lua".',
    emoji: '♥️',
    kind: 'hidden-info',
    category: 'cartas',
    minPlayers: 4,
    maxPlayers: 4,
    modes: BOTH,
    variants: [
      { id: '100', name: 'Até 100 pontos' },
      { id: '50', name: 'Até 50 pontos' },
    ],
    available: true,
  },
  {
    id: 'sueca',
    name: 'Sueca',
    description: 'Vazas em duplas com trunfo. Faça mais de 60 pontos.',
    emoji: '♠️',
    kind: 'hidden-info',
    category: 'cartas',
    minPlayers: 4,
    maxPlayers: 4,
    teams: true,
    modes: BOTH,
    variants: [{ id: '4', name: 'Até 4 vitórias' }],
    available: true,
  },
  {
    id: 'bisca',
    name: 'Bisca',
    description: 'Vazas com trunfo e compra do monte. 2 jogadores ou duplas.',
    emoji: '♣️',
    kind: 'hidden-info',
    category: 'cartas',
    minPlayers: 2,
    maxPlayers: 4,
    seatOptions: [2, 4],
    teams: true,
    modes: BOTH,
    variants: [{ id: '3', name: 'Bisca de 3 cartas' }],
    available: true,
  },
  {
    id: 'escopa',
    name: 'Escopa',
    description: 'Some 15 com a mesa para capturar cartas. Varrer a mesa vale ponto.',
    emoji: '🧹',
    kind: 'hidden-info',
    category: 'cartas',
    minPlayers: 2,
    maxPlayers: 4,
    seatOptions: [2, 4],
    teams: true,
    modes: BOTH,
    variants: [
      { id: '21', name: 'Até 21 pontos' },
      { id: '11', name: 'Até 11 pontos' },
    ],
    available: true,
  },
  {
    id: 'fourcolors',
    name: 'Quatro Cores',
    description: 'Descarte por cor ou número, com cartas de ação. Grite "Última!".',
    emoji: '🌈',
    kind: 'hidden-info',
    category: 'cartas',
    minPlayers: 2,
    maxPlayers: 6,
    modes: BOTH,
    variants: [
      { id: 'classico', name: 'Clássico' },
      { id: 'acumula', name: 'Acumula +2/+4', description: '+2 e +4 podem ser empilhados.' },
    ],
    available: true,
  },
  {
    id: 'maumau',
    name: 'Mau Mau',
    description: 'Descarte por naipe ou valor; 7 compra 2, 8 pula, J escolhe naipe.',
    emoji: '🎴',
    kind: 'hidden-info',
    category: 'cartas',
    minPlayers: 2,
    maxPlayers: 6,
    modes: BOTH,
    variants: [{ id: 'classico', name: 'Clássico' }],
    available: true,
  },
  {
    id: 'burro',
    name: 'Burro',
    description: 'Siga o naipe ou compre. Quem ficar com cartas por último é o burro!',
    emoji: '🫏',
    kind: 'hidden-info',
    category: 'cartas',
    minPlayers: 2,
    maxPlayers: 6,
    modes: BOTH,
    variants: [{ id: 'classico', name: 'Clássico' }],
    available: true,
  },
  {
    id: 'pife',
    name: 'Pife',
    description: 'Forme três jogos (trincas ou sequências) com 9 cartas e bata.',
    emoji: '🂮',
    kind: 'hidden-info',
    category: 'cartas',
    minPlayers: 2,
    maxPlayers: 6,
    modes: BOTH,
    variants: [{ id: 'classico', name: 'Clássico', description: 'Dois baralhos, sem coringa.' }],
    available: true,
  },
  {
    id: 'poker',
    name: "Poker Texas Hold'em",
    description: 'Hold’em heads-up. Cartas ocultas protegidas pelo servidor.',
    emoji: '♦️',
    kind: 'hidden-info',
    category: 'cartas',
    minPlayers: 2,
    maxPlayers: 6,
    modes: SYNC,
    variants: [{ id: 'no-limit', name: 'No-Limit' }],
    available: false,
  },

  /* ------------------------------------------------------------ palavras & rapidez */
  {
    id: 'rps',
    name: 'Pedra, Papel e Tesoura',
    description: 'Jogadas simultâneas e secretas — ninguém vê a escolha do outro antes.',
    emoji: '✊',
    kind: 'hidden-info',
    category: 'palavras',
    minPlayers: 2,
    maxPlayers: 2,
    modes: BOTH,
    variants: [
      { id: '3', name: 'Melhor de 3' },
      { id: '5', name: 'Melhor de 5' },
      { id: 'lagarto', name: 'Com lagarto e Spock', description: 'Melhor de 5, 5 opções.' },
    ],
    available: true,
  },
  {
    id: 'wordduel',
    name: 'Palavra Secreta',
    description: 'Duelo: os dois tentam adivinhar a mesma palavra de 5 letras.',
    emoji: '🔤',
    kind: 'hidden-info',
    category: 'palavras',
    minPlayers: 2,
    maxPlayers: 4,
    modes: BOTH,
    variants: [
      { id: '1', name: '1 palavra' },
      { id: '3', name: 'Melhor de 3 palavras' },
    ],
    available: true,
  },
  {
    id: 'stop',
    name: 'Stop (Adedonha)',
    description: 'Uma letra, várias categorias. Respostas únicas valem mais.',
    emoji: '✋',
    kind: 'hidden-info',
    category: 'palavras',
    minPlayers: 2,
    maxPlayers: 8,
    modes: BOTH,
    chat: true,
    variants: [
      { id: '3', name: '3 rodadas' },
      { id: '5', name: '5 rodadas' },
    ],
    available: true,
  },

  /* ------------------------------------------------------------ puzzles */
  {
    id: 'arrows',
    name: 'Setas Escapam',
    description:
      'Toque nas setas para fazê-las sair do tabuleiro. Só sai quem tem o caminho livre até a borda.',
    emoji: '➡️',
    kind: 'hidden-info',
    category: 'puzzle',
    minPlayers: 1,
    maxPlayers: 2,
    seatOptions: [1, 2],
    modes: SYNC,
    defaultTimeoutSec: 300,
    variants: [
      {
        id: 'classico',
        name: 'Clássico 5×5',
        description: 'Tabuleiro pequeno, ideal para começar.',
      },
      { id: 'desafio', name: 'Desafio 7×7', description: 'Mais setas e caminhos mais longos.' },
    ],
    available: true,
  },
  {
    id: 'rings',
    name: 'Números em Órbita',
    description:
      'Clique nos números de 1 a N na ordem certa. Cada anel gira em uma velocidade e direção diferentes.',
    emoji: '🎯',
    kind: 'hidden-info',
    category: 'puzzle',
    minPlayers: 1,
    maxPlayers: 2,
    seatOptions: [1, 2],
    modes: SYNC,
    defaultTimeoutSec: 300,
    variants: [
      { id: '30', name: '30 números', description: '3 anéis girando.' },
      { id: '50', name: '50 números', description: '4 anéis girando — mais difícil.' },
    ],
    available: true,
  },

  {
    id: 'lights',
    name: 'Caminho de Luz',
    description:
      'Toque nas casas para acender tudo: cada toque inverte a casa e as quatro vizinhas.',
    emoji: '💡',
    kind: 'hidden-info',
    category: 'puzzle',
    minPlayers: 1,
    maxPlayers: 2,
    seatOptions: [1, 2],
    modes: SYNC,
    defaultTimeoutSec: 300,
    variants: [
      { id: '5', name: '5×5', description: 'Tabuleiro pequeno.' },
      { id: '7', name: '7×7', description: 'Mais casas e mais combinações.' },
    ],
    available: true,
  },
  {
    id: 'jugs',
    name: 'Conta-Gotas',
    description:
      'Encha, esvazie e transfira entre duas jarras até chegar exatamente à medida-alvo.',
    emoji: '🧪',
    kind: 'hidden-info',
    category: 'puzzle',
    minPlayers: 1,
    maxPlayers: 2,
    seatOptions: [1, 2],
    modes: SYNC,
    defaultTimeoutSec: 300,
    variants: [
      { id: 'classico', name: 'Clássico 3 e 5', description: 'Chegue a 4 unidades.' },
      { id: 'desafio', name: 'Desafio 5 e 7', description: 'Chegue a 6 unidades.' },
    ],
    available: true,
  },
  {
    id: 'differences',
    name: 'Diferenças',
    description: 'Duas imagens quase iguais: ache todas as diferenças antes do adversário.',
    emoji: '🔍',
    kind: 'hidden-info',
    category: 'puzzle',
    minPlayers: 1,
    maxPlayers: 2,
    seatOptions: [1, 2],
    modes: SYNC,
    defaultTimeoutSec: 300,
    variants: [
      { id: '6', name: '6×6 (5 diferenças)' },
      { id: '8', name: '8×8 (8 diferenças)' },
    ],
    available: true,
  },
  {
    id: 'simon',
    name: 'Sequência de Cores',
    description: 'Memorize a sequência de cores que cresce a cada rodada e repita-a sem errar.',
    emoji: '🎨',
    kind: 'hidden-info',
    category: 'puzzle',
    minPlayers: 1,
    maxPlayers: 2,
    seatOptions: [1, 2],
    modes: SYNC,
    defaultTimeoutSec: 300,
    variants: [
      { id: '6', name: '6 rodadas' },
      { id: '10', name: '10 rodadas', description: 'Sequências mais longas.' },
    ],
    available: true,
  },

  {
    id: 'blocks',
    name: 'Torre de Blocos',
    description: 'Encaixe as peças que caem, complete linhas e chegue à meta antes do adversário.',
    emoji: '🧱',
    kind: 'hidden-info',
    category: 'puzzle',
    minPlayers: 1,
    maxPlayers: 2,
    seatOptions: [1, 2],
    modes: SYNC,
    defaultTimeoutSec: 300,
    variants: [
      { id: 'rapido', name: 'Rápido (2 linhas)' },
      { id: 'classico', name: 'Clássico (5 linhas)' },
    ],
    available: true,
  },
  {
    id: 'mirror',
    name: 'Espelho Quebrado',
    description:
      'Um jogador vê o padrão original e guia; o outro montador troca as peças até reconstruí-lo.',
    emoji: '🪞',
    kind: 'hidden-info',
    category: 'puzzle',
    minPlayers: 1,
    maxPlayers: 2,
    seatOptions: [1, 2],
    modes: SYNC,
    defaultTimeoutSec: 300,
    variants: [
      { id: '4', name: '4×4' },
      { id: '5', name: '5×5', description: 'Mais peças para combinar.' },
    ],
    available: true,
  },

  /* ------------------------------------------------------------ social */
  {
    id: 'werewolf',
    name: 'Lobisomem',
    description: 'Aldeões contra lobisomens. Converse de dia, sobreviva à noite.',
    emoji: '🐺',
    kind: 'hidden-info',
    category: 'social',
    minPlayers: 5,
    maxPlayers: 12,
    modes: BOTH,
    chat: true,
    variants: [
      { id: 'classico', name: 'Clássico', description: 'Lobisomens, vidente e médico.' },
      { id: 'simples', name: 'Simples', description: 'Só lobisomens e aldeões.' },
    ],
    available: true,
  },
  {
    id: 'spy',
    name: 'Espião',
    description: 'Todos conhecem o local, menos o espião. Pergunte, desconfie, vote.',
    emoji: '🕵️',
    kind: 'hidden-info',
    category: 'social',
    minPlayers: 3,
    maxPlayers: 8,
    modes: BOTH,
    chat: true,
    variants: [
      { id: '3', name: '3 rodadas' },
      { id: '1', name: '1 rodada' },
    ],
    available: true,
  },
];

export function getCatalogEntry(id: GameId): GameCatalogEntry {
  const entry = GAME_CATALOG.find((g) => g.id === id);
  if (!entry) throw new Error(`Jogo desconhecido: ${id}`);
  return entry;
}

export function isGameId(value: string): value is GameId {
  return GAME_CATALOG.some((g) => g.id === value);
}

/** Lugares válidos para um jogo (para o seletor da Loja e validação no servidor). */
export function seatChoices(game: GameCatalogEntry): number[] {
  if (game.seatOptions) return game.seatOptions;
  const out: number[] = [];
  for (let n = game.minPlayers; n <= game.maxPlayers; n++) out.push(n);
  return out;
}
