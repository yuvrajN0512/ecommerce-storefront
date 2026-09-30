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
 *  The state is asked for as well as the PIN because the state is what actually
 *  prices delivery: the store charges a home-state rate and a rest-of-India rate,
 *  and the PIN does not decide which. A Chennai PIN with no state attached quotes
 *  the rest-of-India rate, so asking for the PIN alone would show one price here
 *  and charge another at checkout.
 */
export function DeliveryEstimate({bag,onQuote}:{bag:BagLine[];onQuote:(quote:Quote|null)=>void}){
 const [pincode,setPincode]=useState('');
 const [state,setState]=useState('');
 const [checked,setChecked]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');

 // Any change to the address invalidates the figure: the summary goes back to
 // "Calculated at checkout" rather than showing a price for the previous PIN.
 function reset(){setChecked(false);onQuote(null);setError('')}

 async function check(event:FormEvent){
  event.preventDefault();
  if(!/^[0-9]{6}$/.test(pincode)){reset();setError('Enter a six-digit PIN code.');return}
  if(!state){reset();setError('Choose the delivery state.');return}
  setBusy(true);setError('');
  try{
   onQuote(await apiPost<Quote>('checkout/quote/',{
    items:bag.map(line=>({productId:line.productId,option:line.option,quantity:line.quantity})),
    pincode,state,
   }));
   setChecked(true);
  }catch(e){setError((e as Error).message);setChecked(false);onQuote(null)}
  finally{setBusy(false)}
 }

 return <div className="bag-estimate">
  <form onSubmit={check}>
   <label>
    <span>PIN code</span>
    <input inputMode="numeric" maxLength={6} placeholder="600001" value={pincode}
           onChange={event=>{setPincode(event.target.value.replace(/\D/g,''));reset()}}/>
   </label>
   <label>
    <span>State</span>
    <select value={state} onChange={event=>{setState(event.target.value);reset()}}>
     <option value="">Choose</option>
     {INDIAN_STATES.map(name=><option key={name} value={name}>{name}</option>)}
    </select>
   </label>
   <button type="submit" disabled={busy}>{busy?'Checking…':'Check'}</button>
  </form>
  {error&&<p className="bag-estimate-error" role="alert">{error}</p>}
  {checked&&!error&&<p className="bag-estimate-result" role="status">Delivering to {pincode}, {state}.</p>}
 </div>;
}
