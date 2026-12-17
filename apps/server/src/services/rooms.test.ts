import { beforeEach, describe, expect, test } from 'bun:test';
import {
  type ArrowView,
  arrowCanExit,
  type DashboardServerMessage,
  matchViewStatus,
  type RingsView,
  type RoomServerMessage,
  type TrucoView,
} from '@jogos/shared';
import { openDatabase } from '../db/index.ts';
import { RealtimeHub } from '../realtime/hub.ts';
import { Notifier } from './notifier.ts';
import { PlayerService } from './players.ts';
import type { PushService } from './push.ts';
import { RoomService } from './rooms.ts';

function setup() {
  let clock = 1_000_000;
  const db = openDatabase(':memory:');
  const hub = new RealtimeHub();
  const pushed: { playerId: string; status: string }[] = [];
  const fakePush = {
    send: async (playerId: string, p: { status: string }) => {
      pushed.push({ playerId, status: p.status });
      return 1;
    },
  } as unknown as PushService;
  const notifier = new Notifier(hub, fakePush);
  const players = new PlayerService(db);
  const rooms = new RoomService(db, hub, notifier, () => clock);
  const alice = players.register('Alice');
  const bob = players.register('Bob');
  return {
    db,
    hub,
    players,
    rooms,
    pushed,
    alice: alice.player.id,
    aliceToken: alice.token,
    bob: bob.player.id,
    advance: (ms: number) => {
      clock += ms;
    },
  };
}

describe('PlayerService', () => {
  test('token autentica e só o hash é armazenado', () => {
    const s = setup();
    expect(s.players.byAuthHeader(`Bearer ${s.aliceToken}`)?.name).toBe('Alice');
    expect(s.players.byToken('errado')).toBeNull();
    const row = s.db.query('SELECT token_hash FROM players WHERE id = ?').get(s.alice) as {
      token_hash: string;
    };
    expect(row.token_hash).not.toBe(s.aliceToken);
  });
});

describe('RoomService — informação perfeita (fila de mensagens)', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
  });

  const cfg = {
    gameId: 'tictactoe',
    mode: 'async',
    turnTimeoutSec: 86400,
    variant: 'classic',
  } as const;

  test('criar → entrar ativa a sala e dá a vez ao criador', () => {
    const room = s.rooms.create(s.alice, cfg);
    expect(room.status).toBe('waiting');
    const active = s.rooms.join(room.id, s.bob);
    expect(active.status).toBe('active');
    expect(active.currentPlayerId).toBe(s.alice);
    expect(active.turnDeadline).toBeGreaterThan(0);
    // Ninguém com dashboard aberto → criador recebe Push de "Sua vez"
    expect(s.pushed).toContainEqual({ playerId: s.alice, status: 'YOUR_TURN' });
  });

  test('aceita jogadas em ordem, rejeita fora de vez e é idempotente', () => {
    const room = s.rooms.join(s.rooms.create(s.alice, cfg).id, s.bob);
    const body = {
      turnNumber: 1,
      move: { cell: 4 },
      outcome: { kind: 'next', nextPlayerId: s.bob },
    } as const;
    expect(() => s.rooms.submitMove(room.id, s.bob, body)).toThrow('Não é sua vez');
    const r1 = s.rooms.submitMove(room.id, s.alice, body);
    expect(r1.room.currentPlayerId).toBe(s.bob);
    // reenvio do mesmo turno (outbox offline) → idempotente
    expect(s.rooms.submitMove(room.id, s.alice, body).move.turnNumber).toBe(1);
    expect(() =>
      s.rooms.submitMove(room.id, s.bob, {
        ...body,
        turnNumber: 3,
        outcome: { kind: 'next', nextPlayerId: s.alice },
      }),
    ).toThrow('turnNumber esperado');
    expect(s.rooms.listMoves(room.id, s.bob)).toHaveLength(1);
  });

  test('outcome finished encerra a partida', () => {
    const room = s.rooms.join(s.rooms.create(s.alice, cfg).id, s.bob);
    const r = s.rooms.submitMove(room.id, s.alice, {
      turnNumber: 1,
      move: {},
      outcome: { kind: 'finished', winnerId: s.alice },
    });
    expect(r.room.status).toBe('finished');
    expect(r.room.winnerId).toBe(s.alice);
  });

  test('varredura aplica W.O. por tempo e avisa antes', () => {
    const room = s.rooms.join(s.rooms.create(s.alice, cfg).id, s.bob);
    s.advance(86400_000 - 30 * 60_000); // faltam 30 min
    expect(s.rooms.sweepTimeouts()).toEqual({ expired: 0, warned: 1 });
    expect(s.rooms.sweepTimeouts()).toEqual({ expired: 0, warned: 0 });
    s.advance(31 * 60_000);
    expect(s.rooms.sweepTimeouts().expired).toBe(1);
    const done = s.rooms.get(room.id);
    expect(done.status).toBe('finished');
    expect(done.winnerId).toBe(s.bob);
    expect(done.finishReason).toBe('timeout');
  });

  test('dashboard aberto recebe via WS em vez de Push', () => {
    const msgs: DashboardServerMessage[] = [];
    s.hub.addDashboard(s.alice, 'c1', { send: (d) => msgs.push(JSON.parse(d)) });
    s.rooms.join(s.rooms.create(s.alice, cfg).id, s.bob);
    expect(msgs.some((m) => m.type === 'notification' && m.payload.status === 'YOUR_TURN')).toBe(
      true,
    );
    expect(s.pushed.find((p) => p.playerId === s.alice)).toBeUndefined();
  });
});

