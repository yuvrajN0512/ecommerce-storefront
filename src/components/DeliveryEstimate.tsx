import {useState,type FormEvent} from 'react';
import type {BagLine} from '../types/catalog';
import {apiPost} from '../services/api';
import {INDIAN_STATES} from '../utils/states';

export type Quote={subtotal_paise:number;shipping_paise:number;total_paise:number};

/** Delivery cost for this bag, before the customer commits to checking out.
 *
 *  It asks the same `checkout/quote/` endpoint the checkout does, with the same
 *  items, so the figure shown here is the figure charged -- not a guess, and not
 *  a table that could fall out of step with the admin's rates.
 *
 *  The state is the only thing asked for, because the state is what the rates are
 *  written against: a home-state price and a rest-of-India price. The PIN code was
 *  a second field that narrowed nothing the price depends on.
 */
export function DeliveryEstimate({bag,onQuote}:{bag:BagLine[];onQuote:(quote:Quote|null)=>void}){
 const [state,setState]=useState('');
 const [checked,setChecked]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');

 // Any change of state invalidates the figure: the summary goes back to
 // "Calculated at checkout" rather than showing a price for the previous state.
 function reset(){setChecked(false);onQuote(null);setError('')}

 async function check(event:FormEvent){
  event.preventDefault();
  if(!state){reset();setError('Choose the delivery state.');return}
  setBusy(true);setError('');
  try{
   onQuote(await apiPost<Quote>('checkout/quote/',{
    items:bag.map(line=>({productId:line.productId,option:line.option,quantity:line.quantity})),
    state,
   }));
   setChecked(true);
  }catch(e){setError((e as Error).message);setChecked(false);onQuote(null)}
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
  {checked&&!error&&<p className="bag-estimate-result" role="status">Delivering to {state}.</p>}
 </div>;
}
