import {useEffect,useState} from 'react';

/** How long the row takes to collapse or reopen, in milliseconds. Kept a
 *  little above the CSS transition so the settling motion is never mistaken
 *  for the visitor scrolling. */
const SETTLE = 340;
/** Jitter, a trackpad's inertia and a rubber-band bounce all produce tiny
 *  deltas that should not toggle anything. */
const NOISE = 6;
/** Above the fold the row always shows: there is nothing to get out of the way of. */
const FLOOR = 140;

/** Hides the header's range row while the page is being read, and brings it
 *  back the moment the visitor scrolls up.
 *
 *  Only the second row goes: the logo, search and bag stay put, so the bar
 *  keeps working while the row that only matters when you are choosing where
 *  to go gets out of the way.
 *
 *  @param disabled true while the mobile drawer is open, where that row *is*
 *                  the drawer and tucking it would shut the menu under the
 *                  visitor's finger.
 */
export function useTuckNav(disabled:boolean){
 const [tucked,setTucked]=useState(false);

 useEffect(()=>{
  if(disabled)return;
  let last=window.scrollY;
  let frame=0;
  // Mirrors the state inside the closure so a change can be detected without
  // re-running this effect and re-reading the scroll position.
  let current=false;
  // Collapsing the row shortens the page, which moves the scroll position on
  // its own. Without this the browser's own correction reads as an upward
  // scroll, reopens the row, lengthens the page again and the row flickers
  // open and shut for as long as you keep scrolling.
  let settleUntil=0;

  function read(){
   frame=0;
   const now=performance.now();
   const y=window.scrollY;
   if(now<settleUntil){last=y;return}
   const delta=y-last;
   if(Math.abs(delta)<=NOISE)return;
   last=y;
   const next=y<FLOOR?false:delta>0;
   if(next!==current){
    current=next;
    settleUntil=now+SETTLE;
    setTucked(next);
   }
  }
  function onScroll(){ if(!frame)frame=requestAnimationFrame(read) }

  window.addEventListener('scroll',onScroll,{passive:true});
  return()=>{window.removeEventListener('scroll',onScroll);if(frame)cancelAnimationFrame(frame)};
 },[disabled]);

 // Derived rather than reset inside the effect: while the drawer is open the
 // row must stay put, and the effect re-attaches from a clean slate when it
 // closes again.
 return disabled?false:tucked;
}
