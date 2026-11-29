export type CategoryId =
  | 'panneaux'
  | 'onduleurs'
  | 'batteries'
  | 'kits'
  | 'regulateurs'
  | 'accessoires';

export type Category = {
  id: CategoryId;
  name: string;
  shortName: string;
  description: string;
  image: string;
};

export type Product = {
  slug: string;
  name: string;
  category: CategoryId;
  image: string;
  description: string;
  longDescription: string;
  highlights: string[];
  /** Aucun prix ferme n'est publié : le tarif dépend de la configuration et du devis. */
  price: number | null;
  popular?: boolean;
};

const img = (file: string) => `${import.meta.env.BASE_URL}images/${file}`;

export const categories: Category[] = [
  {
    id: 'panneaux',
    name: 'Panneaux photovoltaïques',
    shortName: 'Panneaux',
    description:
      'Modules solaires pour produire votre électricité sur toiture, terrasse ou au sol.',
    image: img('panneaux.jpg'),
  },
  {
    id: 'onduleurs',
    name: 'Onduleurs hybrides',
    shortName: 'Onduleurs',
    description:
      'Convertisseurs qui relient vos panneaux, votre réseau et votre stockage.',
    image: img('onduleur.jpg'),
  },
  {
    id: 'batteries',
    name: 'Batteries solaires',
    shortName: 'Batteries',
    description:
      'Stockage d’énergie pour consommer votre production solaire la nuit.',
    image: img('batterie.jpg'),
  },
  {
    id: 'kits',
    name: 'Kits solaires complets',
    shortName: 'Kits',
    description:
      'Ensembles prêts à installer pour l’habitat, le commerce et le site isolé.',
    image: img('kit.jpg'),
  },
  {
    id: 'regulateurs',
    name: 'Régulateurs de charge',
    shortName: 'Régulateurs',
    description:
      'Protection et pilotage de la charge entre vos panneaux et vos batteries.',
    image: img('regulateur.jpg'),
  },
  {
    id: 'accessoires',
    name: 'Accessoires et installations',
    shortName: 'Accessoires',
    description:
      'Structure de pose, câblage, protection électrique et mise en service.',
    image: img('accessoires.jpg'),
  },
];

