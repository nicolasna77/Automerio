# 02 · App flow : les pages et ce qui se passe au clic

Routes sous `src/app/[locale]` (français par défaut, sans préfixe).

## Les pages et qui y accède

| Adresse | Accès |
|---|---|
| `/`, `/services/[slug]`, `/industries/[slug]`, `/contact` | Tous |
| `/privacy`, `/terms`, `/legal-notice`, `/cookies` | Tous |
| `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/login/verification` | Non connecté |
| `/invitation/[invitationId]` | Invité (connexion demandée si besoin) |
| `/dashboard` (vue d'ensemble) | Client connecté |
| `/dashboard/services` (mes solutions), `/dashboard/services/catalog` | Client |
| `/dashboard/services/activate/[slug]` | Client |
| `/dashboard/services/[id]`, `/dashboard/services/[id]/configuration` | Membre de l'organisation de la solution |
| `/dashboard/calendar`, `/dashboard/help`, `/dashboard/profile` | Client |
| `/dashboard/subscriptions`, `/dashboard/payments` | Client ; actions réservées aux responsables |
| `/dashboard/organization` (organisations) | Client ; modifier, inviter, changer les rôles : responsables ; supprimer : propriétaire |
| `/admin/*` (users, services, promo-codes, calendar, help, waitlist, marketing, audit-log) | Rôle `ADMIN` |

## Règles de navigation

- Non connecté sur `/dashboard/*` ou `/admin/*` : redirigé vers
  `/login?next=<page demandée>` (`src/proxy.ts`), puis renvoyé sur la page
  demandée après connexion (`src/lib/safe-redirect.ts`, jamais vers un autre
  site).
- Après connexion sans `next` : `/dashboard`.
- Non `ADMIN` sur `/admin` : refusé dans le layout et dans chaque Server Action.
- Solution d'une autre organisation : page 404 (`notFound()`).
- Mode liste d'attente : les pages fermées renvoient vers l'accueil.
- Une Server Action n'est jamais redirigée par le proxy : elle vérifie la
  session elle-même.

## Parcours

### S'inscrire
Accueil → « Créer mon compte » → `/signup` : nom, e-mail, mot de passe,
entreprise → valider
- succès → `/dashboard`, première organisation créée
- e-mail déjà pris ou mot de passe trop court → message sous le champ, rien n'est envoyé
- double clic → bouton en chargement, une seule requête

### Se connecter
`/login` → e-mail, mot de passe → valider
- 2FA activée → `/login/verification` (code ou code de secours)
- identifiants faux → message d'erreur, champs conservés
- trop d'essais → message de limite (Upstash)

### Activer une solution
`/dashboard/services` → « Ajouter une solution » (fenêtre avec le catalogue ;
page `/dashboard/services/catalog` pour une première solution) → « Activer » →
`/dashboard/services/activate/[slug]` : nom, besoin, volume (téléphonie),
récapitulatif, code promo → « Payer » → Stripe Checkout
- paiement réussi → retour `?checkout=success` ; `CheckoutNotice` attend le
  webhook → statut `CONFIGURING`, étape suivante proposée
- paiement abandonné → `?checkout=canceled`, solution `PENDING_PAYMENT`,
  bouton « Reprendre le paiement »
- code promo invalide → message sous le champ
- même nom déjà utilisé dans l'organisation → message sous le champ
- solution retirée du catalogue (`isActive = false`) → refusée, même par un
  appel direct à l'action

### Mettre en service
Page de la solution → carte de mise en service → étape à faire (choisir un
numéro, connecter WhatsApp, Messenger, Instagram, agenda)
- membre non responsable → explication à la place du bouton
- connexion Meta ou Google refusée → retour avec `?instagram=error` ou
  `?calendar=error`, alerte rouge
- compte Meta déjà relié ailleurs → `?instagram=in-use`, alerte dédiée

### Vue d'ensemble (`/dashboard`)
- De haut en bas : alertes (paiement refusé, forfait presque consommé),
  chiffres du mois, « Vos solutions », « Activité des 30 derniers jours »,
  dépenses des 6 derniers mois.
- « Vos solutions » : une solution avec des appels à rappeler porte la
  pastille « N appels à rappeler » (cloche, couleur attention) ; la ligne
  ouvre la solution, dont les appels s'ouvrent sur « À traiter ». Même
  pastille sur `/dashboard/services`.
- Activité : appels reçus (décrochés ou non) et réponses de l'assistant,
  onglets 1 jour / 7 jours / 30 jours (7 par défaut) et courbe, comme sur
  la page d'une solution ; puis, sur 30 jours, ce que l'assistant a fait des
  appels décrochés et les heures des appels ; chaque carte selon les
  solutions du client ; zéro ou phrase vide quand rien n'est arrivé.
- Première visite, aucune solution : les trois étapes pour démarrer.

### Suivre une solution (page `/dashboard/services/[id]`)
- En-tête : nom, description, bouton « Réglages » et menu « ⋮ » en haut à
  droite. Le menu porte « Tester votre assistant » (fenêtre : numéro à
  appeler, puis « M'appeler ») et la case « Assistant » (responsables) ;
  badge « En pause » sous la description quand l'assistant est désactivé.
- Sous l'en-tête, alignés sur l'icône : carte « Activité » à gauche et
  quota de la période (solution active, sans carte), centré dans sa
  colonne, à droite ;
  l'un sous l'autre quand la place manque. Activité : onglets 1 jour /
  7 jours / 30 jours (7 jours par défaut), total, courbe heure par heure
  ou jour par jour ; appels reçus (décrochés ou non) ou réponses de
  l'assistant ; zéro affiché quand rien n'est arrivé.
- Pas encore active → frise Payé / En configuration / Actif.
- Appels reçus, calendrier, conversations selon le type de solution.
- Appels reçus : filtres Tous / À traiter (cloche : les appels à rappeler) /
  Traités (ouvert sur « À traiter » quand des appels attendent) ; filtre par
  jour en calendrier (seuls les jours avec appels se choisissent, marqués d'un
  point ; « Tous les jours » le retire) ; appels groupés par jour
  (Aujourd'hui, Hier, puis la date), heure et durée en DM Mono. Ligne : motif,
  nom et numéro, badges (« À rappeler » en couleur attention), sans bouton.
  Déplié : résumé, devis, « À faire », Rappeler, Marquer
  comme traité / Rouvrir, Voir la transcription.
- Vide : « aucun appel ce mois-ci », état vide du calendrier, des conversations.
- Chargement : squelettes (`loading.tsx`).
- Suggestion d'agenda (téléphonie avec rendez-vous, sans agenda) : refermable,
  reste fermée (cookie).

### Désactiver l'assistant
Menu « ⋮ » de l'en-tête de la page, ou de la ligne dans la liste des solutions → case « Assistant »
- succès → toast, état « Désactivé » ; appels et messages ne reçoivent plus de réponse
- non responsable → pas d'interrupteur (ni dans le menu « ⋮ »), état affiché par le badge
- solution non payée ou hors téléphonie / messagerie → interrupteur absent
- erreur serveur → toast d'erreur, l'interrupteur revient à l'état réel

### Changer le volume, le dépassement, résilier
Page de la solution → « Réglages » → onglet Abonnement
- « Modifier le volume » → fenêtre, nouveau prix, confirmer
- interrupteur Dépassement → appliqué tout de suite, toast
- « Se désabonner » → fenêtre de confirmation → solution `CANCELED`, numéro et
  comptes Meta libérés, e-mail envoyé
- Stripe refuse la résiliation → message d'erreur, la solution reste active
  (rien n'est marqué résilié tant que le prélèvement n'est pas arrêté)
- Aussi depuis `/dashboard/subscriptions`.

### Envoyer vers ses outils (webhook)
Page de la solution → « Réglages » → onglet Intégrations → adresse https →
« Enregistrer »
- adresse non https, invalide ou vers un réseau privé → message sous le champ,
  focus sur le champ
- enregistrée → secret de signature affiché (masqué, copiable), « Envoyer un
  test » → toast avec le statut reçu, ou message qui dit quoi vérifier
- « Retirer » → fenêtre de confirmation → plus aucun envoi
- membre non responsable → état affiché, explication à la place du formulaire

### Conversations
Page d'une solution de messagerie → fil → reprendre la main → répondre
- hors fenêtre de 24 h Meta → envoi désactivé avec explication
- échec d'envoi Meta → toast d'erreur, message non enregistré comme envoyé

### Organisations
`/dashboard/organization` : « Vos organisations », une ligne par
organisation du client (avatar, nom, badge « Affichée », son rôle, membres,
solutions non résiliées), puis l'équipe de l'organisation affichée.
- « Créer une organisation » (en-tête) → fenêtre, nom → elle devient
  l'organisation affichée
- « Ouvrir » (autre organisation) → elle devient l'organisation affichée,
  toute l'application suit
- menu « ⋮ » → « Modifier » (ou « Voir les réglages » pour un membre) →
  fenêtre des réglages de cette organisation
- menu « ⋮ » → « Supprimer » (propriétaire seulement) → confirmation ;
  solutions en cours ou dernière organisation → la fenêtre dit pourquoi et
  ne propose que « Fermer » ; le serveur revérifie

### Équipe
`/dashboard/organization` → menu « ⋮ » de l'organisation → « Modifier » (ou
le sélecteur de la barre latérale) → onglet Membres → « Inviter un membre » : e-mail et rôle → envoyer
- invité déjà membre → message ; invitation expirée → page d'invitation l'indique

### Réglages de l'organisation
Barre latérale → sélecteur d'organisation → « Réglages de « nom » », ou
menu « ⋮ » d'une organisation sur `/dashboard/organization` → fenêtre
à deux onglets : Général (avatar, nom, suppression pour le propriétaire) et
Membres (équipe, invitations en attente, inviter). La fenêtre reste ouverte
après chaque action et se met à jour.
- membre non responsable → tout est affiché en lecture, sans bouton

Avatar : onglet Général → « Choisir une image » → l'image est
recadrée en carré et réduite à 256 px dans le navigateur → envoyée
- succès → toast, avatar à jour dans la barre latérale ; l'ancienne image est
  effacée du stockage
- « Retirer l'image » → retour à l'initiale, image effacée
- fichier qui n'est pas une image, ou de plus de 5 Mo → message sous le bouton,
  rien n'est envoyé
- refus du serveur (format, taille, stockage indisponible) → message sous le
  bouton, l'avatar ne change pas
- organisation supprimée → son image est effacée du stockage

### Assistant de chat
Bouton « Une question ? » en bas à droite (site public, tableau de bord
client ; pas sur les pages de connexion, l'admin ni en mode liste d'attente)
→ panneau → question → « Envoyer »
- réponse en texte simple, puis jusqu'à trois liens vers des pages du site
  (`src/lib/assistant-chat.ts` : liste d'adresses construite côté serveur,
  jamais une adresse inventée par le modèle) ; un clic ouvre la page et
  referme le panneau, la conversation est gardée
- liens du tableau de bord seulement pour un client connecté
- question vide → bouton désactivé ; plus de 500 caractères → compteur, envoi
  refusé
- plus de 20 questions en 10 minutes par IP → message de limite
- erreur d'OpenAI → message dans le fil, « Réessayer » ou page Contact
- Échap ou le bouton ferme le panneau, le focus revient sur le bouton
- la conversation vit dans l'onglet (`sessionStorage`), rien en base
- **activer une solution** (client connecté) : « Je veux un standard
  téléphonique » → l'assistant demande l'organisation (s'il y en a plusieurs),
  le nom, chaque réglage obligatoire, propose les facultatifs, le volume
  (minutes ou réponses) et un code promo → récapitulatif et prix calculés par
  le serveur, terminé par « Confirmez-vous l'activation ? » → « oui » (le
  serveur refuse tout autre message, `confirmsRecap`) → `activateService` (même action que l'écran d'activation)
  → message « solution, prix, montant à payer » → redirection vers Stripe
  Checkout, sans clic ; retour habituel `?checkout=success` / `canceled`
  - membre non responsable → l'assistant explique qu'un responsable doit le faire
  - nom déjà pris, code promo refusé, champ manquant → l'assistant le dit et
    redemande la valeur
  - solution désactivée → refusée, comme à l'écran

### Contacter l'équipe (prospect)
En-tête (lien « Contact ») ou pied de page → `/contact` : nom, e-mail, métier
(facultatif), demande → « Envoyer ma demande »
- champ manquant ou e-mail invalide → message sous le champ, focus sur le
  premier champ à corriger, rien n'est envoyé
- trop d'envois → message au-dessus du bouton
- envoyé → confirmation avec l'adresse saisie, puis « Écouter l'assistant »
  (si l'appel de démonstration est disponible) ou « Voir les solutions »
- encadré : appel de démonstration, FAQ, aide du tableau de bord pour un client

### Aide
`/dashboard/help` → nouvelle demande (sujet, message, solution liée) → envoyer
- l'équipe répond depuis `/admin/help` → notification et e-mail au client
- objet de plus de 200 caractères ou message de plus de 5 000 → message, rien
  n'est envoyé ; plus de 10 demandes (30 réponses) par heure → limite atteinte

### Parcours techniques (sans écran)
- **Appel** : Twilio → `/api/voice/incoming` (solution non payée ou résiliée,
  en pause ou quota épuisé → message et raccroché ; en pause ou quota épuisé,
  SMS « nous vous rappelons » à l'appelant, `src/lib/missed-call-sms.ts`, et
  ligne `usage_event` de type `missed_call`, à rappeler, hors forfait,
  `src/lib/missed-calls.ts` ; numéro sans solution →
  « indisponible » ; sinon SIP vers OpenAI) → `/api/voice/openai-webhook` (même
  contrôle, `voice-agent/call-gate.ts`, sinon appel refusé ; outils :
  disponibilités, rendez-vous, commande, transfert, message) → fin : usage,
  résumé, alertes de quota. Outils `find_my_appointments`,
  `cancel_appointment`, `reschedule_appointment` (prise de rendez-vous avec
  agenda) : seulement les rendez-vous à venir dont le téléphone correspond au
  numéro appelant (en-tête SIP `From`) ; annulation dans l'agenda puis
  suppression du rendez-vous, ou nouveau créneau réservé puis ancien libéré ;
  SMS à l'appelant, webhook `booking.canceled` ou `booking.rescheduled`. Résumé « urgent » → SMS au mobile d'alerte de la
  solution (`src/lib/urgent-alert.ts`), sans lui rien ne part. Outil
  `take_quote_request` (si « Demandes de devis » est activé) → réservation de
  type `quote`, rattachée à l'appel par `metadata.callId`, affichée dans le
  détail de l'appel ; SMS récapitulatif à l'appelant.
- **Langue** : `callerLanguage` = `auto` → consigne « réponds dans sa langue »
  et transcription sans langue imposée (`src/lib/voice-agent/voice.ts`) ;
  sinon français imposé.
- **Commentaire Instagram** (si `INSTAGRAM_COMMENT_REPLIES=on` et réglage
  activé) : webhook champ `comments` → commentaires de premier niveau d'un
  tiers (`src/lib/instagram-comments.ts`) → même chaîne que les messages
  (`decideAiReply`, quota) → réponse privée adressée au commentaire.
- **Message** : webhook Meta → 200 immédiat → `decideAiReply` (pause, limite par
  expéditeur, plafond quotidien, quota) → réponse OpenAI → envoi Meta.
- **Paiement** : webhooks Stripe via better-auth (`/api/auth/stripe/webhook`) →
  `src/lib/stripe-webhooks.ts` (paiement, échec, facture, résiliation).
- **Bilan hebdomadaire** : cron Vercel, lundi 7 h, `/api/cron/weekly-digest`.
- **SMS à l'appelant** : rendez-vous ou commande pris pendant un vrai appel
  (pas un appel d'essai, pas la messagerie) → SMS de confirmation
  (`src/lib/booking-sms.ts`), seulement vers un mobile français et si le
  réglage n'est pas coupé. Rappel : cron Vercel chaque jour à 16 h UTC,
  `/api/cron/booking-reminders`, pour les rendez-vous du lendemain ; chaque
  rappel envoyé est daté (`reminderSentAt`), une tâche rejouée n'en renvoie pas.

## États à toujours prévoir

Vide, chargement (squelette), erreur (message qui dit comment s'en sortir),
succès (toast), double clic (bouton `loading`), retour arrière (le navigateur
revient à la page précédente, pas de formulaire perdu sans prévenir).
