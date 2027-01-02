-- Surface unitaire (m²) d'un produit, pour estimer le nombre de panneaux selon la surface disponible.
alter table products add column if not exists area_m2 numeric(10,4) check (area_m2 is null or area_m2 > 0);
