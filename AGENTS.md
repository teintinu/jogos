# AGENTS.md — Ecossistema Multi-Jogos (Bun + Elysia + React)

Especificação técnica e "bíblia de arquitetura" para agentes de IA e pessoas que implementam este
repositório. **Leia inteiro antes de alterar código.** Quando o código e este documento divergirem,
corrija um dos dois no mesmo commit.

---

## 📌 Visão geral

Plataforma de jogos web extensível, modular e orientada a performance:

- **Backend:** Bun + Elysia (`apps/server`), SQLite embutido (`bun:sqlite`), WebSockets nativos do Bun.
- **Frontend:** React 19 + Tailwind CSS v4 + Vite (`apps/web`), Dexie.js (IndexedDB) offline-first.
- **Compartilhado:** tipos, protocolo e catálogo (`packages/shared`), sem dependências de runtime.

Suporta modos **Síncrono** (online, WebRTC DataChannel com sinalização via WS) e **Assíncrono**
(por turnos, persistência no servidor + Web Push). O core carrega apenas a casca (Dashboard + Loja);
cada jogo é um módulo independente carregado por **dynamic import** (code splitting).

## 🎮 Jogos (37 prontos + Poker em esqueleto)

| Categoria | Jogo (`GameId`) | Arquitetura | Jogadores | Variantes |
|---|---|---|---|---|
| Puzzle | Setas Escapam (`arrows`) | servidor | 1–2 | clássico 5×5, desafio 7×7 |
| Puzzle | Números em Órbita (`rings`) | servidor | 1–2 | 30, 50 |
| Puzzle | Caminho de Luz (`lights`) | servidor | 1–2 | 5×5, 7×7 |
| Puzzle | Conta-Gotas (`jugs`) | servidor | 1–2 | clássico 3 e 5, desafio 5 e 7 |
| Puzzle | Diferenças (`differences`) | servidor | 1–2 | 6×6 (5), 8×8 (8) |
| Puzzle | Sequência de Cores (`simon`) | servidor | 1–2 | 6, 10 rodadas |
| Puzzle | Torre de Blocos (`blocks`) | servidor | 1–2 | rápido (2 linhas), clássico (5 linhas) |
| Puzzle | Espelho Quebrado (`mirror`) | servidor | 1–2 | 4×4, 5×5 |
| Tabuleiro | Jogo da Velha (`tictactoe`) | cliente | 2 | clássico, misère |
| Tabuleiro | Lig 4 (`connect4`) | cliente | 2 | 7×6, 9×7 |
| Tabuleiro | Damas (`checkers`) | cliente | 2 | brasileira 8×8, internacional 10×10 |
| Tabuleiro | Reversi (`reversi`) | cliente | 2 | 8×8 |
| Tabuleiro | Gomoku (`gomoku`) | cliente | 2 | livre, exato |
| Tabuleiro | Trilha (`morris`) | cliente | 2 | nove peças |
| Tabuleiro | Go (`go`) | cliente | 2 | 9, 13, 19 |
| Tabuleiro | Pontos e Caixinhas (`dots`) | cliente | 2 | 3, 5, 7 |
| Tabuleiro | Xadrez (`chess`) | cliente | 2 | padrão, **Caracol** (Immortal Snail) |
| Tabuleiro | Batalha Naval (`battleship`) | servidor | 2 | clássica, salva |
| Tabuleiro | Patentes (`ranks`) | servidor | 2 | rápido 8×8 |
| Dados | Gamão (`backgammon`) | servidor | 2 | clássico |
| Dados | Ludo (`ludo`) | servidor | 2–4 | clássico, rápido |
| Cartas | Truco Paulista (`truco`) | servidor | 2 | paulista |
| Cartas | Buraco (`buraco`) | servidor | 2 ou 4 (duplas) | fechado, aberto |
| Cartas | Tranca (`tranca`) | servidor | 2 ou 4 (duplas) | clássica |
| Cartas | Copas (`hearts`) | servidor | 4 | 100, 50 |
| Cartas | Sueca (`sueca`) | servidor | 4 (duplas) | até 4 bandeiras |
| Cartas | Bisca (`bisca`) | servidor | 2 ou 4 (duplas) | 3 cartas |
| Cartas | Escopa (`escopa`) | servidor | 2 ou 4 (duplas) | 21, 11 |
| Cartas | Quatro Cores (`fourcolors`) | servidor | 2–6 | clássico, acumula |
| Cartas | Mau Mau (`maumau`) | servidor | 2–6 | clássico |
| Cartas | Burro (`burro`) | servidor | 2–6 | clássico |
| Cartas | Pife (`pife`) | servidor | 2–6 | clássico |
| Palavras | Pedra, Papel e Tesoura (`rps`) | servidor (simultâneo) | 2 | md3, md5, lagarto/Spock |
| Palavras | Palavra Secreta (`wordduel`) | servidor (simultâneo) | 2–4 | 1 ou 3 palavras |
| Palavras | Stop (`stop`) | servidor (simultâneo) | 2–8 | 3 ou 5 rodadas |
| Social | Lobisomem (`werewolf`) | servidor (simultâneo + chat) | 5–12 | clássico, simples |
| Social | Espião (`spy`) | servidor (simultâneo + chat) | 3–8 | 1 ou 3 rodadas |
| Cartas | Poker (`poker`) | — | — | esqueleto (`available: false`) |

