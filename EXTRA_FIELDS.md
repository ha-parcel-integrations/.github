# Extra fields

Applies to every carrier integration. `PARCEL_CONTRACT.md` covers the fields
every parcel has. This file covers everything else a carrier sends: what we
publish under `extra`, what we leave out, and where that is written down.

**Transition.** `extra` replaces `raw`, which held the full carrier record.
Most carriers do that in one breaking release (`feat!:`); ha-dragonfly and
ha-airmee are the reference. The eight largest (ha-dhl, ha-amazon, ha-dpd,
ha-dhl-nl, ha-gls, ha-postnl, ha-ups and ha-hermes) take two steps, so that
dashboards can move first:

1. Add `extra` after an unchanged `raw`, as a `feat:`. Fields we add ourselves,
   such as `stops_away`, are in both.
2. Remove `raw` from all eight on one announced date, as a `feat!:`.

As long as a carrier has `raw`, it follows the rules in `CONVENTIONS.md`.

---

## 1. What goes into `extra`

`extra` is an allowlist, and a generous one. A field about the parcel or its
delivery is published, unless:

1. it is personal: a name, a home address, a phone number, an account id;
2. it is a secret: anything that opens or signs in to something;
3. it only matters to the carrier itself: internal ids, depot and route codes,
   display settings;
4. a contract field already says it;
5. it is an object or a list that cannot be one plain value.

So the order number, the sender's reference, the note on where the parcel was
left, the last day to collect it and the address of a pickup point are all fine.

Never in `extra`, opt-in or not: a code that opens or signs in to something (a
locker PIN, a pickup code, a token), a link that opens without signing in, and
live coordinates. `extra` is in every list sensor and in every event, and events
are written to the recorder database.

## 2. Shape

- One flat dict, last in the parcel.
- Kept out of the recorder, like `raw`: list it in `_unrecorded_attributes`.
- Always present. Nothing to publish is `{}`.
- A field without a value is left out, not `None`. `False` and `0` are values.
- Names are `snake_case`.

## 3. Names

- **A field several carriers have, or that we add ourselves, uses the shared
  name and format below.** Add a row before using a new one.
- **A field only one carrier has keeps the carrier's own name** in
  `snake_case`, with the value exactly as the carrier sends it.
- **Not sure two fields mean the same? Keep the carrier's name.** A wrong shared
  name is worse than two names.
- A shared field most carriers can fill is a candidate for the parcel contract.
- **`stops_away` never counts the recipient's own stop.** Convert a carrier that
  does count it. `raw` and the driver tracker's `stops_remaining` may count
  differently and stay as they are; `next_stop` on the tracker is the safe check.
  Not confirmed how a carrier counts? Pass its number on and say so in
  `docs/api-fields.md`.

| Name | Type | Meaning |
|---|---|---|
| `live_eta` | ISO 8601 string with offset | The expected delivery moment, revised while the courier is on the way |
| `stops_away` | `int` | Other stops the driver makes before yours; `0` means you are next. Only while `out_for_delivery`; left out when unknown, never `0` |
| `stops_away_is_minimum` | `bool` | The carrier said "more than N" stops, so read `stops_away` as "at least" |
| `delivery_photo_entity_id` | entity id | The `image` entity that holds the delivery photo |
| `pickup_deadline` | ISO 8601 date, or datetime with offset if the carrier gives a time | Last day or moment to collect the parcel; never `planned_to` |
| `pickup_point_street`, `pickup_point_city`, `pickup_point_postcode`, `pickup_point_country`, `pickup_point_address`, `pickup_point_type` | `str` | Where the pickup point is and what kind it is; never the recipient's own address |
| `order_number` | `str` | The number of the order at the shop |
| `customer_reference` | `str` | The sender's own reference for the parcel |
| `minimum_age` | `int` | The youngest age at which someone may receive the parcel |
| `service_name` | `str` | The carrier's own name for the service, as readable text; an internal code keeps the carrier's own field name |
| `parcel_count` | `int` | Number of parcels in the shipment |
| `origin_country` | ISO 3166-1 alpha-2 | Country the parcel was sent from; left out by a carrier that only delivers within one country |
| `destination_country` | ISO 3166-1 alpha-2 | Country the parcel goes to; left out in the same case |
| `last_mile_carrier` | `str` | Name of the other carrier that delivers the parcel |
| `last_mile_tracking_code` | `str` | The parcel's tracking code at that carrier; no link |
| `transit_days` | `int` | Days in transit, as counted by the carrier |
| `signature_required` | `bool` | The recipient has to sign |
| `direction` | `str`: `incoming` or `outgoing` | Whether the account holder receives or sent the parcel; left out for any other value |

