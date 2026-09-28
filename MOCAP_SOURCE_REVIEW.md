# Human mocap source review

Verified 2026-09-09. Bounded primary-source review for a commercially usable surfer: balance, crouch/compression and torso rotation. No motion files downloaded, no purchases, and no runtime changes. CMU and the Fab surfing listing are outside this review.

**Result:** two original research deposits explicitly offer human capture data under CC BY 4.0, but neither is a verified surfing animation library. Bandai Namco is genuine human mocap but fails the requested license filter. No qualifying CC0 surfing capture, deep surfing crouch, or surfer-specific torso-rotation clip was verified in this pass.

## 1. University of Geneva K-LAB — strongest documented crouch lead

**Dataset:** *Human gait and other movements — markers / inertial sensors / pressure insoles / force plates*, Grouvel, Armand, Moissenet and Carcreff (2022).

- **License verified on the data itself:** the university's [Yareta deposit](https://yareta.unige.ch/archives/e72b9ec2-d097-45ac-8126-d04035407f51) identifies `CC-BY-4.0` in its DataCite rights metadata. This is not an inference from the paper's license.
- **Capture provenance:** the [authors' paper](https://www.nature.com/articles/s41597-023-02077-3) describes ten asymptomatic adults, a 12-camera Qualisys system at 100 Hz and 69 reflective markers, including upper- and lower-body markers. The [original laboratory page](https://www.unige.ch/medecine/kinesiology/open-science) links the deposit and paper.
- **Verified movement relevance:** the paper explicitly describes squats and knee flexion/extension alongside walking. Squat depth, surfer stance, balance-board work and isolated torso-twist trials are **not verified**. The paper describes C3D marker data; this is not a confirmed ready-to-retarget FBX/BVH clip pack.
- **Assessment / inference:** best of these leads for studying compression/extension timing with measured body motion. Reconstructing skeletal rotations, selecting trials and adapting the stance would be a separate implementation task. Do not label an adapted squat as captured surfing.

## 2. Human split-squat capture — narrowly relevant, sparsely documented

**Dataset:** *Key Skeletal Landmark Coordinate Dataset for Human Split Squat Movement*, contributor 月 孙, version 1, 5 January 2026, DOI `10.17632/j27pz6t73g.1`.

- **License and provenance:** the contributor's [original Mendeley Data deposit](https://data.mendeley.com/datasets/j27pz6t73g/1) explicitly labels the dataset **CC BY 4.0** and identifies human split-squat keypoint coordinates captured with **Perception Neuron 3 Pro**.
- **Verified movement relevance:** split squat only. It is a plausible source for asymmetric leg flexion and a staggered stance; that surfing relevance is an inference, not a demonstrated surfing action.
- **Limits:** the accessible record does not establish participant count, frame rate, exact trial names, squat depth, full-body channel coverage or an animation-ready skeleton. No verified balancing or torso-rotation clips. Files were not inspected; capture quality and retargetability remain untested.
- **Assessment:** a secondary capture lead, not a production-ready library recommendation. Its original deposit establishes the stated license and capture method, but not enough technical detail to select a clip yet.

## 3. Bandai Namco Research Motiondataset — reject for commercial reuse

- **Actual license:** both datasets are **CC BY-NC 4.0**, as stated in the [publisher's repository](https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset) and linked [dataset 1 license](https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset/blob/master/dataset/Bandai-Namco-Research-Motiondataset-1/LICENSE) / [dataset 2 license](https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset/blob/master/dataset/Bandai-Namco-Research-Motiondataset-2/LICENSE). The Blender visualization scripts' MIT license does not license the captured motions.
- **True human mocap:** the publisher says three professional actors per dataset were recorded in Bandai Namco's capture studio, then processed for noise removal, proportions and clipping into BVH.
- **Concrete content:** [dataset 1](https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset/blob/master/dataset/Bandai-Namco-Research-Motiondataset-1/README.md) lists bow, kick, slash and dance among its motions. [Dataset 2](https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset/blob/master/dataset/Bandai-Namco-Research-Motiondataset-2/README.md) emphasizes walking, turning, running and hand actions. These lists do not establish surfing or deep-crouch clips. Dance/fighting may contain useful rotation, but that is not a verified clip finding.
- **Decision:** exclude from the commercial asset pipeline without a separate commercial grant. NC is incompatible with the requested reuse, even when the download is free.

## License and evidence boundaries

[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) permits commercial sharing and adaptation with attribution, a license link and identification of changes; it also prohibits adding restrictions that negate those permissions. Preserve creator/source details when retargeting or editing. It does not automatically clear unrelated personality/privacy rights.

Free access, a paper's CC license, a software repository's license, and a CC0 character mesh do not establish the license of motion recordings. Likewise, an authored/keyframed animation is not evidence of human capture. The two eligible leads above identify capture hardware; neither was promoted merely because a rendered character moves convincingly.

**Next bounded selection:** inspect a K-LAB squat trial and its marker definition as an isolated reference study, not a live surfing replacement. Balance on a moving board, a deep surfing crouch and torso counter-rotation remain explicit sourcing gaps. This review follows the research skill's primary-source/documentation method.
