// Task 5 road material manifest. Hashes/bytes come from the SUMMARY that `assets-src/coast-asphalt/bake.py` prints.
// Convention: one UV repeat = ROAD_UV_METRES (u across the road, v along it). Textures are KTX2 UASTC + zstd with a full
// mip chain, rows written v = 0 first (load with flipY = false, the KTX2Loader default). normal is OpenGL / tangent space.
export type MaterialMap = 'baseColor' | 'normal' | 'packed';
export type MaterialColorSpace = 'srgb' | 'linear';
/** Texture resolution per quality tier; Low keeps the procedural road and loads nothing. */
export const TIERS = { medium: 1024, high: 2048, ultra: 2048 } as const; // Ultra adds a detail normal (coast-road-material.ts)
export type MaterialTier = keyof typeof TIERS;

export interface MaterialFile { map: MaterialMap; resolution: number; url: string; bytes: number; sha256: string; colorSpace: MaterialColorSpace }
export interface MaterialManifestEntry {
  id: string;
  tileMetres: number;
  /** packed.r = ambient occlusion, packed.g = dry roughness, packed.b = puddle mask (0 dry .. 1 standing water). */
  packing: { r: string; g: string; b: string };
  license: { id: string; creator: string; sourceUrl: string };
  source: { master: string; script: string; masterSha256: string; scriptSha256: string; inputSha256: Record<string, string> };
  files: MaterialFile[];
  budgets: { downloadBytes: Record<number, number>; gpuBytes: Record<MaterialTier, number> };
}

/** GPU bytes of the three maps once transcoded to an 8 bpp block format (BC7 / ASTC 4x4), mips included (x 4/3). */
export const gpuBytesEstimate = (resolution: number): number => Math.round(3 * resolution * resolution * 4 / 3);

