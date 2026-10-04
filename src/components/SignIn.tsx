import {useEffect,useState,type FormEvent} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {ArrowLeft,Check,ShieldCheck} from '@phosphor-icons/react';
import {useAccountContext} from '../features/account/context';
import {PageHero} from './PageHero';
import {createEmailAccount,resetEmailPassword} from '../services/account';

/** Somewhere safe to send a customer after signing in.
 *
 *  Only a path on this site is accepted. `next` arrives in the URL, so without
 *  this check a link could carry somebody off to another domain straight after
 *  they signed in, which is exactly the shape of a phishing hop. A protocol-
 *  relative `//evil.com` is a URL, not a path, so it is refused too.
 */
function safeNext(value:string|null){
 if(!value||!value.startsWith('/')||value.startsWith('//'))return '/account';
 return value;
}

const REASONS=[
 'Your orders and their updates stay in one place',
 'Delivery details are remembered for next time',
 'Use the same account whenever you return',
];

/** The sign-in page.
 *
 *  Ordering needs an account, so this is a real page rather than only a button:
 *  it can be linked to, it says why an account is wanted, and it is where the
 *  Google redirect comes back to. Email/password also starts here.
 */
export function SignIn(){
 const {account,ready,busy,error,signIn,signInEmail}=useAccountContext();
 const [mode,setMode]=useState<'login'|'register'|'reset'>('login');
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState('');
 const [working,setWorking]=useState(false),[message,setMessage]=useState(''),[formError,setFormError]=useState('');
 const [params]=useSearchParams();
 const navigate=useNavigate();
 const next=safeNext(params.get('next'));

 useEffect(()=>{document.title='Sign in | 3D Evolution'},[]);

 // Already signed in, or just came back from Google: carry on where they were
 // headed. `replace` so Back does not land them on a page they have finished with.
 useEffect(()=>{
  if(ready&&account)navigate(next,{replace:true});
 },[ready,account,next,navigate]);

 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setFormError('');setMessage('');
  if(mode==='register'&&password!==confirm){setFormError('Passwords do not match.');return}
  setWorking(true);
  try{
   if(mode==='reset'){
    await resetEmailPassword(email.trim());
    setMessage('If this email has an account, Firebase will send a password reset link.');
   }else if(mode==='register'){
    await createEmailAccount(email.trim(),password);
    setPassword('');setConfirm('');setMode('login');
    setMessage('Check your inbox for the verification link, then sign in.');
   }else await signInEmail(email.trim(),password);
  }catch(caught){
   const code=(caught as {code?:string}).code;
   setFormError(code==='auth/invalid-credential'||code==='auth/wrong-password'||code==='auth/user-not-found'
    ? 'Email or password is incorrect.'
    : code==='auth/email-already-in-use'?'An account with this email already exists. Sign in or reset your password.'
    : code==='auth/weak-password'?'Choose a stronger password with at least 6 characters.'
    : code==='auth/operation-not-allowed'?'Email and password sign-in must be enabled in Firebase Authentication.'
    : (caught as Error).message||'Please try again.');
  }finally{setWorking(false)}
 }

 return <main className="page-wrap signin-page">
  <Link to="/shop" className="breadcrumb"><ArrowLeft size={18}/> Back to the shop</Link>
  <PageHero image={15584332} alt="The toolhead of a Bambu Lab printer in close-up"
            eyebrow="YOUR ACCOUNT" title="Sign in to 3D Evolution"
            kicker="Your orders and their updates, kept in one place." short/>
  <div className="signin-card">
   <p className="signin-lead">
    Sign in with your email and password to keep your orders and delivery details together.
   </p>
   <form className="signin-form" onSubmit={submit}>
    <label>Email<input type="email" autoComplete="email" required value={email} onChange={event=>setEmail(event.target.value)}/></label>
    {mode!=='reset'&&<label>Password<input type="password" autoComplete={mode==='register'?'new-password':'current-password'} required minLength={6} value={password} onChange={event=>setPassword(event.target.value)}/></label>}
    {mode==='register'&&<label>Confirm password<input type="password" autoComplete="new-password" required minLength={6} value={confirm} onChange={event=>setConfirm(event.target.value)}/></label>}
    <button className="button signin-button" disabled={busy||working||!ready}>{working?'Please wait…':mode==='register'?'Create account':mode==='reset'?'Send reset link':'Sign in'}</button>
   </form>
   {message&&<p className="signin-message" role="status">{message}</p>}
   {(formError||error)&&<p className="signin-error" role="alert">{formError||error}</p>}
   <div className="signin-links">
    <button type="button" onClick={()=>{setMode(mode==='register'?'login':'register');setFormError('');setMessage('')}}>{mode==='register'?'Already have an account? Sign in':'Create an account'}</button>
    <button type="button" onClick={()=>{setMode(mode==='reset'?'login':'reset');setFormError('');setMessage('')}}>{mode==='reset'?'Back to sign in':'Forgot password?'}</button>
   </div>
   <div className="signin-divider">or</div>
   <button className="signin-google" type="button" disabled={busy||working||!ready} onClick={()=>void signIn()}>{busy?'Taking you to Google…':'Continue with Google'}</button>

   <ul className="signin-reasons">
    {REASONS.map(reason=><li key={reason}><Check size={15} weight="bold"/> {reason}</li>)}
   </ul>

   <p className="signin-privacy">
    <ShieldCheck size={15}/>
    Firebase handles your password. The store only receives a verified sign-in token.
   </p>
  </div>

  {/* The orders placed before accounts existed belong to nobody, so say where
      they are rather than letting someone think signing in will surface them. */}
  <p className="signin-guest">
   Ordered before as a guest? Ask us on the <Link to="/contact">Contact</Link> page
   with your order number and the mobile number you used.
  </p>
 </main>;
}
