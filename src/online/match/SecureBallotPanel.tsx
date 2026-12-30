import { useState, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppButton, AppHeader, AppText, Card, Chip, GameScreen, OptionButton, TextField } from '../../components/ui';
import { spacing } from '../../styles/theme';
import type { BallotView, SharedCommand } from '../secure/shared';
import type { OnlineParticipant } from '../types';
import { isPresent } from './sync';

export function SecureBallotPanel({ballot,uid,isHost,participants,now,send}:{ballot:BallotView;uid:string;isHost:boolean;participants:OnlineParticipant[];now:number;send:(command:SharedCommand)=>Promise<boolean>}) {
  const [vote,setVote]=useState<string>();
  const [grade,setGrade]=useState<number>();
  const [word,setWord]=useState('');
  const [order,setOrder]=useState<number[]>([]);
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const [confirmClose,setConfirmClose]=useState(false);
  const submitted=ballot.submitted.includes(uid);
  const eligible=ballot.eligible.some(p=>p.uid===uid);
  const remaining=ballot.eligible.filter(p=>!ballot.submitted.includes(p.uid));
  const allAway=remaining.length>0&&remaining.every(p=>!participants.some(s=>s.uid===p.uid&&isPresent(s,now)));
  const choice=ballot.kind==='vote'?vote:ballot.kind==='grade'?grade:ballot.kind==='word'?word.trim():order;
  const valid=ballot.kind==='order'?order.length===ballot.options?.length:ballot.kind==='word'?word.trim().length>0:choice!==undefined;
  async function transmit(command:SharedCommand) {
    if(lock.current)return; lock.current=true;setBusy(true);
    try{await send(command);}finally{lock.current=false;setBusy(false);}
  }
  return <GameScreen keyboard={ballot.kind==='word'}>
    <AppHeader title={ballot.kind==='vote'?'Votação secreta':ballot.kind==='grade'?'Notas secretas':ballot.kind==='word'?'Mesma Onda':'Ranking'} eyebrow="Todos ao mesmo tempo" icon="lock-closed-outline" onBack={()=>router.back()}/>
    <Card style={styles.stack}>
      <AppText variant="title" align="center">{ballot.prompt}</AppText>
      {ballot.target?<AppText align="center">{ballot.target===ballot.eligible.find(p=>p.uid===uid)?.name?'Dê sua própria nota.':`Qual nota ${ballot.target} vai dar?`}</AppText>:null}
    </Card>
    {eligible&&!submitted?<Card style={styles.stack}>
      <AppText variant="subtitle">{ballot.kind==='vote'?'Escolha alguém':ballot.kind==='grade'?'Escolha de 0 a 10':ballot.kind==='word'?'Qual palavra veio à mente?':'Toque nos itens na ordem que você escolher'}</AppText>
      {ballot.kind==='vote'&&ballot.eligible.filter(p=>p.uid!==uid).map(p=><OptionButton key={p.uid} label={p.name} icon="person-outline" selected={vote===p.uid} onPress={()=>setVote(p.uid)}/>)}
      {ballot.kind==='grade'&&<View style={styles.chips}>{Array.from({length:11},(_,n)=><Chip key={n} label={String(n)} selected={grade===n} onPress={()=>setGrade(n)}/>)}</View>}
      {ballot.kind==='word'&&<TextField value={word} onChangeText={setWord} maxLength={40} placeholder="Sua palavra" autoCapitalize="none"/>}
      {ballot.kind==='order'&&ballot.options?.map((label,i)=><OptionButton key={i} label={label} description={order.includes(i)?`${order.indexOf(i)+1}º lugar — toque para remover`:'Toque para incluir'} selected={order.includes(i)} onPress={()=>setOrder(old=>old.includes(i)?old.filter(x=>x!==i):[...old,i])}/>)}
      <AppText variant="caption">Sua resposta não é compartilhada antes de todos terminarem.</AppText>
      <AppButton label={busy?'Enviando…':'Confirmar resposta'} icon="checkmark-outline" disabled={busy||!valid} onPress={()=>transmit({type:'submit',key:ballot.key,value:choice})}/>
    </Card>:<Card style={styles.stack}><AppText variant="title" align="center">{submitted?'Resposta registrada!':'Aguardando a galera'}</AppText><AppText align="center">{!eligible&&ballot.kind==='order'?'Em duplas, o representante registra a ordem escolhida juntos.':'O resultado será revelado quando todos responderem.'}</AppText></Card>}
    <Card style={styles.stack}>
      <AppText variant="subtitle">{ballot.submitted.length} de {ballot.eligible.length} responderam</AppText>
      {ballot.eligible.map(p=><View key={p.uid} style={styles.row}><AppText style={styles.flex}>{p.name}{p.uid===uid?' (você)':''}</AppText><Chip label={ballot.submitted.includes(p.uid)?'Confirmado':participants.some(s=>s.uid===p.uid&&isPresent(s,now))?'Aguardando':'Ausente'} selected={ballot.submitted.includes(p.uid)}/></View>)}
      {isHost&&allAway&&(ballot.kind!=='vote'||ballot.submitted.length>=2)?<><AppText variant="caption">{ballot.kind==='vote'?'Você pode revelar os votos já registrados.':'Você pode cancelar esta rodada sem pontos se o grupo precisar.'}</AppText><AppButton label={confirmClose?'Confirmar encerramento':ballot.kind==='vote'?'Encerrar votação':'Cancelar rodada'} variant="secondary" disabled={busy} onPress={()=>confirmClose?transmit({type:'close',key:ballot.key}):setConfirmClose(true)}/></>:null}
    </Card>
  </GameScreen>;
}
const styles=StyleSheet.create({stack:{gap:spacing.sm},chips:{flexDirection:'row',flexWrap:'wrap',gap:spacing.xs},row:{flexDirection:'row',alignItems:'center',gap:spacing.sm},flex:{flex:1}});
