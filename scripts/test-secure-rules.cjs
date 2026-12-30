'use strict';
// Run only under the Firebase demo emulators. No production credentials are used.
const assert=require('node:assert/strict');
const {initializeApp,deleteApp}=require('firebase/app');
const {getAuth,connectAuthEmulator,signInAnonymously}=require('firebase/auth');
const {getFirestore,connectFirestoreEmulator,doc,getDocFromServer,updateDoc,setDoc,collection,getDocsFromServer,terminate}=require('firebase/firestore');
const projectId='demo-groupgames';
const firestore=process.env.FIRESTORE_EMULATOR_HOST;
const authHost=process.env.FIREBASE_AUTH_EMULATOR_HOST;
if(!firestore||!authHost||!/^((localhost)|(127\.0\.0\.1)):\d+$/.test(firestore)||!/^((localhost)|(127\.0\.0\.1)):\d+$/.test(authHost)) throw Error('Use apenas os emuladores locais.');
const [host,port]=firestore.split(':');
async function client(name){
 const app=initializeApp({projectId,apiKey:'demo-key',authDomain:'demo-groupgames.firebaseapp.com'},name);
 const auth=getAuth(app);connectAuthEmulator(auth,'http://'+authHost,{disableWarnings:true});
 const uid=(await signInAnonymously(auth)).user.uid;const db=getFirestore(app);connectFirestoreEmulator(db,host,Number(port));return {app,db,uid};
}
const deny=promise=>assert.rejects(promise,error=>error.code==='permission-denied');
const str=stringValue=>({stringValue});const int=n=>({integerValue:String(n)});const time={timestampValue:new Date().toISOString()};
async function seed(path,fields) {
 const response=await fetch('http://'+firestore+'/v1/projects/'+projectId+'/databases/(default)/documents/'+path,{method:'PATCH',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({fields})});
 assert.equal(response.ok,true,await response.text());
}
(async()=>{
 const a=await client('host'),b=await client('guest'),c=await client('outsider');
 try{
 const room='rooms/rules-test';
 await seed(room,{code:str('ABC234'),hostUid:str(a.uid),status:str('playing'),selectedGameId:str('impostor'),maxParticipants:int(12),secureProtocol:int(1),createdAt:time,updatedAt:time,gameState:{mapValue:{fields:{publicState:str('{}')}}}});
 for(const x of [a,b])await seed(room+'/participants/'+x.uid,{name:str(x===a?'Ana':'Bia'),isHost:{booleanValue:x===a},status:str('online'),joinedAt:time,lastSeenAt:time});
 await seed(room+'/secureState/current',{data:str('canonical-secret')});
 for(const x of [a,b]) await seed(room+'/securePrivateStates/'+x.uid,{state:str('private-'+x.uid)});
 assert.equal((await getDocFromServer(doc(a.db,room+'/securePrivateStates/'+a.uid))).exists(),true);
 await deny(getDocFromServer(doc(a.db,room+'/securePrivateStates/'+b.uid)));
 await deny(getDocFromServer(doc(b.db,room+'/securePrivateStates/'+a.uid)));
 await deny(getDocsFromServer(collection(a.db,room+'/securePrivateStates')));
 await deny(getDocFromServer(doc(a.db,room+'/secureState/current')));
 await deny(getDocFromServer(doc(c.db,room)));
 await deny(setDoc(doc(a.db,room+'/securePrivateStates/'+a.uid),{state:'fake'}));
 await deny(updateDoc(doc(a.db,room),{gameState:{publicState:'fake'}}));
 await deny(updateDoc(doc(b.db,room),{secureProtocol:0}));
 await deny(updateDoc(doc(b.db,room),{hostUid:b.uid}));
 await deny(updateDoc(doc(a.db,room+'/participants/'+b.uid),{status:'offline'}));
 await deny(updateDoc(doc(b.db,room+'/participants/'+b.uid),{name:'Ana'}));
 await updateDoc(doc(b.db,room+'/participants/'+b.uid),{lastSeenAt:new Date()});
 console.log('PASS: regras de acesso protegido, host e convidado.');
 }finally{for(const x of [a,b,c]){await terminate(x.db);await deleteApp(x.app);}}
})().catch(e=>{console.error(e);process.exitCode=1;});
