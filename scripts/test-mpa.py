#!/usr/bin/env python3
"""Teste funcional MPA (sem JS) do site RAAS — simula o navegador enviando os
forms com os hidden inputs $ACTION_* que o React renderiza no HTML."""
import re, html, urllib.request, urllib.error, http.cookiejar, json, sys

BASE = 'http://localhost:3000'
IDS = json.load(open('/tmp/action-ids.json'))
PASS = 0
FAIL = 0

def check(name, ok):
    global PASS, FAIL
    if ok:
        print(f'PASS: {name}'); PASS += 1
    else:
        print(f'FAIL: {name}'); FAIL += 1

class Browser:
    def __init__(self):
        self.cj = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.cj))

    def get(self, path):
        return self.opener.open(BASE + path).read().decode()

    def post_form(self, path, fields):
        boundary = '----testboundary9876'
        parts = []
        for k, v in fields.items():
            parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n')
        body = (''.join(parts) + f'--{boundary}--\r\n').encode()
        req = urllib.request.Request(BASE + path, data=body, method='POST',
            headers={'Content-Type': f'multipart/form-data; boundary={boundary}'})
        try:
            resp = self.opener.open(req)
            return resp.status, resp.read().decode()
        except urllib.error.HTTPError as e:
            return e.code, e.read().decode()

def hidden_for(action_id, state='[{"ok":true}]', key='k742793850'):
    """Hidden inputs do formato que o React renderiza para useFormState."""
    return {
        '$ACTION_REF_1': '',
        '$ACTION_1:0': json.dumps({'id': action_id, 'bound': '$@1'}, separators=(',', ':')),
        '$ACTION_1:1': state,
        '$ACTION_KEY': key,
    }

def hidden_plain(action_id, key='k742793850'):
    """Hidden inputs para actions simples (só FormData)."""
    return {
        '$ACTION_REF_1': '',
        '$ACTION_1:0': json.dumps({'id': action_id, 'bound': '$@1'}, separators=(',', ':')),
        '$ACTION_KEY': key,
    }

def extract_form(html_text, marker):
    """Extrai os hidden inputs do form que contém `marker` no HTML."""
    forms = re.findall(r'<form[^>]*>(.*?)</form>', html_text, re.S)
    for f in forms:
        if marker in f:
            out = {}
            for name, value in re.findall(r'<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/?>', f):
                out[name] = html.unescape(value or '')
            return out
    return None

def has_session(br):
    return any(c.name == 'raas_session' for c in br.cj)

# ---------- 1. Claim do Gilberto (admin_id=1) e do Helmer (admin_id=2) ----------
br = Browser()
fields = hidden_for(IDS['claimAdminAction'])
fields.update({'admin_id': '1', 'username': 'gilberto', 'password': 'SenhaTeste123', 'password2': 'SenhaTeste123'})
st, body = br.post_form('/', fields)
check('claim do Gilberto cria sessão', has_session(br))
check('claim redireciona para o painel ADM', 'Painel ADM' in body)
fresh = Browser()
gate = fresh.get('/')
check('Gilberto não aparece mais no primeiro acesso', '>Gilberto<' not in gate)
check('portão ainda mostra os outros 6 ADMs', '>Helmer<' in gate and '>Aleixo<' in gate)

br_helmer = Browser()
fields = hidden_for(IDS['claimAdminAction'])
fields.update({'admin_id': '2', 'username': 'helmer', 'password': 'SenhaTeste123', 'password2': 'SenhaTeste123'})
st, body = br_helmer.post_form('/', fields)
check('claim do Helmer cria sessão', has_session(br_helmer))
fresh2 = Browser()
gate2 = fresh2.get('/')
check('Helmer não aparece mais no primeiro acesso', '>Helmer<' not in gate2)

# ---------- 2. Login do Helmer com usuário e senha ----------
br_login = Browser()
page = br_login.get('/')
login_hidden = extract_form(page, 'name="username"')
assert login_hidden, 'form de login não achado'
login_hidden.update({'username': 'helmer', 'password': 'SenhaTeste123'})
st, body = br_login.post_form('/', login_hidden)
check('login do Helmer cria sessão', has_session(br_login))
check('login leva ao painel ADM', 'Painel ADM' in body)