describe('RoomService — informação oculta (truco)', () => {
  test('cada jogador só recebe a própria mão', () => {
    const s = setup();
    const views: Record<string, TrucoView[]> = { a: [], b: [] };
    s.hub.joinRoom('x', s.alice, 'a', { send: () => {} }); // sala diferente: não recebe nada
    const room = s.rooms.create(s.alice, {
      gameId: 'truco',
      mode: 'sync',
      turnTimeoutSec: 60,
      variant: 'paulista',
    });
    const sink = (k: 'a' | 'b') => ({
      send: (d: string) => {
        const m = JSON.parse(d) as RoomServerMessage;
        if (m.type === 'hidden-view') views[k]?.push(m.view as TrucoView);
      },
    });
    s.hub.joinRoom(room.id, s.alice, 'a', sink('a'));
    s.hub.joinRoom(room.id, s.bob, 'b', sink('b'));
    s.rooms.join(room.id, s.bob);

    const va = views.a?.at(-1) as TrucoView;
    const vb = views.b?.at(-1) as TrucoView;
    expect(va.me).toBe(s.alice);
    expect(vb.me).toBe(s.bob);
    expect(va.myHand).toHaveLength(3);
    expect(JSON.stringify(vb)).not.toContain(JSON.stringify(va.myHand));

    const current = s.rooms.get(room.id).currentPlayerId as string;
    const r = s.rooms.hiddenAction(room.id, current, { type: 'play', cardIndex: 0 });
    expect(r.room.turnNumber).toBe(1);
    expect(r.room.currentPlayerId).not.toBe(current);
    expect(() => s.rooms.hiddenAction(room.id, current, { type: 'play', cardIndex: 0 })).toThrow();
  });
});

