# System status

Mission control for my projects, at [status.danglorioso.com](https://status.danglorioso.com).

## How it works

1. The [Monitor workflow](.github/workflows/monitor.yml) runs on GitHub Actions every 5 minutes (GitHub may start it late). It loads each project, checks the page contains the right text, and retries failures three times.
2. Results go into `status.json` on the `status-data` branch, which always holds one commit: 24 hours of samples, 90 days of daily totals, and the outage list.
3. The page is static. Browsers read `status.json` from GitHub, so viewing it runs no Vercel functions.
4. When something goes down, stays down for a day, or recovers, the workflow sends an email through [Resend](https://resend.com) and a phone push through [ntfy](https://ntfy.sh). If neither can be sent, the run fails, and GitHub emails the owner.

## Add a project

Add it to [`src/app/data/projects.ts`](src/app/data/projects.ts). `check.expect` is text the page must contain, and `check.reject` is text it must not contain. `check.asset` is an image on the same domain to load instead when Cloudflare challenges the monitor at the page. `check.url` checks an address other than the one people visit, and `check.status` is the exact status a healthy reply has (for example 401 from an API that needs sign-in). `check.every` spaces out checks that call a serverless function; while such a system is down it is still checked every run, so recovery is noticed quickly. `check.feeds` lists `wss://` feeds reported as one system: up only if every feed sends data, and a failure never says which. `disabled: true` hides a project and stops its checks; its uptime history is dropped on the next run.

Give systems of one project the same `group`, a `part` name each, and keep them next to each other. Check addresses that skip the project's database: a check every 5 minutes would keep a sleeping database awake and billed.

## Trigger

GitHub's scheduler can be late or skip runs, so a small Cloudflare Worker in [`trigger`](trigger) starts the workflow every 5 minutes. It needs a fine-grained GitHub token limited to this repository, with read and write access to Actions only.

```bash
cd trigger
npx wrangler deploy
npx wrangler secret put GITHUB_TOKEN
```

Replace the token before it expires. Until then GitHub's own schedule stays on as a fallback.

## Alerts

Set the secrets for one or both channels. Each command asks for the value.

```bash
# Email
gh secret set RESEND_API_KEY
gh secret set ALERT_EMAIL     # where alerts go
gh secret set ALERT_FROM      # an address on a domain verified in Resend

# Phone push: install the ntfy app and subscribe to a long random topic name.
# Treat it like a password, since anyone who knows it can read and send alerts.
gh secret set NTFY_TOPIC
```

Send a sample outage alert with `gh workflow run monitor.yml -f test_alert=true`.

## Feeds behind Cloudflare

Cloudflare may challenge the monitor at the `check.feeds` addresses. Set `gh secret set MONITOR_KEY` to a long random value, which is sent to those feeds as `x-monitor-key`, and add a Cloudflare rule that skips bot checks when a request to them carries it.

## Develop

```bash
npm install
npm run dev
npm test                                  # checker tests
node monitor/check.mjs /tmp/status.json   # check everything once, sends nothing unless the secrets are set
```

Set `NEXT_PUBLIC_STATUS_URL` to preview the page with another data file.
