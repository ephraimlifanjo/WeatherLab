'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const enabled=process.env.P05_TEST_INTEGRATION==='1';
test('P05 isolated MongoDB integration: access, CRUD, dedup, alerts, stats, geospatial', {skip:!enabled,timeout:90000},async()=>{
 process.env.NODE_ENV='test';process.env.P05_TEST_DB='meteo_adamaoua_test_'+crypto.randomBytes(8).toString('hex');
 if(!process.env.MONGODB_URI)throw Error('Set MONGODB_URI for a disposable integration test database');
 const {connect}=require('../lib/p05-db'),A=require('../lib/p05-auth'),V=require('../lib/p05-validation');
 const {db,client,mode}=await connect();
 assert.equal(db.databaseName,process.env.P05_TEST_DB);
 let server;
 try{
  const pwd='Integration-only-123!';
  const passwordHash=await A.hashPassword(pwd);
  await db.collection('users').insertMany([{_id:'admin',name:'Admin test',email:'admin@example.test',active:true,role:'administrator',passwordHash},{_id:'observer',name:'Observer test',email:'observer@example.test',active:true,role:'observer',passwordHash}]);
  server=require('../server').listen(0,'127.0.0.1');
  await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject);});
  const base='http://127.0.0.1:'+server.address().port+'/api/';
  async function req(path,body,method=body?'POST':'GET',token,stationToken){const r=await fetch(base+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(stationToken?{'x-station-token':stationToken}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json()};}
  const admin=(await req('auth/login',{email:'admin@example.test',password:pwd})).data.token;
  const observer=(await req('auth/login',{email:'observer@example.test',password:pwd})).data.token;
  assert.ok(admin&&observer);
  const station={_id:'STA001',name:'Test station',locality:'Ngaoundéré',coordinates:{type:'Point',coordinates:[13.5833,7.3167]},status:'active',installationDate:new Date().toISOString(),locationQuality:'test'};
  assert.equal((await req('stations',station,'POST',observer)).status,403);
  const created=await req('stations',station,'POST',admin);assert.equal(created.status,201);
  const m={stationId:'STA001',dateMeasured:new Date().toISOString(),temperatureC:40,humidityPct:50,precipitationMm:55,windSpeedKmh:15,windDirectionDeg:180,pressureHpa:900,source:'simulated',units:V.units};
  assert.equal((await req('measurements',m,'POST',null,'0'.repeat(64))).status,401);
  assert.equal((await req('measurements',{...m,humidityPct:101},'POST',admin)).status,400);
  assert.equal((await req('measurements',m,'POST',null,created.data.stationToken)).status,201);
  assert.equal((await req('measurements',m,'POST',null,created.data.stationToken)).data.duplicate,true);
  assert.equal(await db.collection('measurements').countDocuments(),1);
  assert.equal((await req('alerts',null,'GET',observer)).data.items.length,2);
  const stats=(await req('measurements/stats',null,'GET',observer)).data.items;assert.equal(stats[0].temperatureC,40);
  assert.equal((await req('stations/near?lat=7.3167&lon=13.5833&km=10',null,'GET',observer)).data.items.length,1);
  assert.equal((await req('stations/STA001',{status:'inactive'},'PATCH',admin)).status,200);
  assert.equal((await req('measurements',{...m,dateMeasured:new Date(Date.now()+1000).toISOString()},'POST',admin)).status,409);
  assert.equal((await req('users',null,'GET',observer)).status,403);
  assert.equal((await db.listCollections({name:'measurements'}).next()).type==='timeseries',mode==='timeseries');
 }finally{if(server)await new Promise(r=>server.close(r));await db.dropDatabase();await client.close();}
});