// Story Kit: the cars a creator can pick for a story's hero (schema.mjs re-exports these; app/create/story.tsx shows
// them). No imports, so the Create page bundles this list alone.
// the player's car as the creator picked it on Create (the owner, 14 Nov: "car selection an optional dropdown menu when
// creating a story world"): one of the town fleet's ready-made, player-drivable models by a generic name (Mog City's
// realistic town cars, assets/vehicles/fleet, CC BY 4.0; wagmi/fleet-picks.js maps each name to its model), sports cars
// first. Left out, the story chooses its own car, as before. `classes`: the vehicle-sheet classes the hero's ride may be
// (gate.ts: it drives as that kind of car wherever the realistic model is not drawn); `group`: only a sports car boosts
export const HERO_CARS = [
  { id: 'gt-coupe', label: 'GT Coupe', classes: ['coupe', 'sports'], group: 'sports' },
  { id: 'muscle-car', label: 'Muscle Car', classes: ['muscle'], group: 'sports' },
  { id: 'roadster', label: 'Roadster', classes: ['sports', 'coupe'], group: 'sports' },
  { id: 'sports-car', label: 'Sports Car', classes: ['sports', 'coupe', 'supercar'], group: 'sports' },
  { id: 'sports-coupe', label: 'Sports Coupe', classes: ['coupe', 'sports'], group: 'sports' },
  { id: 'supercar', label: 'Supercar', classes: ['supercar', 'sports'], group: 'sports' },
  // (5 Dec, the owner (Homecoming Code): "let's find another asset to include in our kit that is cool". Mog City's
  // downloaded hero cars (wagmi/storyrun/glbcar.js, CC BY 4.0): `model`, the world's car is that model (toRunnerPack),
  // not a fleet pick; an engine without it plays the hero ride's sheet as before)
  { id: 'cheetah', label: 'Cheetah (80s supercar)', classes: ['supercar', 'sports'], group: 'sports', model: 'mogcity/cheetah', name: 'Cheetah' },
  { id: 'goblin', label: 'Goblin V12 (hypercar)', classes: ['supercar', 'sports'], group: 'sports', model: 'mogcity/goblin', name: 'Goblin V12' },
  { id: 'sedan', label: 'Sedan', classes: ['sedan'], group: 'everyday' },
  { id: 'old-sedan', label: 'Old Sedan', classes: ['sedan'], group: 'everyday' },
  { id: 'hatchback', label: 'Hatchback', classes: ['compact-hatch'], group: 'everyday' },
  { id: 'city-car', label: 'City Car', classes: ['compact-hatch'], group: 'everyday' },
  { id: 'suv', label: 'SUV', classes: ['suv', 'crossover'], group: 'everyday' },
  { id: 'minivan', label: 'Minivan', classes: ['minivan'], group: 'everyday' },
  { id: 'pickup', label: 'Pickup', classes: ['pickup'], group: 'everyday' },
  { id: 'van', label: 'Van', classes: ['van'], group: 'everyday' },
  // (16 Nov: 'suv' and 'pickup' are the fleet's full-size ones now; the smaller two they were, and a short four-by-four)
  { id: 'crossover', label: 'Crossover', classes: ['crossover', 'suv'], group: 'everyday' },
  { id: 'compact-pickup', label: 'Compact Pickup', classes: ['pickup'], group: 'everyday' },
  { id: 'four-by-four', label: 'Four by Four', classes: ['suv'], group: 'everyday' },
];
export const HERO_CAR_IDS = HERO_CARS.map((c) => c.id);
