/* Public settings. Never commit actual payment details to a preview. */
const cfpConfig = {
  purchase: {
    enabled: false,
    email: 'contacto.ericknikson@gmail.com',
    whatsapp: null, // E.164 digits only, without the leading +.
    methods: {
      yape: { label: 'Yape', holder: null, qr: null },
      transferencia: { label: 'Transferencia BCP', holder: null, account: null, cci: null },
    },
  },
  products: {
    'CFP-EXCEL': { name: 'Excel', compatibility: 'Microsoft 365 de escritorio para Windows.', regular: 1990, launch: 1990 },
    'CFP-SHEETS': { name: 'Google Sheets', compatibility: 'Google Sheets en un navegador de escritorio.', regular: 1990, launch: 1990 },
    'CFP-PACK': { name: 'Pack completo', compatibility: 'Microsoft 365 de escritorio para Windows y Google Sheets en un navegador de escritorio.', regular: 2990, launch: 2490 },
  },
  promotion: {
    enabled: false,
    timeZone: 'America/Lima',
    // Use ISO 8601 with Lima's -05:00 offset. End is exclusive.
    startsAt: null,
    endsAt: null,
    durationDays: 15,
  },
  legal: {
    approved: false,
    sellerName: null,
    terminos: null,
    privacidad: null,
    reembolsos: null,
    soporte: null,
    vendedor: null,
  },
  complaints: { enabled: false, url: null },
};
