import {useEffect,useState} from 'react';
import {apiGet,publicGet,PUBLIC_STAMP_KEY} from '../services/api';

export type ServiceBlock={heading:string;body:string;points:string[];image:string;alt:string};
export type ServiceNote={heading:string;body:string};
export type ServicePageData={
 menu:'services'|'support';
 slug:string;
 /** The address it answers on, built by the server from the menu and the slug. */
 path:string;
 nav_label:string;
 title:string;
 eyebrow:string;
 intro:string;
 hero:{image:string;alt:string;kicker:string};
 points:string[];
 blocks:ServiceBlock[];
 notes:{heading:string;items:ServiceNote[]};
 /** The closing block. Each contact field is this page's own; blank means fall
  *  back to the shop's, so services and support can be answered by different
  *  people without every page repeating the same details. */
 contact_heading:string;
 contact_body:string;
 contact_email:string;
 contact_phone:string;
 contact_address:string;
 contact_map_url:string;
 seo_title:string;
 seo_description:string;
};

/** The published service and support pages.
 *
 *  `ready` matters here in a way it does not for the FAQ band: the page
 *  component has to tell "still loading" from "no such page", or every visit
 *  would flash "that page does not exist" before the content arrives.
 */
export function useServicePages():{pages:ServicePageData[];ready:boolean}{
 const [state,setState]=useState<{pages:ServicePageData[];ready:boolean}>({pages:[],ready:false});
 useEffect(()=>{
  let live=true;
  publicGet<ServicePageData[]>('pages/')
   .then(rows=>{if(live)setState({pages:rows,ready:true})})
   // The menu falls back to its static entries and the page says it is missing,
   // which is the truth available: the server did not answer.
   .catch(()=>{if(live)setState({pages:[],ready:true})});
  const refresh=(event:StorageEvent)=>{if(event.key===PUBLIC_STAMP_KEY)void apiGet<ServicePageData[]>('pages/').then(rows=>{if(live)setState({pages:rows,ready:true})}).catch(()=>{})};
  window.addEventListener('storage',refresh);
  return()=>{live=false;window.removeEventListener('storage',refresh)};
 },[]);
 return state;
}

export type MenuGroup={name:string;to:string;children:{label:string;to:string}[]};

/** The Services and Support entries in the header, built from the pages.
 *
 *  A menu with nothing behind it is a dead link, so a group with no published
 *  page is dropped rather than rendered pointing at nowhere.
 */
export function serviceMenu(pages:ServicePageData[]):MenuGroup[]{
 return ([['services','Services'],['support','Support']] as const)
  .map(([menu,name])=>{
   const items=pages.filter(page=>page.menu===menu);
   return {name,to:items[0]?.path||'',
           children:items.map(page=>({label:page.nav_label||page.title,to:page.path}))};
  })
  .filter(group=>group.children.length>0);
}
