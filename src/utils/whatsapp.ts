/** wa.me wants digits only, with the country code and no plus or spacing.
 *
 *  Indian numbers are written as "+91 98765 43210", "09876543210" or bare ten
 *  digits depending on who typed them, and wa.me silently fails on all three:
 *  the link opens WhatsApp on an invalid-number screen rather than erroring, so
 *  nobody notices until a customer says the button is broken. Rather than ask
 *  the owner to learn the format, the number is cleaned on the way out.
 *
 *  Ten digits are assumed to be Indian, which is the country this shop trades
 *  in; anything longer is taken to already carry its country code.
 */
export function waNumber(raw: string): string {
 const digits = (raw || '').replace(/\D/g, '').replace(/^0+/, '');
 if (!digits) return '';
 return digits.length === 10 ? `91${digits}` : digits;
}

/** The full chat link, or '' when there is no number to chat with. */
export function waLink(number: string, message: string): string {
 const digits = waNumber(number);
 if (!digits) return '';
 const text = (message || '').trim();
 return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
