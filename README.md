# 🎲 Jogos

Plataforma multi-jogos web — Bun + Elysia no backend, React + Tailwind + Dexie no frontend,
monorepo com workspaces do Bun. Arquitetura completa em [AGENTS.md](./AGENTS.md).

**37 jogos prontos:** Setas Escapam, Números em Órbita, Caminho de Luz, Conta-Gotas, Diferenças, Sequência de Cores, Torre de Blocos, Espelho Quebrado, Jogo da Velha, Lig 4, Damas, Reversi, Gomoku, Trilha, Go, Pontos e Caixinhas, Xadrez
(com a variante Caracol 🐌), Batalha Naval, Patentes, Gamão, Ludo, Truco, Buraco, Tranca, Copas,
Sueca, Bisca, Escopa, Quatro Cores, Mau Mau, Burro, Pife, Pedra-Papel-Tesoura, Palavra Secreta,
Stop, Lobisomem e Espião (Poker em breve). Toda partida tem chat e "jogar de novo" na mesma sala.

## 🧩 Puzzles — sozinho ou em duelo

A Loja tem a categoria **Puzzles** com jogos que aceitam **1 ou 2 jogadores**:

- **➡️ Setas Escapam:** toque nas setas para fazê-las sair do tabuleiro; só sai quem tem o caminho
  livre até a borda. Tabuleiro sempre solucionável (5×5 clássico ou 7×7 desafio).
- **🎯 Números em Órbita:** clique nos números de 1 a N na ordem enquanto os anéis giram em
  velocidades e direções sorteadas (30 ou 50 números).
- **💡 Caminho de Luz:** acenda todas as casas; cada toque inverte a casa e as quatro vizinhas.
- **🧪 Conta-Gotas:** encha, esvazie e transfira entre duas jarras até a medida-alvo.
- **🔍 Diferenças:** encontre todas as casas diferentes entre duas imagens de símbolos.
- **🎨 Sequência de Cores:** memorize e repita a sequência de cores que cresce a cada rodada.
- **🧱 Torre de Blocos:** encaixe as peças, complete linhas e chegue à meta antes do adversário.
- **🪞 Espelho Quebrado:** em duelo cooperativo, um guia vê o padrão e o outro monta o quebra-cabeça (sozinho também dá para jogar).

Escolhendo **Sozinho**, a sala começa na hora e o tempo limite é o seu desafio. Escolhendo
**2 jogadores**, os dois recebem o mesmo puzzle e a tela fica dividida: sua metade é interativa e
a do oponente mostra o progresso dele em tempo real. Quem terminar primeiro vence.

### Próximos puzzles sugeridos

- **Espelho quebrado:** um dos dois recebe a imagem/padrão original e o outro a versão embaralhada;
  cada um descreve ou clica para reconstruir juntos.
- **Caminho de luz:** acender lâmpadas ligando/desligando cruzamentos no grid até todas ficarem
  acesas (estilo "Lights Out"), com tabuleiros gerados por eliminação gaussiana.
- **Torre de blocos:** encaixar peças de tetrominó contra o relógio, com fila de peças igual para
  os dois no duelo.
- **Sequência de cores (Simon):** memorizar e repetir sequências cada vez mais longas; no duelo,
  cada rodada sorteia a mesma sequência para os dois.
- **Conta-gotas:** dividir volumes entre jarras de capacidades diferentes até atingir a medida-alvo,
  com número mínimo de movimentos.
- **Diferenças:** duas imagens geradas proceduralmente; achar as N diferenças antes do adversário
  (mesma imagem para os dois).


## Rodando local

```bash
bun install          # gera bun.lock (versione-o)
cp .env.example .env # opcional
bun run dev          # API em :3000, web em http://localhost:5173
```

Abra em duas janelas (ou uma anônima) para jogar contra você mesmo: crie uma sala na **Loja** e
abra o link de convite na outra janela.

### Notificações Push (opcional)

```bash
bun run vapid        # cole as chaves no .env e reinicie o server
```

## Docker

```bash
docker compose up --build -d                    # produção local → http://localhost:8080
docker compose -f compose.dev.yml up --build    # dev com hot reload → http://localhost:5173
```

O nginx do web expõe `/health` e `/ready` (proxy para o `/api/health` do backend) para atender ao
contrato de sondas do gerenciador `teintinu-net`, que publica o host `jogos.teintinu.com`.

## Qualidade

```bash
bun test && bun run typecheck && bun run lint
```
