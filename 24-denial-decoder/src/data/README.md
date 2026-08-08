# Public code tables

Download once and commit. All three are public-domain US government data.

| File | Source | Notes |
|---|---|---|
| `hcpcs-l2.json` | CMS HCPCS Level II | Alphanumeric (letter + 4 digits) |
| `pos-codes.json` | CMS place-of-service | |
| `carc-rarc.json` | Claim adjustment reason / remark codes | |

## No CPT. Ever.

The AMA licenses CPT content for **any** use in software — storage, display, or
internal — and identifies no free or exempt category. A purchased codebook does not
confer the right to use the codes electronically.

Descriptors are read off the rendered bill instead. That is more accurate, always
current, and needs no license. `tools/verify.mjs` check 11 fails the build on any
file that looks like a 5-digit-code → descriptor table.
