# AggieRoute prototype

AggieRoute calculates a leave-by time for a campus commute. Select a starting area, class building, weekday, class start time, arrival buffer, and permit. Compare eligible demo lots, switch the displayed plan, and start a trip. In Feedback, try a sample trip or log the outcome after a started trip's class time.

## Run locally

Use Node.js 20.19+ or 22.12+.

```sh
npm ci
npm run dev
```

Run `npm run build` to type-check and create the deployable static site in `dist/`. Serve that directory to try the production build on HTTPS or localhost.

## Prototype data

- Campus buildings, fictional parking zones and permit assignments, sample drive times, and walking distances are in `src/campus.ts`.
- `src/planner.ts` implements the Layer 1 rules and the optional predictor interface. Walk estimates use 1.3 meters per second, rounded up. Parking estimates vary by permit, lot, weekday, and 30-minute parking window.
- Known starting areas and sample ZIP codes have preset drive times. Other text entries accept a user-supplied drive estimate. Optional browser location stays in memory and is converted to a rough drive estimate.
- This prototype uses browser-local trip and feedback records. No backend, accounts, live routing, official permit rules, or trained Layer 2 models are connected. Confidence stays low because estimates use sample data.
- The `aggieroute-trips-v1` local storage key holds a random trip ID, broad sample zone, class and permit inputs, predicted lot and duration, scheduled class and trip-start timestamps, and any submitted feedback. Feedback includes actual departure, arrival, lot used, and whether the first lot was full. Exact starting addresses and coordinates are never written to storage.
