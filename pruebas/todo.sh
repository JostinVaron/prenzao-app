#!/usr/bin/env bash
# Todas las pruebas de punta a punta, cada una con su servidor limpio. Así corren antes de publicar en prenzao.com.
#   bash pruebas/todo.sh            todas
#   bash pruebas/todo.sh carta      una
cd "$(dirname "$0")/.."; set -u; export TZ=America/Bogota # los equipos simulados están en Bogotá, corra donde corra
PIDS=(); trap 'rm -f "$SIGUE" 2>/dev/null; pkill -f "vite preview.*[4]180"; kill ${PIDS[@]:-} 2>/dev/null; pkill -f "wrangler.*8787" 2>/dev/null' EXIT
VITE_PRUEBA=1 npx vite build --outDir /tmp/prenzao-prueba --emptyOutDir >/dev/null || exit 1
(cd servidor && npx vite build >/dev/null) || exit 1
pkill -f 'vite preview.*[4]180' 2>/dev/null; sleep 1 # una vieja serviría la versión anterior
npx vite preview --outDir /tmp/prenzao-prueba --port 4180 --strictPort >/dev/null 2>&1 & PIDS+=($!)
SIGUE=/dev/null/no
servidor() { # $1: límites de intentos (si|no) · $2: variables de más
  rm -f "$SIGUE" 2>/dev/null; pkill -f "wrangler.*8787" 2>/dev/null; pkill -f workerd 2>/dev/null; sleep 1
  local d; d=$(mktemp -d); local v=(--var AMBIENTE:pruebas --var POR_ABRIR:ninguna --var IA_PRUEBA:1 --var "ACTIVACION:$(printf PRUEBA | sha256sum | cut -d' ' -f1)"); [ "$1" = no ] && v+=(--var SIN_LIMITE:1)
  touch "$d/sigue"; SIGUE=$d/sigue # si se cae, vuelve a prender: así se prueba un corte
  (cd servidor && while [ -f "$d/sigue" ]; do npx wrangler dev --local --port 8787 --persist-to "$d" "${v[@]}" ${2:-}; sleep 1; done >/tmp/prenzao-servidor.log 2>&1 </dev/null) &
  for _ in $(seq 60); do curl -s -m 2 localhost:8787/api/vivo >/dev/null && return 0; sleep 1; done; echo 'el servidor no prendió'; tail -5 /tmp/prenzao-servidor.log; return 1
}
MAL=0
for t in ${@:-orden ayudante prepago siempre raros mudar carta cofre insumos rapido pagos ataque accesible tamanos recorrido estres}; do
  case $t in ataque) servidor si ;; pagos) servidor no "--var WOMPI_PUB:pub_test_abc --var WOMPI_INT:test_integrity_x --var WOMPI_EVT:test_events_y" ;; *) servidor no ;; esac || { MAL=1; continue; }
  export TUMBAR='pkill -9 -f "[w]rangler.*8787"; pkill -9 workerd' URL_APP=http://localhost:4180/
  timeout 420 python3 "pruebas/$t.py" > "/tmp/prueba-$t.txt" 2>&1; r=$?; f=$(grep -c '^FALLA' "/tmp/prueba-$t.txt"); b=$(grep -c '^OK' "/tmp/prueba-$t.txt")
  echo "$t: $b bien, $f fallas"; if [ "$r" != 0 ] || [ "$f" != 0 ] || [ "$b" = 0 ]; then MAL=1; grep -E '^FALLA|por enviar:|distintos:|     no:|^ {4,}\{' "/tmp/prueba-$t.txt" | head -24 | cut -c1-900; [ "$r" != 0 ] && tail -4 "/tmp/prueba-$t.txt" | cut -c1-300; fi
done
exit $MAL