describe('RoomService — jogadas simultâneas e lugares', () => {
  test('PPT: ambos ativos; prazo não reinicia para quem ainda não jogou', () => {
    const s = setup();
    const room = s.rooms.create(s.alice, {
      gameId: 'rps',
      mode: 'async',
      turnTimeoutSec: 3600,
      variant: '3',
    });
    const active = s.rooms.join(room.id, s.bob);
    expect(active.activePlayerIds.sort()).toEqual([s.alice, s.bob].sort());
    const deadline = active.turnDeadline;
    s.advance(1000);
    const r = s.rooms.hiddenAction(room.id, s.alice, { type: 'choose', choice: 'pedra' }).room;
    expect(r.activePlayerIds).toEqual([s.bob]);
    expect(r.turnDeadline).toBe(deadline);
  });

  test('timeout com onTimeout joga automaticamente em vez de encerrar', () => {
    const s = setup();
    const room = s.rooms.create(s.alice, {
      gameId: 'rps',
      mode: 'async',
      turnTimeoutSec: 60,
      variant: '5',
    });
    s.rooms.join(room.id, s.bob);
    s.advance(61_000);
    s.rooms.sweepTimeouts();
    const after = s.rooms.get(room.id);
    expect(after.status).toBe('active');
    expect(after.turnNumber).toBe(1);
    expect(after.turnDeadline).toBe(1_000_000 + 61_000 + 60_000); // prazo reiniciado
  });

  test('lugares: sala de 3 só começa com 3 jogadores', () => {
    const s = setup();
    const carol = s.players.register('Carol').player.id;
    const room = s.rooms.create(s.alice, {
      gameId: 'wordduel',
      mode: 'async',
      turnTimeoutSec: 3600,
      variant: '1',
      seats: 3,
    });
    expect(s.rooms.join(room.id, s.bob).status).toBe('waiting');
    expect(s.rooms.join(room.id, carol).status).toBe('active');
    expect(() =>
      s.rooms.create(s.alice, {
        gameId: 'wordduel',
        mode: 'async',
        turnTimeoutSec: 3600,
        variant: '1',
        seats: 9,
      }),
    ).toThrow('Número de jogadores');
  });

  test('chat só para membros e chega por WS', () => {
    const s = setup();
    const room = s.rooms.create(s.alice, {
      gameId: 'rps',
      mode: 'sync',
      turnTimeoutSec: 60,
      variant: '3',
    });
    const got: string[] = [];
    s.hub.joinRoom(room.id, s.alice, 'c1', { send: (d) => got.push(d) });
    s.rooms.postChat(room.id, s.alice, 'olá!');
    expect(got.some((d) => d.includes('olá!'))).toBe(true);
    expect(() => s.rooms.postChat(room.id, s.bob, 'oi')).toThrow('não está nesta sala');
    expect(s.rooms.listChat(room.id, s.alice)).toHaveLength(1);
  });

  test('mensagem de chat chega no WS do Dashboard dos outros (contador fora da sala)', () => {
    const s = setup();
    const room = s.rooms.join(
      s.rooms.create(s.alice, {
        gameId: 'tictactoe',
        mode: 'async',
        turnTimeoutSec: 3600,
        variant: 'classic',
      }).id,
      s.bob,
    );
    const bobDash: string[] = [];
    const aliceDash: string[] = [];
    s.hub.addDashboard(s.bob, 'd1', { send: (d) => bobDash.push(d) });
    s.hub.addDashboard(s.alice, 'd2', { send: (d) => aliceDash.push(d) });
    s.rooms.postChat(room.id, s.alice, 'bora?');
    const got = bobDash.map((d) => JSON.parse(d)).find((m) => m.type === 'chat');
    expect(got?.message.text).toBe('bora?');
    expect(got?.gameId).toBe('tictactoe');
    expect(aliceDash.some((d) => d.includes('"type":"chat"'))).toBe(false); // quem enviou não conta
  });
});

describe('RoomService — revanche', () => {
  test('todos aceitam → mesma sala recomeça, assentos rodam e a série acumula', () => {
    const s = setup();
    const cfg = {
      gameId: 'tictactoe',
      mode: 'async',
      turnTimeoutSec: 3600,
      variant: 'classic',
    } as const;
    const room = s.rooms.join(s.rooms.create(s.alice, cfg).id, s.bob);
    s.rooms.submitMove(room.id, s.alice, {
      turnNumber: 1,
      move: {},
      outcome: { kind: 'finished', winnerId: s.alice },
    });
    expect(() => s.rooms.rematch(room.id, s.alice)).not.toThrow();
    let r = s.rooms.get(room.id);
    expect(r.status).toBe('finished');
    expect(r.rematchVotes).toEqual([s.alice]);
    r = s.rooms.rematch(room.id, s.bob);
    expect(r.status).toBe('active');
    expect(r.matchNumber).toBe(2);
    expect(r.turnNumber).toBe(0);
    expect(r.players[0]?.id).toBe(s.bob); // agora o Bob começa
    expect(r.currentPlayerId).toBe(s.bob);
    expect(r.series[s.alice]).toBe(1);
    expect(s.rooms.listMoves(room.id, s.alice)).toHaveLength(0);
  });

  test('revanche em jogo com estado no servidor reinicia o engine', () => {
    const s = setup();
    const room = s.rooms.join(
      s.rooms.create(s.alice, { gameId: 'rps', mode: 'sync', turnTimeoutSec: 60, variant: '3' }).id,
      s.bob,
    );
    s.rooms.resign(room.id, s.alice);
    s.rooms.rematch(room.id, s.alice);
    const r = s.rooms.rematch(room.id, s.bob);
    expect(r.status).toBe('active');
    expect((s.rooms.hiddenView(room.id, s.alice) as { rounds: unknown[] }).rounds).toHaveLength(0);
    expect(r.series[s.bob]).toBe(1);
  });
});

