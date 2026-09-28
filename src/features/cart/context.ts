import {createContext,useContext} from 'react';
import type {BagLine} from '../../types/catalog';

/** Adding to the bag is available anywhere a product is shown, not just on its page. */
const AddToBag=createContext<((line:BagLine)=>void)|null>(null);

export const AddToBagProvider=AddToBag.Provider;

export function useAddToBag(){
 const add=useContext(AddToBag);
 if(!add)throw new Error('useAddToBag must be used inside AddToBagProvider');
 return add;
}
