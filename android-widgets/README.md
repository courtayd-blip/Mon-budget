# Mes Widgets — Android

Application Android compagnon pour le Galaxy A54.

## Widgets
- **Dépenses** : ouvre une saisie courte et enregistre la dépense dans la sauvegarde Mon Budget.
- **Agenda** : affiche les trois prochains rendez-vous, tâches ou rappels de Mon Quotidien.
- Les deux utilisent le même compte Supabase que les applications existantes.
- Les jetons d'accès sont conservés dans le stockage chiffré Android.

## Sécurité et synchronisation
- Les lectures sont limitées à la ligne du compte connecté par les politiques RLS existantes.
- L'ajout d'une dépense passe par une fonction SQL atomique en mode SECURITY INVOKER, qui respecte les politiques RLS de budget_backups.
- Le code SQL correspondant est dans `supabase/add_budget_expense_from_widget.sql`.
- Les applications web existantes ne sont pas modifiées. Après ajout depuis le widget, Mon Budget récupère la sauvegarde actualisée à sa prochaine synchronisation/actualisation.

## Compilation
Le workflow GitHub Actions compile l'APK debug et le publie comme artefact téléchargeable.

Build automatique activé via le workflow GitHub Actions du dépôt.