describe('RoomService — continuar jogando / trocar de jogo', () => {
  const ttt = {
    gameId: 'tictactoe',
    mode: 'async',
    turnTimeoutSec: 3600,
    variant: 'classic',
  } as const;
  function finished() {
    const s = setup();
    const room = s.rooms.join(s.rooms.create(s.alice, ttt).id, s.bob);
    s.rooms.resign(room.id, s.bob);
    return { s, roomId: room.id };
  }

  test('convite com outro jogo: o outro vê o convite como ação pendente e recebe aviso', () => {
    const { s, roomId } = finished();
    const got: string[] = [];
    s.hub.addDashboard(s.bob, 'd1', { send: (d) => got.push(d) });
    const r = s.rooms.rematch(roomId, s.alice, {
      config: { gameId: 'connect4', mode: 'sync', turnTimeoutSec: 60, variant: 'classic' },
    });
    expect(r.status).toBe('finished');
    expect(r.rematchProposal?.config.gameId).toBe('connect4');
    expect(r.rematchProposal?.accepted).toEqual([s.alice]);
    expect(matchViewStatus(r, s.bob)).toBe('YOUR_TURN');
    expect(matchViewStatus(r, s.alice)).toBe('FINISHED');
    expect(got.some((d) => d.includes('convidou') && d.includes('Lig 4'))).toBe(true);

    const r2 = s.rooms.rematch(roomId, s.bob, { accept: true });
    expect(r2.status).toBe('active');
    expect(r2.gameId).toBe('connect4');
    expect(r2.mode).toBe('sync');
    expect(r2.turnTimeoutSec).toBe(60);
    expect(r2.matchNumber).toBe(2);
    expect(r2.rematchProposal).toBeNull();
    expect(r2.series[s.alice]).toBe(1);
  });

  test('trocar para jogo de servidor inicia o engine; recusar apaga o convite', () => {
    const { s, roomId } = finished();
    s.rooms.rematch(roomId, s.bob, {
      config: { gameId: 'rps', mode: 'sync', turnTimeoutSec: 60, variant: '3' },
    });
    const declined = s.rooms.rematch(roomId, s.alice, { accept: false });
    expect(declined.rematchProposal).toBeNull();
    expect(declined.rematchVotes).toEqual([]);

    s.rooms.rematch(roomId, s.bob, {
      config: { gameId: 'rps', mode: 'sync', turnTimeoutSec: 60, variant: '3' },
    });
    const r = s.rooms.rematch(roomId, s.alice);
    expect(r.gameId).toBe('rps');
    expect((s.rooms.hiddenView(roomId, s.alice) as { rounds: unknown[] }).rounds).toHaveLength(0);
  });

  test('contraproposta substitui o convite; jogo incompatível com o nº de jogadores é recusado', () => {
    const { s, roomId } = finished();
    s.rooms.rematch(roomId, s.alice);
    const r = s.rooms.rematch(roomId, s.bob, {
      config: { gameId: 'reversi', mode: 'async', turnTimeoutSec: 86400, variant: 'classic' },
    });
    expect(r.rematchProposal?.by).toBe(s.bob);
    expect(r.rematchProposal?.accepted).toEqual([s.bob]);
    expect(() =>
      s.rooms.rematch(roomId, s.alice, {
        config: { gameId: 'hearts', mode: 'async', turnTimeoutSec: 3600, variant: '100' },
      }),
    ).toThrow('não pode ser jogado por 2');
  });

  test('sala aguardando: quem criou troca o jogo; outros não', () => {
    const s = setup();
    const room = s.rooms.create(s.alice, ttt);
    const r = s.rooms.updateConfig(room.id, s.alice, {
      gameId: 'ludo',
      mode: 'async',
      turnTimeoutSec: 3600,
      variant: 'classico',
      seats: 3,
    });
    expect(r.gameId).toBe('ludo');
    expect(r.maxPlayers).toBe(3);
    expect(r.status).toBe('waiting');
    s.rooms.join(room.id, s.bob);
    expect(() => s.rooms.updateConfig(room.id, s.bob, ttt)).toThrow('Só quem criou');
    // voltar para 2 lugares com 2 jogadores na sala → começa
    const started = s.rooms.updateConfig(room.id, s.alice, ttt);
    expect(started.status).toBe('active');
    expect(started.gameId).toBe('tictactoe');
  });
});

