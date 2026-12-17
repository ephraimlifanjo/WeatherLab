#!/usr/bin/env bash
# Use only on the dedicated local 3-node Compose project.
set -euo pipefail
cd "$(dirname "$0")/.."
dc=(docker compose -f docker-compose.p05.yml)
mkdir -p evidence
nt(){ "${dc[@]}" exec -T cassandra1 nodetool "$@"; }
probe(){ "${dc[@]}" exec -T app node scripts/p05-quorum-probe.js "$1" >"evidence/$1.json"; cat "evidence/$1.json"; }
cache(){ for key in RolesCache PermissionsCache;do nt setauthcacheconfig --cache-name "$key" --validity-period "$1" --update-interval "$1";done; }
up(){ for _ in {1..90};do if [[ "$(nt status p05_weather | grep -c '^UN ')" == 3 ]];then return;fi;sleep 4;done;return 1; }
restore(){ "${dc[@]}" start cassandra2 cassandra3; up && cache 2000; }
nt status p05_weather > evidence/quorum-initial.txt
test "$(grep -c '^UN ' evidence/quorum-initial.txt)" -eq 3
if "${dc[@]}" --profile simulate ps --status running --services | grep -qx simulator;then echo "Stop the simulator first.";exit 1;fi
trap restore EXIT
nt repair -full system_auth
# Keep an already validated session while system_auth itself lacks a majority.
cache 180000
probe healthy
probe transition & background=$!
sleep 4
"${dc[@]}" stop -t 30 cassandra3
wait "$background"
sleep 12
nt status p05_weather > evidence/status-one-down.txt
test "$(grep -c '^UN ' evidence/status-one-down.txt)" -eq 2
probe one-down
: >evidence/probe.log
"${dc[@]}" exec -T -e P05_PROBE_WAIT_MS=60000 app node scripts/p05-quorum-probe.js two-down >evidence/two-down.json 2>evidence/probe.log & worker=$!
for _ in {1..30};do if grep -q PROBE_CONNECTED evidence/probe.log;then break;fi;sleep 1;done
grep -q PROBE_CONNECTED evidence/probe.log
"${dc[@]}" stop -t 30 cassandra2
sleep 12
nt status p05_weather >evidence/status-degraded.txt
test "$(grep -c '^UN ' evidence/status-degraded.txt)" -eq 1
wait "$worker"
cat evidence/two-down.json
restore
trap - EXIT
probe recovered
