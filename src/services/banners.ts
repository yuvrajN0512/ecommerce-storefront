import type {Banner} from '../types/catalog';
import {apiGet} from './api';

/** Published banners for one placement, in the order set in the admin.
 *  `offer` is the thin strip above the hero, `hero` the top carousel, and
 *  `promo` the strips between homepage sections. */
export async function getBanners(placement:'offer'|'hero'|'promo'='hero',signal?:AbortSignal):Promise<Banner[]>{
 const data=await apiGet<{results:Banner[]}|Banner[]>(`banners/?placement=${placement}`,signal);
 return Array.isArray(data)?data:data.results;
}