**cliente** = informação perfeita (regras e replay no navegador; servidor só enfileira jogadas).
**servidor** = estado autoritativo no servidor (`HiddenGameEngine`): cartas ocultas, dados honestos,
jogadas simultâneas secretas.

### Variante Caracol (Xadrez)

Peça neutra e imortal (🐌) começa em d5. Logo após **cada** lance, anda 1 casa (como o rei)
perseguindo o rei de **quem acabou de jogar**, pelo menor caminho via BFS (desviando de peças; sem
caminho, usa a menor distância Chebyshev/euclidiana). Ninguém a captura nem para na casa dela, e ela
bloqueia linhas de ataque. Se pisar num rei, o dono perde. Implementação e testes em
`apps/web/src/games/chess/logic/` (perft de referência 20/400/8902 garante o gerador de lances).

## 🗂️ Mapa do repositório

```
.
├── AGENTS.md                 ← este arquivo
├── package.json              ← workspace Bun (packages/*, apps/*) + scripts globais
├── tsconfig.base.json        ← config TS estrita compartilhada
├── biome.json                ← lint + format (Biome)
├── compose.yml               ← produção/homologação (server + web/nginx)
├── compose.dev.yml           ← dev com hot reload dentro do Docker
├── .env.example              ← variáveis (copie para .env)
├── packages/
│   └── shared/src/
│       ├── types.ts          ← Room, MoveRecord, MoveOutcome, NotificationPayload…
│       ├── protocol.ts       ← mensagens WS (dashboard, sala) e P2P
│       ├── catalog.ts        ← GAME_CATALOG (Loja) + opções de tempo
│       ├── cards.ts          ← cartas (baralho 52/40, Quatro Cores)
│       ├── truco.ts          ← TrucoAction / TrucoView
│       └── games/            ← ações e visões filtradas de cada jogo servidor-autoritativo
│           └── puzzle.ts     ← tipos, geradores (sempre solucionáveis) e helpers dos puzzles
├── apps/server/
│   ├── Dockerfile
│   ├── scripts/generate-vapid.ts
│   └── src/
│       ├── index.ts          ← boot: DB, app.listen, varredura de timeouts
│       ├── app.ts            ← rotas HTTP + WS (Elysia, prefixo /api)
│       ├── env.ts
│       ├── errors.ts         ← AppError (status HTTP)
│       ├── db/               ← openDatabase + migrações (PRAGMA user_version)
│       ├── realtime/hub.ts   ← registro em memória das conexões WS
│       ├── services/         ← players, rooms (fila/estado), push (VAPID), notifier
│       └── games/
│           ├── types.ts      ← contrato HiddenGameEngine + RNG seguro + helpers de parse/turnos
│           ├── registry.ts   ← engines por GameId
│           ├── testing.ts    ← randomPlayout (partida aleatória até o fim) + RNG determinístico
│           ├── cards.ts      ← baralhos, distribuição, ordenação
│           ├── shedding/     ← motor genérico de descarte (Quatro Cores, Mau Mau)
│           ├── rummy/        ← motor genérico Buraco/Tranca
│           └── <id>/engine.ts (truco, battleship, rps, wordduel, stop, hearts, sueca, bisca, escopa,
│                               fourcolors, maumau, burro, pife, buraco, tranca, backgammon, ludo,
│                               ranks, werewolf, spy, arrows, rings, lights, jugs, differences, simon, blocks, mirror) + *.test.ts
└── apps/web/
    ├── Dockerfile, nginx.conf
    ├── public/sw.js          ← Service Worker (Web Push)
    └── src/
        ├── App.tsx           ← casca: abas Partidas / Loja, toasts, WS do dashboard
        ├── db/index.ts       ← Dexie (profile, matches, moves, outbox)
        ├── lib/              ← api, identity, sync (outbox), notifications, rtc, match-connection, router
        ├── features/         ← dashboard, store (+ CreateRoomModal), match (MatchScreen), onboarding
        ├── components/       ← Modal, GameLayout, Seats (SeatRing + seat-layout), GameKit (makeModule, useAction, SquareGrid…),
        │                       ChatPanel, Countdown, SheddingBoard, RummyBoard, cards/ (PlayingCard, TrickTable…)
        └── games/
            ├── types.ts      ← GameModuleProps (contrato casca ↔ jogo)
            ├── perfect.ts    ← PerfectGame (contrato de jogos de informação perfeita) + replay/outcome/playout
            ├── usePerfectGame.ts
            ├── registry.ts   ← GameCatalog com React.lazy (code splitting) — Record<GameId> completo
            └── <game-id>/    ← index.tsx, components/GameBoard.tsx, components/HelpRules.tsx, logic/state.ts
```

## ⚙️ Comandos

| Comando | O que faz |
|---|---|
| `bun install` | Instala todo o workspace (gera/atualiza `bun.lock` — **versione o lockfile**) |
| `bun run dev` | Sobe server (`:3000`, watch) e web (`:5173`, Vite com proxy `/api`) |
| `bun run dev:server` / `bun run dev:web` | Cada um isoladamente |
| `bun test` | Testes (`bun:test`) de todo o repo |
| `bun run typecheck` | `tsc` em cada pacote |
| `bun run lint` / `bun run format` | Biome |
| `bun run build` | Build de produção do web (`apps/web/dist`) |
| `bun run vapid` | Gera chaves VAPID para o `.env` |
| `docker compose up --build -d` | Produção local em `http://localhost:8080` |
| `docker compose -f compose.dev.yml up --build` | Dev com hot reload em containers |

