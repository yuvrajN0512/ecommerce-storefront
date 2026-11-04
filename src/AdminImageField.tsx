import {useId,useRef,useState} from 'react';
import {Image as ImageIcon,Trash,UploadSimple} from '@phosphor-icons/react';
import {adminErrorMessage} from './adminErrors';

type Api=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Props={
 label:string;
 value:string;
 folder:'products'|'banners'|'categories'|'brands'|'blog'|'pages';
 onChange:(url:string)=>void;
 required?:boolean;
 hint?:string;
 /** Allow a short silent clip as well as a picture. Only the banner uses this:
  *  the storefront renders a hero slide as <video> when the file is one. */
 allowVideo?:boolean;
};

/** Matches what the storefront treats as a video slide. */
export const IS_VIDEO=/\.(mp4|webm|mov|m4v)(\?|#|$)/i;

/** Pick a picture from this computer. The file is uploaded and its stored URL kept. */
export function AdminImageField({label,value,folder,onChange,required,hint,allowVideo}:Props){
 const input=useRef<HTMLInputElement>(null);
 const id=useId();
 const [busy,setBusy]=useState(false),[error,setError]=useState('');

 async function choose(file?:File){
  if(!file)return;
  setBusy(true);setError('');
  try{
   const body=new FormData();
   // the endpoint stores a clip only when it arrives under this name
   body.append(allowVideo&&file.type.startsWith('video/')?'video':'image',file);
   body.append('folder',folder);
   // Sent as multipart, so this bypasses the JSON helper.
   const response=await fetch('/api/v1/staff/uploads/',{
    method:'POST',credentials:'include',
    headers:{'X-CSRFToken':decodeURIComponent(document.cookie.split('; ').find(part=>part.startsWith('csrftoken='))?.split('=')[1]||'')},
    body,
   });
   const data=await response.json().catch(()=>({detail:'The server did not return a response.'}));
   if(!response.ok)throw new Error(adminErrorMessage(data,`Upload failed (${response.status}).`));
   onChange(data.url);
  }catch(e){setError((e as Error).message)}finally{
   setBusy(false);
   if(input.current)input.current.value='';
  }
 }

 return <div className="adm-image-field">
  <span className="adm-image-label" id={`${id}-label`}>{label}{required&&!value&&<em> · required</em>}</span>
  <div className="adm-image-row">
   <span className="adm-image-preview">{value
    ? IS_VIDEO.test(value)
      ? <video src={value} muted loop playsInline autoPlay/>
      : <img src={value} alt=""/>
    : <ImageIcon size={22}/>}</span>
   <div className="adm-image-controls">
    <input ref={input} id={id} type="file"
           accept={allowVideo
            ?'image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime,video/x-m4v'
            :'image/jpeg,image/png,image/webp'}
           aria-labelledby={`${id}-label`}
           onChange={event=>void choose(event.target.files?.[0])}/>
    <div className="adm-image-buttons">
     <button type="button" className="adm-image-browse" disabled={busy} onClick={()=>input.current?.click()}>
      <UploadSimple size={15}/> {busy?'Uploading…':value?(allowVideo?'Replace file':'Replace photo'):'Browse…'}
     </button>
     {value&&!busy&&<button type="button" className="adm-image-remove" onClick={()=>onChange('')}>
      <Trash size={14}/> Remove
     </button>}
    </div>
    <small>{error||hint||(allowVideo
     ?'JPG, PNG or WebP up to 5 MB · MP4, WebM, MOV or M4V up to 20 MB'
     :'JPG, PNG or WebP · up to 5 MB')}</small>
   </div>
  </div>
 </div>;
}

export type {Api as AdminImageApi};