# br (Gilberto) é o admin usado no restante do teste
br2 = br

# ---------- 3. Cadastro de operador ----------
br3 = Browser()
fields = hidden_for(IDS['registerOperatorAction'])
fields.update({'display_name': 'Teste Operador', 'phone': '12999998888',
               'username': 'testeop', 'password': 'SenhaTeste123', 'password2': 'SenhaTeste123'})
st, body = br3.post_form('/', fields)
check('cadastro de operador cria sessão', has_session(br3))
check("operador pendente vê 'Cadastro em análise'", 'Cadastro em análise' in body)
admin_page = br2.get('/admin')
check('aviso de cadastro chega ao painel ADM', 'Teste Operador' in admin_page)

# ---------- 4. Aprovação ----------
# extrai o form de aprovar da página do admin
form = extract_form(admin_page, 'Aprovar')
assert form is not None, 'form de aprovar não achado'
import subprocess
opid = subprocess.check_output(["psql", "-h", "localhost", "-U", "raas", "-d", "raas", "-t", "-A",
                                "-c", "SELECT id FROM users WHERE username='testeop';"],
                               env={'PGPASSWORD': 'raas_dev', 'PATH': '/usr/bin:/bin'}).decode().strip()
form['user_id'] = opid
form['class'] = 'Operador'
st, body = br2.post_form('/admin', form)
painel = br3.get('/painel')
check('operador aprovado vê o painel', 'Meu painel' in painel)
check('operador aprovado ganha nº RAAS-001', 'RAAS-001' in painel)

# ---------- 5. Arma + cronagem ----------
armas = br3.get('/armas')
form = extract_form(armas, 'Cadastrar arma')
assert form is not None, 'form de arma não achado'
form.update({'name': 'M4 AEG', 'brand': 'Rossi', 'model': 'CM16'})
st, body = br3.post_form('/armas', form)
armas = br3.get('/armas')
check('arma cadastrada aparece', 'M4 AEG' in armas)
check('arma entra na fila de cronagem', 'Aguardando cronagem' in armas)
admin_page = br2.get('/admin')
check('fila de cronagem aparece no painel ADM', 'M4 AEG' in admin_page)
form = extract_form(admin_page, 'Lançar medição')
assert form is not None, 'form de cronagem não achado'
wid = subprocess.check_output(["psql", "-h", "localhost", "-U", "raas", "-d", "raas", "-t", "-A",
                               "-c", "SELECT id FROM weapons WHERE name='M4 AEG';"],
                              env={'PGPASSWORD': 'raas_dev', 'PATH': '/usr/bin:/bin'}).decode().strip()
form.update({'weapon_id': wid, 'fps': '380', 'joules': '1.45', 'measured_at': '2026-12-04'})
st, body = br2.post_form('/admin', form)
armas = br3.get('/armas')
check('cronagem (380 FPS) visível ao dono', '380.0 FPS' in armas)

# ---------- 6. XP + ranking ----------
admin_page = br2.get('/admin')
form = extract_form(admin_page, 'Lançar XP')
assert form is not None, 'form de XP não achado'
form.update({'user_id': opid, 'points': '50', 'reason': 'Teste de XP'})
st, body = br2.post_form('/admin', form)
ranking = br3.get('/ranking')
check('ranking lista o operador', 'Teste Operador' in ranking)
check('ranking mostra 50 XP', '>50<' in ranking)

# ---------- 7. Jogo + presença + MVP ----------
admin_page = br2.get('/admin')
form = extract_form(admin_page, 'Criar jogo')
assert form is not None, 'form de jogo não achado'
form.update({'title': 'Jogo teste', 'event_date': '2026-12-06', 'location': 'Campo RAAS'})
st, body = br2.post_form('/admin', form)
jogos = br3.get('/jogos')
check('jogo criado aparece', 'Jogo teste' in jogos)
form = extract_form(jogos, 'Confirmar presença')
assert form is not None, 'form de presença não achado'
form['going'] = '1'
st, body = br3.post_form('/jogos', form)
jogos = br3.get('/jogos')
check('presença confirmada aparece na lista pública', 'Teste Operador' in jogos)