export const MATERIAL_MANIFEST: Record<string, MaterialManifestEntry> = {
  'coast-asphalt': {
    id: 'coast-asphalt',
    tileMetres: 24,
    packing: { r: 'ambient occlusion', g: 'dry roughness', b: 'puddle mask' },
    license: { id: 'CC0-1.0', creator: 'Rob Tuytel', sourceUrl: 'https://polyhaven.com/a/asphalt_02' },
    source: {
      master: 'assets-src/coast-asphalt/coast-asphalt.blend',
      script: 'assets-src/coast-asphalt/bake.py',
      masterSha256: '2ff9854764e8c720a24be7f94def94d304c9d498703c188dc810691547e182d7',
      scriptSha256: '66689328b47d121d0d09fb39e03ba100b350760966a98a6c476d9546b2e78588',
      inputSha256: {
        'asphalt_02_diff_4k.jpg': 'd1601354507b6c4a46aa741b9134f9f23f738596a2bdcd20792e50ca554018e0',
        'asphalt_02_nor_gl_4k.png': 'ab7e53a881eed0fb97fd8b7940fb5e3d5396e76623f823c054710b2701de63ae',
        'asphalt_02_rough_4k.jpg': '62e0461c25fe1cb411abf8ef3afaf080e16bf96ef7fd2acd180e9867ce95aabd',
        'asphalt_02_ao_4k.jpg': 'aed3afe9e5fb7c7689cb262fd13a7d6e19352cd903b6bdd3699ca04fea6cccae',
      },
    },
    files: [
      { map: 'baseColor', resolution: 1024, url: 'materials/coast-asphalt/asphalt_basecolor_1k.ktx2', bytes: 1_024_221, sha256: '81a1263a38c8bfcf14fe25caa25cf50aee70fc3841ea428bb16c9c93b2831395', colorSpace: 'srgb' },
      { map: 'normal', resolution: 1024, url: 'materials/coast-asphalt/asphalt_normal_1k.ktx2', bytes: 964_762, sha256: '29aa01caf5e8c9a3fae591f051b27fc64157caa8ec12999614bb71693c63a832', colorSpace: 'linear' },
      { map: 'packed', resolution: 1024, url: 'materials/coast-asphalt/asphalt_packed_1k.ktx2', bytes: 1_108_759, sha256: '09d5ebef51eb5ed3cfd447e3bb0bb0ce104b7548fc93f6d69159c29a757badff', colorSpace: 'linear' },
      { map: 'baseColor', resolution: 2048, url: 'materials/coast-asphalt/asphalt_basecolor_2k.ktx2', bytes: 4_181_791, sha256: 'b43cfb73d7bf61935924b6c155ce8e5968a8f7f2f27aa6881674e8daa7d4badc', colorSpace: 'srgb' },
      { map: 'normal', resolution: 2048, url: 'materials/coast-asphalt/asphalt_normal_2k.ktx2', bytes: 4_218_327, sha256: 'a36d5fdb339f89e90e01070cac198095fbeac44134e1578bbda6e7e46fe686d3', colorSpace: 'linear' },
      { map: 'packed', resolution: 2048, url: 'materials/coast-asphalt/asphalt_packed_2k.ktx2', bytes: 4_416_629, sha256: '9ac0c207f76d96a7c1e2cdc1c8353dd2a19da1a2f57f3104323926c05c7edf60', colorSpace: 'linear' },
    ],
    budgets: {
      downloadBytes: { 1024: 3_300_000, 2048: 13_000_000 },
      gpuBytes: { medium: 4_500_000, high: 17_500_000, ultra: 17_500_000 },
    },
  },
  // Task 5b step 4: Neon Downtown wet city asphalt, a drop-in for coast-asphalt (assets-src/neon-asphalt/README.md).
  'neon-asphalt': {
    id: 'neon-asphalt',
    tileMetres: 24,
    packing: { r: 'ambient occlusion', g: 'dry roughness', b: 'puddle mask' },
    license: { id: 'CC0-1.0', creator: 'Dimitrios Savva', sourceUrl: 'https://polyhaven.com/a/asphalt_track' },
    source: {
      master: 'assets-src/neon-asphalt/neon-asphalt.blend',
      script: 'assets-src/neon-asphalt/bake.py',
      masterSha256: '0ff54850ab42b0f1626c4011e43b59f1426041ab28a6fe323b3b1f4920d7933b',
      scriptSha256: 'aac90de7bb3cbaa03b4f160f0ae88a4fffe187cf0a2d0f3a464121b7eba5acb2',
      inputSha256: {
        'asphalt_track_diff_4k.jpg': '5719cb6a2cacdcd22edc82118be79a54b24c681aa2a6c1c3bf6a00d50f68c6c9',
        'asphalt_track_nor_gl_4k.png': 'b4a8aa21b43c27faeb349ae43cff15f753b08078173a8c38a9eecfac2eedcdf1',
        'asphalt_track_rough_4k.jpg': '2666b02ff3293dad8b44b6b69131d09a51ca25d087133d3ccf5a0e820e5fac33',
        'asphalt_track_ao_4k.jpg': '1bd099b091e50af2f00881a17e2203476285f520699a39a194708cbb988127b9',
      },
    },
    files: [
      { map: 'baseColor', resolution: 1024, url: 'materials/neon-asphalt/asphalt_basecolor_1k.ktx2', bytes: 917_342, sha256: '6ec00f9a89f4979c97435bcb85b4b0c66870c80b33c91195a03daea09a7dbb90', colorSpace: 'srgb' },
      { map: 'normal', resolution: 1024, url: 'materials/neon-asphalt/asphalt_normal_1k.ktx2', bytes: 617_599, sha256: '02371d47dab66dc3f100539c39bf00a7fee30dacfa1896f3fde79848d6b7f661', colorSpace: 'linear' },
      { map: 'packed', resolution: 1024, url: 'materials/neon-asphalt/asphalt_packed_1k.ktx2', bytes: 494_718, sha256: '2907da9590db49e0da98460ab775dbb5329e5470dad563ac9e65309a00ea02b1', colorSpace: 'linear' },
      { map: 'baseColor', resolution: 2048, url: 'materials/neon-asphalt/asphalt_basecolor_2k.ktx2', bytes: 3_692_563, sha256: 'eab658d2fcaf89589a3f06467032e6fc4b73c83978f817eea3126e1e4c7447f6', colorSpace: 'srgb' },
      { map: 'normal', resolution: 2048, url: 'materials/neon-asphalt/asphalt_normal_2k.ktx2', bytes: 3_059_005, sha256: 'faed186420bb76171afd0baa67df83fd3fc75c48722197c3767acbe1e88c56c3', colorSpace: 'linear' },
      { map: 'packed', resolution: 2048, url: 'materials/neon-asphalt/asphalt_packed_2k.ktx2', bytes: 1_959_317, sha256: '35cbe880a49cbe91f2674ce51d337e40ef807cd3611ccdef8a50d628f1a6f0ed', colorSpace: 'linear' },
    ],
    budgets: {
      downloadBytes: { 1024: 3_300_000, 2048: 13_000_000 },
      gpuBytes: { medium: 4_500_000, high: 17_500_000, ultra: 17_500_000 },
    },
  },
  // Neon Downtown ground: wet concrete slabs beside the road, same maps as neon-asphalt on a 7.2 m planar tile
  // (assets-src/neon-pavement/README.md). Not wired into the scene yet.
  'neon-pavement': {
    id: 'neon-pavement',
    tileMetres: 7.2,
    packing: { r: 'ambient occlusion', g: 'dry roughness', b: 'puddle mask' },
    license: { id: 'CC0-1.0', creator: 'Charlotte Baglioni', sourceUrl: 'https://polyhaven.com/a/concrete_pavement' },
    source: {
      master: 'assets-src/neon-pavement/neon-pavement.blend',
      script: 'assets-src/neon-pavement/bake.py',
      masterSha256: 'b9ca40a6b1aa2bdeadd14679d1b15337ef48eeb415ea504bb318b997f9134355',
      scriptSha256: '7f18b5f7514ae9d4d2bcf8f9e8a9cc0bf507e233e32db0b325c07fb0642eb7c4',
      inputSha256: {
        'concrete_pavement_diff_4k.jpg': 'a1e3883c740fb73e24c8d4d181b8223382da967a4ffca01488a895d17676fb6b',
        'concrete_pavement_nor_gl_4k.png': '5fe151952320d03a05513aa59d4249f5a73d00de6c803ab4b3145f2a64c0a9a3',
        'concrete_pavement_rough_4k.jpg': '8da7c47876de509add8ac96270b71ae7ec070faf9dc36c9f0c0a75f70dac0619',
        'concrete_pavement_ao_4k.jpg': 'c335500df3d0778abce52751c887b9906b4a75d434673352fe324ae64365aeb2',
      },
    },
    files: [
      { map: 'baseColor', resolution: 1024, url: 'materials/neon-pavement/pavement_basecolor_1k.ktx2', bytes: 567_062, sha256: 'b32d2370a732a692ce4b556af2d7fc78c6375df27891045947594bc9d31862eb', colorSpace: 'srgb' },
      { map: 'normal', resolution: 1024, url: 'materials/neon-pavement/pavement_normal_1k.ktx2', bytes: 743_413, sha256: '8a929dbaf3384d8bd9d95c57650f6047b5c2de9f84d6bc0a00672f6df5bbf009', colorSpace: 'linear' },
      { map: 'packed', resolution: 1024, url: 'materials/neon-pavement/pavement_packed_1k.ktx2', bytes: 737_102, sha256: 'f260cb00b01aaa8fdea5a44d58a6d3a41412b244a5d697612ecc785cd9b6398c', colorSpace: 'linear' },
      { map: 'baseColor', resolution: 2048, url: 'materials/neon-pavement/pavement_basecolor_2k.ktx2', bytes: 2_192_973, sha256: '703b67083531db2516cae3f8e5624b612c1d756d70a90ce1eac40d1bd14a7ea0', colorSpace: 'srgb' },
      { map: 'normal', resolution: 2048, url: 'materials/neon-pavement/pavement_normal_2k.ktx2', bytes: 2_881_521, sha256: '3e6f6707a96595924981ff051d3f8bbf11b3c881df683013b3919c3fd6f628e7', colorSpace: 'linear' },
      { map: 'packed', resolution: 2048, url: 'materials/neon-pavement/pavement_packed_2k.ktx2', bytes: 2_834_730, sha256: '314e9c27cfe5167834a005812fb8f25d82dde3fb7157a561c0ee6df6b8bbd81d', colorSpace: 'linear' },
    ],
    budgets: {
      downloadBytes: { 1024: 3_300_000, 2048: 13_000_000 },
      gpuBytes: { medium: 4_500_000, high: 17_500_000, ultra: 17_500_000 },
    },
  },
  // Tokyo Afterdark tunnel lining and rail deck: formwork concrete, 2 m x 2 m panels with joints and tie holes, baked in
  // Blender (assets-src/tokyo-concrete/README.md). Same maps and packing as neon-pavement; packed.b is a damp-streak mask.
  'tokyo-concrete': {
    id: 'tokyo-concrete',
    tileMetres: 4,
    packing: { r: 'ambient occlusion', g: 'dry roughness', b: 'damp streak mask' },
    license: { id: 'CC0-1.0', creator: 'Charlotte Baglioni', sourceUrl: 'https://polyhaven.com/a/concrete_wall_008' },
    source: {
      master: 'assets-src/tokyo-concrete/tokyo-concrete.blend',
      script: 'assets-src/tokyo-concrete/bake.py',
      masterSha256: 'f1e8e3445c9d8d3c1da72a64b8d7af1b2721e51c74d8d878cd202f487ccdbfda',
      scriptSha256: 'b8e8ddf3a94c74426fa62b220aa5366dde0cc89e76618419aebdfd6ae4d55735',
      inputSha256: {
        'concrete_wall_008_diff_4k.jpg': '9452c58ce2256afe9e96f04952712a1c22c012b61dc048ad10a18e62f6c26c63',
        'concrete_wall_008_nor_gl_4k.png': '8e11ba4e68cdaf4817f5ae2ba25de9bc47276be74c016588b9809c8088faafff',
        'concrete_wall_008_rough_4k.jpg': 'a680afcc21e0cb3009cce032f17a3e851cb3b0c03601b2b8ab7924887d7ad376',
        'concrete_wall_008_ao_4k.jpg': '55b87c360507342f4422d3d32e6de54cacb659fa5b47b850e5a01cde4c0dc9d5',
      },
    },
    files: [
      { map: 'baseColor', resolution: 1024, url: 'materials/tokyo-concrete/concrete_basecolor_1k.ktx2', bytes: 411_633, sha256: '3d6a8cc600c9c5be7755a0a98d7513d1251632f78d157c9229f6e39554aa1efe', colorSpace: 'srgb' },
      { map: 'normal', resolution: 1024, url: 'materials/tokyo-concrete/concrete_normal_1k.ktx2', bytes: 222_575, sha256: '8436dd3950caac45da9ff652a22c5b50c0f3d320d2104b66f879b516d42cd3d4', colorSpace: 'linear' },
      { map: 'packed', resolution: 1024, url: 'materials/tokyo-concrete/concrete_packed_1k.ktx2', bytes: 606_504, sha256: '8a936b02b27a9a6a121a6eabed01abad5f2cb85f7d22602adf76814d3fb4d8ae', colorSpace: 'linear' },
      { map: 'baseColor', resolution: 2048, url: 'materials/tokyo-concrete/concrete_basecolor_2k.ktx2', bytes: 1_579_448, sha256: '1c2a792d5a3e2259586bd622520df52a0ef4ab58b866201f61f83194bd9a9635', colorSpace: 'srgb' },
      { map: 'normal', resolution: 2048, url: 'materials/tokyo-concrete/concrete_normal_2k.ktx2', bytes: 767_819, sha256: '9ec390b52df506d53bda475f0669f21489eeba28688d739a6c87104c349501e3', colorSpace: 'linear' },
      { map: 'packed', resolution: 2048, url: 'materials/tokyo-concrete/concrete_packed_2k.ktx2', bytes: 2_205_895, sha256: 'c966513372768a2273641baf208f7aa72500b26a3c0dcd35eeb4094ea4f34607', colorSpace: 'linear' },
    ],
    budgets: {
      downloadBytes: { 1024: 3_300_000, 2048: 13_000_000 },
      gpuBytes: { medium: 4_500_000, high: 17_500_000, ultra: 17_500_000 },
    },
  },
};
