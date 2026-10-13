/** No longer the storefront's menu: the header, the footer's Shop column and the
 *  shop's category filter all read the admin's categories now, and each range's
 *  makers are read off the catalogue. What remains is the seed for `BRANDS`, the
 *  ordered list behind the homepage's brand wall, which has no model of its own. */
export const MENU:{name:string;children:string[]}[]=[
 {name:'3D Printer',children:['Bambu Lab','Anycubic','FlashForge','Snapmaker','Elegoo','Creality','Sovol']},
 {name:'Resin Printer',children:['Elegoo','Anycubic','Heygears','Uniformation','Creality']},
 {name:'Filament',children:['TinkerX PLA','TinkerX PLA Matte','TinkerX PETG','TinkerX ABS','TinkerX TPU','Elegoo','JAMG HE Silk']},
 {name:'Resin',children:['Anycubic','Elegoo']},
 {name:'Laser Engraver',children:['XTool','LaserPecker']},
 {name:'3D Scanner',children:['Revopoint','Creality']},
 {name:'Spare Parts',children:['Bambu Lab']},
 {name:'3D Pen',children:[]},
];

/** A picture chosen for a range, used on the homepage card in place of the first
 *  product's photograph.
 *
 *  Every spare-part photograph the suppliers give us is shot on #f7f7f7, so on
 *  the white card it showed as a grey box. This one is the same Bambu Lab build
 *  plate with that backdrop flooded to true white. A range with no entry here
 *  still falls back to a product photograph, so nothing else has to change. */
export const CATEGORY_IMAGES:Record<string,string>={
 'Spare Parts':'/categories/spare-parts.jpg',
};

/** A colour per range, for the homepage cards.
 *
 *  The first value paints the rule across the top of the card, the arrow and
 *  the hover border; the second is a wash behind the caption. It is only ever
 *  applied to the caption, never behind the photograph: almost every product
 *  is shot on white, and a tinted panel behind a white picture is exactly the
 *  box this card was fixed to remove. A range with no entry falls back to the
 *  store accent, so adding a range needs no colour to look right. */
export const CATEGORY_TINTS:Record<string,{ink:string;wash:string}>={
 '3D Printer':    {ink:'#d63a14', wash:'#fdeee9'},
 'Resin Printer': {ink:'#6d3ad6', wash:'#f0ecfd'},
 'Filament':      {ink:'#0f8f83', wash:'#e6f4f2'},
 'Resin':         {ink:'#5f8c12', wash:'#f0f6e6'},
 'Laser Engraver':{ink:'#c26a06', wash:'#fdf2e3'},
 '3D Scanner':    {ink:'#2360c9', wash:'#e9f0fd'},
 'Spare Parts':   {ink:'#4a5b6e', wash:'#eef1f4'},
 '3D Pen':        {ink:'#c32a6b', wash:'#fdeaf2'},
};

/** Services and support sit apart from the product ranges: they are not categories,
 *  so they stay out of the product ranges and out of the shop's category filter. */
/** The fixed right-hand entries.
 *
 *  Services and Support are no longer here: those pages are written in the
 *  admin, so their menus are built from /api/v1/pages/ by serviceMenu() and a
 *  page added there appears in the bar without a deploy. Blog and Contact are
 *  routes in the app rather than content rows, so they stay.
 *
 *  No children: each is one page, so it sits in the bar as a plain link rather
 *  than a menu with a single item behind a caret.
 */
export const UTILITY_MENU:{name:string;to:string;children:{label:string;to:string}[]}[]=[
 {name:"Location",to:"/location",children:[]},
 {name:'About',to:'/about',children:[]},
 {name:'Blog',to:'/blog',children:[]},
 {name:'Contact',to:'/contact',children:[]},
];
