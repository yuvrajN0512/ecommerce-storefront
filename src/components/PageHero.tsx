import {stockPhoto} from '../services/photos';
import {useState} from 'react';

type Props = {
 /** A Pexels id for the pictures chosen in code. */
 image?: number;
 /** A ready-made address, for a picture the owner sets in the admin. */
 src?: string;
 alt: string;
 eyebrow?: string;
 title: string;
 kicker?: string;
 /** A short banner for a page whose subject is the form below it, not the
  *  photograph: the policy pages and the order tracker. */
 short?: boolean;
};

/** The headline photograph a content page opens on, with its title laid over
 *  the foot. One implementation, because five pages drawing their own would
 *  drift apart the first time one of them was touched. */
export function PageHero({image, src, alt, eyebrow, title, kicker, short}: Props) {
 const picture = src || (image ? stockPhoto(image, 1600) : '');
 const [failedPicture,setFailedPicture]=useState('');
 const hasPicture=Boolean(picture&&picture!==failedPicture);
 return <section className={`page-hero${short ? ' short' : ''}${hasPicture?'':' no-picture'}`}>
  {hasPicture&&<img src={picture} alt={alt} loading="eager" fetchPriority="high" onError={()=>setFailedPicture(picture)}/>}
  <div className="page-hero-text">
   {eyebrow && <p className="eyebrow">{eyebrow}</p>}
   <h1>{title}</h1>
   {kicker && <p>{kicker}</p>}
  </div>
 </section>;
}
