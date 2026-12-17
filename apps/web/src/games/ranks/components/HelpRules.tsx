export function HelpRules() {
  return (
    <>
      <p>Tabuleiro 8×8 com lagos no meio. Cada exército tem 20 peças, posicionadas em segredo nas suas 3 fileiras.</p>
      <h3>Peças (quantidade)</h3>
      <p>
        🚩 Bandeira (1) · 💣 Bomba (3) · 🕵 Espião 1 (1) · Batedor 2 (4) · ⛏ Sapador 3 (3) · Sargento 4 (2) · Tenente 5
        (2) · Capitão 6 · Major 7 · Coronel 8 · ★ Marechal 10.
      </p>
      <h3>Movimento</h3>
      <ul>
        <li>Uma casa por vez, na horizontal ou vertical. O batedor anda quantas casas quiser em linha reta.</li>
        <li>Bombas e bandeira não se movem. Ninguém atravessa os lagos.</li>
      </ul>
      <h3>Combate</h3>
      <ul>
        <li>Mover para a casa inimiga ataca: as duas patentes são reveladas e a maior vence; iguais caem juntas.</li>
        <li>O espião vence o marechal quando é ele quem ataca.</li>
        <li>Quem ataca uma bomba é eliminado — exceto o sapador, que a desarma.</li>
        <li>Capture a bandeira inimiga para vencer (ou deixe o oponente sem movimentos).</li>
      </ul>
      <p>As patentes do inimigo ficam no servidor; você só as vê depois de um combate.</p>
    </>
  );
}
