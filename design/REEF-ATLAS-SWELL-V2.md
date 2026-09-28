# Reef Atlas: break-specific peeling sets

12 September 2026. Replaces the first generic swell overlay, which the user rejected as unlike the real breaks.

## What was wrong

The first version seeded a whole offshore row and propagated a shortest-arrival field over the approximate seabed. That made visually interesting contours, but supplied no defined takeoff, peeling shoulder, or terminal section. It could carry bright crests across an entire reef and into its lagoon. Automated finite-field checks did not establish resemblance to a surf break.

## Reference basis

- **Snapper:** the user's supplied aerial controls the sandbank/landmark relationship. [Surfline's mechanics](https://www.surfline.com/surf-news/mechanics-of-snapper-rocks/20790) describes the swell window and sand-dependent right. The preview selects a favourable linking set: rock takeoff, Rainbow, Greenmount, weaker Coolangatta link and renewed Kirra section. It does not claim every swell connects the entire Superbank. The route passes seaward of the traced groyne tip. Opening intensity and renewed Kirra power also follow the user's brief.
- **J-Bay:** [Surfline's forecasting team's mechanics](https://www.surfline.com/surf-news/mechanics-of-jeffreys-bay-south-africa/28782) explains how SW–SSW energy wraps into the right, and how more direct SE energy can section off. [JBay Surf View's aerial](https://www.jbaysurfview.com/wp-content/uploads/2016/02/j-baysurfview-drone.jpg), visually inspected, shows long angled unbroken shoulders meeting whitewater fans beside the point. The preview represents the classic wrapping condition.
- **HT’s:** [Jason Reposar's photograph and first-person observations, published by Surfline](https://www.surfline.com/surf-news/good-epic-dreamy-lance-s-right-may-21/122115), visually inspected, show orderly wrapping sets with compact right-hand breaking fronts and triangular foam footprints. The photographer discusses west in the swell. [Surfline's spot guide](https://www.surfline.com/surf-report/lances-right/5842041f4e65fad6a7708d37?referral=msw) identifies the top entry and shallow Surgeon’s Table. The secondary wall converging at the ledge, plus the rapid final collapse, implement the user's double-up/closeout brief.
- **Desert Point:** [Ryan “Chachi” Craig's own aerial story](https://www.surfer.com/culture/drained-at-desert-point), visually inspected, shows a continuous long fringing ledge, open shoulders ahead of successive peeling tips, and broad whitewater behind. [Nic Von Rupp's session report](https://www.surfline.com/surf-news/sting-stoke-desert-point/126325) covers the outside-to-Grower left. [Local Lombok surf operator's guide](https://lmbksurfhouse.com/surf-guide-lombok/desert-point) describes S–SW swell and a growing, hollow inside section. The user's final-15-percent emphasis remains explicit tuning.
- **Cloudbreak:** [Surfline's mechanics](https://www.surfline.com/surf-news/mechanics-of-cloudbreak-and-restaurants/201310) describes southern groundswell wrapping a shallow reef into a left. The preview uses the existing outside ledge, a stronger inside bowl, and termination beside the channel. [The MEGA Lab's published study](https://www.nature.com/articles/s41598-025-30878-6) is relevant to future measured refinement; its bathymetric dataset was **not** imported in this pass. A Scott Winer wave-face photograph was viewed for crest/whitewater contrast, not treated as a plan trace.
- **Teahupoʻo:** [Tahiti maritime authority / Tahiti Surfing Federation aerial](https://www.service-public.pf/dpam/wp-content/uploads/sites/20/2018/07/2015-08-20-teahupoo-aerial.jpg), visually inspected, identifies the short active corner and adjacent pass. [Surfline's forecast analysis](https://www.surfline.com/surf-news/swell-alert/tahiti-large-sw-swell/59977) explains west-bowl focusing from the deep channel. The preview confines the peel to the outer elbow and exits toward Havae pass; neither the inner lagoon nor opposite barrier receives a second invented breaking line.

## Implementation

`src/atlas-swell-profile.ts` owns six separate route/timing/intensity studies. The atlas uses each break's existing handedness, including correcting J-Bay and HT’s to right-hand presentations. Terrain, water optics, camera and swell share the same mirror. Underwater detail culling receives local camera coordinates.

A crest maintains its identity while approaching the route. Its first breaking point travels along the authored ledge; the already-broken portion moves shoreward and leaves a whitewater fan, while the shoulder ahead remains unbroken. Offshore positions blend toward coherent straight fronts, avoiding the loops/chevrons produced by independently rotating rays around small reef bumps. This is deterministic set animation, not randomly chosen swell directions. Noise only textures foam.

One reusable ribbon mesh has 32,657 vertices / 64,512 triangles and one draw call. Geometry, land mask and channel attenuation are built once per location. Only a time uniform changes during animation. Corrected atlas depth precision prevents sea/foam flicker. The underwater and seabed-relief modes hide this overlay.

The existing toggle and pause controls remain. A Set phase slider pauses at the chosen instant for repeatable inspection. Each location opens partway into a set. Reef plan framing now emphasizes the active ledge; Aerial and Coast views retain wider context. Snapper's supplied-map framing remains intact.

## Verification

- 26 automated checks passed: ten swell checks plus sixteen geography/lifecycle checks. Coverage includes all six wet routes, monotonic peel, broken tail versus unbroken shoulder, hand, distinct sections, Snapper landmarks, Teahupoʻo's outer-pass exit, set ordering, no folded offshore strips and disposal.
- Production build and `git diff --check` passed. Existing bundle-size advisory remains.
- Browser: all six locations inspected at more than one stage; pause, resume, phase scrub, toggle/URL persistence and switching exercised. Surface depth artifacts found during HT’s review were corrected and rechecked. HT’s underwater view shows correctly culled coral after mirroring. No console errors in the final review tab.
- Representative plan totals: Cloudbreak 52 draws / 116,082 triangles; J-Bay 143 / 193,538; HT’s 51 / 262,846; Desert Point 25 / 243,334; Teahupoʻo 48 / 313,766; Snapper 33 / 302,468. These are view-dependent submitted geometry counts, not frame-rate measurements.

## Limits and next refinement

These are individually authored visual studies, not surveyed hydrodynamics. Source swell labels describe favourable real-world conditions; the game's compressed coordinates are not georeferenced compass bearings. Exact crest angles, periods, speeds, wave heights, foam decay and route samples remain adjustable visual tuning. The finite-width incoming shoulders fade outside the featured surf corridor; this is not a whole-bay wave model. No measured bathymetry was imported, and this does not change the playable wave/contact model. Regional coast and reef shapes remain those of the previous geography pass. Full lip/tube volumes, varying tides/swell sizes and calibrated changes between swell directions would require another scoped implementation.
