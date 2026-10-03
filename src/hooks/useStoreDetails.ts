import {useEffect,useState} from 'react';
import {apiGet} from '../services/api';

/** The parts of the footer the owner writes in the admin. */
export type StoreDetails = {
 store_name:string; contact_email:string; contact_phone:string; gst_number:string;
 /** The chat button's number and opening line. Blank number hides the button. */
 whatsapp_number:string; whatsapp_message:string;
 /** A map link for the address. Blank leaves the address as plain text. */
 map_url:string;
 footer_tagline:string; store_address:string; footer_payment_note:string;
 faq_eyebrow:string; faq_heading:string; faq_intro:string;
 faq_button_label:string; faq_button_url:string;
 blog_eyebrow:string; blog_heading:string; blog_intro:string; blog_hero_url:string;
};

/** One shared request per page load, as useCategories and useBrands do it: the
 *  footer is on every page and should not ask twice. */
let pending:Promise<StoreDetails>|null=null;
function loadOnce():Promise<StoreDetails>{
 // A failed attempt is not cached, so a later mount can retry.
 if(!pending)pending=apiGet<StoreDetails>('policies/').catch(error=>{pending=null;throw error});
 return pending;
}

/** Null until the request lands. The footer falls back to what it always said,
 *  so a slow or failed request never leaves an empty column. */
export function useStoreDetails():StoreDetails|null{
 const [details,setDetails]=useState<StoreDetails|null>(null);
 useEffect(()=>{
  let live=true;
  loadOnce().then(row=>{if(live)setDetails(row)}).catch(()=>{/* the fallbacks stand */});
  return()=>{live=false};
 },[]);
 return details;
}
