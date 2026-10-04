import {initializeApp,type FirebaseApp} from 'firebase/app';
import {GoogleAuthProvider,createUserWithEmailAndPassword,getAuth,getRedirectResult,sendEmailVerification,sendPasswordResetEmail,signInWithEmailAndPassword,signInWithRedirect,signOut as firebaseSignOut} from 'firebase/auth';
import {apiGet,apiPost} from './api';

export type Account={authenticated:true;email:string;name:string;photo_url:string;mobile:string};
type Session=Account|{authenticated:false};

/** Firebase config, from the environment.
 *
 *  These values are public by design -- they identify the project, they do not
 *  authorise anything. What protects the store is the server verifying the ID
 *  token; a browser can claim any identity, so nothing here is trusted until
 *  `account/login/` has checked the signature.
 */
const config={
 apiKey:import.meta.env.VITE_FIREBASE_API_KEY,
 authDomain:import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
 projectId:import.meta.env.VITE_FIREBASE_PROJECT_ID,
 appId:import.meta.env.VITE_FIREBASE_APP_ID,
};

/** Whether sign-in can work at all in this build. */
export const firebaseConfigured=Boolean(config.apiKey&&config.authDomain&&config.projectId);

let app:FirebaseApp|null=null;
function firebase(){
 if(!firebaseConfigured)throw new Error('Customer sign-in is not configured for this store yet.');
 if(!app)app=initializeApp(config);
 return app;
}

/** Who is signed in, from the server's session rather than Firebase's.
 *  The server is the only side that has verified anything, so it is the only
 *  side worth asking. */
let accountPending:Promise<Account|null>|null=null;
export function getAccount(signal?:AbortSignal):Promise<Account|null>{
 if(signal?.aborted)return Promise.reject(new DOMException('Aborted','AbortError'));
 if(!accountPending)accountPending=apiGet<Session>('account/session/')
  .then(session=>session.authenticated?session:null)
  .finally(()=>{accountPending=null});
 return accountPending;
}

/** Start Google sign-in. Navigates away and does not return.
 *
 *  Redirect rather than a popup: the popup flow needs the opened window to post
 *  its result back to this one, and when that message does not arrive the
 *  promise never settles -- the button sits on "Signing in..." forever with no
 *  error to show. A redirect has no second window to lose track of.
 */
export async function signIn():Promise<void>{
 const auth=getAuth(firebase());
 const provider=new GoogleAuthProvider();
 provider.setCustomParameters({prompt:'select_account'});
 await signInWithRedirect(auth,provider);
}

/** Exchange a verified Firebase email/password identity for the store session.
 *  Passwords remain with Firebase and are never sent to our server. */
export async function signInWithEmail(email:string,password:string):Promise<Account>{
 const auth=getAuth(firebase());
 try{
  const result=await withTimeout(signInWithEmailAndPassword(auth,email,password),15,'Email sign-in');
  await result.user.reload();
  if(!result.user.emailVerified)throw new Error('Verify your email using the link Firebase sent you, then sign in again.');
  return await apiPost<Account>('account/login/',{id_token:await result.user.getIdToken(true)});
 }finally{await firebaseSignOut(auth).catch(()=>{/* The store session is authoritative. */})}
}

export async function createEmailAccount(email:string,password:string):Promise<void>{
 const auth=getAuth(firebase());
 try{
  const result=await withTimeout(createUserWithEmailAndPassword(auth,email,password),15,'Account creation');
  await sendEmailVerification(result.user);
 }
 finally{await firebaseSignOut(auth).catch(()=>{})}
}

export async function resetEmailPassword(email:string):Promise<void>{
 await withTimeout(sendPasswordResetEmail(getAuth(firebase()),email),15,'Password reset');
}

/** Finish a sign-in that this page load is the return leg of.
 *
 *  Returns null on an ordinary page load, so it is safe to call every time.
 *  Firebase is signed out again once the token is exchanged: the session cookie
 *  is what the store runs on, and a second source of truth in the browser only
 *  invites the two to disagree about who is signed in.
 */
/** Reject rather than hang.
 *
 *  Firebase's sign-in calls can sit unsettled forever when the auth handler
 *  cannot report back, which froze the page on "Checking your account...".
 *  A promise that never settles is worse than one that fails: at least a
 *  failure can be shown. */
function withTimeout<T>(work:Promise<T>,seconds:number,what:string):Promise<T>{
 return Promise.race([
  work,
  new Promise<T>((_,reject)=>setTimeout(
   ()=>reject(new Error(`${what} did not respond. Check that this site's domain is authorised in Firebase.`)),
   seconds*1000)),
 ]);
}

let signInPending:Promise<Account|null>|null=null;
export function completeSignIn():Promise<Account|null>{
 if(!signInPending)signInPending=finishSignIn().finally(()=>{signInPending=null});
 return signInPending;
}

async function finishSignIn():Promise<Account|null>{
 if(!firebaseConfigured)return null;
 const auth=getAuth(firebase());
 const result=await withTimeout(getRedirectResult(auth),12,'Google sign-in');
 if(!result)return null;
 const token=await result.user.getIdToken();
 try{
  return await apiPost<Account>('account/login/',{id_token:token});
 }finally{
  await firebaseSignOut(auth).catch(()=>{/* the session is what matters */});
 }
}

export async function signOut():Promise<void>{
 await apiPost('account/logout/',{});
}
