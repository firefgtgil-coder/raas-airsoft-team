#!/bin/bash
# Teste funcional do site RAAS (servidor de produção na porta 3000).
# As server actions do Next são chamadas no formato Flight que o React usa:
# campo "0" com o JSON dos argumentos e campos "1_<nome>" com os campos do form.
# Actions de useFormState recebem [prevState, formData]; as demais, [formData].
set -u
BASE=http://localhost:3000
IDS=/tmp/action-ids.json
get_id() { node -e "console.log(JSON.parse(require('fs').readFileSync('$IDS','utf8'))['$1'])"; }
PASS=0; FAIL=0
check() { # check <descricao> <condicao>
  if [ "$2" = "0" ]; then echo "PASS: $1"; PASS=$((PASS+1)); else echo "FAIL: $1"; FAIL=$((FAIL+1)); fi
}
# act <action-name> <url> <cookie-jar> <modo: state|plain> <campo=valor>...
act() {
  local name="$1" url="$2" jar="$3" mode="$4"; shift 4
  local id; id=$(get_id "$name")
  local root
  if [ "$mode" = "state" ]; then root='[{"ok":true},"$F1"]'; else root='["$F1"]'; fi
  local args=(-s -i -X POST "$BASE$url" -H "Next-Action: $id" -H "Origin: $BASE")
  [ -n "$jar" ] && args+=(-b "$jar" -c "$jar")
  args+=(-F "0=$root")
  for kv in "$@"; do args+=(-F "1_${kv}"); done
  curl "${args[@]}"
}
rm -f /tmp/ck-admin.txt /tmp/ck-op.txt /tmp/ck-op2.txt /tmp/ck-op3.txt

echo "== 1. Primeiro acesso: Gilberto reivindica a conta ADM =="
RESP=$(act claimAdminAction / /tmp/ck-admin.txt state admin_id=1 username=gilberto password=SenhaTeste123 password2=SenhaTeste123)
echo "$RESP" | grep -qi "set-cookie: raas_session" && C1=0 || C1=1
check "claim cria sessão (cookie raas_session)" "$C1"
echo "$RESP" | grep -qi "x-action-redirect: /admin\|NEXT_REDIRECT" && C2=0 || C2=1
check "claim redireciona para /admin" "$C2"

echo "== 2. Painel ADM =="
BODY=$(curl -s -b /tmp/ck-admin.txt $BASE/admin)
echo "$BODY" | grep -q "Painel ADM" && C=0 || C=1; check "admin abre /admin" "$C"
echo "$BODY" | grep -q "Aprovar cadastros" && C=0 || C=1; check "admin vê seção de aprovações" "$C"

echo "== 3. Portão agora mostra 6 nomes (Gilberto sumiu) =="
BODY=$(curl -s $BASE/)
echo "$BODY" | grep -q ">Gilberto<" && C=1 || C=0; check "Gilberto não aparece mais no primeiro acesso" "$C"

echo "== 4. Cadastro de operador =="
RESP=$(act registerOperatorAction / /tmp/ck-op.txt state display_name="Teste Operador" phone=12999998888 username=testeop password=SenhaTeste123 password2=SenhaTeste123)
echo "$RESP" | grep -qi "set-cookie: raas_session" && C=0 || C=1; check "cadastro cria sessão" "$C"
BODY=$(curl -s -b /tmp/ck-op.txt $BASE/painel)
echo "$BODY" | grep -q "Cadastro em análise" && C=0 || C=1; check "operador pendente vê 'Cadastro em análise'" "$C"
BODY=$(curl -s -b /tmp/ck-admin.txt $BASE/admin)
echo "$BODY" | grep -q "Teste Operador" && C=0 || C=1; check "aviso de cadastro chega ao painel ADM" "$C"

echo "== 5. ADM aprova o operador =="
OPID=$(PGPASSWORD=raas_dev psql -h localhost -U raas -d raas -t -A -c "SELECT id FROM users WHERE username='testeop';")
RESP=$(act approveOperatorAction /admin /tmp/ck-admin.txt plain user_id="$OPID" class=Operador)
BODY=$(curl -s -b /tmp/ck-op.txt $BASE/painel)
echo "$BODY" | grep -q "Meu painel" && C=0 || C=1; check "operador aprovado vê o painel" "$C"
echo "$BODY" | grep -q "RAAS-001" && C=0 || C=1; check "operador aprovado ganha nº RAAS-001" "$C"

