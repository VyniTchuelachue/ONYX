import type { JobTiming, ProposalStart, ProposalStatus, Specialty, VehicleType } from '../constants';
import { placeLabelFor } from '../domain/geo';
import { seededRandom, uuid } from '../domain/codes';
import { shortName } from '../domain/market';
import type { Message, Profile, Proposal, ServiceOffer, ServiceTier, TechnicianPrivate } from '../types';
import type { DemoConversation, DemoJob } from '../backend/demo/store';
import { DEMO_USER_IDS, seedTechnicianId } from './technicians';

/** FICTIONAL marketplace data: services on sale, open jobs, proposals and messages. */

interface SeedService {
  tech: number;
  specialty: Specialty;
  title: string;
  description: string;
  /** [title, price, hours, what is included] for each package. */
  tiers: [string, number, number, string[]][];
  orders: number;
}

const SEED_SERVICES: SeedService[] = [
  {
    tech: 1,
    specialty: 'mechanic',
    title: 'Vidange complète à domicile ou au bureau',
    description:
      "Je viens chez vous ou à votre travail, dans Akwa, Bonanjo, Deido et Bali. L'huile usée repart avec moi et je vous montre l'ancien filtre avant de le jeter. Comptez une petite heure sur place.",
    tiers: [
      ['Huile et filtre', 25000, 1, ['Huile minérale 4 L', 'Filtre à huile', 'Déplacement compris']],
      ['Vidange et contrôles', 38000, 2, ['Huile semi-synthétique 4 L', 'Filtres à huile et à air', 'Contrôle de 12 points', 'Déplacement compris']],
      ['Révision', 65000, 4, ['Huile synthétique 5 L', 'Tous les filtres', 'Bougies (essence)', 'Lecture des codes défaut', 'Déplacement compris']],
    ],
    orders: 86,
  },
  {
    tech: 1,
    specialty: 'diagnostics',
    title: 'Voyant moteur allumé : diagnostic à la valise',
    description:
      "Je branche la valise, je lis les codes et je vous explique la panne avec des mots simples. Vous recevez un prix pour la réparation, sans obligation de la faire avec moi.",
    tiers: [
      ['Lecture des codes', 10000, 1, ['Valise toutes marques', 'Explication de la panne', 'Déplacement compris']],
      ['Diagnostic complet', 20000, 2, ['Valise toutes marques', 'Essai sur route', 'Contrôle batterie et alternateur', 'Rapport écrit']],
    ],
    orders: 54,
  },
  {
    tech: 2,
    specialty: 'mechanic',
    title: 'Changement des plaquettes de frein avant',
    description:
      'Plaquettes neuves de bonne qualité, posées en moins de deux heures à Bonamoussadi, Makepe ou Kotto. Je contrôle les disques et le liquide en même temps.',
    tiers: [
      ['Plaquettes avant', 32000, 2, ['Plaquettes neuves', 'Nettoyage des étriers', 'Essai de freinage']],
      ['Avant et arrière', 58000, 3, ['Quatre jeux de plaquettes', 'Appoint de liquide de frein', 'Essai de freinage']],
    ],
    orders: 41,
  },
  {
    tech: 3,
    specialty: 'tires',
    title: 'Réparation de crevaison sur place, jour et nuit',
    description: 'Dites-moi où vous êtes : je viens avec le compresseur et le cric, même à 3 h du matin. Autour de Ndokoti, j’arrive en général en vingt minutes.',
    tiers: [
      ['Un pneu', 5000, 1, ['Mèche ou rustine', 'Gonflage des quatre pneus', 'Déplacement jusqu’à 5 km']],
      ['Deux pneus', 8000, 1, ['Deux réparations', 'Gonflage', 'Déplacement jusqu’à 5 km']],
    ],
    orders: 212,
  },
  {
    tech: 4,
    specialty: 'electrical',
    title: 'Recherche de panne électrique',
    description:
      'Phares, vitres, démarreur, court-circuit : je cherche la cause au multimètre et je répare le faisceau proprement, sans bricolage au ruban adhésif.',
    tiers: [
      ['Recherche de panne', 12000, 2, ['Contrôle du circuit', 'Fusibles remplacés', 'Prix de la réparation']],
      ['Recherche et réparation simple', 25000, 4, ['Recherche de panne', 'Jusqu’à 2 h de réparation', 'Petites fournitures']],
    ],
    orders: 33,
  },
  {
    tech: 5,
    specialty: 'towing',
    title: 'Remorquage sur plateau à Douala',
    description: 'Votre voiture voyage sur le plateau, les quatre roues levées, bien sanglée. Je vous dépose avec elle à l’adresse de votre choix.',
    tiers: [
      ['Jusqu’à 10 km', 25000, 1, ['Plateau', 'Chargement au treuil', 'Une personne transportée']],
      ['Jusqu’à 25 km', 40000, 2, ['Plateau', 'Chargement au treuil', 'Deux personnes transportées']],
    ],
    orders: 67,
  },
  {
    tech: 6,
    specialty: 'ac',
    title: 'Recharge de climatisation avec test de fuite',
    description:
      'Une climatisation qui ne refroidit plus a souvent une fuite. Je la cherche d’abord, je recharge ensuite, et je mesure la température en sortie devant vous.',
    tiers: [
      ['Recharge R134a', 25000, 2, ['Mise sous vide', 'Recharge de gaz', 'Mesure de la température']],
      ['Recharge et entretien', 42000, 3, ['Recharge de gaz', 'Recherche de fuite UV', 'Filtre d’habitacle neuf', 'Désinfection du circuit']],
    ],
    orders: 58,
  },
  {
    tech: 7,
    specialty: 'mechanic',
    title: 'Remplacement de l’embrayage, main-d’œuvre',
    description: 'Dépose de la boîte, pose de votre kit et réglage. Je peux acheter le kit pour vous et vous donner la facture du magasin.',
    tiers: [
      ['Citadine', 45000, 8, ['Dépose et repose de la boîte', 'Pose du kit fourni', 'Essai sur route']],
      ['Berline ou 4×4', 70000, 12, ['Dépose et repose de la boîte', 'Pose du kit fourni', 'Vidange de boîte', 'Essai sur route']],
    ],
    orders: 19,
  },
  {
    tech: 8,
    specialty: 'battery',
    title: 'Dépannage batterie et démarrage au booster',
    description: 'La voiture ne démarre pas le matin ? Je viens avec un booster, je teste la batterie et l’alternateur, et je vous dis si elle peut encore servir.',
    tiers: [
      ['Démarrage', 6000, 1, ['Démarrage au booster', 'Test de la batterie', 'Déplacement compris']],
      ['Batterie 60 Ah posée', 52000, 1, ['Batterie neuve garantie 12 mois', 'Pose', 'Test de l’alternateur', 'Reprise de l’ancienne']],
    ],
    orders: 94,
  },
  {
    tech: 9,
    specialty: 'tires',
    title: 'Montage et équilibrage de quatre pneus',
    description: 'Apportez vos pneus ou choisissez-les chez moi à Logpom. Équilibrage à la machine et valves neuves comprises.',
    tiers: [
      ['Montage', 12000, 1, ['Quatre pneus montés', 'Valves neuves', 'Équilibrage']],
      ['Montage et géométrie', 24000, 2, ['Quatre pneus montés', 'Valves neuves', 'Équilibrage', 'Réglage du parallélisme']],
    ],
    orders: 47,
  },
  {
    tech: 12,
    specialty: 'mechanic',
    title: 'Nettoyage d’injecteurs diesel au banc',
    description: 'Fumée noire, consommation en hausse, démarrage difficile : les injecteurs passent au banc, vous voyez les mesures avant et après.',
    tiers: [
      ['Quatre injecteurs', 60000, 6, ['Dépose et repose', 'Passage au banc', 'Mesures avant et après']],
      ['Injecteurs et filtre', 78000, 7, ['Dépose et repose', 'Passage au banc', 'Filtre à gasoil neuf', 'Purge du circuit']],
    ],
    orders: 22,
  },
  {
    tech: 15,
    specialty: 'bodywork',
    title: 'Retouche de peinture et petites bosses',
    description: 'Une rayure de parking, une portière enfoncée : je redresse, je mastique au minimum et je retrouve la teinte exacte de votre voiture.',
    tiers: [
      ['Une rayure', 20000, 6, ['Ponçage', 'Teinte à l’identique', 'Vernis']],
      ['Un élément complet', 45000, 24, ['Débosselage', 'Apprêt et peinture', 'Vernis', 'Polissage']],
      ['Deux éléments', 80000, 48, ['Débosselage', 'Apprêt et peinture', 'Vernis', 'Polissage']],
    ],
    orders: 16,
  },
  {
    tech: 17,
    specialty: 'diagnostics',
    title: 'Contrôle avant achat d’une voiture d’occasion',
    description:
      'Avant de payer, faites-la examiner. Je vous accompagne chez le vendeur, je contrôle le moteur, la boîte, le châssis et les papiers, et je vous donne mon avis franc.',
    tiers: [
      ['Contrôle sur place', 20000, 2, ['40 points contrôlés', 'Lecture des codes défaut', 'Avis de vive voix']],
      ['Contrôle avec rapport', 35000, 3, ['40 points contrôlés', 'Lecture des codes défaut', 'Essai sur route', 'Rapport écrit et photos']],
    ],
    orders: 73,
  },
  {
    tech: 18,
    specialty: 'mechanic',
    title: 'Remplacement de courroie de distribution',
    description: 'Je cale le moteur dans les règles et je change les galets en même temps que la courroie. L’ancienne vous est rendue.',
    tiers: [
      ['Courroie et galets', 55000, 6, ['Main-d’œuvre', 'Calage du moteur', 'Contrôle de la pompe à eau']],
      ['Avec pompe à eau', 75000, 8, ['Main-d’œuvre', 'Calage du moteur', 'Pose de la pompe à eau', 'Liquide de refroidissement']],
    ],
    orders: 28,
  },
  {
    tech: 19,
    specialty: 'ac',
    title: 'Climatisation : panne de compresseur ou de commande',
    description: 'La clim souffle chaud alors qu’elle vient d’être rechargée ? Le problème est souvent électrique. Je teste le compresseur, le pressostat et la commande.',
    tiers: [['Diagnostic climatisation', 15000, 2, ['Test du compresseur', 'Test du circuit électrique', 'Prix de la réparation']]],
    orders: 25,
  },
  {
    tech: 16,
    specialty: 'tires',
    title: 'Pneu de secours : remplacement sur la route',
    description: 'Vous avez une roue de secours mais pas le matériel, ou pas envie de le faire au bord de la route ? Je viens la monter.',
    tiers: [['Pose de la roue de secours', 4000, 1, ['Déplacement', 'Pose de la roue', 'Contrôle de la pression']]],
    orders: 39,
  },
];

