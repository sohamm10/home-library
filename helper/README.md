# "Sign in with GitHub" button (optional)

GitHub does not let a static page finish a sign-in alone, so this small free helper does that one step. Without it, sign in to the admin panel with an access token.

1. **Create a GitHub App** at https://github.com/settings/apps/new
   - Homepage URL: `https://sohamm10.github.io/home-library/`
   - Callback URL: `https://sohamm10.github.io/home-library/admin.html`
   - Turn **Webhook > Active** off.
   - Repository permissions: **Contents: Read and write**, and nothing else you can leave out.
   - Where can it be installed: **Only on this account**.
2. Copy the **Client ID**, then make a **client secret** and copy it.
3. Open **Install App** and install it on **only** the `home-library` repository.
4. In Cloudflare, create a Worker and paste in `worker.js`. Under its variables add:
   - `CLIENT_ID`: the Client ID
   - `CLIENT_SECRET`: the client secret, saved as type **Secret**
   - `ALLOWED_ORIGIN`: `https://sohamm10.github.io` (no slash at the end)
5. In `js/config.js`, fill in `clientId` and set `exchange` to the Worker's address.

Never put the client secret in this repository.

The page's security policy only allows helper addresses ending in `.workers.dev`. For any other address, such as your own VPS, add it to `connect-src` in `admin.html`.
