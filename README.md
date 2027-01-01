# Inkbevel Margin

Landed cost, tariff, FX volatility buffer, and EU Omnibus 30-day lowest-price protection with safe repricing for Shopify stores, paired with a free in-browser CSV Margin & Omnibus Risk Audit tool.

## What Is Included

- `site/` — Landing page and in-browser **Free CSV Margin & EU Omnibus Risk Audit** (published to `/` on GitHub Pages; files never leave the browser).
- `web/` — Shopify embedded console and interactive sandbox (published to `/demo/` with break-even price calculation, FX buffer rules, EU Omnibus 1-click compare-at clamping, dry-run queue, and 1-click rollback).
- `server/` — Backend service for live Shopify stores, daily exchange rate updates, 30-day lowest-price tracking, snapshot-first batch repricing, and instant rollback.
- `infra/terraform/` — Personal GCP Cloud Run, Firestore (with automatic snapshot and price-history expiration), Artifact Registry, Secret Manager, and Cloud Scheduler configuration.

## Local Development

```bash
# Backend (runs in local demo mode when Shopify credentials are unset)
cd server && npm install && npm run dev

# Frontend
cd web && npm install && npm run dev
```

## Pricing Tiers

All paid plans include a 14-day free trial via Shopify Billing and save 20% when billed annually.

- **Free Audit** (`$0/mo`, forever free): 100% in-browser CSV Margin & EU Omnibus audit, FX volatility buffer & break-even modeling, 1-click compare-at clamping, and read-only Shopify preview (up to 3 rules, zero server storage).
- **Shield** (`$49/mo` or `$470/yr`): up to 1,000 variants per reprice batch, 15 landed-cost & FX buffer rules, supplier CSV diff, 30-day Omnibus guard, and 30-day 1-click rollback snapshots.
- **Automation** (`$79/mo` or `$758/yr`): up to 2,500 variants per reprice batch, 50 landed-cost & FX buffer rules, scheduled FX & tariff auto-repricing, and 60-day rollback snapshots.
- **Multi-Market** (`$129/mo` or `$1,238/yr`): up to 5,000 variants per reprice batch, 200 multi-currency rules, multi-market VAT/GST & local FX floors, and 90-day rollback & 30-day Omnibus history.

## Support

Questions or support: `support@inkbevel.com` · [inkbevel.com](https://inkbevel.com)
