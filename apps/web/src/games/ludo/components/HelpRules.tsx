export function HelpRules() {
  return (
    <>
      <p>2 a 4 jogadores, 4 peões cada. O dado é sorteado pelo servidor no começo da sua vez.</p>
      <ul>
        <li>Para sair da base é preciso tirar <strong>6</strong> (variante rápida: 1 ou 6).</li>
        <li>Os peões dão a volta no tabuleiro e entram no corredor da sua cor até o centro (número exato).</li>
        <li>Tirou 6, joga de novo — mas três 6 seguidos fazem perder a vez.</li>
        <li>Parar sobre um peão adversário sozinho o manda de volta para a base, exceto nas casas seguras (★ e saídas).</li>
        <li>Vence quem levar os 4 peões ao centro.</li>
      </ul>
    </>
  );
}
