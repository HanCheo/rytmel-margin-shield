# Inkbevel Margin Shield

Landed cost, tariff, and FX margin protection with safe auto-repricing for Shopify merchants, paired with a 100% client-side Free CSV Margin Risk Audit tool.

## Architecture

- `site/` — Static marketing site + client-side **CSV Margin Risk Audit Tool** (deployed to GitHub Pages `/` at `$0/mo`, zero file upload).
- `web/` — React + TypeScript + Vite Shopify embedded app & standalone interactive sandbox (deployed to GitHub Pages `/demo/` when built with `VITE_DEMO_ONLY=true`).
- `server/` — Express + TypeScript backend for Shopify Admin API `2026-01`, Frankfurter FX rates, snapshot-first partial-safe repricing, 1-click rollback, and Memory/Firestore persistence.
- `infra/terraform/` — Personal GCP Cloud Run + Firestore + Artifact Registry + Cloud Scheduler skeleton (`inkbevel-margin-shield`).

## Local Development

```bash
# Backend (defaults to local demo mode when SHOPIFY_API_KEY/SECRET are unset in development)
cd server && npm install && npm run dev

# Frontend
cd web && npm install && npm run dev
```

## Pricing Tiers

- **Free Audit** (`$0/mo`): up to 100 variants per job, 3 cost rules, 7-day rollback snapshots.
- **Shield** (`$49/mo`, 14-day free trial): up to 1,000 variants per job, 15 cost rules, 30-day rollback snapshots.
- **Automation** (`$79/mo`, 14-day free trial): up to 2,500 variants per job, 50 cost rules, scheduled auto-repricing, 60-day snapshots.
- **Multi-Market** (`$129/mo`, 14-day free trial): up to 5,000 variants per job, 200 cost rules, multi-currency & multi-market protection, 90-day snapshots.

## Support

Questions or support: `support@inkbevel.com` · [inkbevel.com](https://inkbevel.com)
