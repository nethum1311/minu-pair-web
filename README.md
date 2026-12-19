# MINU XMD - pair web (Vercel)

This repo is ONLY the website. The bots run on the Heroku nodes (the Dragon XMD repo).

```
 user ─► minu-xmd-v.shaggytech.online (Vercel) ─► /api/gateway ─► the right Heroku node
                                                     │   new number     -> first node with a free slot
                                                     │   existing user  -> the node that owns the number
                                                     └─  QR login       -> same node (id = "<node>.<id>")
```

## Deploy
1. Push this folder to its own GitHub repo, import it in Vercel (Framework preset: **Other**, no build command).
2. Open `api/_config.js` and put your 5 Heroku links in `NODES` (no Vercel environment variables needed).
   Keep the GitHub repo **private** - the file contains the gateway secret.
3. Vercel -> Settings -> Domains -> add `minu-xmd-v.shaggytech.online`, then change the DNS record of that
   sub-domain to what Vercel shows (usually `CNAME  minu-xmd-v  cname.vercel-dns.com`).
4. Redeploy. Open `/api/nodes` - you should see all your nodes.

## Files
- `public/main.html`, `public/ai.html` - the pages
- `api/gateway.js` - forwards every `/code/*` call to the right node
- `api/stats.js` - adds up the numbers of all nodes   |   `api/nodes.js` - node list (live / users / free slots)
- `api/logo.js` - the logo   |   `api/_lib.js` - helpers
