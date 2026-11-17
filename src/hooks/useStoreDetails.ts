import {useEffect,useState} from 'react';
import {apiGet,publicGet,PUBLIC_STAMP_KEY} from '../services/api';

/** The parts of the footer the owner writes in the admin. */
export type StoreDetails = {
 store_name:string; favicon_url:string; contact_email:string; contact_phone:string; gst_number:string;
 /** The chat button's number and opening line. Blank number hides the button. */
 whatsapp_number:string; whatsapp_message:string;
 /** A map link for the address. Blank leaves the address as plain text. */
 map_url:string;
 footer_tagline:string; store_address:string; footer_payment_note:string;
 faq_eyebrow:string; faq_heading:string; faq_intro:string;
 faq_button_label:string; faq_button_url:string;
 blog_eyebrow:string; blog_heading:string; blog_intro:string; blog_hero_url:string;
};

/** Null until the request lands. The footer falls back to what it always said,
 *  so a slow or failed request never leaves an empty column. */
export function useStoreDetails():StoreDetails|null{
 const [details,setDetails]=useState<StoreDetails|null>(null);
 useEffect(()=>{
  let live=true;
  publicGet<StoreDetails>('policies/').then(row=>{if(live)setDetails(row)}).catch(()=>{/* the fallbacks stand */});
  const refresh=(event:StorageEvent)=>{if(event.key===PUBLIC_STAMP_KEY)void apiGet<StoreDetails>('policies/').then(row=>{if(live)setDetails(row)}).catch(()=>{})};
  window.addEventListener('storage',refresh);
  return()=>{live=false;window.removeEventListener('storage',refresh)};
 },[]);
 return details;
}