**Definition of done** para qualquer mudança: `bun test`, `bun run typecheck` e `bun run lint` verdes.

## 🛠️ Stack técnica e premissas de baixo custo

Para o backend consumir o mínimo de CPU/memória e escalar barato:

- **Bun + Elysia:** WebSockets nativos do Bun para sinalização e notificações. Sem loops pesados de
  validação no servidor para jogos de tabuleiro.
- **SQLite (WAL) embutido:** zero serviços extras. Uma única query indexada por varredura de timeout.
- **P2P primeiro:** jogos síncronos usam WebRTC DataChannel após o handshake; o servidor só repassa
  a sinalização. Jogos assíncronos ou com névoa de guerra usam a fila/estado persistido no servidor.
- **Offline-first no front (Dexie/IndexedDB):** o estado é salvo localmente na hora e sincronizado
  em segundo plano (outbox).

## 🏗️ Módulos de jogo e code splitting

O core renderiza só o contêiner principal. Cada jogo é registrado em dois lugares:

1. **Catálogo estático** (`packages/shared/src/catalog.ts`) — o que a Loja mostra.
2. **Carregador dinâmico** (`apps/web/src/games/registry.ts`):

```tsx
export const GameCatalog: Record<GameId, LazyExoticComponent<GameModule>> = {
  tictactoe: lazy(() => import('./tictactoe')),
  truco: lazy(() => import('./truco')),
  chess: lazy(() => import('./chess')),
  poker: lazy(() => import('./poker')),
};
```

### Requisitos por módulo (`apps/web/src/games/<game-id>/`)

1. `index.tsx` — export default do módulo; envolve o tabuleiro em `<GameLayout help={<HelpRules/>}>`.
2. `components/GameBoard.tsx` — interface visual do jogo.
3. `components/HelpRules.tsx` — instruções textuais/visuais das regras e variantes (abre em modal).
4. `logic/state.ts` — redutor puro ou máquina de estados (turnos, fim de jogo). Testes ao lado
   (`logic/state.test.ts`).
5. Assentos: o tabuleiro é envolvido por `<SeatRing>` (`components/Seats.tsx`) — avatares nos cantos,
   duplas nas laterais e destaque animado de quem é a vez (ver "Mesa, assentos e avatares").

### Contrato casca ↔ jogo (`GameModuleProps`)

O módulo **não conhece transporte**. Recebe `room`, `me`, `isMyTurn` e:

- Informação perfeita: `moves` (log ordenado) e `submitMove(move, outcome)`. O módulo valida a
  jogada no próprio redutor e declara o `outcome` (`{kind:'next', nextPlayerId}` ou
  `{kind:'finished', winnerId, reason}`).
- Informação oculta: `hiddenView` (visão filtrada vinda do servidor) e `sendAction(action)`.

O estado de informação perfeita é **reconstruído por replay** do log de jogadas (event sourcing):
determinístico, então os dois clientes chegam ao mesmo estado. Jogadas inválidas no log são ignoradas.

Jogos de informação perfeita implementam `PerfectGame<S, M>` (`games/perfect.ts`):
`init`, `apply` (lança Error se ilegal), `toMove` (assento), `result`, `legalMoves`. O hook
`usePerfectGame` faz replay, valida e calcula o `outcome` automaticamente. Assento 0 = criador.

### Jogada proibida → aviso (toast)

Toda tentativa de jogada proibida precisa gerar um aviso visível — **nunca** ignore o clique em
silêncio. Use `warnMove(motivo)` (`lib/toast.ts`): toast vermelho curto, sem empilhar repetidos.

- Informação perfeita: `usePerfectGame().play` já avisa quando não é a sua vez e quando
  `apply` lança erro (a mensagem do `Error` vira o texto — escreva-a em pt-BR e específica, ex.:
  "Casa ocupada", "Essa casa não vira nenhuma peça do adversário"). Para cliques de seleção
  (escolher peça → destino) use `ensureTurn()` e `reject(motivo)` do mesmo hook.
- **Não desabilite** casas por legalidade (`disabled`) — isso engole o clique; destaque as casas
  legais visualmente e deixe o clique chegar à validação.
- Servidor autoritativo: erros de `POST /hidden/action` (422 etc.) viram toast automaticamente no
  `sendAction` da `MatchScreen`.

### Checklist: adicionar um jogo novo

1. Adicione o id em `GameId` (`packages/shared/src/types.ts`).
2. Adicione a entrada em `GAME_CATALOG` (nome, emoji, `kind`, jogadores, modos, variantes, `available`).
3. Crie `apps/web/src/games/<id>/` com os 4 arquivos obrigatórios e registre em `games/registry.ts`.
4. Se `kind: 'hidden-info'`: crie `apps/server/src/games/<id>/engine.ts` implementando
   `HiddenGameEngine` (+ testes) e registre em `apps/server/src/games/registry.ts`. Tipos de ação e
   de visão vão para `packages/shared/src/games/*.ts`.
