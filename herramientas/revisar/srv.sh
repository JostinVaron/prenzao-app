cd /home/claude/prenzao-app; export TZ=America/Bogota PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers
H=$(printf PRUEBA | sha256sum | cut -d' ' -f1)
pkill -f "wrangler dev --local --port 8787"; pkill -f "port 4180"; sleep 1
[ "$1" = app ] && VITE_PRUEBA=1 npx vite build --outDir /tmp/aud/app --emptyOutDir 2>&1 | grep -iE "error|built"
(cd servidor; npx vite build 2>&1 | grep -iE "error|built"; setsid npx wrangler dev --local --port 8787 --persist-to $(mktemp -d) --var AMBIENTE:pruebas --var "POR_ABRIR:${POR_ABRIR:-ninguna}" --var IA_PRUEBA:1 --var SIN_LIMITE:1 --var ACTIVACION:$H >/tmp/aud/wr.log 2>&1 </dev/null &)
(setsid npx vite preview --outDir /tmp/aud/app --port 4180 --strictPort >/tmp/aud/vite.log 2>&1 </dev/null &)
for i in $(seq 40); do sleep 1; curl -s -m 2 localhost:8787/api/vivo >/dev/null && break; done; echo arriba $i
