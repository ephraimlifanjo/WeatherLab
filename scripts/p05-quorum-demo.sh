#!/usr/bin/env bash
set -euo pipefail
# Dedicated local lab only. Run with exactly three UN nodes before adding node 4.
dc=(docker compose -f docker-compose.p05.yml)
mkdir -p evidence
"${dc[@]}" exec -T cassandra1 nodetool status p05_weather > evidence/quorum-initial.txt
test "$(grep -c '^UN ' evidence/quorum-initial.txt)" -eq 3
id="quorum-$(date +%s)"
restore(){ "${dc[@]}" start cassandra2 cassandra3 >/dev/null || true; }
trap restore EXIT
cq(){ "${dc[@]}" exec -T cassandra1 cqlsh -e "CONSISTENCY LOCAL_QUORUM; $1"; }
cq "INSERT INTO p05_weather.lww_demo (id,value) VALUES ('$id',20); SELECT * FROM p05_weather.lww_demo WHERE id='$id';" | tee evidence/quorum-all-up.txt
"${dc[@]}" stop cassandra3
sleep 25
cq "UPDATE p05_weather.lww_demo SET value=21 WHERE id='$id'; SELECT * FROM p05_weather.lww_demo WHERE id='$id';" | tee evidence/quorum-one-down.txt
grep -q '21' evidence/quorum-one-down.txt
"${dc[@]}" stop cassandra2
sleep 25
set +e
cq "SELECT * FROM p05_weather.lww_demo WHERE id='$id';" > evidence/quorum-two-down-read.txt 2>&1
read_code=$?
cq "UPDATE p05_weather.lww_demo SET value=22 WHERE id='$id';" > evidence/quorum-two-down-write.txt 2>&1
write_code=$?
set -e
cat evidence/quorum-two-down-read.txt evidence/quorum-two-down-write.txt
grep -Ei 'unavailable|not enough replicas|cannot achieve consistency|timeout' evidence/quorum-two-down-read.txt
grep -Ei 'unavailable|not enough replicas|cannot achieve consistency|timeout' evidence/quorum-two-down-write.txt
printf 'Read exit=%s; write exit=%s; RF=3, R=2 W=2.\n' "$read_code" "$write_code"
restore
trap - EXIT