5. Testes obrigatórios: regras-chave, **vazamento de informação** (a `view` de um jogador não contém
   segredos de outro) e **partida aleatória até o fim** (`randomPlayout` / `randomPerfectPlayout`).
6. `bun test`, `bun run typecheck`, `bun run lint`.

## 🪑 Mesa, assentos e avatares

Toda partida é uma **mesa vista de cima**: cada participante tem um assento na moldura do tabuleiro,
com o **avatar** (por enquanto, a inicial do nome) e seu estado. Regra única para os 37 jogos —
qualquer jogo novo já nasce assim.

- **Componente único:** `SeatRing` (`apps/web/src/components/Seats.tsx`). Ele envolve o conteúdo do
  jogo, desenha os assentos por cima (`pointer-events-none`, nunca bloqueia cliques) e reserva as
  faixas superior/inferior para os avatares não cobrirem o tabuleiro.
- **Posicionamento puro:** `seatSlots`/`assignSeats` (`apps/web/src/components/seat-layout.ts`,
  com testes em `seat-layout.test.ts`). Nada de cálculo de assento dentro de jogo.
- **Avatar:** círculo com a **primeira letra** do nome (maiúscula), cor estável por jogador e anel
  de latão no "você". Sob o avatar: nome curto truncado, `(você)` e a **informação extra do jogo**
  (nº de cartas, placar, vidas…) via `extra(playerId)`.

### Onde cada um senta (jogador local sempre no canto inferior esquerdo)

| Participantes | Disposição |
|---|---|
| 2 | você no **inferior esquerdo**, adversário no **superior direito** |
| 3 | + adversário no **inferior direito** |
| 4 | um em **cada canto** (inferior esquerdo = você) |
| 5–12 | ao redor da mesa (cantos + meio das laterais + quartos), sempre começando no inferior esquerdo e sem ocupar a faixa **inferior central** (onde ficam a mão e os botões do jogador local) |
| 2 equipes | a **sua equipe na lateral esquerda** e a adversária na **lateral direita** (2×2: um em cada canto — você e seu parceiro à esquerda, adversários à direita) |

Assentos disponíveis (moldura da mesa): cantos `bl`/`tl`/`tr`/`br`, meios de lado `lm`/`tm`/`rm`/`bm`
e quartos `l25`/`l75`/`t25`/`t75`/`r25`/`r75`/`b25`/`b75` (nomes em `seat-layout.ts`).
Coluna de duplas: esquerda `bl → tl → lm → l75 → l25`, direita `tr → br → rm → r75 → r25`.

### Destaque de quem é a vez

- `active` recebe **todos** os ids que podem agir agora (jogadas simultâneas têm vários) e cada
  assento ativo ganha a animação `animate-seat-glow` (pulso de brilho de latão) + anel tracejado
  girando (`animate-seat-orbit`), definidas em `index.css`. Nada de GIF/imagem.
- Quem está na vez **nunca** tem o assento escondido ou com clique bloqueado; a vez é informação,
  não permissão (o clique inválido continua virando toast — ver "Jogada proibida → aviso").
- Ao fim da partida, o assento do(s) vencedor(es) mostra 🏆.

Como usar em cada jogo (informação perfeita e oculta):

```tsx
// o estado continua no jogo; o SeatRing só apresenta
<SeatRing
  room={room}
  me={me}
  active={[idDeQuemJoga]}          // servidor: room.activePlayerIds / view.turn
  team={duplas ? (id) => teamOf(id) : undefined}
  extra={(id) => `${v.handCounts[id] ?? 0} cartas`}
>
  …tabuleiro…
</SeatRing>
```

## 🧩 Puzzles: solo ou duelo de tela dividida

`arrows` (Setas Escapam), `rings` (Números em Órbita), `lights` (Caminho de Luz), `jugs`
(Conta-Gotas), `differences` (Diferenças), `simon` (Sequência de Cores), `blocks` (Torre de Blocos)
e `mirror` (Espelho Quebrado) são jogos `hidden-info` com lugar para **1 ou 2 jogadores**
(`seatOptions: [1, 2]`, somente modo `sync`). Todos seguem o
mesmo desenho de sala/painéis descrito abaixo; as regras de cada um ficam em `HelpRules`.

- **Solo:** a sala de 1 lugar já nasce ativa com o criador (`RoomService.create` chama `activate`
  quando `players.length === maxPlayers`). O tempo limite da sala é o desafio.
- **Duelo:** o servidor sorteia UM puzzle para a sala e guarda o progresso de cada jogador no
  estado do engine. A `view` de cada um inclui o puzzle + o progresso de TODOS, então cada painel
  mostra o adversário resolvendo o mesmo puzzle em tempo real.
- **Tela dividida:** o `GameBoard` renderiza dois painéis (meu = interativo; do oponente = somente
  leitura, com o progresso dele). No celular ficam empilhados; a partir de `md` ficam lado a lado.
- **Fim:** quem completa primeiro vence (o engine devolve `result`). Sem `onTimeout` de propósito:
  ao estourar o relógio, a sala encerra pelo fluxo padrão de W.O./empate.
