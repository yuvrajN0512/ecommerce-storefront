import {WhatsappLogo} from '@phosphor-icons/react';
import {useStoreDetails} from '../hooks/useStoreDetails';
import {waLink} from '../utils/whatsapp';
import './WhatsAppButton.css';

/**
 * The floating "chat on WhatsApp" button.
 *
 * It is how most of this shop's customers would rather ask a question, so it
 * sits on every page rather than only on contact. The number and the opening
 * message are written in the admin under Settings > Store details; with no
 * number set the button is not drawn at all, because a chat link to nowhere is
 * worse than no button.
 */
export function WhatsAppButton(){
 const details=useStoreDetails();
 const href=waLink(details?.whatsapp_number||'',details?.whatsapp_message||'');
 if(!href)return null;
 return <a className="wa-button" href={href} target="_blank" rel="noreferrer"
           aria-label="Chat with us on WhatsApp">
  <WhatsappLogo size={30} weight="fill"/>
  <span>Talk to us</span>
 </a>;
}
