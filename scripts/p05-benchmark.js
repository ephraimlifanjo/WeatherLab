'use strict';
require('dotenv').config();
const crypto=require('node:crypto'),{performance}=require('node:perf_hooks');
(async()=>{
 if(process.env.P05_TEST_INTEGRATION!=='1'||!process.env.MONGODB_URI)throw Error('Set P05_TEST_INTEGRATION=1 and a dedicated test MONGODB_URI.');
 process.env.NODE_ENV='test';process.env.P05_TEST_DB='meteo_adamaoua_test_'+crypto.randomBytes(8).toString('hex');
 const {connect}=require('../lib/p05-db'),V=require('../lib/p05-validation'),S=require('../lib/p05-service');
 const {db,client,mode}=await connect();if(db.databaseName!==process.env.P05_TEST_DB)throw Error('Unsafe benchmark database.');
 try{const start=Date.now()-100000*60000,stationId='BENCH01',col=db.collection('measurements');let total=0;
 for(const target of [100,1000,10000]){const rows=[];for(let i=total;i<target;i++)rows.push({_id:'bench-'+i,metadata:{stationId},dateMeasured:new Date(start+i*60000),receivedAt:new Date(),source:'simulated',units:V.units,temperatureC:20+i%15,humidityPct:60,precipitationMm:0,windSpeedKmh:12,windDirectionDeg:180,pressureHpa:900});const t=performance.now();await col.insertMany(rows);const writeMs=performance.now()-t;const match={'metadata.stationId':stationId,dateMeasured:{$gte:new Date(start),$lt:new Date(start+target*60000)}};const q=performance.now();await col.find(match).sort({dateMeasured:-1}).limit(50).toArray();const queryMs=performance.now()-q;const a=performance.now();const stats=await S.stats(db,match);const aggregationMs=performance.now()-a;console.log(JSON.stringify({mode,total:target,inserted:rows.length,writeMs,queryMs,aggregationMs,count:stats[0]?.count}));total=target;}
 console.log('Synthetic benchmark only. Hardware, DB version, network and index plans must be documented for interpretation.');}finally{await db.dropDatabase();await client.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
