# Design system

The app is a **frame and a surface**. The grey frame holds the top bar (workspace, search, create, account) and the
rail (Work, People, Settings). The surface inside it holds the panel for the current area and the page. This follows
the references chosen by the owner: Plane, a second board layout, Motion's timeline and a flow editor.

| Token | Light | Dark |
| --- | --- | --- |
| Frame `--chrome` | `#ECEEF2` | `#1F1F21` |
| Surface `--background` | `#FFFFFF` | `#1F1F21` |
| Lane | `#F5F6F8` | `#18191A` |
| Primary | `#4F46E5` | `#3266D4`, links `#739EEF` |
| Cards and menus | `#FFFFFF` | `#2A2C2F` |
| Selection | grey `#F1F2F5` | brand at 20% over the surface, with a bar |
| Radius | 6 small, 8 controls, 10 cards, 14 lanes and surface | same |
| Type | Inter, 14 px body | same |

Tokens are CSS variables in `packages/ui/src/styles/globals.css`. A workspace accent overrides `--brand`; the
foreground on it is computed for contrast, so any accent stays readable.

## Colour carries meaning
- Issue types, stages of work, people, projects and labels each have a mark in `features/issues/marks.tsx`. Use the
  mark; do not draw another one.
- Columns in progress rotate through four stage colours by position, the same on the board, list and issue.
- People, projects and labels get a stable colour from their name. Colour is never the only signal.
- Timeline bars take the colour of the issue type.

## Charts
- Parts of a whole use `--series-1` to `--series-8` in that order, which was checked for colour-blind readers in both
  themes. Changing the order needs a new check. A ninth part joins "Other". A filter never changes a part's colour.
- Amounts to compare are bars in one colour. Every chart has its numbers beside it or a table.
- Parts link to the list of issues behind them.

## Components
| Group | Components |
| --- | --- |
| shadcn/ui | Button, Input, Switch, Dialog, Alert dialog, Dropdown menu, Popover, Sheet, Tooltip, Sonner, Command |
| Shell | Rail, panel, workspace switcher, command palette, quick create, user menu |
| Pages | `Page`, `PageHeader`, `Section`, `Row`, `Empty`. Neighbouring rows join into one bordered list |
| Choices | `Picker` where a choice has a mark, `Select` in forms (searchable above ten options), `Checkbox`, `DatePicker`, `ColorPicker` |
| Writing | `RichTextEditor`, `RichText`. The list of people is drawn on the page, so no dialog cuts it off |
| Reports | `Card`, `RecentTiles`, `Donut`, `BarList`, `Columns`, `Distribution`, `Trend` (chart or table), `DetailsTable` |
| Work | Lane, issue card, board map, issue panel, issue table, timeline |

## Motion
Motion (`motion/react-m`, loaded lazily) goes through `components/motion.tsx`. It shows what changed: the mark behind
the current tab slides, new cards and comments grow in, timeline bars extend from their start and move when the scale
changes. Entrances last under 0.6 s, nothing loops, and `reducedMotion="user"` turns movement off for people who ask.

## Rules
- Sentence case. Buttons name the action: "Send invitation", not "Submit".
- One primary button per view. Destructive actions ask for confirmation and name their target.
- Navigation shows progress on the clicked item. Protected pages must not sit under `loading.tsx`: streaming would
  send status 200 before the permission check can answer 404.
- Every view has empty and error states. An empty state offers the next step if the user may take it.
- Controls without permission are omitted; the server still checks.
- Dates show in the user's time zone. Images use `next/image`.
- Never use a browser-default select, checkbox, radio, date, time or colour control.
- Dates use the shared `DatePicker`. Phone inputs must use a masked field, which arrives with its first use.
- Focus is always visible, targets are at least 24 px, and reduced motion is respected.

## Focus

Controls show a 3px ring in the link colour at 20% (`ring-ring/20`). Inputs, text areas and selects also get a primary border.

## Name

The product name is `PRODUCT_NAME` in `packages/config/src/brand.ts`. Never write it in a page or email. Package, database and repository names stay `ervwork`.