- **Setas:** `generateArrowPuzzle` coloca cada seta com o caminho até a borda vazio; remover na
  ordem inversa da criação é uma solução válida. `arrowCanExit` valida o clique no servidor.
  O cliente anima o toque com `arrowTravel` (medindo a casa em px): seta livre desliza e sai do
  tabuleiro antes de enviar a ação; seta bloqueada desliza até a seta da frente e volta ao lugar.
  Cada seta tem sua própria animação: dá para tocar em outras setas com uma animação em andamento
  (setas que estão saindo já contam como removidas no cálculo local; o envio passa por uma fila
  para preservar a ordem dos toques).
- **Caminho de Luz:** cada jogador tem seu próprio tabuleiro; `solveLights` usa eliminação de Gauss
  sobre GF(2) (dica/`legalActions`), e o tabuleiro inicial nasce de um estado aceso embaralhado.
- **Conta-Gotas:** `minJugMoves`/`jugSolutionAction` fazem BFS nas capacidades pequenas;
  `jugApply` concentra encher/esvaziar/transferir.
- **Diferenças:** `generateDifferencesPuzzle` sorteia o par de imagens (símbolos por casa) e as
  casas diferentes; acerto marca, erro soma `mistakes`. A `view` envia só as imagens e o total;
  as casas diferentes ficam exclusivamente no servidor.
- **Sequência de Cores:** a rodada r usa os primeiros r+1 itens da sequência mestra; o cliente
  reproduz a sequência por rodada (visual) e o servidor valida cada cor.
- **Torre de Blocos:** cada jogador tem tabuleiro e peça atuais; a fila é a mesma (7-bag). Ações:
  mover, girar (com wall kicks) e soltar. `blocksMerge` limpa linhas; meta de linhas vence; topar
  no duelo entrega a vitória ao outro (sozinho encerra em empate). `legalActions` devolve o drop
  como amostra representativa para os playouts.
- **Espelho Quebrado:** cooperativo. `players[0]` é o guia (vê `target` e pode dar `ping`),
  `players[1]` (ou o único jogador no solo) é o montador e faz `swap`. Solução = tabuleiro igual
  ao padrão; os dois vencem juntos. No solo o `target` também é visível. O `GameBoard` é
  específico: guia vê padrão + tabuleiro do montador; montador vê só o tabuleiro.
- **Anéis:** `generateRings` distribui os números embaralhados em anéis com velocidade (9–35 °/s),
  direção e fase sorteadas. O giro é só visual (CSS `ring-cw`/`ring-ccw` + contra-rotação para o
  número ficar em pé, em `index.css`), derivado de `phase + direction * speed * t`. O servidor
  valida apenas a sequência (`pick` do próximo número); clique errado vira `mistakes + 1` na view.
- Os painéis já identificam os jogadores (nome + "você"), então os puzzles não usam `SeatRing`:
  na tela dividida os avatares duplicariam a informação e cobririam os tabuleiros.
- Nenhum dos dois usa a outbox offline: exigem o servidor para iniciar/validar.

## 🎛️ Modos de jogo e tempo

O criador define no modal da Loja, e isso fica persistido na sala (`rooms`):

| Configuração | Síncrono (online) | Assíncrono (offline-first) |
|---|---|---|
| Sincronia | WebRTC DataChannel direto; jogadas chegam instantaneamente via P2P. A jogada **também** vai para a outbox/servidor (persistência, retomada e fallback se o P2P falhar). | Estado salvo no IndexedDB; enviado ao backend via HTTP quando há internet (outbox com reenvio idempotente). |
| Tempo limite | Cronômetro em tempo real (30 s – 5 min). Ao estourar, o **peer** chama `POST /rooms/:id/claim-timeout` (o servidor confere o deadline) → W.O. A varredura do servidor também cobre. | Tempo longo (24 h, 48 h, 7 dias). O servidor valida o deadline na varredura e aplica a penalidade; avisa por Push quando falta 10% (máx. 1 h). |

Opções em `TURN_TIMEOUT_OPTIONS` (`catalog.ts`; rótulos curtos — na UI o campo se chama sempre **"Limite de tempo por jogada"**). Limites aceitos pelo servidor: 10 s a 30 dias.

**Mudar o limite de tempo por jogada durante a partida:** qualquer jogador propõe (`POST /api/rooms/:id/timeout
{ seconds }`, ou tocando no relógio do header). Vale quando **todos** aceitam (o mesmo endpoint com o
mesmo valor); `{ seconds: null }` recusa/cancela. Ao valer, o prazo do turno atual reinicia com o novo
tempo. A proposta pendente fica em `Room.timeoutProposal` e aparece como aviso na partida.

## 🔒 Backend: tabuleiro vs. névoa de guerra

### 1. Informação perfeita (Xadrez, Damas, Go, Jogo da Velha, Lig 4, Reversi…)

- O servidor **não valida regras**. É uma **fila de mensagens persistida** (tabela `moves`).
- Valida apenas: sala ativa, jogador da vez, ordem (`turnNumber = atual + 1`), e que `nextPlayerId`/
  `winnerId` são membros. Reenvio do mesmo turno pelo mesmo jogador é **idempotente**.
- Fluxo: Jogador A joga → salva local → `POST /api/rooms/:id/moves { turnNumber, move, outcome }` →
  servidor grava → repassa `{type:'move'}`/`{type:'room'}` no WS da sala e notifica B (WS do
  dashboard ou Push).