interface SeedJob {
  driver: number;
  title: string;
  description: string;
  specialty: Specialty;
  vehicle: { type: VehicleType; make: string; model: string; year: number };
  budget: number | null;
  timing: JobTiming;
  lat: number;
  lng: number;
  minutesAgo: number;
  /** Technicians who already answered: [n, price, start, hours, message]. */
  proposals: [number, number, ProposalStart, number, string][];
}

const SEED_JOBS: SeedJob[] = [
  {
    driver: 0,
    title: 'Bruit métallique au freinage sur Toyota Corolla',
    description: 'Depuis une semaine, j’entends un grincement métallique à l’avant quand je freine, surtout le matin. La voiture freine encore bien. Je peux la laisser une demi-journée.',
    specialty: 'mechanic',
    vehicle: { type: 'car', make: 'Toyota', model: 'Corolla', year: 2012 },
    budget: 45000,
    timing: 'this_week',
    lat: 4.0525,
    lng: 9.7125,
    minutesAgo: 34,
    proposals: [[7, 42000, 'tomorrow', 3, 'Bonjour, ce bruit vient presque toujours des plaquettes. Je les change et je contrôle les disques. Pièces comprises dans le prix.']],
  },
  {
    driver: 1,
    title: 'Vidange et filtres pour deux voitures de service',
    description: 'Notre petite entreprise a deux Hyundai Accent à entretenir. Idéalement le même jour, au bureau à Bonanjo, entre 9 h et 15 h. Facture souhaitée.',
    specialty: 'mechanic',
    vehicle: { type: 'car', make: 'Hyundai', model: 'Accent', year: 2016 },
    budget: 80000,
    timing: 'flexible',
    lat: 4.0405,
    lng: 9.6905,
    minutesAgo: 95,
    proposals: [
      [2, 76000, 'this_week', 4, 'Je peux passer jeudi à 9 h et finir les deux voitures avant midi. Huile semi-synthétique, filtres et facture compris.'],
      [18, 70000, 'this_week', 5, 'Bonjour Madame, je m’occupe déjà de plusieurs flottes à Bonanjo. Prix pour les deux voitures, filtres compris.'],
    ],
  },
  {
    driver: 4,
    title: 'Phares qui s’éteignent tout seuls la nuit',
    description: 'Les deux phares se coupent quelques secondes puis reviennent. Un premier mécanicien a changé le relais, sans résultat. Je cherche un vrai électricien auto.',
    specialty: 'electrical',
    vehicle: { type: 'car', make: 'Mercedes', model: 'C 200', year: 2008 },
    budget: null,
    timing: 'asap',
    lat: 4.0615,
    lng: 9.7305,
    minutesAgo: 12,
    proposals: [],
  },
  {
    driver: 5,
    title: 'Contrôle d’un RAV4 avant de l’acheter',
    description: 'J’ai rendez-vous samedi matin avec un vendeur à Logbessou. J’aimerais qu’un professionnel vienne avec moi vérifier le moteur, la boîte et le châssis.',
    specialty: 'diagnostics',
    vehicle: { type: 'car', make: 'Toyota', model: 'RAV4', year: 2010 },
    budget: 25000,
    timing: 'this_week',
    lat: 4.0905,
    lng: 9.7795,
    minutesAgo: 210,
    proposals: [[17, 25000, 'this_week', 2, 'Le samedi matin me convient. Je viens avec la valise et je vous remets une liste écrite de ce qu’il faudra réparer.']],
  },
  {
    driver: 6,
    title: 'Climatisation qui ne refroidit plus',
    description: 'Recharge faite il y a deux mois, et de nouveau de l’air tiède. Je pense à une fuite. La voiture est disponible après 17 h en semaine.',
    specialty: 'ac',
    vehicle: { type: 'car', make: 'Nissan', model: 'Almera', year: 2011 },
    budget: 40000,
    timing: 'flexible',
    lat: 4.0275,
    lng: 9.7015,
    minutesAgo: 400,
    proposals: [],
  },
  {
    driver: 8,
    title: 'Portière arrière enfoncée après un accrochage',
    description: 'Une moto a touché la portière arrière gauche. Bosse de 20 cm et peinture abîmée. La portière ferme normalement.',
    specialty: 'bodywork',
    vehicle: { type: 'car', make: 'Suzuki', model: 'Alto', year: 2015 },
    budget: 50000,
    timing: 'flexible',
    lat: 4.0335,
    lng: 9.7135,
    minutesAgo: 1500,
    proposals: [[15, 45000, 'tomorrow', 24, 'Je redresse et je peins la portière complète, teinte à l’identique. Gardez la voiture : je vous la rends le lendemain soir.']],
  },
];

