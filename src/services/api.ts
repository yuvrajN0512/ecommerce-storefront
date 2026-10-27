export class ApiError extends Error { constructor(message:string,public status:number){super(message);this.name='ApiError'} }
const CACHE_PREFIX='evolution:public:v1:';
const CACHE_MS=2*60*1000;
/** Bumped whenever staff save something. It lives in localStorage because
 *  sessionStorage is per tab: the admin clearing its own copy left a
 *  storefront open in another tab serving the catalogue it loaded before
 *  the edit. An entry written under an older stamp is ignored. */
export const PUBLIC_STAMP_KEY='evolution:public:stamp';
const STAMP_KEY=PUBLIC_STAMP_KEY;
function stamp(){try{return localStorage.getItem(STAMP_KEY)||'0'}catch{return '0'}}
const inFlight=new Map<string,Promise<unknown>>();
let cacheGeneration=0;

/** Public catalogue/content only. One request per URL, then a short session
 *  cache for route changes and reloads. Private account and staff data never
 *  enter browser storage. Failed requests are never cached. */
export function publicGet<T>(path:string):Promise<T>{
 const key=CACHE_PREFIX+path;
 try{
  const saved=sessionStorage.getItem(key);
  if(saved){const entry=JSON.parse(saved) as {until:number;stamp?:string;data:T};
   if(entry.until>Date.now()&&(entry.stamp??'0')===stamp())return Promise.resolve(entry.data);
   sessionStorage.removeItem(key);
  }
 }catch{/* Storage can be disabled; the request still works. */}
 const pending=inFlight.get(path) as Promise<T>|undefined;
 if(pending)return pending;
 const generation=cacheGeneration;
 const request=apiGet<T>(path).then(data=>{
  if(generation===cacheGeneration){
   try{sessionStorage.setItem(key,JSON.stringify({until:Date.now()+CACHE_MS,stamp:stamp(),data}))}catch{/* Storage is optional. */}
  }
  return data;
 }).finally(()=>{if(inFlight.get(path)===request)inFlight.delete(path)});
 inFlight.set(path,request);
 return request;
}

export function clearPublicCache(){
 cacheGeneration++;
 inFlight.clear();
 // Tell every other tab too, not just this one.
 try{localStorage.setItem(STAMP_KEY,String(Date.now()))}catch{/* Storage may be unavailable. */}
 try{for(let index=sessionStorage.length-1;index>=0;index--){
  const key=sessionStorage.key(index);
  if(key?.startsWith(CACHE_PREFIX))sessionStorage.removeItem(key);
 }}catch{/* Storage may be unavailable. */}
}
export async function apiGet<T>(path:string,signal?:AbortSignal):Promise<T>{
 const base=(import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/,'');
 const response=await fetch(`${base}/${path.replace(/^\//,'')}`,{signal,credentials:'include',headers:{Accept:'application/json'}});
 if(!response.ok)throw new ApiError('We could not load this information. Please try again.',response.status);
 if(!response.headers.get('content-type')?.includes('application/json'))throw new ApiError('The store API is not connected yet.',502);
 return response.json() as Promise<T>;
}

/** A POST that returns JSON, for the endpoints the storefront has to ask rather
 *  than read: the checkout quote is the only one so far.
 *  A 400 carries the reason the store gave, so it is surfaced rather than
 *  replaced with a generic failure. */
export async function apiPost<T>(path:string,body:unknown,signal?:AbortSignal):Promise<T>{
 const base=(import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/,'');
 const response=await fetch(`${base}/${path.replace(/^\//,'')}`,{
  method:'POST',signal,credentials:'include',
  // Django sets this cookie on the session endpoint; the account and order
  // endpoints are CSRF-protected because they act on a signed-in session.
  headers:{Accept:'application/json','Content-Type':'application/json',
           'X-CSRFToken':decodeURIComponent(document.cookie.split('; ').find(part=>part.startsWith('csrftoken='))?.split('=')[1]||'')},
  body:JSON.stringify(body),
 });
 const data=await response.json().catch(()=>null);
 if(!response.ok){
  const detail=data&&typeof data==='object'
   ? (data as Record<string,unknown>).detail ?? Object.values(data as Record<string,unknown>).flat()[0]
   : null;
  throw new ApiError(typeof detail==='string'?detail:'We could not work that out. Please try again.',response.status);
 }
 return data as T;
}
