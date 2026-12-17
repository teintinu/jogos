import { type ReactNode, useState } from 'react';
import { HeaderActions } from './HeaderSlot';
import { Modal } from './Modal';

/** Moldura padrão de um módulo de jogo: tabuleiro + botão de regras (no header do app). */
export function GameLayout(props: { title: string; help: ReactNode; children: ReactNode }) {
  const [helpOpen, setHelpOpen] = useState(false);
  return (
    <div className="flex flex-col items-center gap-2">
      <HeaderActions>
        <button
          type="button"
          className="rounded-lg px-2 py-1 text-sm text-cream-200 hover:bg-felt-800"
          onClick={() => setHelpOpen(true)}
          aria-label="Regras do jogo"
          title="Regras"
        >
          ?<span className="hidden sm:inline"> Regras</span>
        </button>
      </HeaderActions>
      {props.children}
      {helpOpen && (
        <Modal title={`Regras — ${props.title}`} onClose={() => setHelpOpen(false)}>
          <div className="prose-rules">{props.help}</div>
        </Modal>
      )}
    </div>
  );
}
