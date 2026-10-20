import {useEffect} from 'react';

/** Sets the tab title while a page is shown. The server writes the same title
 *  into the first page load (backend/store/seo.py); this keeps it right as the
 *  shopper moves around without reloading. */
export function usePageTitle(title:string|undefined){
 useEffect(()=>{if(title)document.title=title},[title]);
}
