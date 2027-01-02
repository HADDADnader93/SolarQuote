-- Puissance nominale du produit (W) : sert à pré-remplir le dimensionnement d'un projet.
alter table products add column if not exists power_w numeric(14,3) check (power_w is null or power_w >= 0);
