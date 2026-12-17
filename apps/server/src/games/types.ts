/**
 * Contrato de um engine SERVIDOR-AUTORITATIVO (informação oculta, aleatoriedade ou jogadas
 * simultâneas): Truco, Batalha Naval, Gamão, Lobisomem...
 * O estado completo vive apenas no servidor; cada jogador recebe `view(state, playerId)`.
 *
 * Engines devem ser funções puras (sem I/O). Toda aleatoriedade vem do `rng` recebido,
 * o que permite testes determinísticos.
 */
export type Rng = () => number;

export interface GameResult {
  /** Vencedores (duplas: os dois). Vazio = empate. */
  winners: string[];
}

export interface HiddenGameEngine<S = unknown, A = unknown, V = unknown> {
  init(playerIds: string[], variant: string, rng: Rng): S;
  /** Valida e converte a ação crua vinda do HTTP. Lança GameRuleError se inválida. */
  parseAction(raw: unknown): A;
  /** Aplica a ação e devolve o NOVO estado (não mutar o recebido). Lança GameRuleError. */
  act(state: S, playerId: string, action: A, rng: Rng): S;
  /** Visão filtrada para um jogador — NUNCA incluir informação oculta de outro jogador. */
  view(state: S, playerId: string): V;
  /** Quem pode agir agora (vários em jogadas simultâneas; vazio quando terminado). */
  activePlayers(state: S): string[];
  /** undefined = em andamento. */
  result(state: S): GameResult | undefined;
  /**
   * Ações legais (ou uma amostra representativa) — usado em testes de "partida aleatória",
   * dicas de UI e futuros bots.
   */
  legalActions(state: S, playerId: string, rng: Rng): A[];
  /**
   * Tempo estourado para `playerIds`. Devolva um estado que avance o jogo (jogada automática,
   * eliminação...). Se ausente, a sala termina com os demais jogadores vencendo.
   */
  onTimeout?(state: S, playerIds: string[], rng: Rng): S;
  /** Pode falar no chat agora? (ex.: eliminados no Lobisomem). Padrão: sim. */
  canChat?(state: S, playerId: string): boolean;
}

export class GameRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GameRuleError';
  }
}

export function rule(condition: unknown, message: string): asserts condition {
  if (!condition) throw new GameRuleError(message);
}

/** Fisher–Yates com RNG injetável. */
export function shuffle<T>(items: readonly T[], rng: Rng = secureRandom): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

export function secureRandom(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return (buf[0] as number) / 2 ** 32;
}

export const rollDie = (rng: Rng, sides = 6) => 1 + Math.floor(rng() * sides);

export function pick<T>(items: readonly T[], rng: Rng): T {
  if (!items.length) throw new Error('pick em lista vazia');
  return items[Math.floor(rng() * items.length)] as T;
}

/* ------------------------------------------------------------------ helpers de parse */

export function asObject(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new GameRuleError('Ação inválida');
  return raw as Record<string, unknown>;
}

export function asInt(v: unknown, name: string, min = -Infinity, max = Infinity): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max)
    throw new GameRuleError(`${name} inválido`);
  return v;
}

export function asIntArray(v: unknown, name: string, maxLen = 60): number[] {
  if (!Array.isArray(v) || v.length > maxLen) throw new GameRuleError(`${name} inválido`);
  return v.map((x, i) => asInt(x, `${name}[${i}]`));
}

export function asString(v: unknown, name: string, maxLen = 200): string {
  if (typeof v !== 'string' || v.length > maxLen) throw new GameRuleError(`${name} inválido`);
  return v;
}

export function asEnum<T extends string>(v: unknown, values: readonly T[], name: string): T {
  if (typeof v !== 'string' || !values.includes(v as T)) throw new GameRuleError(`${name} inválido`);
  return v as T;
}

/* ------------------------------------------------------------------ turnos */

export function nextSeat(players: readonly string[], current: string, step = 1): string {
  const i = players.indexOf(current);
  const n = players.length;
  return players[(((i + step) % n) + n) % n] as string;
}

/** Duplas por assento: 0 e 2 contra 1 e 3 (com 2 jogadores, cada um é sua "dupla"). */
export function teamOf(players: readonly string[], playerId: string): number {
  const i = players.indexOf(playerId);
  return players.length === 4 ? i % 2 : i;
}

export function teamMembers(players: readonly string[], team: number): string[] {
  return players.filter((p) => teamOf(players, p) === team);
}

/** Mantém só as últimas N linhas do log. */
export function pushLog(log: readonly string[], ...lines: string[]): string[] {
  return [...log, ...lines].slice(-40);
}
