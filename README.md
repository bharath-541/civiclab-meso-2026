# CivicLab — Singapore-Inspired Urban Traffic & Water Learning Prototype

Project topic: **CivicLab** (Global Immersion Programme — Singapore, October 2026; ITM Skills University, School of FutureTech).  
Student author: Perni Bharath Raghavendra.

## What is implemented
- **Five Singapore-inspired interactive scenarios** modeled in an isometric 3D-to-2D HTML5 Canvas environment:
  1. **Push-button pedestrian signal & countdown timer**: interactive pole button that triggers a simulated phase timer turning vehicle signals RED and pedestrian signals GREEN MAN.
  2. **Zebra crossing & yielding**: mutual verification between approaching vehicles and waiting pedestrians.
  3. **Lane discipline & clear footpaths**: multi-lane carriageway alignment and unobstructed pedestrian walkways.
  4. **Marina Barrage rainwater capture & flood control**: separated freshwater basin, 9 crest gates, drainage pumps, and interactive monsoon + high-tide toggle showing flood-drainage operation and lessons for Indian coastal/monsoon cities.
  5. **Tap purity, low hardness & NEWater**: 3-stage membrane treatment pathway (Microfiltration -> Reverse Osmosis -> UV Disinfection) paired with an interactive water hardness comparison against India's BIS IS 10500 standard (200 mg/L as CaCO3) and hard urban borewell groundwater.
- **Shared multi-client room server** (`server.js`, zero external npm dependencies): polling-based shared scenario selection, anonymous client IDs, readiness indicator, room isolation, and input validation.
- **Local individual scoring**: answers and scores stay on each client tab with first-choice locking and reset.

## Run locally
1. Ensure Node.js is installed (`node -v`).
2. Start the server inside `civic-prototype-v2`:
   ```sh
   node server.js
   ```
3. Open `http://127.0.0.1:8080` in two browser tabs, join the same room code, and interact with the scenes, pole button, barrage mode toggle, and water hardness comparison.

## Browser verification (`evaluate.py`)
`evaluate.py` runs automated multi-client functional checks, keyboard navigation, responsive 390×844 viewport checks, scene screenshots, and local round-trip timings in headless Google Chrome via Python Playwright:
```sh
python3 evaluate.py
```
Outputs are written to `browser-evidence/`:
- `results.json`
- `functional_tests.csv`
- `timings.csv`
- `scene1_signal_wait.png`, `scene1_signal_walk.png`, `scene3_lane_discipline.png`, `scene4_marina_barrage.png`, `scene5_water_hardness.png`, `road_scene.png`, `water_scene.png`

## Disclosure note (Section 10 / Annexure B)
Prototype scene updates, interactive controls, and browser test scripts were refined with AI coding assistance and verified via live automated Chrome execution (`evaluate.py`). Record code/debugging assistance accurately in Annexure B and verify all code and cited sources independently before submission.
