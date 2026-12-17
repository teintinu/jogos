export function HelpRules() {
  return (
    <>
      <p>
        Baralho de 40 cartas. Cada jogador tem sempre 3 cartas na mão. Com 4 jogadores, joga-se em
        duplas.
      </p>
      <ul>
        <li>
          Uma carta é virada para definir o <strong>trunfo</strong>; ela fica sob o monte e é a
          última a ser comprada.
        </li>
        <li>
          Não é obrigatório seguir o naipe. Leva a vaza o maior trunfo ou, sem trunfo, a maior carta
          do naipe de saída.
        </li>
        <li>Depois de cada vaza, quem venceu compra primeiro e começa a próxima.</li>
        <li>Força e pontos como na Sueca: Ás 11, 7 10, Rei 4, Valete 3, Dama 2 (total 120).</li>
        <li>Quem fizer mais pontos vence a mão; a partida vai até 2 mãos vencidas.</li>
      </ul>
    </>
  );
}
