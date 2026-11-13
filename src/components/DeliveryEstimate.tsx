import {useState,type FormEvent} from 'react';
import type {BagLine} from '../types/catalog';
import {apiPost} from '../services/api';
import {INDIAN_STATES} from '../utils/states';
import {deliveryEstimate,isDated,type DeliveryTiming} from '../utils/delivery';

export type Quote={subtotal_paise:number;shipping_paise:number;total_paise:number;
 deliverable?:boolean;shipping_method?:string;shipping_zone?:string}&DeliveryTiming;

/** Delivery cost for this bag, before the customer commits to checking out.
 *
 *  It asks the same `checkout/quote/` endpoint the checkout does, with the same
 *  items, so the figure shown here is the figure charged -- not a guess, and not
 *  a table that could fall out of step with the admin's rates.
 *
 *  The state is the only thing asked for, because the state is what decides the
 *  zone a basket falls in. A pincode can narrow it further -- a zone may name
 *  individual codes, and a code may be unserviceable or priced differently --
 *  but that belongs at checkout, where the full address is collected anyway.
 */
export function DeliveryEstimate({bag,onQuote}:{bag:BagLine[];onQuote:(quote:Quote|null)=>void}){
 const [state,setState]=useState('');
 const [checked,setChecked]=useState(false);
 const [quote,setQuote]=useState<Quote|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');

 // Any change of state invalidates the figure: the summary goes back to
 // "Calculated at checkout" rather than showing a price for the previous state.
 function reset(){setChecked(false);setQuote(null);onQuote(null);setError('')}

 async function check(event:FormEvent){
  event.preventDefault();
  if(!state){reset();setError('Choose the delivery state.');return}
  setBusy(true);setError('');
  try{
   const next=await apiPost<Quote>('checkout/quote/',{
    items:bag.map(line=>({productId:line.productId,option:line.option,quantity:line.quantity})),
    state,
   });
   setQuote(next);
   // No rate covers this basket for that state, so there is no figure to show
   // and the summary must not fall back to the previous one.
   if(next.deliverable===false){onQuote(null);setChecked(true);return}
   onQuote(next);
   setChecked(true);
  }catch(e){setError((e as Error).message);setChecked(false);setQuote(null);onQuote(null)}
  finally{setBusy(false)}
 }

 return <div className="bag-estimate">
  <form onSubmit={check}>
   <label>
    <span>Delivery state</span>
    <select value={state} onChange={event=>{setState(event.target.value);reset()}}>
     <option value="">Choose</option>
     {INDIAN_STATES.map(name=><option key={name} value={name}>{name}</option>)}
    </select>
   </label>
   <button type="submit" disabled={busy}>{busy?'Checking…':'Check'}</button>
  </form>
  {error&&<p className="bag-estimate-error" role="alert">{error}</p>}
  {checked&&!error&&quote?.deliverable===false
   &&<p className="bag-estimate-error" role="alert">
     We do not deliver to {state} yet. Please contact us and we will try to arrange it.
    </p>}
  {checked&&!error&&quote?.deliverable!==false&&<p className="bag-estimate-result" role="status">
    Delivering to {state}.
    {/* Worded by the shared helper, so the bag and the checkout cannot promise
        the same basket two different things. */}
    {deliveryEstimate(quote)
     ?` ${isDated(quote)?'Arrives':'About'} ${deliveryEstimate(quote)}.`
     :''}
   </p>}
 </div>;
}
