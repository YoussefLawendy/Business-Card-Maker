# Put the app online
Order: model, then web, then API. Vercel Hobby is for non-commercial use only.

## 0. Make a key
In PowerShell: `[guid]::NewGuid().ToString("N")` . Keep the result; steps 1 and 3 use the same one.

## 1. Python model on Vercel
    cd "E:\Projects\2- Business Card Maker\ml"
    npx vercel --prod
    npx vercel env add MODELS_KEY production     (paste the key)
    npx vercel --prod
Name the project e.g. card-models. Copy its address.

## 2. Web on Vercel
    cd ..\web
    npx vercel --prod
Copy its address.

## 3. .NET API on MonsterASP.NET
1. Create a free website in the Monster panel and turn on HTTPS for it.
2. Copy api\appsettings.Production.example.json to api\appsettings.Production.json and fill in
   the model address, the key and the web address (no slash at the end).
3. In the api folder: `dotnet publish -c Release -o publish`
4. Upload what is inside `publish` with WebDeploy or FTP, using the details in the Monster panel.
5. Open https://YOUR-SITE.runasp.net/api/health . It should answer {"ok":true}.

## 4. Point the web app to the API
    cd ..\web
    npx vercel env add VITE_API_URL production   (the https Monster address)
    npx vercel --prod
