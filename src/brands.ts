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

/** A colour per maker, for the brand wall.
 *
 *  It follows CATEGORY_TINTS: the ink paints the rule across the top of the
 *  tile, the count and the hover border; the wash is only ever a soft halo
 *  around it. The tile itself stays white. Several logo files are JPEGs shot
 *  on white, so a tinted panel behind one would show as a white box sitting in
 *  a coloured card. Where a maker's own colour is well known it is used; the
 *  rest are spaced apart so no two neighbours read as the same. A maker with
 *  no entry falls back to the store accent. */
export const BRAND_TINTS:Record<string,{ink:string;wash:string}>={
 'Bambu Lab':    {ink:'#0f9b4a', wash:'#e7f6ec'},
 'Anycubic':     {ink:'#e06100', wash:'#fdf1e5'},
 'Creality':     {ink:'#1856c4', wash:'#e9f0fc'},
 'Elegoo':       {ink:'#d42a1e', wash:'#fceceb'},
 'FlashForge':   {ink:'#0a8ea8', wash:'#e5f4f7'},
 'Snapmaker':    {ink:'#2f7d5f', wash:'#e8f4ef'},
 'Sovol':        {ink:'#9a5b18', wash:'#f7efe6'},
 'Heygears':     {ink:'#6a2fb5', wash:'#f0eafb'},
 'Uniformation': {ink:'#5c6b7a', wash:'#eef1f4'},
 'TinkerX':      {ink:'#c3330f', wash:'#fdeee9'},
 'JAMG HE Silk': {ink:'#c62a7d', wash:'#fbeaf3'},
 'XTool':        {ink:'#3f3d8f', wash:'#ecebf7'},
 'LaserPecker':  {ink:'#5f8c12', wash:'#f0f6e6'},
 'Revopoint':    {ink:'#b07d0a', wash:'#f9f2df'},
};

export function brandTint(name:string){return BRAND_TINTS[name]}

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
