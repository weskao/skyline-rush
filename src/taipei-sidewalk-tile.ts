import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace } from 'three';

const WIDTH = 64, MORTAR = [106, 102, 95], PAVER = [142, 136, 127];

/** Repeating stone joints for the existing 6.8 × 12 m sidewalk instance. */
export function createTaipeiSidewalkTile(): DataTexture {
  const pixels = new Uint8Array(WIDTH * WIDTH * 4);
  for (let z=0;z<WIDTH;z++) for (let x=0;x<WIDTH;x++) {
    const row = z>>4, stagger = (x + (row%2)*8) % WIDTH;
    const column = stagger>>4;
    const joint = z%16===0 || stagger%16===0;
    const stone = joint ? MORTAR : PAVER;
    const grain = (x*13+z*19+(x*z)%17)%9 - 4;
    const variation = joint ? 0 : (row*7+column*11)%9 - 4;
    const offset = (z*WIDTH+x)*4;
    pixels[offset] = stone[0] + grain + variation;
    pixels[offset+1] = stone[1] + grain + variation;
    pixels[offset+2] = stone[2] + grain + variation;
    pixels[offset+3] = 255;
  }
  const tile = new DataTexture(pixels,WIDTH,WIDTH);
  tile.name = 'Taipei brick sidewalk joints';
  tile.repeat.set(4,6);
  tile.wrapS = tile.wrapT = RepeatWrapping;
  tile.colorSpace = SRGBColorSpace;
  tile.generateMipmaps = true;
  tile.minFilter = LinearMipmapLinearFilter;
  tile.magFilter = LinearFilter;
  tile.anisotropy = 2;
  tile.needsUpdate = true;
  return tile;
}
