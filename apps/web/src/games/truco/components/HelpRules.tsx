export function HelpRules() {
  return (
    <>
      <p>
        Truco Paulista 1×1 com baralho de 40 cartas (sem 8, 9 e 10). Partida até{' '}
        <strong>12 pontos</strong>.
      </p>
      <h3>Força das cartas</h3>
      <p>Da mais fraca para a mais forte: 4, 5, 6, 7, Q, J, K, A, 2, 3.</p>
      <h3>Vira e manilhas</h3>
      <ul>
        <li>
          Após distribuir 3 cartas a cada um, uma carta é virada na mesa: a <em>vira</em>.
        </li>
        <li>
          A carta imediatamente acima da vira é a <strong>manilha</strong> e vence todas as outras.
          Ex.: vira 7 → manilha é Q.
        </li>
        <li>Entre manilhas: ♦ ouros &lt; ♠ espadas &lt; ♥ copas &lt; ♣ paus (zap).</li>
      </ul>
      <h3>Vazas</h3>
      <ul>
        <li>Cada mão tem até 3 vazas; quem vencer 2 leva a mão.</li>
        <li>Empate na 1ª vaza: quem vencer a 2ª leva. Empate depois: vale quem venceu a 1ª.</li>
      </ul>
      <h3>Truco</h3>
      <ul>
        <li>Na sua vez você pode pedir Truco (a mão passa a valer 3), e depois 6, 9 e 12.</li>
        <li>
          O oponente aceita (a mão passa a valer o novo valor) ou corre (você ganha o valor atual).
        </li>
        <li>Quem pediu não pode pedir de novo até o oponente pedir.</li>
      </ul>
      <h3>Segurança</h3>
      <p>
        As cartas do oponente nunca chegam ao seu navegador: o servidor guarda o baralho e envia a
        cada jogador apenas o que ele pode ver.
      </p>
    </>
  );
}