describe('RoomService — tempo por jogada', () => {
  test('vale só quando todos aceitam e reinicia o prazo do turno', () => {
    const s = setup();
    const cfg = {
      gameId: 'tictactoe',
      mode: 'async',
      turnTimeoutSec: 86400,
      variant: 'classic',
    } as const;
    const room = s.rooms.join(s.rooms.create(s.alice, cfg).id, s.bob);
    s.advance(5000);
    let r = s.rooms.proposeTimeout(room.id, s.bob, 60);
    expect(r.turnTimeoutSec).toBe(86400);
    expect(r.timeoutProposal).toEqual({ seconds: 60, by: s.bob, accepted: [s.bob] });
    r = s.rooms.proposeTimeout(room.id, s.alice, 60);
    expect(r.turnTimeoutSec).toBe(60);
    expect(r.timeoutProposal).toBeNull();
    expect(r.turnDeadline).toBe(1_005_000 + 60_000);
  });
  test('recusa limpa a proposta; contraproposta substitui', () => {
    const s = setup();
    const cfg = {
      gameId: 'tictactoe',
      mode: 'sync',
      turnTimeoutSec: 60,
      variant: 'classic',
    } as const;
    const room = s.rooms.join(s.rooms.create(s.alice, cfg).id, s.bob);
    s.rooms.proposeTimeout(room.id, s.alice, 30);
    expect(s.rooms.proposeTimeout(room.id, s.bob, 300).timeoutProposal?.by).toBe(s.bob);
    expect(s.rooms.proposeTimeout(room.id, s.alice, null).timeoutProposal).toBeNull();
    expect(() => s.rooms.proposeTimeout(room.id, s.alice, 1)).toThrow('intervalo');
  });
});

