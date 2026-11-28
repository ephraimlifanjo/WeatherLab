'use strict';
const {MongoClient}=require('mongodb');
let pending;
async function connect(){
 const uri=process.env.MONGODB_URI||(!process.env.VERCEL?'mongodb://127.0.0.1:27017':'');
 if(!uri)throw Object.assign(new Error('MongoDB non configuré.'),{status:503});
 if(!pending)pending=(async()=>{
 const client=new MongoClient(uri,{serverSelectionTimeoutMS:4000,maxPoolSize:8});
 try{await client.connect();const db=client.db(process.env.NODE_ENV==='test'&&/^meteo_adamaoua_test_[a-f0-9]+$/.test(process.env.P05_TEST_DB||'')?process.env.P05_TEST_DB:'meteo_adamaoua');const mode=process.env.P05_MEASUREMENT_MODE||'timeseries';
 if(!['timeseries','ordinary'].includes(mode))throw Error('Invalid P05_MEASUREMENT_MODE');
 let info=await db.listCollections({name:'measurements'}).next();
 if(!info){try{await db.createCollection('measurements',mode==='timeseries'?{timeseries:{timeField:'dateMeasured',metaField:'metadata',granularity:'minutes'}}:{});}catch(e){if(e.code!==48)throw e;}info=await db.listCollections({name:'measurements'}).next();}
 const actual=info.type==='timeseries'?'timeseries':'ordinary';if(actual!==mode)throw Error('Existing measurement collection type differs; migration required.');
 await Promise.all([db.collection('stations').createIndex({locality:1}),db.collection('stations').createIndex({coordinates:'2dsphere'}),db.collection('users').createIndex({email:1},{unique:true}),db.collection('alerts').createIndex({stationId:1,type:1},{unique:true,partialFilterExpression:{status:'active'}}),db.collection('alerts').createIndex({createdAt:-1}),db.collection('sessions').createIndex({expiresAt:1},{expireAfterSeconds:0}),db.collection('login_limits').createIndex({expiresAt:1},{expireAfterSeconds:0}),db.collection('measurements').createIndex({'metadata.stationId':1,dateMeasured:-1},mode==='ordinary'?{unique:true}:{})]);
 return {db,client,mode};
 }catch(e){await client.close().catch(()=>{});throw e;}
 })().catch(e=>{pending=null;throw e;});
 return pending;
}
module.exports={connect};
