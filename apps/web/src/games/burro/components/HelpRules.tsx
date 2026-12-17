export function HelpRules() {
  return (
    <>
      <p>
        Cada jogador recebe 5 cartas. O objetivo é se livrar de todas — o último que ficar com
        cartas é o <strong>burro</strong>. 🫏
      </p>
      <ul>
        <li>
          Quem puxa a rodada joga qualquer carta. Os demais devem jogar uma carta do{' '}
          <strong>mesmo naipe</strong>.
        </li>
        <li>Sem o naipe, compre do monte até conseguir. Se o monte acabou, você passa a rodada.</li>
        <li>
          A maior carta do naipe (Ás é a maior) vence e puxa a próxima rodada. As cartas jogadas
          saem do jogo.
        </li>
        <li>Quem esvaziar a mão está salvo.</li>
      </ul>
    </>
  );
}
