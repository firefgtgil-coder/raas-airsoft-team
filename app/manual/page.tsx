import { redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import { getSessionUser, formatPhone, whatsappLink } from '@/lib/auth';
import { ensureSeed, getSetting, listAdmins } from '@/lib/seed';

export const dynamic = 'force-dynamic';

export default async function ManualPage() {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user) redirect('/');
  if (user.must_change_password) redirect('/trocar-senha');
  if (user.status === 'pending') redirect('/painel');

  const fee = await getSetting('monthly_fee', 'R$ 20,00');
  const due = await getSetting('fee_due', 'até o último dia do mês');
  const financeName = await getSetting('finance_admin_name', 'Aleixo');
  const admins = await listAdmins();

  return (
    <>
      <Nav user={user} active="/manual" />
      <div className="container doc-wrap">
        <article className="doc">
          <header>
            <h1>Manual de boas-vindas</h1>
            <p className="doc-sub">RAAS AIRSOFT TEAM · Vale do Paraíba — SP</p>
          </header>

          <section>
            <p>
              Parabéns! A partir de agora você é um membro do <strong>RAAS AIRSOFT TEAM</strong>.
              Neste material você encontra tudo o que precisa saber sobre loadout, regras e conduta,
              mensalidades, infrações e ADMs. Em caso de dúvida após a leitura, procure um dos ADMs.
            </p>
            <p><strong>Contamos com a sua honra, comprometimento e amizade, dentro e fora de campo!</strong></p>
            <img src="/images/campo-1.jpg" alt="Operadores do RAAS em campo" />
          </section>

          <section>
            <h2>Nossos valores</h2>
            <p>Honra · Respeito · Comprometimento · Honestidade · Amizade</p>
          </section>

          <section>
            <h2>Integração</h2>
            <p>Todo operador que queira fazer parte do RAAS passa pelo processo abaixo:</p>
            <ul>
              <li>10 jogos como visitante, sem reclamações de conduta moral ou esportiva;</li>
              <li>Após solicitar a entrada, ser aprovado pelos ADMs do time;</li>
              <li>Caso aprovado, 3 jogos como Recruta do RAAS.</li>
            </ul>
            <p>Após aprovado neste processo, você é considerado membro do time RAAS.</p>
          </section>

          <section>
            <h2>Infrações</h2>
            <ul>
              <li>Condenamos todo tipo de brigas, dentro e fora de campo.</li>
              <li>Honra e respeito devem prevalecer — morrer também é honra.</li>
              <li>3 reclamações de nossos operadores em um jogo: o operador é advertido, ou quando um ranger identifica conduta antidesportiva.</li>
              <li>3 jogos seguidos com reclamações: o operador é afastado por 4 jogos (1 mês).</li>
              <li>Reincidência: o operador é expulso.</li>
              <li>Operadores afastados pagam a mensalidade normalmente.</li>
            </ul>
          </section>

          <section>
            <h2>Financeiro</h2>
            <p>Mensalidade: <strong>{fee}</strong></p>
            <p>Pagamento {due}. O financeiro está aos cuidados do ADM {financeName}; a mensalidade deve ser paga a ele.</p>
            <p>3 meses de atraso e o operador é retirado do time.</p>
            <p className="muted">Qualquer dúvida ou solicitação, procure um ADM.</p>
          </section>

          <section>
            <h2>Nosso loadout padrão (multicam)</h2>
            <p>O loadout oficial possui duas variações:</p>
            <ul>
              <li><strong>Completo:</strong> calça e gandola multicam; colete ou plate carrier, com o patch oficial do time;</li>
              <li><strong>PMC:</strong> calça multicam e camisa preta; colete ou plate carrier, com o patch oficial do time.</li>
            </ul>
            <p>
              <strong>Atenção:</strong> o loadout padrão é obrigatório em jogos fora do campo RAAS, quando
              operadores visitarem outros times, em campeonatos e eventos em geral, e em jogos organizados
              pelo RAAS com vários convidados e equipes diferentes. Em domingos normais, o loadout é livre —
              seja criativo e divirta-se.
            </p>
            <img src="/images/campo-2.jpg" alt="Operadores do RAAS em campo" />
          </section>

          <section>
            <h2>Ranger</h2>
            <p>
              Ser ranger em uma partida é uma das obrigações dos ADMs. Um operador pode ser ranger quando
              a função for solicitada por um ADM.
            </p>
          </section>

          <section>
            <h2>Equipamentos</h2>
            <p>
              Toda vez que um operador RAAS adquirir um equipamento, ele deve ser cronado.
              Não esqueça da ponta vermelha ou laranja — ela é obrigatória!
            </p>
          </section>

          <section>
            <h2>Obrigações</h2>
            <ul>
              <li>Pano de morto (vermelho)</li>
              <li>Ponta laranja</li>
              <li>Nota fiscal</li>
              <li>Óculos de segurança</li>
              <li>Honra</li>
            </ul>
          </section>

          <section>
            <h2>ADMs</h2>
            <table>
              <thead><tr><th>ADM</th><th>Função</th><th>Telefone</th><th></th></tr></thead>
              <tbody>
                {admins.map((a) => {
                  const wa = whatsappLink(a.phone);
                  return (
                    <tr key={a.id}>
                      <td><strong>{a.name}</strong></td>
                      <td>{a.role}</td>
                      <td>{formatPhone(a.phone)}</td>
                      <td>{wa && <a href={wa} target="_blank" rel="noreferrer">WhatsApp</a>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </article>
      </div>
    </>
  );
}