## 4. Every field gets a place

`extra_fields.py` in each carrier places every known response field in one of
two sets:

- `EXTRA_FIELDS`: the path in the response and its name in `extra`;
- `WITHHELD_FIELDS`: every other field we know of, whether we use it or not.

A field in neither is left out of `extra` and logged as **one warning per
restart**, with a link to report it. The warning holds **field names only, never
values**. An object that is personal as a whole is listed as one entry, so
nothing inside it is reported.

A carrier whose record we build ourselves, from pages instead of an API reply
(ha-amazon), has no such warning: nothing arrives in it unasked. A test checks
that every field of the record has a place.

Before a carrier's first release with `extra`, compare the two sets with a full
real response. Otherwise every user gets a warning about fields we simply had
not written down yet.

Diagnostics keeps the full response, redacted, so a new field or status can
still be looked into.

## 5. `docs/api-fields.md` in every carrier

Each carrier repository documents what the carrier sends and what we do with it,
with one row per field:

| Column | Holds |
|---|---|
| Field | the path in the response |
| Type | the type as the carrier sends it, with the known values or unit where that helps |
| In `extra` as | the published name, or `no` |
| Used by the integration for | the contract fields it fills, or `–` |
| Why | why it is or is not published |

Every field that `raw` holds has a row, also one we rename or add ourselves. While
`raw` exists and uses another name for it, the table has a column *In `raw` as*.

- **Type** holds only what a real response has shown. Anything else is
  `not confirmed`. A field may be in `extra` before its type is confirmed, as long
  as its name says clearly what it is. `build_extra` therefore passes on a single
  text, number or yes/no only, never an object or a list. The types are not
  checked beyond that.
- The text says "the carrier", not its name, so it reads the same in every
  repository.
- It holds field names, types and what the fields are for. Endpoints, sample responses,
  headers and anything about signing in stay out.
- Top-level fields come first. An object or list whose fields are listed one by
  one gets its own heading, a line saying what it is, and its own table. The
  rows keep the full path (`last_status.step`), as in the code and the log.
- **One field list per response shape**, not per country or sign-in method. Each
  shape has its own `extra_fields.py` next to its normaliser.
  - Sources that send the same record share one list. The table gets a
    *Sent by* column (ha-airmee: tracking and account).
  - Different records get a file each in `docs/api-fields/`, named after the
    country and source: `tracking.md` and `account.md` for ha-bpost, `nl.md`
    or `pl-account.md` for a carrier with several countries.
    `docs/api-fields.md` then holds the introduction and a table that links to
    them.
  - The same field name in two records is not proof that they are the same.
    When in doubt, keep two lists.
- The README links to it from the section on parcel attributes.
- `AGENTS.md` says when to update it: in the same commit that adds a field or
  value, starts or stops using a field, or confirms a type. The test in section 6
  does not catch a stale *Used by*, *Type* or *Why*. The template has the text.

## 6. Tests

- `extra` holds only the published fields, and is `{}` for a parcel the carrier
  has not scanned yet.
- The known sample responses log no unknown field.
- An unknown field is logged once, and no value is in the log.
- `docs/api-fields.md` lists exactly the fields in `extra_fields.py`, each
  under its own heading. The published fields without a confirmed type are listed
  in the test, so a new one is a deliberate choice.
