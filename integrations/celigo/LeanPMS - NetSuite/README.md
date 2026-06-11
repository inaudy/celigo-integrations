# LeanPMS - NetSuite Integration

## Overview
Fetches hotel bills from the LeanPMS REST API, resolves each guest to a NetSuite customer, then creates or updates NetSuite invoices via upsert on `externalid` (`LEANPMS-{id}`).

---

## Integration
| Field | Value |
|---|---|
| Integration ID | `6a292ade3f675a594d244a9a` |
| Name | LeanPMS - NetSuite |
| Sandbox | true |
| Created | 2026-06-10 |

---

## Flow

### LeanPMS Bills to NS Invoices
| Field | Value |
|---|---|
| Flow ID | `6a292f07c2cd3271c8843281` |
| Status | Disabled |
| Schedule | Daily at 01:05 UTC (`? 5 1 * * *`) |

**Pipeline:**
```
[Page Generator]            [Lookup PP]                    [Import PP]
Get LeanPMS Bills  ──────▶  Lookup NS Customer by Name  ──▶  Create NS Invoice
(HTTP Export)               (NetSuite Search Export)          (NS Distributed Import)
```

**Response mapping (Lookup → Import):**
- `data[0].id` → `ns_customer_id`

---

## Connections

### LeanPMS - DPH
| Field | Value |
|---|---|
| Connection ID | `6a292b43c2cd3271c883775e` |
| Type | HTTP |
| Used by | Get LeanPMS Bills (Export) |

### Netsuite test Rodolfo
| Field | Value |
|---|---|
| Connection ID | `66169c560728f69a7c71d8eb` |
| Type | NetSuite |
| Used by | Lookup NS Customer (Export), Create NS Invoice (Import) |

---

## Exports

### 1. Get LeanPMS Bills (Page Generator)
| Field | Value |
|---|---|
| Export ID | `6a292bb9c2cd3271c88397c2` |
| adaptorType | HTTPExport |
| Connection | LeanPMS - DPH |
| Method | GET |

**Endpoint:**
```
/api/v2/bills/?date_from={{formatDate lastExportDateTime 'YYYY-MM-DD'}}&page={{export.http.paging.page}}
```

**Paging:** page-based (`page` param), reads `count` for max, starts at page 1.  
**Response path:** `results` array.  
**Delta:** uses `lastExportDateTime` for incremental fetches.

---

### 2. Lookup NS Customer by Guest Name (Page Processor)
| Field | Value |
|---|---|
| Export ID | `6a292bf13f675a594d24daca` |
| adaptorType | NetSuiteExport |
| Connection | Netsuite test Rodolfo |

Searches NetSuite for a customer record matching the guest name from the LeanPMS bill. Returns `data[0].id` mapped to `ns_customer_id` for use in the import step.

---

## Import

### Create NS Invoice from LeanPMS Bill
| Field | Value |
|---|---|
| Import ID | `6a292ebf715132b80aaac11c` |
| adaptorType | NetSuiteDistributedImport |
| Connection | Netsuite test Rodolfo |
| Operation | `addupdate` (upsert) |
| Record Type | `invoice` |
| Upsert key | `externalid` = `LEANPMS-{id}` |

**Field Mappings:**
| Source | Destination (NS) | Notes |
|---|---|---|
| `date` | `trandate` | |
| `ns_customer_id` | `entity` | internalId lookup |
| `id` | `otherrefnum` | LeanPMS bill ID |
| `name` | `memo` | |
| `externalid` | `externalid` | Stamped by preMap script |

**Line-item sublist (`item`):**
| Source | Destination |
|---|---|
| `erp_code` | `item.externalid` |
| `description` | `description` |
| `quantity` | `quantity` |
| `rate` | `rate` |
| `amount` | `amount` |

---

## Scripts

### leanpms_invoice_premap.js
| Field | Value |
|---|---|
| Script ID | `6a292b5c3f675a594d24a3d6` |
| Hook | `preMap` on Create NS Invoice import |
| Function | `preMapFunction` |

**What it does:**
1. Stamps `externalid = 'LEANPMS-' + d.id` on every record for upsert deduplication.
2. Renames `billitem_set` → `item[]` with normalized fields (`erp_code`, `description`, `quantity`, `rate`, `amount`).
3. Sanitises special characters in description strings (quotes, slashes, newlines, tabs).

---

## File Index

```
LeanPMS - NetSuite/
├── integration.json                             — Integration manifest
├── README.md                                    — This file (knowledge database)
├── flows/
│   └── LeanPMS Bills to NS Invoices.json
├── exports/
│   ├── Get LeanPMS Bills.json
│   └── Lookup NS Customer by Guest Name.json
├── imports/
│   └── Create NS Invoice from LeanPMS Bill.json
├── connections/
│   ├── LeanPMS - DPH.json
│   └── Netsuite test Rodolfo.json
└── scripts/
    ├── leanpms_invoice_premap.js               — Readable JS source
    └── leanpms_invoice_premap.meta.json        — Script metadata
```
