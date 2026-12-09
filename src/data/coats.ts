export interface CoatOffset {
  dx: number;
  dy: number;
  scale: number;
}

export interface CoatItem {
  name: string;
  originalPrice: string;
  equivalent2026: string;
  desktopOffset: CoatOffset;
  mobileOffset: CoatOffset;
}

export const COATS: readonly CoatItem[] = [
  {
    name: 'Mura Women’s Bouclé Coat (1980s)',
    originalPrice: '~55,000 YUD',
    equivalent2026: '~€280',
    desktopOffset: { dx: -10, dy: 0, scale: 1.05 },
    mobileOffset: { dx: -7, dy: 0, scale: 1.05 },
  },
  {
    name: 'Muralist Women’s Robe Coat (1980s)',
    originalPrice: '~60,000 YUD',
    equivalent2026: '~€305',
    desktopOffset: { dx: -6, dy: 0, scale: 1 },
    mobileOffset: { dx: -4, dy: 0, scale: 1 },
  },
  {
    name: 'Mura LeOna Women’s Belted Coat (~2005)',
    originalPrice: '~65,000 SIT',
    equivalent2026: '~€425',
    desktopOffset: { dx: -10, dy: 0, scale: 1 },
    mobileOffset: { dx: -4, dy: 0, scale: 1 },
  },
  {
    name: 'Mura Design Women’s Classic Trench Coat / Balonar (1980s)',
    originalPrice: '~42,500 YUD',
    equivalent2026: '~€225',
    desktopOffset: { dx: 0, dy: 8, scale: 1.1 },
    mobileOffset: { dx: -4, dy: 0, scale: 1.1 },
  },
  {
    name: 'Mura Luxury Wool, Cashmere & Angora Coat (1980s)',
    originalPrice: '~102,500 YUD',
    equivalent2026: '~€535',
    desktopOffset: { dx: -6, dy: 0, scale: 1 },
    mobileOffset: { dx: -6, dy: 0, scale: 1 },
  },
  {
    name: 'Mura Winter Coat with Faux-Fur Collar (~2005)',
    originalPrice: '~70,000 SIT',
    equivalent2026: '~€455',
    desktopOffset: { dx: -15, dy: 0, scale: 1.03 },
    mobileOffset: { dx: -13, dy: 0, scale: 1.03 },
  },
  {
    name: 'Mura Faux-Suede ¾ Jacket (~2005)',
    originalPrice: '~47,500 SIT',
    equivalent2026: '~€310',
    desktopOffset: { dx: 0, dy: 0, scale: 1 },
    mobileOffset: { dx: 4, dy: 0, scale: 1 },
  },
  {
    name: 'Mura Design Classic Belted Trench Coat (~2000)',
    originalPrice: '~45,000 SIT',
    equivalent2026: '~€380',
    desktopOffset: { dx: 0, dy: 5, scale: 1 },
    mobileOffset: { dx: 0, dy: 4, scale: 1 },
  },
];