# ---------- 7b. MVP da semana (segundo operador, voto e contagem) ----------
br7 = Browser()
fields = hidden_for(IDS['registerOperatorAction'])
fields.update({'display_name': 'Segundo Operador', 'phone': '12999997777',
               'username': 'segundoop', 'password': 'SenhaTeste123', 'password2': 'SenhaTeste123'})
st, body = br7.post_form('/', fields)
opid2 = subprocess.check_output(["psql", "-h", "localhost", "-U", "raas", "-d", "raas", "-t", "-A",
                                 "-c", "SELECT id FROM users WHERE username='segundoop';"],
                                env={'PGPASSWORD': 'raas_dev', 'PATH': '/usr/bin:/bin'}).decode().strip()
admin_page = br2.get('/admin')
form = extract_form(admin_page, 'Aprovar')
assert form is not None, 'form de aprovar (2) não achado'
form['user_id'] = opid2
form['class'] = 'Operador'
st, body = br2.post_form('/admin', form)
# Soldado Cego: segundo operador com menos XP (10) que o primeiro (50)
admin_page = br2.get('/admin')
form = extract_form(admin_page, 'Lançar XP')
assert form is not None, 'form de XP (2) não achado'
form.update({'user_id': opid2, 'points': '10', 'reason': 'Teste Soldado Cego'})
st, body = br2.post_form('/admin', form)
ranking = br3.get('/ranking')
# só o HTML visível: o payload RSC no fim da página duplica o conteúdo
vis = ranking[:ranking.rfind('</table>') + len('</table>')]
check('Soldado Cego marca o último do ranking anual', '🙈 Soldado Cego' in vis)
check('Soldado Cego aparece uma só vez (só no anual)', vis.count('🙈 Soldado Cego') == 1)
pos = vis.rfind('Segundo Operador')
row = vis[pos:vis.find('</tr>', pos)]
check('Soldado Cego está na linha do Segundo Operador (10 XP)', 'Soldado Cego' in row)
pos1 = vis.rfind('Teste Operador')
row1 = vis[pos1:vis.find('</tr>', pos1)]
check('Soldado Cego não marca o primeiro do ranking (50 XP)', 'Soldado Cego' not in row1)
check('ranking explica o prêmio de Soldado Cego', 'o último leva o prêmio de Soldado Cego' in vis)
jogos = br3.get('/jogos')
form = extract_form(jogos, 'Vote no MVP do jogo')
assert form is not None, 'form de MVP não achado'
form['voted_id'] = opid2
st, body = br3.post_form('/jogos', form)
jogos = br3.get('/jogos')
check('voto de MVP aparece na contagem', 'Segundo Operador (1)' in jogos)

# ---------- 8. Carteirinha / perfil ----------
cart = br3.get('/carteirinha')
check('carteirinha renderiza', 'Minha carteirinha' in cart)
check('carteirinha mostra nº e classe do membro', 'RAAS-001' in cart and 'Operador' in cart)
check('carteirinha mostra validade real (não "Invalid Date")', 'Invalid Date' not in cart and '04/12/2027' in cart)
check('carteirinha mostra nível e XP', 'Nv. 1' in cart and '50 XP acumulado' in cart)
check('carteirinha é cartão HTML (sem canvas)', '<canvas' not in cart and 'idcard' in cart)
check('carteirinha usa o emblema quadrado (não o logo retrato)',
      '/icons/icon-512.png' in cart
      and '/logo.png' not in cart[cart.find('class="idcard"'):cart.find('Baixar carteirinha')])
check('carteirinha tem botões de baixar e imprimir',
      'Baixar carteirinha (PNG)' in cart and 'Imprimir' in cart)
perfil = br3.get(f'/perfil/{opid}')
check('perfil público mostra a arma', 'M4 AEG' in perfil)

