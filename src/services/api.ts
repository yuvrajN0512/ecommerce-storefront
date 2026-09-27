export class ApiError extends Error { constructor(message:string,public status:number){super(message);this.name='ApiError'} }
export async function apiGet<T>(path:string,signal?:AbortSignal):Promise<T>{
 const base=(import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/,'');
 const response=await fetch(`${base}/${path.replace(/^\//,'')}`,{signal,credentials:'include',headers:{Accept:'application/json'}});
 if(!response.ok)throw new ApiError('We could not load this information. Please try again.',response.status);
 if(!response.headers.get('content-type')?.includes('application/json'))throw new ApiError('The store API is not connected yet.',502);
 return response.json() as Promise<T>;
}
