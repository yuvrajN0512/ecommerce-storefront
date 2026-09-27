/** A random RFC 4122 v4 identifier, usable wherever the page is served from.
 *
 *  `crypto.randomUUID` exists only in a secure context, so it is undefined on a
 *  phone opening the site over plain HTTP on the local network, and on any
 *  deployment that is not on HTTPS. Calling it there throws, and a throw during
 *  render unmounts the whole app — the checkout went blank rather than
 *  degrading. `crypto.getRandomValues` has no such restriction, so it carries
 *  the fallback; `Math.random` is the last resort for a very old browser.
 */
export function randomId():string{
 const cryptoApi = typeof crypto === 'undefined' ? undefined : crypto;

 if(typeof cryptoApi?.randomUUID === 'function') return cryptoApi.randomUUID();

 const bytes = new Uint8Array(16);
 if(typeof cryptoApi?.getRandomValues === 'function') cryptoApi.getRandomValues(bytes);
 else for(let i=0;i<bytes.length;i++) bytes[i] = Math.floor(Math.random()*256);

 bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
 bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 1
 const hex = Array.from(bytes, byte => byte.toString(16).padStart(2,'0'));
 return `${hex.slice(0,4).join('')}-${hex.slice(4,6).join('')}-${hex.slice(6,8).join('')}-${hex.slice(8,10).join('')}-${hex.slice(10,16).join('')}`;
}
