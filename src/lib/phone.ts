export interface Country {
  /** ISO 3166-1 alpha-2 */
  iso: string;
  /** Portuguese name */
  name: string;
  /** Dial code without "+" */
  dial: string;
}

export const DEFAULT_COUNTRY_ISO = "BR";

export const COUNTRIES: Country[] = [
  { iso: "BR", name: "Brasil", dial: "55" },
  { iso: "PT", name: "Portugal", dial: "351" },
  { iso: "US", name: "Estados Unidos", dial: "1" },
  { iso: "CA", name: "Canadá", dial: "1" },
  { iso: "AR", name: "Argentina", dial: "54" },
  { iso: "BO", name: "Bolívia", dial: "591" },
  { iso: "CL", name: "Chile", dial: "56" },
  { iso: "CO", name: "Colômbia", dial: "57" },
  { iso: "EC", name: "Equador", dial: "593" },
  { iso: "PY", name: "Paraguai", dial: "595" },
  { iso: "PE", name: "Peru", dial: "51" },
  { iso: "UY", name: "Uruguai", dial: "598" },
  { iso: "VE", name: "Venezuela", dial: "58" },
  { iso: "MX", name: "México", dial: "52" },
  { iso: "CR", name: "Costa Rica", dial: "506" },
  { iso: "PA", name: "Panamá", dial: "507" },
  { iso: "DO", name: "República Dominicana", dial: "1" },
  { iso: "ES", name: "Espanha", dial: "34" },
  { iso: "FR", name: "França", dial: "33" },
  { iso: "DE", name: "Alemanha", dial: "49" },
  { iso: "IT", name: "Itália", dial: "39" },
  { iso: "GB", name: "Reino Unido", dial: "44" },
  { iso: "IE", name: "Irlanda", dial: "353" },
  { iso: "NL", name: "Países Baixos", dial: "31" },
  { iso: "BE", name: "Bélgica", dial: "32" },
  { iso: "CH", name: "Suíça", dial: "41" },
  { iso: "AT", name: "Áustria", dial: "43" },
  { iso: "SE", name: "Suécia", dial: "46" },
  { iso: "NO", name: "Noruega", dial: "47" },
  { iso: "DK", name: "Dinamarca", dial: "45" },
  { iso: "FI", name: "Finlândia", dial: "358" },
  { iso: "PL", name: "Polônia", dial: "48" },
  { iso: "RO", name: "Romênia", dial: "40" },
  { iso: "GR", name: "Grécia", dial: "30" },
  { iso: "TR", name: "Turquia", dial: "90" },
  { iso: "RU", name: "Rússia", dial: "7" },
  { iso: "UA", name: "Ucrânia", dial: "380" },
  { iso: "AO", name: "Angola", dial: "244" },
  { iso: "MZ", name: "Moçambique", dial: "258" },
  { iso: "CV", name: "Cabo Verde", dial: "238" },
  { iso: "ZA", name: "África do Sul", dial: "27" },
  { iso: "NG", name: "Nigéria", dial: "234" },
  { iso: "EG", name: "Egito", dial: "20" },
  { iso: "MA", name: "Marrocos", dial: "212" },
  { iso: "AE", name: "Emirados Árabes Unidos", dial: "971" },
  { iso: "SA", name: "Arábia Saudita", dial: "966" },
  { iso: "IL", name: "Israel", dial: "972" },
  { iso: "IN", name: "Índia", dial: "91" },
  { iso: "CN", name: "China", dial: "86" },
  { iso: "JP", name: "Japão", dial: "81" },
  { iso: "KR", name: "Coreia do Sul", dial: "82" },
  { iso: "SG", name: "Singapura", dial: "65" },
  { iso: "AU", name: "Austrália", dial: "61" },
  { iso: "NZ", name: "Nova Zelândia", dial: "64" },
];

export function findCountry(iso: string): Country {
  return COUNTRIES.find((c) => c.iso === iso) ?? COUNTRIES[0];
}

const E164 = /^\+[1-9][0-9]{6,14}$/;

export function isValidE164(value: string): boolean {
  return E164.test(value);
}

/** Digits only, no leading zeros (national trunk prefix). */
function nationalDigits(input: string): string {
  return input.replace(/\D/g, "").replace(/^0+/, "");
}

/**
 * Builds the E.164 number to store. Returns:
 *  - null when the field was left empty (phone is optional)
 *  - the E.164 string when valid
 *  - undefined when the user typed something that is not a valid number
 */
export function toE164(country: Country, national: string): string | null | undefined {
  const digits = nationalDigits(national);
  if (!digits) return null;
  const candidate = `+${country.dial}${digits}`;
  return isValidE164(candidate) ? candidate : undefined;
}

/** Visual mask while typing. Brazil gets (11) 98765-4321; others are grouped loosely. */
export function formatNational(country: Country, input: string): string {
  const d = nationalDigits(input);
  if (country.iso === "BR") {
    const x = d.slice(0, 11);
    if (x.length <= 2) return x;
    if (x.length <= 6) return `(${x.slice(0, 2)}) ${x.slice(2)}`;
    if (x.length <= 10) return `(${x.slice(0, 2)}) ${x.slice(2, 6)}-${x.slice(6)}`;
    return `(${x.slice(0, 2)}) ${x.slice(2, 7)}-${x.slice(7)}`;
  }
  return d.slice(0, 15 - country.dial.length).replace(/(\d{3,4})(?=\d)/g, "$1 ");
}

/** Splits a stored E.164 number back into country + formatted national part. */
export function parseE164(value: string | null | undefined): {
  country: Country;
  national: string;
} {
  if (!value || !isValidE164(value)) {
    return { country: findCountry(DEFAULT_COUNTRY_ISO), national: "" };
  }
  const digits = value.slice(1);
  // Longest dial code wins; BR is preferred on ties (e.g. +1 resolves to US first in list order).
  const match = [...COUNTRIES]
    .sort((a, b) => b.dial.length - a.dial.length)
    .find((c) => digits.startsWith(c.dial));
  const country = match ?? findCountry(DEFAULT_COUNTRY_ISO);
  const rest = digits.slice(country.dial.length);
  return { country, national: formatNational(country, rest) };
}

/** Password rule shared by sign up, reset and profile. */
export function validatePassword(password: string): string | null {
  if (password.length < 8) return "A senha precisa ter pelo menos 8 caracteres.";
  if (password.length > 72) return "A senha pode ter no máximo 72 caracteres.";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return "Use letras e números na senha.";
  }
  return null;
}
