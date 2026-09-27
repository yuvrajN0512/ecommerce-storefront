import {useState,type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight,Package,Truck,ArrowLeft} from '@phosphor-icons/react';
import {formatPrice} from '../utils/money';
import './GuestOrder.css';

type Order = {
  number:string;created_at:string;status:string;payment_method:string;payment_status:string;
  total_paise:number;courier:string;tracking_number:string;tracking_url:string;
  items:{name:string;size:string;color:string;quantity:number;line_total_paise:number}[];
  return_status:string|null;refund_status:string|null;
};
const progress=['placed','confirmed','processing','packed','shipped','delivered'];
const label=(value:string)=>value.replace(/_/g,' ').replace(/\b\w/g,letter=>letter.toUpperCase());

async function post<T>(path:string,body:unknown):Promise<T>{
  const response=await fetch(`/api/v1/${path}`,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await response.json().catch(()=>({detail:'The store could not respond.'}));
  if(!response.ok)throw new Error(typeof data.detail==='string'?data.detail:Object.values(data).flat().join(' ')||'Please try again.');
  return data as T;
}

export function GuestOrder(){
  const [number,setNumber]=useState(''),[mobile,setMobile]=useState(''),[order,setOrder]=useState<Order|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
  async function lookup(event?:FormEvent){event?.preventDefault();setBusy(true);setError('');setMessage('');setOrder(null);
    try{setOrder(await post<Order>('orders/lookup/',{order_number:number.trim(),mobile}))}catch(e){setError((e as Error).message)}finally{setBusy(false)}
  }

  const currentStep=order?progress.indexOf(order.status):-1;
  return <main className="page-wrap guest-order-page">
    <Link className="breadcrumb" to="/"><ArrowLeft size={16}/> Home</Link>
    <div className="guest-order-heading"><p className="eyebrow">YOUR 3D EVOLUTION ORDER</p><h1>Track your order.</h1><p>No account needed. Enter the order number you saved at checkout and the mobile number used for delivery.</p></div>
    <form className="guest-order-lookup" onSubmit={lookup}>
      <label>Order number<input autoComplete="off" value={number} onChange={e=>{setNumber(e.target.value.toUpperCase());setOrder(null)}} placeholder="YV-XXXXXXXXXXXX" maxLength={24} required/></label>
      <label>Mobile number<input type="tel" inputMode="numeric" autoComplete="tel" pattern="[0-9]{10}" title="Enter the 10-digit mobile number used at checkout" value={mobile} onChange={e=>{setMobile(e.target.value.replace(/\D/g,'').slice(0,10));setOrder(null)}} placeholder="10-digit mobile number" maxLength={10} required/></label>
      <button className="button" type="submit" disabled={busy}>{busy?'Checking…':'Find my order'} <ArrowRight size={18}/></button>
    </form>
    {error&&<p className="error guest-order-alert" role="alert">{error}</p>}
    {message&&<p className="guest-order-success" role="status">{message}</p>}
    {order&&<div className="guest-order-result">
      <div className="guest-order-result-head"><div><p className="eyebrow">ORDER {order.number}</p><h2>{label(order.status)}</h2><p>Placed {new Date(order.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})}</p></div><Package size={38} weight="light"/></div>
      {currentStep>=0&&<ol className="guest-order-progress" aria-label="Order progress">{progress.map((step,index)=><li key={step} className={index<=currentStep?'complete':''} aria-current={index===currentStep?'step':undefined}>{label(step)}</li>)}</ol>}
      {currentStep<0&&<p className="guest-order-state">This order is {label(order.status).toLowerCase()}.</p>}
      {order.tracking_number&&<div className="guest-order-tracking"><Truck size={24}/><div><strong>{order.courier?`Shipped with ${order.courier}`:'Shipment tracking'}</strong><span>Tracking number: {order.tracking_number}</span></div>{order.tracking_url&&<a href={order.tracking_url} target="_blank" rel="noreferrer">Track shipment <ArrowRight size={16}/></a>}</div>}
      <div className="guest-order-bottom"><section><h3>Items</h3>{order.items.map((item,index)=><div className="guest-order-item" key={`${item.name}-${index}`}><span>{item.name}<small>{item.color} · {item.size} · Qty {item.quantity}</small></span><strong>{formatPrice(item.line_total_paise/100)}</strong></div>)}</section><aside><h3>Payment</h3><p>{order.payment_method==='cod'?'Cash on delivery':'Online payment'} · {label(order.payment_status)}</p><strong className="guest-order-total">{formatPrice(order.total_paise/100)}</strong></aside></div>
      
    </div>}
    <p className="guest-order-help">Can’t find your number? It appears on the order confirmation shown after checkout.</p>
  </main>;
}
