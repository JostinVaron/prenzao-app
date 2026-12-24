#!/usr/bin/env bash
# Todas las pruebas de punta a punta, cada una con su servidor limpio. Así corren antes de publicar en prenzao.com.
#   bash pruebas/todo.sh            todas
#   bash pruebas/todo.sh carta      una
cd "$(dirname "$0")/.."; set -u
PIDS=(); trap 'kill ${PIDS[@]:-} 2>/dev/null; pkill -f "wrangler.*8787" 2>/dev/null' EXIT
VITE_PRUEBA=1 npx vite build --outDir /tmp/prenzao-prueba --emptyOutDir >/dev/null || exit 1
(cd servidor && npx vite build >/dev/null) || exit 1
curl -s -m 2 -o /dev/null localhost:4180 || { npx vite preview --outDir /tmp/prenzao-prueba --port 4180 >/dev/null 2>&1 & PIDS+=($!); }
servidor() { # $1: límites de intentos (si|no) · $2: variables de más
  pkill -f "wrangler.*8787" 2>/dev/null; pkill -f workerd 2>/dev/null; sleep 1
  local d; d=$(mktemp -d); local v=(--var AMBIENTE:pruebas --var IA_PRUEBA:1 --var "ACTIVACION:$(printf PRUEBA | sha256sum | cut -d' ' -f1)"); [ "$1" = no ] && v+=(--var SIN_LIMITE:1)
  (cd servidor && exec npx wrangler dev --local --port 8787 --persist-to "$d" "${v[@]}" ${2:-} >/tmp/prenzao-servidor.log 2>&1 </dev/null) &
  for _ in $(seq 60); do curl -s -m 2 localhost:8787/api/vivo >/dev/null && return 0; sleep 1; done; echo 'el servidor no prendió'; tail -5 /tmp/prenzao-servidor.log; return 1
}
MAL=0
for t in ${@:-orden prepago siempre raros mudar carta cofre insumos rapido pagos ataque accesible tamanos}; do
  case $t in ataque) servidor si ;; pagos) servidor no "--var WOMPI_PUB:pub_test_abc --var WOMPI_INT:test_integrity_x --var WOMPI_EVT:test_events_y" ;; *) servidor no ;; esac || { MAL=1; continue; }
  timeout 420 python3 "pruebas/$t.py" > "/tmp/prueba-$t.txt" 2>&1; r=$?; f=$(grep -c '^FALLA' "/tmp/prueba-$t.txt"); b=$(grep -c '^OK' "/tmp/prueba-$t.txt")
  echo "$t: $b bien, $f fallas"; if [ "$r" != 0 ] || [ "$f" != 0 ] || [ "$b" = 0 ]; then MAL=1; grep '^FALLA' "/tmp/prueba-$t.txt" | head -8 | cut -c1-400; [ "$r" != 0 ] && tail -4 "/tmp/prueba-$t.txt" | cut -c1-300; fi
done
exit $MAL
