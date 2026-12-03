export const ELLEN_API = {
  base: (process.env.ELLEN_API_URL || 'https://apiowo.vercel.app').replace(/\/$/, ''),
  apiKey: process.env.ELLEN_API_KEY || 'esd_owner_esdeath_7f3a9c2e1b8d4f6a0e5c9b7d3a1f8e2c',
};

export const CDN = {
  uploadUrl: process.env.CDN_UPLOAD_URL || 'https://cdn.dix.lat/upload',
  viewBase: process.env.CDN_VIEW_BASE || 'https://cdn.dix.lat/',
  apiKey: process.env.CDN_API_KEY || '246da193955f6d9b57dc094fcfd8330e7ecd3964d41097b2c8be97e9a0f69dff',
  fallbackUploadUrl: process.env.CDN_FALLBACK_URL || 'https://cdn.dix.lat/upload',
  fallbackUserAgent: process.env.CDN_FALLBACK_UA || 'Drive-Client',
  defaultExpiration: '30d',
};

export const EXT_APIS = {
  delirius: { url: 'https://api.delirius.online', key: null },
  siputzx: { url: 'https://app.siputzx.my.id', key: null },
  vreden: { url: 'https://api.vreden.web.id', key: null },
  ootaizumi: { url: 'https://api.ootaizumi.web.id', key: null },
  zenzxz: { url: 'https://api.zenzxz.my.id', key: null },
  lempi: { url: 'https://api.lempi.lat', key: 'montekey28' },
  alyacore: {
    url: (process.env.ALYACORE_URL || 'https://api.alyacore.xyz').replace(/\/$/, ''),
    key: process.env.ALYACORE_KEY || 'Duarte-zz12',
  },
  yuki: {
    url: (process.env.YUKI_API_URL || 'https://api.yuki-wabot.my.id').replace(/\/$/, ''),
    key: process.env.YUKI_API_KEY || 'YukiBot-MD',
  },
};

export function installGlobalApis() {
  globalThis.ELLEN_API = ELLEN_API;
  globalThis.CDN = CDN;
  globalThis.APIs = { ...EXT_APIS };
}
