-- Dossier public des photos déposées dans l'Atelier et l'Édition (ACTIVATION.md, étape 14) :
-- les photos y sont rangées en plusieurs tailles (WebP) par le serveur, avec la clé de service.
-- Lecture publique : ce sont les photos montrées sur le site. Aucune écriture hors du serveur.
insert into storage.buckets (id, name, public) values ('medias', 'medias', true) on conflict (id) do nothing;