export const products: Product[] = [
  {
    slug: 'panneau-photovoltaique-monocristallin',
    name: 'Panneau photovoltaïque monocristallin',
    category: 'panneaux',
    image: img('panneaux.jpg'),
    description:
      'Module haut rendement pour toitures résidentielles et petits bâtiments professionnels.',
    longDescription:
      'Un module monocristallin conçu pour les installations en toiture ou en terrasse. Cadre aluminium, verre trempé et boîte de jonction étanche facilitent la pose et la tenue dans le temps. La puissance exacte et la fiche technique du modèle disponible vous sont communiquées avec le devis.',
    highlights: [
      'Cellules monocristallines',
      'Cadre aluminium et verre trempé',
      'Pose en toiture ou en terrasse',
    ],
    price: null,
    popular: true,
  },
  {
    slug: 'panneau-solaire-toiture-terrasse',
    name: 'Panneau solaire pour toiture et terrasse',
    category: 'panneaux',
    image: img('panneau-toiture.jpg'),
    description:
      'Solution de pose pour les toitures inclinées et les terrasses bien exposées.',
    longDescription:
      'Ce module s’intègre sur les toitures de maisons et de commerces comme sur les terrasses. Nous étudions l’orientation, l’ombrage et le support de fixation avant de recommander le modèle adapté à votre site, puis nous fournissons la documentation du produit retenu.',
    highlights: [
      'Adapté aux toitures inclinées',
      'Étude d’orientation et d’ombrage',
      'Fixations compatibles avec la structure',
    ],
    price: null,
  },
  {
    slug: 'onduleur-hybride-mural',
    name: 'Onduleur hybride mural',
    category: 'onduleurs',
    image: img('onduleur.jpg'),
    description:
      'Onduleur compact à fixation murale, avec écran de contrôle et gestion du stockage.',
    longDescription:
      'L’onduleur hybride assure la conversion entre vos panneaux, vos batteries et vos appareils. Sa pose murale compacte convient aux locaux techniques de maison ou de commerce. La puissance, les entrées et les compatibilités de batteries sont confirmées sur devis.',
    highlights: [
      'Fixation murale compacte',
      'Écran de contrôle intégré',
      'Gestion de panneaux et de batteries',
    ],
    price: null,
    popular: true,
  },
  {
    slug: 'onduleur-hybride-configuration-stockage',
    name: 'Onduleur hybride avec parc de batteries',
    category: 'onduleurs',
    image: img('onduleur-stockage.jpg'),
    description:
      'Configuration en local technique : onduleur mural associé à une armoire de stockage.',
    longDescription:
      'Pour les besoins de stockage plus importants, nous proposons une configuration en local technique réunissant l’onduleur hybride et son parc de batteries. Le dimensionnement dépend de votre consommation et du nombre d’équipements à alimenter : il est établi lors de l’étude technique.',
    highlights: [
      'Installation en local technique',
      'Câblage et protections dédiés',
      'Dimensionnement avec notre bureau d’études',
    ],
    price: null,
  },
  {
    slug: 'batterie-solaire-lithium-murale',
    name: 'Batterie solaire lithium murale',
    category: 'batteries',
    image: img('batterie-murale.jpg'),
    description:
      'Unité de stockage fine à fixer au mur, pensée pour les installations résidentielles.',
    longDescription:
      'Cette batterie murale libère de l’espace au sol et se raccorde à un onduleur hybride compatible. Capacité, profondeur de décharge et durée de garantie sont indiquées sur la fiche constructeur remise avant commande.',
    highlights: [
      'Format mural peu encombrant',
      'Compatible onduleurs hybrides',
      'Fiche constructeur fournie',
    ],
    price: null,
    popular: true,
  },
  {
    slug: 'batterie-solaire-armoire',
    name: 'Batterie solaire en armoire',
    category: 'batteries',
    image: img('batterie.jpg'),
    description:
      'Stockage au format armoire pour les besoins domestiques et professionnels soutenus.',
    longDescription:
      'Destinée aux installations qui demandent une capacité plus importante, cette armoire de batteries s’installe dans un local ventilé et se raccorde à l’onduleur du site. Le nombre de modules et la protection électrique sont définis dans le cadre de l’étude.',
    highlights: [
      'Format armoire',
      'Extensible selon le besoin',
      'Installation en local ventilé',
    ],
    price: null,
  },
  {
    slug: 'kit-solaire-residentiel',
    name: 'Kit solaire résidentiel',
    category: 'kits',
    image: img('hero-installation.jpg'),
    description:
      'Ensemble panneaux, onduleur et protections pour alimenter une maison.',
    longDescription:
      'Le kit résidentiel comprend les panneaux, l’onduleur, les protections et les accessoires de pose. Nous adaptons la composition à la consommation réelle du foyer, mesurée à partir de vos factures et de la liste de vos équipements.',
    highlights: [
      'Composition adaptée à votre consommation',
      'Panneaux, onduleur et protections inclus',
      'Pose par notre équipe ou votre installateur',
    ],
    price: null,
    popular: true,
  },
  {
    slug: 'kit-solaire-composants',
    name: 'Kit solaire en composants',
    category: 'kits',
    image: img('kit.jpg'),
    description:
      'Les éléments essentiels livrés ensemble pour une installation autonome.',
    longDescription:
      'Une formule pratique pour les installateurs et les particuliers qui souhaitent assembler leur installation : modules, régulation, câblage et accessoires de montage. Le contenu exact du kit est confirmé sur devis, selon la configuration choisie.',
    highlights: [
      'Composants livrés ensemble',
      'Solution pour installateurs et particuliers',
      'Contenu ajustable sur devis',
    ],
    price: null,
  },
  {
    slug: 'regulateur-de-charge-mppt',
    name: 'Régulateur de charge MPPT',
    category: 'regulateurs',
    image: img('regulateur.jpg'),
    description:
      'Régulateur de charge avec écran de contrôle pour installations à batteries.',
    longDescription:
      'Ce régulateur pilote la charge des batteries depuis les panneaux et protège l’installation contre les surtensions et les décharges profondes. Le calibre et la compatibilité avec votre parc sont vérifiés avant livraison.',
    highlights: [
      'Écran de contrôle',
      'Protection de la charge',
      'Calibre vérifié avant livraison',
    ],
    price: null,
  },
  {
    slug: 'accessoires-montage-et-cablage',
    name: 'Accessoires de montage et de câblage',
    category: 'accessoires',
    image: img('accessoires.jpg'),
    description:
      'Rails, fixations, câbles solaires, connecteurs et protections électriques.',
    longDescription:
      'Une gamme complète pour finaliser votre installation : structures de pose, câbles solaires, connecteurs, coffrets et dispositifs de protection. Les références sont sélectionnées en fonction de la toiture, de la longueur de câble et de la puissance installée.',
    highlights: [
      'Structures et fixations',
      'Câbles et connecteurs solaires',
      'Parafoudre et appareillage de protection',
    ],
    price: null,
  },
];

export function getCategory(id: CategoryId): Category {
  return categories.find((category) => category.id === id) ?? categories[0];
}

export function getProduct(slug: string): Product | undefined {
  return products.find((product) => product.slug === slug);
}

export function countByCategory(id: CategoryId): number {
  return products.filter((product) => product.category === id).length;
}

export function formatPrice(price: number | null): string {
  if (price === null) return 'Prix sur demande';
  return `${new Intl.NumberFormat('fr-FR').format(price)} FCFA`;
}
