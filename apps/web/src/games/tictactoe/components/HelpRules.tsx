export function HelpRules() {
  return (
    <>
      <p>Dois jogadores se alternam marcando casas num tabuleiro 3×3.</p>
      <h3>Clássico</h3>
      <ul>
        <li>
          O criador da sala é o <strong>X</strong> e sempre começa.
        </li>
        <li>Vence quem alinhar três símbolos na horizontal, vertical ou diagonal.</li>
        <li>Se todas as casas forem preenchidas sem alinhamento, é empate.</li>
      </ul>
      <h3>Misère</h3>
      <ul>
        <li>
          Mesmas jogadas, regra invertida: quem alinhar três <strong>perde</strong>.
        </li>
      </ul>
      <h3>Tempo</h3>
      <p>Se o seu relógio zerar, você perde por W.O.</p>
      <div className="mt-3 grid w-24 grid-cols-3 gap-1 text-center font-bold" aria-hidden>
        {['X', 'O', '', '', 'X', 'O', '', '', 'X'].map((c, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: ilustração estática
          <span key={i} className={`rounded bg-felt-800 py-1 ${c === 'X' ? 'text-brass-400' : ''}`}>
            {c || '·'}
          </span>
        ))}
      </div>
    </>
  );
}
