# SMG — Équipements solaires

Site vitrine et catalogue de SMG (SunSeeker), spécialiste des équipements solaires.
Développé avec React, TypeScript, Vite et Lucide Icons.

## Pages

Le routage utilise le hash (`#/…`) afin de fonctionner sur GitHub Pages sans
configuration de réécriture côté serveur.

| Route | Contenu |
| --- | --- |
| `#/` | Accueil : présentation, catégories, avantages, produits populaires, contact |
| `#/produits` | Catalogue avec recherche et filtre par catégorie |
| `#/produits/:slug` | Fiche produit et demande de devis |
| `#/contact` | Coordonnées et formulaire de contact |
| `#/connexion` | Connexion à l’espace client |
| `#/inscription` | Création de compte (code de parrainage accepté) |
| `#/compte` | Tableau de bord, profil, demandes, parrainage, paramètres |

## Espace client

Le site n’a pas de serveur : les comptes, les sessions et les demandes de devis
sont stockés dans le `localStorage` du navigateur. Les mots de passe y sont
enregistrés sous forme de condensat SHA-256. Le solde affiché est une donnée de
démonstration clairement identifiée.

Les formulaires sont validés côté client, puis enregistrés ; l’envoi réel se fait
par email (`mailto:`) tant qu’aucun service d’envoi n’est branché.

## Configuration

Les coordonnées de l’entreprise (email, téléphone, adresse, zones) sont
centralisées dans `src/data/site.ts`. Le catalogue se modifie dans
`src/data/products.ts`.

## Développement

```bash
npm install
npm run dev
```

## Production

```bash
npm run build
npm run preview
```

Le build est généré avec la base `/Smg/` et publié automatiquement sur GitHub
Pages par `.github/workflows/deploy.yml` à chaque push sur `main`.
