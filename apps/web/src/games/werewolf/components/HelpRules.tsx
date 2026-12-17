export function HelpRules() {
  return (
    <>
      <p>5 a 12 jogadores. Cada um recebe um papel secreto. Usem a <strong>conversa</strong> da sala para debater.</p>
      <ul>
        <li>🐺 <strong>Lobisomens</strong> (1 a 3): conhecem uns aos outros e, à noite, escolhem uma vítima.</li>
        <li>🔮 <strong>Vidente</strong>: à noite descobre se alguém é lobisomem.</li>
        <li>🩺 <strong>Médico</strong>: à noite protege alguém do ataque.</li>
        <li>🧑‍🌾 <strong>Aldeões</strong>: só têm o voto e a lábia.</li>
      </ul>
      <h3>Ciclo</h3>
      <ul>
        <li><strong>Noite:</strong> papéis especiais agem em segredo.</li>
        <li><strong>Dia:</strong> todos os vivos votam em segredo em quem linchar. Empate = ninguém.</li>
        <li>O papel de quem morre é revelado. Eliminados não podem mais falar.</li>
      </ul>
      <h3>Vitória</h3>
      <p>A aldeia vence ao eliminar todos os lobisomens. Os lobisomens vencem quando forem tantos quanto os demais.</p>
      <p>Variante simples: sem vidente nem médico.</p>
    </>
  );
}
