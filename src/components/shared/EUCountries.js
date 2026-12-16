export const EU_COUNTRIES = [
  { code: 'GB', name: 'United Kingdom' },
  { code: 'IE', name: 'Ireland' },
  { code: 'DE', name: 'Germany' },
  { code: 'FR', name: 'France' },
  { code: 'IT', name: 'Italy' },
  { code: 'ES', name: 'Spain' },
  { code: 'NL', name: 'Netherlands' },
  { code: 'BE', name: 'Belgium' },
  { code: 'LU', name: 'Luxembourg' },
  { code: 'AT', name: 'Austria' },
  { code: 'DK', name: 'Denmark' },
  { code: 'FI', name: 'Finland' },
  { code: 'SE', name: 'Sweden' },
  { code: 'PT', name: 'Portugal' },
  { code: 'GR', name: 'Greece' },
  { code: 'CZ', name: 'Czech Republic' },
  { code: 'PL', name: 'Poland' },
  { code: 'HU', name: 'Hungary' },
  { code: 'RO', name: 'Romania' },
  { code: 'BG', name: 'Bulgaria' },
  { code: 'HR', name: 'Croatia' },
  { code: 'SK', name: 'Slovakia' },
  { code: 'SI', name: 'Slovenia' },
  { code: 'EE', name: 'Estonia' },
  { code: 'LV', name: 'Latvia' },
  { code: 'LT', name: 'Lithuania' },
  { code: 'CY', name: 'Cyprus' },
  { code: 'MT', name: 'Malta' },
];

export const EU_DEFAULT_COUNTRY = 'GB';

// Countries valid for the merchant's *legal address* on vatCreateMerchant.
// This is independent of the VAT jurisdiction — the business HQ can sit
// outside the EU (e.g. a US-incorporated entity registering for UK/EU VAT).
// Common business-HQ jurisdictions are listed first, followed by every
// EU country supported elsewhere in the app.
const NON_EU_BUSINESS_COUNTRIES = [
  { code: 'US', name: 'United States' },
  { code: 'CA', name: 'Canada' },
  { code: 'AU', name: 'Australia' },
  { code: 'NZ', name: 'New Zealand' },
  { code: 'IN', name: 'India' },
  { code: 'SG', name: 'Singapore' },
  { code: 'CH', name: 'Switzerland' },
  { code: 'NO', name: 'Norway' },
  { code: 'IS', name: 'Iceland' },
  { code: 'JP', name: 'Japan' },
  { code: 'AE', name: 'United Arab Emirates' },
];

export const MERCHANT_ADDRESS_COUNTRIES = [
  ...NON_EU_BUSINESS_COUNTRIES,
  ...EU_COUNTRIES,
];

export const VAT_RETURN_TYPES = [
  { value: 'VAT_Regular', label: 'VAT Regular' },
  { value: 'EC_Sales_List', label: 'EC Sales List' },
  { value: 'Intrastat', label: 'Intrastat' },
];

export const VAT_FILING_FREQUENCIES = [
  { value: 'Monthly', label: 'Monthly' },
  { value: 'Quarterly', label: 'Quarterly' },
  { value: 'Annual', label: 'Annual' },
];

export const VAT_STAGGER_GROUPS = [
  { value: 'Stagger 1', label: 'Stagger 1 (Jan/Apr/Jul/Oct)' },
  { value: 'Stagger 2', label: 'Stagger 2 (Feb/May/Aug/Nov)' },
  { value: 'Stagger 3', label: 'Stagger 3 (Mar/Jun/Sep/Dec)' },
  { value: 'Monthly', label: 'Monthly' },
];

export const VAT_UPLOAD_SCHEMAS = [
  { value: 'AvaTemplate', label: 'AvaTemplate' },
  { value: 'AVTR', label: 'AVTR' },
];
