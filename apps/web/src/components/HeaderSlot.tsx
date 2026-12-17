import { type ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * O app tem UM header só. Telas (ex.: partida) e módulos de jogo (botão de regras) injetam
 * conteúdo nele por portal:
 *  - `<HeaderTitle>`   → área principal (título/infos)
 *  - `<HeaderActions>` → botões à direita
 */
export const HEADER_TITLE_ID = 'app-header-title';
export const HEADER_ACTIONS_ID = 'app-header-actions';

function useTarget(id: string) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => setEl(document.getElementById(id)), [id]);
  return el;
}

export function HeaderTitle({ children }: { children: ReactNode }) {
  const el = useTarget(HEADER_TITLE_ID);
  return el ? createPortal(children, el) : null;
}

export function HeaderActions({ children }: { children: ReactNode }) {
  const el = useTarget(HEADER_ACTIONS_ID);
  return el ? createPortal(children, el) : null;
}
