# Guide Administrateur — MeroverseTCG

> Ce guide est réservé à l'administrateur. Il documente les fonctionnalités admin et dev du projet, avec les vrais noms de boutons, routes et fichiers.

---

## 1. Accès et protection

L'accès admin nécessite un compte avec `isAdmin: true` en base.

**Pages admin-only :**
- `/admin/card-editor` — éditeur de cartes
- `/dev/composants` — vitrine des composants UI
- `/dev/booster` — test de l'ouverture de booster

**Triple protection :** middleware NextAuth → layout serveur → vérification `isAdmin` dans chaque route API.

---

## 2. Créer ou modifier une carte (éditeur)

1. Va sur `/admin/card-editor`
2. Remplis les champs : numéro, nom, rareté, collection, stats
3. Coche « Carte secrète (full art) » pour les cartes #033–#045
4. Clique **Uploader l'art** pour charger l'illustration depuis ton ordinateur
5. Clique **Exporter PNG** pour générer le fichier 300×420px
6. Clique **✓ Valider la carte** — cela enregistre en base ET exporte le PNG automatiquement
7. Place le PNG exporté dans `public/cards/BLACK_VS_WHITE/NNN.png` (3 chiffres, ex : `007.png`)

> ⚠️ Le chemin et la casse sont stricts : `BLACK_VS_WHITE` en majuscules, `NNN.png` en minuscules.

---

## 3. Boutons de l'éditeur

| Bouton | Action | Danger |
|--------|--------|--------|
| **⟳ Sync collection** | Relit les cartes depuis la base, rafraîchit l'éditeur | — |
| **⚙ Init X slots · BLACK_VS_WHITE** | Crée les slots vides pour la collection | Réinitialise les slots existants |
| **⚠ Reset & Seed (45 cartes)** | Efface TOUTE la collection + enchères + favoris, puis recrée 45 cartes depuis le seed | ⛔ NE JAMAIS utiliser en production |
| **Uploader l'art / Changer l'image** | Charge une image locale dans l'éditeur | — |
| **Carte secrète (full art)** | Coche `isSecret: true` sur la carte | — |
| **Exporter PNG** | Génère `NNN.png` (300×420px) via dom-to-image-more | — |
| **✓ Valider la carte** | Enregistre en base + exporte le PNG | — |
| **Remplacer** | Apparaît en cas de conflit (carte déjà existante) — met à jour | — |

---

## 4. Pages de test

### `/dev/composants`
Affiche tous les composants UI dans les 4 thèmes (Black vs White, Classique, Gary, Ginsa). Lecture seule.

### `/dev/booster`
Teste le flow d'ouverture de booster avec 6 scénarios forcés, **sans écrire en base et sans consommer d'énergie** :

| Scénario | Ce qui est testé |
|----------|-----------------|
| Tirage normal | 5 cartes aléatoires |
| Avec Légendaire | Légendaire non-secrète (révélation spéciale dorée) |
| Avec Chromatique | Chromatique non-secrète (révélation rose) |
| Avec carte secrète | Annonce WTF ?! en 3 temps + flip |
| Avec Rainbow #038 | Bannière unlock + bordure arc-en-ciel |
| Avec doublons | 4 doublons → badges +X 🟢 dans le récap |

> Le son est désactivé sur `/dev/booster`. Pour tester les sons, il faut les fichiers dans `public/sounds/`.

---

## 5. Gestion des comptes

**Voir les comptes admin :**
```sql
SELECT id, username, email, "isAdmin" FROM "User" WHERE "isAdmin" = true;
```

