import {useEffect} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {ArrowLeft,Check,ShieldCheck} from '@phosphor-icons/react';
import {useAccountContext} from '../features/account/context';
import {PageHero} from './PageHero';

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
 'No password to create or forget',
];

/** The sign-in page.
 *
 *  Ordering needs an account, so this is a real page rather than only a button:
 *  it can be linked to, it says why an account is wanted, and it is where the
 *  Google redirect comes back to.
 */
export function SignIn(){
 const {account,ready,busy,error,signIn}=useAccountContext();
 const [params]=useSearchParams();
 const navigate=useNavigate();
 const next=safeNext(params.get('next'));

 useEffect(()=>{document.title='Sign in | 3D Evolution'},[]);

 // Already signed in, or just came back from Google: carry on where they were
 // headed. `replace` so Back does not land them on a page they have finished with.
 useEffect(()=>{
  if(ready&&account)navigate(next,{replace:true});
 },[ready,account,next,navigate]);

 return <main className="page-wrap signin-page">
  <Link to="/shop" className="breadcrumb"><ArrowLeft size={18}/> Back to the shop</Link>
  <PageHero image={15584332} alt="The toolhead of a Bambu Lab printer in close-up"
            eyebrow="YOUR ACCOUNT" title="Sign in to 3D Evolution"
            kicker="Your orders and their updates, kept in one place." short/>
  <div className="signin-card">
   <p className="signin-lead">
    {next==='/checkout'
     ? 'Your order is kept with your Google account, so you can follow it after you buy.'
     : 'Use your Google account. There is nothing to fill in and no password to remember.'}
   </p>

   <button className="button signin-button" type="button" disabled={busy||!ready}
           onClick={()=>void signIn()}>
    {busy?'Taking you to Google…':'Continue with Google'}
   </button>
   {error&&<p className="signin-error" role="alert">{error}</p>}

   <ul className="signin-reasons">
    {REASONS.map(reason=><li key={reason}><Check size={15} weight="bold"/> {reason}</li>)}
   </ul>

   <p className="signin-privacy">
    <ShieldCheck size={15}/>
    We receive your name and email address from Google. We never see your password.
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
