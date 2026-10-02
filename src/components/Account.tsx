import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight,Package} from '@phosphor-icons/react';
import {apiGet} from '../services/api';
import {formatPrice} from '../utils/money';
import {useAccountContext} from '../features/account/context';

type Item={name:string;option_one:string;option_two:string;quantity:number;line_total_paise:number};
type Order={
 number:string;created_at:string;status:string;payment_method:string;payment_status:string;
 total_paise:number;shipping_paise:number;courier:string;tracking_number:string;tracking_url:string;
 city:string;state:string;pincode:string;items:Item[];
 return_status:string|null;refund_status:string|null;
};

const when=(value:string)=>new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
const words=(value:string)=>value.replace(/_/g,' ').replace(/^./,c=>c.toUpperCase());
/** Payment statuses, spelled as the admin spells them. `words()` alone gave
 *  "Cod due", because it only sentence-cases and cannot know COD is an
 *  initialism. */
const PAYMENT:Record<string,string>={cod_due:'COD due',pending:'Pending',paid:'Paid',failed:'Failed',refunded:'Refunded'};
const payment=(value:string)=>PAYMENT[value]??words(value);

/** Stages a customer is actually waiting through, in order.
 *  Cancelled and returned are ends rather than steps, so they are not on it. */
const STAGES=['placed','confirmed','processing','packed','shipped','delivered'] as const;

export function Account(){
 const {account,ready,busy,signOut}=useAccountContext();
 const [orders,setOrders]=useState<Order[]|null>(null);
 const [error,setError]=useState('');

 useEffect(()=>{
  // Nothing to clear on sign-out: the gate renders instead, so stale orders are
  // never shown, and signing back in refetches.
  if(!account)return;
  const aborter=new AbortController();
  apiGet<Order[]>('account/orders/',aborter.signal)
   .then(rows=>{if(!aborter.signal.aborted){setOrders(rows);setError('')}})
   .catch(e=>{if(!aborter.signal.aborted)setError((e as Error).message)});
  return()=>aborter.abort();
 },[account]);

 useEffect(()=>{document.title='Your account | 3D Evolution'},[]);

 if(!ready)return <main className="page-wrap"><p className="loading-state">Checking your account…</p></main>;

 if(!account)return <main className="page-wrap">
  <div className="account-gate">
   <h1>Your orders</h1>
   <p>Sign in with the Google account you ordered with to see your order history.</p>
   <Link className="button" to="/signin?next=/account">Continue with Google</Link>
   <Link className="account-gate-back" to="/shop">Browse the shop</Link>
  </div>
 </main>;

 return <main className="page-wrap account-page">
  <header className="account-head">
   <div>
    <p className="eyebrow">YOUR ACCOUNT</p>
    <h1>{account.name||'Your orders'}</h1>
    <p className="account-head-email">{account.email}</p>
   </div>
   <button className="account-signout" type="button" disabled={busy} onClick={()=>void signOut()}>Sign out</button>
  </header>

  {error&&<p className="account-error" role="alert">{error}</p>}
  {orders===null&&!error&&<p className="loading-state">Loading your orders…</p>}

  {orders?.length===0&&<div className="empty-state">
   <Package size={40} weight="light"/>
   <h2>No orders yet</h2>
   {/* Orders placed before sign-in existed belong to no account, so say where
       they are rather than letting someone think their order has vanished. */}
   <p>Anything you order while signed in appears here. Ordered before, as a guest?
    Ask us on the <Link to="/contact">Contact</Link> page with your order number and the mobile number you used.</p>
   <Link className="button" to="/shop">Start shopping <ArrowRight size={17}/></Link>
  </div>}

  {orders?.map(order=>{
   const stage=STAGES.indexOf(order.status as typeof STAGES[number]);
   const ended=order.status==='cancelled'||order.status==='returned'||order.status==='refunded';
   return <article className="account-order" key={order.number}>
    <div className="account-order-head">
     <div>
      <strong>{order.number}</strong>
      <small>{when(order.created_at)} · {order.city}, {order.state} {order.pincode}</small>
     </div>
     <div className="account-order-meta">
      <span className={`account-state ${ended?'ended':'live'}`}>{words(order.status)}</span>
      <strong>{formatPrice(order.total_paise/100)}</strong>
     </div>
    </div>

    {/* Only while the order is still moving: a progress bar on a cancelled
        order would be telling somebody their parcel is on its way. */}
    {!ended&&stage>=0&&<ol className="account-track" aria-label="Order progress">
     {STAGES.map((name,index)=>
      <li key={name} className={index<=stage?'done':''}><span/>{words(name)}</li>)}
    </ol>}

    <ul className="account-items">
     {order.items.map((item,index)=><li key={`${item.name}-${index}`}>
      <span>{item.name}{[item.option_one,item.option_two].filter(Boolean).length
       ? ` · ${[item.option_one,item.option_two].filter(Boolean).join(' · ')}`:''} × {item.quantity}</span>
      <span>{formatPrice(item.line_total_paise/100)}</span>
     </li>)}
     <li className="account-items-shipping">
      <span>Delivery</span>
      <span>{order.shipping_paise===0?'Free':formatPrice(order.shipping_paise/100)}</span>
     </li>
    </ul>

    <div className="account-order-foot">
     <span>{order.payment_method.toUpperCase()} · {payment(order.payment_status)}</span>
     {order.tracking_number&&(order.tracking_url
      ? <a href={order.tracking_url} target="_blank" rel="noreferrer">Track {order.tracking_number} <ArrowRight size={14}/></a>
      : <span>Tracking: {order.tracking_number}</span>)}
     {order.return_status&&<span className="account-return">Return {words(order.return_status)}
      {order.refund_status?` · refund ${words(order.refund_status)}`:''}</span>}
    </div>
   </article>;
  })}
 </main>;
}
