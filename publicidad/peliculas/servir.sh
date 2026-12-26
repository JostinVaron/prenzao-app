#!/bin/bash
cd /home/claude/prenzao-app/servidor; pkill -f "wrangler.*8787"; pkill workerd; sleep 1; D=$(mktemp -d)
npx wrangler dev --local --port 8787 --persist-to $D --var AMBIENTE:pruebas --var IA_PRUEBA:1 --var SIN_LIMITE:1 --var "ACTIVACION:$(printf PRUEBA | sha256sum | cut -d' ' -f1)" >/tmp/w.log 2>&1 </dev/null &
for i in $(seq 40); do curl -s -m 2 localhost:8787/api/vivo >/dev/null && exit 0; sleep 1; done
