# Family history

Private family atlas and four downloads, served by Node.js 24 with no package dependencies. Only encrypted archive content is checked in. The service opens it in memory at startup.

## Deploy on Dokploy

1. Create an **Application** in a project. Choose Git with the public URL `https://github.com/ptitty12/familyHistory.git`, branch `main`, build path `/`. The GitHub provider works too.
2. Select **Dockerfile** as the build type. Set Dockerfile path to `Dockerfile` and Docker context to `.`. Leave the target stage and build arguments empty.
3. Paste the two lines from the separately supplied private environment file into **Environment**. Save them as runtime variables. Keep `ARCHIVE_KEY` unchanged. The username is `family`. You can change `FAMILY_PASSWORD` independently to a strong, unique password of at least 12 characters. Save and deploy.
4. Point a DNS A record for a dedicated subdomain to the server. In **Domains**, use that hostname, path `/`, container port `3000`, HTTPS and Let's Encrypt. Use the reverse proxy only. Leave Advanced → Ports empty. No volumes or external database are needed.
5. Open the HTTPS address in a private window. Sign in with the family credentials. The public health endpoint `/healthz` returns only `ok`. The Dockerfile includes a health check.

Never share the environment file or encryption key with visitors. Store a backup securely. Everyone with the login can download the files, including information about living relatives. Browser Basic authentication may persist until the browser is closed. Use a private window on shared devices. To rotate the login, change only the password and redeploy. If the archive key leaks, assume any previously downloaded encrypted files can be read.

[Build settings](https://docs.dokploy.com/docs/core/applications/build-type) · [Environment](https://docs.dokploy.com/docs/core/variables) · [Domains](https://docs.dokploy.com/docs/core/domains/others)

## Local check

Keep the private file outside the checkout.

```sh
docker build -t family-atlas .
docker run --rm --env-file ../Dokploy-private.env -p 127.0.0.1:3000:3000 family-atlas
```

Visit http://127.0.0.1:3000 on the same machine. Never expose the bare HTTP port publicly.

## Updating the archive

Run on a trusted machine with Node.js 24. Supply the original atlas export and documents in order. The web viewer expects this atlas template with embedded JPEGs. The HTML download preserves the original.

```sh
node --env-file=../Dokploy-private.env pack.mjs ../atlas.html ../book.pdf ../research.xlsx ../genealogy.ged
```

Review and commit only the sealed files in `content/` and deploy again. The format uses AES-256-GCM with a fresh 12-byte nonce per document, the 16-byte tag and ciphertext. The original random 32-byte key is hex encoded. If lost, it cannot be recovered from Git. Retain your original offline exports.