### 2. Servidor autoritativo: informação oculta, dados e jogadas simultâneas

Vale para cartas (Truco, Buraco…), tabuleiros com segredo (Batalha Naval, Patentes), **dados honestos**
(Gamão, Ludo — o servidor rola) e **jogadas simultâneas secretas** (PPT, Stop, Lobisomem…).

- O estado completo (baralho, mãos) vive **só no servidor** (`hidden_states`), nunca no cliente.
- O servidor embaralha com `crypto.getRandomValues` (Fisher–Yates), distribui e envia a cada jogador
  apenas `engine.view(state, playerId)` — ex.: suas cartas + **quantidade** de cartas do oponente.
- Ações (`play`, `truco`, `accept`, `fold`, `raise`…) via `POST /api/rooms/:id/hidden/action`
  alteram o estado central; o servidor despacha a visão filtrada **somente** para as conexões de cada
  jogador (`hub.sendRoomPlayer`).
- Engines são **puros** (sem I/O), com RNG injetável para testes. Violação de regra → `GameRuleError`
  → HTTP 422.

Contrato `HiddenGameEngine<S, A, V>` (`apps/server/src/games/types.ts`):

| Método | Papel |
|---|---|
| `init(players, variant, rng)` | estado inicial (embaralhar, distribuir…) |
| `parseAction(raw)` | valida o JSON vindo do HTTP |
| `act(state, player, action, rng)` | novo estado (imutável) |
| `view(state, player)` | visão filtrada — **nunca** segredos alheios |
| `activePlayers(state)` | quem pode agir agora (vários = jogada simultânea) |
| `result(state)` | `undefined` ou `{ winners }` (duplas: os dois; vazio = empate) |
| `legalActions(state, player, rng)` | ações legais (testes, dicas, bots) |
| `onTimeout?(state, players, rng)` | jogada automática ao estourar o tempo (senão: W.O.) |
| `canChat?(state, player)` | bloqueia chat (ex.: eliminados no Lobisomem) |

O prazo do turno reinicia quando entra alguém novo na lista de ativos; em jogadas simultâneas,
quem ainda não jogou mantém o prazo original.

**Regra de ouro:** nenhum campo de `view()` pode conter informação privada de outro jogador. Todo
engine novo precisa de um teste que garanta isso (veja `truco/engine.test.ts`).

## 🧩 Salas: lugares, duplas, chat, continuar a jogar e troca de jogo

- **Lugares:** `RoomConfig.seats` (entre `minPlayers` e `maxPlayers`, ou `seatOptions`). A sala
  começa quando lota. Duplas por assento: 1º+3º contra 2º+4º (`teamOf`).
- **Vários ativos:** `Room.activePlayerIds`; vencedores em `Room.winnerIds`.
- **Chat (estilo Messenger):** `GET/POST /api/rooms/:id/chat` + evento `{type:'chat'}` no WS da
  sala **e** no WS do Dashboard dos outros membros (com `gameId`). Limite: 500 caracteres,
  1 msg/400 ms. UI: `FloatingChat` (`components/ChatPanel.tsx`, montado no `App`) — botão
  flutuante no canto com contador de não lidas de **todas** as salas; o painel mostra só a
  conversa da sala atual (ordem crescente, alinhada embaixo, rola até a última), input + Enviar,
  fecha com ✕ ou Esc. Não lidas de outras salas viram links no topo do painel para
  `#/match/:id?chat=1`, que abre a sala **já com a conversa aberta**; entrando de outro jeito, a
  conversa começa fechada. Fora de uma sala o botão só aparece se houver não lidas. Estado em
  `lib/chat.ts` (`receiveChat`, `openChat`, `closeChat`, `useChatUi`).
- **Continuar a jogar (revanche ou outro jogo):** ao fim, qualquer jogador convida com
  `POST /api/rooms/:id/rematch` — `{}`/`{accept:true}` = mesmo jogo, `{config}` = outro jogo
  (mesmos jogadores; o jogo precisa aceitar esse nº de lugares). O convite fica em
  `Room.rematchProposal { by, config, accepted }` (`rematchVotes` = `accepted`, compatibilidade).
  Quem ainda não aceitou recebe aviso (WS do Dashboard ou **Push**) com o nome do jogo, vê a partida
  em **Sua vez** (`matchViewStatus` → `YOUR_TURN` via `hasPendingInvite`) e, ao abrir a sala, a
  tela de convite (`ContinuePanel`): Aceitar / Recusar / Propor outro jogo. `{accept:false}` apaga o
  convite; um novo `{config}` substitui o anterior. Com todos de acordo, a **mesma sala** recomeça
  com o jogo do convite: jogadas e estado do engine apagados, assentos giram uma posição (alterna
  quem começa; duplas se mantêm), `matchNumber` aumenta e `series` acumula vitórias. O cliente
  detecta `matchNumber` maior e limpa jogadas/outbox locais daquela sala.
- **Trocar de jogo antes de começar:** na tela de convite, quem criou a sala usa
  `PATCH /api/rooms/:id/config` (`RoomConfig`; lugares ≥ jogadores já na sala; se lotar, começa).
  O link de convite continua o mesmo. UI: `ChangeGameModal` + `RoomConfigFields`
  (`features/store/RoomConfigForm.tsx`, os mesmos campos do modal da Loja).

