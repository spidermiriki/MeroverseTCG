# Guide administrateur — Meroverse TCG

> Écrit pour Homero. Pas de jargon dev inutile. Si quelque chose a changé dans le code, ce fichier doit être mis à jour dans la même PR.

---

## 1. Accès admin

### Se connecter

Va sur `/login` (ou `/` qui redirige automatiquement), entre ton pseudo ou ton email et ton mot de passe.

### Ce qui est réservé à l'admin

| Page | URL | Ce qu'elle fait |
|---|---|---|
| Éditeur de cartes | `/admin/card-editor` | Créer, modifier et exporter les cartes |
| Composants UI | `/dev/composants` | Vérifier que les composants graphiques sont beaux |
| Test d'ouverture | `/dev/booster` | Tester le flow d'ouverture de booster sans rien écrire en base |

Ces trois pages sont invisibles et inaccessibles pour les joueurs normaux.

### Comment c'est protégé — deux verrous

**Verrou 1 — Connexion obligatoire.** Le fichier `middleware.ts` intercepte toutes les requêtes vers `/admin/**` et `/dev/**`. Si tu n'es pas connecté, tu es redirigé vers `/login` automatiquement.

**Verrou 2 — Rôle admin vérifié en base.** Les layouts `app/(admin)/layout.tsx` et `app/dev/layout.tsx` font une requête en base de données et vérifient que ton compte a `isAdmin = true`. Si ce n'est pas le cas, tu atterris sur `/home` comme un joueur normal.

**Les routes API** (`/api/admin/…`, `/api/dev/…`) font cette même vérification elles-mêmes — les layouts ne les protègent pas. C'est une règle absolue du projet.

---

## 2. Créer ou modifier une carte — pas à pas

### Créer une nouvelle carte

1. **Ouvre** `/admin/card-editor`.

