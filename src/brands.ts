import {MENU} from './catalogue';

/** Filed under a range but not a maker, so they never belong on the brand wall. */
const NOT_A_BRAND=['Washing & Curing Station'];

/** TinkerX is listed once per material in the menu; the wall shows the house brand once. */
function houseName(name:string){return name.startsWith('TinkerX')?'TinkerX':name}

/** Every maker across every range, in menu order, listed once. */
export const BRANDS:string[]=[...new Set(
 MENU.flatMap(range=>range.children).filter(name=>!NOT_A_BRAND.includes(name)).map(houseName)
)];

/** Logos from the shop's own collection artwork on 3devolution.in, and for the
 *  makers it has no artwork for, from each maker's own site.
 *  A maker with no file here falls back to a typeset wordmark on the wall. */
const LOGOS:Record<string,string>={
 'Bambu Lab':'bambu-lab.png',
 'Anycubic':'anycubic.jpg',
 'FlashForge':'flashforge.png',
 'Snapmaker':'snapmaker.png',
 'Elegoo':'elegoo.jpg',
 'Creality':'creality.png',
 'TinkerX':'tinkerx.png',
 'XTool':'xtool.png',
 'LaserPecker':'laserpecker.png',
 'Revopoint':'revopoint.png',
 'Sovol':'sovol.png',
 'Heygears':'heygears.png',
 'Uniformation':'uniformation.png',
 'JAMG HE Silk':'jamg-he-silk.png',
};

export function brandLogo(name:string){
 const file=LOGOS[name];
 return file?`/images/brands/${file}`:'';
}

/** Does a product's brand belong to this maker?
 *  The house brand is stored per material — "TinkerX PLA", "TinkerX PETG" — so
 *  the one TinkerX tile has to claim the whole family, not just an exact hit. */
export function isBrand(maker:string,productBrand:string){
 return productBrand===maker||productBrand.startsWith(`${maker} `);
}