const ARIELLE_JOB = {
  title: 'La voiture tire à droite et vibre à 80 km/h',
  description:
    'Ma Yaris tire à droite depuis que j’ai pris un nid-de-poule à Makepe. Le volant vibre à partir de 80 km/h. Je voudrais un contrôle du train avant et la géométrie.',
  budget: 35000,
  minutesAgo: 160,
  proposals: [
    [1, 32000, 'today', 3, 'submitted', 'Bonjour Arielle, je contrôle rotules, biellettes et jante, puis je fais la géométrie. Si une pièce est à changer, je vous montre et vous décidez.'],
    [2, 28000, 'tomorrow', 4, 'submitted', 'Je peux regarder demain matin à Bonamoussadi. Contrôle du train avant et parallélisme compris, pièces en plus si besoin.'],
    [9, 24000, 'today', 2, 'shortlisted', 'Ça ressemble à une jante voilée. Équilibrage et géométrie à la machine, résultat le jour même. Je vous prête un café en attendant.'],
    [16, 36000, 'this_week', 3, 'submitted', 'Je viens chercher la voiture et je vous la ramène réglée. Prix avec déplacement dans Douala.'],
  ] as [number, number, ProposalStart, number, ProposalStatus, string][],
};

export interface DemoMarket {
  jobs: DemoJob[];
  proposals: Proposal[];
  services: ServiceOffer[];
  conversations: DemoConversation[];
  messages: Message[];
}