## 🔔 Notificações e Dashboard

O usuário não precisa manter abas de jogo abertas — a orquestração é do Dashboard.

1. **WS persistente:** o Dashboard mantém `GET /api/dashboard/notifications?token=…` com reconexão
   exponencial e keep-alive.
2. **Web Push (VAPID):** se o jogador não tem dashboard conectado, o servidor envia Push (`web-push`).
   Também envia aviso de "tempo acabando" no modo assíncrono. Assinaturas 404/410 são removidas.
   Sem chaves VAPID o Push vira no-op e o resto funciona.
3. **Payload mínimo:** `{ roomId, gameId, status: 'YOUR_TURN' | 'OPPONENT_TURN' | 'WAITING_PLAYERS' | 'FINISHED', turnDeadline?, message? }`.
   O Dashboard intercepta, busca a sala (`GET /api/rooms/:id`), atualiza o IndexedDB (contador e
   "não lido") e mostra um alerta visual (toast + badge + título da aba).

O Service Worker (`public/sw.js`) só mostra notificação do sistema se nenhuma aba estiver visível;
caso contrário repassa a mensagem para a página.

## 🏪 Telas do app base

Duas abas globais permanentes (barra inferior):

- **Partidas (Dashboard):** lista reativa do IndexedDB (`useLiveQuery`), dividida em **Sua vez**,
  **Turno do oponente** (inclui salas aguardando oponente entrar) e **Histórico**.
- **Loja de Jogos:** vitrine do `GAME_CATALOG`, filtrável por categoria. Clicar abre o modal de
  criação de sala (Modo, Jogadores, Limite de tempo por jogada, Variante) que já dispara o `import()` do jogo (`preloadGame`) e leva à tela da partida com o link
  de convite.

Rotas por hash: `#/` (partidas), `#/store`, `#/match/:roomId` (também é o link de convite).

**Header único:** o app tem um só header (`App.tsx`). Telas e jogos injetam conteúdo nele por portal
com `<HeaderTitle>` e `<HeaderActions>` (`components/HeaderSlot.tsx`) — a partida coloca ali jogo,
jogadores, status, relógio/tempo e o botão de regras (`GameLayout`). Não crie headers próprios nas
telas; prefira espaçamentos compactos (`p-2`/`p-2.5`, `gap-2`).

## 🌐 API (prefixo `/api`)

