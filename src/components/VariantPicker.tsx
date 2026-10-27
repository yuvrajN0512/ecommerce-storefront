import type {Product} from '../types/catalog';
import {readAxes,offered,pickAxis,type Axes} from '../utils/variants';

export function VariantPicker({product,axes,onChange,hideColour}:{
 product:Product;axes:Axes;onChange:(next:Axes)=>void;hideColour?:boolean;
}){
 const {ones,twos}=readAxes(product);
 // A colour axis is drawn as swatches; without a hex there is nothing to show
 // but the word, so it falls back to the same pills the size axis uses.
 const swatched=twos.length>0&&product.options.some(option=>option.option_two&&option.color_hex);

 return <div className="variant-picker">
  {twos.length>0&&!hideColour&&<Axis
   label={product.option_two_name||'Colour'}
   value={axes.two}
   values={twos}
   swatches={swatched}
   hexFor={value=>product.options.find(option=>option.option_two===value)?.color_hex||''}
   enabled={value=>offered(product.options,'option_two',value)}
   onPick={value=>onChange(pickAxis(product,axes,'option_two',value))}/>}

  {ones.length>0&&<Axis
   label={product.option_one_name||'Size'}
   value={axes.one}
   values={ones}
   swatches={false}
   hexFor={()=>''}
   enabled={value=>offered(product.options,'option_one',value)}
   onPick={value=>onChange(pickAxis(product,axes,'option_one',value))}/>}
 </div>;
}

function Axis({label,value,values,swatches,hexFor,enabled,onPick}:{
 label:string;value:string;values:string[];swatches:boolean;
 hexFor:(value:string)=>string;enabled:(value:string)=>boolean;onPick:(value:string)=>void;
}){
 return <div className="variant-axis">
  {/* The swatch carries no text, so the chosen colour is named here —
      otherwise the only cue is the ring, which colour blindness can hide. */}
  <span className="variant-label">{label}{value&&<em>{value}</em>}</span>
  <div className={`variant-values${swatches?' as-swatches':''}`} role="radiogroup" aria-label={label}>
   {values.map(item=>{
    const live=enabled(item);
    return <button key={item} type="button" role="radio" aria-checked={value===item}
     aria-label={swatches?`${label} ${item}`:undefined}
     title={swatches?item:undefined}
     disabled={!live}
     className={`variant-value${value===item?' active':''}${live?'':' out'}`}
     style={swatches?{['--swatch' as string]:hexFor(item)||'#d9d9d9'}:undefined}
     onClick={()=>onPick(item)}>
     {swatches?<span className="variant-swatch"/>:item}
    </button>;
   })}
  </div>
 </div>;
}
