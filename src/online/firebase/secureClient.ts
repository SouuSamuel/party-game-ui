import type { FirebaseApp } from 'firebase/app';
import { connectFunctionsEmulator, getFunctions, httpsCallable, type Functions } from 'firebase/functions';
import type { OnlineCommandResult } from '../types';

const clients=new WeakMap<FirebaseApp,Functions>();
export function secureOnlineEnabled() { return process.env.EXPO_PUBLIC_SECURE_ONLINE==='1'; }
export async function sendSecureCommand(app:FirebaseApp,input:Record<string,unknown>):Promise<OnlineCommandResult> {
  try {
    let functions=clients.get(app);
    if(!functions) {
      functions=getFunctions(app,'us-central1');
      const emulator=process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST;
      if(emulator) connectFunctionsEmulator(functions,emulator,5001);
      clients.set(app,functions);
    }
    const call=httpsCallable<Record<string,unknown>,{ok:boolean}>(functions,'groupGamesSecure',{timeout:30000});
    const result=await call(input);
    return result.data.ok?{ok:true}:{ok:false,code:'invalid-state',message:'A ação não foi confirmada.'};
  } catch(error) {
    const e=error as {code?:string;message?:string};
    return {ok:false,code:'invalid-state',message:e.code==='functions/failed-precondition'&&e.message?e.message:'Servidor protegido indisponível. Tente novamente.'};
  }
}
