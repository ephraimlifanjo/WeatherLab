'use strict';
const crypto=require('node:crypto');const V=require('./p05-validation');
const digest=(s)=>crypto.createHash('sha256').update(s).digest('hex');
async function getThresholds(db){return (await db.collection('settings').findOne({_id:'thresholds'}))?.values||V.defaults;}
async function openAlert(db,stationId,rule,sourceMeasurementId,source){try{await db.collection('alerts').updateOne({stationId,type:rule.type,status:'active'},{$setOnInsert:{_id:crypto.randomUUID(),stationId,...rule,source,sourceMeasurementId,message:rule.type,createdAt:new Date(),status:'active'}},{upsert:true});}catch(e){if(e.code!==11000)throw e;}}
async function evaluate(db,m){for(const rule of V.alertRules(m,await getThresholds(db)))await openAlert(db,m.metadata.stationId,rule,m._id,m.source);}
async function ingest(db,mode,m){
 const st=await db.collection('stations').findOne({_id:m.metadata.stationId,status:'active'});if(!st)throw V.fail(409,'Station inconnue ou inactive.');
 m._id=digest(m.metadata.stationId+'|'+m.dateMeasured.toISOString());m.receivedAt=new Date();
 const c=db.collection('measurements');
 if(mode==='timeseries'){
 // Time Series cannot enforce unique indexes; reserve a durable ID before insert.
 try{await db.collection('measurement_receipts').insertOne({_id:m._id,createdAt:new Date()});}
 catch(e){if(e.code!==11000)throw e;const existing=await c.findOne({_id:m._id,'metadata.stationId':m.metadata.stationId,dateMeasured:m.dateMeasured});if(!existing)throw V.fail(409,'Réception précédente incertaine : contrôle administrateur requis.');if(Object.keys(V.fields).some(k=>m[k]!==existing[k])||m.source!==existing.source)throw V.fail(409,'Mesure différente au même horodatage.');await evaluate(db,existing);await db.collection('stations').updateOne({_id:st._id},{$max:{lastCommunication:existing.receivedAt}});return {measurement:existing,duplicate:true};}
 await c.insertOne(m);
 }else{try{await c.insertOne(m);}catch(e){if(e.code!==11000)throw e;const old=await c.findOne({_id:m._id});if(!old||Object.keys(V.fields).some(k=>m[k]!==old[k])||m.source!==old.source)throw V.fail(409,'Mesure différente au même horodatage.');await evaluate(db,old);await db.collection('stations').updateOne({_id:st._id},{$max:{lastCommunication:old.receivedAt}});return {measurement:old,duplicate:true};}}
 await db.collection('stations').updateOne({_id:st._id},{$max:{lastCommunication:m.receivedAt}});
 await db.collection('alerts').updateMany({stationId:st._id,type:'silent_station',status:'active'},{$set:{status:'resolved',resolvedAt:new Date()}});
 await evaluate(db,m);return {measurement:m,duplicate:false};
}
async function scanSilent(db){const t=await getThresholds(db), now=Date.now();const rows=await db.collection('stations').find({status:'active'}).limit(1000).toArray();let count=0;for(const s of rows){const minutes=(now-+(s.lastCommunication||s.createdAt))/60000;if(minutes>t.silentMinutes){await openAlert(db,s._id,{type:'silent_station',observedValue:Math.floor(minutes),threshold:t.silentMinutes,unit:'min',severity:'medium'},null,'system');count++;}}return {checked:rows.length,silent:count};}
async function stats(db,match){const group={_id:{stationId:'$metadata.stationId',source:'$source'},count:{$sum:1}};for(const k of Object.keys(V.fields))group[k]={$avg:'$'+k};for(const k of Object.keys(V.fields)){group[k+'Min']={$min:'$'+k};group[k+'Max']={$max:'$'+k};}return db.collection('measurements').aggregate([{$match:match},{$group:group},{$sort:{'_id.stationId':1,'_id.source':1}},{$limit:1000}],{maxTimeMS:8000}).toArray();}
module.exports={getThresholds,ingest,scanSilent,stats};
