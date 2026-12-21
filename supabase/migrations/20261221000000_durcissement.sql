-- Durcissement relevé par l'analyse de sécurité de Supabase à la création du projet (21/12) :
--  * la fonction qui crée le profil à l'inscription n'est appelée que par son déclencheur sur
--    auth.users : ni une visiteuse ni une cliente connectée ne peut l'appeler par l'API ;
--  * la fonction qui date les mises à jour des profils cherche ses objets dans public seulement.
-- consent_records reste sans politique : seul le serveur (clé de service) la lit et l'écrit.

revoke execute on function public.handle_new_user() from public, anon, authenticated;
alter function public.touch_updated_at() set search_path = public;
