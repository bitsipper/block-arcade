The cloud save database is the Supabase project `block-arcade`.
Its schema was applied as the migration `cloud_saves` and is recorded in `cloud_saves.sql`.

To recover a save without its code, open the Supabase SQL editor and read `private.saves`
(or `private.save_history`, which keeps about one older copy a day, 14 at most).
