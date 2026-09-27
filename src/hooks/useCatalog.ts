import {useEffect,useState} from 'react';
import type {Product} from '../types/catalog';
import {getProducts} from '../services/catalog';
export function useCatalog(){
 const [products,setProducts]=useState<Product[]>([]);const [error,setError]=useState('');const [loading,setLoading]=useState(true);const [attempt,setAttempt]=useState(0);
 useEffect(()=>{const controller=new AbortController();getProducts(controller.signal).then(p=>{if(!controller.signal.aborted){setProducts(p);setError('');setLoading(false)}}).catch(e=>{if(!controller.signal.aborted){setError(e instanceof Error?e.message:'Unable to load products.');setLoading(false)}});return()=>controller.abort()},[attempt]);
 return {products,error,loading,retry:()=>{setLoading(true);setAttempt(a=>a+1)}};
}
