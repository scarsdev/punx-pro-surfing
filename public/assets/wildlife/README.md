# Wildlife models

The animals on the wave (`src/wildlife.ts`, drawn by `src/wildlife-view.ts`). Until a species is listed in
`models.json`, the game draws a procedural stand-in for it.

## Making one (Tripo)

Generate a realistic, textured model, export **GLB** (no Draco or meshopt compression), about 10-30k triangles, no rig.
The game makes it swim by bending it along its body, so a straight, neutral swimming pose works best.

| File | Species (prompt idea) | Length |
|---|---|---|
| `dolphin.glb` | Adult bottlenose dolphin, grey with a pale belly, mouth closed, swimming | 2.4 m |
| `turtle.glb` | Green sea turtle (honu), swimming, flippers spread | 1.1 m |
| `whale.glb` | Humpback whale, dark grey, long white pectoral fins, knobbly head | 13 m |
| `shark.glb` | Great white or bull shark, swimming | 3.4 m |
| `jellyfish.glb` | Bluebottle (Portuguese man o' war), optional | 0.36 m |

## Listing it

Add it to `models.json` under its species (`dolphins`, `turtle`, `whale`, `shark`, `jellyfish`):

```json
{"dolphins":{"file":"dolphin.glb","forward":"+z"}}
```

- `forward`: the model's nose direction in its own file: `+z` (glTF's front, usual for Tripo), `-z`, `+x` or `-x`.
  If an animal swims backwards in the game, flip it.
- `length` (metres, optional): overrides the table above.
- `bend` (optional): `vertical` (dolphins, whales, turtles: the default) or `lateral` (sharks: the default for them).

The model is scaled to its length along its nose-to-tail axis and centred; it needs a page reload.
