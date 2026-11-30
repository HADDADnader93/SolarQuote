-- Personnalisation de l'apparence (white-label) par entreprise.
alter table organization_settings
  add column if not exists brand_name text check (brand_name is null or char_length(brand_name) between 1 and 60),
  add column if not exists brand_primary text check (brand_primary is null or brand_primary ~ '^#[0-9a-fA-F]{6}$'),
  add column if not exists brand_dark text check (brand_dark is null or brand_dark ~ '^#[0-9a-fA-F]{6}$'),
  add column if not exists brand_font text check (brand_font is null or brand_font in ('system','serif','rounded','mono')),
  add column if not exists brand_radius text check (brand_radius is null or brand_radius in ('sharp','rounded','pill')),
  add column if not exists brand_tagline text check (brand_tagline is null or char_length(brand_tagline) <= 120);
