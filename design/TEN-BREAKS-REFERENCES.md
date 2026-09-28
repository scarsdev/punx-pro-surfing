# Ten additional surf breaks — initial builds

Research and implementation: 27 September 2026. These are reference-informed, original procedural game environments. Ride lengths, face parameters, terrain distances, and landmark placement are **game tuning**, not measured bathymetry or surveyed geographic dimensions. The existing six tour stops remain unchanged; these additions are available in Free Surf and the Reef Atlas.

## Source observations and initial playable choices

| Break | Research / visual reference | Initial game treatment |
|---|---|---|
| Skeleton Bay, Namibia | [Local operator: Wave Safari](https://www.wavesafari.com/skeleton-bay/); [photographic reference](https://www.surfer.com/culture/photos-skeleton-bay-epic). Sand-bottom left, fast tubing sandspit, desert backdrop. | Long racing left, repeated tubes separated by brief linking walls; pale dunes, muted Atlantic water, no tropical vegetation. |
| G-Land / Grajagan, Java | [G-Land section guide](https://www.surfertoday.com/surfing/g-land-the-magical-indonesian-reef-break). Kongs, Money Trees, Launching Pad and Speedies; shallow reef beside Alas Purwo jungle. | Left from an outside wall into progressively faster hollow sections; dense low jungle and sparse camp roofs. |
| Nias / Lagundri Bay | [Lagundri guide](https://www.surfindonesia.com/nias-surf-spots/lagundri-bay/). Concentrated right reef, ledge and barrel, palm-lined bay. Lagundri is on **southern Nias**, off Sumatra. | Right ledge, main bowl, short shoulder and inside pocket; green hills, coconut fringe and coastal buildings. |
| Temae, Moorea | User's three supplied photos show the hollow right, coral rubble, exposed reef flat, coastal trees and distant Tahiti. [Moorea tourism context](https://tahititourisme.pf/en-pf/islands-and-archipelagos/the-society-islands/moorea/what-to-do-in-moorea/) and [Moorea field study](https://digicoll.lib.berkeley.edu/record/156774/files/moorea_2004.pdf) support the island/reef setting. | Hollow right with a quick release and second pocket; white coral shore, ironwood-like trees and a separate distant Tahiti ridge. S–SE swell text is **provisional**. |
| Sunset Beach, Oʻahu | [Surfline spot guide](https://www.surfline.com/surf-report/sunset-beach/5842041f4e65fad6a770888d/spot-guide); [USACE coastal modeling](https://rsm.usace.army.mil/Hawaii/documents/sunset/workshop/2d_Sunset_Beach_Coastal_Modeling_Final.pdf). Broad reef, outside peak and inside bowl. | Powerful right, open turns before a heavier inside barrel; broad golden shore and North Shore homes. |
| Pipeline, Oʻahu | [Hawaiʻi Tourism beach guide](https://www.gohawaii.com/islands/oahu/things-to-do/beaches). Powerful hollow reef break at ʻEhukai. | Steep **left** drop, deep reef tube and short exit; lava substrate and close beach. Backdoor is not yet a separate playable right. |
| Waimea Bay, Oʻahu | [Hawaiʻi Tourism North Shore](https://www.gohawaii.com/islands/oahu/regions/north-shore) and [beach guide](https://www.gohawaii.com/islands/oahu/things-to-do/beaches). Winter big-wave setting and sheltered sandy bay. | Outside right emphasizing the large drop, speed and open-face power, with a later inside bowl; crescent shore, valley and rocky headland. |
| Duranbah / Dbah | [NSW beach reference](https://www.visitnsw.com/id/destinations/north-coast/the-tweed-area/tweed-heads/attractions/duranbah-beach); [Tweed Sand Bypass beach document](https://www.tweedsandbypass.nsw.gov.au/__data/assets/pdf_file/0017/552050/Duranbah-Beach.pdf). Sandbanks between Point Danger and the Tweed breakwall. | One compact **right-hand bank**, quick tube and two air windows; sandy beach, river breakwall and headland marker. The real beach has left/right peaks. |
| Lower Trestles / Lowers, California | [California State Parks](https://content.govdelivery.com/accounts/CNRA/bulletins/422522e), [San Onofre State Beach](https://parks.ca.gov/?page_id=647). Cobblestone reef and progressive left/right surfing, coastal railway setting. | Interprets “Lowsers” as Lowers. Initial **right** with connected performance walls and air sections; cobble shore, dry scrub and railway trestle blockout. |
| Macaronis, Mentawai | [Macaronis Resort surf guide](https://www.macaronisresort.com/surf/) and [FAQ](https://www.macaronisresort.com/frequently-asked-questions/). Consistent left over flat coral, opening barrel then maneuverable wall; palm-covered island setting. | Opening left tube followed by repeatable turns and airs; low tropical coast, palms and sparse camp buildings. |

The supplied [Temae video](https://www.youtube.com/watch?v=Bf43ycNWaKE) could not be retrieved by the research tool. It was not watched or motion-analyzed. The supplied stills guided this first pass. No third-party photographs or video frames were installed as game textures; the new illustrated menu plates and meshes are original.

## Tunable initial values

Numbers below are game ride distance units, not claims about real-world ride lengths. The height recommendation is authoring metadata; the existing height picker still gives the player control.

| ID | Hand | Substrate | Default / min / max ride distance | Suggested height setting |
|---|---|---|---|---|
| skeleton-bay | Left | Sand | 910 / 390 / 1560 | 3 |
| g-land | Left | Coral | 780 / 260 / 1170 | 4 |
| nias | Right | Coral | 364 / 160 / 650 | 4 |
| temae | Right | Coral | 338 / 150 / 624 | 3 |
| sunset | Right | Rock | 520 / 220 / 832 | 5 |
| pipeline | Left | Rock | 286 / 130 / 520 | 5 |
| waimea | Right | Rock | 416 / 200 / 728 | 6 |
| duranbah | Right | Sand | 234 / 130 / 416 | 2 |
| lowers | Right | Cobble / rock | 416 / 180 / 728 | 3 |
| macaronis | Left | Coral | 416 / 180 / 728 | 3 |

## Deliberately left for refinement

- Detailed photography-based scenic likeness, exact coast orientation, distinctive reef contours and landmark modeling.
- Individual timing/difficulty review with the player, plus alternate left/right banks at Dbah/Lowers and Backdoor.
- New recorded location callouts. Existing recordings/music remain intact; the new places do not announce an incorrect older location.
- Career/tour scheduling for the new breaks. The existing six-stop tour and shared-forecast rotation remain stable while these locations are playtested. Local tube leaderboard validation accepts all ten new IDs.
