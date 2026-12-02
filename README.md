# CPA – Plateforme de suivi commercial

Plateforme en ligne pour suivre la prospection de CPA (Consultations & Projets d'Afrique) :
clients potentiels, échanges, étapes, bons de commande, projection du chiffre d'affaires et prix.

- **Hébergement des pages** : GitHub Pages (gratuit).
- **Connexion, données et présence en ligne** : Supabase (gratuit pour démarrer).
- Connexion par **e-mail + code d'accès**. Le bandeau « N en ligne » montre qui est connecté en temps réel.

## Contenu

| Onglet | Rôle |
|---|---|
| Tableau de bord | Chiffres clés, 3 catégories de clients, entonnoir, prochaines actions, derniers échanges |
| Clients potentiels | Liste filtrable (Entreprises & bureaux d'études / Écoles & formation / Particuliers & formateurs), fiche client, export Excel |
| Situation réelle des clients | Clients abordés avec approche, étape, bons de commande et avancement (%) |
| Suivi bons de commande | Registre des BC ; seul un administrateur les valide |
| Simulation & projection | Objectif, réalisé, pipeline pondéré (montant potentiel × avancement) |
| Prix | Catalogue licences, formations et services |
| Équipe | Membres, présence, changement de nom et de code |

Étapes et avancement : À contacter 0 % · Contacté 10 % · RDV obtenu 50 % · RDV effectué – en attente de retour 75 % ·
Proposition / devis envoyé 90 % · Bon de commande validé 100 % · Perdu / pas intéressé.

## Mise en ligne (une seule fois)

### 1. Supabase (base de données et connexion)
1. Créez un compte sur <https://supabase.com>, puis un projet (région : Europe, par exemple Frankfurt). Notez le mot de passe de la base.
2. **SQL Editor** › New query : collez le contenu de `supabase/schema.sql`, puis **Run**.
3. Nouvelle requête : collez `supabase/seed.sql` (les 90 prospects + le catalogue), puis **Run**.
   Ce fichier n'est **pas** publié sur GitHub (il contient la liste de prospection) : il reste sur votre PC.
4. **Authentication › Sign In / Providers › Email** : désactivez « Allow new users to sign up »
   (seuls les comptes créés par l'administrateur pourront se connecter).
5. **Authentication › Users › Add user › Create new user** : e-mail + code d'accès, cochez « Auto Confirm User ».
   Faites-le pour chaque membre de l'équipe.
6. Donnez le rôle administrateur (validation des BC, prix, suppressions) — SQL Editor :
   ```sql
   update public.profiles set role = 'admin' where email = 'votre.email@exemple.com';
   ```
7. **Project Settings › API** : copiez *Project URL* et la clé *anon public* dans `js/config.js`.

### 2. GitHub Pages (le site)
1. Créez un dépôt sur GitHub (par exemple `cpa-suivi-commercial`).
   GitHub Pages gratuit exige un dépôt **public** : le code est visible, mais **aucune donnée client n'y figure**
   (elles sont dans Supabase, accessibles uniquement après connexion).
2. Envoyez ce dossier sur le dépôt (voir commandes ci-dessous).
3. Dépôt › **Settings › Pages** › Source : *Deploy from a branch*, branche `main`, dossier `/ (root)`.
4. Après une minute, le site est en ligne à `https://<votre-compte>.github.io/cpa-suivi-commercial/`.
5. Dans Supabase › **Authentication › URL Configuration**, mettez cette adresse dans *Site URL*
   (utile pour l'e-mail « code oublié »).

```bash
git remote add origin https://github.com/<votre-compte>/cpa-suivi-commercial.git
git push -u origin main
```

## Logos
- Logo CPA : `assets/logo-cpa.png` (fond transparent).
- Logos partenaires : `assets/partenaires/` (SOLIDWORKS, Dassault Systèmes, ABBK PhysicsWorks), affichés sur l'écran de connexion et en pied de page. Pour en ajouter un, déposez le fichier et ajoutez une balise `<img>` dans `index.html` (deux endroits).

## Tester sur le PC (mode démo)
Si `js/config.js` est vide, la plateforme fonctionne en **mode démo** : n'importe quel e-mail/code,
données gardées dans le navigateur, chargées depuis `data/demo.json` (non publié).

```bash
python -m http.server 8765
```
puis ouvrir <http://localhost:8765>.

## Régénérer les données depuis Notion
`outils/generer_donnees.py <export_notion.json>` produit `supabase/seed.sql` et `data/demo.json`.

## Plus tard : hébergement payant
Pour un nom de domaine CPA et plus de contrôle : Netlify/Vercel (déploiement depuis GitHub, domaine personnalisé)
et le plan Supabase Pro (sauvegardes quotidiennes). Le code ne change pas.
