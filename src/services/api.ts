export class ApiError extends Error { constructor(message:string,public status:number){super(message);this.name='ApiError'} }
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
