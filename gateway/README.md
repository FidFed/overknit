# Read a public GitHub board on a Sprite

The browser demo works without this setup. The only live path in the current agent uses a **Sprites 2 Custom API connector** pointed at the GitHub REST API. It does not use a built-in GitHub OAuth connection. An existing account, appropriate authorisation and available credit may be needed. Check [Fly plan limits](https://docs.fly.io/about/free-plan) first.

## Configure a single test

1. Choose a public repository and a new, dedicated Sprite name. For a one-off run, use a short-lived GitHub [fine-grained personal access token](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) restricted to **public repositories, read-only**. Leave account and extra permissions empty. This mode can read public information beyond one repository. The agent itself limits the run to the one owner/name supplied on the command line.
2. In the Fly dashboard for the intended organisation, create a [Custom API connector](https://docs.fly.io/sprites/api/2026-12-01/connectors/create-a-custom-api-connector) named **overknit-public**. Set the base URL to **https://api.github.com** and configure Bearer authentication in the header. Enter the short-lived token only in the connector's secret field. Never put it in this repository, in the Sprite, in a shell command or in the HTML.
3. Restrict the connector to the dedicated Sprite using a unique name prefix and a matching label. Leave broad access off. Check the effective access for that Sprite and the repository's public status. Use a clean Sprites 2 environment with Node.js 20+ and the supplied sprite-env utility. No public service is needed.
4. Copy the application files into the Sprite. Retain the gateway folder. You need agent.cjs, plan.js, app.js, week.js, knit.js, page.html, style.css and gateway/gateway.cjs. No credential, dependency installation or browser is needed inside the Sprite. Use a new folder for the result.

~~~sh
node agent.cjs --sprite OWNER/PUBLIC-REPOSITORY --out review-this-run
~~~

5. Retrieve only the output you need through your authorised client. Check COMPLETE.txt and open the saved viewer locally. Avoid publishing a real snapshot.
6. For a one-off test remove the Sprite, delete the connector and revoke the GitHub token. Sign out of a temporary CLI session. Check the Sprites token list separately and revoke any access created solely for the test. Verify the resource lists and billing dashboard afterwards.

## What happens during a read

The adapter runs `sprite-env connectors find overknit-public` and expects exactly one connected Custom API entry with the official GitHub host. It checks the gateway path against the internal Sprites origin and uses only that path. The credential stays with the connector.

* One GET verifies the public visibility and owner/name.
* Up to three GETs list open issues, newest first. Pull requests and duplicates are ignored. The result holds at most 100 issues. Live pagination can change while a run is in progress.
* The request timeout is ten seconds per page and the accepted response body is at most 8 MiB per request. There are no redirects, writes, retries or direct calls to GitHub from the browser.
* GitHub may return complete issue objects, including author and body fields. Overknit retains just the number, a filtered short title, filtered label names, creation and update dates, milestone date and comment count. It stores neither raw responses nor account profiles. Some text, including apparent contact details, may be hidden. This filter cannot guarantee anonymisation.
* Review the terminal's short diagnostic if the run fails. Check connector access and naming, permissions, repository visibility and rate limits. Leave unrelated connectors and accounts untouched. Never paste secrets into a diagnostic message.

## Offline checks

Run `node --test gateway/gateway.test.cjs` from the project root. Fifteen tests use simulated discovery and HTTP responses. The complete local suite runs with `node verify.cjs`. No test requires a live account or calls GitHub.

[Sprites connectors](https://docs.fly.io/sprites/sprites-2/connectors) · [GitHub issues API](https://docs.github.com/en/rest/issues/issues#list-repository-issues)