**Réinitialiser un mot de passe :**
1. Génère un hash bcrypt sur [bcrypt-generator.com](https://bcrypt-generator.com) (rounds = 10)
2. Ouvre Prisma Studio (`npm run db:studio`) ou la console Neon
3. Mets à jour le champ `password` de l'utilisateur concerné

---

## 6. Ajouter des fichiers assets

### Images de cartes
- Chemin : `public/cards/BLACK_VS_WHITE/NNN.png`
- Format : PNG 300×420px
- Généré automatiquement par **✓ Valider la carte**

### Dos de carte
- Chemin : `public/brand/card-back.png`
- Format : PNG, ratio 2:3 (ex : 300×450px)
- Utilisé par `<CardBack />` partout dans le flow d'ouverture — remplacer ce fichier change tous les dos

### Vidéo vitrine (page d'accueil)
- Chemin : `public/brand/vitrine.mp4`
- Poids max : 3 Mo (Vercel edge limit)
- Poster (image de secours) : `public/brand/vitrine-poster.jpg`

### Sons — fichiers à fournir

Les emplacements sont réservés dans `public/sounds/`. Dépose les fichiers MP3, puis ils seront lus automatiquement.

| Fichier | Moment de lecture | Durée conseillée | Poids max |
|---------|-------------------|------------------|-----------|
| `booster-tear.mp3` | Déchirure du booster (geste de coupe) | 0,5–1 s | 50 Ko |
| `card-flip.mp3` | Retournement de chaque carte | 0,3–0,5 s | 30 Ko |
| `reveal-common.mp3` | Révélation Commun → Mythique | 0,5–1 s | 50 Ko |
| `reveal-legendaire.mp3` | Révélation Légendaire | 1–2 s | 100 Ko |
| `reveal-chromatique.mp3` | Révélation Chromatique | 1–2 s | 100 Ko |
| `reveal-rainbow.mp3` | Révélation Rainbow #038 | 2–3 s | 150 Ko |
| `secret-rumble.mp3` | Grondement pendant l'annonce WTF ?! (en boucle) | 2–4 s (loop) | 100 Ko |
| `secret-reveal.mp3` | Explosion au moment de retourner une secrète | 1–2 s | 100 Ko |
| `new-card.mp3` | Apparition du badge NEW | 0,3–0,5 s | 30 Ko |
| `orbs.mp3` | Gain d'orbes dans le récap | 0,5–1 s | 50 Ko |
| `tap.mp3` | Petit clic sur les boutons | 0,1–0,2 s | 15 Ko |
| `tension-1.mp3` | 1ʳᵉ montée en tension (Mythique 1er toucher, Légendaire/Chroma/Rainbow 1er toucher) | 0,3–0,6 s | 30 Ko |
| `tension-2.mp3` | 2ᵉ montée en tension (Légendaire/Chroma/Rainbow 2ᵉ toucher avant retournement) | 0,5–1 s | 50 Ko |

> Si un fichier est absent, le son est silencieux (pas d'erreur). Le réglage « Son » dans les paramètres utilisateur (`soundEnabled`) désactive tous les sons.

---

## 7. Circuit de déploiement

```
branche feature → PR → preview Vercel + branche Neon isolée → vérifier → merge main → production
```

1. Crée une branche depuis `main`
2. Ouvre une PR — Vercel déploie automatiquement une preview avec sa propre branche Neon
3. Vérifie l'URL de preview
4. Merge dans `main` → déploiement automatique en production

**Label PR :** `editeur-autorise` pour signaler une PR validée.

> ⚠️ Ne jamais fusionner une PR qui touche `/api/admin/reset-collection` sans avoir vérifié qu'elle n'est appelée que depuis des environnements de test.

---

## 8. Sécurité et plan B

**Avant toute migration :** crée une branche Neon de sauvegarde depuis la console Neon.

**Si la production est cassée :**
1. Console Vercel → Deployments → « Redeploy » sur le dernier déploiement stable
2. Si la base est corrompue : restaure depuis la branche Neon de sauvegarde

**Variables d'environnement manquantes :**
- `DATABASE_URL` → connexion PostgreSQL Neon
- `NEXTAUTH_SECRET` → secret JWT (générer avec `openssl rand -base64 32`)
- `NEXTAUTH_URL` → URL publique (ex : `https://meroverse.vercel.app`)

**Sécurité des routes API :** chaque route sous `/api/admin/` et `/api/dev/` vérifie `isAdmin` elle-même — les layouts ne protègent que les pages, pas les routes API.
