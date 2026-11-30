export const BANKS: readonly string[] = [
  'BRI',
  'BNI',
  'Mandiri',
  'BCA',
  'BSI',
  'Bankaltimtara',
  'CIMB Niaga',
  'Permata',
  'BTN',
];

/** Logo resmi bank untuk langkah pemilihan rekening. */
export const BANK_LOGOS: Record<string, string> = {
  BRI: '/banks/bri.svg',
  BNI: '/banks/bni.svg',
  Mandiri: '/banks/mandiri.svg',
  BCA: '/banks/bca.svg',
  BSI: '/banks/bsi.svg',
  Bankaltimtara: '/banks/bankaltimtara.png',
  'CIMB Niaga': '/banks/cimb.svg',
  Permata: '/banks/permata.svg',
  BTN: '/banks/btn.svg',
};

/** Label instansi mitra, urutan kartu pada langkah "Dari instansi mana?". */
export const ORG_LABELS: Record<string, string> = {
  dkp: 'Dinas Kelautan dan Perikanan Kaltim',
  dispar: 'Dinas Pariwisata Kaltim',
  polairud: 'Polairud Polda Kaltim',
  bi: 'Bank Indonesia Kaltim',
  kampung: 'Pemerintah Kampung Pulau Derawan',
  kormi: 'KORMI Kaltim',
};

export const ORG_ORDER: readonly string[] = ['dkp', 'dispar', 'polairud', 'bi', 'kampung', 'kormi'];