Autenticação: `Authorization: Bearer <token>` (HTTP) ou `?token=` (WS). Token emitido em
`POST /players`; o servidor guarda só o SHA-256.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/health` | Healthcheck |
| GET | `/config` | `{ pushEnabled, vapidPublicKey }` |
| POST | `/players` | `{ name }` → `{ player, token }` |
| GET/PATCH | `/players/me` | Perfil / renomear |
| GET | `/rooms` | Salas do jogador |
| POST | `/rooms` | Cria sala (`RoomConfig`) |
| GET | `/rooms/:id` | Detalhes (qualquer jogador autenticado — usado no convite) |
| POST | `/rooms/:id/join` | Entra; ao lotar, ativa a sala |
| POST | `/rooms/:id/resign` | Desiste |
| POST | `/rooms/:id/claim-timeout` | Reivindica W.O. / jogada automática (deadline vencido) |
| POST | `/rooms/:id/rematch` | `{ accept?, config? }` — convida para continuar (mesmo jogo ou outro), aceita ou recusa |
| PATCH | `/rooms/:id/config` | Troca jogo/config de sala aguardando jogadores (só quem criou) |
| POST | `/rooms/:id/timeout` | `{ seconds }` propõe/aceita novo limite de tempo por jogada; `null` recusa |
| GET/POST | `/rooms/:id/chat` | Chat da sala (`?since=`; `{ text }`) |
| GET | `/rooms/:id/moves?since=N` | Jogadas após o turno N (informação perfeita) |
| POST | `/rooms/:id/moves` | `SubmitMoveBody` (informação perfeita) |
| GET | `/rooms/:id/hidden/view` | Visão filtrada (servidor autoritativo) |
| POST | `/rooms/:id/hidden/action` | `{ action }` (servidor autoritativo) |
| POST | `/push/subscribe` / `/push/unsubscribe` | Assinatura Web Push |
| WS | `/dashboard/notifications` | `DashboardServerMessage` |
| WS | `/rooms/:id/ws` | `RoomServerMessage` ⇄ `RoomClientMessage` (sinalização WebRTC) |

Erros: `{ error: string }` com status HTTP (400, 401, 403, 404, 409, 422, 429).

## 💾 Dados

**Servidor (SQLite):** `players`, `rooms` (com `active_players`, `winner_ids`, `match_number`,
`rematch_votes`, `rematch_proposal`, `series`, `timeout_proposal`), `room_players`, `moves`, `hidden_states`, `chat_messages`,
`push_subscriptions`. Migrações em `apps/server/src/db/schema.ts` — **nunca edite uma migração
publicada; acrescente uma nova** (controle por `PRAGMA user_version`).

**Cliente (Dexie, banco `jogos`):**

| Tabela | Chave | Uso |
|---|---|---|
| `profile` | `key` (`'me'`) | jogador + token |
| `matches` | `roomId` | sala + `viewStatus` + `unread` + `hiddenView` (estado de qualquer jogo) |
| `moves` | `[roomId+turnNumber]` | log de jogadas (informação perfeita) |
| `outbox` | `++id` | jogadas pendentes de envio (offline) |

Mudança de schema Dexie = nova `this.version(N+1)`; nunca altere a anterior.

## 🧭 Convenções

- TypeScript estrito em tudo (`noUncheckedIndexedAccess` ligado). Sem `any` novo sem justificativa.
- Servidor importa com extensão `.ts`; web importa sem extensão (resolução do Vite).
- `packages/shared` não pode importar nada de runtime (nem React, nem Elysia).
- Lógica de jogo = funções puras + testes. UI não contém regra de jogo.
- Textos de UI em **pt-BR**.
- Lint/format com Biome (aspas simples, ponto e vírgula, 2 espaços, 100 colunas).
- Commits pequenos e descritivos; não versionar `.env`, `data/`, `*.sqlite`.

## 🐳 Docker

- `apps/server/Dockerfile`: `oven/bun:<versão>-alpine`, instala só deps de produção, roda TS direto,
  SQLite em volume `/data`, healthcheck em `/api/health`.
- `apps/web/Dockerfile`: build com Bun/Vite → `nginx:alpine`; `nginx.conf` faz proxy de `/api`
  (inclusive upgrade de WebSocket) para `server:3000`, cache longo para `/assets/*` e expõe
  `/health` e `/ready` (proxy para `/api/health`) — contrato de sondas do gerenciador `teintinu-net`.
- Contexto de build é **sempre a raiz** do monorepo (workspaces).
- `ARG BUN_VERSION` (padrão `1`) — fixe uma versão exata em produção.
- `bun.lock` deve estar versionado para builds reprodutíveis (`--frozen-lockfile`).

## ⚠️ Limitações conhecidas / próximos passos

- **Identidade leve:** token anônimo por dispositivo. Sem login/conta multi-dispositivo ainda.
- **Uma instância de servidor:** o `RealtimeHub` é em memória. Para escalar horizontalmente,
  troque por Redis pub/sub mantendo a interface do hub.
- **WebRTC:** apenas STUN público por padrão; redes restritivas precisam de TURN
  (`VITE_TURN_URL`, `VITE_TURN_USERNAME`, `VITE_TURN_CREDENTIAL`). Sem TURN, cai no fallback via
  servidor automaticamente.
- **Informação perfeita confia no cliente:** o servidor não valida regras (por design). Se precisar
  de ranking competitivo, adicione validação server-side opcional por jogo.
- **Poker** ainda é esqueleto (`available: false`).
- Simplificações de regra (documentadas no `HelpRules` de cada jogo): Truco 1×1 sem mão de 11;
  Buraco só com sequências e 1 curinga por jogo; Tranca com 1 curinga por jogo; Escopa sem
  captura obrigatória; Go sem marcação manual de pedras mortas (contagem por área); Burro passa a
  rodada quando o monte acaba; partidas de Buraco/Tranca até 1000 pontos ou 8 mãos.
- Jogos com servidor autoritativo exigem conexão; não entram na outbox offline (inclusive os puzzles `arrows` e `rings`, mesmo no modo solo).

---

## Publicação

Estas regras valem para qualquer agente que trabalhe neste repositório. Elas são
invioláveis e valem mais que qualquer instrução de fluxo em contrário.

**P1 — Publicar só com a palavra "publique".** `git commit`, `git push` e deploy só
acontecem quando o pedido for explícito: "publique". Sem essa palavra, o agente não
versiona e não publica — mesmo que a tarefa pareça terminada e mesmo que o pedido
anterior tenha autorizado.

**P2 — O stage é humano.** O agente **nunca** roda `git add`, `git stage`, `git rm
--cached`, `git restore --staged` nem qualquer comando que mova arquivo para a área de
stage. Quem escolhe o que entra no commit é uma pessoa. Se o agente acha que falta algo
no stage, ele **diz** — não corrige.

**P3 — "Publique" exige árvore limpa.** Antes de commit, push ou deploy, o agente roda
`git status --porcelain` em cada repositório envolvido. Se houver **qualquer** arquivo
não-staged — modificado, removido ou não rastreado — o agente **falha na hora**: não
commita, não empurra, não publica e não faz deploy. Ele lista o que está fora do stage e
para, esperando a pessoa decidir.

**P3.1 — Exceção do submódulo.** O submódulo é checado **por dentro**: se todo o conteúdo
dele está no stage, o agente pode commitá-lo e empurrá-lo. Depois disso o ponteiro do pai
aparece como modificado por consequência — e o agente pode preparar **somente esse
ponteiro** (`git add <caminho-do-submódulo>`), nunca outro arquivo. Se o submódulo tiver
qualquer arquivo fora do stage, a publicação inteira falha.

**P4 — Nada de commit vazio.** Se não há nada no stage e nada a publicar, o agente diz
isso e para.

**P5 — O agente nunca versiona por conta própria.** Não existe "commit automático ao
terminar", nem commit de conveniência, nem push de backup, nem deploy "só para conferir".
Versionar e publicar são atos do autor.

> Falhar em P3 é o comportamento **correto**, não um erro a contornar. Publicar com
> arquivo fora do stage significa publicar algo que ninguém revisou.
