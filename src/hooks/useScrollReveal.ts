import {useEffect} from 'react';

/** Reveals anything marked `.reveal` as it scrolls into view, once.
 *  Pass whatever changes the page (route, loaded data) so new nodes get picked up.
 *
 *  Sections that arrive after this runs are picked up too. They have to be: a
 *  `.reveal` starts at `opacity:0` and only the observer clears it, so a node
 *  that is never observed never appears at all. The promo banners went missing
 *  exactly that way — coming back to a home page whose catalogue was already
 *  loaded, the deps below did not change, this ran once before the banner
 *  request landed, and the banners mounted invisible and stayed invisible.
 *  Watching the DOM fixes it for every late section rather than for the one
 *  that was reported. */
export function useScrollReveal(deps:unknown[]){
 useEffect(()=>{
  // Motion is decoration here: with it turned down, everything is simply present.
  const still=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const show=(node:HTMLElement)=>node.classList.add('is-in');

  const observer=still?null:new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting){
    show(entry.target as HTMLElement);
    observer?.unobserve(entry.target);
   }
  },{rootMargin:'0px 0px -6% 0px',threshold:.06});

  function take(root:ParentNode){
   const nodes=Array.from(root.querySelectorAll<HTMLElement>('.reveal:not(.is-in)'));
   if(root instanceof HTMLElement&&root.matches('.reveal:not(.is-in)'))nodes.push(root);
   for(const node of nodes){if(still)show(node);else observer?.observe(node)}
  }
  take(document);

  // Anything React mounts later — a banner, a shelf, a band waiting on its own
  // request — is handed to the same observer the moment it appears.
  const watcher=new MutationObserver(records=>{
   for(const record of records)
    for(const added of record.addedNodes)
     if(added.nodeType===Node.ELEMENT_NODE)take(added as HTMLElement);
  });
  watcher.observe(document.body,{childList:true,subtree:true});

  return()=>{observer?.disconnect();watcher.disconnect()};
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },deps);
}
