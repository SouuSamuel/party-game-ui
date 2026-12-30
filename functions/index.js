'use strict';
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {initializeApp}=require('firebase-admin/app');
const {getFirestore,FieldValue,Timestamp}=require('firebase-admin/firestore');
const {newSecureShared,applySecureShared,projectSecureShared,supportsSecureShared,supportsSecureLegacy}=require('./lib/src/online/secure/shared.js');
const {startSecureLegacy,applySecureLegacy,projectSecureLegacy,projectLegacyPrivate}=require('./lib/src/online/secure/legacy.js');
initializeApp();
const db=getFirestore();
const expiry=()=>Timestamp.fromMillis(Date.now()+24*60*60*1000);
const json=value=>JSON.parse(JSON.stringify(value));
const requireThat=(condition,message)=>{if(!condition)throw new HttpsError('failed-precondition',message);};
const toSeat=doc=>{const d=doc.data();return {uid:doc.id,name:d.name,status:d.status,isHost:d.isHost===true,secureCapable:d.secureCapable===true,joinedAt:d.joinedAt?.toMillis?.()??0,lastSeenAt:d.lastSeenAt?.toMillis?.()??0};};

exports.groupGamesSecure = onCall({region:'us-central1',maxInstances:3,timeoutSeconds:30},async request=>{
  if(!request.auth) throw new HttpsError('unauthenticated','Entre na sala novamente.');
  const uid=request.auth.uid;
  const input=request.data;
  requireThat(input&&typeof input.roomId==='string'&&/^[A-Za-z0-9_-]{1,60}$/.test(input.roomId)&&typeof input.type==='string'&&JSON.stringify(input).length<=12000,'Comando inválido.');
  try {
    await db.runTransaction(async tx=>{
      const ref=db.collection('rooms').doc(input.roomId);
      const canonical=ref.collection('secureState').doc('current');
      const [roomDoc,seatDocs,secretDoc]=await Promise.all([tx.get(ref),tx.get(ref.collection('participants')),tx.get(canonical)]);
      requireThat(roomDoc.exists,'Sala não encontrada.');
      const room=roomDoc.data();
      const seats=seatDocs.docs.map(toSeat);
      requireThat(seats.some(p=>p.uid===uid&&p.status!=='left'),'Você não está nesta sala.');
      const host=room.hostUid===uid;
      const touch={updatedAt:FieldValue.serverTimestamp(),expiresAt:expiry()};
      const save=(data,publicFields)=>{
        tx.set(canonical,{data:JSON.stringify(data),expiresAt:expiry()});
        tx.update(ref,{...touch,...json(publicFields)});
      };
      const saveLegacy=data=>{
        const publicEnvelope=projectSecureLegacy(data);
        save({kind:'legacy',value:data},{gameState:{...publicEnvelope,publicState:JSON.stringify(publicEnvelope.publicState)},status:data.state.phase==='finished'?'finished':'playing'});
        for(const seat of seats) tx.set(ref.collection('securePrivateStates').doc(seat.uid),{
          state:JSON.stringify(projectLegacyPrivate(data.state.gameId,data.privateByUid[seat.uid])??null),instanceId:data.id,expiresAt:expiry()
        });
      };
      if(input.type==='open') {
        requireThat(host&&['waiting','lobby','configuring'].includes(room.status),'Somente o anfitrião pode iniciar na sala.');
        requireThat(room.selectedGameId===input.gameId,'Selecione o jogo na sala primeiro.');
        const count=seats.filter(p=>p.status!=='left').length;
        requireThat(seats.filter(p=>p.status!=='left').every(p=>p.secureCapable),'Todos precisam atualizar o aplicativo para jogar no modo protegido.');
        requireThat(count>=2&&count<=12,'Número de jogadores inválido.');
        if(supportsSecureShared(input.gameId)) {
          requireThat(count>=(input.gameId==='ranking'?2:3),'Jogadores insuficientes.');
          const data=newSecureShared(input.gameId);
          save({kind:'shared',value:data},{match:projectSecureShared(data),gameState:null,gameConfig:null,status:'playing',secureProtocol:1});
        } else {
          requireThat(supportsSecureLegacy(input.gameId),'Este jogo ainda não usa o servidor protegido.');
          const data=startSecureLegacy(input.gameId,seats,uid,input.config);
          saveLegacy(data);
          tx.update(ref,{match:null,gameConfig:null,secureProtocol:1});
        }
        return;
      }
      requireThat(room.secureProtocol===1&&secretDoc.exists,'Partida protegida não encontrada.');
      if(input.type==='lobby') {
        requireThat(host&&room.status!=='ended','Somente o anfitrião pode voltar à sala.');
        tx.delete(canonical);
        tx.update(ref,{...touch,status:'lobby',match:null,gameState:null,gameConfig:null,secureProtocol:FieldValue.delete()});
        return;
      }
      requireThat(room.status==='playing','Partida não está ativa.');
      const canonicalData=JSON.parse(secretDoc.data().data);
      if(input.type==='shared'&&canonicalData.kind==='shared') {
        const next=applySecureShared(canonicalData.value,input.command,uid,room.hostUid,seats,input.expected);
        if(next!==canonicalData.value) save({kind:'shared',value:next},{match:projectSecureShared(next)});
      } else if(input.type==='legacy'&&canonicalData.kind==='legacy') {
        const next=applySecureLegacy(canonicalData.value,input.action,uid,room.hostUid,seats,input.instanceId);
        if(next!==canonicalData.value) saveLegacy(next);
      } else throw new HttpsError('invalid-argument','Comando incompatível.');
    },{maxAttempts:12});
    return {ok:true};
  } catch(error) {
    if(error instanceof HttpsError) throw error;
    // Domain failures can be shown to the player; no state or stack in the response.
    if(error instanceof Error && !('code' in error)) throw new HttpsError('failed-precondition',error.message);
    throw new HttpsError('unavailable','Não foi possível confirmar a ação. Tente de novo.');
  }
});
