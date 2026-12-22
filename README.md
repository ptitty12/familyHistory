# Family history

Private family atlas and four downloads, served by Node.js 24 with no package dependencies. Only encrypted archive content is checked in. The service opens it in memory at startup.

## Deploy on Dokploy

1. Create an **Application** in a project. Choose Git with the public URL `https://github.com/ptitty12/familyHistory.git`, branch `main`, build path `/`. The GitHub provider works too.
2. Select **Dockerfile** as the build type. Set Dockerfile path to `Dockerfile` and Docker context to `.`. Leave the target stage and build arguments empty.
3. In **Environment**, keep the original `ARCHIVE_KEY` at runtime. The four usernames and shared password verifier are sealed separately in `content/accounts.enc`. No other setting is required. The former `FAMILY_PASSWORD` variable is ignored and can be removed. Save and deploy.
4. Point a DNS A record for a dedicated subdomain to the server. In **Domains**, use that hostname, path `/`, container port `3000`, HTTPS and Let's Encrypt. Use the reverse proxy only. Leave Advanced → Ports empty. No volumes or external database are needed.
5. Open the HTTPS address in a private window. Sign in with a first name and the shared password. Usernames are case-insensitive. Choose a destination on the personalized welcome screen. The public health endpoint `/healthz` returns only `ok`. The Dockerfile includes a health check.

Never share the environment file or encryption key with visitors. Store a backup securely. Everyone with the login can download the files, including information about living relatives. Use **Sign out** on shared devices. Sessions expire in 12 hours and are cleared when the application restarts. Run one replica because sessions and login limits are held in memory. Six failed attempts from one address pause logins there for up to ten minutes.

The included shared password is short. For a public-facing deployment, set a stronger `LOGIN_PASSWORD` (at least 12 characters) in the runtime environment and redeploy. Removing this override reactivates the sealed password. To replace the account list or the sealed password, create a private JSON file outside the repository with a `users` object mapping usernames to display names and a `password` string. Run `node --env-file=../Dokploy-private.env accounts.mjs ../private-accounts.json`. Back up the new credentials securely, remove the temporary plaintext file and commit only `content/accounts.enc`.

 If the archive key leaks, assume any previously downloaded encrypted files can be read.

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
