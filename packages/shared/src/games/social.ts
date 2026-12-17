/** Tipos de ação/visão: Lobisomem e Espião. */

/* ------------------------------------------------------------------ Lobisomem */

export type WerewolfRole = 'lobisomem' | 'aldeao' | 'vidente' | 'medico';

export const WEREWOLF_ROLE_NAME: Record<WerewolfRole, string> = {
  lobisomem: 'Lobisomem 🐺',
  aldeao: 'Aldeão 🧑‍🌾',
  vidente: 'Vidente 🔮',
  medico: 'Médico 🩺',
};

export type WerewolfAction =
  /** noite: lobisomem escolhe vítima, vidente investiga, médico protege */
  | { type: 'night'; target: string }
  /** dia: voto para linchar (null = ninguém) */
  | { type: 'vote'; target: string | null };

export interface WerewolfView {
  me: string;
  myRole: WerewolfRole;
  alive: string[];
  /** papéis revelados (mortos) */
  revealed: Record<string, WerewolfRole>;
  /** só para lobisomens: quem são os companheiros */
  pack: string[];
  /** só para lobisomens: votos da matilha nesta noite */
  packVotes: Record<string, string>;
  phase: 'night' | 'day' | 'over';
  day: number;
  /** já agi nesta fase */
  acted: boolean;
  /** quem já votou de dia (sem revelar em quem) */
  voted: Record<string, boolean>;
  /** visões da vidente */
  seerResults: { target: string; wolf: boolean }[];
  lastNight: { killed: string | null; saved: boolean } | null;
  lastDay: { lynched: string | null; votes: Record<string, string | null> } | null;
  winner: 'aldeia' | 'lobisomens' | null;
  log: string[];
}

/* ------------------------------------------------------------------ Espião */

export const SPY_LOCATIONS = [
  'Praia',
  'Hospital',
  'Escola',
  'Banco',
  'Restaurante',
  'Supermercado',
  'Aeroporto',
  'Estação de trem',
  'Navio pirata',
  'Estação espacial',
  'Circo',
  'Cinema',
  'Hotel',
  'Delegacia',
  'Universidade',
  'Base militar',
  'Submarino',
  'Zoológico',
  'Estádio de futebol',
  'Festa junina',
  'Padaria',
  'Academia',
  'Parque de diversões',
  'Biblioteca',
  'Fazenda',
  'Museu',
] as const;

export type SpyAction = { type: 'vote'; target: string | null } | { type: 'guess'; location: string };

export interface SpyView {
  me: string;
  round: number;
  totalRounds: number;
  isSpy: boolean;
  /** null para o espião */
  location: string | null;
  locations: readonly string[];
  voted: Record<string, boolean>;
  myVote: string | null | undefined;
  scores: Record<string, number>;
  history: { location: string; spy: string; winner: 'espiao' | 'locais'; how: string }[];
  over: boolean;
}
