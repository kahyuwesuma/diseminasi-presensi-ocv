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
