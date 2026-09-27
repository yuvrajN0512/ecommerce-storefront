import {useEffect} from 'react';

/** Reveals anything marked `.reveal` as it scrolls into view, once.
 *  Pass whatever changes the page (route, loaded data) so new nodes get picked up. */
export function useScrollReveal(deps:unknown[]){
 useEffect(()=>{
  const nodes=Array.from(document.querySelectorAll<HTMLElement>('.reveal:not(.is-in)'));
  if(!nodes.length)return;
  // Motion is decoration here: with it turned down, everything is simply present.
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   nodes.forEach(node=>node.classList.add('is-in'));
   return;
  }
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting){
    entry.target.classList.add('is-in');
    observer.unobserve(entry.target);
   }
  },{rootMargin:'0px 0px -6% 0px',threshold:.06});
  nodes.forEach(node=>observer.observe(node));
  return()=>observer.disconnect();
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },deps);
}
