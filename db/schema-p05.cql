-- P05: RF=3, datacenter1, 3 nodes then a fourth node; never lower RF to fake quorum.
CREATE KEYSPACE IF NOT EXISTS p05_weather WITH replication = {'class':'NetworkTopologyStrategy','datacenter1':3};
CREATE TABLE IF NOT EXISTS p05_weather.measurements_by_station_month (
 station_id text, month text, measured_at timestamp, temperature double,
 humidity double, rain_mm double, wind_kmh double, direction double, pressure double, source text,
 PRIMARY KEY ((station_id, month), measured_at)
) WITH CLUSTERING ORDER BY (measured_at DESC);
CREATE TABLE IF NOT EXISTS p05_weather.latest_by_station (
 station_id text PRIMARY KEY, measured_at timestamp, temperature double,
 humidity double, rain_mm double, wind_kmh double, direction double, pressure double, source text
);
CREATE TABLE IF NOT EXISTS p05_weather.lww_demo (
 id text PRIMARY KEY, value double
);