2. **Remplis les champs** dans la colonne de gauche :
   - Nom du personnage
   - Race (Blanc, Noir, Mexicain, Zoulou)
   - Planète (La Louvière, Femme)
   - Rareté (Commun → Rainbow ✦)
   - Sexe et PV (si ce n'est pas une carte pure-art)
   - Attaque 1 et Attaque 2 avec leur coût en énergie

3. **Uploade l'illustration** : clique sur "Uploader l'art", choisis ton image. L'aperçu se met à jour en temps réel à droite.

4. **Si c'est une carte secrète (#033–#045)** : coche "Carte secrète (full art)". L'illustration prend alors toute la surface de la carte et les stats disparaissent. Utilise les curseurs Zoom, Horizontal et Vertical pour cadrer l'image.

5. **Remplis le numéro** : champ "Collection & Numéro" en bas de la sidebar. Exemple : `001` / `045` pour la première carte d'une collection à 45.

6. **Clique "✓ Valider la carte"** (bouton vert en bas).
   - La carte est enregistrée en base de données.
   - Le PNG (`NNN.png`) est téléchargé automatiquement dans ton dossier Téléchargements.
   - Un message vert confirme : *"Carte sauvegardée ! Place le PNG dans : /public/cards/BLACK_VS_WHITE/NNN.png"*

7. **Place le PNG dans le bon dossier** (voir ci-dessous).

8. **Ouvre une PR** pour que le fichier soit déployé (voir section 7).

### Modifier une carte existante

1. Modifie les champs souhaités dans l'éditeur.
2. Clique "✓ Valider la carte".
3. Si la carte existe déjà en base, un message jaune apparaît avec deux boutons : **"Remplacer"** (met à jour la carte) et **"Annuler"** (abandonne). Clique "Remplacer".
4. Remplace aussi le fichier PNG si le visuel a changé.

### Placer le PNG — règles strictes

```
public/cards/BLACK_VS_WHITE/001.png
              ^^^^^^^^^^^^^^ majuscules obligatoires
                             ^^^ trois chiffres avec zéros devant
```

- Le dossier s'appelle `BLACK_VS_WHITE` — **tout en majuscules, underscore, pas de tiret**. Une minuscule et la carte ne s'affiche pas.
- Le nom du fichier est le numéro de la carte sur **3 chiffres** : `001.png`, `012.png`, `045.png`. Pas `1.png`, pas `12.png`.
- Les cartes normales (#001–#032) et les cartes secrètes (#033–#045) sont toutes dans le même dossier.

### Erreurs fréquentes

| Erreur | Symptôme | Solution |
|---|---|---|
| Dossier en minuscules (`black_vs_white/`) | Carte affichée comme placeholder gris | Renommer le dossier en `BLACK_VS_WHITE` |
| Fichier nommé `1.png` au lieu de `001.png` | Carte introuvable | Renommer en `001.png` |
| PNG pas encore déployé | La carte s'affiche côté admin (via URL temporaire) mais pas en prod | Merge la PR qui contient le PNG |
| Check CI bloqué | La PR ne peut pas être mergée | Lire les logs de l'action GitHub — souvent une erreur TypeScript |

---

## 3. Les boutons de l'éditeur, un par un

La sidebar de l'éditeur contient plusieurs boutons. Voici ce que chacun fait et ce qu'il ne faut pas toucher en prod.

### En haut à droite de la sidebar

**"⟳ Sync collection"**
Ajoute toutes les cartes présentes en base de données à **ta** collection admin. Utile après avoir créé de nouvelles cartes pour pouvoir les voir dans `/collection` sans avoir à ouvrir des boosters. Sans danger pour les joueurs.

### Section "Initialiser la collection"

**"⚙ Init X slots · BLACK_VS_WHITE"**
Crée les fiches placeholder manquantes (de 1 jusqu'au nombre inscrit dans le champ "total") et met à jour le champ `totalCards` sur toutes les cartes existantes. Donne aussi toutes les cartes à ton compte admin.

À utiliser quand : tu viens d'augmenter le nombre total de cartes dans la collection (ex: tu passes de 32 à 45 cartes) et tu dois créer les slots vides en base.

Sans danger pour les joueurs existants — ça ne touche pas à leurs collections.

### Section "Reset & Seed — BLACK_VS_WHITE" (fond rouge)

**"⚠ Reset & Seed (45 cartes)"**

> ⛔ **NE JAMAIS UTILISER EN PRODUCTION UNE FOIS QUE DES JOUEURS ONT OUVERT DES BOOSTERS.**

Ce bouton affiche d'abord une confirmation : *"Supprimer TOUTES les cartes BLACK_VS_WHITE et recréer les 45 cartes dans le bon ordre ?"*

Si tu confirmes, il supprime absolument toutes les cartes de la collection BLACK_VS_WHITE en base de données, puis les recrée dans le bon ordre numérique. **Cela efface les collections de tous les joueurs** (UserCard, favoris, enchères en cours, etc. — cascade complète).

À utiliser uniquement : sur un environnement de test vide, ou tout au début avant que quelqu'un ait ouvert un seul booster.

### En bas de la sidebar

**"Exporter PNG"** (bouton bleu-violet)
Télécharge uniquement le visuel de la carte actuellement affichée (300×420 px), sans rien sauvegarder en base. Utile pour regénérer un PNG après avoir retouché le design sans vouloir modifier la fiche en base.

**"✓ Valider la carte"** (bouton vert)
Le bouton principal. Sauvegarde la carte en base ET exporte le PNG automatiquement. Si la carte n'existe pas encore → création. Si elle existe déjà → message de conflit avec "Remplacer" / "Annuler".

**"Remplacer"** (apparaît après un conflit)
Met à jour la carte existante en base (modification). Ne s'affiche que si "✓ Valider la carte" a détecté qu'une carte avec ce numéro existe déjà.

---

## 4. Pages de test

### `/dev/composants`

Affiche tous les composants de l'interface graphique (boutons, pills, chips, toggles, segments, avatars, popups, bottom-sheets…) dans les 4 thèmes du jeu : Black vs White, Classique, Gary, Ginsa.

Sert à vérifier après une mise à jour de style qu'aucun composant n'est cassé ou moche dans les 4 thèmes. Rien n'est enregistré.

### `/dev/booster`

Lance le flow complet d'ouverture de booster en mode prévisualisation. **Aucune énergie n'est consommée. Aucune carte n'est écrite en base.** Les cartes tirées sont réelles (depuis la DB) mais le tirage n'est jamais crédité.

Six scénarios disponibles :

| Bouton | Ce qu'il teste |
|---|---|
| Tirage normal | 5 cartes aléatoires — le cas habituel |
| Avec Légendaire | 1 Légendaire garanti en première position |
| Avec Chromatique | 1 Chromatique (pure-art, sans stats) garanti |
| Avec carte secrète | 1 carte `isSecret: true` → déclenche l'annonce "WTF ?!" en 3 étapes |
| Avec Rainbow #038 | Tunay — avec la bannière "Cases #033→#038 révélées" |
| Avec doublons | 4 cartes doublons → voir les badges "+X orbes 🟢" dans le récap |

---

## 5. Gérer les comptes

### Changer ton propre mot de passe

Pour l'instant, il n'y a pas de page "Changer mon mot de passe" dans l'application. Il faut passer par la base de données.

**Option 1 — Prisma Studio (en local)**
```bash
npm run db:studio
```
Ouvre une interface web. Va dans la table `User`, trouve ton compte, clique sur `password`. **Attention : le champ `password` contient un hash bcrypt, pas le mot de passe en clair.** Tu dois générer un hash avant de coller.

Pour générer un hash bcrypt en local :
```bash
node -e "const bcrypt = require('bcryptjs'); bcrypt.hash('nouveau-mdp', 12).then(h => console.log(h));"
```
Copie le résultat (commence par `$2b$12$…`) et colle-le dans le champ `password`.

**Option 2 — Console Neon**
Va sur [console.neon.tech](https://console.neon.tech), ouvre ton projet, l'onglet "SQL Editor", et exécute :
```sql
UPDATE "User"
SET password = '$2b$12$HASH_BCRYPT_ICI'
WHERE username = 'ton_pseudo';
```

### Dépanner un pote qui a oublié son mot de passe

Tant que la réinitialisation par e-mail n'est pas implémentée (page `/forgot-password` existante mais non connectée à un vrai envoi d'e-mail) :

1. Génère un mot de passe temporaire pour lui, par exemple `Meroverse2024!`
2. Génère le hash bcrypt correspondant (voir ci-dessus)
3. Mets à jour son `password` en base via Prisma Studio ou Neon Console
4. Donne-lui le mot de passe temporaire en message privé
5. Il se connecte et peut aller dans `/settings` pour le modifier (si l'option est disponible)

---

## 6. Ajouter des fichiers — vidéos, images, boosters

### Où ça va

| Type de fichier | Emplacement | Exemple |
|---|---|---|
| PNG d'une carte | `public/cards/BLACK_VS_WHITE/` | `public/cards/BLACK_VS_WHITE/001.png` |
| Image d'un booster | `public/packs/` | `public/packs/BLACK_VS_WHITE.png` |
| Vidéo de la vitrine | `public/brand/` | `public/brand/vitrine.mp4` |
| Image poster de la vitrine | `public/brand/` | `public/brand/vitrine-poster.jpg` |
| Vidéo du générique / intro | `public/brand/` | `public/brand/generique.mp4` |
| Icônes et logos de marque | `public/brand/` | `public/brand/eclair.png` |

### Poids maximum

- **Vidéos** : 3 Mo maximum. Vercel sert les fichiers statiques mais limite la bande passante. Une vidéo > 3 Mo se chargera lentement sur mobile et peut dépasser les limites du plan. Compresse avec HandBrake ou ffmpeg avant de pousser.
- **Images de cartes (PNG)** : vise < 300 Ko par carte. L'export de l'éditeur produit ~150–250 Ko.
- **GitHub** : les fichiers > 100 Mo sont bloqués par Git LFS. Les fichiers > 50 Mo déclenchent un avertissement.

### Comment ajouter un fichier

Les fichiers statiques font partie du code — ils passent par une PR comme tout le reste (car `main` est protégé).

1. Crée une branche dédiée depuis `main` :
   ```bash
   git checkout -b assets/vitrine-video
   ```
2. Copie ton fichier dans le bon sous-dossier de `public/`
3. Vérifie la taille : `ls -lh public/brand/vitrine.mp4`
4. Commit et push :
   ```bash
   git add public/brand/vitrine.mp4 public/brand/vitrine-poster.jpg
   git commit -m "assets: ajoute vidéo vitrine et poster"
   git push -u origin assets/vitrine-video
   ```
5. Ouvre la PR, ajoute le label `editeur-autorise` si c'est uniquement des assets sans code, merge.

---

## 7. Le circuit de mise en ligne

### Vue d'ensemble

```
branche locale  →  PR GitHub  →  preview Vercel  →  vérifications  →  merge  →  prod
```

### Étape par étape

**1. Créer une branche**
Toujours depuis un `main` à jour :
```bash
git checkout main
git pull
git checkout -b feat/ma-fonctionnalite
```

**2. Développer, committer, pousser**
```bash
git add <fichiers>
git commit -m "feat: description claire"
git push -u origin feat/ma-fonctionnalite
```

**3. Ouvrir la PR**
Sur GitHub, ouvre la PR vers `main`. Vercel crée automatiquement un **déploiement de preview** avec :
- Son propre URL (type `meroverse-git-feat-ma-fonctionnalite-spidermiriki.vercel.app`)
- Sa propre base de données Neon (branche isolée — les données de test ne contaminent pas la prod)

**4. Tester sur la preview**
Vérifications à faire sur l'URL de preview :
- [ ] Les cartes s'affichent (PNG bien placé et nommé)
- [ ] Le flow d'ouverture de booster fonctionne
- [ ] Pas d'erreur rouge dans la console du navigateur
- [ ] Sur mobile (ou DevTools 390px) : rien ne déborde

**5. Merge**
Une fois validé, merge la PR dans `main`. Vercel redéploie automatiquement la production dans la minute.

### Le label `editeur-autorise`

Appose ce label sur une PR qui ne contient **que des assets** (PNG, vidéos, images) sans modification de code. Ça signale que la PR a été validée visuellement et peut être mergée directement sans review de code.

---

## 8. Sécurité et secours

### Faire une sauvegarde Neon avant une migration

Avant de lancer `npm run db:push` ou `prisma migrate deploy` :

1. Va sur [console.neon.tech](https://console.neon.tech)
2. Dans ton projet, onglet **Branches**
3. Clique **"New branch"** depuis `main` — donne-lui un nom explicite comme `backup-avant-migration-2025-01-15`
4. La branche est créée instantanément avec un snapshot exact de la base
5. Lance ta migration
6. Si tout explose → dans Vercel, change `DATABASE_URL` pour pointer vers la branche de sauvegarde, et redéploie

### Si la prod casse

**Redéployer un ancien déploiement Vercel**
1. Va sur [vercel.com](https://vercel.com) → ton projet → onglet **Deployments**
2. Trouve le dernier déploiement qui fonctionnait (le plus récent avec le statut ✓ avant le problème)
3. Clique les trois points `···` → **"Redeploy"**
4. Décoche "Use existing build cache" pour être sûr de repartir proprement
5. La prod revient à l'état précédent en ~1 minute

**Restaurer une branche Neon**
Si la migration a corrompu des données :
1. Console Neon → Branches → ta branche de sauvegarde
2. Récupère la `DATABASE_URL` de cette branche (onglet Connection String)
3. Dans Vercel → Settings → Environment Variables → modifie `DATABASE_URL` avec cette URL
4. Redéploie (ou force-redeploy depuis Deployments)

### Vérifier la liaison GitHub ↔ Vercel

Si les déploiements ne se déclenchent plus automatiquement après un push ou une PR :

1. Va sur Vercel → Settings → **Git**
2. Vérifie que le repo `spidermiriki/MeroverseTCG` est bien connecté
3. Si la connexion est rompue : clique "Disconnect" puis reconnecte via "Connect Git Repository"
4. Vérifie aussi que l'application GitHub Vercel a les permissions sur le repo (GitHub → Settings → Integrations → Applications)

**Variables d'environnement manquantes** (symptôme : app crash au démarrage)
Vercel → Settings → Environment Variables. Ces trois variables doivent être présentes :
- `DATABASE_URL` — connection string Neon (pooled)
- `NEXTAUTH_SECRET` — clé JWT (chaîne aléatoire longue)
- `NEXTAUTH_URL` — URL publique de la prod (ex: `https://meroverse.vercel.app`)

Si une variable est manquante après un redéploiement, ajoute-la et redéploie.