export function generateDemoMarket(technicians: TechnicianPrivate[], drivers: Profile[], now: Date = new Date(), seed = 4207): DemoMarket {
  const rand = seededRandom(seed);
  const id = () => uuid(rand);
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();
  const techId = (n: number) => technicians.find((t) => t.id === seedTechnicianId(n))!.id;
  const out: DemoMarket = { jobs: [], proposals: [], services: [], conversations: [], messages: [] };

  SEED_SERVICES.forEach((s, i) => {
    const ids: ServiceTier['id'][] = ['basic', 'standard', 'premium'];
    out.services.push({
      id: `00000000-0000-4000-a000-${(i + 1).toString(16).padStart(12, '0')}`,
      technicianId: techId(s.tech),
      title: s.title,
      description: s.description,
      specialty: s.specialty,
      tiers: s.tiers.map(([title, price, durationHours, includes], t) => ({ id: ids[t]!, title, price, durationHours, includes })),
      active: true,
      ordersCount: s.orders,
      createdAt: ago((20 + i * 3) * 1440),
    });
  });

  const addJob = (client: Profile, job: Omit<SeedJob, 'driver' | 'proposals'>, landmark: string): DemoJob => {
    const location = { lat: job.lat, lng: job.lng };
    const post: DemoJob = {
      id: `00000000-0000-4000-b000-${(out.jobs.length + 1).toString(16).padStart(12, '0')}`,
      clientId: client.id,
      clientName: shortName(client.fullName),
      title: job.title,
      description: job.description,
      specialty: job.specialty,
      vehicle: { ...job.vehicle, plate: null, color: null },
      budget: job.budget,
      timing: job.timing,
      placeLabel: placeLabelFor(location),
      status: 'open',
      requestId: null,
      createdAt: ago(job.minutesAgo),
      location,
      landmark,
      contactName: client.fullName,
      contactPhone: client.phone ?? '+237600001999',
    };
    out.jobs.push(post);
    return post;
  };
  const addProposal = (job: DemoJob, n: number, price: number, start: ProposalStart, durationHours: number, message: string, minutesAgo: number, status: ProposalStatus = 'submitted') =>
    out.proposals.push({ id: id(), jobId: job.id, technicianId: techId(n), price, start, durationHours, message, status, createdAt: ago(minutesAgo) });

  for (const s of SEED_JOBS) {
    const job = addJob(drivers[s.driver]!, s, 'Précisé à la personne choisie');
    s.proposals.forEach(([n, price, start, hours, message], i) => addProposal(job, n, price, start, hours, message, Math.max(2, Math.round(s.minutesAgo * (0.7 - i * 0.25)))));
  }

  const arielle = drivers.find((d) => d.id === DEMO_USER_IDS.driver)!;
  const hers = addJob(
    arielle,
    { ...ARIELLE_JOB, specialty: 'mechanic', vehicle: { type: 'car', make: 'Toyota', model: 'Yaris', year: 2014 }, timing: 'this_week', lat: 4.0838, lng: 9.7402 },
    'Portail vert, face à la boulangerie',
  );
  ARIELLE_JOB.proposals.forEach(([n, price, start, hours, status, message], i) => addProposal(hers, n, price, start, hours, message, 130 - i * 32, status));

  // Two conversations for Arielle; the first is also the demo technician's.
  const talk = (clientId: string, n: number, lines: [Message['from'], string, number][], clientReadMinutes: number, technicianReadMinutes: number) => {
    const conversationId = `00000000-0000-4000-c000-${(out.conversations.length + 1).toString(16).padStart(12, '0')}`;
    out.conversations.push({
      id: conversationId,
      clientId,
      technicianId: techId(n),
      clientReadAt: ago(clientReadMinutes),
      technicianReadAt: ago(technicianReadMinutes),
      createdAt: ago(lines[0]![2]),
    });
    for (const [from, body, minutes] of lines) out.messages.push({ id: id(), conversationId, from, body, createdAt: ago(minutes) });
  };
  talk(
    arielle.id,
    1,
    [
      ['client', 'Bonjour, le prix comprend la géométrie ?', 118],
      ['technician', 'Oui, contrôle du train avant et géométrie. Seules les pièces à changer seraient en plus, et je vous les montre avant.', 109],
      ['client', 'D’accord. Vous pouvez venir la chercher à Makepe ?', 41],
      ['technician', 'Oui, vers 14 h aujourd’hui si ça vous va.', 26],
    ],
    60,
    20,
  );
  talk(
    arielle.id,
    3,
    [
      ['client', 'Le pneu que vous avez réparé tient bien, merci !', 60 * 24 * 11],
      ['technician', 'Avec plaisir. Repassez vérifier la pression dans un mois, c’est gratuit.', 60 * 24 * 11 - 14],
    ],
    60 * 24 * 10,
    60 * 24 * 10,
  );
  talk(drivers[1]!.id, 1, [['client', 'Bonjour, faites-vous la vidange des véhicules d’entreprise avec facture ?', 9]], 5, 60);

  return out;
}