describe('RoomService — puzzles (solo e duelo de tela dividida)', () => {
  test('sala solo já nasce ativa e entrega a visão inicial', () => {
    const s = setup();
    const room = s.rooms.create(s.alice, {
      gameId: 'arrows',
      mode: 'sync',
      turnTimeoutSec: 300,
      variant: 'classico',
      seats: 1,
    });
    expect(room.status).toBe('active');
    expect(room.maxPlayers).toBe(1);
    expect(room.activePlayerIds).toEqual([s.alice]);
    const view = s.rooms.hiddenView(room.id, s.alice) as ArrowView;
    expect(view.me).toBe(s.alice);
    expect(view.players).toEqual([s.alice]);
    expect(view.puzzle.arrows.length).toBeGreaterThan(0);
    expect(view.progress[s.alice]).toEqual({ removed: [], finished: false });
  });

  test('duelo de setas: ambos agem, cada um no seu progresso; quem termina vence', () => {
    const s = setup();
    const room = s.rooms.create(s.alice, {
      gameId: 'arrows',
      mode: 'sync',
      turnTimeoutSec: 300,
      variant: 'classico',
      seats: 2,
    });
    const active = s.rooms.join(room.id, s.bob);
    expect(active.status).toBe('active');
    expect(active.activePlayerIds).toEqual([s.alice, s.bob]);

    // Alice tira uma seta livre; o progresso dela aparece na visão de Bob.
    const before = s.rooms.hiddenView(room.id, s.alice) as ArrowView;
    const free = before.puzzle.arrows.find((a) => arrowCanExit(before.puzzle, a.id, []));
    if (!free) throw new Error('puzzle sem seta livre');
    s.rooms.hiddenAction(room.id, s.alice, { type: 'tap', arrow: free.id });
    const bobView = s.rooms.hiddenView(room.id, s.bob) as ArrowView;
    expect(bobView.progress[s.alice]?.removed).toEqual([free.id]);
    expect(bobView.progress[s.bob]?.removed).toEqual([]);

    // Bob também tira uma seta (o progresso dele é independente).
    const bobFree = bobView.puzzle.arrows.find((a) =>
      arrowCanExit(bobView.puzzle, a.id, bobView.progress[s.bob]?.removed ?? []),
    );
    if (!bobFree) throw new Error('puzzle sem seta livre para Bob');
    s.rooms.hiddenAction(room.id, s.bob, { type: 'tap', arrow: bobFree.id });

    // Alice termina o puzzle inteiro e a sala encerra com ela vencedora.
    let room2 = s.rooms.get(room.id);
    let aliceView = s.rooms.hiddenView(room.id, s.alice) as ArrowView;
    while (!aliceView.progress[s.alice]?.finished) {
      const next = aliceView.puzzle.arrows.find(
        (a) =>
          !aliceView.progress[s.alice]?.removed.includes(a.id) &&
          arrowCanExit(aliceView.puzzle, a.id, aliceView.progress[s.alice]?.removed ?? []),
      );
      if (!next) throw new Error('sem seta livre');
      const res = s.rooms.hiddenAction(room.id, s.alice, { type: 'tap', arrow: next.id });
      room2 = res.room;
      aliceView = res.view as ArrowView;
    }
    expect(room2.status).toBe('finished');
    expect(room2.winnerIds).toEqual([s.alice]);
    expect(room2.finishReason).toBe('normal');
    expect(() => s.rooms.hiddenAction(room.id, s.bob, { type: 'tap', arrow: free.id })).toThrow(
      'não está ativa',
    );
  });

  test('duelo de anéis: visão de um mostra o próximo número do outro', () => {
    const s = setup();
    const room = s.rooms.create(s.alice, {
      gameId: 'rings',
      mode: 'sync',
      turnTimeoutSec: 300,
      variant: '30',
      seats: 2,
    });
    s.rooms.join(room.id, s.bob);
    s.rooms.hiddenAction(room.id, s.bob, { type: 'pick', value: 1 });
    s.rooms.hiddenAction(room.id, s.bob, { type: 'pick', value: 2 });
    const aliceView = s.rooms.hiddenView(room.id, s.alice) as RingsView;
    expect(aliceView.progress[s.bob]?.next).toBe(3);
    expect(aliceView.progress[s.alice]?.next).toBe(1);
    // Número errado conta erro sem encerrar nem avançar.
    const res = s.rooms.hiddenAction(room.id, s.alice, { type: 'pick', value: 30 });
    expect((res.view as RingsView).progress[s.alice]).toEqual({
      next: 1,
      mistakes: 1,
      finished: false,
    });
  });

  test('sala solo de anéis termina quando a sequência completa e vence sozinho', () => {
    const s = setup();
    const room = s.rooms.create(s.alice, {
      gameId: 'rings',
      mode: 'sync',
      turnTimeoutSec: 300,
      variant: '30',
      seats: 1,
    });
    let view = s.rooms.hiddenView(room.id, s.alice) as RingsView;
    for (let n = 1; n <= view.puzzle.count; n++) {
      const res = s.rooms.hiddenAction(room.id, s.alice, { type: 'pick', value: n });
      view = res.view as RingsView;
      if (n === view.puzzle.count) {
        expect(res.room.status).toBe('finished');
        expect(res.room.winnerIds).toEqual([s.alice]);
      }
    }
    expect(view.progress[s.alice]?.finished).toBe(true);
  });
});
