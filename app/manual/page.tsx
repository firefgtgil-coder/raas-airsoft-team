import { redirect } from 'next/navigation';
import { Oswald, Barlow } from 'next/font/google';
import Nav from '@/components/Nav';
import { getSessionUser, formatPhone, whatsappLink } from '@/lib/auth';
import { ensureSeed, getSetting, listAdmins } from '@/lib/seed';

export const dynamic = 'force-dynamic';

const oswald = Oswald({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-oswald' });
const barlow = Barlow({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-barlow' });

/** Ordem dos ADMs no manual (a mesma do artefato). */
const ADM_ORDER = ['Helmer', 'Ewerton', 'Rodrigo', 'Aleixo', 'Gilberto', 'Matheus', 'João'];

const VALUES: Array<{ name: string; text: string }> = [
  { name: 'Honra', text: 'Acusar o próprio hit, sempre. Morrer também é honra.' },
  { name: 'Respeito', text: 'Honra e respeito devem prevalecer, dentro e fora de campo.' },
  { name: 'Comprometimento', text: 'Comprometimento com o time, dentro e fora de campo.' },
  { name: 'Honestidade', text: 'Honestidade em campo: acusar o próprio hit, sempre.' },
  { name: 'Amizade', text: 'Amizade dentro e fora de campo — contamos com você.' },
];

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
  admins.sort((a, b) => ADM_ORDER.indexOf(a.name) - ADM_ORDER.indexOf(b.name));

  return (
    <>
      <Nav user={user} active="/manual" />
      <div className={`manual ${oswald.variable} ${barlow.variable}`}>
        {/* ===== Hero ===== */}
        <header className="manual-hero">
          <img className="manual-hero-bg" src="/images/campo-1.jpg" alt="Operadores do RAAS em ação" />
          <div className="manual-hero-overlay" />
          <div className="manual-hero-inner">
            <img className="manual-hero-logo" src="/logo.png" alt="Logo RAAS Airsoft Team" />
            <p className="manual-kicker">Manual de boas-vindas</p>
            <h1>
              RAAS Airsoft Team
              <span>Bem-vindo ao time, operador.</span>
            </h1>
            <p className="manual-hero-sub">
              Parabéns! A partir de agora você é um membro do <strong>RAAS Airsoft Team</strong>.
              Neste material você encontra tudo o que precisa saber sobre loadout, regras e conduta,
              mensalidades, infrações e ADMs.
            </p>
            <div className="manual-hero-actions">
              <a className="manual-btn manual-btn-red" href="#integracao">↓ Ler o manual</a>
              <a className="manual-btn manual-btn-ghost" href="/carteirinha">Gerar minha carteirinha</a>
            </div>
            <div className="manual-stats">
              <div className="manual-stat"><b>5</b><span>Valores do time</span></div>
              <div className="manual-stat"><b>10 + 3</b><span>Jogos até virar membro</span></div>
              <div className="manual-stat"><b>{fee}</b><span>Mensalidade</span></div>
              <div className="manual-stat"><b>7</b><span>ADMs à disposição</span></div>
            </div>
          </div>
        </header>

        {/* ===== Boas-vindas ===== */}
        <section id="boas-vindas" className="manual-section">
          <div className="manual-wrap manual-welcome-grid">
            <div>
              <span className="manual-secnum">Início</span>
              <h2>Contamos com a sua <em>honra</em></h2>
              <p className="manual-quote">
                Honra, comprometimento e amizade <span>— dentro e fora de campo.</span>
              </p>
              <p>Em caso de dúvida após a leitura, procure um dos ADMs.</p>
              <nav className="manual-pills" aria-label="Índice do manual">
                <a className="manual-pill" href="#valores">Nossos valores</a>
                <a className="manual-pill" href="#integracao">Integração</a>
                <a className="manual-pill" href="#loadout">Loadout padrão</a>
                <a className="manual-pill" href="#seguranca">Equipamentos e segurança</a>
                <a className="manual-pill" href="#regras">Infrações</a>
                <a className="manual-pill" href="#financeiro">Financeiro</a>
                <a className="manual-pill" href="#adms">ADMs</a>
              </nav>
            </div>
            <figure className="manual-figure">
              <img className="manual-aspect-16-10" src="/images/action.jpg" alt="Três operadores do RAAS em ação CQB urbana" />
              <figcaption>Ação em campo urbano: comunicação, cobertura e respeito às regras de segurança em primeiro lugar.</figcaption>
            </figure>
          </div>
        </section>

        {/* ===== 01 Valores ===== */}
        <section id="valores" className="manual-section manual-alt">
          <div className="manual-wrap">
            <span className="manual-secnum">01</span>
            <h2>Nossos <em>valores</em></h2>
            <p className="manual-lead">Cinco palavras que resumem o que esperamos de cada operador que veste o patch do RAAS.</p>
            <div className="manual-values">
              {VALUES.map((v, i) => (
                <div className="manual-value-row" key={v.name}>
                  <span className="manual-value-num">{String(i + 1).padStart(2, '0')}</span>
                  <h3>{v.name}</h3>
                  <p>{v.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ===== 02 Integração ===== */}
        <section id="integracao" className="manual-section">
          <div className="manual-wrap">
            <span className="manual-secnum">02</span>
            <h2>Como entrar para o <em>RAAS</em></h2>
            <p className="manual-lead">Todo operador que queira fazer parte do RAAS passa pelo processo abaixo:</p>
            <div className="manual-cards-3">
              <article className="manual-step">
                <span className="manual-step-ghost">1</span>
                <span className="manual-step-tag">Etapa 1 · Visitante</span>
                <h3>10 jogos como visitante</h3>
                <p>10 jogos como visitante, <strong>sem reclamações de conduta moral ou esportiva</strong>.</p>
              </article>
              <article className="manual-step">
                <span className="manual-step-ghost">2</span>
                <span className="manual-step-tag">Etapa 2 · Solicitação</span>
                <h3>Aprovação dos ADMs</h3>
                <p>Após solicitar a entrada, ser aprovado pelos ADMs do time.</p>
              </article>
              <article className="manual-step manual-step-dark">
                <span className="manual-step-ghost">3</span>
                <span className="manual-step-tag">Etapa 3 · Recruta</span>
                <h3>3 jogos como recruta</h3>
                <p>Caso aprovado, 3 jogos como <strong>Recruta do RAAS</strong> — e você se torna membro efetivo do time.</p>
              </article>
            </div>
            <p className="manual-note">
              <strong>Dúvida em qualquer etapa?</strong> Procure um dos ADMs — a lista completa está na seção ADMs, no fim do manual.
            </p>
            <p>Após aprovado neste processo, você é considerado membro do time RAAS.</p>
          </div>
        </section>

        {/* ===== 03 Loadout ===== */}
        <section id="loadout" className="manual-section manual-alt">
          <div className="manual-wrap">
            <span className="manual-secnum">03</span>
            <h2>Loadout padrão <em>Multicam</em></h2>
            <p className="manual-lead">O loadout oficial possui duas variações:</p>
            <div className="manual-loadout-grid">
              <article className="manual-loadout">
                <img src="/images/team.jpg" alt="Operadores do RAAS perfilados em galpão com o loadout Completo" />
                <div className="manual-loadout-body">
                  <h3>Completo <span className="manual-seal">Padrão oficial</span></h3>
                  <ul>
                    <li>Calça e gandola multicam</li>
                    <li>Colete ou plate carrier</li>
                    <li>Patch oficial do time</li>
                  </ul>
                </div>
              </article>
              <article className="manual-loadout">
                <img src="/images/campo-1.jpg" alt="Operador do RAAS em ação com o loadout PMC" />
                <div className="manual-loadout-body">
                  <h3>PMC <span className="manual-seal manual-seal-dark">Variação</span></h3>
                  <ul>
                    <li>Calça multicam e camisa preta</li>
                    <li>Colete ou plate carrier</li>
                    <li>Patch oficial do time</li>
                  </ul>
                </div>
              </article>
            </div>
            <div className="manual-must">
              <h3><span>Atenção</span>Quando o padrão é obrigatório</h3>
              <ul>
                <li>Jogos fora do campo RAAS, ou quando operadores visitarem outros times.</li>
                <li>Campeonatos e eventos em geral.</li>
                <li>Jogos organizados pelo RAAS em nosso campo, ou com vários convidados e equipes diferentes.</li>
              </ul>
              <p className="manual-must-foot">Domingo normal? Loadout livre. Seja criativo e divirta-se.</p>
            </div>
          </div>
        </section>

        {/* ===== 04 Equipamentos e segurança ===== */}
        <section id="seguranca" className="manual-section">
          <div className="manual-wrap manual-safety-grid">
            <figure className="manual-figure manual-sticky">
              <img src="/images/operator.jpg" alt="Operador do RAAS conferindo o equipamento" />
              <figcaption>Óculos de segurança e equipamento conferido antes de entrar em campo: sem exceção.</figcaption>
            </figure>
            <div>
              <span className="manual-secnum">04</span>
              <h2>Equipamentos e segurança</h2>
              <p className="manual-lead">
                Toda vez que um operador RAAS adquirir um equipamento, ele deve ser cronado.
                Não esqueça da ponta vermelha ou laranja — ela é obrigatória!
              </p>
              <ul className="manual-safety-list">
                <li><span className="manual-safety-icon">C</span><div><b>Cronagem obrigatória</b><span>Todo equipamento adquirido deve ser cronado antes de entrar em campo.</span></div></li>
                <li><span className="manual-safety-icon">P</span><div><b>Ponta vermelha ou laranja</b><span>A ponta vermelha ou laranja é obrigatória em todos os equipamentos.</span></div></li>
                <li><span className="manual-safety-icon">P</span><div><b>Pano de morto (vermelho)</b><span>Leve sempre o pano de morto vermelho.</span></div></li>
                <li><span className="manual-safety-icon">Ó</span><div><b>Óculos de segurança</b><span>Sem óculos de segurança, sem jogo.</span></div></li>
                <li><span className="manual-safety-icon">N</span><div><b>Nota fiscal do equipamento</b><span>Transporte o equipamento com a nota fiscal.</span></div></li>
                <li><span className="manual-safety-icon">H</span><div><b>Honra</b><span>Honra dentro e fora de campo, sempre.</span></div></li>
              </ul>
            </div>
          </div>
        </section>

        {/* ===== 05 Infrações ===== */}
        <section id="regras" className="manual-section manual-alt">
          <div className="manual-wrap">
            <span className="manual-secnum">05</span>
            <h2>Regras e infrações</h2>
            <p className="manual-lead">Honra e respeito devem prevalecer — morrer também é honra.</p>
            <div className="manual-rung">
              <div className="manual-rung-num">Nível<b>1</b></div>
              <div>
                <h3>Advertência</h3>
                <p>3 reclamações de nossos operadores em um jogo — ou conduta antidesportiva identificada por um ranger.</p>
              </div>
              <span className="manual-rung-penalty">Advertido</span>
            </div>
            <div className="manual-rung manual-rung-2">
              <div className="manual-rung-num">Nível<b>2</b></div>
              <div>
                <h3>Afastamento</h3>
                <p>Reclamações em 3 jogos seguidos. O operador é afastado por 4 jogos (1 mês) e a mensalidade continua devida.</p>
              </div>
              <span className="manual-rung-penalty">4 jogos · 1 mês</span>
            </div>
            <div className="manual-rung manual-rung-3">
              <div className="manual-rung-num">Nível<b>3</b></div>
              <div>
                <h3>Expulsão</h3>
                <p>Reincidência após o afastamento.</p>
              </div>
              <span className="manual-rung-penalty">Expulso do time</span>
            </div>
            <div className="manual-rule-grid">
              <div className="manual-rule-box">
                <h3>O ranger manda no jogo</h3>
                <p>
                  Ser ranger em uma partida é uma das obrigações dos ADMs. Um operador pode ser ranger
                  quando a função for solicitada por um ADM.
                </p>
              </div>
              <div className="manual-rule-box">
                <h3>Briga não tem vez</h3>
                <p>
                  Condenamos todo tipo de brigas, dentro e fora de campo. Honra e respeito devem prevalecer.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ===== 06 Financeiro ===== */}
        <section id="financeiro" className="manual-section">
          <div className="manual-wrap">
            <span className="manual-secnum">06</span>
            <h2>Financeiro</h2>
            <p className="manual-lead">Transparente e sem mistério: a mensalidade mantém o time funcionando.</p>
            <div className="manual-finance-grid">
              <div className="manual-price-card">
                <div className="manual-price">{fee} <span>/ mês</span></div>
                <ul className="manual-price-rows">
                  <li><span>Vencimento</span><b>{due}</b></li>
                  <li><span>Responsável</span><b>ADM {financeName}</b></li>
                  <li><span>Pagamento</span><b>Direto ao financeiro</b></li>
                  <li><span>Atraso de 3 meses</span><b>Operador retirado do time</b></li>
                </ul>
              </div>
              <div className="manual-side-card">
                <h3>Dúvidas sobre pagamento?</h3>
                <p>O financeiro está aos cuidados do ADM {financeName}; a mensalidade deve ser paga a ele.</p>
                <p>Qualquer dúvida ou solicitação, procure um ADM.</p>
                <p className="manual-flag">Mensalidade em dia = patch garantido.</p>
              </div>
            </div>
          </div>
        </section>

        {/* ===== 07 ADMs ===== */}
        <section id="adms" className="manual-section manual-alt">
          <div className="manual-wrap">
            <span className="manual-secnum">07</span>
            <h2>Os <em>ADMs</em> do time</h2>
            <p className="manual-lead">São eles que aprovam novos membros, atuam como rangers, cuidam do financeiro e mantêm o RAAS de pé.</p>
            <div className="manual-adm-grid">
              {admins.map((a) => {
                const wa = whatsappLink(a.phone);
                return (
                  <article className="manual-adm" key={a.id}>
                    <div className={`manual-adm-initial${a.is_finance ? ' manual-adm-initial-red' : ''}`}>
                      {a.name.charAt(0)}
                    </div>
                    <h3>{a.name}</h3>
                    <p className="manual-adm-role">{a.role}</p>
                    <p className="manual-adm-phone">{formatPhone(a.phone)}</p>
                    {wa && <a href={wa} target="_blank" rel="noreferrer">WhatsApp</a>}
                  </article>
                );
              })}
              <article className="manual-adm manual-adm-teaser">
                <h3>Você, em breve?</h3>
                <p>10 jogos de visitante + 3 de recruta e o próximo nome pode ser o seu.</p>
              </article>
            </div>
          </div>
        </section>

        {/* ===== 08 Carteirinha ===== */}
        <section id="carteirinha" className="manual-section manual-dark">
          <div className="manual-wrap">
            <span className="manual-secnum">08</span>
            <h2>Carteirinha do <em>operador</em></h2>
            <p className="manual-lead">
              Sua carteirinha oficial do RAAS: nome de guerra, classe, nível, XP e validade — gerada na hora
              e pronta para baixar em PNG e imprimir.
            </p>
            <div className="manual-card-cta">
              <p>
                Gere a sua carteirinha com os seus dados de operador: nome de guerra, classe, nível e XP.
                A carteirinha é gerada na página própria do gerador.
              </p>
              <a className="manual-btn manual-btn-red" href="/carteirinha">Gerar minha carteirinha</a>
            </div>
          </div>
        </section>

        {/* ===== 09 Pronto para o jogo? ===== */}
        <section id="pronto" className="manual-section">
          <div className="manual-wrap manual-welcome-grid">
            <div>
              <span className="manual-secnum">09</span>
              <h2>Pronto para o <em>jogo?</em></h2>
              <p className="manual-lead">Antes de sair de casa, confira a lista. Se faltar um item, você não entra em campo — simples assim.</p>
              <ul className="manual-check-list">
                <li><b>Pano de morto</b><span>vermelho, no bolso</span></li>
                <li><b>Ponta laranja</b><span>em todos os equipamentos</span></li>
                <li><b>Óculos de segurança</b><span>sem óculos, sem jogo</span></li>
                <li><b>Nota fiscal</b><span>das réplicas, com você</span></li>
                <li><b>Equipamento cronado</b><span>conferido antes do jogo</span></li>
                <li><b>Loadout no padrão</b><span>quando o jogo exigir</span></li>
                <li><b>Mensalidade em dia</b><span>com o ADM {financeName}</span></li>
                <li><b>Honra</b><span>essa não pode faltar nunca</span></li>
              </ul>
            </div>
            <figure className="manual-figure">
              <img className="manual-aspect-16-10" src="/images/campo-2.jpg" alt="Campo do RAAS com estruturas de concreto" />
            </figure>
          </div>
        </section>

        {/* ===== Rodapé ===== */}
        <footer className="manual-footer">
          <div className="manual-footer-inner">
            <div className="manual-footer-brand">
              <img src="/logo.png" alt="Logo RAAS Airsoft Team" />
              <b>RAAS Airsoft Team</b>
            </div>
            <p className="manual-footer-motto">
              Contamos com a sua honra, comprometimento e amizade — dentro e fora de campo.
              Bem-vindo ao time, operador.
            </p>
            <div className="manual-footer-legal">
              <span>Vale do Paraíba · SP · Brasil</span>
              <span>Airsoft é esporte de honra praticado com réplicas de pressão: mantenha a ponta laranja visível e transporte o equipamento com a nota fiscal.</span>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}
