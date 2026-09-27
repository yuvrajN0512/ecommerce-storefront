# Brand logos

Every maker on the homepage brand wall has a file here, mapped in `src/brands.ts`.

From the shop's own collection artwork on 3devolution.in:

    bambu-lab.png  anycubic.jpg  flashforge.png  snapmaker.png
    elegoo.jpg     creality.png  tinkerx.png

The live site had no artwork for these four, so they came from each maker's own
site: sovol3d.com, store.heygears.com, uniformation3d.com and jamghe.com.

    sovol.png  heygears.png  uniformation.png  jamg-he-silk.png

To replace one: drop the file here and point its entry in `LOGOS`
(`src/brands.ts`) at the new name. Transparent PNG is best, roughly 600px on the
long edge, the logo centred with a little breathing room. Any maker missing from
`LOGOS` falls back to a typeset wordmark, so the wall never shows a broken tile.
