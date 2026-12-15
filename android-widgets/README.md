# Mes Widgets — Android

Application Android compagnon pour le Galaxy A54.

## Widgets
- Dépenses : ouvre une saisie courte et enregistre dans la sauvegarde Mon Budget.
- Agenda : affiche les trois prochains rendez-vous de Mon Quotidien.
- Les données sont lues avec le compte Supabase de l'utilisateur. Les jetons sont conservés dans un stockage chiffré Android.

## Compilation
Le workflow GitHub Actions compile l'APK debug et le publie comme artefact téléchargeable.
Le RPC `add_budget_expense_from_widget` doit être créé et vérifié dans Supabase avant que l'enregistrement de dépenses soit activé.
