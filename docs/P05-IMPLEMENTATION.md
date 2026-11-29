# P05 — teacher's final assignment, 2026–2027
This specification supersedes the older MongoDB-only draft. Teacher: 150 stations, 5-minute ingestion, 3 months (~4 million rows), Cassandra + MongoDB, consistent hashing, 3-to-4 nodes, quorum, LWW.

## Requirement traceability
| Requirement | Implementation | Verification |
|---|---|---|
| F1 | Cassandra measurements_by_station_month: PRIMARY KEY ((station_id,month),measured_at); 5-minute simulator and loader | Run distributed integration and volume verifier |
| F2 | MongoDB stations: heterogeneous sensors, departments, maintenance array | 150 synthetic station documents confirmed in Atlas; local demo can create same profiles |
| F3 | MongoDB alerts: heavy rain, 7-day drought, silent station; configurable test thresholds | Integration test, inspect actual alerts |
| F4 | React dashboard and historical analytics, Cassandra queries | Browser test after both DBs connect |
| Q1 | GET /api/p05/q1?stationId=STA001&day=2026-11-28 | Date range UTC, partition queries |
| Q2 | GET /api/p05/q2?department=Vina | Mongo station IDs + Cassandra latest_by_station |
| Q3 | GET /api/p05/q3?stationId=STA001&month=2026-11 | Sum interval rainfall, count, mean per source |
| Q4 | GET /api/p05/q4 | Mongo status active |
| Q5 | GET /api/p05/q5 | Last observation age >=60 min or never received; active stations |
| Analytics | /api/p05/rolling and /api/p05/alerts-by-department | Weighted by measured rows, source segregated; Mongo aggregation $lookup/$unwind/$group |
| Distribution | Compose three Cassandra nodes, optional fourth, scripts/p05-cluster-demo.sh | Actual nodetool ring/status before and after |
| Consistency | RF=3 local DC, LOCAL_QUORUM R=W=2, 4>3 | scripts/p05-quorum-demo.sh (isolated lab only) |
| LWW | /api/p05/lww, isolated Cassandra row: explicit microsecond timestamps | Read 31, replay older 18 -> 31, newer 35 -> 35; verify observed outputs |
| Volume | 150*90*288=3,888,000 expected; seed:volume + verify:volume | Actual count per station/partition; no claimed measurement without running |
| Comparison | MongoDB Time Series could group by metadata/time, but cannot demonstrate Cassandra token placement or CQL writetime; not a substitute for Cassandra | Discussion only |

## Design decisions
90 consecutive days approximate three months; if exact calendar months required use days and end matching that period, maximum 93 days. Measurement timestamps UTC, rainfall in mm per five-minute interval; no invented official agronomic recommendation. 10 mm per interval heavy rain, below 5 mm over seven days drought with >=80% slot coverage; thresholds are illustrative and require validation. Optional sensors: pressure and wind direction. Stations, coordinates and readings are synthetic. A station may resend its past observation; application rejects a different value for the same timestamp; the LWW experiment uses a dedicated row and demonstrates Cassandra's per-cell timestamp resolution. Raw history and latest table updates are separate idempotent writes; Mongo alerts and Cassandra writes do not form a cross-database transaction. Retries can repair incomplete derived writes; concurrent conflicting ingestion still requires station-side serial delivery/reconciliation. No fake database fallback.

## Live lab
Copy .env.example to .env and set P05_ADMIN_EMAIL and P05_ADMIN_PASSWORD (12+ chars). Use Docker Desktop (Linux containers; allocate sufficient RAM/disk, ideally 8 GB or more available). Commands in README. MongoDB Atlas exists with 150 simulated station profiles. The public Vercel deployment requires separately authorized MONGODB_URI and a real remotely reachable Cassandra endpoint; no secret is committed. Local Compose is the reliable physical topology lab, with Mongo local by default. No physical node redistribution, measured throughput or 3,888,000-row count is claimed before evidence files exist. GitHub workflow P05 distributed lab supports manual execution; artifacts capture actual evidence. The prior Mongo-only scripts are legacy; not the assessment path.
