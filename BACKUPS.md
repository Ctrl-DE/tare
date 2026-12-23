# TaréParts backups

Checked 23 Dec 2026: the Supabase Free plan keeps **no backups** and pauses projects after a week without activity (the keep-alive job handles the pausing). Recheck before relying on this, because plans change.

## Automatic weekly backup (D-050)

`.github/workflows/backup.yml` saves a full copy of the database every Sunday at 02:23 Lagos time, and when you press **Run workflow**. It follows Supabase's own guide ([Automated backups using GitHub Actions](https://supabase.com/docs/guides/deployment/ci/backups)).

The repository is public, so each copy is locked in a password-protected 7-Zip file before it is stored. It is kept for 90 days.

### One-time setup (about 5 minutes, best on a laptop)

1. **Get the connection string.** In Supabase, open your project and tap **Connect** at the top. Choose **Session pooler**. Copy the string that starts with `postgresql://postgres.mypfvwjsqrsiqcgqvrvc:`
2. Replace `[YOUR-PASSWORD]` in it with your database password. If you have forgotten it, go to **Project Settings > Database > Reset database password**.
3. In GitHub, open **Ctrl-DE/tare > Settings > Secrets and variables > Actions > New repository secret**.
   - Name: `SUPABASE_DB_URL`. Value: the full string from step 2.
4. Add a second secret.
   - Name: `BACKUP_PASSWORD`. Value: a long password you make up (12 or more characters).
   - Save it in your password manager too. **Without it, no backup can ever be opened.**
5. Test it: go to **Actions > Back up database > Run workflow**. After about 2 minutes there should be a green tick, and a file named `tareparts-db-YYYY-MM-DD` under **Artifacts**.

Never paste either secret into a chat, a file or an issue.

### Opening a backup

1. Go to **Actions > Back up database**, open a run, and download the file under **Artifacts**. GitHub gives it to you as a .zip file.
2. Unzip it to get `tareparts-db-YYYY-MM-DD.7z`.
3. Open that file with 7-Zip (Windows) or ZArchiver (Android), and enter `BACKUP_PASSWORD`.
4. Inside are `roles.sql`, `schema.sql`, `data.sql` and a README.

### Restoring (only in an emergency; ask Claude first)

Restore into a **new, empty** Supabase project, never on top of the live one. Run the three files in order (roles, schema, data) with `psql --single-transaction --variable ON_ERROR_STOP=1`. These are the exact steps from the Supabase guide above. Then switch the app's URL and publishable key to the new project.

### What is not included

- **Photo files** (Storage). Their records are in the copy, and the files themselves are in **Supabase > Storage > listing-photos**. Download that folder by hand once a month while the shop count is small.
- **Settings outside the database**: Auth settings, SMTP and redirect URLs. These are recorded in DECISIONS.md.

## Before every new SQL migration

Run **Actions > Back up database > Run workflow** and wait for the green tick before you paste the SQL.

## Later

Before many real users join, decide whether to move to Supabase Pro. It includes daily backups and no pausing.
