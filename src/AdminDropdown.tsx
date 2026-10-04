import {useEffect,useRef,useState} from 'react';
import {CaretDown} from '@phosphor-icons/react';
import './AdminDropdown.css';

type Option={value:string;label:string;depth?:number};

/** Browser-native select popups can flip upward near the bottom of a form.
 *  This menu stays attached below its field and scrolls when it is long. */
export function AdminDropdown({label,value,options,onChange,disabled=false}:{label:string;value:string;options:Option[];onChange:(value:string)=>void;disabled?:boolean}){
 const [open,setOpen]=useState(false);
 const root=useRef<HTMLDivElement>(null);
 const selected=options.find(option=>option.value===value)?.label||options[0]?.label||'';

 useEffect(()=>{
  if(!open)return;
  const menu=root.current?.querySelector('.adm-dropdown-list');
  if(menu){
   const overflow=menu.getBoundingClientRect().bottom-window.innerHeight+16;
   if(overflow>0)window.scrollBy({top:overflow,behavior:'smooth'});
  }
  const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false)};
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){setOpen(false);root.current?.querySelector('button')?.focus()}};
  document.addEventListener('pointerdown',outside);
  document.addEventListener('keydown',escape);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)};
 },[open]);

 return <div className="adm-dropdown" ref={root}>
  <button type="button" className="adm-dropdown-trigger" disabled={disabled} aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={()=>setOpen(current=>!current)}>
   <span>{selected}</span><CaretDown size={14} aria-hidden="true"/>
  </button>
  {open&&<div className="adm-dropdown-list" role="menu" aria-label={label}>
   {options.map(option=><button type="button" key={option.value} role="menuitemradio" aria-checked={option.value===value} className={`${option.value===value?'selected':''}${option.depth?' adm-dropdown-child':''}`}
    onClick={()=>{onChange(option.value);setOpen(false)}}>{option.label}</button>)}
  </div>}
 </div>;
}
