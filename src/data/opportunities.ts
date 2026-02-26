
// Database of Grants and Loans based on Region and Industry
export interface Opportunity {
  id: string;
  name: string;
  type: 'loan' | 'grant' | 'equity';
  description: string;
  regions: string[]; // 'All' or specific regions
  industries: string[]; // 'All' or specific industries like 'Tecnologia', 'Ristorante', etc.
  amountLimit?: string;
  url?: string;
}

export const OPPORTUNITIES: Opportunity[] = [
  // National
  {
    id: 'fondo-garanzia',
    name: 'Fondo di Garanzia PMI',
    type: 'loan',
    description: 'Garanzia statale fino all\'80% sui finanziamenti bancari per liquidità e investimenti.',
    regions: ['All'],
    industries: ['All'],
    amountLimit: 'Fino a 5M€',
    url: 'https://www.fondidigaranzia.it/'
  },
  {
    id: 'nuove-imprese-tasso-zero',
    name: 'ON - Oltre Nuove Imprese a Tasso Zero',
    type: 'loan',
    description: 'Finanziamento a tasso zero e contributo a fondo perduto per giovani e donne.',
    regions: ['All'],
    industries: ['All'],
    amountLimit: 'Fino a 3M€ (copertura 90%)',
    url: 'https://www.invitalia.it/cosa-facciamo/creiamo-nuove-aziende/nuove-imprese-a-tasso-zero'
  },
  {
    id: 'smart-start',
    name: 'Smart & Start Italia',
    type: 'loan',
    description: 'Finanziamento agevolato per startup innovative ad alto contenuto tecnologico.',
    regions: ['All'],
    industries: ['Tecnologia', 'SaaS', 'Hardware+SW', 'Marketplace', 'Startup Innovativa'],
    amountLimit: 'Fino a 1.5M€',
    url: 'https://www.invitalia.it/cosa-facciamo/rafforziamo-le-imprese/smartstart-italia'
  },
  {
    id: 'resto-al-sud',
    name: 'Resto al Sud',
    type: 'grant',
    description: 'Incentivo per la nascita di nuove attività nel Mezzogiorno. 50% fondo perduto, 50% tasso zero.',
    regions: ['Abruzzo', 'Basilicata', 'Calabria', 'Campania', 'Molise', 'Puglia', 'Sardegna', 'Sicilia'],
    industries: ['All'],
    amountLimit: 'Fino a 200k€',
    url: 'https://www.invitalia.it/cosa-facciamo/creiamo-nuove-aziende/resto-al-sud'
  },
  // Regional - Lombardia
  {
    id: 'lombardia-tech',
    name: 'Tech Fast Lombardia',
    type: 'grant',
    description: 'Contributo a fondo perduto per la trasformazione digitale delle PMI lombarde.',
    regions: ['Lombardia'],
    industries: ['Tecnologia', 'Manifattura', 'Servizi'],
    amountLimit: 'Fino a 250k€',
  },
  // Regional - Lazio
  {
    id: 'fondo-futuro',
    name: 'Fondo Futuro Lazio',
    type: 'loan',
    description: 'Microcredito per microimprese in fase di avvio.',
    regions: ['Lazio'],
    industries: ['All'],
    amountLimit: 'Fino a 25k€',
  },
  // Sector Specific
  {
    id: 'simest-ecommerce',
    name: 'SIMEST E-Commerce',
    type: 'loan',
    description: 'Finanziamento agevolato per lo sviluppo di soluzioni e-commerce in paesi esteri.',
    regions: ['All'],
    industries: ['Ecommerce', 'Retail', 'Manifattura'],
    amountLimit: 'Fino a 300k€',
  }
];

export const getOpportunities = (region: string, industry: string): Opportunity[] => {
  return OPPORTUNITIES.filter(op => {
    const regionMatch = op.regions.includes('All') || op.regions.includes(region);
    const industryMatch = op.industries.includes('All') || op.industries.includes(industry);
    return regionMatch && industryMatch;
  });
};
