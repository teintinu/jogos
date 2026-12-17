import {
  type GameCatalogEntry,
  type RoomConfig,
  type SyncMode,
  seatChoices,
  TURN_TIMEOUT_OPTIONS,
} from '@jogos/shared';
import type { ReactNode } from 'react';

/** Configuração inicial para um jogo, aproveitando o que ainda fizer sentido da anterior. */
export function defaultConfig(
  game: GameCatalogEntry,
  prev?: Partial<RoomConfig>,
  seats?: number,
): RoomConfig {
  const mode: SyncMode =
    prev?.mode && game.modes.includes(prev.mode) ? prev.mode : (game.modes[0] ?? 'async');
  const keepTime = TURN_TIMEOUT_OPTIONS[mode].some((o) => o.seconds === prev?.turnTimeoutSec);
  const choices = seatChoices(game);
  const fallbackTime = TURN_TIMEOUT_OPTIONS[mode].find(
    (o) => o.seconds === game.defaultTimeoutSec,
  )?.seconds;
  return {
    gameId: game.id,
    mode,
    turnTimeoutSec:
      keepTime && prev?.turnTimeoutSec
        ? prev.turnTimeoutSec
        : (fallbackTime ?? TURN_TIMEOUT_OPTIONS[mode][0]?.seconds ?? 60),
    variant: game.variants.find((v) => v.id === prev?.variant)?.id ?? game.variants[0]?.id ?? '',
    seats: seats && choices.includes(seats) ? seats : (choices[0] ?? game.minPlayers),
  };
}

/**
 * Campos de configuração da sala (Modo, Jogadores, Limite de tempo por jogada, Variante).
 * Usado ao criar sala, ao trocar o jogo de uma sala aguardando e no convite para continuar.
 */
export function RoomConfigFields(props: {
  game: GameCatalogEntry;
  value: RoomConfig;
  onChange: (cfg: RoomConfig) => void;
  /** Lugares fixos (continuar jogando com as mesmas pessoas) — esconde a escolha. */
  fixedSeats?: number;
  /** Mínimo de lugares (sala aguardando com gente já dentro). */
  minSeats?: number;
}) {
  const { game, value, onChange } = props;
  const set = (patch: Partial<RoomConfig>) => onChange({ ...value, ...patch });
  const seatsList = seatChoices(game).filter((n) => n >= (props.minSeats ?? 0));

  return (
    <div className="space-y-3">
      {game.modes.length > 1 && (
        <Field label="Modo">
          {game.modes.map((m) => (
            <Choice
              key={m}
              active={value.mode === m}
              onClick={() =>
                set({ mode: m, turnTimeoutSec: TURN_TIMEOUT_OPTIONS[m][0]?.seconds ?? 60 })
              }
            >
              <strong>{m === 'sync' ? 'Online (síncrono)' : 'Por turno (assíncrono)'}</strong>
              <span className="block text-xs opacity-80">
                {m === 'sync'
                  ? 'Conexão direta P2P, relógio em tempo real.'
                  : 'Jogue quando puder; avisamos por notificação.'}
              </span>
            </Choice>
          ))}
        </Field>
      )}

      {props.fixedSeats === undefined && seatsList.length > 1 && (
        <Field label="Jogadores">
          {seatsList.map((n) => (
            <Choice key={n} active={value.seats === n} onClick={() => set({ seats: n })}>
              <strong>{n === 1 ? 'Sozinho' : `${n} jogadores`}</strong>
              {n === 1 && <span className="block text-xs opacity-80">1 jogador</span>}
              {game.teams && n === 4 && <span className="block text-xs opacity-80">Em duplas</span>}
            </Choice>
          ))}
        </Field>
      )}

      <Field label="Limite de tempo por jogada">
        {TURN_TIMEOUT_OPTIONS[value.mode].map((o) => (
          <Choice
            key={o.seconds}
            active={value.turnTimeoutSec === o.seconds}
            onClick={() => set({ turnTimeoutSec: o.seconds })}
          >
            {o.label}
          </Choice>
        ))}
      </Field>

      {game.variants.length > 1 && (
        <Field label="Variante">
          {game.variants.map((v) => (
            <Choice
              key={v.id}
              active={value.variant === v.id}
              onClick={() => set({ variant: v.id })}
            >
              <strong>{v.name}</strong>
              {v.description && <span className="block text-xs opacity-80">{v.description}</span>}
            </Choice>
          ))}
        </Field>
      )}
    </div>
  );
}

function Field(props: { label: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-cream-300">{props.label}</legend>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">{props.children}</div>
    </fieldset>
  );
}

function Choice(props: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={props.active}
      onClick={props.onClick}
      className={`rounded-xl border px-2.5 py-2 text-left text-sm transition ${
        props.active
          ? 'border-brass-500 bg-brass-500/15 text-cream-50'
          : 'border-felt-700 bg-felt-950/40 text-cream-200 hover:border-felt-600'
      }`}
    >
      {props.children}
    </button>
  );
}
