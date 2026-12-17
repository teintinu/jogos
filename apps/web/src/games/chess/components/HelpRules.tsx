export function HelpRules() {
  return (
    <>
      <p>Xadrez pelas regras FIDE. Brancas (criador da sala) começam.</p>
      <ul>
        <li>Roque, en passant e promoção (você escolhe a peça) estão implementados.</li>
        <li>
          Xeque-mate vence. Afogamento, 50 lances sem captura/peão, repetição tripla e material
          insuficiente empatam.
        </li>
        <li>
          Para jogar: toque na peça e depois na casa de destino (os pontos azuis mostram os lances
          legais).
        </li>
      </ul>
      <h3>Variante Caracol (Immortal Snail) 🐌</h3>
      <ul>
        <li>
          Um caracol neutro e imortal começa em d5. Ninguém pode capturá-lo nem parar na casa dele,
          e ele bloqueia linhas de ataque.
        </li>
        <li>
          Logo após <strong>cada</strong> lance (duas vezes por rodada), ele anda exatamente 1 casa,
          em qualquer direção, perseguindo o rei de <strong>quem acabou de jogar</strong> pelo menor
          caminho, desviando das peças.
        </li>
        <li>
          Se o caracol pisar na casa de um rei, o dono desse rei <strong>perde na hora</strong>.
        </li>
        <li>
          Dica: a casa contornada em vermelho mostra para onde o caracol iria se você jogasse agora.
        </li>
      </ul>
    </>
  );
}
