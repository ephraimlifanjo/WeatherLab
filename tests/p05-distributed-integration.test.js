'use strict';
require('dotenv').config();
const test=require('node:test'),assert=require('node:assert/strict');
test('Real isolated Compose P05: Cassandra QUORUM, MongoDB profiles and Q1–Q5', {skip:process.env.P05_DISTRIBUTED_TEST!=='1',timeout:180000},async()=>{
 if(process.env.CASSANDRA_CONTACT_POINTS!=='cassandra1,cassandra2,cassandra3'||process.env.MONGODB_URI!=='mongodb://mongo:27017')throw Error('Use the isolated Docker Compose lab, not a cloud or production database');
 const C=require('../lib/p05-cassandra'),D=require('../lib/p05-demo'),S=require('../lib/p05-service'),P=require('../lib/p05-partitions'),{connect}=require('../lib/p05-db');const {db,client}=await connect();let cass;
 try{cass=await C.connect();const top=await C.topology();assert.equal(top.hosts.filter(h=>h.up).length,3);assert.equal(String(top.replication.datacenter1),'3');
 const stations=await D.ensureStations(db);assert.equal(stations.length,150);const now=new Date(Math.floor(Date.now()/P.STEP)*P.STEP-600000);const s=stations.find(x=>x._id==='STA002');const m=D.sample(s,now);m.precipitationMm=18;const ingest=await S.ingest(db,'cassandra',m);assert.equal(ingest.measurement.precipitationMm,18);assert.ok((await S.ingest(db,'cassandra',m)).duplicate);
 const day=P.dayRange(now.toISOString().slice(0,10));assert.ok((await C.read(s._id,day.from,day.to)).some(x=>+x.dateMeasured===+now));
 const department=await S.stationLatest(db,{department:'Mbéré'});assert.equal(department.length,30);
 const period=P.range(P.month(now));const aggregate=S.aggregate(await C.read(s._id,period.from,period.to));assert.ok(aggregate[0].rainfallMm>=18);
 assert.ok(await db.collection('alerts').countDocuments({stationId:s._id,type:'heavy_rainfall',status:'active'}));const failures=await S.failures(db);assert.ok(failures.some(x=>x.stationId==='STA001'));
 const lww=await C.lww();assert.equal(lww.passed,true);console.log('LWW real Cassandra',JSON.stringify(lww));
 }finally{await client.close();if(cass)await cass.shutdown();}
});
