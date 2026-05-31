# Security Policy

memsloth stores OAuth access/refresh tokens for connected services (Google Drive,
Slack, Notion, and the Claude MCP connection) and processes potentially sensitive
workspace content. We take security issues seriously.

## Reporting a vulnerability

**Please do not open a public GitHub issue for security vulnerabilities.**

Instead, report privately via one of:

- GitHub's [private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability)
  (the **Security → Report a vulnerability** tab on this repository), or
- email **security@memsloth.com**

Please include:

- A description of the issue and its potential impact
- Steps to reproduce (proof-of-concept if possible)
- Affected version / commit, and any relevant configuration

We aim to acknowledge reports within **3 business days** and to provide a
remediation timeline after triage. Please give us a reasonable opportunity to
fix the issue before any public disclosure.

## Scope

In scope:

- Authentication / authorization flaws (NextAuth session handling, the OAuth 2.1
  authorization server, MCP token resolution)
- Workspace isolation bypass (reading or writing another workspace's memories,
  documents, entities, or integration config)
- Token or secret leakage (OAuth tokens stored in the database or `Integration.config`)
- Injection, SSRF, or RCE in the API routes or memory pipeline

Out of scope:

- Vulnerabilities in third-party dependencies that are already publicly known and
  have an upstream fix available (please upgrade)
- Issues requiring a compromised host or physical access
- Missing best-practice headers without a demonstrable impact

## Deploying securely

If you self-host memsloth, please ensure:

- All secrets are supplied via environment variables — never commit a `.env` file
  (see `.env.example`). `.env` is gitignored.
- `CRON_SECRET` is set to a strong random value; it guards the `GET` cron endpoints.
- `AUTH_SECRET` is unique and randomly generated per deployment.
- The app is served over HTTPS in production (OAuth flows require it).
- Database access (including pgvector) is network-restricted to the app.
