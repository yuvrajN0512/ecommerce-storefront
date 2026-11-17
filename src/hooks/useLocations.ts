import {useEffect,useState} from 'react';
import {publicGet,PUBLIC_STAMP_KEY} from '../services/api';
export type Location={id:number;name:string;address:string;city:string;state:string;pincode:string;contact_phone:string;contact_email:string;map_url:string};
export function useLocations(){const [locations,setLocations]=useState<Location[]>([]);useEffect(()=>{let live=true;const load=()=>publicGet<Location[]>('locations/').then(rows=>{if(live)setLocations(rows)}).catch(()=>{});void load();const changed=(e:StorageEvent)=>{if(e.key===PUBLIC_STAMP_KEY)void load()};window.addEventListener('storage',changed);return()=>{live=false;window.removeEventListener('storage',changed)}},[]);return locations}
export function locationAddress(location:Location){return [location.address,location.city,location.state,location.pincode].filter(Boolean).join(', ')}
