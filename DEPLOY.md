# Put the app online
Vercel Hobby is for non-commercial use only.

| Part | Where | How it is updated |
|---|---|---|
| Website (`web`) | Vercel project `card-web`, https://business-cards-maker.vercel.app | by itself, on every push to `rebuild` |
| Model (`ml`) | Vercel project `card-model`, https://card-model.vercel.app | by itself, on every push to `rebuild` |
| API (`api`) | MonsterASP.NET, https://businesscardmaker.runasp.net | by hand, see below |

## Update the website or the model
1. Test on this PC: `npm test` and `npm run build` in `web`.
2. Push to `rebuild`. Both projects build, and go live if the build works. If it fails, the last version stays up.
3. To go back: Vercel, the project, Deployments, Instant Rollback.

After `python train.py`, push `ml/role_model.joblib` too: that file is the model that goes online. Vercel does not train it,
as `ml/cards.csv` holds phone numbers and emails and must not be uploaded. If scikit-learn changes on this PC, train again and
put the same version in `ml/requirements.txt`.

## Update the API
1. In the `api` folder: `dotnet publish -c Release -o publish`
2. Upload what is inside `publish` with WebDeploy, FTP or the panel's file manager. Keep `appsettings.Production.json` on the server.
3. Restart the website in the Monster panel.
4. Open https://businesscardmaker.runasp.net/api/health . It should answer {"ok":true}.

## If the website address changes
Change `WebOrigins` in `appsettings.Production.json` on the server (no slash at the end), save, and restart the website in the
panel. Until then the site finds shapes, but cannot read text.

## Settings, for a new setup
- Vercel, both projects: connect the GitHub repo, Root Directory `web` or `ml`, production branch `rebuild`.
- One secret key, made in PowerShell with `[guid]::NewGuid().ToString("N")`: as `MODELS_KEY` (Production) in `card-model`,
  and as `ModelsKey` in the API's `appsettings.Production.json`. Never put it in git.
- `VITE_API_URL` (Production) in `card-web`: the https address of the API. Preview copies do not have it, so they cannot read cards.
- API: copy `api/appsettings.Production.example.json` to `appsettings.Production.json` and fill in the model address, the key and
  the website address. Turn on HTTPS in the Monster panel.
