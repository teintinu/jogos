export function HelpRules() {
  return (
    <>
      <p>Dois baralhos (sem coringa). Cada jogador recebe 9 cartas.</p>
      <ul>
        <li>Na sua vez, compre uma carta do monte ou do topo do lixo, e depois descarte uma.</li>
        <li>
          Para <strong>bater</strong>, ao descartar você deve ficar com 9 cartas formando 3 jogos de
          3:
          <ul>
            <li>
              <em>Trinca:</em> três cartas do mesmo valor e naipes diferentes.
            </li>
            <li>
              <em>Sequência:</em> três cartas seguidas do mesmo naipe (Ás pode ser A-2-3 ou Q-K-A).
            </li>
          </ul>
        </li>
        <li>Quem pegar do lixo não pode descartar a mesma carta.</li>
        <li>
          Selecione a carta a descartar: o botão “Bater!” acende quando as outras 9 formam os 3
          jogos.
        </li>
      </ul>
    </>
  );
}
