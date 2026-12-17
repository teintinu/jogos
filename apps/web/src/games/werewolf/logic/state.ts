import type { WerewolfRole } from '@jogos/shared';

/** Estado autoritativo no servidor (papéis ocultos). */
export const NIGHT_PROMPT: Partial<Record<WerewolfRole, string>> = {
  lobisomem: 'Escolha a vítima desta noite (a matilha decide pela maioria).',
  vidente: 'Escolha alguém para investigar.',
  medico: 'Escolha alguém para proteger (pode ser você).',
};
