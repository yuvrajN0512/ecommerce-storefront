/** Turn nested API validation errors into messages that identify the field. */
export function adminErrorMessage(value:unknown, fallback:string):string{
 function collect(item:unknown, path:string[]):string[]{
  if(typeof item==='string')return [path.length?`${path.join(' — ')}: ${item}`:item];
  if(Array.isArray(item))return item.flatMap(entry=>collect(entry,path));
  if(item&&typeof item==='object')return Object.entries(item).flatMap(([key,entry])=>{
   const label=key.replace(/_/g,' ').replace(/^\w/,letter=>letter.toUpperCase());
   return collect(entry,key==='detail'||key==='non_field_errors'||path[path.length-1]===label?path:[...path,label]);
  });
  return [];
 }
 return collect(value,[]).join(' ')||fallback;
}

/** Ask the admin shell to reveal the affected field and its error. */
export function showAdminError(message:string, field?:string){
 window.dispatchEvent(new CustomEvent('staff-validation-error',{detail:{message,field}}));
}

export function firstAdminErrorField(value:unknown):string|undefined{
 if(!value||typeof value!=='object'||Array.isArray(value))return undefined;
 return Object.keys(value).find(key=>key!=='detail'&&key!=='non_field_errors');
}
