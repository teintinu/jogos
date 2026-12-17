export function HelpRules() {
  return (
    <>
      <p>Cada jogador tem 9 peças. Brancas (criador da sala) começam.</p>
      <h3>1. Colocação</h3>
      <p>Alternadamente, coloque suas peças em pontos vazios.</p>
      <h3>2. Movimento</h3>
      <p>
        Depois de colocar todas, mova uma peça por vez para um ponto vizinho vazio, seguindo as
        linhas.
      </p>
      <h3>3. Voo</h3>
      <p>Com apenas 3 peças, suas peças podem "voar" para qualquer ponto vazio.</p>
      <h3>Trilhas</h3>
      <ul>
        <li>
          Três peças suas alinhadas formam uma <strong>trilha</strong>: remova uma peça do oponente.
        </li>
        <li>
          Peças em trilha só podem ser removidas se todas as do oponente estiverem em trilhas.
        </li>
      </ul>
      <h3>Fim</h3>
      <p>
        Perde quem ficar com menos de 3 peças ou sem movimentos. Empate após 100 jogadas sem
        captura.
      </p>
    </>
  );
}