echo "== 6. Arma + cronagem =="
RESP=$(act addWeaponAction /armas /tmp/ck-op.txt plain name="M4 AEG" brand="Rossi" model="CM16")
BODY=$(curl -s -b /tmp/ck-op.txt $BASE/armas)
echo "$BODY" | grep -q "M4 AEG" && C=0 || C=1; check "arma cadastrada aparece" "$C"
echo "$BODY" | grep -q "Aguardando cronagem" && C=0 || C=1; check "arma entra na fila de cronagem" "$C"
WID=$(PGPASSWORD=raas_dev psql -h localhost -U raas -d raas -t -A -c "SELECT id FROM weapons WHERE name='M4 AEG';")
RESP=$(act addChronoAction /admin /tmp/ck-admin.txt plain weapon_id="$WID" fps=380 joules=1.45 measured_at=2026-12-04)
BODY=$(curl -s -b /tmp/ck-op.txt $BASE/armas)
echo "$BODY" | grep -q "380 FPS" && C=0 || C=1; check "cronagem (380 FPS) visível ao dono" "$C"

echo "== 7. XP + ranking =="
RESP=$(act grantXpAction /admin /tmp/ck-admin.txt plain user_id="$OPID" points=50 reason="Teste de XP")
BODY=$(curl -s -b /tmp/ck-op.txt $BASE/ranking)
echo "$BODY" | grep -q "Teste Operador" && C=0 || C=1; check "ranking lista o operador" "$C"
echo "$BODY" | grep -q ">50<" && C=0 || C=1; check "ranking mostra 50 XP" "$C"

echo "== 8. Jogo + presença =="
RESP=$(act createEventAction /admin /tmp/ck-admin.txt plain title="Jogo teste" event_date=2026-12-06 location="Campo RAAS")
BODY=$(curl -s -b /tmp/ck-op.txt $BASE/jogos)
echo "$BODY" | grep -q "Jogo teste" && C=0 || C=1; check "jogo criado aparece" "$C"
EVID=$(PGPASSWORD=raas_dev psql -h localhost -U raas -d raas -t -A -c "SELECT id FROM events WHERE title='Jogo teste';")
RESP=$(act rsvpAction /jogos /tmp/ck-op.txt plain event_id="$EVID" going=1)
BODY=$(curl -s -b /tmp/ck-op.txt $BASE/jogos)
echo "$BODY" | grep -q "Teste Operador" && C=0 || C=1; check "presença confirmada aparece na lista pública" "$C"

echo "== 9. Carteirinha =="
BODY=$(curl -s -b /tmp/ck-op.txt $BASE/carteirinha)
echo "$BODY" | grep -q "Minha carteirinha" && C=0 || C=1; check "carteirinha renderiza" "$C"

echo "== 10. Esqueci a senha =="
RESP=$(act requestPasswordResetAction /esqueci-senha /tmp/ck-op.txt state username=testeop)
BODY=$(curl -s -b /tmp/ck-admin.txt $BASE/admin)
echo "$BODY" | grep -q "Pedidos de redefinição" && C=0 || C=1; check "pedido de senha chega ao painel ADM" "$C"
RESP=$(act resetPasswordAction /admin /tmp/ck-admin.txt plain user_id="$OPID" temp_password=TempSenha1)
rm -f /tmp/ck-op2.txt
RESP=$(act loginAction / /tmp/ck-op2.txt state username=testeop password=TempSenha1)
echo "$RESP" | grep -qi "trocar-senha" && C=0 || C=1; check "login com senha temporária exige troca de senha" "$C"
RESP=$(act changeOwnPasswordAction /trocar-senha /tmp/ck-op2.txt state password=NovaSenha123 password2=NovaSenha123)
rm -f /tmp/ck-op3.txt
RESP=$(act loginAction / /tmp/ck-op3.txt state username=testeop password=NovaSenha123)
echo "$RESP" | grep -qi "set-cookie: raas_session" && C=0 || C=1; check "login com a senha nova funciona" "$C"

echo "== 11. Páginas públicas e PWA =="
curl -s -o /dev/null -w "%{http_code}" $BASE/manifest.webmanifest | grep -q 200 && C=0 || C=1; check "manifest responde 200" "$C"
curl -s -o /dev/null -w "%{http_code}" $BASE/sw.js | grep -q 200 && C=0 || C=1; check "service worker responde 200" "$C"
curl -s -o /dev/null -w "%{http_code}" $BASE/logo.png | grep -q 200 && C=0 || C=1; check "logo responde 200" "$C"
CODE=$(curl -s -o /dev/null -w "%{http_code}" $BASE/manual); [ "$CODE" = "307" ] && C=0 || C=1; check "manual sem login redireciona (307)" "$C"

echo
echo "RESULTADO: $PASS passou, $FAIL falhou"
