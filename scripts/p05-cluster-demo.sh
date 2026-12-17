#!/usr/bin/env bash
set -euo pipefail
dc=(docker compose -f docker-compose.p05.yml)
mkdir -p evidence
"${dc[@]}" exec -T cassandra1 nodetool status p05_weather | tee evidence/status-3.txt
"${dc[@]}" exec -T cassandra1 nodetool ring p05_weather | tee evidence/ring-3.txt
test "$(grep -c '^UN ' evidence/status-3.txt)" -eq 3
"${dc[@]}" --profile scale up -d cassandra4
for i in $(seq 1 120); do
  "${dc[@]}" exec -T cassandra1 nodetool status p05_weather > evidence/status-4.txt
  if [ "$(grep -c '^UN ' evidence/status-4.txt)" -eq 4 ]; then break; fi
  sleep 10
done
test "$(grep -c '^UN ' evidence/status-4.txt)" -eq 4
cat evidence/status-4.txt
"${dc[@]}" exec -T cassandra1 nodetool ring p05_weather | tee evidence/ring-4.txt
diff -u evidence/ring-3.txt evidence/ring-4.txt > evidence/ring-diff.txt || test "$?" -eq 1
printf 'RF N=3, LOCAL_QUORUM R=2 W=2, R+W=4>3. 4 physical nodes, RF remains 3.\n' | tee evidence/quorum.txt
