import type {Banner} from '../types/catalog';
import {publicGet} from './api';

/** Published banners for one placement, in the order set in the admin.
 *  `offer` is the thin strip above the hero, `hero` the top carousel, and
 *  `promo` the strips between homepage sections. */
export async function getBanners(placement:'offer'|'hero'|'promo'|'popup'='hero',signal?:AbortSignal):Promise<Banner[]>{
 if(signal?.aborted)throw new DOMException('Aborted','AbortError');
 const data=await publicGet<{results:Banner[]}|Banner[]>(`banners/?placement=${placement}`);
 return Array.isArray(data)?data:data.results;
}
