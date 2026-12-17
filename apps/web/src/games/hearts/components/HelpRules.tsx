export function HelpRules() {
  return (
    <>
      <p>
        4 jogadores, 13 cartas cada. O objetivo é fazer <strong>poucos</strong> pontos.
      </p>
      <h3>Troca</h3>
      <p>
        Antes de cada mão, todos passam 3 cartas ao mesmo tempo: à esquerda, à direita, à frente e,
        na 4ª mão, não há troca.
      </p>
      <h3>Vazas</h3>
      <ul>
        <li>Quem tem o 2♣ abre a primeira vaza. É obrigatório seguir o naipe.</li>
        <li>
          Na primeira vaza não se joga copas nem a dama de espadas (salvo se não houver
          alternativa).
        </li>
        <li>Não se pode puxar copas até alguém "quebrar" as copas descartando uma.</li>
        <li>A maior carta do naipe de saída leva a vaza (Ás é a maior).</li>
      </ul>
      <h3>Pontos</h3>
      <ul>
        <li>Cada carta de copas: 1 ponto. Dama de espadas: 13 pontos.</li>
        <li>
          <strong>Tiro na lua:</strong> quem levar todas as 26 marca 0 e os outros recebem 26 cada.
        </li>
        <li>Quando alguém atinge o limite (100 ou 50), vence quem tiver menos pontos.</li>
      </ul>
    </>
  );
}