# ---------- 9. Esqueci a senha ----------
br4 = Browser()
page = br4.get('/esqueci-senha')
form = extract_form(page, 'Pedir redefinição')
assert form is not None, 'form de esqueci-senha não achado'
form['username'] = 'testeop'
st, body = br4.post_form('/esqueci-senha', form)
check('pedido de senha registrado', 'Pedido registrado' in body)
admin_page = br2.get('/admin')
check('pedido de senha chega ao painel ADM', 'Pedidos de redefinição de senha (1)' in admin_page or 'testeop' in admin_page)
form = extract_form(admin_page, 'Redefinir senha')
assert form is not None, 'form de redefinir senha não achado'
form.update({'user_id': opid, 'temp_password': 'TempSenha1'})
st, body = br2.post_form('/admin', form)
br5 = Browser()
page = br5.get('/')
login_hidden = extract_form(page, 'name="username"')
login_hidden.update({'username': 'testeop', 'password': 'TempSenha1'})
st, body = br5.post_form('/', login_hidden)
check('login com senha temporária exige troca de senha', 'Trocar senha' in body or 'trocar-senha' in body)
page = br5.get('/trocar-senha')
form = extract_form(page, 'Trocar senha')
assert form is not None, 'form de trocar senha não achado'
form.update({'password': 'NovaSenha123', 'password2': 'NovaSenha123'})
st, body = br5.post_form('/trocar-senha', form)
br6 = Browser()
page = br6.get('/')
login_hidden = extract_form(page, 'name="username"')
login_hidden.update({'username': 'testeop', 'password': 'NovaSenha123'})
st, body = br6.post_form('/', login_hidden)
check('login com a senha nova funciona', has_session(br6))

# ---------- 10. Manual (layout do artefato) e PWA ----------
manual = br3.get('/manual')
check('manual tem hero com as 4 estatísticas',
      'Manual de boas-vindas' in manual and 'Valores do time' in manual
      and 'Jogos até virar membro' in manual and 'Mensalidade' in manual
      and 'ADMs à disposição' in manual and 'R$ 20,00' in manual
      and 'Ler o manual' in manual and 'Gerar minha carteirinha' in manual)
secnums = [f'<span class="manual-secnum">{n:02d}</span>' for n in range(1, 10)]
pos = [manual.find(s) for s in secnums]
check('manual tem as 9 seções numeradas em ordem', all(p >= 0 for p in pos) and pos == sorted(pos))
heads = ['<h2>Nossos <em>valores</em></h2>', '<h2>Como entrar para o <em>RAAS</em></h2>',
         '<h2>Loadout padrão <em>Multicam</em></h2>', '<h2>Equipamentos e segurança</h2>',
         '<h2>Regras e infrações</h2>', '<h2>Financeiro</h2>',
         '<h2>Os <em>ADMs</em> do time</h2>', '<h2>Carteirinha do <em>operador</em></h2>',
         '<h2>Pronto para o <em>jogo?</em></h2>']
pos = [manual.find(h) for h in heads]
check('manual tem os 9 títulos em ordem', all(p >= 0 for p in pos) and pos == sorted(pos))
fotos = ['/images/campo-1.jpg', '/images/action.jpg', '/images/team.jpg', '/images/operator.jpg', '/images/campo-2.jpg']
check('manual referencia as 5 fotos', all(f in manual for f in fotos))
check('manual não usa .reveal nem opacity:0 (tudo visível)', 'reveal' not in manual and 'opacity:0' not in manual)
check('manual não usa mais o layout .doc antigo', 'class="doc"' not in manual)
adms_part = manual[manual.find('Os <em>ADMs</em> do time'):]
names = ['Helmer', 'Ewerton', 'Rodrigo', 'Aleixo', 'Gilberto', 'Matheus', 'João']
pos = [adms_part.find(n) for n in names]
check('manual lista os 7 ADMs na ordem do artefato', all(p >= 0 for p in pos) and pos == sorted(pos))
check('manual mostra telefones dos ADMs com WhatsApp', 'wa.me' in manual)
check('manual tem o cartão Você, em breve?', 'Você, em breve?' in manual)
check('manual tem o checklist final de 8 itens',
      'Pano de morto' in manual and 'Mensalidade em dia' in manual and 'Honra' in manual)
for path in ['/manifest.webmanifest', '/sw.js', '/logo.png']:
    try:
        code = urllib.request.urlopen(BASE + path).status
        check(f'{path} responde 200', code == 200)
    except Exception:
        check(f'{path} responde 200', False)

print()
print(f'RESULTADO: {PASS} passou, {FAIL} falhou')
sys.exit(1 if FAIL else 0)
