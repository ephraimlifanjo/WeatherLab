'use strict';
// Explicit online fallback; local distributed experiments retain the real Cassandra driver.
const {connect}=require('./p05-db'),P=require('./p05-partitions'),D=require('./p05-demo'),crypto=require('node:crypto');
const enabled=()=>process.env.P05_MEASUREMENT_MODE==='mongodb'||(!!process.env.VERCEL&&!process.env.CASSANDRA_CONTACT_POINTS&&!process.env.CASSANDRA_SECURE_BUNDLE_BASE64);
let indexes;
async function database(){const {db}=await connect();if(!indexes)indexes=db.collection('demo_measurements').createIndex({'metadata.stationId':1,dateMeasured:-1},{unique:true}).catch(e=>{indexes=null;throw e;});await indexes;return db;}
const idFor=m=>crypto.createHash('sha256').update(m.metadata.stationId+'|'+new Date(m.dateMeasured).toISOString()).digest('hex');
const seedTime=()=>Math.floor(Date.now()/P.STEP)*P.STEP;
function operation(m){const _id=idFor(m);return {updateOne:{filter:{_id},update:{$setOnInsert:{...m,_id}},upsert:true}};}
async function batch(db,items){for(let i=0;i<items.length;i+=500){try{await db.collection('demo_measurements').bulkWrite(items.slice(i,i+500).map(operation),{ordered:false});}catch(e){if(!(e.writeErrors?.length&&e.writeErrors.every(x=>x.code===11000)))throw e;}}}
async function seedAlert(db,stations,t){const key='demo_alert_v1';if(await db.collection('settings').findOne({_id:key}))return;const st=stations.find(x=>x._id==='STA002');if(!st)return;
 const date=new Date(t);date.setUTCHours(12,0,0,0);if(+date>t)date.setUTCDate(date.getUTCDate()-1);const m=D.sample(st,date);await batch(db,[m]);const saved=await db.collection('demo_measurements').findOne({_id:idFor(m)});const V=require('./p05-validation');const threshold=(await db.collection('settings').findOne({_id:'thresholds'}))?.values||{};for(const rule of V.alertRules(saved,{...V.defaults,...threshold})){try{await db.collection('alerts').updateOne({stationId:st._id,type:rule.type,status:'active'},{$setOnInsert:{_id:crypto.randomUUID(),stationId:st._id,department:st.department,...rule,source:'simulated',sourceMeasurementId:saved._id,message:rule.type,createdAt:date,status:'active'}},{upsert:true});}catch(e){if(e.code!==11000)throw e;}}await db.collection('settings').updateOne({_id:key},{$setOnInsert:{at:new Date()}},{upsert:true});}
async function seedLatest(stations){const db=await database();const ids=(await db.collection('stations').find({source:'simulated',status:'active'}).limit(150).toArray()).filter(s=>/^STA\d{3}$/.test(s._id));if(!ids.length)return;
 const marker=await db.collection('settings').findOne({_id:'demo_latest_v1'});if(marker){await seedAlert(db,ids,+marker.at);return;}
 const t=seedTime();const rows=ids.map(s=>D.sample(s,new Date(t-(Number(s._id.slice(3))%20===0?2*3600000:0))));
 await batch(db,rows);await db.collection('settings').updateOne({_id:'demo_latest_v1'},{$setOnInsert:{at:new Date(t),count:rows.length}},{upsert:true});await seedAlert(db,ids,t);}
async function seedHistory(id){await seedLatest([]);const db=await database();const st=await db.collection('stations').findOne({_id:id,source:'simulated',status:'active'});if(!st||!/^STA\d{3}$/.test(id))return;
 const key='demo_history_v1:'+id;if(await db.collection('settings').findOne({_id:key}))return;
 const marker=await db.collection('settings').findOne({_id:'demo_latest_v1'});const t=marker?+marker.at:seedTime();const end=t-(Number(id.slice(3))%20===0?2*3600000:0);
 const rows=[];for(let n=0;n<=2016;n++)rows.push(D.sample(st,new Date(end-n*P.STEP)));
 await batch(db,rows);await db.collection('settings').updateOne({_id:key},{$setOnInsert:{at:new Date(end),count:rows.length}},{upsert:true});}
async function latestMany(stations){await seedLatest(stations);const db=await database();const ids=stations.map(s=>s._id);const rows=await db.collection('demo_measurements').aggregate([{$match:{'metadata.stationId':{$in:ids}}},{$sort:{'metadata.stationId':1,dateMeasured:-1}},{$group:{_id:'$metadata.stationId',latest:{$first:'$$ROOT'}}}]).toArray();const map=new Map(rows.map(r=>[r._id,r.latest]));return stations.map(s=>({...s,latest:map.get(s._id)||null}));}
async function latest(id){await seedLatest([]);const db=await database();return db.collection('demo_measurements').findOne({'metadata.stationId':id},{sort:{dateMeasured:-1}});}
async function read(id,from,to){await seedHistory(id);const db=await database();return db.collection('demo_measurements').find({'metadata.stationId':id,dateMeasured:{$gte:from,$lt:to}}).sort({dateMeasured:-1}).toArray();}
async function point(id,when){const db=await database();return db.collection('demo_measurements').findOne({'metadata.stationId':id,dateMeasured:when});}
async function write(m){const db=await database();await db.collection('demo_measurements').updateOne({_id:idFor(m)},{$setOnInsert:{...m,_id:idFor(m)}},{upsert:true});return m;}
async function lww(){const db=await database(),col=db.collection('demo_lww'),id=crypto.randomUUID(),t=Date.now()*1000;
 await col.insertOne({_id:id,value:31,writeTimestamp:t,createdAt:new Date()});
 const put=(value,writeTimestamp)=>col.updateOne({_id:id,writeTimestamp:{$lt:writeTimestamp}},{$set:{value,writeTimestamp}});
 const get=async()=>{const r=await col.findOne({_id:id});return {value:r.value,writeTimestamp:String(r.writeTimestamp)};};
 const first=await get();await put(18,t-300000000);const replay=await get();await put(35,t+1000);const newer=await get();
 return {id,first,replay,newer,passed:first.value===31&&replay.value===31&&newer.value===35,backend:'mongodb',consistency:'conditional update',note:'MongoDB demonstration of timestamp conflict resolution; not Cassandra USING TIMESTAMP.'};}
module.exports={enabled,latestMany,latest,read,point,write,lww};
