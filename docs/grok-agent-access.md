# Grok travel workspace connection

Endpoint: `https://cookieparadisetravel.com/api/agent/mcp`
Transport: Streamable HTTP, JSON responses. Supported MCP protocol revisions: 2025-11-25, 2025-06-18, 2025-03-26. Stateless; no SSE stream or session cookie.
Authentication: `Authorization: Bearer <agent key>` on every request. Keys are not accepted in URLs or browser cookies. Use Grok's private authorization/custom-header setting. No owner email/password is shared.

## Enable, replace, revoke

1. Sign in as the owner at `/admin/agent-access` (also linked from Tools & integrations).
2. Review the listed permissions, check the access acknowledgement and click **Create Grok key**.
3. Copy the key into Grok's secret connection setting. The key is returned once and is never stored in plaintext.
4. Keys expire after 90 days. **Replace Grok key** atomically revokes previous keys. **Revoke access** takes effect for subsequent requests immediately.

The endpoint is outside `/admin` and `/api/admin`, which retain their existing Cloudflare Access/owner verification. If an external Cloudflare policy covers every `/api/*` path, configure a dedicated authenticated service policy for this endpoint rather than making the owner dashboard public. Never disable the endpoint's bearer authentication.

## Allowed operations

- Search/read production inquiries, original inquiry text and business notes, customer name/email/phone, booking details and invoice status; read traveler names/email/type (no birth dates).
- Update contact name/phone, follow-up actions/dates, dated notes and consultation tracking.
- Set inquiry stages to new, considering, waitlist or closed; no reopening closed bookings or advancing reserved/booking-in-progress records.
- List/create/update web prospects. Updates require the current row version.
- Read departure information and welcome credit status.

Passport/visa tables and document blobs are never queried. Passport/visa-labelled free text and private booking/document URLs are withheld. Do not put unlabeled identity-document data into ordinary business notes: use the protected visa area.

No generic database, URL-fetch, file export, email, invoice, payment, credit redemption, reservation, booking activation, permission-management or secret-management tools are exposed. Server-side field allowlists and strict input schemas enforce this independently of Grok prompts. New database columns do not become readable automatically. Existing owner routes do not recognize agent bearer tokens.

## Operations and verification

D1 agent credential/audit/rate-limit tables are created additively on first use. Schema initialization is retryable; authorization fails closed on database failures. Only token hashes are persisted. Activity logs record credential identity, tool, record ID, time and outcome; not payloads or customer text. Each key is limited to 60 requests/minute.

Verify with `node --test lib/agent-access.test.ts` and `npm run build`. Test expiry, rotation, revocation, origin rejection, unknown tools, extra fields, invoice/private-data denial, safe reads, writes and rate limiting. After deployment verify unauthenticated requests return 401 and authenticated initialize/tools/list succeed. Do not issue customer-changing calls merely to test production.
