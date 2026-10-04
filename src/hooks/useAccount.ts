import {useCallback,useEffect,useState} from 'react';
import type {Account} from '../services/account';
import {completeSignIn,getAccount,signIn as startSignIn,signInWithEmail,signOut as endSignOut} from '../services/account';

type State={account:Account|null;ready:boolean;busy:boolean;error:string};

/** Who is signed in, and the two things you can do about it.
 *
 *  `ready` is false until the first session check lands. Checkout waits on it,
 *  because showing "sign in to continue" to somebody who already is would be
 *  worse than a moment of nothing.
 */
export function useAccount(){
 const [state,setState]=useState<State>({account:null,ready:false,busy:false,error:''});

 useEffect(()=>{
  const aborter=new AbortController();
  // Sign-in is a redirect, so this page load may be its return leg. Finish that
  // first: it is what turns the Google result into a session. On an ordinary
  // load it resolves to null straight away and the session check answers.
  completeSignIn()
   .then(signedIn=>signedIn??getAccount(aborter.signal))
   .then(account=>{if(!aborter.signal.aborted)setState({account,ready:true,busy:false,error:''})})
   .catch(error=>{
    if(aborter.signal.aborted)return;
    // Failing to finish a redirect is worth showing; failing a plain session
    // check only means nobody is signed in, which is normal for a shopper.
    const message=(error as Error).message||'';
    setState({account:null,ready:true,busy:false,error:/verif|token|sign|respond/i.test(message)?message:''});
   });
  return()=>aborter.abort();
 },[]);

 const signIn=useCallback(async()=>{
  setState(current=>({...current,busy:true,error:''}));
  try{
   // Navigates away to Google; the return leg is handled by the effect above,
   // so there is no account to set here and nothing after this line runs.
   await startSignIn();
   return null;
  }catch(e){
   const message=(e as Error).message||'Sign-in failed.';
   // Closing the popup is a decision, not a failure, so that one stays quiet.
   // Everything else must be shown: a blocked popup or a rejected token used to
   // vanish here, which looked exactly like nothing happening.
   const cancelled=/popup-closed-by-user|cancelled-popup-request|user-cancelled/i.test(message);
   setState(current=>({...current,busy:false,error:cancelled?'':message}));
   return null;
  }
 },[]);

 const signOut=useCallback(async()=>{
  setState(current=>({...current,busy:true}));
  try{await endSignOut()}catch{/* the session is gone either way */}
  setState({account:null,ready:true,busy:false,error:''});
 },[]);

 const signInEmail=useCallback(async(email:string,password:string)=>{
  setState(current=>({...current,busy:true,error:''}));
  try{
   const account=await signInWithEmail(email,password);
   setState({account,ready:true,busy:false,error:''});
   return account;
  }catch(error){
   setState(current=>({...current,busy:false}));
   throw error;
  }
 },[]);

 return {...state,signIn,signInEmail,signOut};
}
