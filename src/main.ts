import {LEAN,leanMemory} from './lean-memory'; // (first: it caps the texture loaders before anything loads)
// (First: every GLTFLoader swaps in models' GPU-compressed copies once the renderer is known, ktx2-textures.ts.)
import {enableKTX2Textures,ktx2Stats} from './ktx2-textures';
import {BarrelCameraRig} from './barrel-camera';
import {createRiderMoonRim} from './rider-moon-rim';
import {FACE_TRICKS,selectPoseTrick,type FaceTrickId,type PoseTrickFamily} from './surf-face-trick';
import {ARC_MOVES,arcMoveRefusal,isArcMove,type ArcMoveId} from './surf-arc-moves';
import {createHighScoreWatch,createSessionRecords} from './surf-session-records';
import {createCommunityOutbox} from './surf-community-outbox';
import {createSessionCrowd} from './surf-session-hazards';
import {breakTravel} from './break-pacing';
import {createSessionDesk,readSessionSetup,saveSessionSetup,type SessionSetup} from './surf-session-desk';
import {enableHeatPriority} from './surf-heat';
import {priorityReason,claimPriority,passPriority,releasePriority,interferePriority,NO_PRIORITY} from './surf-heat-priority';
import {activeSectionWhitewater,bayWall,breakDistance,faceGlass,faceLines,raggedLip,resolveSessionWaveSettings,waveLandfall,waveLineSections} from './wave';
import {performanceWave} from './initial-breaks';
import {LINE_SECTIONS,breakShoals,lineLeadAt,lineSectionShapeAt,shoalExtent} from './line-sections';
import {pocketZ} from './ride-geography';
import {normalizeSessionConditions,sessionHazardAt,sessionConditionsSummary} from './surf-session-conditions';
import {dailyForecast,forecastConditions,forecastLines,hasForecast,tideAt,type DailyForecast} from './daily-forecast';
import {readWotd,recordWotdWave,seededRandom,wotdFromQuery} from './wave-of-the-day';
import {fetchWotdBoard,rankText,submitWotdBest,yourRow,type Board} from './wotd-online';
import {createReplayStudio,applyStudioCamera} from './replay-studio';
import {playstylePresentation} from './surf-playstyle';
import type {CommunityForecast} from './surf-community-types';
import {createTubeDisciplineHud} from './surf-tube-hud';
import {deformLipSurface,refineLipSampleX,LIP_DEFORMATION_LIFETIME,type LipDeformationImpact} from './surf-lip-deformation';
import {readTubeProgress,saveTubeProgress,recordTubeExit,barrelSkillLevel} from './surf-tube-progress';
import {updateWaveSurfaceDistance,waveSurfaceSeamAlong,waveSurfaceSeamEdge,type SurfaceCrestFrame} from './wave-surface-distance';
import {lowerSeaUnderReefDraw} from './reef-sea';
import {createSuperAirTape,readSuperAirReplays,saveSuperAirReplays,superAirFailureReason} from './super-air-replay';
import {createReplayPose} from './super-air-replay-pose';
import {createSuperAirReplayView} from './super-air-replay-view';
import {assignmentFor,audioEventOffset,createAssignedCues} from './audio-allocations';
import {readSurferOutfit,saveSurferOutfit,type SurferOutfit} from './surfer-clothing';
import {createAirLens} from './air-lens';
import {CLOSEOUT_CAUGHT_REASON,CLOSEOUT_SWALLOWED_REASON,SAND_SLAM_REASON,SAND_SLAM_ZONE} from './surf-wipeout';
import {createSuckShelfVisual} from './suck-shelf-visual';
import {createRockSurge} from './rock-surge';
import {createFlyAround} from './fly-around';
import {grabLocationPhoto,saveLocationPhoto} from './location-photos';
import {REAL_COASTS,hasCarparkView} from './real-coast';
import {advanceTrickBlur,createTrickMotionBlur,readTrickBlur,saveTrickBlur,trickBlurTarget} from './trick-motion-blur';
import './surf-teahupoo-finish.css';
import {isExitAir,isExtensionAir,saveExitAir} from './surf-air-tricks';
import {createTailFlair,flairChordAt,isLipBlast,tailFlairActive,startTailBlast,startFloaterMove,startCloseoutTurnMove} from './surf-tail-flair';
import {closeoutImpact} from './surf-closeout-turn';
import {cutbackClip,cutbackCurlGap,cutbackHoldGauge,cutbackRefusal,cutbackRoom,cutbackShare,cutbackShareU} from './surf-cutback';
import {floaterComingDown,floaterSkill} from './surf-floater';
import {boardLength,getBoardHandling} from './surf-quiver';
import {REO,reoImpact} from './surf-backside-reo';
import {snapReleaseImpact,snapReleaseSinceHit} from './surf-frontside-snap';
import {faceContact} from './surf-contact';
import {createMoveRecorder} from './move-recorder';
import {tailFlairFrame,tailFlairFollow} from './surf-tail-flair-frame';
import {organiseDevPanel} from './dev-panel';
import {createRenderedFaceProjector} from './surf-rendered-contact';
import {createBlowoutMist} from './blowout-mist';
import {BLOWOUT} from './surf-blowout';
import {createLineupRival,rivalGoes} from './lineup-rival';
import {PADDLE_ENTRY_LEAD_TIME} from './surf-takeoff';
import {rivalTakesWave,nextRivalRide} from './surf-heat';
import {autoPopNow,startPaddleEntry,stepPaddleEntry,takeoffRush,entryPeelLead,entryPeelDelay,takeoffSpotShift,calmTakeoffMiss,takeoffWindow,type PaddleEntry} from './surf-takeoff';
import {DEFAULT_ENTRY_ZONE,entryZone,entryZones,validEntryZoneId,type EntryZoneId,type SurfEntryZone} from './surf-entry-zones';
import {showScoreReveal} from './score-reveal';
import {judgeSurfWave} from './surf-wave-judging';
import {judgesNote,rideFaults,noteShown,noteLevel,repeatTags,bestCall,bestsLine,readJudgesNotes,saveJudgesNotes} from './judges-note';
import {createScoreRevealAudio} from './score-reveal-audio';
import {createContestScene} from './contest-scene';
import {barrelEntryTime,hasBarrelLine} from './surf-barrel-line';
import {readCareer,writeCareer,newCareer,startTourEvent,eventPlacings,saveFinishedCareerHeat,createDrawHeat,nextPlayerMatch,isCareerCircuit,POOL_HEAT_BREAK,type CareerStorage,type CareerCircuit} from './tour-career';
import {createRideLog,rideSectionAt,rideZones,type RideStep,type RideSummary} from './ride-log';
import {currentTier,readLadder,writeLadder,recordLadderRide,recordLadderHeat,recordLadderEvent,eddieDay,tapeFor,venueTier,tierProgress,warmUp,resetTape,winTierGate,localsBest,localWaves,bestTwo,LOCALS,TIERS,type LadderVenue} from './career-ladder';
import {createHeatPriority} from './surf-heat-priority';
import {createCareerTapeHud} from './career-tape-hud';
import {nextObjective} from './objectives';
import {createPlayerSelect} from './player-select';
import {GROM_SCALE,readSelectedSurfer,saveSelectedSurfer,saveSelectedRider,isSurferId,surferProfile,riderProfile,SELECTED_SURFER_KEY,SECRET_RIDER_KEY,type RiderId} from './surf-roster';
import {readSelectedRider,unlockCheat,type CheatCode} from './secret-surfers';
import {stage,holdStage,markStageReady,onStageRelease,PRELOAD_PARAM} from './stage-preload';
import {hiddenPreviewInput} from './hidden-path-preview';
import {createHiddenPath,hiddenPracticeSetup,hiddenBackwashCut,HIDDEN_WAVE} from './surf-hidden-path';
import {createHiddenPathVisual} from './hidden-path-visual';
import {createBeachFilm,filmAlignment} from './beach-film';
import {FILMER_STAND,keepsStand,landClear,nearestShoreSpot,shorelineSpot,SHORELINE_SPOT,waveReachedStand} from './shoreline-spot';
import {createSceneryClearance} from './scenery-clearance';
import {SECTION_CUE,createSectionCue,sectionsAhead} from './section-cue';
import {createWaterProbe} from './water-probe';
import {createSurferMirror,SURFER_MIRROR} from './surfer-mirror';
import {createWaveFork} from './wave-fork';
import {createForkVisual} from './fork-visual';
import {createLineupWaves,lineupCrestsAhead,setLineupDeep} from './lineup-waves';
import {advanceCineLens,advanceReefGrade,CINE_LENS,createCineLens,filmedView,FLY_LOOK,flyAroundLens,readFlyLook,readLensEffect,saveFlyLook,saveLensEffect,type FlyLook} from './cine-lens';
import {advancePoolLens,holdPoolLens,POOL_LENS} from './pool-lens';
import {seaWind,surfZoneChop,surfZoneWind} from './trade-winds';
import {CHANDELIER_WIPEOUT,chandelierHit,createChandeliers} from './chandeliers';
import {createImpactWall} from './impact-wall';
import {createMermaidRewards} from './surf-mermaid-reward';
import {createSurfComboHud} from './surf-combo-hud';
import {createStackBonus,gapFeat,holdStackCall,hurdleFeat,letterFeat,sectionFeat,sprayFeat,type StackCall} from './stack-bonus';
import {createStackBonusHud} from './stack-bonus-hud';
import {STACK_EXAMPLES,type StackExampleId} from './stack-bonus-examples';
import {createHiddenPathHud} from './hidden-path-hud';
import {createSurfLineDemo,startV4Ride} from './surf-line-demo';
import {createRideAudio} from './ride-audio';
import {createWipeoutAudio} from './wipeout-audio';
import {createSurfPraiseAudio,createWipeoutWaitingAudio} from './surf-feedback-audio';
import {readControlPlan,createFlowPump,cancelFlowPump,stepFlowPump,flowTakeoffScale,type ControlPlan} from './surf-flow';
import {createFlowControls,FLOW_GUIDE} from './surf-flow-ui';
import {createSurfScoring,shouldPlayHighSpinCue,highSpinRotation,type TrickScore} from './surf-scoring';
import {createSurfScoreHud} from './surf-score-hud';
import {createSurfLandingImpact} from './surf-landing-impact-view';
import {createImpactRings,type ImpactKind} from './impact-rings';
import {layWaveFootprint,UNDERWATER,underwaterUniforms,updateUnderwater,waterAbove} from './underwater';
import {createHoldDownCamera,HOLD_DOWN} from './holddown-camera';
import {createUnderwaterLife,type UnderwaterLifeInput} from './underwater-life';
import {createResurfaceSpray} from './resurface-spray';
import {WIPEOUT_UPSET} from './wipeout-upset';
import {SURFER_WIPEOUT_LINES,createWipeVoiceHold} from './wipe-voice-hold';
import {createFlowmeter,readFlowDifficulty,saveFlowDifficulty,takeoffLateness,type FlowEvent,type FlowStepInput} from './surf-flowmeter';
import {setPerfectWindowScale} from './surf-hold-gauge';
import {createComboLetters,createLetterMisses,placeComboLetters,letterHint,COMBO_LETTERS,type LetterRider} from './combo-letters';
import {createComboLettersView} from './combo-letters-view';
import {FOLLOWER_GAINS,addFollowers,boostAt,findBoost,placeBoost,readSocial,waveFollowers,type FollowerGain} from './social-status';
import {createSocialStatusHud} from './social-status-hud';
import {SECRET_TAPE,SECRET_TAPES,findTape,placeTape,readTapes,tapeAt,tapeHit,type TapePickup,type TapeRider} from './secret-tapes';
import {GILGAMESH,GILGAMESH_STATUES,HUEYS,findStatue,newHueys,placeStatue,readHueyStage,readHueys,refillWaves,restoreHueys,spendHuey,statueAt,statueHit,statueWaiting,useWave,wavesLeft,writeHueyStage,writeHueys,type StatuePickup,type StatueRider} from './hueys';
import {heatLost,holdLostHeat,resurfLostHeat,settleLostHeat} from './huey-heat';
import {createHueyHud,createHueyScreens} from './huey-hud';
import {createNpc,createNpcs,type Npc} from './npc';
import {createTimedRun,comboBonusPoints,saveRunRecord,TIMED_RUN,type TimedRun} from './timed-run';
import {createTimedRunHud,type RunHudView} from './timed-run-hud';
import {recordRunScore,runScoreFrom,syncHighScores} from './high-scores';
import {breakHighScores} from './high-score-table';
import {EXIT_CALLS,NOMINATOR,NOMINATOR_CALLS,NOMINATOR_LINES,callAllowed,createNominator,saveNominatorRecord,scoreMaking,type Nominator,type NominatorEvent} from './nominator';
import {createNominatorHud,type NominatorHudView} from './nominator-hud';
import {createNominatorVoice} from './nominator-voice';
import {STAT_KEYS,riderUpgrades,setRiderUpgrades} from './rider-upgrades';
import {setAirTrickPacing} from './air-trick-pace';
import {standingBody,touchesPiece} from './pickup-touch';
import {STAT_POINTS,findPickup,pickupHit,placeStatPickups,readStatPoints,unspent,STAT_VENUES,pickupId,type PickupRider,type StatPickup} from './stat-points';
import {createStatToast,statsPauseControl} from './stat-points-screen';
import {WILDLIFE,isHazard,isObstacle,rideAlong,rollEncounters,stepEncounters,type Encounter,type Species,type WildlifeRider,HURDLE_AIR_BONUS,HURDLE_SPRAY,HURDLE_TOUCH} from './wildlife';
import {PARK_GAPS,createParkGaps,parkSpots,recordGap,type ParkRider} from './park-gaps';
import {createEraserWipe} from './eraser-wipe';
import {motionReduced,reducedMotionQuery} from './motion-preference';
import {createWildlifeView,loadWildlifeModels} from './wildlife-view';
import {readWildlifeFrame} from './wildlife-replay';
import {MARKER_KINDS,propsFrame,readPropsFrame,type MarkerKind} from './prop-replay';
import {createAmbientWhales,WHALE_CYCLE} from './ambient-whales';
import {createLensDrops} from './lens-drops';
import {createCrew} from './surf-crew';
import {createChannelBoats} from './channel-boats';
import {breakingLineZ,createReefTowers} from './reef-judging-towers';
import {createPropAudio,voiceLevel,type PropAudioView} from './prop-audio';
import {createRideCall} from './ride-call';
import {addInterference} from './surf-heat';
import {runReference} from './timed-run';
import type {WildlifeSound} from './surf-action-audio';
import {createFlowmeterHud} from './surf-flowmeter-hud';
import {createPauseMenu,type PauseLocationControl} from './pause-menu';
import {readAirCatchMode,saveAirCatchMode,readAirCarryAssist,saveAirCarryAssist} from './surf-air-controls';
import type {AirCatchMode} from './surf-air-tricks';
let airCatchMode:AirCatchMode=readAirCatchMode();
let airCarryAssist=readAirCarryAssist();
import {createConfiguredScreenMusic} from './screen-music';
import {createSurfSoundtrack} from './surf-soundtrack';
import {createPlayerMusic} from './player-music';
import {createSfxMixer} from './sfx-mixer';
import {createSurfActionAudio,aerialSoundSnapshot,moveSoundSnapshot} from './surf-action-audio';
import {moveSoundEvents} from './surf-action-audio';
import {haptics as padHaptics,type HapticEvent} from './pad-haptics';
import {createSurfActionAudioControls} from './surf-action-audio-controls';
import {createBeachAmbienceControls} from './beach-ambience-controls';
import {wallDragInputs} from './surf-arm-drag';
/// <reference types="vite/client" />
import * as THREE from 'three';
import {readCoastScenery,saveCoastScenery,type CoastScenery} from './photographic-coast-profile';
import {createBreakEnvironment} from './break-environment';
import {reefLine,coastalShoreOffset} from './reef-topography';
import {BREAK_GEOGRAPHY} from './break-geography';
import {createRideFinish,finishSummary,eligibleForFinish} from './ride-finish';
import {createPullOffTaps,pullOffCrest,pullOffOffered,pullOffPrompted,pullOffStyle,samplePullOff,PULL_OFF,type PullOffStart} from './pull-off';
import {createPullOffHud} from './pull-off-hud';
import {createExitSave,EXIT_SAVE} from './exit-save';
import {createExitSaveHud} from './exit-save-hud';
import {createBarrelRockets,ROCKET_REASONS,type RocketReason} from './barrel-rockets';
import {createBarrelRocketsHud} from './barrel-rockets-hud';
import {fireBarrelRocket} from './surf-barrel';
import {pullOutOfTube} from './surf-barrel';
import {createWaveCloseout,sampleCloseoutRide,handoffWaveCloseout,ease,CLOSEOUT_SHORE_DEPTH} from './wave-closeout';
import {FACEPLANT,faceplantPose,faceplantReach,SHORE_RUN,shoreRunHeading} from './beach-faceplant';
import {createPreviousWaveHud} from './wave-closeout-view';
import {createRecentWavesHud} from './recent-waves-hud';
import {applyFreeSurfScores,readFreeSurfScores,saveFreeSurfScores} from './free-surf-scores';
import './free-surf-scores.css';
import './hazard-countdown.css';
import {createHazardCountdown,hazardCountdown} from './hazard-countdown';
import {createHazardFaceMark,faceBeep,faceTarget} from './hazard-face-mark';
import {createRideFinishScene} from './ride-finish-scene';
import {createRideFinishHud} from './ride-finish-hud';
import {createSurfHeatHud} from './surf-heat-hud';
import {createHeatBug} from './heat-bug';
import {mountPlayCornerLogo} from './play-corner-logo';
import {createHeatVersus} from './heat-versus';
import {npcPortrait} from './npc-portrait';
import {createHeatVersusGate} from './heat-versus-state';
import {advanceSurfHeat,sealSurfHeat,competitionRideAction,HEAT_SECONDS,HEAT_WAVE_LIMIT,heatStandings,newSurfHeat,recordHeatWave,restoreSurfHeat} from './surf-heat';
import {SunLight} from 'three/addons/lights/SunLight.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createSky, createWater,createLightingUniforms,setSkyLighting,lightingPresets,lightingGradeOf,foamOf,setWaterSeeThrough,setWebOceanSky,type LightingPreset,type OpenWaterModels,type SeeThroughMode } from './water';
import {createScreenRefraction,WATER_RENDER_ORDER} from './screen-refraction';
import { aFramePeak, defaults, ridingDefaults, waveBarrelRoundness, waveWallVariance, barrelDimensions, sampleTravellingWave, travellingWaveColumn, sampleTravellingWaveAt, type ReefDrawSample, travellingFoamColumn, travellingFoamAt, waveLifecycle, oceanSwell, peelPosition, smooth, type WaveSettings } from './wave';
import './style.css';
import './takeoff-hud.css';
import {createWhitewater} from './whitewater';
import {createCrestCrumble} from './crest-crumble';
import {createExteriorImpact} from './barrel-exterior-impact';
import {barrelOpticsBounds} from './barrel-optics';
import {createCrestSpray,createBarrelSpit,reefFeatherWind} from './crest-spray';
import type {WindPreset} from './wind';
import {createWeatherClouds} from './weather-clouds';
import {WEATHER_PRESETS,readWeather,saveWeather,sanitizeWeather,resolveWeather,weatherWind,type ForecastWind,type WeatherSelection} from './weather';
import {createWeatherRain} from './weather-rain';
import {enhancedWhitewaterForStyle,visualWindGust,waterArtFromQuery,lvCurtainFromQuery,LV_WATER_ART,v5Curtain,v5VeilWind} from './water-v5';
import {REEF_LOOK,REEF_WATER_ART,reefFace,reefFaceUniform,reefLookFromQuery} from './reef-look';
import {ROUND_BARREL_STORAGE,roundBarrelChoice,roundBarrelParam,roundTubeLook,roundTubeUniform,setRoundTubeCompiled,setRoundTubeWater,type RoundBarrel} from './round-tube';
import {createClearwaterDetail,createClearwaterUniforms} from './clearwater-detail';
import {createOpenOcean,createOpenOceanUniforms} from './open-ocean';
import {createNagiOcean,createNagiOceanUniforms} from './nagi-ocean';
import {setNagiBreakLine} from './break-line-calm';
import {createNagiPrograms} from './nagi-ocean-shader';
import {createWebOcean,createWebOceanUniforms} from './web-ocean';
import {createWebOceanPrograms} from './web-ocean-shader';
import {createWebOceanSky,createWebOceanSkyUniforms} from './web-ocean-sky';
import {distantOceanFromQuery} from './open-ocean-spectrum';
import {oceanTuningFromQuery,writeOceanTuning} from './open-ocean-settings';
import {createOceanControls} from './open-ocean-controls';
import {createClearwaterGlare} from './clearwater-glare';
import {defaultWaterModel,isWaterModel,usesClearwater,usesNagiOcean,usesRealSea,usesWebOcean,waterModelChosen,waterModelFromQuery,type WaterModel} from './clearwater-spectrum';
import {FrameProfiler} from './frame-profiler';
import {createRenderPassStats} from './render-pass-stats';
import {columnExtent,createWaveColumnCulling} from './wave-column-culling';
import {buildFoamDroplets,buildSeaSurface,buildWaveSheetColumn,type SeaFrame,type WaveSheetFrame} from './wave-sheet';
import {canShareWaveSheet,createWaveSheetHost,sheetArray,sheetWorkerCount} from './wave-sheet-host';
import {createGraphicsQuality,saveGraphicsQuality,type GraphicsQuality} from './graphics-quality';
import {CAS_SHARPEN,casAmount} from './cas-sharpen';
import {createLightning,lightningRate} from './lightning';
import {CLOUD_SHADOW,createCloudShadow} from './cloud-shadow';
import {setRoughDiffuse} from './rough-diffuse';
import {setCoastGi} from './coast-gi';
import {benchFrames} from './gpu-bench';
import {TAA_UPSCALE,createTemporalUpscale} from './taa-upscale';
import {DISTANCE_THINNING} from './distance-thinning';
import {SurfCameraRig,surfCameraViewport,type SurfCameraInput} from './surf-camera';
import {BROADCAST,createBroadcastDirector,isSnapMove} from './broadcast-director';
import {TRICK_CAM,TRICK_CAM_VIEW,TrickCamZoom,trickCamFocus} from './trick-cam';
import {SKATE_CAM_VIEW} from './skate-cam';
import {DRONE_CAM_VIEW,type DroneMoment,type DroneWater} from './drone-cam';
import {GameCameraRig,BROADCAST_CAMERA,JUDGES_TOWER,CARPARK,GAME_CAMERA_PRESETS,GAME_CAMERA_OPTIONS,SHORE_DRONE,SHOULDER_JETSKI,keepsShotThroughTube,isCarparkView,isGameCameraPreset,isPlayerCameraView,type GameCameraInput,SET_JETSKI,filmedNear} from './game-camera';
import {createFrameClock} from './surf-frame-clock';
import {AIR_SPEED_OVERRIDE,airHang,airLanding,airPeak,airMoveTimeScale,createCarveTimeScale,isAirMovePhase,setAirMoveTimeScale} from './surf-carve-time';
import {AIR_SPEED_BY_TIER,AIR_SPEED_OPTIONS,FREE_SURF_AIR_SPEED_STORAGE,airSpeedTier,createAirSpeedBadge,nearestAirSpeed} from './air-speed';
import {createSoftParticles} from './soft-particles';
import {createSurferLab,type SurferVisual} from './surfer-lab';
import {startSurf,stepSurf as stepBaseline,createSurfClock,SURF_STEP,slowedSurfStep,startCarvingTest,carvingTestRail,type SurfMotion} from './surf-motion';
import {startDynamicRide,stepDynamicRide,isDynamic,dynamicDemoInput,type DynamicRide} from './surf-dynamics';
import {aerialSurface,isAirborne,tryAerialLaunch,type AerialState} from './surf-aerial';
import {dryReefHeight,dryReefLine,REEF_RUN,reefRunHeading,TEAHUPOO_DRY_REEF,teahupooDryReef,type DryReef} from './teahupoo-dry-reef';
import {setSuperAirGrade,superAirAirtimeScale} from './surf-super-air';
import {superWedgePad,superWedgeLanding,SUPER_WEDGE} from './super-wedge';
import {createSuperWedgeHud} from './super-wedge-hud';
import {SHOREY,newShorey,shoreyStartX,shoreyVerdict,stepShorey,type ShoreyState} from './waimea-shorey';
import {superAirPracticeSetup,superAirDemoHeld} from './surf-super-air-practice';
import {createSuperAirApproachCue,superAirOpportunity} from './surf-super-air-approach';
import {createSectionCaller} from './section-callouts';
import {AIR_TRICKS,keyboardAirChord,chordTricksEnabled,keyboardAirTrick,airTrickTargetTurns,airTrickName,airTrickLastChance,airMoveLabel,type AirTrickId,type AirTrickDemoTiming} from './surf-air-tricks';
import {airSequenceDemoInput,type AirSequencePlan} from './surf-air-sequence-demo';
import {airTrickCue,paintAirTrickMeter} from './surf-air-trick-cue';
import {airTrickRotation} from './surf-air-trick-transform';
import './surf-air-trick-cue.css';
import './surf-arcade-panels.css';
import {AERIAL_GRABS,selectAerialGrab,grabLabel} from './surf-aerial-grabs';
import {createSurfGamepad} from './surf-gamepad';
import {BEAT_BUTTONS,TUBE_RHYTHM,createTubeRhythm,endTubeRhythm,startTubeRhythm,stepTubeRhythm,tallyTubeRhythm,type BeatAuto,type BeatButton,type BeatPress} from './tube-rhythm';
import {createTubeRhythmHud} from './tube-rhythm-hud';
import {tubeRhythmSetting} from './tube-rhythm-setting';
import {createBarrelAudio} from './barrel-audio';
import {EXTRA_AUDIO,createContinueGameOverAudio,type ContinueGameOverReason} from './extra-audio';
import {ARCADE_AUDIO,ARCADE_CONFIRM_HANDOFF_KEY} from './arcade-audio';
import {createMainMenuAudio} from './main-menu-audio';
import {handedRail} from './surf-input-mapping';
import {surferFacing,surferStanceSign,type SurferStance} from './surfer-stance';
import {createBodyMotion,stepBodyMotion} from './surf-body-motion';
import {createLiveSurfMotion,stepLiveSurfMotion} from './live-surf-motion';
import {stepGrabRail,wantsPigdog} from './surf-grab';
import {LIP_VEIL,createCrestMist} from './crest-mist';
import {createArcadeCrest} from './arcade-crest';
import {createBoostState,stepBoost} from './surf-boost';
import {setWaveDetailIndex,crestSampleX} from './wave-detail';
import {isNewFinish,finishVenueShot} from './finish-venue-profile';
import {breakSkySun} from './sun-position';
import {createRainbow,rainbowOverride,waveHasRainbow} from './rainbow';
import {freeSurfBoardFromQuery} from './free-surf-board';
import {boardsDevOpen,unlockBoard,unlockedBoards} from './board-unlocks';
import {ownedBreaks,stageBreakAllowed,isOwnItem,lockInfo,type OwnItem} from './ownership';
import {mountPlayerTag} from './player-tag';
import {showUnlockBanner,watchUnlocks} from './unlock-celebration';
import {QUIVER} from './surf-quiver';
import {breakPacingLayout} from './break-profile';
import {isAFrameBreak,upThePoint,setBreakVariant,rideWaveVariant,breakForkX,setWaveMoodOverride,parseWaveMoods,peelSurges,closeoutFinish,breakVariant,BREAK_IDS,BREAK_CONFIG,BREAK_NAMES,isBreakId,hasBreakScenery,hasBreakFinale,SECOND_REEF_HEIGHT,breakPosition,breakProgress,breakRecipe,breakPeelTime,createBreakProfile,sampleBreak,type BreakId,breakRideEnd,breakShoreZ,breakFinishProgress} from './break-profile';
import {breakOpportunities} from './break-cues';
import {crestTurnAt,localWaveSettings,type WaveShapeSettings} from './wave';
import {naturalCrestChoice} from './natural-crest';
import {createWavePoolStage} from './wave-pool-stage';
import {createPoolClapSpray} from './pool-clap-spray';
import {createPoolWedgeCrumble} from './pool-wedge-crumble';
import {freeSurfHeight} from './free-surf-height';
import {computeNormalsInto,computeVertexNormalsFast} from './fast-normals';
import {byId,setData,setText} from './dom-writes';
import {setEffectLight,breakLight} from './effect-light';
import {AIR_PUNCH_DEGREES,airHaze,airPunch,createCameraLift} from './air-drama';
import {NORMAL_AIR_SLIPSTREAM_LAUNCH} from './surf-super-air-slipstream';
import {RIDE_PACE,RIDE_SPEEDS,setRidePace,setRideSpeed} from './ride-pace';
import {cameraShake,impactShakeScale} from './camera-shake';
import {createSwellClock,nextSetWaveEta,swellTrain,swellTrainFrame,takeoffStuffed,type SwellTrainFrame,STUFFED_TAKEOFF_HOLD} from './ocean-swell-train';
import {createAFrameMirror,stepShoulderChoice,shoulderChoiceOpen,paddleNoseSwitchesShoulder,mirroredPaddleHeading,SHOULDER_DROP_SWITCH_SECONDS} from './a-frame-mirror';
import {readNatureMode,saveNatureMode} from './nature-mode';
import {createNatureSoundscape} from './nature-soundscape';
import {createRideWaterSound,rideWaterLevel} from './ride-water-sound';
import {createNatureGulls} from './nature-gulls';
import {createBarrelMist} from './barrel-mist';
import {COAST_PARALLAX,coastParallax} from './coast-parallax';
import {PovCameraRig,POV_CAMERA,POV_LABEL,POV_NEAR,POV_WIDE_CAMERA,POV_WIDE_LABEL,isPovCamera,povEyeLine,povLens} from './pov-camera';
import './hud-modern.css'; // modern HUD scheme; must load after every component skin
import {foamAuditOn,setFoamAudit} from './wave-body-foam';

const routeQuery=new URLSearchParams(location.search);
// (?thin=0: every far tree drawn, distance-thinning.ts; to compare.)
if(routeQuery.get('thin')==='0')DISTANCE_THINNING.enabled=false;
/** The explosion behind the curl (?explosion=a|b): A, the whitewater pool's spray and billows; B, the impact wall
 * (impact-wall.ts), Beran's by default (the user kept A as an option, Oct 2026). */
const explosionChoice=routeQuery.get('explosion');
// Tight riding pace (classic-surf-game-style cadence) unless ?pace=classic.
setRidePace(routeQuery.get('pace')==='classic'?'classic':'tight');
// RIDER SPEED (pause menu; ?speed=95 for 95%): the rider's cruise on the wave, saved. 90% by default (the player, Oct 14:
// "it feels a tad too fast", then "90% feels better, make it the default").
const RIDER_SPEED_STORAGE='breakwater.riderSpeed',RIDER_SPEED_DEFAULT=.9;
setRideSpeed((()=>{const q=Number(routeQuery.get('speed'));if(q>0)return q/100;try{const v=Number(localStorage.getItem(RIDER_SPEED_STORAGE));if(v>0)return v;}catch{}return RIDER_SPEED_DEFAULT;})());
const requestedMode=routeQuery.get('mode');
// What each wave did, for the Goal Tape (ride-log.ts): begun once a wave is being ridden, finished with the wave.
const rideLog=createRideLog(),rideLogStep:RideStep={x:0,speed:0,riding:false};let rideLogPending=false,rideLogSectionX=NaN,lastRideSummary:RideSummary|undefined;
const hiddenInspection=import.meta.env.DEV&&routeQuery.get('inspect')==='hidden';
let hiddenInspectionPending=hiddenInspection;
const bottomTurnInspection=import.meta.env.DEV&&routeQuery.get('inspect')==='bottom-turn';
let bottomTurnInspectionPending=bottomTurnInspection;
const takeoffInspection=import.meta.env.DEV&&routeQuery.get('inspect')==='takeoff';
let takeoffInspectionPending=takeoffInspection;
const gameMode=requestedMode==='freesurf'?'freesurf':requestedMode==='tour'?'tour':'debug';
const isFreeSurf=gameMode==='freesurf',isTourMode=gameMode==='tour',minimalGameMode=isFreeSurf||isTourMode;
// (The pool is a Free Surf venue, and the GROM tour's last event: its heats are pool runs, surf-heat.ts POOL_RUNS.)
const isWavePool=(isFreeSurf||isTourMode)&&routeQuery.get('venue')==='wave-pool';
// The World Tour career (career-ladder.ts): a Free Surf session at a venue on the ladder carries that venue's Goal Tape
// (?tape=, the same venue as the stage's break or pool); the tier's air assists are forced on as the GROM and RIPPER
// tiers' forgiving window.
// A QS or CT heat (the tour's draw on the ladder's 'qs' and 'ct' circuits) carries its venue's tape for that tier: its
// waves, its result and its event's place count.
const ladderHeatTier=isTourMode&&(routeQuery.get('circuit')==='qs'||routeQuery.get('circuit')==='ct')?routeQuery.get('circuit') as 'qs'|'ct':undefined;
const ladderVenue:LadderVenue|undefined=(()=>{
 if(ladderHeatTier){const b=routeQuery.get('break');return b&&tapeFor(b as LadderVenue,ladderHeatTier).length?b as LadderVenue:undefined;}
 const v=routeQuery.get('tape');return isFreeSurf&&v&&(v==='wave-pool'?isWavePool:v===routeQuery.get('break'))&&venueTier(v as LadderVenue)?v as LadderVenue:undefined;})();
/** The tier this session's tape is: the heat's circuit, or a free session's venue's own tier. */
const ladderTier=ladderVenue?ladderHeatTier??venueTier(ladderVenue):undefined;
const ladderAssists=ladderTier?TIERS[ladderTier].assists:isTourMode&&routeQuery.get('circuit')==='grom'?TIERS.grom.assists:undefined;
// From the QS on, a heavy wipeout is a hold-down you breathe through (surf-wipeout.ts), as the career teaches it there.
const ladderBreathing=ladderTier==='qs'||ladderTier==='ct';
// Wave of the Day (wave-of-the-day.ts): ?wotd=<day> at that day's break plays the day's one wave, on its forecast, every
// time; the judges' best of the day is kept. (Its scores always show.)
const wotd=isFreeSurf&&!ladderVenue&&!isWavePool?wotdFromQuery(routeQuery.get('wotd'),routeQuery.get('break')):undefined;
const routeCircuit:CareerCircuit=(()=>{const c=routeQuery.get('circuit');return isCareerCircuit(c)?c:'tour';})();
const v4Requested=minimalGameMode||routeQuery.get('graphics')==='4'||routeQuery.get('surfer')==='authored';
document.querySelector('#app')!.innerHTML=`<div id="viewport"></div><header><small>SURF RESEARCH / 001</small><h1>PUNX Pro Surfing</h1><p>Wave laboratory · shape before spectacle</p></header><aside><div class="badge">PROCEDURAL PROTOTYPE</div><h2>A peeling right</h2><p class="muted">Tune the face and throwing lip. The orange figure is a 1.8 m scale reference, not a simulated surfer.</p><div id="sliders"></div><label>Surface<select id="surface"><option value="water">Water</option><option value="clay">Plain shading</option><option value="wire">Wireframe</option></select></label><label>Camera<select id="camera"><option value="overview">Overview</option><option value="beach">Beach</option><option value="section">Along the barrel</option><option value="above">Above</option></select></label><label>Playback<select id="rate"><option value="1">Normal</option><option value="0.25">Quarter speed</option></select></label><div class="buttons"><button id="pause">Pause</button><button id="reset">Reset</button></div><details><summary>What this model does</summary><p>Art-directed cross-sections form the face, lip and back of the wave. A breaking region travels along the crest and collapses behind it. This is not fluid simulation. Spray and foam are illustrative. Sky and reflections are procedural, not photographic.</p></details></aside><footer><div>Drag to orbit · scroll to zoom</div><div id="status" role="status"></div><div>Space: pause · R: reset</div></footer>`;
let enhancedLighting=routeQuery.get('look')==='r186';
const breakQuery=routeQuery;
const initialBreak=breakQuery.get('break');
const baseSettings=v4Requested||isBreakId(initialBreak)?ridingDefaults:defaults;
const readShapeControl=(key:string)=>{const raw=routeQuery.get(key),value=Number(raw);return raw!==null&&raw.trim()!==''&&Number.isFinite(value)?Math.max(0,Math.min(1,value)):undefined;};
// (A gate contest's heats on the career ladder run at its tier's swell too: the GROM COMP's small waves.)
const initialSettings:WaveSettings={...(isFreeSurf||hiddenInspection||isTourMode&&(routeCircuit==='grom'||routeCircuit==='qs'||routeCircuit==='ct')?{...baseSettings,height:freeSurfHeight(routeQuery.get('height'))}:baseSettings),barrelRoundness:readShapeControl('barrelRoundness'),wallVariance:readShapeControl('wallVariance'),
 // (ROUND TUBE, round-tube.ts: the A/B prototype of the round O tube and thick lip, ARCADE with a cobalt body and flow
 // streaks painted on, REAL in the water's own colour; the link's barrel=, else the pause menu's Round Barrel.)
 roundTube:roundBarrelChoice(routeQuery,localStorage)!=='off'||undefined,
 // (NATURAL CREST, wave.ts: the link's crest=natural, remembered; crest=off turns it off.)
 naturalCrest:naturalCrestChoice(routeQuery,localStorage)||undefined};
const settings:WaveSettings={...initialSettings};
if(wotd)settings.height=wotd.height;
// The wave pool's wave: its wedge comes in on every wave, the same place down the pool (wave-pool-wedge.ts).
if(isWavePool)settings.pool=true;
let roundBarrel:RoundBarrel=roundBarrelChoice(routeQuery,localStorage);
setRoundTubeCompiled(roundBarrel==='arcade');
// A break's own wave travel speed (break-pacing.ts BreakPacing.travel: Beran's 5 m sets come in faster), set as its
// wave loads; leaving it for a break without one goes back to the riding default.
let breakTravelSet=false;
function applyBreakTravel(){
 const travel=breakTravel(settings.profile?.id);
 if(travel!==undefined){settings.waveSpeed=travel;breakTravelSet=true;}
 else if(breakTravelSet){settings.waveSpeed=ridingDefaults.waveSpeed;breakTravelSet=false;}
}
let sessionSetup=readSessionSetup(),sessionWaveIndex=0;
// Free Surf's board select (free-surf-board-modal.ts) sends its board in the stage URL: it rides it, and the session
// desk shows it.
// Only the boards the player has (board-unlocks.ts: the shortboard, others earned; all on the dev server): a locked one,
// asked for or saved before the locks, falls back to the shortboard.
const boardsOpen=unlockedBoards((()=>{try{return localStorage;}catch{return undefined;}})(),boardsDevOpen(routeQuery));
{const board=isFreeSurf?freeSurfBoardFromQuery(routeQuery):undefined;if(board&&boardsOpen.has(board)){sessionSetup={...sessionSetup,board};saveSessionSetup(sessionSetup);}
 if(!boardsOpen.has(sessionSetup.board))sessionSetup={...sessionSetup,board:'shortboard'};}
// A location still locked (ownership.ts) is not Free Surf's to load in a player's build, the Wave of the Day's included:
// back to its map. The PRO TOUR's sessions and heats play wherever they are held, and a dev build loads any ?break= address.
{const at=isWavePool?'wave-pool':routeQuery.get('break'),owned=!at||ownedBreaks((()=>{try{return localStorage;}catch{return undefined;}})()).has(at as LadderVenue);
 if(!stageBreakAllowed({dev:import.meta.env.DEV,freeSurf:isFreeSurf,tourSession:!!ladderVenue,owned}))location.replace('/?screen=freesurf');}
// Unlocks earned in the surf are celebrated on the game screen the moment they are earned (unlock-celebration.ts): a
// banner over the ride, and the full popup on the next menu. (Dev: ?celebrate=break:pipeline shows the banner.)
// (Not while the stage is still held behind the menu, stage-preload.ts.)
if(minimalGameMode)watchUnlocks((()=>{try{return localStorage;}catch{return undefined;}})(),{paused:()=>stage.held});
if(import.meta.env.DEV){const shown=(routeQuery.get('celebrate')??'').split(',').filter(isOwnItem);if(shown.length)window.setTimeout(()=>showUnlockBanner(shown),2500);}
// A board lent for a career venue (the QS's big-wave days on a gun) is ridden whatever has been earned, and not kept.
{const loan=ladderVenue&&ladderTier&&TIERS[ladderTier].loans?.[ladderVenue];if(loan)sessionSetup={...sessionSetup,board:loan};}
let crowdWarning='',stylePunch=0;
let studioWorld:{settings:WaveSettings;handedness:number;outfit:SurferOutfit;weather:WeatherSelection;sky?:[number,number,number,number];sun?:number;flex?:import('./surf-quiver').BoardFlexInput;lipHit?:import('./surf-aerial').AerialState['lipCrossing']}|undefined;
let sessionDesk:ReturnType<typeof createSessionDesk>|undefined,studio:ReturnType<typeof createReplayStudio>|undefined;
let studioMusicActive=false,deskWasPaused=false,deskFromPause=false,sessionTapeClock=0,sessionTapeStamp=-Infinity,noticeUntil=0,lastJudging='Complete a wave to see your judging breakdown.',lastHeatEvidence='',lastComboHighlight=0,lastFailHighlight='';
const communityOutbox=createCommunityOutbox((()=>{try{return localStorage;}catch{return undefined;}})());let communityRetryAt=0,communityLastError='';
async function flushCommunity(){if(!sessionDesk?.client.hasSession)return;try{await communityOutbox.flush(async item=>{if(item.kind==='tube')await sessionDesk!.client.postTube(item.payload);else{const result=await sessionDesk!.client.submitHeat(item.heatId,item.payload);if(sessionDesk?.heat?.id===result.id)sessionDesk.updateHeat(result);}});communityLastError='';}catch(e){const message=e instanceof Error?e.message:String(e);if(message!==communityLastError){communityLastError=message;sessionNotice(`Score saved on device; waiting to send. ${message}`);}}}
let asyncWaveNumber=0,forecastSnapshot:CommunityForecast|undefined;
const expansionNotice=document.createElement('div');expansionNotice.className='session-toast';expansionNotice.setAttribute('role','status');document.body.append(expansionNotice);
const lineupNotice=document.createElement('div');lineupNotice.className='session-lineup';document.body.append(lineupNotice);
function sessionNotice(message:string){expansionNotice.textContent=message;noticeUntil=performance.now()+4200;}
/** The surfer's kit (surfer-lab.ts setKit: his tee's navy, and the board's finish): the colours he has always worn
 * (the navy as cloth: a dye that leaves the fibres some colour, surfer-fabric.ts; it was 0x182d36). */
const SURFER_KIT={color:0x344a59,board:0xf6efdc} as const;
// Dev: the rider dressed as a generated NPC (npc.ts), to look at them: ?npc=<seed> on a stage address, or the console's
// __punxNpc(seed) while playing (no seed: back to the picked surfer); __punxNpc.field(n) lists a field of n.
let npcPreview:Npc|undefined=import.meta.env.DEV&&routeQuery.get('npc')?createNpc(Number(routeQuery.get('npc'))>>>0):undefined;
if(import.meta.env.DEV)(window as Window&{__punxNpc?:unknown}).__punxNpc=Object.assign((seed?:number)=>{npcPreview=seed===undefined?undefined:createNpc(seed>>>0);if(npcPreview){surferLab.setLook(npcPreview.look);surferLab.setKit(npcPreview.kit.tee,npcPreview.kit.board);}else{surferLab.setSurfer(riderId);surferLab.setKit(SURFER_KIT.color,SURFER_KIT.board);}return npcPreview??null;},{field:(n=8,seed=1)=>createNpcs(n,seed),portrait:(seed=1)=>npcPortrait(createNpc(seed>>>0))});
function eligibleSession(){return !!surfMotion&&!tubePractice&&!carvingTest&&!superAirDemo&&!hiddenReplay&&(!surfMotion.takeoff||surfMotion.takeoff.phase==='riding');}
function settleAsyncWave(score=0,tube=0){
 if(!communityOutbox.attempt)return;try{communityOutbox.settleAttempt(score,tube);void flushCommunity();}catch(e){sessionNotice(String(e));}
}
function recordFinishedWave(result:ReturnType<typeof finishSummary>){
 const valid=eligibleSession();const moves=surfScoring.completed;const tube=Math.max(0,...moves.filter(m=>m.kind==='barrel').map(m=>m.duration));
 scoringRecords.record(moves,result.total,valid&&isFreeSurf);
 const c=result.judging.criteria;lastJudging=`${result.judging.score.toFixed(2)} / 10. `+(c?`Commitment & risk ${Math.round(c.commitment*100)} · difficulty ${Math.round(c.difficulty*100)} · execution ${Math.round((c.execution??0)*100)} · variety ${Math.round(c.variety*100)} · combination ${Math.round(c.combination*100)} · speed, power & flow ${Math.round(c.speedPowerFlow*100)}${result.judging.errors?` · ${result.judging.errors} error${result.judging.errors>1?'s':''}`:''}. The best move counts in full; repeats add little; arcade points and bonuses do not buy judge marks.`:'No banked maneuvers.');
 if(!competitionActive)recentWavesHud.record(result.judging.score);
 if(import.meta.env.DEV)void fetch('/__judge-log',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mode:competitionActive?'heat':'free',breakId:settings.profile?.id,height:settings.height,score:result.judging.score,errors:result.judging.errors,criteria:result.judging.criteria,moves:result.judging.moves,ride:surfScoring.judged.map(m=>({name:m.name,status:m.status,maneuver:m.maneuver,timing:m.timing,quality:m.quality,commitment:m.factors?.commitment,flow:m.factors?.speedPowerFlow,landingAngle:m.landingAngle,airHeight:m.airHeight,duration:m.duration,depth:m.depth,at:m.at}))})}).catch(()=>{});
 // An attempted heat wave still consumes an attempt when the takeoff fails.
 settleAsyncWave(valid?result.judging.score:0,valid?tube:0);
 if(ladderVenue)recordTapeWave(result.judging,valid);
 if(wotd&&valid&&!competitionActive)recordDayWave(result.judging.score,result.total);
 if(showdown)settleShowdown();
 if(valid)rewardFollowers(waveFollowers(result.judging.score,ladderTier??'free'));
}

if(isBreakId(initialBreak))settings.profile=createBreakProfile(initialBreak,Number(breakQuery.get('seed')??1),breakQuery.has('rideLength')?Number(breakQuery.get('rideLength')):undefined,initialBreak==='cloudbreak'&&settings.height<SECOND_REEF_HEIGHT?0:Number(breakQuery.get('start')??0)/100);
const labPanel=document.querySelector('aside')!;
labPanel.id='lab-panel';
const labToggle=document.createElement('button');labToggle.id='lab-panel-toggle';labToggle.type='button';
labToggle.setAttribute('aria-controls','lab-panel');labToggle.setAttribute('aria-expanded','true');labToggle.textContent='Hide panel';
labToggle.addEventListener('click',()=>{
 const hidden=document.body.classList.toggle('lab-panel-hidden');labPanel.hidden=hidden;
 labToggle.textContent=hidden?'Show panel':'Hide panel';labToggle.setAttribute('aria-expanded',String(!hidden));
 camera.clearViewOffset();updateSurfCamera(0,true);
});
document.querySelector('#app')!.append(labToggle);
if(minimalGameMode){labPanel.hidden=true;labToggle.hidden=true;document.body.dataset.gameMode=gameMode;document.body.classList.add('lab-panel-hidden');document.querySelectorAll<HTMLElement>('#app > header, #app > footer').forEach(el=>el.hidden=true);}
const actionAudio=createSurfActionAudio(crypto.getRandomValues(new Uint32Array(1))[0]);
const superAirApproachCue=createSuperAirApproachCue();
// The commentator calls each section forming at random ahead of the rider (section-callouts.ts).
const sectionCaller=createSectionCaller();
const rideFinish=createRideFinish();
const waveCloseout=createWaveCloseout();
/** A wipeout's page wipe to the next wave (wave-closeout.ts wipe; eraser-wipe.ts): its last frame held as a still
 * (grabbed straight after the next render: wipeHoldPending), then rubbed away once the next wave is in. The ticket
 * drops an erase meant for a closeout that has gone. */
const eraserWipe=createEraserWipe();let wipeHoldPending=false,wipeTicket=0;
// After a Super Wedge splashdown the runout glides on across the flat water past the Rock (super-wedge.ts): its direction and speed.
let closeoutGlide:{dir:THREE.Vector3;speed:number}|undefined;
const closeoutStart=new THREE.Vector3(),closeoutPosition=new THREE.Vector3(),closeoutCamera=new THREE.Vector3(),closeoutTarget=new THREE.Vector3(),closeoutDelta=new THREE.Vector3(),closeoutSurfaceOffset=new THREE.Vector3();
let closeoutHeading=0,closeoutSpeed=0,closeoutU=.18,swappingCloseout=false,nextWavePaddleLead=0,inspectCloseoutAt=0,inspectNextEntry=false;
/** The wave the rider rides out after the ride ends: the one they were on (Pipeline's double-up past its split, wave-fork.ts), not always the break's. */
let closeoutWave:WaveSettings|undefined;
/** Ridden in to the beach, where the fins stopped the board: the board's spot, the water and sand heights, its heading,
 * the beach's slope under him (rad, rising ahead), the closeout age it stopped at, and the age he hit the sand at
 * (beach-faceplant.ts). */
let finStop:{at:THREE.Vector3;y:number;rest:number;sand:number;slope:number;heading:number;speed:number;age:number;landed?:number}|undefined;
/** Ended within reach of the sand: he rides on in at his own pace (beach-faceplant.ts SHORE_RUN), from this closeout age.
 * `reef`: Teahupoʻo's wave over in its end bowl, on in onto the dry reef inside it (teahupoo-dry-reef.ts). */
let shoreRun:{age:number;reef?:boolean}|undefined;
/** Pulling off over the back as the wave ends (pull-off.ts): its ✕ taps and prompt, his pace down the line, a pull-out
 * of the tube to begin the frame after it's banked (once the scoring has it), and the pull-off under way. */
const pullOffTaps=createPullOffTaps(),pullOffHud=createPullOffHud();
let pullOffPace=0,pullOffLast:{x:number;t:number}|undefined,pullOffNext=false,pullOff:PullOffStart|undefined;
/** What the ride-in camera follows: the board, or his body as he's thrown on over its nose (finStop). */
const closeoutFocus=new THREE.Vector3();
const recentWavesHud=createRecentWavesHud();
const previousWaveHud=createPreviousWaveHud({announce:score=>{void finishHud.audio.playWaveScore(score);},silence:()=>finishHud.audio.stopWaveScore()});
const careerQuery=new URLSearchParams(location.search),careerEventId=careerQuery.get('eventId')??undefined,careerMatchId=careerQuery.get('matchId')??undefined;
const careerSurferParam=careerQuery.get('surferId'),careerSurfer=isSurferId(careerSurferParam)?careerSurferParam:readSelectedSurfer();
const careerStorage:CareerStorage|undefined=(()=>{try{return localStorage;}catch{return undefined;}})();
// AIR SPEED (air-speed.ts): a career session flies its tier's; Free Surf the player's pause-menu choice (saved), else his
// surfer's career tier; anything else his surfer's tier. Shown at all times on the hangtime badge by the ride score.
const freeSurfAirSpeedChoice=isFreeSurf&&!ladderVenue;
// SCORES (free-surf-scores.ts): Free Surf may turn them off, wave after wave with nothing counting on screen.
let freeSurfScores=freeSurfAirSpeedChoice?readFreeSurfScores(careerStorage):true;
applyFreeSurfScores(freeSurfScores||!!wotd);
// The judges' notes (judges-note.ts): on until switched off in the pause menu; Free Surf's waits for the paddle back out.
let judgesNotes=readJudgesNotes(careerStorage),paddleNote:string|undefined;
let airSpeed=(()=>{
 if(ladderTier)return AIR_SPEED_BY_TIER[ladderTier];
 if(freeSurfAirSpeedChoice)try{const v=Number(localStorage.getItem(FREE_SURF_AIR_SPEED_STORAGE));if(v>0)return nearestAirSpeed(v);}catch{/* no storage */}
 return AIR_SPEED_BY_TIER[currentTier(readLadder(careerStorage,careerSurfer))];
})();
setAirMoveTimeScale(airSpeed);
// SUPER AIR heights (surf-super-air.ts SUPER_AIR_GRADES) go with the same level: a grom's and a ripper's 1.5x an ordinary
// air, a QS's 1.75x, a CT's 2x. The old rocket ('pro', for an unlock to come with stat points and skills) on ?superair=pro.
const superAirPro=new URLSearchParams(location.search).get('superair')==='pro';
const applySuperAirGrade=(scale:number)=>setSuperAirGrade(superAirPro?'pro':airSpeedTier(scale));
applySuperAirGrade(airSpeed);
const tourStorage=careerStorage;
let ladder=ladderVenue?readLadder(careerStorage,careerSurfer):undefined;
const careerTape=ladderVenue?createCareerTapeHud():undefined,goalCue=createAssignedCues();
const ladderVenueName=ladderVenue==='wave-pool'?'WAVE POOL':ladderVenue?BREAK_NAMES[ladderVenue].split(' · ')[0].toUpperCase():'';
function paintTape(){if(careerTape&&ladder&&ladderVenue)careerTape.render(ladderVenueName,tapeFor(ladderVenue,ladderTier),ladder.goals,!!ladderHeatTier);}
paintTape();
// The RIPPER FINAL (career-ladder.ts, a 'showdown' gate, ?showdown=ripper): its waves at the venue, scored as a heat
// (best two), to beat the best local's total. A wave counts once it's being ridden (a skipped one is spent); the total
// that passes the mark wins the tier and its board; the last wave without it loses. Either way, back to WORLD TOUR.
// (Shelved Nov 24 2026 with the RIPPER tier: every tour stop is a contest event now. Kept in the code, never entered.)
const showdown=undefined as undefined|{tier:'qs';label:string;limit:number;venue:LadderVenue|'';name:string;mark:number;waves:number;over:boolean};
const ladderHubUrl=()=>`/?screen=tour&surferId=${careerSurfer}`;
// The tour's own WSL board (surf-heat-hud.ts) over a World Tour session (user, Oct 2026: "Always display scoring system
// the same way we designed it in tour mode"): this session's waves, best two counting, against the venue's local and
// their morning (or the best local's in the showdown), with P on you; the clock's place says the showdown's waves or
// the tape's goals. (A board, not a timed heat: the local's surfer id is only a slot, the board reads the name.)
const careerBoard=ladderVenue&&isFreeSurf?(()=>{
 const local=showdown?showdown.venue||undefined:LOCALS[ladderVenue]?ladderVenue:undefined;
 const board=newSurfHeat(settings.profile?.id??'jbay',1,1,careerSurfer);
 board.entrants=[board.entrants[0],...(local?[{...board.entrants[1],name:LOCALS[local]!.name,waves:localWaves(local).map((w,i)=>({...w,id:`${local}-local-${i+1}`,number:i+1}))}]:[])];
 board.priority=createHeatPriority(['player']);
 return board;
})():undefined;
const careerBoardView={clock:'',status:''};
const boardTotal=()=>bestTwo(careerBoard?.entrants[0].waves.map(w=>w.score)??[]);
function paintBoard(){
 if(!careerBoard)return;
 if(showdown){careerBoardView.clock=`${Math.min(showdown.waves,showdown.limit)}/${showdown.limit}`;const left=Math.max(0,showdown.limit-showdown.waves);careerBoardView.status=showdown.over?'':left?`${left} wave${left>1?'s':''} left`:'Last wave';}
 else if(ladder&&ladderVenue){const tape=tapeFor(ladderVenue,ladderTier);careerBoardView.clock=`${tape.filter(g=>ladder!.goals[g.id]?.done).length}/${tape.length}`;careerBoardView.status='';}
}
paintBoard();
function endShowdown(won:boolean){
 if(!showdown||showdown.over)return;showdown.over=true;const total=boardTotal();
 if(won&&ladder){const result=winTierGate(ladder,showdown.tier);if(result.reward){ladder=result.ladder;writeLadder(careerStorage,ladder);unlockBoard(careerStorage,result.reward);}
  careerTape?.announce(`${showdown.label} WON`,`THE ${QUIVER[TIERS[showdown.tier].reward].name.split(' ')[0].toUpperCase()} IS YOURS`,`${total.toFixed(2)} BEAT ${showdown.name.toUpperCase()}'S ${showdown.mark.toFixed(2)}`);
  try{goalCue.setMuted(localStorage.getItem('breakwater-versus-muted')==='true');}catch{}goalCue.play('career:tier-won');rewardFollowers(FOLLOWER_GAINS.tier[showdown.tier],`${showdown.label} WON`);}
 else careerTape?.announce(showdown.label,'NOT THIS TIME',`YOUR ${total.toFixed(2)} · ${showdown.name.toUpperCase()}'S ${showdown.mark.toFixed(2)}`);
 // (Lost: its waves are gone, so a HUEY or game over, hueys.ts. Won: back to the PRO TOUR.)
 paintBoard();if(won)setTimeout(()=>{location.href=ladderHubUrl();},6500);else setTimeout(()=>hueyStageFailed(),3200);
}
/** A showdown wave finished: the board's total against the mark. */
function settleShowdown(){
 if(!showdown||showdown.over||!showdown.waves)return;
 if(Math.round(boardTotal()*100)>Math.round(showdown.mark*100))endShowdown(true);else if(showdown.waves>=showdown.limit)endShowdown(false);
 paintBoard();
}
/** A finished wave in a World Tour session: onto the board, then the Goal Tape's goals it made, called out and saved. */
function recordTapeWave(judging:import('./surf-wave-judging').JudgedWave,valid:boolean){
 const summary=rideLog.finish(judging.score,surfMotion?.reason||undefined,surferLab.wipeout.severity,surferLab.wipeout.breathProgress);lastRideSummary=summary;
 // C-O-M-B-O on this wave alone: all five once taken; whatever it held, unless it ended in a wipeout.
 if(summary)summary.letters=comboLetters.complete?5:summary.end==='wipeout'?0:comboLetters.count;
 // (Only the venue the tape is for: a pause-menu change of location surfs on without it.)
 // Dev: each Goal Tape wave on file (debug/judging, kind 'tape'): which way it went, how far, how it ended and whether it
 // counted, to answer "I rode it and the goal did not tick" from what was logged.
 const tapeLog=(counted:boolean)=>{if(import.meta.env.DEV&&summary&&ladderVenue){const body=JSON.stringify({kind:'tape',at:new Date().toISOString(),venue:ladderVenue,counted,valid,side:summary.side,distance:Math.round(summary.distance),end:summary.end,tubes:summary.tubes.map(t=>Math.round(t.time*10)/10),moves:summary.moves.length,sectionChain:summary.sectionChain,letters:summary.letters,wavesUsed:hueyStage?.used,hueys:hueysHeld,goals:ladder?.goals});
  // (A moment after the judges' log of the same wave: written in the same millisecond the two shared a file name.)
  window.setTimeout(()=>void fetch('/__judge-log',{method:'POST',headers:{'content-type':'application/json'},body}).catch(()=>{}),400);}};
 if(!summary||!valid||!ladder||!ladderVenue||summary.breakId!==ladderVenue){tapeLog(false);return;}
 if(careerBoard){const waves=careerBoard.entrants[0].waves;waves.push({...judging,id:summary.id,number:waves.length+1});summary.heatTotal=boardTotal();}
 else if(competitionActive){summary.inHeat=true;summary.heatTotal=heatStandings(heat).standings.find(e=>e.id==='player')?.total;}
 // A heavy hold-down breathed through, then this wave: the QS's hold-down goal reads the pair.
 summary.afterHoldDown=heldDownLast;heldDownLast=!!summary.wipeout&&summary.wipeout.severity>.55&&summary.wipeout.breath>=.5;
 // (A heat's round, for a final's goals; Waimea's Eddie on a day it goes.)
 if(competitionActive&&requestedTourDraw&&requestedTourDraw.match.round>=0)summary.round=requestedTourDraw.match.round as 0|1|2;
 summary.eddie=ladderVenue==='waimea'&&routeQuery.get('eddie')==='1'&&eddieDay();
 tapeResult(recordLadderRide(ladder,ladderVenue,summary,ladderTier));tapeLog(true);
}
let heldDownLast=false,heatBehindLate='';
/** A QS heat's result on its venue's tape, once it ends: won, scoring waves, the margin, and a comeback (behind with a
 * minute or less to go, tracked each second of the heat, and won). */
function recordTapeHeat(){
 if(!ladder||!ladderVenue||!heat.finished)return;
 const st=heatStandings(heat).standings,me=st.find(e=>e.id==='player');if(!me)return;
 const rival=Math.max(0,...st.filter(e=>e.id!=='player').map(e=>e.total)),won=me.total>rival;
 tapeResult(recordLadderHeat(ladder,ladderVenue,{id:`${heat.breakId}:${heat.seed}`,won,scoringWaves:me.waves.filter(w=>w.score>0).length,total:me.total,margin:Math.round((me.total-rival)*100)/100,comeback:won&&heatBehindLate===String(heat.seed)},ladderTier));
}
/** A CT event complete: the player's place there, for its podium and win. */
function recordTapeEvent(){
 if(!ladder||!ladderVenue||!careerEventId)return;
 const event=readCareer(tourStorage,careerSurfer,routeCircuit).career.events.find(e=>e.id===careerEventId),place=event?.complete?eventPlacings(event)[careerSurfer]:undefined;
 if(event&&place)tapeResult(recordLadderEvent(ladder,ladderVenue,{id:event.id,place},ladderTier));
}
/** Goals moved on the tape: saved, the tape and board repainted, and any made called out. */
/** Mid-wave, a few times a second: the goals the ride so far has made for certain, so the bar shows the next one. */
let tapeLiveAt=0,tapeLiveIds='';
/** The goal-made sound, with its banner (mid-wave, or at the wave's end for a goal only then certain). */
function goalSound(){try{goalCue.setMuted(localStorage.getItem('breakwater-versus-muted')==='true');}catch{}goalCue.play('career:goal-complete');}
function tapeLive(now:number){
 if(!careerTape||!ladder||!ladderVenue||now<tapeLiveAt)return;tapeLiveAt=now+250;
 const peek=rideLog.peek();let made:string[]=[];
 if(peek&&peek.breakId===ladderVenue){peek.letters=comboLetters.complete?5:0;made=recordLadderRide(ladder,ladderVenue,peek,ladderTier).completed.map(g=>g.id);}
 const ids=made.join('|');if(ids!==tapeLiveIds){tapeLiveIds=ids;if(careerTape.madeOnWave(new Set(made))>0)goalSound();}
}
function tapeResult(result:{ladder:NonNullable<typeof ladder>;completed:import('./career-ladder').TapeGoal[]}){
 if(!ladderVenue||result.ladder===ladder)return;
 const warmedUp=!!ladder&&warmUp(ladder,ladderVenue).ready;
 ladder=result.ladder;writeLadder(careerStorage,ladder);paintTape();paintBoard();
 if(result.completed.length)hueyGoalMade();
 // The stop's warm-up is done (career-ladder.ts warmUp): its event is open, entered from the PRO TOUR.
 if(isFreeSurf&&!warmedUp&&warmUp(ladder,ladderVenue).ready)careerTape?.announce('WARM-UP DONE',`${ladderVenueName} EVENT UNLOCKED`,'ENTER IT FROM THE PRO TOUR');
 if(result.completed.length){const tape=tapeFor(ladderVenue,ladderTier);if(careerTape!.complete(result.completed,`${ladderVenueName} · ${tape.filter(g=>ladder!.goals[g.id]?.done).length} / ${tape.length}`)>0)goalSound();rewardFollowers(result.completed.length*FOLLOWER_GAINS.goal[ladderTier??'grom'],result.completed.length>1?`${result.completed.length} GOALS MADE`:'GOAL MADE');}
}
const careerHubUrl=()=>`/?screen=tour&surferId=${careerSurfer}&circuit=${routeCircuit}`;
// A lost heat left with its continue unanswered (huey-heat.ts) stands as lost before the draw is read.
settleLostHeat(tourStorage);
function currentDraw(){const {career,status}=readCareer(tourStorage,careerSurfer,routeCircuit);const event=career.events.find(e=>e.id===careerEventId),match=event&&nextPlayerMatch(event,careerSurfer);return status==='ready'&&event&&match&&match.id===careerMatchId?{event,match}:undefined;}
const requestedTourDraw=isTourMode&&careerEventId?currentDraw():undefined;
// (A pool event is surfed in the pool, and only there: the stage and the draw must agree.)
const invalidTourRoute=isTourMode&&(!careerEventId||!requestedTourDraw||(requestedTourDraw.event.breakId==='wave-pool')!==isWavePool);
if(isTourMode&&requestedTourDraw&&requestedTourDraw.event.breakId!=='wave-pool'){settings.profile=createBreakProfile(requestedTourDraw.event.breakId,requestedTourDraw.event.seed,undefined,0);}
if(isFreeSurf&&!isWavePool&&!settings.profile){
 const freeSurfBreak=isBreakId(initialBreak)?initialBreak:'snapper';
 settings.profile=createBreakProfile(freeSurfBreak,Number(breakQuery.get('seed')??1),breakQuery.has('rideLength')?Number(breakQuery.get('rideLength')):undefined,Number(breakQuery.get('start')??0)/100);
}
applyBreakTravel();
let careerEntryPending=!!careerEventId&&!isFreeSurf&&!invalidTourRoute;
// After a World Tour heat's result: the live rankings, then on to the tour hub.
const careerDrawUrl=()=>isTourMode?routeCircuit==='grom'||routeCircuit==='qs'?`/?screen=tour&surferId=${careerSurfer}`:`/?screen=rankings&surferId=${careerSurfer}&circuit=${routeCircuit}&after=heat`:`/results/event/?surferId=${heat.entrants[0].surferId}${careerEventId?`&eventId=${careerEventId}`:''}`;
const heatStorageKey='breakwater-competition-heat-v2';
let heat=(()=>{if(isFreeSurf)return null;try{return restoreSurfHeat(sessionStorage.getItem(heatStorageKey));}catch{return null;}})()??newSurfHeat(settings.profile?.id??'jbay',1,crypto.getRandomValues(new Uint32Array(1))[0],careerSurfer);
// Current competition format is head-to-head. Keep the player's saved rides
// and clock when loading an older heat that had more than one rival.
heat.opponents=1;heat.entrants=heat.entrants.slice(0,2);
if(invalidTourRoute)location.replace(careerHubUrl());
let competitionActive=false,competitionWaveId='',judgedRide:ReturnType<typeof finishSummary>|undefined,heatSavedSecond=-1;
let freeSurfStarted=false;
// The heat's score bug along the bottom (heat-bug.ts), in the board's place whenever the board would show.
const heatBug=createHeatBug();
const heatHud=createSurfHeatHud(),heatVersus=createHeatVersus(),playerSelect=createPlayerSelect(),heatVersusGate=createHeatVersusGate();
if(careerBoard){const labels=showdown?['RIPPER','FINAL'] as const:['GOAL','TAPE'] as const;heatHud.setEvent({labels});heatBug.setEvent({labels});}
// HUEYS (hueys.ts; user, Nov 24 2026): the PRO TOUR's continues. A tour stage gives a set of waves to make its goal:
// - a Goal Tape session: HUEYS.waves waves to make a goal on the tape (the NEXT OBJECTIVE or any other); a goal made
//   hands the full set back. A wave is used once it is being ridden.
// - the RIPPER FINAL: its own three waves to beat the local.
// - a heat (the GROM COMP, the QS, the CT): its ten waves and its clock to win it.
// Out of waves without the goal (the heat or the final lost): CONTINUE? spends a HUEY for another go at the same
// stage; giving up, or none in hand, is GAME OVER and back to the PRO TOUR with the three HUEYS restored. Tour only:
// Free Surf, the 2-minute run, the Nominator and the Wave of the Day have none of it.
const hueyKind=showdown?'showdown' as const:ladderVenue&&isFreeSurf?'tape' as const:isTourMode&&!invalidTourRoute?'heat' as const:undefined;
// (Kept with the save, not the tab: closing the game no longer hands a stage's waves back, and the count goes with the
// online save to the player's other device.)
const hueySession=careerStorage;
const hueyStage=hueyKind==='tape'?readHueyStage(hueySession,`tape:${careerSurfer}:${ladderTier}:${ladderVenue}`):undefined;
const hueyHud=hueyKind?createHueyHud('surf'):undefined,hueyScreens=createHueyScreens(),hueyCues=createAssignedCues();
let hueysHeld=readHueys(careerStorage).held,hueyLastWave=false,hueyHeatHeld=false,hueyOnWave=false;
function hueyCue(id:'huey:spent'|'huey:found'|'huey:last-wave'){try{hueyCues.setMuted(localStorage.getItem('breakwater-versus-muted')==='true');}catch{}hueyCues.play(id);}
/** A tape still has a goal a wave can make: the waves are counted only then (a finished tape is surfed freely). */
const hueyTapeOpen=()=>!!ladder&&!!ladderVenue&&tapeFor(ladderVenue,ladderTier).some(g=>!!g.read&&!ladder!.goals[g.id]?.done);
function paintHueys(){
 if(!hueyHud)return;
 if(hueyKind==='tape')hueyHud.set(hueysHeld,hueyStage&&hueyTapeOpen()?{left:wavesLeft(hueyStage),limit:hueyStage.limit,last:hueyLastWave,wave:Math.min(hueyStage.limit,hueyStage.used+(hueyOnWave?0:1))}:undefined);
 else if(hueyKind==='showdown'&&showdown)hueyHud.set(hueysHeld,{left:Math.max(0,showdown.limit-showdown.waves),limit:showdown.limit,last:!showdown.over&&showdown.waves>=showdown.limit,wave:Math.min(showdown.limit,showdown.waves+(hueyOnWave?0:1))});
 else{const used=Math.max(heat.entrants[0].waves.length,heat.priority?.attempts.player??0);hueyHud.set(hueysHeld,{left:Math.max(0,HEAT_WAVE_LIMIT-used),limit:HEAT_WAVE_LIMIT,last:used>=HEAT_WAVE_LIMIT&&!heat.finished,wave:Math.min(HEAT_WAVE_LIMIT,heat.entrants[0].waves.length+1)});}
}
function hueyLastWaveCall(){rideCall.show('LAST WAVE','MAKE IT COUNT','gap');hueyCue('huey:last-wave');}
/** A wave is being ridden at a tour stage: one of the set used; the last is called. */
function hueyWaveRidden(){
 hueyOnWave=true;
 if(showdown){if(!showdown.over&&showdown.waves>=showdown.limit)hueyLastWaveCall();return;}
 if(!hueyStage||!hueyTapeOpen()||!useWave(hueyStage))return;
 writeHueyStage(hueySession,hueyStage);hueyLastWave=wavesLeft(hueyStage)===0;
 if(hueyLastWave)hueyLastWaveCall();
}
/** A goal made on the tape. */
function hueyGoalMade(){/* (No fresh waves for a goal made: the user, Nov 26 2026, the stage's ten are for all of its goals.) */}
/** Before a session's next wave: out of waves, the continue screen comes up instead. */
function hueyGate(){
 if(hueyScreens.open)return true;
 if(hueyKind!=='tape'||!hueyStage||!hueyTapeOpen()||wavesLeft(hueyStage)>0)return false;
 hueyLastWave=false;hueyStageFailed();return true;
}
/** A lost tour heat is held back from the draw (huey-heat.ts) until its continue is answered. */
function hueyHoldsHeat(){
 if(hueyKind!=='heat'||!careerEventId||!careerMatchId||!heatLost(heat,careerSurfer))return false;
 if(!hueyHeatHeld)hueyHeatHeld=holdLostHeat(tourStorage,{heat,eventId:careerEventId,matchId:careerMatchId,circuit:routeCircuit,surferId:careerSurfer});
 return hueyHeatHeld;
}
/** Leaving a finished tour heat: a lost one answers its continue first. */
function leaveFinishedHeat(){if(hueyHeatHeld)hueyStageFailed();else location.href=careerDrawUrl();}
const hueyStageName=()=>hueyKind==='heat'?isWavePool?'WAVE POOL':BREAK_NAMES[heat.breakId].split(' · ')[0].toUpperCase():ladderVenueName;
/** The stage's waves are gone without its goal: CONTINUE? with a HUEY in hand, else GAME OVER. */
function hueyStageFailed(){
 if(hueyScreens.open||!hueyKind)return;
 if(!paused)togglePause();clearRideKeys();
 if(hueysHeld<1){hueyGameOver('out-of-continues');return;}
 const rival=heat.entrants[1]?.name??'',next=ladder&&ladderVenue?nextObjective(tapeFor(ladderVenue,ladderTier),ladder.goals,false):undefined;
 const goal=hueyKind==='heat'?`GOAL · BEAT ${rival}`:showdown?`GOAL · BEAT ${showdown.name}'S ${showdown.mark.toFixed(2)}`:next?`GOAL · ${next.hidden?'FIND THE HIDDEN OBJECTIVE':next.label}`:'GOAL · MAKE A GOAL ON THE TAPE';
 const offer=hueyKind==='heat'?'SURF THE HEAT AGAIN':showdown?`${showdown.limit} MORE WAVES`:`${HUEYS.waves} NEW WAVES · THE GOAL LIST STARTS AGAIN`;
 void continueGameOverAudio.playContinue();
 hueyScreens.showContinue({held:hueysHeld,stage:hueyStageName(),goal,offer:`${offer} · ${hueysHeld-1} LEFT AFTER`,onContinue:hueyContinue,onGiveUp:()=>hueyGameOver('declined-continue')});
}
/** A HUEY spent: the same stage again with a fresh set of waves. */
function hueyContinue(){
 // (A heat is surfed again as a new heat of the same match; if the draw has moved on, the loss stands.)
 if(hueyKind==='heat'&&!resurfLostHeat(tourStorage)){settleLostHeat(tourStorage);location.href=careerDrawUrl();return;}
 const spent=spendHuey(careerStorage);hueysHeld=spent.save.held;
 continueGameOverAudio.stop();hueyCue('huey:spent');hueyHud?.flash('spent');
 if(paused)togglePause();
 if(hueyKind==='heat'){hueyHeatHeld=false;try{sessionStorage.removeItem(heatStorageKey);}catch{/* the finished heat is replaced below */}clearRideFinish();startCompetitionRide(true);return;}
 if(showdown&&careerBoard){showdown.waves=0;showdown.over=false;careerBoard.entrants[0].waves=[];paintBoard();}
 if(hueyStage){refillWaves(hueyStage);writeHueyStage(hueySession,hueyStage);}
 restartTape();
 startFreeSurfRide();
}
/** A new set of waves at a stage: its goal list starts again (career-ladder.ts resetTape). */
function restartTape(){
 if(hueyKind!=='tape'||!ladder||!ladderVenue)return;
 const next=resetTape(ladder,ladderVenue);if(next===ladder)return;
 ladder=next;writeLadder(careerStorage,ladder);tapeLiveIds='';paintTape();paintBoard();
}
/** Game over: the stage is not passed and the HUEYS go back to three. Its goal list starts again with the next set of
 * waves (restartTape); unlocks and results stay. (A heat stands as lost, as any lost heat does.) */
function hueyGameOver(reason:ContinueGameOverReason){
 if(!paused)togglePause();clearRideKeys();
 hueysHeld=restoreHueys(careerStorage).held;
 if(hueyStage){refillWaves(hueyStage);writeHueyStage(hueySession,hueyStage);}
 restartTape();
 if(hueyKind==='heat'){hueyHeatHeld=false;if(settleLostHeat(tourStorage)==='event-complete')recordTapeEvent();}
 void continueGameOverAudio.playGameOver(reason);
 hueyScreens.showGameOver({reason,stage:hueyStageName(),cost:hueyKind==='heat'?`THE HEAT STANDS AS LOST · HUEYS BACK TO ${HUEYS.start}`:showdown?`HUEYS BACK TO ${HUEYS.start} · YOUR UNLOCKS ARE KEPT`:`HUEYS BACK TO ${HUEYS.start} · THE GOAL LIST STARTS AGAIN`,
  onDone:()=>{location.href=hueyKind==='heat'?careerDrawUrl():ladderHubUrl();}});
}
// Dev: ?waves=1 and ?hueys=0 on a tour stage's address set the waves left and the HUEYS in hand, to reach the two
// screens quickly; the console's __punxHueys does the same while playing.
if(import.meta.env.DEV){
 const setHueys=(o:{waves?:number;hueys?:number})=>{
  if(Number.isFinite(o.hueys)){const save=readHueys(careerStorage);save.held=Math.max(0,Math.min(HUEYS.cap,Math.floor(o.hueys!)));writeHueys(careerStorage,save);hueysHeld=save.held;}
  if(Number.isFinite(o.waves)){const left=Math.max(0,Math.floor(o.waves!));
   if(hueyStage){hueyStage.used=Math.max(0,hueyStage.limit-left);writeHueyStage(hueySession,hueyStage);hueyLastWave=false;}
   else if(showdown)showdown.waves=Math.max(0,showdown.limit-left);}
  return hueyState();
 };
 const hueyState=()=>({kind:hueyKind??null,held:hueysHeld,found:readHueys(careerStorage).found,wavesLeft:hueyStage?wavesLeft(hueyStage):showdown?showdown.limit-showdown.waves:hueyKind==='heat'?HEAT_WAVE_LIMIT-heat.entrants[0].waves.length:null,counting:hueyKind==='tape'?hueyTapeOpen():!!hueyKind,screen:hueyScreens.kind??null,statues:GILGAMESH_STATUES.map(s=>s.where)});
 const q={waves:routeQuery.get('waves'),hueys:routeQuery.get('hueys')};
 if(q.waves!==null||q.hueys!==null)setHueys({waves:q.waves===null?undefined:Number(q.waves),hueys:q.hueys===null?undefined:Number(q.hueys)});
 (window as Window&{__punxHueys?:unknown}).__punxHueys={state:hueyState,set:setHueys,
  /** The stage failed now: the continue screen, or game over with none in hand. */fail:()=>{hueyStageFailed();return hueyState();},
  /** A new save's HUEYS: three in hand, no statue found. */reset:()=>{writeHueys(careerStorage,newHueys());hueysHeld=HUEYS.start;return hueyState();},
  /** The stop's statue 30 m ahead on this wave, in the tube. */statueHere:()=>{const here=statueAt(ladderTier,ladderVenue);if(here&&surfMotion){statueLaid=true;statuePickup={id:here.id,char:'gilgamesh',spot:'barrel',hide:here.hide,need:here.need,x:surfMotion.x+30,u:.2,collected:false};}return !!statuePickup;},
  /** The stop's statue taken now. */find:()=>{const here=statueAt(ladderTier,ladderVenue);if(!here)return hueyState();const f=findStatue(careerStorage,here);hueysHeld=f.save.held;if(f.found){hueyCue('huey:found');hueyHud?.flash('found');careerTape?.announce('POSEIDON FOUND','+1 HUEY',`${hueysHeld} IN HAND · ${f.save.found.length} / ${GILGAMESH_STATUES.length} FOUND`);}return hueyState();}};
}
// The black STAB logo in the top left corner while surfing a location (Free Surf or the tour), the location's name
// cut out of a black tag under it.
const cornerLogo=minimalGameMode?mountPlayCornerLogo(isWavePool?'Wave Pool':settings.profile?BREAK_NAMES[settings.profile.id].split(' · ')[0]:''):undefined;
// The day's online board (wotd-online.ts): where your best stands among the friends who've surfed it.
let dayBoard:Board|undefined;
showDayWave();
if(wotd)void syncDayBoard();
/** A judged wave on the Wave of the Day: one more try, and a new best called and kept (wave-of-the-day.ts), and sent to
 * the online board. */
function recordDayWave(score:number,points:number){
 if(!wotd)return;
 const r=recordWotdWave(careerStorage,wotd,{score,points,surferId:riderId,board:settings.equipment??'shortboard'});
 showDayWave();
 if(r.newBest&&r.day.attempts>1){earnBarrelRocket('wave-of-the-day');actionAudio.newHighScore();rideCall.show('NEW BEST',`${score.toFixed(2)} · WAVE OF THE DAY`,'gap');}
 void syncDayBoard().then(board=>{
  const you=yourRow(board);
  if(r.newBest&&board&&you?.rank===1&&board.total>1)rideCall.show('TOP OF THE BOARD',`${score.toFixed(2)} · ${board.total} SURFERS TODAY`,'gap');
 });
}
/** Your best (and tries) to the board, or a look at it before you've a score; the HUD follows. */
async function syncDayBoard(){
 if(!wotd)return undefined;
 const d=readWotd(careerStorage).days[wotd.day];
 const board=d?.best?await submitWotdBest(wotd,{score:d.best.score,points:d.best.points,surferId:d.best.surferId,board:d.best.board,attempts:d.attempts}):await fetchWotdBoard(wotd.day);
 if(board){dayBoard=board;showDayWave();}
 return board;
}
/** Under the location tag: the day's best, where it stands on the board and your tries, all session. */
function showDayWave(){
 if(!wotd||!cornerLogo)return;
 // (The board's record counts too: a best from another browser.)
 const d=readWotd(careerStorage).days[wotd.day],you=yourRow(dayBoard),rank=rankText(dayBoard);
 const best=Math.max(d?.best?.score??0,you?.score??0),tries=Math.max(d?.attempts??0,you?.attempts??0);
 cornerLogo.setDetail('day',[`WAVE OF THE DAY · ${best>0?`BEST ${best.toFixed(2)}`:'NO SCORE YET'}${rank?` · ${rank}`:''} · ${tries} ${tries===1?'TRY':'TRIES'}`]);
}
// Today's conditions at the break (daily-forecast.ts) in Free Surf, its 2-minute runs and the Nominator; not on a career
// tape, in the pool, in a heat or once the session desk sets its own sea (?forecast=off: the old neutral sea).
let deskConditions=false,forecastShown=false;
function todaysForecast():DailyForecast|undefined{
 if(wotd)return wotd.forecast;
 const id=settings.profile?.id;
 return isFreeSurf&&!ladderVenue&&!isWavePool&&!deskConditions&&!sessionDesk?.heat&&routeQuery.get('forecast')!=='off'&&hasForecast(id)?dailyForecast(id):undefined;
}
/** The day's wind blows in the sky's place (weather.ts forecastWindApplies): the face's chop, the lip's spray. */
function setForecastWind(f:DailyForecast|undefined){
 const next:ForecastWind|undefined=f?{wind:f.wind==='cross'?f.cross:f.wind,knots:f.knots}:undefined;
 if(next?.wind===forecastWind?.wind&&next?.knots===forecastWind?.knots)return;
 forecastWind=next;lighting.weatherWind.value.set(...weatherWind(weatherSelection,1,forecastWind));
}
/** The report bottom centre as the surf's first wave rolls in (paddling in), gone after 10 s (the user, Nov 13 2026: "only
 * for the first 10 seconds of each heat/surf"); the Wave of the Day's tide is the day's, held: no turn time. */
const FORECAST_SECONDS=10;
function showForecast(f:DailyForecast){
 if(!cornerLogo)return;const l=forecastLines(f);
 cornerLogo.setConditions([`${l.rating} · ${l.swell}`,l.wind,wotd?l.tide.split(' · ')[0]:l.tide,...(l.extras?[l.extras]:[])],FORECAST_SECONDS);
}
function saveHeat(){if(isFreeSurf)return;try{sessionStorage.setItem(heatStorageKey,JSON.stringify(heat));}catch{/* A blocked session store does not interrupt the heat. */}
 // (A tour heat lost outright waits for its continue to be answered, hueys.ts: only giving up writes the loss.)
 if(heat.finished&&hueyHoldsHeat())return;
 if(heat.finished){const result=saveFinishedCareerHeat(tourStorage,heat,careerEventId,careerMatchId,routeCircuit);if(result==='event-complete')recordTapeEvent();const status=document.getElementById('career-save-status');if(status)status.textContent=['unavailable','damaged','ignored'].includes(result)?'Career result could not be saved. Keep this heat open and check browser storage.':'';}
}
let finishLighting:LightingPreset|undefined;
let finishPostShot=false;
const hiddenPath=createHiddenPath(),hiddenHud=createHiddenPathHud();
let hiddenReplay=false,secretInspect=false;
const mermaidRewards=createMermaidRewards((()=>{try{return localStorage;}catch{return undefined;}})());
const dropoffAudio=createBarrelAudio(EXTRA_AUDIO.dropoff,{volume:.6});
const highSpinAudio=createBarrelAudio(EXTRA_AUDIO.highSpin,{volume:.7});
const freeSurfConfirmAudio=createBarrelAudio(ARCADE_AUDIO.freeSurfConfirm,{volume:.38});
const continueGameOverAudio=createContinueGameOverAudio();
let dropoffCueActive=false,highSpinCueActive=false,freeSurfConfirmCueActive=false,dropoffCueStarts=0,highSpinCueStarts=0,freeSurfConfirmCueStarts=0,handledHighSpinScoreId=-1;
let pendingFreeSurfConfirmOffset:number|undefined=(()=>{
 if(!isFreeSurf)return undefined;
 try{
  const raw=sessionStorage.getItem(ARCADE_CONFIRM_HANDOFF_KEY);if(!raw)return undefined;sessionStorage.removeItem(ARCADE_CONFIRM_HANDOFF_KEY);
  const value=JSON.parse(raw) as {offset?:unknown};return typeof value.offset==='number'&&Number.isFinite(value.offset)&&value.offset>=0?value.offset:undefined;
 }catch{return undefined;}
})();
const arcHudProjection=new THREE.Vector3(),arcHudNose=new THREE.Vector3();
const flowmeter=createFlowmeter(readFlowDifficulty()),flowHud=createFlowmeterHud({soundOffset:()=>audioEventOffset('sfx:orb-filling'),onCue:points=>actionAudio.orbFill(points),onFull:()=>actionAudio.flowFull(),onSpend:()=>actionAudio.useSuperAir()});
const landingImpact=createSurfLandingImpact(document.getElementById('viewport'));
const scoringRecords=createSessionRecords((()=>{try{return localStorage;}catch{return undefined;}})()),highScoreWatch=createHighScoreWatch();
let selectedControlPlan:ControlPlan=readControlPlan(new URLSearchParams(location.search),localStorage),activeControlPlan=selectedControlPlan;
const flowPump=createFlowPump();
const surfScoring=createSurfScoring(()=>settings.playstyle,()=>activeControlPlan==='flow'&&!carvingTest&&!superAirDemo&&!hiddenReplay,()=>flowmeter.multiplier),scoreHud=createSurfScoreHud(score=>{
 actionAudio.scorePopup(score);
 // The score HUD also receives provisional cards. This guard only arms the
 // cue for a banked air with at least 540 effective degrees, including caught
 // multi-turn specials whose horizontal card rotation may be zero.
 if(shouldPlayHighSpinCue(score,handledHighSpinScoreId)){
  handledHighSpinScoreId=score.id;
  highSpinCueActive=true;highSpinCueStarts=highSpinAudio.status.starts;highSpinAudio.reset();highSpinAudio.update(true,paused||document.hidden);void highSpinAudio.unlock();
 }
},()=>actionAudio.scoreSmash(),()=>{actionAudio.holdBullseye();rideLog.deadCentre();});
const comboHud=createSurfComboHud();
// Stacked bonuses (stack-bonus.ts): excellent things in one move or a short string, called out and paid into the wave.
const stackBonus=createStackBonus(()=>runReference(settings.profile?.id??'wave-pool')),stackHud=createStackBonusHud();
// A super air's stack (its card banks after the ride-out) waits out the air's instant replay, which takes the screen 2 s
// after the landing and hid it (the user, Nov 13 2026, in a 2-minute run of super airs: "not seeing the new score system
// popup once"): held, then shown in full the moment the ride is back. Paid at once either way; replays off, shown at once.
let heldStack:StackCall|undefined;
const stackWaitsForReplay=()=>superAirReplay.recording||superAirReplay.active;
/** The wave as the judges see it (ride-finish.ts finishSummary), its stacks lifting the mark (the user, Nov 13 2026:
 * "Count it in marks"; stack-bonus.ts STACK_BONUS.marks). */
const waveSummary=(preview=false)=>finishSummary(surfScoring.total,surfScoring.count,surfScoring.judged,preview,stackBonus.lift);
const profiler=new FrameProfiler();
const insideOption=document.createElement('option');insideOption.value='inside';insideOption.textContent='Inside barrel';document.getElementById('camera')!.append(insideOption);
const droneOption=document.createElement('option');droneOption.value='drone-orbit';droneOption.textContent='Drone follow · into barrel';document.getElementById('camera')!.append(droneOption);
const frameClock=createFrameClock(),carveTime=createCarveTimeScale();
let time=0, paused=false, rate=1;
let pauseMenu:ReturnType<typeof createPauseMenu>|undefined;
let selectedEntryZoneId:EntryZoneId=DEFAULT_ENTRY_ZONE,entryZonePickerOpen=false,entryZoneIndex=0;
const waveType=document.createElement('label');
waveType.innerHTML='Wave type<select id="wave-type"><option value="0">Beach</option><option value="0.4">Point</option><option value="0.75" selected>Hollow reef</option></select><small id="barrel-size"></small>';
document.getElementById('sliders')!.before(waveType);
waveType.querySelector('select')!.addEventListener('change',e=>{settings.hollow=Number((e.target as HTMLSelectElement).value);updateWave();});
document.querySelector('h2')!.textContent='Swell → shore';
document.querySelector('.muted')!.textContent='The entire swell moves toward shore, builds, then peels. The orange 1.8 m marker is fixed unless the barrel test is enabled; it is not a simulated surfer.';
document.querySelector('details p')!.textContent='A travelling swell steepens through a fixed build zone, then peels along its crest. Whitewater continues shoreward at near face height. Art-directed geometry, not fluid simulation. Sky and reflections remain procedural.';
const timeline=document.createElement('label');
timeline.innerHTML='<span>Wave timeline<output id="stage">Offshore swell</output></span><input id="timeline" aria-label="Wave timeline" type="range" min="0" max="60" step="0.1" value="0">';
document.querySelector('.buttons')!.before(timeline);
timeline.querySelector('input')!.addEventListener('input',e=>{stopRide();time=Number((e.target as HTMLInputElement).value);if(!paused)togglePause();updateWave();});
const controlsSpec:[keyof WaveShapeSettings,string,number,number,number,string][]=[['waveSpeed','Wave travel speed',9,45,1,'km/h'],['height','Face height',2,6,0.1,'m'],['incomingSteepness','Incoming wall steepness',0.25,1,0.01,''],['steepness','Barrel face steepness',0.25,1,0.01,''],['barrelRoundness','Barrel shape',0,1,0.01,''],['wallVariance','Wall variance',0,1,0.01,''],['throw','Base lip projection',1,4,0.1,'m'],['thickness','Lip thickness',0.15,0.7,0.05,'m'],['speed','Peel speed',0.5,14,0.1,'m/s']];
const shapeControlValue=(key:keyof WaveShapeSettings)=>key==='barrelRoundness'?waveBarrelRoundness(settings):key==='wallVariance'?waveWallVariance(settings):settings[key]!;
const shapeControlLabel=(key:keyof WaveShapeSettings,unit:string)=>{
 const value=shapeControlValue(key);
 return key==='barrelRoundness'?(value===0?'Almond':value===1?'Round':`${Math.round(value*100)}% round`):key==='wallVariance'?(value===0?'Uniform':value===1?'Wobbly':`${Math.round(value*100)}%`):`${value} ${unit}`;
};
function syncShapeControls(){for(const [key,,,,,unit] of controlsSpec){
 (document.getElementById(key) as HTMLInputElement).value=String(shapeControlValue(key));
 document.getElementById(`${key}-value`)!.textContent=shapeControlLabel(key,unit);
}}
function saveShapeUrl(){const url=new URL(location.href);for(const key of ['barrelRoundness','wallVariance'] as const){
 const value=settings[key];if(value===undefined)url.searchParams.delete(key);else url.searchParams.set(key,String(value));
}history.replaceState(null,'',url);}
for(const [key,name,min,max,step,unit] of controlsSpec){
  const label=document.createElement('label');
  label.innerHTML=`<span>${name}<output id="${key}-value">${shapeControlLabel(key,unit)}</output></span><input aria-label="${name}" id="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${shapeControlValue(key)}">`;
  label.querySelector('input')!.addEventListener('input',e=>{
   settings[key]=Number((e.target as HTMLInputElement).value);if(key==='waveSpeed')time=0;
   if(key==='barrelRoundness'||key==='wallVariance'){
    if(settings.conditionRecipe)settings.conditionRecipe[key]=settings[key];saveShapeUrl();
   }
   document.getElementById(`${key}-value`)!.textContent=shapeControlLabel(key,unit);updateWave();
  });
  if(key==='barrelRoundness'||key==='wallVariance'){
   const hint=document.createElement('small');hint.textContent=key==='barrelRoundness'?'Almond ← → Round · Reshapes the face, roof and lip together.':'Uniform ← → Wobbly · Smooth walls through to broad bumps across the face.';label.append(hint);
  }
  if(key==='waveSpeed'){
   const hint=document.createElement('small');hint.textContent='Toward shore · changing speed restarts the swell. Peel speed stays separate.';label.append(hint);
  }
  if(key==='speed'){
   const hint=document.createElement('small');hint.textContent=`Down the point · Default riding pace ${ridingDefaults.speed} m/s (${(ridingDefaults.speed*3.6).toFixed(1)} km/h).`;label.append(hint);
  }
  if(key==='incomingSteepness'){
   const hint=document.createElement('small');hint.textContent='Low: broad, sloping face · High: steep incoming wall.';label.append(hint);
  }
  document.getElementById('sliders')!.append(label);
}
const scene=new THREE.Scene();
const wavePoolStage=isWavePool?createWavePoolStage(scene):undefined,poolRider=new THREE.Vector3();
let handedness=-1;
/** The sky's first lighting is done (applyLighting needs the renderer, water and weather set up). */
let skyReady=false;
/** A break's direction: its configured one, or at A-frame breaks the shoulder
 * the player last chose there (remembered across visits). */
function breakHand(id:BreakId):1|-1{
 if(isAFrameBreak(id)){try{const saved=localStorage.getItem(`breakwater.aFrameShoulder.${id}`);if(saved==='1'||saved==='-1')return Number(saved) as 1|-1;}catch{}}
 return BREAK_CONFIG[id].hand;
}
if(settings.profile)handedness=breakHand(settings.profile.id);
/** Free Surf's rider: a secret surfer if one was picked and unlocked (secret-surfers.ts), else the tour's surfer. */
function freeSurfRider():RiderId{let storage:Storage|undefined;try{storage=localStorage;}catch{}const rider=readSelectedRider(storage);return isSurferId(rider)?careerSurfer:rider;}
/** Who is riding: the career surfer, or whoever was last picked at player select (the look, stance and floater skill follow him). */
let riderId:RiderId=isFreeSurf?freeSurfRider():careerSurfer;
let stance:SurferStance=riderProfile(riderId).stance;
let stanceOverride=false;
let weatherSelection=readWeather(routeQuery,localStorage);
let weatherConditions=resolveWeather(weatherSelection);
// The day's wind from the forecast (daily-forecast.ts), set as each wave takes off (setForecastWind).
let forecastWind:ForecastWind|undefined;
let windPreset:WindPreset=weatherConditions.wind;
const waveWorld=new THREE.Group();waveWorld.scale.x=handedness;scene.add(waveWorld);
const sessionCrowd=createSessionCrowd();waveWorld.add(sessionCrowd.root);
const handednessControl=document.createElement('label');
handednessControl.innerHTML='Wave direction<select id="handedness"><option value="1">Left hander</option><option value="-1" selected>Right hander</option></select>';
waveType.after(handednessControl);
handednessControl.querySelector('select')!.value=String(handedness);
const stanceControl=document.createElement('label');
stanceControl.innerHTML='Stance · imported rider<select id="surfer-stance"><option value="natural">Natural · left foot forward</option><option value="goofy">Goofy · right foot forward</option></select><small aria-live="polite"></small>';
handednessControl.after(stanceControl);
function updateStanceHint(){
 const facing=surferFacing(stance,handedness);
 stanceControl.querySelector('small')!.textContent=`${facing} · ${facing==='Frontside'?'chest':'back'} faces the wave on this ${handedness===-1?'right':'left'}-hander. Applies to the imported rider only.`;
}
function syncStanceControl(){stanceControl.querySelector<HTMLSelectElement>('select')!.value=stance;updateStanceHint();}
syncStanceControl();
stanceControl.querySelector('select')!.addEventListener('change',e=>{
 stance=(e.target as HTMLSelectElement).value==='goofy'?'goofy':'natural';
 stanceOverride=true;
 updateStanceHint();updateSurfer();
});
/** Mirror the wave world (a left <-> right). The ride's wave-local state is
 * untouched; everything drawn and every camera reflects about x = 0. */
function setHandedness(next:1|-1){
 if(next===handedness)return;
 handednessControl.querySelector('select')!.value=String(next);
 waveWorld.scale.x=next;
 camera.position.x*=-1;orbit.target.x*=-1;droneAnchorX*=-1;
 handedness=next;followReady=false;surfCamera.reset();gameCamera.reset();povRig.reset();orbit.update();
 applyLighting((document.getElementById('lighting') as HTMLSelectElement).value as LightingPreset); // a low sun/moon follows the wave
 updateStanceHint();
 updateWave();
}
handednessControl.querySelector('select')!.addEventListener('change',e=>setHandedness(Number((e.target as HTMLSelectElement).value) as 1|-1));
// Optional real-break behaviour profiles. The unprofiled laboratory remains
// available; switching profiles doesn't overwrite the user's shape sliders.
const breakControls=document.createElement('section');breakControls.id='break-controls';
breakControls.innerHTML=`<label>Break profile<select id="break-profile"><option value="lab">Original wave laboratory</option>${BREAK_IDS.map(id=>`<option value="${id}">${BREAK_NAMES[id]} · ${BREAK_CONFIG[id].hand===1?'left':'right'}</option>`).join('')}</select></label>
<div id="break-options"><label>Takeoff<select id="break-start"><option value="0">Standard · 0%</option><option value="deep">Deeper takeoff</option></select></label>
<small id="break-intent"></small><small id="break-start-hint"></small><label>Prototype ride length · metres<input id="break-length" type="number" min="150" max="715" step="1" aria-label="Prototype ride length"></label>
<small>Length is provisional, not a surveyed measurement. Section percentages stay unchanged.</small>
<button id="break-next">New wave variation</button><label><span>Inspect section<output id="break-inspect-value">0%</output></span><input id="break-inspect" aria-label="Inspect break section" type="range" min="0" max="100" step="1" value="0"></label>
<small id="break-readout"></small><small id="break-cue-readout"></small><small>Read the water: broad drawing-up shoulders hint at tubes; short steep crests and concentrated feather spray hint at air ramps. No automatic launch or landing.</small><small id="break-scope"></small></div>`;
waveType.before(breakControls);
const breakSelect=breakControls.querySelector<HTMLSelectElement>('#break-profile')!;
const breakStart=breakControls.querySelector<HTMLSelectElement>('#break-start')!;
const breakLength=breakControls.querySelector<HTMLInputElement>('#break-length')!;
const breakInspect=breakControls.querySelector<HTMLInputElement>('#break-inspect')!;
const breakReadout=breakControls.querySelector<HTMLElement>('#break-readout')!;
let breakComplete=false,superAirDemo=false;
// The score reveal is up (score-reveal.ts): the game is stopped under it, its music plays on.
let scoreRevealOpen=false;
let trickDemo:AirTrickId|null=null;
let trickDemoTiming:AirTrickDemoTiming='clean';
let trickDemoPlan:AirSequencePlan={specials:[]};
function syncBreakControls(){
 const p=settings.profile;breakSelect.value=p?.id??'lab';breakControls.querySelector<HTMLElement>('#break-options')!.hidden=!p;
 if(!p)return;
 const config=BREAK_CONFIG[p.id];breakLength.min=String(config.minLength);breakLength.max=String(config.maxLength);
 breakLength.value=String(p.length);breakStart.value=p.start<0?'deep':'0';
 breakControls.querySelector<HTMLElement>('#break-intent')!.textContent=config.intent;
 breakControls.querySelector<HTMLElement>('#break-scope')!.textContent=hasBreakScenery(p.id)?'Reference-informed geography. Coastline scale is fitted to the game; rock/reef collision and dedicated takeoff challenges remain separate.':'First wave-profile study · location scenery, rock/reef collision and dedicated takeoff challenges are pending.';
 const deep=breakStart.options[1];deep.disabled=config.start===0||p.id==='cloudbreak'&&settings.height<SECOND_REEF_HEIGHT;
 breakStart.disabled=config.start===0;
 deep.textContent=p.id==='cloudbreak'?'Second reef · −40% · 4.5 m+':p.id==='jbay'?'Deep runner · −20%':'Takeoff challenge pending';
 breakInspect.min=String(p.start*100);
 breakControls.querySelector<HTMLElement>('#break-start-hint')!.textContent=p.id==='cloudbreak'?'Second reef: provisional 4.5 m threshold on the game height scale.':p.id==='jbay'?'Deeper point takeoff: an extra runner section before the standard ride.':'Standard start for this first behaviour pass.';
}
function saveBreakUrl(){const url=new URL(location.href),p=settings.profile;
 if(p){url.searchParams.set('break',p.id);url.searchParams.set('seed',String(p.seed));url.searchParams.set('start',String(p.start*100));url.searchParams.set('rideLength',String(p.length));}
 else {url.searchParams.delete('break');url.searchParams.delete('seed');url.searchParams.delete('start');url.searchParams.delete('rideLength');}
 history.replaceState(null,'',url);
}
function changeBreak(id:BreakId|'lab',seed=settings.profile?.seed??1,start=0,length?:number){
 if(settings.conditionRecipe)Object.assign(settings,settings.conditionRecipe);delete settings.conditionRecipe;delete settings.conditionKey;
 stopRide();breakComplete=false;
 if(id==='lab')delete settings.profile;
 else settings.profile=createBreakProfile(id,seed,length,start);
 applyBreakTravel();
 if(settings.profile)selectedEntryZoneId=validEntryZoneId(settings.profile,selectedEntryZoneId);
 const next=id==='lab'?handedness:breakHand(id);
 if(next!==handedness){handednessControl.querySelector('select')!.value=String(next);handednessControl.querySelector('select')!.dispatchEvent(new Event('change'));}
 syncBreakControls();syncShapeControls();saveBreakUrl();previewSurfer(true);syncEntryZoneFrame();
 if(skyReady)applyLighting((document.getElementById('lighting') as HTMLSelectElement).value as LightingPreset); // the sun where it stands at this break
}
breakSelect.addEventListener('change',()=>changeBreak(breakSelect.value as BreakId|'lab'));
handednessControl.querySelector('select')!.addEventListener('change',()=>{
 // A-frame breaks ride both ways; others snap to a break that peels this way.
 const p=settings.profile;if(p&&!isAFrameBreak(p.id)&&BREAK_CONFIG[p.id].hand!==handedness)changeBreak(handedness===1?'cloudbreak':'jbay');
});
breakStart.addEventListener('change',()=>{const p=settings.profile;if(!p)return;changeBreak(p.id,p.seed,breakStart.value==='deep'?BREAK_CONFIG[p.id].start:0,p.length);});
breakLength.addEventListener('change',()=>{const p=settings.profile;if(p)changeBreak(p.id,p.seed,p.start,Number(breakLength.value));});
breakControls.querySelector('#break-next')!.addEventListener('click',()=>{const p=settings.profile;if(p)changeBreak(p.id,p.seed+1,p.start,p.length);});
breakInspect.addEventListener('input',()=>{
 const p=settings.profile;if(!p)return;stopRide();breakComplete=false;
 const progress=Number(breakInspect.value)/100;
 time=40/(settings.waveSpeed/3.6)+29/settings.speed+breakPeelTime(p,breakPosition(p,progress),settings.speed);
 (document.getElementById('surfer-offset') as HTMLInputElement).value='0';
 if(!paused)togglePause();updateWave();focusSurfer();
});
document.getElementById('height')!.addEventListener('input',()=>{
 const p=settings.profile;if(p?.id==='cloudbreak'&&p.start<0&&settings.height<SECOND_REEF_HEIGHT)changeBreak(p.id,p.seed,0,p.length);
 syncBreakControls();
});
syncBreakControls();
function updateBreakReadout(){
 const p=settings.profile;if(!p)return;
 const x=surfMotion?.x??peelPosition(waveLifecycle(time,settings).peelTime,settings)+Number((document.getElementById('surfer-offset') as HTMLInputElement)?.value??16);
 const progress=breakProgress(p,x),local=localWaveSettings(settings,x),r=breakRecipe(p);
 // A section down the line within 60 m ahead (line-sections.ts) is what the rider needs to know about.
 const line=settings.secret?undefined:waveLineSections(settings).find(o=>o.peak>x-5&&o.peak-x<60);
 const section=line?{...sampleBreak(p,progress),label:LINE_SECTIONS.kinds[line.kind].label}:sampleBreak(p,progress);
 breakInspect.value=String(progress*100);
 document.getElementById('break-inspect-value')!.textContent=`${Math.round(progress*100)}%`;
 breakReadout.textContent=`${BREAK_NAMES[p.id]} · ${Math.round(progress*100)}% · ${section.label}\nLocal peel ${local.speed.toFixed(1)} m/s · face ${local.height.toFixed(1)} m · wave seed ${p.seed}${p.id==='cloudbreak'?` · ${r.singleTube?'one connected main tube':'two linked main tubes'}`:''}${breakComplete?' · End of profiled ride — restart or choose New wave variation.':''}`;
 const cue=breakOpportunities(p).find(e=>breakPosition(p,e.progress)>x);
 const readout=document.getElementById('break-cue-readout')!;
 readout.textContent=cue?`Section inspector: next ${cue.kind==='air'?'air wedge':'barrel draw-up'} at ${Math.round(cue.progress*100)}%.`:'Section inspector: final opportunity passed.';
 readout.dataset.kind=cue?.kind??'none';readout.dataset.progress=String(cue?.progress??1);
 Object.assign(breakReadout.dataset,{break:p.id,progress:String(progress),seed:String(p.seed),section:section.label,pace:String(local.speed),pitch:String(section.pitch),finished:String(breakComplete)});
}
const windControl=document.createElement('label');
windControl.innerHTML='Wind<select id="wind"><option value="calm">Calm</option><option value="onshore">10 kn · Onshore</option><option value="offshore">10 kn · Offshore</option><option value="cross-left">10 kn · Cross-shore ←</option><option value="cross-right">10 kn · Cross-shore →</option></select><small>Arrows viewed from shore looking out. Affects spray and mist; does not change wave travel speed.</small>';
stanceControl.after(windControl);
windControl.querySelector('select')!.value=windPreset;
windControl.querySelector('select')!.addEventListener('change',e=>{
 setWeather({...weatherSelection,wind:(e.target as HTMLSelectElement).value as WindPreset});
});
// The Graphics setting (pause menu): pixels rendered and the optional passes (graphics-quality.ts); a machine short of
// memory starts on LOW, and LOW starts lean (lean-memory.ts: no canvas multisampling, smaller textures).
const graphicsStorage=(()=>{try{return localStorage;}catch{return undefined;}})();
const graphics=createGraphicsQuality(leanMemory.quality,()=>devicePixelRatio);
// Reversed depth (three r187, EXT_clip_control; the usual depth without it): with the float scene depth
// (depth-distance.ts) the far coast and the water's edge keep their depth to centimetres at a kilometre.
const renderer=new THREE.WebGLRenderer({antialias:!leanMemory.on,reversedDepthBuffer:true});
enableKTX2Textures(renderer);
if(routeQuery.get('sharpen')==='0')CAS_SHARPEN.enabled=false; // (the upscale sharpening off, to compare: cas-sharpen.ts)
renderer.setPixelRatio(graphics.pixelRatio());renderer.transmissionResolutionScale=graphics.tier.transmission;
renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1;
renderer.shadowMap.enabled=enhancedLighting;
// (Not PCFSoftShadowMap: three r186 dropped it. Until the first shadow pass swapped it for PCF, shaders compiled with a
// basic shadow lookup that WebGL won't draw with the PCF map; the water probe's capture compiled the coast's that way.)
renderer.shadowMap.type=THREE.PCFShadowMap;
document.querySelector('#viewport')!.append(renderer.domElement);
renderer.domElement.setAttribute('aria-label','Interactive three-dimensional peeling wave');
const camera=new THREE.PerspectiveCamera(44,innerWidth/innerHeight,0.1,2000);
const orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.maxDistance=180;orbit.minDistance=2;orbit.maxPolarAngle=Math.PI*0.51;
const surfCamera=new SurfCameraRig();
const gameCamera=new GameCameraRig(),barrelCamera=new BarrelCameraRig();
/** The extreme trick cam's crash zoom and slow motion (trick-cam.ts), stepped each real frame (stepTrickCam). */
const trickCam=new TrickCamZoom();
const povRig=new PovCameraRig(),povHead=new THREE.Vector3(),povBoard=new THREE.Vector3(),povNose=new THREE.Vector3(),povDeck=new THREE.Vector3(),povGlance=new THREE.Vector3(),povExit=new THREE.Vector3(),povFace=new THREE.Vector3();
const povTurn=new THREE.Quaternion(),povTrick=new THREE.Quaternion(),povAxisTurn=new THREE.Quaternion(),povFlightNose=new THREE.Vector3();
let povHeading=0;
/** This frame's camera is the surfer's eyes (head hidden, near plane pulled in). */
let povActive=false,povTube=0,povFollowHead=true;
const gameCameraShore=new THREE.Vector3(),gameCameraShoulder=new THREE.Vector3(),gameCameraShoulderFace=new THREE.Vector3(),gameCameraApex=new THREE.Vector3(),gameCameraLandmark=new THREE.Vector3(),gameCameraBackdrop=new THREE.Vector3();
// The shoreline drone's foreground: crests of the set rolling in between it and the rider (reused buffers).
const shoreDroneCrests:number[]=[],shoreDroneScratch:number[]=[],shoreDroneFront:[number,number]=[0,0];
// The jetski filmer's look at the set's crests ahead, refreshed every few frames (they roll in slowly; it eases anyway).
const jetskiFilmerCrests:number[]=[];let jetskiFilmerCrestsAge=0;
// The beach cameras' spots on the sand: From the beach (close) and the Beach filmer (far up the beach, a zoom lens).
const beachFilm=createBeachFilm(),beachFilmer=createBeachFilm();let beachLensBlur=0;
// Where there's no beach straight in from the rider (Duranbah's river mouth), the beach cameras hold their last spot on
// the sand, or the nearest one along the coast, looked for once a stretch of ride (shoreline-spot.ts).
let beachSpotHeld:{x:number;z:number;y:number}|undefined,beachSpotSearchedAt:number|undefined;
// The beach filmer's stand where the coast has no filming spots (shoreline-spot.ts FILMER_STAND): on the sand, so in
// the coast's own frame (Duranbah's coast slides with the ride); when it last looked for one (s).
let filmerStand:{x:number;z:number;y:number}|undefined,filmerLooked=-Infinity,filmerChecks=0;
/** The beach filmer's highest footing (m above the sea: the sand or a low bank, not up the wooded point), and how
 * far (degrees) the rider may stand off the far coast's town for the filmer to still frame the coast behind them. */
const FILMER_SAND=6,FILMER_BACKDROP=25;
const gameCameraGround=(x:number,z:number)=>breakEnvironment.groundAt(x,z);
/** The FPV drone (drone-cam.ts) keeps out of the water and off the land: the ridden wave's cross-section at wave-local x
 * (DRONE_COLUMN steps up it, the lip's underside and top included) and the shown coast's ground. And the ride's moment it
 * picks its angle by. */
const DRONE_COLUMN=28,droneMoment:DroneMoment={rideAge:0,along:0,wipeout:false};
let droneWave:WaveSettings|undefined;
const droneWater:DroneWater={
 column(x,out){
  out.length=0;if(!droneWave)return;
  const c=travellingWaveColumn(x,time,droneWave);
  for(let j=0;j<=DRONE_COLUMN;j++){const q=sampleTravellingWaveAt(c,j/DRONE_COLUMN);out.push(q[2],q[1]);}
 },
 ground:(x,z)=>breakEnvironment.groundSeenAt(x,z),
};
// The jetski filmer keeps to the water: off the coast as shown, and short of where the sand begins (jetski-filmer.ts).
const gameCameraGroundSeen=(x:number,z:number)=>breakEnvironment.groundSeenAt(x,z),gameCameraBeachZ=(x:number)=>settings.profile?breakShoreZ(settings.profile,x):Infinity;
/** The skate cam (skate-cam.ts): which way the rider is going over the wave, and what it keeps over: the ridden wave's
 * highest water at a wave-local point (its column's surface over that z, SKATE_FLOOR steps up it) or the coast's ground. */
const skateTravel=new THREE.Vector3(),SKATE_FLOOR=24;
let skateWave:WaveSettings|undefined;
const skateFloor=(x:number,z:number)=>{
 let y=breakEnvironment.groundAt(x,z)??-Infinity;
 if(skateWave){
  const c=travellingWaveColumn(x,time,skateWave);let a=sampleTravellingWaveAt(c,0);
  for(let j=1;j<=SKATE_FLOOR;j++){const b=sampleTravellingWaveAt(c,j/SKATE_FLOOR);if(a[2]!==b[2]&&(a[2]-z)*(b[2]-z)<=0)y=Math.max(y,a[1]+(b[1]-a[1])*(z-a[2])/(b[2]-a[2]));a=b;}
 }
 return y>-Infinity?y:undefined;
};
const surfCameraInput:SurfCameraInput={airOrientation:new THREE.Quaternion(),rider:new THREE.Vector3(),crest:new THREE.Vector3(),ahead:new THREE.Vector3(),lip:new THREE.Vector3(),opportunity:new THREE.Vector3(),anticipation:0,sectionAt:new THREE.Vector3(),sectionCue:0,height:4.2,speed:6,course:0,airHeight:0,handedness:-1,aspect:1,fov:48};
const surfCameraOption=document.createElement('option');surfCameraOption.value='surf';surfCameraOption.textContent='Surf · dynamic follow';
const cameraControl=document.getElementById('camera') as HTMLSelectElement;cameraControl.prepend(surfCameraOption);
const planningCameraOption=document.createElement('option');planningCameraOption.value='planning';planningCameraOption.textContent='Wide planning · previous camera';cameraControl.append(planningCameraOption);
for(const view of GAME_CAMERA_PRESETS){const option=document.createElement('option');option.value=view.value;option.textContent=view.label;cameraControl.append(option);}
{const option=document.createElement('option');option.value=BROADCAST_CAMERA;option.textContent='Broadcast · TV director';cameraControl.append(option);}
// The broadcast camera's director (broadcast-director.ts), and the view live this frame (its shot, or the chosen view).
const broadcastDirector=createBroadcastDirector();let liveCameraView='surf';
// How far the beach cameras stand from the rider at this break, measured while one is live (broadcast-director.ts beachFar).
let broadcastBeach:{id:string;distance:number}|undefined;
for(const [value,label] of [[POV_CAMERA,POV_LABEL],[POV_WIDE_CAMERA,POV_WIDE_LABEL]]){const option=document.createElement('option');option.value=value;option.textContent=label;cameraControl.append(option);}
const cameraReadout=document.createElement('small');cameraReadout.id='surf-camera-readout';cameraControl.after(cameraReadout);
const usesSurfCamera=()=>cameraControl.value==='surf'||cameraControl.value==='planning'||cameraControl.value==='coastal'||isPlayerCameraView(cameraControl.value);
const restoreSurfCamera=document.createElement('button');restoreSurfCamera.id='surf-camera-restore';restoreSurfCamera.textContent='Restore surf camera';cameraControl.parentElement!.append(restoreSurfCamera);
restoreSurfCamera.addEventListener('click',()=>{orbit.maxDistance=180;orbit.maxPolarAngle=Math.PI*.51;selectGameCamera('surf');});
orbit.addEventListener('start',()=>{if(usesSurfCamera()){cameraControl.value='overview';camera.clearViewOffset();surfCamera.reset();cameraReadout.textContent='Manual orbit';}});
orbit.screenSpacePanning=true;
const navigation=document.createElement('label');
navigation.innerHTML='Viewing mode<select id="navigation"><option value="orbit">Orbit</option><option value="pan">Pan</option></select>';
document.getElementById('camera')!.parentElement!.after(navigation);
navigation.querySelector('select')!.addEventListener('change',e=>{
 const pan=(e.target as HTMLSelectElement).value==='pan';
 orbit.mouseButtons.LEFT=pan?THREE.MOUSE.PAN:THREE.MOUSE.ROTATE;
 orbit.touches.ONE=pan?THREE.TOUCH.PAN:THREE.TOUCH.ROTATE;
 renderer.domElement.style.cursor=pan?'move':'grab';
 document.querySelector('footer div')!.textContent=pan?'Drag to pan · scroll to zoom':'Drag to orbit · right-drag to pan · scroll to zoom';
});
document.querySelector('footer div')!.textContent='Drag to orbit · right-drag to pan · scroll to zoom';
const lighting=createLightingUniforms();setSkyLighting(lighting,'midday');
const clearwaterUniforms=createClearwaterUniforms();
// Ripple rings where something hits the water (impact-rings.ts): landings, wipeouts, breaches, the kayakers' drenching.
const impactRings=createImpactRings(clearwaterUniforms),impactAt=new THREE.Vector3();
// The wipeout's hold-down, filmed from under the water (holddown-camera.ts). As the lens comes up out of the water with
// him, the water runs off the glass (lens-drops.ts) and the wave's spray is still coming down (resurface-spray.ts): once
// a wipeout (`resurfaced`). The wave's end waits while it comes up (`holdDownAt`: game time it last held).
const holdDown=createHoldDownCamera(),resurfaceSpray=createResurfaceSpray();scene.add(resurfaceSpray.group);
let holdDownAt=-1,holdDownUp=false,resurfaced=false,lensUnder=false,upsetVoiced=false;
/** The hold-down's lens is coming up with him (and held there this frame or the last: never stuck on a camera that's
 * stopped updating it). */
const holdDownLingers=()=>holdDown.surfacing&&time-holdDownAt<.25;
/** His own line after the wipeout still playing as the wave would end: the end waits for it (wipe-voice-hold.ts), the
 * world running on meanwhile, as it does while the hold-down's lens comes up with him. */
const wipeVoice=createWipeVoiceHold();
/** The water's surface where he is (world): where the surfacing's spray falls round him. */
const resurfacePoint=(out:THREE.Vector3)=>{const p=surferLab.position;return surferLab.root.localToWorld(out.set(p.x,aerialSurface(p.x,p.z,time,rideWaveSettings())?.position.y??0,p.z));};const lensWas=new THREE.Vector3(),resurfaceAt=new THREE.Vector3(),resurfaceShore=new THREE.Vector3();
let ringAirPhase='grounded',ringWiped=false;const ringBreaches=new WeakMap<object,number>();
/** A ring where a wildlife member (the whale, the kayakers) is now. */
function ringAtMember(species:Species,kind:ImpactKind,strength=1){const o=wildlifeView.members(species)[0];if(o)impactRings.add(o.getWorldPosition(impactAt),kind,time,strength);}
const openOceanUniforms=createOpenOceanUniforms(),openOcean=createOpenOcean(renderer,openOceanUniforms),openOceanWind=new THREE.Vector2();
openOcean.setChoice(distantOceanFromQuery(new URLSearchParams(location.search)));
openOcean.setTuning(oceanTuningFromQuery(new URLSearchParams(location.search)));
// Water model D: NAGI's open ocean on the sea around the waves (its own sea state; replaces the distant-ocean trial).
// Water model E: web-ocean's open ocean the same way (web-ocean.ts), with its sky and picture.
const nagiOceanUniforms=createNagiOceanUniforms(),nagiOcean=createNagiOcean(renderer,nagiOceanUniforms);
const webOceanUniforms=createWebOceanUniforms(),webOcean=createWebOcean(renderer,webOceanUniforms);
const nagiWater:OpenWaterModels={uniforms:nagiOceanUniforms,programs:createNagiPrograms(),web:{uniforms:webOceanUniforms,programs:createWebOceanPrograms()}};
let nagiFailed=false,webFailed=false; // D's or E's water could not run here (prepareOpenWater)
// E's sky by day (web-ocean-sky.ts): on the sky dome, so the reflection probe and the scene's environment see it.
const webSkyUniforms=createWebOceanSkyUniforms(),webSky=createWebOceanSky(renderer,webSkyUniforms);
const sky=createSky(lighting,clearwaterUniforms,webSkyUniforms);scene.add(sky);
let lightingName:LightingPreset='midday',webSkyBaked=false;
const weatherClouds=createWeatherClouds(lighting,leanMemory.on?{...LEAN.clouds}:undefined); // volumetric cloud panorama, one strip per frame
// The clouds' shadows on the coast, the water and the rider, from the same cloud field (cloud-shadow.ts).
const cloudShadow=createCloudShadow(lighting,weatherClouds.noise);
/** The key light's strength for the time of day and weather; the cloud shadow at the rider scales it each frame. */
let keyLight=2.4;
const cloudShadowFocus=new THREE.Vector3();
const weatherRain=createWeatherRain();scene.add(weatherRain.mesh);
const weatherFog=new THREE.FogExp2(0x8da4b2,0);
const sun=new THREE.Vector3(-.6,.65,.4).normalize();
scene.environmentIntensity=1;
const fill=new THREE.HemisphereLight(0xc1eaff,0x29777a,1.2);scene.add(fill);
// Lightning in a storm sky (lightning.ts): bolts out to sea, the deck and the scene flash, thunder at the speed of sound.
const lightning=createLightning({uniforms:lighting,fill,scene});scene.add(lightning.mesh);
lightning.onThunder=(gain,rate)=>actionAudio.thunder(gain,rate);
const light=new THREE.DirectionalLight(0xfff1d4,2.4);light.position.copy(sun).multiplyScalar(100);scene.add(light);
const shadowSun=new SunLight(0xfff1d4,2.4);shadowSun.position.copy(light.position);
shadowSun.castShadow=true;shadowSun.shadow.mapSize.set(2048,2048);
shadowSun.shadow.camera.far=45;shadowSun.shadow.bias=-.0001;shadowSun.shadow.normalBias=.012;
shadowSun.visible=enhancedLighting;light.visible=!enhancedLighting;scene.add(shadowSun);
const clearwaterGlare=createClearwaterGlare(renderer,camera);
// Under the water: bubbles in a hold-down, specks drifting round the lens, the surface's light baked for the caustics
// (underwater-life.ts), laid over the water's volume in the glare's composite.
const underwaterLife=createUnderwaterLife(renderer,camera);clearwaterGlare.setUnderwaterLife(underwaterLife);
const lifeBody=new THREE.Vector3(),lifeSurface=new THREE.Vector3(),lifeShore=new THREE.Vector3(),lifeFrom=new THREE.Vector3();
/** The hold-down's bubbles: his middle, the surface over him, the way to the beach (the wave's frame, mirrored for a left). */
const lifeHoldDown=():UnderwaterLifeInput['holdDown']=>{
 if(!holdDown.active||!surferLab.wipeout.active)return undefined;
 const p=surferLab.position;surferLab.root.localToWorld(lifeBody.set(p.x,p.y+HOLD_DOWN.middle,p.z));resurfacePoint(lifeSurface);
 surferLab.root.localToWorld(lifeShore.set(p.x,0,p.z+1)).sub(surferLab.root.localToWorld(lifeFrom.set(p.x,0,p.z)));lifeShore.y=0;lifeShore.normalize();
 return {body:lifeBody,surface:lifeSurface.y,shore:lifeShore,impactAge:surferLab.wipeout.impactAge,rising:holdDown.phase!=='under'};
};
// (?taa=1: temporal upscaling, a prototype after Solstice: the scene at ?taaScale= of the pixels, default 2/3, taa-upscale.ts.)
const temporalUpscale=createTemporalUpscale(renderer);let taaWanted=routeQuery.get('taa')==='1';
if(routeQuery.get('taaScale'))TAA_UPSCALE.scale=Math.min(1,Math.max(.4,Number(routeQuery.get('taaScale'))||TAA_UPSCALE.scale));
clearwaterGlare.setUpscale(temporalUpscale);
const {material:water,clock:waterTime,surfaceStyle,waveClarity,surfaceWind,lipState,superWedgePad:superWedgePadUniform,superWedgeFx,shoreSand,barrelBounds,tubeView:waveTubeView,reef:waveReef}=createWater(lighting,clearwaterUniforms,undefined,nagiWater);
// How much shows through the wave (the See through wave checkbox) and how it's drawn this frame (chooseSeeThrough).
let seeThroughAmount=.94,seeMode:SeeThroughMode='three';
const clearwater=createClearwaterDetail(renderer,clearwaterUniforms,waveReef,lighting.skySun,surfaceWind);
// Without a choice in the URL the water follows the coast scenery (C with the realistic coast, A
// otherwise): resolved once the scenery is known (followCoastWater below).
let waterChosen=waterModelChosen(new URLSearchParams(location.search));
{const m=waterModelFromQuery(new URLSearchParams(location.search),defaultWaterModel(readCoastScenery(new URLSearchParams(location.search),localStorage)));clearwater.setModel(openOcean.choice==='spectral'&&m==='a'?'b':m);}
const styleControl=document.createElement('label');
styleControl.innerHTML='Water art direction<select id="water-art"><option value="0">V1 · Original</option><option value="1" selected>V2 · Flowing froth</option><option value="2">V3 · Arcade / feathered lip</option><option value="4">V4 · LV curtain</option><option value="3">V5 · Wind & light</option><option value="6">V6 · Reef</option></select><small>V5: wind ripples, layered droplets and sunlit mist. V3/V5 use L3 / B boost. V4 is a separate animation mode. V6: V5 with Waimea’s set wall at every break, graded on every camera.</small>';
surfaceStyle.value=waterArtFromQuery(new URLSearchParams(location.search));
// V4 · LV curtain: V1's water (surfaceStyle 0) with the streaked barrel curtain (water-v5.ts).
let lvCurtain=lvCurtainFromQuery(new URLSearchParams(location.search));
// V6 · Reef: V5's water with Waimea's set wall at every break (reef-look.ts).
let reefLook=reefLookFromQuery(new URLSearchParams(location.search));
const waterArtSelect=styleControl.querySelector('select')!;
waterArtSelect.value=String(reefLook?REEF_WATER_ART:lvCurtain?LV_WATER_ART:surfaceStyle.value);
document.getElementById('surface')!.parentElement!.before(styleControl);
const transmissionControl=document.createElement('label');
transmissionControl.innerHTML='<span><input id="lip-transmission" type="checkbox" checked> See through wave</span><small>Refracted silhouettes through the upper face and lip. Foam and the thick base stay opaque.</small><span>Wave clarity <output id="wave-clarity-value">80%</output></span><input id="wave-clarity" aria-label="Wave clarity" type="range" min="0" max="1" step="0.05" value="0.8">';
styleControl.after(transmissionControl);
const waterModelControl=document.createElement('label');
waterModelControl.innerHTML='Water model comparison<select id="water-model" aria-label="Water model comparison"><option value="a">A · Current water</option><option value="b">B · Clearwater trial</option><option value="c">C · Photographic</option><option value="d">D · NAGI ocean</option><option value="e">E · web-ocean</option></select><small id="water-model-status" role="status">C is the default with the realistic coast, A with the others. D is C with NAGI’s open ocean around the waves, E with web-ocean’s. Switch at any time to compare.</small>';
transmissionControl.after(waterModelControl);
const waterModelSelect=waterModelControl.querySelector('select')!;
waterModelSelect.value=clearwater.model;
function setWaterModel(value:WaterModel){
 waterChosen=true;nagiFailed=webFailed=false;clearwater.setModel(value);waterModelSelect.value=value;
 const url=new URL(location.href);url.searchParams.set('waterModel',value);history.replaceState(null,'',url);
}
waterModelSelect.addEventListener('change',()=>setWaterModel(isWaterModel(waterModelSelect.value)?waterModelSelect.value:'a'));
const distantOceanControl=document.createElement('label');
distantOceanControl.innerHTML='Distant ocean<select id="distant-ocean" aria-label="Distant ocean"><option value="current">Current water</option><option value="spectral">Spectral ocean · preview</option></select><small>Preview with water model B. Larger swell and wind patches offshore; reef and surf zone retain their current detail.</small><small id="distant-ocean-status" role="status"></small><button type="button" id="distant-ocean-view">Inspect open ocean</button>';
waterModelControl.after(distantOceanControl);
const distantOceanSelect=distantOceanControl.querySelector('select')!;distantOceanSelect.value=openOcean.choice;
distantOceanSelect.addEventListener('change',()=>{
 const choice=distantOceanSelect.value==='spectral'?'spectral':'current';openOcean.setChoice(choice);
 if(choice==='spectral'&&!usesClearwater(clearwater.model))setWaterModel('b');
 const url=new URL(location.href);url.searchParams.set('ocean',choice);history.replaceState(null,'',url);
});
document.getElementById('distant-ocean-view')!.addEventListener('click',()=>selectGameCamera('open-ocean'));
const oceanTuningControl=createOceanControls(openOcean.tuning,value=>{
 openOcean.setTuning(value);openOcean.setChoice('spectral');distantOceanSelect.value='spectral';if(!usesClearwater(clearwater.model))setWaterModel('b');
 const url=new URL(location.href);url.searchParams.set('ocean','spectral');writeOceanTuning(url.searchParams,value);history.replaceState(null,'',url);
});
distantOceanControl.after(oceanTuningControl);
const disposeWaterTrial=(event:PageTransitionEvent)=>{if(!event.persisted){clearwater.dispose();clearwaterGlare.dispose();openOcean.dispose();nagiOcean.dispose();webOcean.dispose();webSky.dispose();}};
window.addEventListener('pagehide',disposeWaterTrial);
if(import.meta.hot)import.meta.hot.dispose(()=>{clearwater.dispose();clearwaterGlare.dispose();openOcean.dispose();nagiOcean.dispose();webOcean.dispose();webSky.dispose();window.removeEventListener('pagehide',disposeWaterTrial);});
/** Water model D or E compiled into a water program that cannot run (past the
 * GPU's texture units, say) would draw no water at all, only the bare seabed:
 * drop back to C's programs and say so. Choosing a water model again retries. */
function nagiProgramsRunnable(){
 for(const m of [water,oceanWater.material]){const program=(renderer.properties.get(m) as {currentProgram?:{diagnostics?:{runnable:boolean}}}).currentProgram;if(program?.diagnostics?.runnable===false)return false;}
 return true;
}
/** The open water's simulations for this frame: the distant-ocean trial, or
 * water model D's NAGI ocean or E's web-ocean, which take its place. */
function prepareOpenWater(at:number,visible:boolean){
 if(!nagiFailed&&nagiWater.programs.on&&!nagiProgramsRunnable()){nagiFailed=true;console.warn('D ocean water could not run on this device and setting; showing C water.');}
 if(!webFailed&&nagiWater.web!.programs.on&&!nagiProgramsRunnable()){webFailed=true;console.warn('E ocean water could not run on this device and setting; showing C water.');}
 const nagi=usesNagiOcean(clearwater.model)&&!nagiFailed;nagiOcean.setActive(nagi);nagiWater.programs.set(nagi);
 const web=usesWebOcean(clearwater.model)&&!webFailed;webOcean.setActive(web);nagiWater.web!.programs.set(web);
 openOcean.prepare(at,openOceanWind,visible&&!nagi&&!web);
 nagiOcean.prepare(at,openOceanWind,camera,visible);
 webOcean.prepare(at,openOceanWind,handedness,camera,visible);
 // E's sky by day (web-ocean has no night): its sun lights E's sea; the environment is baked again from it.
 const daySky=web&&!lightingPresets[lightingName].night;
 webSky.setActive(daySky);setWebOceanSky(sky,daySky);
 webSky.update(lighting.skySun.value,weatherConditions.cover,weatherConditions.dark,at,camera);
 webOceanUniforms.eoSunE.value.copy(webSky.sunIlluminance);webOceanUniforms.eoSunOwn.value=webSky.active?1:0;
 clearwaterGlare.setWebOceanLook(web&&visible); // its picture: web-ocean's bloom, exposure and AgX
 if(webSky.active!==webSkyBaked&&skyReady)applyLighting(lightingName);
}
function updateTransmission(){
 const enabled=(document.getElementById('lip-transmission') as HTMLInputElement).checked;
 seeThroughAmount=enabled?.94:0;setWaterSeeThrough(water,seeThroughAmount,seeMode);
 waveClarity.value=Number((document.getElementById('wave-clarity') as HTMLInputElement).value);
 document.getElementById('wave-clarity-value')!.textContent=`${Math.round(waveClarity.value*100)}%`;
}
function setWaterArt(value:number){
 lvCurtain=value===LV_WATER_ART;reefLook=value===REEF_WATER_ART;if(lvCurtain)value=0;else if(reefLook)value=3;
 // (Reef's lines and sheen are the Clearwater water's: from A, C.)
 if(reefLook&&!usesClearwater(clearwater.model))setWaterModel('c');
 surfaceStyle.value=value;waterArtSelect.value=String(reefLook?REEF_WATER_ART:lvCurtain?LV_WATER_ART:value);
 setWaveDetailIndex(geometry,surfaceStyle.value>=2?arcadeIndex:detailedIndex);
 oceanWater.surfaceStyle.value=surfaceStyle.value>=2?surfaceStyle.value:1;
 const url=new URL(location.href);url.searchParams.set('water',reefLook?String(REEF_WATER_ART):lvCurtain?String(LV_WATER_ART):String([1,2,3,5][surfaceStyle.value]));history.replaceState(null,'',url);
 boostPreview=0;stepBoost(boost,false,false,0);updateTransmission();updateWave();
}
waterArtSelect.addEventListener('change',()=>setWaterArt(Number(waterArtSelect.value)));
document.getElementById('lip-transmission')!.addEventListener('change',updateTransmission);
document.getElementById('wave-clarity')!.addEventListener('input',updateTransmission);
updateTransmission();
const clay=new THREE.MeshStandardMaterial({color:0xb6ccc5,roughness:0.9,side:THREE.DoubleSide});
const wire=new THREE.MeshBasicMaterial({color:0x174d55,wireframe:true,side:THREE.DoubleSide});
const nx=400,nu=280;
// The sheet is built in workers, sharing its arrays, where the page may (cross-origin isolated: wave-sheet-host.ts);
// `?sheetWorker=0` builds it here, `?sheetWorkers=n` sets how many.
const sharedSheet=new URLSearchParams(location.search).get('sheetWorker')!=='0'&&canShareWaveSheet(renderer.getContext());
// Per frame, only the wave columns in view are rebuilt; the rest in turn (wave-column-culling.ts).
const sheetExtent=sheetArray((nx+1)*6,sharedSheet).fill(NaN);
const waveColumns=createWaveColumnCulling(nx,undefined,sheetExtent);let waveViews:THREE.Object3D[]|undefined;
// Dense around the rideable pocket; coarser far along the uninterrupted crest.
function crestX(i:number){return crestSampleX(i,nx,peelPosition(waveLifecycle(time,settings).peelTime,settings));}
const geometry=new THREE.BufferGeometry();
const positions=sheetArray((nx+1)*(nu+1)*3,sharedSheet);geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
const foamWeights=sheetArray((nx+1)*(nu+1),sharedSheet);geometry.setAttribute('foamWeight',new THREE.BufferAttribute(foamWeights,1).setUsage(THREE.DynamicDrawUsage));
const surfaceFlow=sheetArray((nx+1)*(nu+1)*3,sharedSheet);
for(let i=0;i<=nx;i++)for(let j=0;j<=nu;j++){const k=(i*(nu+1)+j)*3;surfaceFlow[k]=crestX(i);surfaceFlow[k+1]=j/nu;surfaceFlow[k+2]=1;}
geometry.setAttribute('surfaceFlow',new THREE.BufferAttribute(surfaceFlow,3));
// The metres early each column breaks over a shoal down the line (line-sections.ts lineLeadAt): the water shader's
// "behind the curl" goes by the wave's own, column by column (water.ts vLead).
const surfaceLead=sheetArray((nx+1)*(nu+1),sharedSheet);geometry.setAttribute('surfaceLead',new THREE.BufferAttribute(surfaceLead,1).setUsage(THREE.DynamicDrawUsage));
const surfaceDistance=sheetArray((nx+1)*(nu+1),sharedSheet);
geometry.setAttribute('surfaceDistance',new THREE.BufferAttribute(surfaceDistance,1).setUsage(THREE.DynamicDrawUsage));
// Where the crest bends round, the surface pattern follows it (wave-surface-distance.ts): its run along the turned
// crest, and each column's frame for it.
const surfaceAlong=sheetArray((nx+1)*(nu+1),sharedSheet);
geometry.setAttribute('surfaceAlong',new THREE.BufferAttribute(surfaceAlong,1).setUsage(THREE.DynamicDrawUsage));
const crestFrame:SurfaceCrestFrame={refZ:0,hand:1,bend:sheetArray(nx+1,sharedSheet),stretch:sheetArray(nx+1,sharedSheet).fill(1),sin:sheetArray(nx+1,sharedSheet),arc:sheetArray(nx+1,sharedSheet)};
const indices:number[]=[];
for(let i=0;i<nx;i++)for(let j=0;j<nu;j++){const a=i*(nu+1)+j,b=a+nu+1;indices.push(a,b,a+1,b,b+1,a+1);}
geometry.setIndex(indices);
// V3 samples a 200 × 140 grid using the same allocated vertex pool. Switching
// back restores every original triangle; contact physics remains full precision.
const detailedIndex=geometry.index!;
const arcadeIndices:number[]=[];
for(let i=0;i<nx;i+=2)for(let j=0;j<nu;j+=2){const a=i*(nu+1)+j,b=a+2*(nu+1);arcadeIndices.push(a,b,a+2,b,b+2,a+2);}
const arcadeIndex=new THREE.BufferAttribute(new Uint32Array(arcadeIndices),1);
if(surfaceStyle.value>=2)geometry.setIndex(arcadeIndex);
// (The worker's normals land in the sheet's own normal attribute, shared with it.)
const sheetNormals=sharedSheet?sheetArray((nx+1)*(nu+1)*3,true):undefined;if(sheetNormals)geometry.setAttribute('normal',new THREE.BufferAttribute(sheetNormals,3));
const waveSheetHost=sheetNormals?createWaveSheetHost(nx,nu,{positions,foamWeights,surfaceFlow,surfaceLead,surfaceDistance,surfaceAlong,crest:crestFrame,normals:sheetNormals,extent:sheetExtent},
 {1:new Uint32Array(detailedIndex.array),2:arcadeIndex.array as Uint32Array},{workers:Number(new URLSearchParams(location.search).get('sheetWorkers'))||sheetWorkerCount(undefined,leanMemory.on),
  slow:import.meta.env.DEV?Number(new URLSearchParams(location.search).get('sheetWorkerSlow')??1):1}):undefined;
if(import.meta.hot)import.meta.hot.dispose(()=>waveSheetHost?.dispose());
const wave=new THREE.Mesh<THREE.BufferGeometry,THREE.Material>(geometry,water);wave.frustumCulled=false;wave.renderOrder=WATER_RENDER_ORDER;scene.add(wave);
// The see-through: three's transmission pass (HIGH) or refraction from the frame drawn so far (screen-refraction.ts).
// `?seeThrough=screen|three` overrides the Graphics setting's choice for one visit (for comparing the two).
const seeThroughCopy=createScreenRefraction(renderer,camera);scene.add(seeThroughCopy.trigger);
// (?backScale=0.5: the see-through's back faces at that share of the resolution whatever the Graphics setting, to compare.)
let backScaleOverride=Number(routeQuery.get('backScale'))||undefined;
// (?seeDepth=0: no distances in the copy for the water's depth check, as before Nov 8; to compare.)
if(routeQuery.get('seeDepth')==='0')seeThroughCopy.depthCheck=false;
let seeThroughOverride=new URLSearchParams(location.search).get('seeThrough');
const OCEAN_GRID=181;
const oceanGeometry=new THREE.PlaneGeometry(1800,1800,OCEAN_GRID-1,OCEAN_GRID-1);oceanGeometry.rotateX(-Math.PI/2);
// Keep the detailed sea around the ride, and extend its outer rows to the
// photographic horizon so distant reef does not appear as bare grey land.
{const vertices=oceanGeometry.attributes.position;
 const horizon=(v:number)=>Math.sign(v)*(Math.abs(v)<=700?Math.abs(v):700+((Math.abs(v)-700)/200)**2*59300);
 for(let i=0;i<vertices.count;i++){vertices.setX(i,horizon(vertices.getX(i)));vertices.setZ(i,horizon(vertices.getZ(i)));}
 oceanGeometry.computeBoundingSphere();}
// Keep the ocean opaque so it is present in the wave's refraction buffer.
const oceanWater=createWater(lighting,clearwaterUniforms,openOceanUniforms,nagiWater);
const contestScene=createContestScene(lighting);scene.add(contestScene.root);
// The heat's rival in the lineup beside the player, taking his priority waves (lineup-rival.ts).
const lineupRival=createLineupRival();
window.addEventListener('beforeunload',()=>contestScene.dispose());
const breakEnvironment=createBreakEnvironment({onPhotoChange:()=>updatePhotoStatus()});waveWorld.add(breakEnvironment.root);
// The very shallow reef in front of a suck and its coral heads (Nias: suck-shelf.ts), in the wave's own coordinates.
const suckShelfVisual=createSuckShelfVisual();waveWorld.add(suckShelfVisual.root);
// The beach cameras' spots kept clear of the coast's houses and palms (scenery-clearance.ts).
const beachClearance=createSceneryClearance(breakEnvironment.root,waveWorld);
// The scene's reflection on the water (water-probe.ts): only the sky, the lights and the coast are in the capture.
const waterProbe=createWaterProbe(renderer,scene),waterProbeOff=new URLSearchParams(location.search).get('probe')==='0';let waterProbeVersion=0;
// LOW holds the water's reflections: the probe makes its first capture and keeps it (until the light or the weather
// changes: applyLighting); no mirror image of the rider.
const liveReflections=()=>!waterProbeOff&&graphics.tier.liveReflections;
const probeCaptures=()=>!waterProbeOff&&(graphics.tier.liveReflections||!waterProbe.ready||waterProbe.stale);
// The surfer's own reflection (surfer-mirror.ts): mirrored about the face at the board each frame.
const surferMirror=createSurferMirror(renderer),mirrorPoint=new THREE.Vector3(),mirrorNormal=new THREE.Vector3();
clearwaterUniforms.cwMirror.value=surferMirror.texture;clearwaterUniforms.cwMirrorMatrix.value=surferMirror.matrix;clearwaterUniforms.cwMirrorCenter.value=surferMirror.center;
// (The open sea stays in it, reflecting only the sky meanwhile: with no water at all the seabed off the beach
// showed through as a brown slope, which the water then mirrored at grazing angles.)
const isolateWaterProbe=()=>{
 const saved:[THREE.Object3D,boolean][]=[],hide=(o:THREE.Object3D)=>{saved.push([o,o.visible]);o.visible=false;};
 for(const o of scene.children)if(o!==sky&&o!==waveWorld&&!(o as THREE.Light).isLight)hide(o);
 for(const o of waveWorld.children)if(o!==breakEnvironment.root&&o!==ocean)hide(o);
 const on=clearwaterUniforms.cwProbeOn.value,mirror=clearwaterUniforms.cwMirrorOn.value,disc=webSkyUniforms.eoSunDisk.value;
 // (E's sun disc left out: the water's glitter is the sun's reflection.)
 clearwaterUniforms.cwProbeOn.value=0;clearwaterUniforms.cwMirrorOn.value=0;webSkyUniforms.eoSunDisk.value=0;
 return ()=>{for(const [o,v] of saved)o.visible=v;clearwaterUniforms.cwProbeOn.value=on;clearwaterUniforms.cwMirrorOn.value=mirror;webSkyUniforms.eoSunDisk.value=disc;};
};
breakEnvironment.configure(settings.profile?.id,settings.profile?.length??480,handedness,rideFinish.active?undefined:settings);
breakEnvironment.bind(waveReef);breakEnvironment.bind(oceanWater.reef);
const reefControls=document.createElement('details');
reefControls.innerHTML='<summary>Reef & coastline</summary><label><input id="reef-visible" type="checkbox" checked> Show local seabed and scenery</label><p id="reef-description"></p><label for="coast-scenery">Coastal background</label><select id="coast-scenery"><option value="real">Real terrain</option><option value="toon">Stylized</option><option value="photo">Photographic</option><option value="3d">Original 3D</option></select><small id="coast-photo-status" aria-live="polite"></small><button id="reef-overview">Explore reef from above</button><button id="reef-underwater">Inspect underwater terrain</button><button id="coast-view">Face the coast from the lineup</button><small>Drag to orbit. Restore surf camera to return to riding.</small>';
breakControls.after(reefControls);
const coastSceneryControl=reefControls.querySelector<HTMLSelectElement>('#coast-scenery')!;
function updatePhotoStatus(){
 const status=document.getElementById('coast-photo-status');if(!status)return;
 const source=breakEnvironment.photoSource;
 const real=breakEnvironment.realStatus;if((breakEnvironment.scenery==='real'||breakEnvironment.scenery==='toon')&&real!=='off'){status.textContent=real==='ready'?'Terrain: AWS Terrain Tiles (open data); map features © OpenStreetMap contributors (ODbL); textures: Poly Haven (CC0).':real==='failed'?'Terrain unavailable — original 3D scenery is active.':'Loading real terrain…';return;}
 status.textContent=breakEnvironment.scenery==='3d'?'Original 3D scenery restored.':breakEnvironment.photoStatus==='ready'?`${source?.label}.`:breakEnvironment.photoStatus==='failed'?'Photo unavailable — original 3D scenery is active.':'Loading location photograph…';
}
coastSceneryControl.value=readCoastScenery(new URLSearchParams(location.search),localStorage);
breakEnvironment.setScenery(coastSceneryControl.value as CoastScenery);
/** Until the player picks a water model, the water follows the scenery (defaultWaterModel). */
function followCoastWater(){if(waterChosen)return;const m=defaultWaterModel(coastSceneryControl.value);const v=openOcean.choice==='spectral'&&m==='a'?'b':m;if(clearwater.model!==v){clearwater.setModel(v);waterModelSelect.value=v;}}
coastSceneryControl.addEventListener('change',()=>{
 const choice=coastSceneryControl.value as CoastScenery;breakEnvironment.setScenery(choice);saveCoastScenery(choice,localStorage);followCoastWater();
 const url=new URL(location.href);url.searchParams.set('scenery',choice);history.replaceState(null,'',url);updateWave();
});
window.addEventListener('beforeunload',()=>breakEnvironment.dispose());
for(const [value,label] of [['open-ocean','Open ocean · comparison'],['reef','Reef & coastline overview'],['underwater','Underwater reef'],['coast','Coastline from the water'],['coastal','Coastal surf · scenery view']]){const o=document.createElement('option');o.value=value;o.textContent=label;document.getElementById('camera')!.append(o);}
reefControls.querySelector<HTMLInputElement>('#reef-visible')!.addEventListener('change',()=>updateWave());
for(const [button,view] of [['reef-overview','reef'],['reef-underwater','underwater'],['coast-view','coast']])reefControls.querySelector('#'+button)!.addEventListener('click',()=>{cameraControl.value=view;setCamera(view);});

oceanWater.surfaceStyle.value=surfaceStyle.value>=2?surfaceStyle.value:1;
const ocean=new THREE.Mesh(oceanGeometry,oceanWater.material);ocean.position.y=-0.23;scene.add(ocean);
// (Built in the sheet's worker too: its arrays on shared memory.)
if(waveSheetHost){for(const name of ['position','normal']){const a=oceanGeometry.attributes[name],shared=sheetArray(a.array.length,true);shared.set(a.array);oceanGeometry.setAttribute(name,new THREE.BufferAttribute(shared,3));}
 waveSheetHost.shareSea(oceanGeometry.attributes.position.array as Float32Array,oceanGeometry.attributes.normal.array as Float32Array,oceanGeometry.index!.array as Uint16Array|Uint32Array,OCEAN_GRID);}
ocean.geometry.setAttribute('surfaceDistance',new THREE.BufferAttribute(new Float32Array(oceanGeometry.attributes.position.count),1));
ocean.geometry.setAttribute('foamWeight',new THREE.BufferAttribute(new Float32Array(oceanGeometry.attributes.position.count),1));
ocean.geometry.setAttribute('surfaceFlow',new THREE.BufferAttribute(new Float32Array(oceanGeometry.attributes.position.count*3),3));
ocean.geometry.setAttribute('surfaceLead',new THREE.BufferAttribute(new Float32Array(oceanGeometry.attributes.position.count),1));
const foamCount=1500;const foamPositions=sheetArray(foamCount*3,!!waveSheetHost);waveSheetHost?.shareFoam(foamPositions,foamCount);const foamGeometry=new THREE.BufferGeometry();foamGeometry.setAttribute('position',new THREE.BufferAttribute(foamPositions,3));
const foamMaterial=new THREE.PointsMaterial({color:0xe1f6ed,size:0.12,transparent:true,opacity:0.65,depthWrite:false});
foamMaterial.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(length(gl_PointCoord-vec2(.5))>.5)discard;');};
foamMaterial.customProgramCacheKey=()=> 'round-lip-droplets-v1';
const foam=new THREE.Points(foamGeometry,foamMaterial);foam.frustumCulled=false;scene.add(foam);
const impactWhitewater=createWhitewater();scene.add(impactWhitewater.mesh);
// A section down the line (line-sections.ts): its two arms' whitewater, each from its own landing edge.
const sectionWhitewater=[createWhitewater({count:2500,exterior:false}),createWhitewater({count:2500,exterior:false})];
for(const w of sectionWhitewater)w.material.uniforms.foamTint=impactWhitewater.mesh.material.uniforms.foamTint;
// The main wave remains visible while the rider visits the offshore secret set.
const mainWaveExterior=createExteriorImpact(impactWhitewater.mesh.material.uniforms.foamTint);
const crestSpray=createCrestSpray();scene.add(crestSpray.mesh);
// (NATURAL CREST's crumbling lip, crest-crumble.ts: the whitewater's own foam.)
const crestCrumble=createCrestCrumble();crestCrumble.material.uniforms.foamTint=impactWhitewater.mesh.material.uniforms.foamTint;
// A torn lip's chandeliers (chandeliers.ts): Beran's.
const chandeliers=createChandeliers();chandeliers.material.uniforms.spraySun=lighting.skySun;
// Explosion B: the big white wall behind the curl (impact-wall.ts).
// The wave pool's air section clapping straight up (pool-clap-spray.ts).
const poolClap=createPoolClapSpray();
const impactWall=createImpactWall();poolClap.material.uniforms.foamTint=impactWhitewater.mesh.material.uniforms.foamTint;impactWall.material.uniforms.spraySun=lighting.skySun;impactWall.material.uniforms.wallTint=impactWhitewater.mesh.material.uniforms.foamTint;
const barrelSpit=createBarrelSpit();scene.add(barrelSpit.mesh);
// Blowout plume and the white-out when the camera is swallowed by it.
const blowoutMist=createBlowoutMist();scene.add(blowoutMist.points);let blowoutShake=0,lastBlowoutId=0,lastBlowoutFired=-1,lastBlowoutState:unknown;
// Nature mode visuals: the odd gull overhead, and mist streaming past in the barrel.
const natureGulls=createNatureGulls();scene.add(natureGulls.root);
const barrelMist=createBarrelMist();scene.add(barrelMist.points);
if(import.meta.hot)import.meta.hot.dispose(()=>{natureGulls.dispose();barrelMist.dispose();});
const blowoutWhiteout=document.body.appendChild(Object.assign(document.createElement('div'),{id:'blowout-whiteout'}));
Object.assign(blowoutWhiteout.style,{position:'fixed',inset:'0',background:'radial-gradient(ellipse at 50% 55%,rgba(250,253,255,.96),rgba(236,244,248,.88))',opacity:'0',pointerEvents:'none',zIndex:'5'});
const arcadeCrest=createArcadeCrest();
// V4 · LV curtain's crest mist (crest-mist.ts).
const crestMist=createCrestMist();
// V5 · Wind & light's lip veil at the heavy reefs (water-v5.ts V5_CURTAIN): spray blown up and back off the lip.
const lipVeil=createCrestMist(LIP_VEIL,'V5 lip veil');
for(const spray of [crestSpray,barrelSpit])spray.mesh.material.uniforms.spraySun=lighting.skySun;
const hiddenVisual=createHiddenPathVisual(lighting,clearwaterUniforms,nagiWater);waveWorld.add(hiddenVisual.root);
breakEnvironment.bind(hiddenVisual.water.reef);
// Pipeline's fork (wave-fork.ts): the inside branch's wave, and the path the rider takes at the split.
const waveFork=createWaveFork(),forkVisual=createForkVisual(lighting,clearwaterUniforms,nagiWater);waveWorld.add(forkVisual.root);
breakEnvironment.bind(forkVisual.water.reef);
const prepareFork=()=>waveFork.prepare(settings,settings.profile&&!settings.secret?breakForkX(settings.profile):undefined);
/** The wave under the rider: the secret wave, a fork's inside branch, or the break's wave. */
const rideWaveSettings=()=>waveFork.settings(hiddenPath.settings(settings));
// A point break's set, breaking: the waves ahead of the ridden one and behind it (lineup-waves.ts).
const lineupWaves=createLineupWaves(lighting,clearwaterUniforms,impactWhitewater.mesh.material.uniforms.foamTint,nagiWater);waveWorld.add(lineupWaves.root);for(const w of lineupWaves.waters)breakEnvironment.bind(w.reef);
// The wave pool's wedge crumbling: the cross wave's white thrown back at the surfer (pool-wedge-crumble.ts).
const poolCrumble=createPoolWedgeCrumble();poolCrumble.material.uniforms.foamTint=impactWhitewater.mesh.material.uniforms.foamTint;waveWorld.add(poolCrumble.points);
const softParticles=createSoftParticles(renderer,scene,camera,[sky,foam,impactWhitewater.mesh,...sectionWhitewater.map(w=>w.mesh),mainWaveExterior.mesh,crestSpray.mesh,barrelSpit.mesh,arcadeCrest.mesh,crestMist.mesh,lipVeil.mesh,chandeliers.mesh,impactWall.mesh]);
for(const material of [impactWhitewater.mesh.material,crestSpray.mesh.material,barrelSpit.mesh.material,arcadeCrest.mistMaterial,chandeliers.material,impactWall.material])softParticles.attach(material);
softParticles.attach(barrelSpit.cloudMaterial,.8);
softParticles.attach(impactWhitewater.exteriorMaterial!,.4);
// The occasional rainbow (rainbow.ts): one wave in five at its breaks, in any weather, never at night; it fades in and out
// between waves. On the far plane after everything opaque; kept out of the soft-particle depth (?rainbow=1|0: review).
const rainbow=createRainbow(lighting);scene.add(rainbow.mesh);softParticles.exclude(rainbow.mesh);
if(import.meta.env.DEV)(window as Window&{__breakwaterRainbow?:unknown}).__breakwaterRainbow=rainbow; // (dev: inspect it from the console)
const rainbowForce=rainbowOverride(routeQuery);
function syncRainbow(now:number,snap=false){
 rainbow.update(now/1000,!lightingPresets[lightingName].night&&(rainbowForce??waveHasRainbow(settings.profile?.id,settings.waveVariant)),weatherConditions.cover,sky.visible&&cameraControl.value!=='underwater',handedness,snap);
 setData(document.documentElement,'rainbow',rainbow.strength>=1?'on':rainbow.strength>0?'fading':'off');
}
for(const w of sectionWhitewater)softParticles.attach(w.material);
softParticles.attach(crestCrumble.material);softParticles.exclude(crestCrumble.points);
softParticles.attach(poolClap.material);softParticles.attach(poolCrumble.material);
softParticles.attach(mainWaveExterior.material,.4);
softParticles.exclude(lineupWaves.whitewater.mesh);softParticles.attach(lineupWaves.whitewater.material,.6);
softParticles.leaveOutDryLand(breakEnvironment.root);
const diagnostics=document.createElement('details');
diagnostics.innerHTML='<summary>Render diagnostics</summary><label><input id="soft-particles" type="checkbox" checked> Soft foam intersections</label><pre id="frame-profile">Collecting timings…</pre><small>CPU timings, not GPU time. Soft blending adds one depth pass. Recent 120 samples.</small>';
document.querySelector('aside')!.append(diagnostics);
// Draws, triangles and CPU time per render pass while the panel is open (render-pass-stats.ts).
const passProfile=document.createElement('pre');passProfile.id='render-pass-profile';diagnostics.querySelector('#frame-profile')!.after(passProfile);
const renderPasses=createRenderPassStats(renderer,()=>diagnostics.open,passProfile);
document.getElementById('soft-particles')!.addEventListener('change',e=>{softParticles.enabled=(e.target as HTMLInputElement).checked;});
/** Applies the Graphics setting's pixel ratio and passes (on a change, and as AUTO moves). */
function applyGraphics(){
 if(renderer.getPixelRatio()!==graphics.pixelRatio())renderer.setPixelRatio(graphics.pixelRatio());
 renderer.transmissionResolutionScale=graphics.tier.transmission;
 if(softParticles.enabled!==graphics.tier.softParticles){softParticles.enabled=graphics.tier.softParticles;(document.getElementById('soft-particles') as HTMLInputElement).checked=softParticles.enabled;}
 setRoughDiffuse(graphics.tier.roughDiffuse);
 setCoastGi(graphics.tier.coastGi);setLineupDeep(graphics.tier.deepSets);
}
applyGraphics();
const setGraphics=(quality:GraphicsQuality)=>{graphics.quality=quality;saveGraphicsQuality(graphicsStorage,quality);applyGraphics();};
let barrelAerosolLayer='all';
if(import.meta.env.DEV){
 const layerControl=document.createElement('label');layerControl.textContent='Barrel aerosol inspection';
 const layerSelect=document.createElement('select');
 for(const [value,label] of [['all','All layers'],['none','Water surface only'],['impact','Internal impact and spit'],['crest','Crest feather and mist'],['breaking','Breaking whitewater']]){
  const option=document.createElement('option');option.value=value;option.textContent=label;layerSelect.append(option);
 }
 layerControl.append(layerSelect);diagnostics.append(layerControl);
 layerSelect.onchange=()=>{barrelAerosolLayer=layerSelect.value;updateWave();};
}

renderer.info.autoReset=false;
// Mirror the complete local water world, never just the surface geometry.
waveWorld.add(wave,ocean,foam,impactWhitewater.mesh,...sectionWhitewater.map(w=>w.mesh),crestCrumble.points,mainWaveExterior.mesh,crestSpray.mesh,barrelSpit.mesh,arcadeCrest.mesh,crestMist.mesh,lipVeil.mesh,chandeliers.mesh,impactWall.mesh,poolClap.points);
// A-frame breaks: the wave and its effects reflected about the peak (a-frame-mirror.ts).
const aFrameMirror=createAFrameMirror([wave,foam,impactWhitewater.mesh,...sectionWhitewater.map(w=>w.mesh),crestCrumble.points,mainWaveExterior.mesh,crestSpray.mesh,barrelSpit.mesh,arcadeCrest.mesh,crestMist.mesh,lipVeil.mesh,chandeliers.mesh,impactWall.mesh]);waveWorld.add(aFrameMirror.root);
// (Not the lineup's waves: seen from behind, the player's usual view of the set ahead, their whitewater faces showed
// through their backs as a milky band. A broken wave's back is opaque with bubbles.)
seeThroughCopy.addSheets(wave,aFrameMirror.root,hiddenVisual.root,forkVisual.root);
// Soft foam depth: mirrored effects stay out like their sources, and both wave
// halves write depth only on their own side of the peak. Otherwise the unclipped
// halves and billboard rectangles cut hard straight edges through the whitewater.
softParticles.exclude(...[foam,impactWhitewater.mesh,...sectionWhitewater.map(w=>w.mesh),crestCrumble.points,mainWaveExterior.mesh,crestSpray.mesh,barrelSpit.mesh,arcadeCrest.mesh,crestMist.mesh,lipVeil.mesh,chandeliers.mesh,impactWall.mesh].map(o=>aFrameMirror.copyOf(o)!));
softParticles.clip([wave,aFrameMirror.copyOf(wave)!],aFrameMirror.clipMaterial);


const finishScene=createRideFinishScene();waveWorld.add(finishScene.root);
const finishHud=createRideFinishHud(()=>{if((isTourMode||careerEventId)&&heat.finished){leaveFinishedHeat();return;}if(isFreeSurf){startFreeSurfRide();return;}startCompetitionRide();},()=>({nextLabel:isTourMode?'Return to tour hub ↗':careerEventId?'Return to event draw ↗':undefined,draw:careerDrawUrl(),season:`/results/?surferId=${heat.entrants[0].surferId}&circuit=${routeCircuit}`}),{worldTour:()=>isTourMode||!!careerEventId});
let environment:THREE.WebGLRenderTarget|undefined;
let riderRimColor:readonly number[]|undefined; // (moonlight's rim round the rider: rider-moon-rim.ts)
// One baker for every lighting change: a new generator each time compiled its blur shader again, a 3-27 ms
// hitch on the main thread (the Cloudbreak finish swaps the lighting mid-ride). It keeps a 256 px source cube.
let skyBaker:THREE.PMREMGenerator|undefined;
function applyLighting(name:LightingPreset){
 lightingName=name;
 // At a break the sun (or moon) stands where it really is for the time of day (sun-position.ts): Snapper's sun sets
 // in the west over Kirra, not out over the Pacific. An A-frame's other shoulder keeps the native coast, so its sky.
 const breakId=settings.profile?.id,sunHand=breakId&&isAFrameBreak(breakId)?BREAK_CONFIG[breakId].hand:handedness;
 setSkyLighting(lighting,name,handedness,breakId?breakSkySun(breakId,sunHand,name):undefined);const p=lightingPresets[name],conditions=weatherConditions;
 document.documentElement.dataset.timeOfDay=name; // HUD glows retint for sunset and night
 clearwaterGlare.setGrade(lightingGradeOf(name),name==='afternoon'); // golden hour's warm white balance; E's sunset gold
 setEffectLight(p.effect,conditions.dark); // wake, spray and whitewater follow the light
 lighting.weatherSky.value.set(1,conditions.cover,conditions.dark,conditions.cloudSpeed);
 breakEnvironment.setPhotoLighting(Math.max(conditions.dark,p.night*.8));breakEnvironment.setFirelight(p.night);
 lighting.weatherSun.value=conditions.sun;
 lighting.weatherWind.value.set(...weatherWind(weatherSelection,1,forecastWind));
 for(const option of Array.from(windControl.querySelector('select')!.options)){if(option.value!=='calm')option.text=option.text.replace(/^\d+ kn/,`${weatherConditions.knots||WEATHER_PRESETS[weatherSelection.preset].knots} kn`);}
 light.position.copy(lighting.skySun.value).multiplyScalar(100);light.color.setHex(p.key);keyLight=p.intensity*conditions.sun;light.intensity=keyLight*cloudShadow.key;
 shadowSun.position.copy(light.position);shadowSun.color.copy(light.color);shadowSun.intensity=light.intensity;cloudShadow.invalidate();
 // Cloud cover removes the direct key, but still illuminates the rider from a broad sky.
 fill.intensity=(enhancedLighting?.75:1.2)*conditions.diffuseFill*(1-.55*p.night);scene.environmentIntensity=(enhancedLighting?.8:1)*conditions.fill*(1-.6*p.night);
 fill.color.setHex(p.fill).lerp(new THREE.Color(0xd7dce0),conditions.dark);
 fill.groundColor.setHex(0x29777a).lerp(new THREE.Color(0x78807f),conditions.dark);
 // A glowing sea by night lights the rider from below (moonlight's glowFill): the fill's ground colour, and the sea in
 // the reflections (baked below).
 const glowFill=(p as {glowFill?:{sky:number;ground:number;intensity:number;environment:number;sea:[number,number,number];rim:number[]}}).glowFill;
 riderRimColor=glowFill?.rim;
 if(glowFill){fill.color.setHex(glowFill.sky);fill.groundColor.setHex(glowFill.ground);fill.intensity=glowFill.intensity;scene.environmentIntensity=glowFill.environment;}
 renderer.toneMappingExposure=p.exposure*conditions.exposure;
 weatherFog.color.setRGB(.57,.69,.77).lerp(new THREE.Color(.14,.19,.23),conditions.dark).lerp(new THREE.Color(.03,.05,.1),p.night);
 if(p.disc[0]>0&&!p.night)weatherFog.color.lerp(new THREE.Color().fromArray(p.horizon),.75); // sunset haze
 weatherFog.density=conditions.haze;
 breakEnvironment.setHaze(weatherFog.color);wavePoolStage?.setHaze(weatherFog.color);
 const foamHex=foamOf(name); // (sunset's whitewater peach, not its orange key)
 foamMaterial.color.setHex(foamHex).multiply(breakLight.value);
 impactWhitewater.mesh.material.uniforms.foamTint.value.setHex(foamHex);
 crestSpray.mesh.material.uniforms.tint.value.setHex(foamHex);crestSpray.mesh.material.uniforms.night.value=p.night;arcadeCrest.mistMaterial.uniforms.night.value=p.night;
 barrelSpit.mesh.material.uniforms.tint.value.setHex(foamHex);
 // Bake the sky only, never the wave itself. Release the previous target.
 weatherClouds.update(renderer,true);
 const skyScene=new THREE.Scene();const bakeSky=sky.clone();bakeSky.position.set(0,0,0);skyScene.add(bakeSky);
 // (The glowing sea under the horizon, in the reflections only.)
 const glowSea=glowFill?new THREE.Mesh(new THREE.SphereGeometry(800,32,8,0,Math.PI*2,Math.PI/2+.01,Math.PI/2-.01),new THREE.MeshBasicMaterial({color:new THREE.Color().setRGB(...glowFill.sea),side:THREE.BackSide})):undefined;
 if(glowSea)skyScene.add(glowSea);
 // (Without E's sun disc: the key light is the sun.)
 const disc=webSkyUniforms.eoSunDisk.value;webSkyUniforms.eoSunDisk.value=0;webSkyBaked=webSky.active;
 skyBaker??=new THREE.PMREMGenerator(renderer);const next=skyBaker.fromScene(skyScene,.02);webSkyUniforms.eoSunDisk.value=disc;
 scene.environment=next.texture;environment?.dispose();environment=next;
 if(glowSea){glowSea.geometry.dispose();(glowSea.material as THREE.Material).dispose();}
 waterProbe.refresh(); // the water's mirror of the sky and coast, in the new light (LOW holds it otherwise)
}
const lightingControl=document.createElement('label');
lightingControl.innerHTML='Lighting<select id="lighting"><option value="morning">Morning</option><option value="midday" selected>Midday</option><option value="golden">Golden Hour</option><option value="afternoon">Afternoon Glow</option><option value="moonlight">Moonlight</option></select>';
document.getElementById('surface')!.parentElement!.before(lightingControl);
lightingControl.querySelector('select')!.addEventListener('change',e=>applyLighting((e.target as HTMLSelectElement).value as LightingPreset));
// ?lighting=golden|afternoon|moonlight lets a special stage open in golden hour, at sunset or by moonlight.
// The pause menu's time of day is saved; a stage URL overrides it for that visit.
const LIGHTING_STORAGE='breakwater.timeOfDay';
const savedLighting=(()=>{try{return localStorage.getItem(LIGHTING_STORAGE);}catch{return null;}})();
const routeLighting=routeQuery.get('lighting')??savedLighting;
if(routeLighting&&routeLighting in lightingPresets)(document.getElementById('lighting') as HTMLSelectElement).value=routeLighting;
function setTimeOfDay(next:LightingPreset){(document.getElementById('lighting') as HTMLSelectElement).value=next;applyLighting(next);try{localStorage.setItem(LIGHTING_STORAGE,next);}catch{}}
applyLighting((document.getElementById('lighting') as HTMLSelectElement).value as LightingPreset);skyReady=true;
function setWeather(next:WeatherSelection){
 weatherSelection=sanitizeWeather(next);weatherConditions=resolveWeather(weatherSelection);windPreset=weatherConditions.wind;
 windControl.querySelector('select')!.value=windPreset;
 saveWeather(weatherSelection,localStorage);
 const url=new URL(location.href);url.searchParams.set('weather',weatherSelection.preset);url.searchParams.set('clouds',weatherSelection.clouds);url.searchParams.set('wind',weatherSelection.wind);history.replaceState(null,'',url);
 applyLighting((document.getElementById('lighting') as HTMLSelectElement).value as LightingPreset);
 updateWave();
}
// Neutral scale mannequin: intentionally not a character or physics implementation.
const marker=new THREE.Group();const orange=new THREE.MeshStandardMaterial({color:0xe58342,roughness:0.65});
const body=new THREE.Mesh(new THREE.CapsuleGeometry(0.19,0.73,4,8),orange);body.position.y=1.1;marker.add(body);
const head=new THREE.Mesh(new THREE.SphereGeometry(0.13,12,8),orange);head.position.y=1.67;marker.add(head);
for(const x of [-0.15,0.15]){const leg=new THREE.Mesh(new THREE.CapsuleGeometry(0.07,0.52,4,8),orange);leg.position.set(x,0.39,0);marker.add(leg);}
const board=new THREE.Mesh(new THREE.SphereGeometry(1,24,12),new THREE.MeshStandardMaterial({color:0xffeee0}));board.scale.set(0.28,0.055,0.95);marker.add(board);scene.add(marker);
waveWorld.add(marker);
const markerControl=document.createElement('label');
markerControl.innerHTML='<span><input id="barrel-marker" type="checkbox"> Move scale figure inside barrel</span><small>Visual transmission test only · not surfing physics.</small>';
transmissionControl.after(markerControl);
document.getElementById('barrel-marker')!.addEventListener('change',()=>updateWave());
(document.getElementById('camera') as HTMLSelectElement).add(new Option('Across lip · transmission test','transmission'));
(document.getElementById('camera') as HTMLSelectElement).add(new Option('Behind wave · clarity check','back-wave'));
const renderedWaterContact=createRenderedFaceProjector(geometry,nx,nu);
// Gameplay always uses the previous slimmer body and its refined V4 motion.
// Old bookmarked Tripo query parameters must not reload the muscular surface.
const surferLab=createSurferLab();waveWorld.add(surferLab.root);surferLab.enabled=false;waveWorld.add(lineupRival.root);
// Moonlight round the rider's outline by night (rider-moon-rim.ts); his materials are patched as they appear.
const riderMoonRim=createRiderMoonRim();let riderRimTick=0;
// In the GROM tier (its sessions and the GROM COMP) the player is a grom: drawn at grom size.
if(ladderTier==='grom'||isTourMode&&routeCircuit==='grom')surferLab.bodyScale=GROM_SCALE;
// Wipeouts thrown up the beach land on the real coast's sand (surf-wipeout.ts).
// Teahupoʻo's reef flat inside its end bowl, a few inches under the sea (teahupoo-dry-reef.ts): ground for the fins and a
// wipeout. (The water draws the reef there as it is: no mesh of its own.)
let dryReef:DryReef|undefined;
/** The reef flat's top at a wave-local point: on the reef, not out over the pass (the seabed the water draws there). */
function reefFlatAt(x:number,z:number){const top=dryReef?dryReefHeight(dryReef,x,z):undefined;return top!==undefined&&(breakEnvironment.seabedAt(x,z)??0)>=TEAHUPOO_DRY_REEF.pass?top:undefined;}
/** The ground at a wave-local point: the shown coast's, or the reef flat above it. */
function rideGround(x:number,z:number){const g=breakEnvironment.groundAt(x,z),r=reefFlatAt(x,z);return r===undefined?g:Math.max(g??-Infinity,r);}
surferLab.wipeout.setGround(rideGround);
// One surge field per rock the coast stands in the surf, rebuilt when the coast's rocks change.
let rockSurges:ReturnType<typeof createRockSurge>[]=[],rockSolids:unknown;
function syncRockSurges(){
 const solids=breakEnvironment.solids;if(solids===rockSolids)return;rockSolids=solids;
 for(const r of rockSurges)r.dispose();
 // The coast's own shorebreak drives the water round them between the main waves.
 const look=settings.profile?REAL_COASTS[settings.profile.id]?.shore:undefined;
 rockSurges=solids.map(s=>{const r=createRockSurge({poly:s.poly,bounds:s.bounds,ground:(x,z)=>breakEnvironment.groundAt(x,z)},look?{period:look.period??14,height:look.breaker??1,root:s.root,seaward:s.axis,p:s.shoreP}:undefined);waveWorld.add(r.root);return r;});
}
if(import.meta.hot)import.meta.hot.dispose(()=>{for(const r of rockSurges)r.dispose();});
const airLens=createAirLens(renderer,scene,camera,surferLab.focusSubjects),airLensFocus=new THREE.Vector3();
airLens.enabled=new URLSearchParams(location.search).get('airDof')!=='0';
// Motion blur on the rider through tricks (src/trick-motion-blur.ts): on unless switched off in the pause menu.
const trickBlur=createTrickMotionBlur(renderer,camera,surferLab.focusSubjects),trickBlurStorage=(()=>{try{return localStorage;}catch{return undefined;}})();
trickBlur.enabled=readTrickBlur(trickBlurStorage,new URLSearchParams(location.search));let trickBlurStrength=0;
// The filmed views' lens (cine-lens.ts): on while one of them is driving the camera (updateSurfCamera), eased.
const cineLens=createCineLens(),cineFocusPoint=new THREE.Vector3(),filmedNearDirection=new THREE.Vector3();let cineView=false,devCine:boolean|undefined;
const setTrickBlur=(enabled:boolean)=>{trickBlur.enabled=enabled;saveTrickBlur(trickBlurStorage,enabled);};
// The pause menu's Film Grain and Depth Of Field (cine-lens.ts): off, the filmed views lose their grain, and the lens
// its blur (the background softening, the long-lens beach cameras, the focus pull on big airs; the air haze stays).
let filmGrain=readLensEffect(trickBlurStorage,'grain'),depthOfField=readLensEffect(trickBlurStorage,'dof');
// Fly Around's own lens, FILM or CLEAR (cine-lens.ts, FLY_LOOK), whatever those two say.
let flyLook=readFlyLook(trickBlurStorage);const flyLens=createCineLens();
/** A replay's long lens (pool-lens.ts), focused on the rider as replayed (his board, as the replay camera frames him):
 * the background behind him out of focus. At every break (the user, Nov 25 2026: "add DOF to replays"; it was the wave
 * pool's alone): the instant replay minds the pause menu's Depth Of Field, a cutting-room shot its own tick. The pool's
 * grain stays the pool's, minding Film Grain. */
const replayLens=createCineLens();let studioDof=true;
function poolReplayLens(){
 // (And V6 · Reef's grade, at every break: reef-look.ts.)
 replayLens.grade=reefLook?1:0;
 const dof=studio?.active?studioDof:depthOfField;
 if(!isWavePool&&!dof){replayLens.dof=0;replayLens.grainAll=0;return reefLook?replayLens:undefined;}
 camera.updateMatrixWorld();surferLab.focusSubjects[0].getWorldPosition(cineFocusPoint);cineFocusPoint.y+=.6;
 return holdPoolLens(replayLens,-cineFocusPoint.applyMatrix4(camera.matrixWorldInverse).z,isWavePool&&filmGrain,dof);
}
const setFlyLook=(look:FlyLook)=>{flyLook=look;saveFlyLook(trickBlurStorage,look);};
if(import.meta.hot)import.meta.hot.dispose(()=>trickBlur.dispose());
let inspectAirLens=false,inspectSuperLanding=false;
let inspectSuperMotion:'rising'|'falling'|undefined;
surferLab.enhancedLighting=enhancedLighting;
for(const material of surferLab.sprayMaterials)softParticles.attach(material,.065);
// The spray cloud's puffs are big: fading only at contact cut them off flat where they fell into the face.
softParticles.attach(surferLab.sprayCloudMaterial,.6);
softParticles.exclude(...surferLab.sprayMeshes); // spray must not fade against its own depth
const lookControl=document.createElement('label');
lookControl.innerHTML='Surfer lighting comparison<select id="surfer-look"><option value="baseline">V3 look · baseline materials</option><option value="r186">r186 · wet skin + sun shadows</option></select><small>Both use Three.js r186. Changes lighting only; motion and wave art stay unchanged.</small>';
lightingControl.after(lookControl);
lookControl.querySelector('select')!.value=enhancedLighting?'r186':'baseline';
lookControl.querySelector('select')!.addEventListener('change',e=>{
 enhancedLighting=(e.target as HTMLSelectElement).value==='r186';
 renderer.shadowMap.enabled=enhancedLighting;shadowSun.visible=enhancedLighting;light.visible=!enhancedLighting;
 surferLab.enhancedLighting=enhancedLighting;
 applyLighting((document.getElementById('lighting') as HTMLSelectElement).value as LightingPreset);
 const url=new URL(location.href);if(enhancedLighting)url.searchParams.set('look','r186');else url.searchParams.delete('look');history.replaceState(null,'',url);
});
const surferPanel=document.createElement('details');surferPanel.open=true;
surferPanel.innerHTML=`<summary>Surfer · phase 1 contact lab</summary><p>Placement test only—not riding physics. Green points sample the face; amber lines show board/probe separation.</p><label><input id="surfer-enabled" type="checkbox"> Show test surfer</label><label>Along wave / ahead of pocket<input id="surfer-offset" aria-label="Surfer pocket offset" type="range" min="-8" max="18" step=".5" value="6"></label><label>Line · low to high on face<input id="surfer-line" aria-label="Surfer face line" type="range" min=".16" max=".27" step=".001" value=".20"></label><label>Board heading<input id="surfer-heading" aria-label="Surfer heading" type="range" min="-30" max="30" step="1" value="0"></label><label><input id="surfer-probes" type="checkbox" checked> Contact probes</label><div class="buttons"><button id="surfer-reset">Start / reset test</button><button id="surfer-focus">Focus surfer</button></div><pre id="surfer-readout">Start the contact test to inspect the board.</pre>`;
document.querySelector('aside .badge')!.after(surferPanel);
surferPanel.querySelector('summary')!.textContent='Surfer · carving laboratory';
const visualControls=document.createElement('div');
visualControls.innerHTML='<label>Surfer model<select id="surfer-model"><option value="authored">V4 · authored surfer + board tilt</option><option value="imported" selected>V3 · live body</option><option value="procedural">Procedural rider · animated baseline</option></select></label><small id="surfer-model-status"></small><button id="surfer-preview">Preview humanoid on wave</button>';
surferPanel.querySelector('summary')!.after(visualControls);


if(v4Requested){(document.getElementById('surfer-model') as HTMLSelectElement).value='authored';surferLab.visual='authored';document.querySelector('header small')!.textContent='BREAKWATER / V4';}
document.getElementById('surfer-model')!.addEventListener('change',()=>{
 stopRide();surferLab.visual=(document.getElementById('surfer-model') as HTMLSelectElement).value as SurferVisual;updateSurfer();
});
const rideControls=document.createElement('div');
rideControls.innerHTML=`<p>Load the rail, carry speed through the bottom turn, release into the climb, then carve down. A / D: opposite rails · W / S: front / back foot · Shift: compress · Space: pause.</p><label>Controller<select id="surfer-controller"><option value="dynamic">Momentum · experimental</option><option value="baseline">Assisted · previous baseline</option></select></label><small>Momentum integrates gravity, drag and grip. Contact still follows the moving face; V4 includes lip aerials; no free buoyancy simulation.</small><button id="surfer-ride">Start / restart ride</button><button id="surfer-stop">Contact mode</button><label>Rail pressure · down / up face<input id="surfer-rail" aria-label="Rail pressure" type="range" min="-1" max="1" step=".05" value="0"></label><label><input id="surfer-follow" type="checkbox" checked> Follow rider</label><pre id="ride-readout">Ready · start a ride to test carving.</pre>`;
surferPanel.querySelector('summary')!.after(rideControls);
// Comparing air speeds (?airspeed=, surf-carve-time.ts): say which this tab is, on screen and in its tab title.
if(AIR_SPEED_OVERRIDE!==null)document.title=`Airs ${Math.round(AIR_SPEED_OVERRIDE*100)}% · ${document.title}`;
const slowMoControl=document.createElement('label');
slowMoControl.innerHTML='<input id="square-slowmo" type="checkbox"> Square / Circle bullet time · 28% speed (off: carves run at real speed, like the arcade classics)<small style="display:block">Automatic in grounded face turns: hold Square / Q or Circle / E to stretch the action and carve beyond the lip. The wave, surfer and spray share the slower clock; release eases back to real time.</small>';
document.getElementById('surfer-ride')!.before(slowMoControl);
const powerClipLink=document.createElement('a');powerClipLink.href='/power-clip.html';powerClipLink.target='_blank';powerClipLink.textContent='Preview extended power carve · 4.4 s';powerClipLink.style.display='block';slowMoControl.after(powerClipLink);
const slowMoEnabled=document.getElementById('square-slowmo') as HTMLInputElement;
slowMoEnabled.addEventListener('change',()=>carveTime.reset());
const slowMoHud=document.createElement('div');slowMoHud.id='carve-slowmo-hud';slowMoHud.hidden=true;
slowMoHud.textContent='SLOW MOTION · 28% SPEED';document.body.append(slowMoHud);

let lipExtensionEligible=false,scriptedCircleHeld=false;
let lineDemo:ReturnType<typeof createSurfLineDemo>|undefined;
let surfMotion:SurfMotion|undefined,surfStartTime=0,surfSettings='',carvingTest=false;
const superAirReplay=createSuperAirTape<Float32Array>();superAirReplay.enabled=readSuperAirReplays();
let replayPose:ReturnType<typeof createReplayPose>|undefined;
let replaySaved:{pose:Float32Array;camera:THREE.PerspectiveCamera;paused:boolean;time:number;age:number;score:number;heat:number;visibility:boolean[]}|undefined;
let replayLast=0,replayPadHeld=true,replayStarts=0,replayAudioTime=-Infinity,replayAirborne=false,replayEditHeld=true,replayEditing=false;
const replayView=createSuperAirReplayView(()=>endSuperAirReplay(),()=>editSuperAirReplay());
function resetSuperAirReplay(){if(replaySaved)endSuperAirReplay();superAirReplay.reset();replayPose=undefined;}
function endSuperAirReplay(){
 if(!replaySaved)return;
 if(replayAirborne){rideAudio.replayAirborne(false);replayAirborne=false;}
 actionAudio.endReplayRecording();
 const saved=replaySaved;replaySaved=undefined;
 replayPose?.apply(saved.pose);surferLab.root.children.forEach((node,i)=>node.visible=saved.visibility[i]);
 const aspect=camera.aspect;camera.copy(saved.camera);camera.aspect=aspect;camera.updateProjectionMatrix();
 paused=saved.paused;superAirReplay.reset();replayView.close();replayMusic?.reset();
 // Live time, physics, scoring and mixer clocks were never advanced by the replay.
 updateWave(false);frameClock.reset();rideKeys.clear();paddlePointer=popupPointer=false;
 Object.assign(replayView.root.dataset,{active:'false',resumeIntact:String(time===saved.time&&surfMotion?.age===saved.age&&surfScoring.total===saved.score&&heat.elapsed===saved.heat),resumedWorldTime:String(time),resumedScore:String(surfScoring.total)});
 document.getElementById('pause')!.textContent=paused?'Resume':'Pause';updateSoundtrack();actionAudio.update(document.hidden);updateRideAudio();updateExtraAudio();beachAmbience.update();
}
function startSuperAirReplay(){
 if(!replayPose||!superAirReplay.start())return;
 landingImpact.clear();
 replaySaved={pose:replayPose.capture(),camera:camera.clone(),paused,time,age:surfMotion!.age,score:surfScoring.total,heat:heat.elapsed,visibility:surferLab.root.children.map(node=>node.visible)};
 paused=true;frameClock.reset();replayLast=performance.now();replayPadHeld=true;replayEditHeld=true;
 rideKeys.clear();paddlePointer=popupPointer=false;
 surferLab.root.children.forEach(node=>{if(!surferLab.focusSubjects.includes(node as THREE.Group))node.visible=false;});
 replayView.open(superAirReplay.result!);Object.assign(replayView.root.dataset,{active:'true',recording:'false',resumeIntact:'pending',starts:String(++replayStarts),cutDelaySeconds:String(superAirReplay.delay),frozenWorldTime:String(time),frozenAge:String(surfMotion!.age),frozenScore:String(surfScoring.total),frozenHeat:String(heat.elapsed),frames:String(superAirReplay.count)});
 replayAudioTime=-Infinity;replayAirborne=false;rideAudio.replayAirborne(false,true);
 updateSoundtrack();void replayMusic?.unlock();updateRideAudio();updateExtraAudio();syncBarrelVisibility();actionAudio.update(document.hidden);beachAmbience.update();
}
function renderSuperAirReplay(now:number){
 const dt=Math.min(.1,Math.max(0,(now-replayLast)/1000));replayLast=now;
 const pad=navigator.getGamepads?.()?.find(p=>p?.connected&&p.mapping==='standard');
 const held=!!pad&&(!!pad.buttons[9]?.pressed||!!pad.buttons[0]?.pressed);
 const skip=held&&!replayPadHeld&&superAirReplay.elapsed>.3;replayPadHeld=held;
 // △ pauses it into the replay editor (editSuperAirReplay); held over from the ride, it waits to be let go. Opening,
 // it holds its frame.
 const triangle=!!pad?.buttons[3]?.pressed,edit=triangle&&!replayEditHeld;replayEditHeld=triangle;
 if(replayEditing)return;
 if(edit&&!skip){editSuperAirReplay();return;}
 if(skip||superAirReplay.advance(dt,document.hidden)){endSuperAirReplay();return;}
 if(document.hidden)return;
 const sample=superAirReplay.sample()!;
 for(const event of superAirReplay.audioEventsBetween(replayAudioTime,sample.time))actionAudio.replayEvent(event);
 replayAudioTime=sample.time;
 const inReplayAir=Boolean(sample.a.air&&sample.b.air);
 if(inReplayAir!==replayAirborne){replayAirborne=inReplayAir;rideAudio.replayAirborne(inReplayAir);}
 replayPose!.apply(sample.a.pose,sample.b.pose,sample.mix);
 if(sample.a.air&&sample.b.air){
  const age=THREE.MathUtils.lerp(sample.a.air.age,sample.b.air.age,sample.mix);
  const velocity=sample.a.air.velocity.map((v,i)=>THREE.MathUtils.lerp(v,sample.b.air!.velocity[i],sample.mix)) as [number,number,number];
  surferLab.updateSuperAirReplay(age,velocity,sample.a.air.waveOrdinal);
 }else surferLab.clearSuperAirEffects();
 replayPose!.camera(camera,handedness);
 // Reconstruct water for the recorded frame; retain the live world's authoritative clock.
 const liveTime=time;try{time=sample.time;updateWave(false);}finally{time=liveTime;}
 replayView.update(sample.progress,sample.slow,sample.hold,sample.intro);
 replayView.root.dataset.replayTime=String(sample.time);replayView.root.dataset.liveWorldTime=String(time);replayView.root.dataset.liveScore=String(surfScoring.total);
 lighting.weatherTime.value=sample.time;weatherRain.update(sample.time,camera,weatherConditions.rain,weatherWind(weatherSelection,1,forecastWind));clearwaterUniforms.cwRain.value=weatherConditions.rain*devRainOnWater;
 updateAFrame();sky.position.copy(camera.position);syncRainbow(now);clearwater.prepare(sample.time,camera);prepareOpenWater(sample.time,clearwaterUniforms.cwEnabled.value>.5);softParticles.renderDepth();
 const previousFog=scene.fog;try{scene.fog=weatherFog;clearwaterGlare.render(()=>renderer.render(scene,camera),clearwaterUniforms.cwEnabled.value>.5,undefined,poolReplayLens());}finally{scene.fog=previousFog;}
 updateSoundtrack();actionAudio.update(document.hidden);
}
/** PAUSE · EDIT ANGLES (the user, Oct 24 2026: "give the user a chance to pause it and rewind it and alter angles like
 * they can in a replay editor"): the instant replay stops where it is, and the ride's last seconds, from a few before
 * the launch, open in the replay editor as a clip (kept on the clip roll), paused on that moment: its scrub and the
 * D-pad to rewind, its cameras and Fly camera to reframe it, the clip's kayakers and props where they were. Back to the
 * wave from there goes on with the ride, as the replay would have. */
function editSuperAirReplay(){
 const span=superAirReplay.span,at=superAirReplay.sample()?.time,result=superAirReplay.result;
 if(!replaySaved||!studio||replayEditing||!span||at===undefined)return;
 replayEditing=true;Object.assign(replayView.root.dataset,{editing:'true',editAt:String(at)});
 const name=result?.name||'Super air',label=result?.outcome==='wipeout'?'Super air wipeout':/super air/i.test(name)?name:`Super air · ${name}`;
 void studio.editRecent(label,THREE.MathUtils.clamp(time-span[0]+3,4,20),at).finally(()=>{replayEditing=false;replayView.root.dataset.editing='false';});
}

let entryZoneLaunchPending=false;
const entryButton=document.createElement('button');entryButton.id='surfer-v4-entry';entryButton.style.display='block';entryButton.textContent=isFreeSurf?'Restart paddle entry':'Paddle in · catch a wave';document.getElementById('surfer-ride')!.after(entryButton);
const entryHint=document.createElement('small');entryHint.style.display='block';entryHint.style.margin='6px 0 12px';entryHint.textContent='V4 uses authored body and board tilt. Choose a drop-off on the Atlas, then hold Up / W to paddle, steer to angle your entry, and press Cross / Shift to stand. Takeoff timing and entry speed carry into your ride.';entryButton.after(entryHint);
const entryZoneControls=document.createElement('section');entryZoneControls.id='entry-zone-controls';
entryZoneControls.style.cssText='margin:8px 0 14px;padding:10px 12px;border:1px solid #75e8da55;border-radius:7px;background:#0b263588';
entryZoneControls.innerHTML='<strong id="entry-zone-selected"></strong><small id="entry-zone-detail" style="display:block;margin:4px 0 8px"></small><button id="entry-zone-open" type="button">Choose drop-off · overhead map</button>';
entryHint.after(entryZoneControls);
const entryZonePicker=document.createElement('div');entryZonePicker.id='entry-zone-picker';entryZonePicker.hidden=true;
// `hidden` loses to an inline display value in the cascade. Start collapsed
// explicitly and toggle the display alongside the attribute so reloads and
// close/reopen flows cannot leave a blank iframe over the game.
entryZonePicker.style.cssText='position:fixed;inset:0;z-index:80;display:none;place-items:center;padding:24px;background:#06161dcc;font:14px/1.45 system-ui;color:#f0fffa';
entryZonePicker.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="entry-zone-title" style="width:min(1120px,calc(100vw - 34px));height:min(780px,calc(100vh - 34px));display:grid;grid-template-rows:auto minmax(0,1fr) auto;padding:18px 20px;background:#102e3df7;border:1px solid #75e8da88;border-radius:12px;box-shadow:0 24px 80px #0009"><div style="display:flex;justify-content:space-between;align-items:start;gap:16px"><div><small style="letter-spacing:.16em;color:#75e8da">PUNX / ATLAS AERIAL</small><h2 id="entry-zone-title" style="margin:4px 0 6px;font-size:22px">Choose your section</h2><p style="margin:0;color:#c2d5d4">Select a pulsing dot along the existing Atlas break. The jetski drops you offshore at that line; paddle manually into the moving face.</p></div><button id="entry-zone-close" type="button" aria-label="Close drop-off map">Close</button></div><iframe id="entry-zone-atlas" title="PUNX Pro Surfing Atlas aerial drop-off map" style="width:100%;height:100%;min-height:360px;margin:14px 0 10px;border:1px solid #75e8da44;border-radius:8px;background:#0b2635"></iframe><div><p id="entry-zone-choice" style="min-height:26px;margin:3px 0;color:#f5dfa8"></p><small>Click a pulsing dot · Keyboard: 1 / 2 / 3 or ← / →, then Enter · Gamepad: D-pad, Cross</small><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px"><button id="entry-zone-confirm" type="button">Use this drop-off</button></div></div></section>';
document.body.append(entryZonePicker);
const entryZoneSelected=entryZoneControls.querySelector<HTMLElement>('#entry-zone-selected')!;
const entryZoneDetail=entryZoneControls.querySelector<HTMLElement>('#entry-zone-detail')!;
const entryZoneOpenButton=entryZoneControls.querySelector<HTMLButtonElement>('#entry-zone-open')!;
const entryZoneChoice=entryZonePicker.querySelector<HTMLElement>('#entry-zone-choice')!;
const entryZoneFrame=entryZonePicker.querySelector<HTMLIFrameElement>('#entry-zone-atlas')!;
const entryZoneCloseButton=entryZonePicker.querySelector<HTMLButtonElement>('#entry-zone-close')!;
const entryZoneConfirmButton=entryZonePicker.querySelector<HTMLButtonElement>('#entry-zone-confirm')!;
const currentEntryZones=()=>settings.profile?entryZones(settings.profile):[];
function selectedEntryZone():SurfEntryZone|undefined{
 const profile=settings.profile;if(!profile)return undefined;
 selectedEntryZoneId=validEntryZoneId(profile,selectedEntryZoneId);
 return entryZone(profile,selectedEntryZoneId);
}
function updateEntryZoneUi(){
 const zones=currentEntryZones(),zone=selectedEntryZone();
 entryZoneControls.hidden=!settings.profile;
 if(!zone){entryZoneSelected.textContent='Choose a named break for drop-off zones';entryZoneDetail.textContent='';return;}
 entryZoneIndex=Math.max(0,zones.findIndex(item=>item.id===zone.id));
 entryZoneSelected.textContent=`Drop-off · ${zone.label}`;
 entryZoneDetail.textContent=`${Math.round(zone.progress*100)}% along break · ${zone.section}. ${zone.description}`;
 entryZoneOpenButton.textContent=entryZonePickerOpen?'Close overhead map':'Choose drop-off · overhead map';
 const active=!!surfMotion&&!surfMotion.reason&&(!surfMotion.takeoff||surfMotion.takeoff.phase==='riding');
 entryZoneOpenButton.disabled=active;
 entryZoneControls.dataset.zone=zone.id;entryZoneControls.dataset.progress=String(zone.progress);entryZoneControls.dataset.section=zone.section;
 entryZoneChoice.textContent=`${zone.label} · ${Math.round(zone.progress*100)}% · ${zone.section}. ${zone.description}`;
 entryZoneChoice.dataset.zone=zone.id;
}
function entryAtlasUrl(){
 const p=settings.profile;if(!p)return '';
 return `/debug/reefs/?break=${p.id}&view=aerial&entry=1&seed=${p.seed}&rideLength=${p.length}&start=${p.start}`;
}
function syncEntryZoneFrame(){
 const url=entryAtlasUrl();if(!url)return;
 if(entryZoneFrame.src!==new URL(url,location.href).href)entryZoneFrame.src=url;
 entryZoneFrame.contentWindow?.postMessage({type:'breakwater-entry-command',command:'sync',zoneId:selectedEntryZoneId},location.origin);
}
function closeEntryZonePicker(){
 entryZonePickerOpen=false;entryZonePicker.hidden=true;entryZonePicker.style.display='none';entryZoneOpenButton.focus();
 entryZoneFrame.contentWindow?.postMessage({type:'breakwater-entry-command',command:'stop'},location.origin);
 updateEntryZoneUi();
}
function openEntryZonePicker(){
 if(!settings.profile||entryZoneOpenButton.disabled)return;
 entryZonePickerOpen=true;entryZonePicker.hidden=false;entryZonePicker.style.display='grid';entryZoneOpenButton.textContent='Close overhead map';syncEntryZoneFrame();void actionAudio.unlock();void dropoffAudio.unlock();updateEntryZoneUi();entryZoneFrame.focus();
}
function moveEntryZone(direction:number){
 const zones=currentEntryZones();if(!zones.length)return;
 entryZoneIndex=(entryZoneIndex+direction+zones.length)%zones.length;selectedEntryZoneId=zones[entryZoneIndex].id;updateEntryZoneUi();entryZoneFrame.contentWindow?.postMessage({type:'breakwater-entry-command',command:direction<0?'left':'right'},location.origin);
}
function confirmEntryZone(){if(!entryZonePickerOpen)return;closeEntryZonePicker();if(entryZoneLaunchPending){entryZoneLaunchPending=false;startCompetitionRide(true);}playDropoffCue();}
entryZoneOpenButton.onclick=()=>entryZonePickerOpen?closeEntryZonePicker():openEntryZonePicker();
entryZoneCloseButton.onclick=closeEntryZonePicker;entryZoneConfirmButton.onclick=confirmEntryZone;
entryZoneFrame.addEventListener('load',()=>{syncEntryZoneFrame();});
window.addEventListener('message',event=>{
 if(event.source!==entryZoneFrame.contentWindow||event.origin!==location.origin)return;
 const data=event.data;if(!data||typeof data.type!=='string')return;
 if(data.type==='breakwater-entry-zone-selected'&&['peak','runner','shoulder'].includes(data.zoneId)){selectedEntryZoneId=data.zoneId as EntryZoneId;entryZoneIndex=Math.max(0,currentEntryZones().findIndex(zone=>zone.id===selectedEntryZoneId));updateEntryZoneUi();}
 else if(data.type==='breakwater-entry-zone-confirmed')confirmEntryZone();
 else if(data.type==='breakwater-entry-zone-close')closeEntryZonePicker();
});
entryZonePicker.addEventListener('keydown',event=>{
 const e=event as KeyboardEvent;if(e.target===entryZonePicker&&(e.code==='ArrowLeft'||e.code==='KeyA')){e.preventDefault();moveEntryZone(-1);}else if(e.target===entryZonePicker&&(e.code==='ArrowRight'||e.code==='KeyD')){e.preventDefault();moveEntryZone(1);}else if(e.code==='Escape'){e.preventDefault();closeEntryZonePicker();}
});
const centreRail=document.createElement('button');centreRail.textContent='Release rail';centreRail.id='surfer-release';
document.getElementById('surfer-rail')!.parentElement!.after(centreRail);
centreRail.addEventListener('click',()=>{carvingTest=false;(document.getElementById('surfer-rail') as HTMLInputElement).value='0';rideKeys.clear();(document.activeElement as HTMLElement)?.blur();});
const rideHint=document.createElement('small');rideHint.textContent='L1 / F: left wall · R1 / G: right wall · both: reach both walls. Fingers must touch water to brake. L3 / B: boost. R3 / N in the tube: tuck down (frontside) or no-hands pigdog (backside); again to switch back. A/D: rails · Down: tail stall · Up in tube: drive · Square/Q: power; at the lip, re-entry · Circle/E: cutback on the face, held and let go as it comes round (too soon: speed carve; too long: a late release, held on he wipes out; double tap: speed carve) · R1+Circle / G+E at the lip: tail flair (balance with stick left/right or A/D, release to re-enter) · Triangle/T at the lip: snap to tail release frontside, fin blast and tailslide backside · no button at the lip leaves it free for an air · Cross/Shift: compress.';centreRail.after(rideHint);
const contactControls=document.createElement('details');contactControls.innerHTML='<summary>Static contact inspection</summary>';
while(rideControls.nextSibling)contactControls.append(rideControls.nextSibling);
// Keep model selection visible, outside the advanced contact controls.
surferPanel.querySelector('summary')!.after(visualControls);
const outfitControl=document.createElement('label');
outfitControl.innerHTML='Surfer outfit<select id="surfer-outfit"><option value="tee">Loose T-shirt + boardshorts</option><option value="boardshorts">Boardshorts only</option></select><small>Fabric catches the wind as you build speed and launch into an air.</small><a href="/motion.html?motion=cloth" target="_blank">Preview clothing in the wind ↗</a>';
visualControls.append(outfitControl);
const outfitSelect=outfitControl.querySelector('select')!;outfitSelect.value=readSurferOutfit();
function changeOutfit(value:SurferOutfit){surferLab.outfit=value;outfitSelect.value=value;saveSurferOutfit(value);}
outfitSelect.addEventListener('change',()=>changeOutfit(outfitSelect.value as SurferOutfit));

surferPanel.append(contactControls);
const bodyControls=document.createElement('details');
bodyControls.innerHTML='<summary>Body pose inspection</summary><small>Pauses riding to inspect the body on a fixed board. Start a ride to restore live controls.</small><label>Body lean<input id="body-lean" aria-label="Body lean" type="range" min="-.95" max=".95" step=".05" value="0"></label><label>Body compression<input id="body-compression" aria-label="Body compression" type="range" min="0" max="1" step=".05" value=".25"></label><label>Back-foot weight<input id="body-rear" aria-label="Back-foot weight" type="range" min=".25" max=".8" step=".05" value=".5"></label>';
visualControls.append(bodyControls);bodyControls.hidden=surferLab.visual==='authored';
document.getElementById('surfer-model')!.addEventListener('change',()=>{bodyControls.hidden=surferLab.visual==='authored';});
for(const [id,key] of [['body-lean','lean'],['body-compression','compression'],['body-rear','rearLoad']] as const){
 document.getElementById(id)!.addEventListener('input',()=>{
  stopRide();if(!paused)togglePause();
  surferLab.bodyPreview[key]=Number((document.getElementById(id) as HTMLInputElement).value);
  (document.getElementById('surfer-enabled') as HTMLInputElement).checked=true;updateSurfer();
 });
}
const takeoffHud=document.createElement('div');takeoffHud.id='takeoff-hud';takeoffHud.hidden=true;
 takeoffHud.innerHTML='<strong id="takeoff-cue"></strong><div id="takeoff-detail"></div><div class="tk-keys"><span><kbd>↑</kbd><kbd>W</kbd>Paddle</span><span><kbd>↓</kbd><kbd>S</kbd>Back off</span><span><kbd>A</kbd><kbd>D</kbd>Steer</span><span><kbd>Shift</kbd><kbd>✕</kbd>Catch</span><span><kbd>R</kbd><kbd>L2+R2</kbd>Next wave</span></div><div class="tk-touch"><button id="paddle-hold" aria-pressed="false">Paddle</button><button id="paddle-pop">Catch wave</button></div>';
 document.body.append(takeoffHud);
 let paddlePointer=false,popupPointer=false;
 takeoffHud.querySelector<HTMLButtonElement>('#paddle-hold')!.onclick=()=>{paddlePointer=!paddlePointer;};
 takeoffHud.querySelector<HTMLButtonElement>('#paddle-pop')!.onclick=()=>{popupPointer=true;};
// Seeded encounter variation: retries vary predictably, screenshots/tests replay.
let barrelRideSeed=1;
const tubeStorage=(()=>{try{return localStorage;}catch{return undefined;}})();
let tubeProgress=readTubeProgress(tubeStorage),tubeRunId=crypto.randomUUID(),tubeExitHandled=0;
/** When the tube last spat the rider out of its end (crest-spray.ts SPIT_BURST). */
let spitBurst=-Infinity;
let tubePractice=false;
let bodyMotion=createBodyMotion(),grabRail:1|-1=-1;
let liveSurfMotion=createLiveSurfMotion();
const compareControls=document.createElement('div');compareControls.className='surf-comparison';
compareControls.innerHTML='<small>Repeatable comparison · inspection buttons pause on a pose. Play face carve shows the moving turn. Space pauses / resumes.</small><button id="surfer-replay">Replay bottom turn → face carve → bottom</button><button id="surfer-carve-play">Play face carve</button><button id="surfer-lip-play">Play fins-out carve</button><div class="buttons"><button id="surfer-bottom">Inspect bottom turn</button><button id="surfer-carve">Inspect face carve</button></div>';
rideControls.append(compareControls);
const surfClock=createSurfClock(),rideKeys=new Set<string>();
const boost=createBoostState();
let boostPreview=0;
const boostPreviewButton=document.createElement('button');boostPreviewButton.textContent='Preview boost · 1 second';boostPreviewButton.id='boost-preview';
rideControls.append(boostPreviewButton);
boostPreviewButton.addEventListener('click',()=>{if(surfaceStyle.value<2||(document.getElementById('surfer-controller') as HTMLSelectElement).value!=='dynamic')return;startRide();boostPreview=1;});
const reducedMotion=reducedMotionQuery;
const boostHud=document.createElement('div');boostHud.id='boost-hud';
// The modern HUD's boost gauge (hud-modern.css): a tag, its state and a segmented charge bar (--boost), and the button.
boostHud.innerHTML='<div class="boost-head"><b class="boost-tag">BOOST</b><strong id="boost-label">Ready</strong></div><div class="boost-track" aria-hidden="true"></div><meter id="boost-meter" aria-label="Boost charge" min="0" max="1" value="1"></meter><span class="boost-keys">Hold <kbd class="boost-pad">L3</kbd><kbd class="boost-key">B</kbd></span>';
const boostEdges=document.createElement('div');boostEdges.id='boost-edges';boostEdges.setAttribute('aria-hidden','true');
document.body.append(boostEdges,boostHud);
const finishAirCue=document.createElement('div');finishAirCue.id='teahupoo-finish-cue';finishAirCue.hidden=true;finishAirCue.setAttribute('role','status');finishAirCue.innerHTML='<small>TEAHUPOʻO · FINAL LAUNCH</small><strong>PERFECT OR WIPEOUT</strong><span>One super air · release your trick on PERFECT</span>';document.body.append(finishAirCue);
const superWedgeHud=createSuperWedgeHud();
const superAirHint=document.createElement('div');superAirHint.id='super-air-hint';superAirHint.hidden=true;superAirHint.innerHTML='<small>SUPER AIR AHEAD</small><strong></strong><span></span>';document.body.append(superAirHint);
const aerialHud=document.createElement('div');aerialHud.id='aerial-hud';aerialHud.hidden=true;
const barrelHud=document.createElement('div');barrelHud.id='barrel-hud';barrelHud.hidden=true;
barrelHud.innerHTML='<small>POCKET / TUBE</small><strong id="barrel-title">Find the pocket</strong><meter id="barrel-danger" aria-label="Barrel danger" min="0" max="1" value="0"></meter><span id="barrel-cue"></span><small id="barrel-score"></small>';
const tubeDisciplineHud=createTubeDisciplineHud(barrelHud);
const barrelEdges=document.createElement('div');barrelEdges.id='barrel-edges';barrelEdges.setAttribute('aria-hidden','true');document.body.append(barrelHud,barrelEdges);
const barrelAudio=createBarrelAudio('/audio/barrel-entry.mp3');
const barrelHeartbeat=createBarrelAudio('/audio/barrel-heartbeat.mp3',{loop:true,volume:.28});
const barrelSounds=[barrelAudio,barrelHeartbeat];
const audioButton=document.createElement('button');audioButton.id='barrel-audio';audioButton.textContent='Enable barrel audio';rideControls.append(audioButton);
const audioStatus=document.createElement('small');audioStatus.id='barrel-audio-status';audioButton.after(audioStatus);
const unlockBarrelAudio=()=>{for(const sound of barrelSounds)if(!sound.status.ready||!sound.status.unlocked)void sound.unlock();};
window.addEventListener('pointerdown',unlockBarrelAudio);window.addEventListener('keydown',unlockBarrelAudio);
audioButton.addEventListener('click',()=>{if(barrelSounds.every(s=>s.status.ready)){const muted=!barrelAudio.muted;barrelSounds.forEach(s=>s.setMuted(muted));}else unlockBarrelAudio();});
const rideAudio=createRideAudio('/audio/ride-start.mp3','/audio/ride-loop.mp3',{launchUrl:'/audio/aerial-launch.mp3',windUrl:'/audio/aerial-wind.mp3'});
const praiseAudio=createSurfPraiseAudio(undefined,crypto.getRandomValues(new Uint32Array(1))[0]);
const praiseButton=document.createElement('button');praiseButton.id='surfer-praise-audio';praiseButton.textContent='Enable achievement voices';rideControls.append(praiseButton);
const unlockPraiseAudio=()=>{if(!praiseAudio.status.ready||!praiseAudio.status.unlocked||praiseAudio.status.error)void praiseAudio.unlock();};
window.addEventListener('pointerdown',unlockPraiseAudio);window.addEventListener('keydown',unlockPraiseAudio);
praiseButton.addEventListener('click',()=>{if(praiseAudio.status.ready)praiseAudio.setMuted(!praiseAudio.muted);else unlockPraiseAudio();});
praiseButton.title='Commentary for banked tricks worth 1,500 points or more. One voice at a time.';
const rideAudioButton=document.createElement('button');rideAudioButton.id='ride-audio';rideAudioButton.textContent='Enable ride audio';rideControls.append(rideAudioButton);
const unlockRideAudio=()=>{if(!rideAudio.status.ready||!rideAudio.status.unlocked||rideAudio.status.error)void rideAudio.unlock();};
window.addEventListener('pointerdown',unlockRideAudio);window.addEventListener('keydown',unlockRideAudio);
rideAudioButton.addEventListener('click',()=>{if(rideAudio.status.ready)rideAudio.setMuted(!rideAudio.muted);else void rideAudio.unlock();});
function updateRideAudio(){
 const riding=!!surfMotion&&!heatVersus.active&&!playerSelect.active&&!rideFinish.active&&!surfMotion.reason&&!surferLab.wipeout.active&&(!isDynamic(surfMotion)||surfMotion.aerial.phase!=='wipeout');
 const phase=surfMotion&&isDynamic(surfMotion)?surfMotion.aerial.phase:'grounded';
 rideAudio.update(riding,paused||document.hidden,phase==='launch'||phase==='flight');
 praiseAudio.update(riding&&!carvingTest&&!natureMode,paused||document.hidden||waveCloseout.active);
 const praise=praiseAudio.status;
 Object.assign(praiseButton.dataset,{ready:String(praise.ready),playing:String(praise.playing),starts:String(praise.starts),event:praise.lastEvent,clip:praise.lastClip,queued:praise.queued,error:praise.error});
 praiseButton.textContent=praise.error?'Retry achievement voices':!praise.ready?'Enable achievement voices':praiseAudio.muted?'Unmute achievement voices':'Mute achievement voices';
 const audio=rideAudio.status;
 Object.assign(rideAudioButton.dataset,{ready:String(audio.ready),playing:String(audio.playing),looping:String(audio.looping),starts:String(audio.starts),error:audio.error,durations:audio.durations.join(','),airStarts:String(audio.airStarts),windPlaying:String(audio.windPlaying),windFading:String(audio.windFading),launchPlaying:String(audio.launchPlaying)});
 rideAudioButton.title='Ride ambience + aerial launch cue + airborne wind. Wind crossfades back to the wave on landing.';
 rideAudioButton.textContent=audio.error?'Retry ride audio':!audio.ready?'Enable ride audio':rideAudio.muted?'Unmute ride audio':'Mute ride audio';
}
function playDropoffCue(){
 dropoffCueActive=true;dropoffAudio.reset();dropoffCueStarts=dropoffAudio.status.starts;dropoffAudio.update(true,paused||document.hidden);void dropoffAudio.unlock();
}
let extraActionVolume=-1,extraActionMuted=false;
function syncExtraActionMix(){
 const volume=actionAudio.volume,muted=actionAudio.muted,changedVolume=volume!==extraActionVolume,changedMuted=muted!==extraActionMuted;
 if(!changedVolume&&!changedMuted)return;
 extraActionVolume=volume;extraActionMuted=muted;
 dropoffAudio.setVolume(volume*.6);highSpinAudio.setVolume(volume*.7);freeSurfConfirmAudio.setVolume(volume*.475);dropoffAudio.setMuted(muted);highSpinAudio.setMuted(muted);freeSurfConfirmAudio.setMuted(muted);
 // Muting or turning effects fully down cancels pending extra cues rather
 // than replaying an old cue if the control is raised again later.
 if(muted||volume===0){dropoffCueActive=false;highSpinCueActive=false;freeSurfConfirmCueActive=false;dropoffAudio.reset();highSpinAudio.reset();freeSurfConfirmAudio.reset();}
}
function updateExtraAudio(){
 syncExtraActionMix();
 if(pendingFreeSurfConfirmOffset!==undefined)armFreeSurfConfirmHandoff();
 const hidden=paused||document.hidden;
 dropoffAudio.update(dropoffCueActive,hidden);highSpinAudio.update(highSpinCueActive,hidden);freeSurfConfirmAudio.update(freeSurfConfirmCueActive,hidden);
 const dropoff=dropoffAudio.status,highSpin=highSpinAudio.status,freeSurfConfirm=freeSurfConfirmAudio.status;
 if(dropoffCueActive&&dropoff.ready&&!hidden&&dropoff.starts>dropoffCueStarts&&!dropoff.playing){dropoffCueActive=false;dropoffAudio.update(false,hidden);}
 if(highSpinCueActive&&highSpin.ready&&!hidden&&highSpin.starts>highSpinCueStarts&&!highSpin.playing){highSpinCueActive=false;highSpinAudio.update(false,hidden);}
 if(freeSurfConfirmCueActive&&freeSurfConfirm.ready&&!hidden&&freeSurfConfirm.starts>freeSurfConfirmCueStarts&&!freeSurfConfirm.playing){freeSurfConfirmCueActive=false;freeSurfConfirmAudio.update(false,hidden);}
 Object.assign(document.documentElement.dataset,{dropoffAudioReady:String(dropoff.ready),dropoffAudioPlaying:String(dropoff.playing),dropoffAudioStarts:String(dropoff.starts),dropoffAudioError:dropoff.error,highSpinAudioReady:String(highSpin.ready),highSpinAudioPlaying:String(highSpin.playing),highSpinAudioStarts:String(highSpin.starts),highSpinAudioError:highSpin.error,freeSurfConfirmAudioReady:String(freeSurfConfirm.ready),freeSurfConfirmAudioPlaying:String(freeSurfConfirm.playing),freeSurfConfirmAudioStarts:String(freeSurfConfirm.starts),freeSurfConfirmAudioPosition:String(freeSurfConfirm.position),freeSurfConfirmAudioError:freeSurfConfirm.error});
}
function armFreeSurfConfirmHandoff(){
 if(pendingFreeSurfConfirmOffset===undefined)return;
 freeSurfConfirmCueActive=true;freeSurfConfirmCueStarts=freeSurfConfirmAudio.status.starts;freeSurfConfirmAudio.startAt(pendingFreeSurfConfirmOffset);freeSurfConfirmAudio.update(true,paused||document.hidden);pendingFreeSurfConfirmOffset=undefined;void freeSurfConfirmAudio.unlock();
}
const unlockExtraAudio=()=>{
 syncExtraActionMix();
 // Decode these short cues during the initiating page gesture. A later
 // animation-frame landing must not be the first attempt to unlock audio.
 void actionAudio.unlock();
 void dropoffAudio.unlock();
 void highSpinAudio.unlock();
 armFreeSurfConfirmHandoff();
 if(freeSurfConfirmCueActive)void freeSurfConfirmAudio.unlock();
};
window.addEventListener('pointerdown',unlockExtraAudio);window.addEventListener('keydown',unlockExtraAudio);
document.addEventListener('visibilitychange',updateRideAudio);
if(import.meta.hot)import.meta.hot.dispose(()=>{window.removeEventListener('pointerdown',unlockRideAudio);window.removeEventListener('keydown',unlockRideAudio);document.removeEventListener('visibilitychange',updateRideAudio);rideAudio.dispose();});
if(import.meta.hot)import.meta.hot.dispose(()=>{window.removeEventListener('pointerdown',unlockPraiseAudio);window.removeEventListener('keydown',unlockPraiseAudio);praiseAudio.dispose();});
if(import.meta.hot)import.meta.hot.dispose(()=>{window.removeEventListener('pointerdown',unlockExtraAudio);window.removeEventListener('keydown',unlockExtraAudio);dropoffAudio.dispose();highSpinAudio.dispose();freeSurfConfirmAudio.dispose();continueGameOverAudio.dispose();});
const wipeoutAudio=createWipeoutAudio(['/audio/wipeout.mp3','/audio/wipeoutsong.mp3','/audio/wipeout-splash.mp3']);
const waitingAudio=createWipeoutWaitingAudio(),wipeoutSounds=[wipeoutAudio,waitingAudio];
const actionAudioControls=createSurfActionAudioControls(actionAudio,rideControls);
if(import.meta.hot)import.meta.hot.dispose(()=>actionAudioControls.dispose());
const ENTRY_JETSKI_AUDIO='entry-jetski';
function updateEntryJetskiAudio(){
 const entry=surfMotion?.takeoff;
 const manualPaddle=!!entry&&entry.phase==='paddling'&&(entry.strokeTime>.08||paddlePointer||padSteering&&padInput.drive>.08||rideKeys.has('KeyW')||rideKeys.has('ArrowUp'));
 const dropOff=!!entry&&entry.phase==='paddling'&&entry.elapsed<1.15&&!manualPaddle&&!entry.message.startsWith('Missed');
 const wantsLoop=entryZonePickerOpen||dropOff;
 if(wantsLoop)actionAudio.startLoop(ENTRY_JETSKI_AUDIO,'/audio/jetski-motor.mp3',.17);
 else actionAudio.stopLoop(ENTRY_JETSKI_AUDIO,.55);
 // surf-action-audio-controls owns the shared visibility/resume tick below;
 // the picker should not resume unrelated action voices while the world is
 // paused just because this loop is being requested.
 const status=actionAudio.status;entryZoneControls.dataset.jetskiAudio=status.looping.includes(ENTRY_JETSKI_AUDIO)?'playing':'off';entryZoneControls.dataset.jetskiStarts=String(status.playing.includes(ENTRY_JETSKI_AUDIO)?1:0);entryZoneControls.dataset.jetskiError=status.error;
}
// Nature mode (declared before the beach ambience, which reads it while it builds).
const natureStorage=(()=>{try{return localStorage;}catch{return undefined;}})();
let natureMode=readNatureMode(natureStorage,routeQuery);
const beachAmbience=createBeachAmbienceControls(rideControls,()=>({suspended:paused||document.hidden||natureMode,
 commentary:playerSelect.active||heatVersus.active||praiseAudio.status.playing||barrelAudio.status.playing,
 wipeout:wipeoutAudio.status.playing||surferLab.wipeout.active&&!surferLab.wipeout.finished}));
if(import.meta.hot)import.meta.hot.dispose(()=>beachAmbience.dispose());
// Nature mode: no music or commentary, just wind, the wave and gulls (nature-soundscape.ts).
const natureSound=createNatureSoundscape();
try{const value=natureStorage?.getItem('breakwater-nature-volume');if(value!==null&&value!==undefined&&Number.isFinite(Number(value)))natureSound.setVolume(Number(value));}catch{/* Optional. */}
const natureControls=document.createElement('details');natureControls.id='nature-mode-controls';
natureControls.innerHTML='<summary>Nature mode · ocean only</summary><small>No music or commentary: wind, waves crashing, mist in the barrel and the odd gull overhead. Assign recordings to the Nature mode events in Audio Settings to replace the built-in wind, surf and crash sounds.</small><button id="nature-mode-toggle"></button><label>Nature volume <output id="nature-volume-value"></output><input id="nature-volume" aria-label="Nature volume" type="range" min="0" max="100" step="1"></label>';
rideControls.append(natureControls);
const natureToggle=natureControls.querySelector<HTMLButtonElement>('#nature-mode-toggle')!,natureVolume=natureControls.querySelector<HTMLInputElement>('#nature-volume')!,natureVolumeValue=natureControls.querySelector('output')!;
natureVolume.value=String(Math.round(natureSound.volume*100));natureVolumeValue.textContent=`${natureVolume.value}%`;
function setNatureMode(enabled:boolean){
 natureMode=enabled;saveNatureMode(natureStorage,enabled);natureGulls.enabled=enabled;
 natureToggle.textContent=enabled?'Nature mode on · back to music':'Nature mode off · ocean only';natureToggle.setAttribute('aria-pressed',String(enabled));
 // Settings clicks are gestures: unlock the ocean straight away.
 if(enabled)void natureSound.unlock();
}
setNatureMode(natureMode);
natureToggle.addEventListener('click',()=>setNatureMode(!natureMode));
natureVolume.addEventListener('input',()=>{natureSound.setVolume(Number(natureVolume.value)/100);natureVolumeValue.textContent=`${natureVolume.value}%`;try{natureStorage?.setItem('breakwater-nature-volume',String(natureSound.volume));}catch{}});
const unlockNature=()=>{if(natureMode&&(!natureSound.status.ready||!natureSound.status.unlocked||natureSound.status.error))void natureSound.unlock();};
window.addEventListener('pointerdown',unlockNature);window.addEventListener('keydown',unlockNature);
// The board on the water, synthesised from the ride's own speed, bank and landings (ride-water-sound.ts; a trial:
// ?ridesound=off silences it, ?ridesound=150 sets its level in percent). In every mode, under the music.
const rideWater=createRideWaterSound({level:rideWaterLevel(routeQuery.get('ridesound'))});
const unlockRideWater=()=>{if(!rideWater.status.ready)void rideWater.unlock();};
window.addEventListener('pointerdown',unlockRideWater);window.addEventListener('keydown',unlockRideWater);
if(import.meta.hot)import.meta.hot.dispose(()=>{window.removeEventListener('pointerdown',unlockRideWater);window.removeEventListener('keydown',unlockRideWater);rideWater.dispose();});
if(import.meta.hot)import.meta.hot.dispose(()=>{window.removeEventListener('pointerdown',unlockNature);window.removeEventListener('keydown',unlockNature);natureSound.dispose();natureControls.remove();});
const musicElement=document.createElement('audio');musicElement.id='surf-soundtrack-media';musicElement.hidden=true;document.body.append(musicElement);
const soundtrack=createSurfSoundtrack(musicElement);
// Pause → AUDIO → Music Source: the game's soundtrack, the player's own songs, Apple Music or off (player-music.ts).
const playerMusic=createPlayerMusic({soundtrack,storage:(()=>{try{return localStorage;}catch{return undefined;}})(),refresh:()=>pauseMenu?.refresh()});
const pauseMusic=createConfiguredScreenMusic('screen:pause');
const relaxMusic=createConfiguredScreenMusic('screen:pause-relax');
const replayMusic=createConfiguredScreenMusic('screen:super-air-replay');
const sessionMusic=createConfiguredScreenMusic('screen:session-desk'),studioMusic=createConfiguredScreenMusic('screen:replay-studio');
let pauseMusicActive=false;
// The active wave laboratory has no main-menu surface. Keep the supplied
// menu playlist in its own stream and register it for the future menu rather
// than attaching it to the ride soundtrack or the tour-globe transition.
const mainMenuMedia=document.createElement('audio');mainMenuMedia.id='main-menu-audio-media';mainMenuMedia.hidden=true;document.body.append(mainMenuMedia);
const mainMenuAudio=createMainMenuAudio(mainMenuMedia);
const audioHookWindow=window as Window & {__breakwaterAudioHooks?:Record<string,unknown>};
const audioHooks=audioHookWindow.__breakwaterAudioHooks??{};
audioHooks.mainMenu=mainMenuAudio;
audioHooks.continue=()=>continueGameOverAudio.playContinue();
audioHooks.gameOver=(reason:ContinueGameOverReason)=>continueGameOverAudio.playGameOver(reason);
audioHooks.stopContinueGameOver=()=>continueGameOverAudio.stop();
audioHookWindow.__breakwaterAudioHooks=audioHooks;
Object.assign(document.documentElement.dataset,{mainMenuAudio:'registered',continueAudioHooks:'registered'});
if(import.meta.hot)import.meta.hot.dispose(()=>{mainMenuAudio.dispose();mainMenuMedia.remove();if(audioHookWindow.__breakwaterAudioHooks===audioHooks){delete audioHooks.mainMenu;delete audioHooks.continue;delete audioHooks.gameOver;delete audioHooks.stopContinueGameOver;}});
const musicControls=document.createElement('details');musicControls.id='soundtrack-controls';
musicControls.innerHTML='<summary>Soundtrack · '+soundtrack.status.count+'-song loop</summary><small id="soundtrack-title"></small><div class="buttons"><button id="soundtrack-toggle">Enable music</button><button id="soundtrack-next">Next song</button></div><label>Music volume <output id="soundtrack-volume-value">38%</output><input id="soundtrack-volume" aria-label="Music volume" type="range" min="0" max="100" step="1" value="38"></label><small>Music continues through wipeouts and restarts. Fades to a faint background during airs; wind and board effects keep their own levels.</small>';
rideControls.append(musicControls);
const musicToggle=document.getElementById('soundtrack-toggle')!,musicTitle=document.getElementById('soundtrack-title')!,musicVolume=document.getElementById('soundtrack-volume') as HTMLInputElement;
try{const value=localStorage.getItem('breakwater-music-volume');if(value!==null&&Number.isFinite(Number(value)))soundtrack.setVolume(Number(value));soundtrack.setMuted(localStorage.getItem('breakwater-music-muted')==='true');}catch{/* Music still works when browser storage is unavailable. */}
musicVolume.value=String(Math.round(soundtrack.volume*100));document.getElementById('soundtrack-volume-value')!.textContent=`${musicVolume.value}%`;
const saveMusicPreferences=()=>{try{localStorage.setItem('breakwater-music-volume',String(soundtrack.volume));localStorage.setItem('breakwater-music-muted',String(soundtrack.muted));}catch{}};
const unlockMusic=(event:Event)=>{if(playerSelect.active)return;playerMusic.unlock();void pauseMusic?.unlock();void relaxMusic?.unlock();void replayMusic?.unlock();if(event.target instanceof Element&&event.target.closest('#soundtrack-controls'))return;if(!soundtrack.status.started||soundtrack.status.error)void soundtrack.unlock();};
window.addEventListener('pointerdown',unlockMusic);window.addEventListener('keydown',unlockMusic);
musicToggle.addEventListener('click',()=>{if(!soundtrack.status.started||soundtrack.status.error)void soundtrack.unlock();else{soundtrack.setMuted(!soundtrack.muted);saveMusicPreferences();}});
document.getElementById('soundtrack-next')!.addEventListener('click',()=>{soundtrack.next();void soundtrack.unlock();});
musicVolume.addEventListener('input',()=>{soundtrack.setVolume(Number(musicVolume.value)/100);document.getElementById('soundtrack-volume-value')!.textContent=`${musicVolume.value}%`;saveMusicPreferences();void soundtrack.unlock();});
function updateSoundtrack(){
 for(const [music,active] of [[sessionMusic,!!sessionDesk?.active],[studioMusic,!!studio?.active&&!studioMusicActive]] as const){music?.setMuted(soundtrack.muted);music?.setVolume(soundtrack.volume);music?.update(active,document.hidden||playerMusic.silent);}

 const pauseActive=paused&&!scoreRevealOpen&&!sessionDesk?.active&&!studio?.active&&!superAirReplay.active&&!playerSelect.active&&!heatVersus.active&&!rideFinish.active;
 replayMusic?.setMuted(soundtrack.muted);replayMusic?.setVolume(soundtrack.volume);replayMusic?.update(superAirReplay.active,document.hidden||playerMusic.silent);
 const relaxActive=pauseActive&&!!relaxMusic&&!!pauseMenu?.watching;
 const videoAudible=!!pauseMenu?.videoAudible;
 pauseMusic?.setMuted(soundtrack.muted);pauseMusic?.setVolume(soundtrack.volume);
 pauseMusic?.update(pauseActive&&!relaxActive&&!natureMode,document.hidden||videoAudible||playerMusic.silent);
 relaxMusic?.setMuted(soundtrack.muted);relaxMusic?.setVolume(soundtrack.volume);relaxMusic?.update(relaxActive,document.hidden||videoAudible||playerMusic.silent);
 if(pauseActive&&!pauseMusicActive){void pauseMusic?.unlock();void relaxMusic?.unlock();}
 pauseMusicActive=pauseActive;
 const rideMusicHidden=document.hidden||hueyScreens.open||!!runHud?.resultsOpen||!!nominatorHud?.resultsOpen||!!studio?.active||!!sessionDesk?.active||superAirReplay.active||playerSelect.active||heatVersus.active||rideFinish.active||pauseActive||natureMode;
 playerMusic.update(!rideMusicHidden);
 soundtrack.update({hidden:rideMusicHidden||playerMusic.hidesRideSoundtrack,commentary:heatVersus.active||praiseAudio.status.playing||barrelAudio.status.playing,
  wipeout:wipeoutAudio.status.playing||surferLab.wipeout.active&&!surferLab.wipeout.finished,
  airborne:!!surfMotion&&isDynamic(surfMotion)&&(surfMotion.aerial.phase==='launch'||surfMotion.aerial.phase==='flight')},performance.now());
 const music=soundtrack.status;
 const title=`${music.index+1} / ${music.count} · ${music.title}`;if(musicTitle.textContent!==title)musicTitle.textContent=title;
 const label=music.error?'Retry music':!music.started?'Enable music':music.muted?'Unmute music':'Mute music';if(musicToggle.textContent!==label)musicToggle.textContent=label;
 musicToggle.title=music.error||'Mute keeps the playlist moving. Music has its own volume.';
 Object.assign(musicControls.dataset,{playing:String(music.playing),muted:String(music.muted),index:String(music.index),starts:String(music.trackStarts),position:String(music.position),duration:String(music.duration),level:String(music.level),duck:music.duck,error:music.error});
}
document.addEventListener('visibilitychange',updateSoundtrack);
if(import.meta.hot)import.meta.hot.dispose(()=>{window.removeEventListener('pointerdown',unlockMusic);window.removeEventListener('keydown',unlockMusic);document.removeEventListener('visibilitychange',updateSoundtrack);pauseMusic?.dispose();relaxMusic?.dispose();replayMusic?.dispose();sessionMusic?.dispose();studioMusic?.dispose();replayView.dispose();playerMusic.dispose();soundtrack.dispose();musicElement.remove();musicControls.remove();});
const wipeoutHud=document.createElement('div');wipeoutHud.id='wipeout-hud';wipeoutHud.hidden=true;
wipeoutHud.setAttribute('role','status');wipeoutHud.setAttribute('aria-live','polite');
wipeoutHud.innerHTML='<div class="wipeout-art"><span class="wipeout-kicker">HEAVY WATER!</span><strong>WIPEOUT</strong><span class="wipeout-retry"></span></div>';
document.body.append(wipeoutHud);
// The retry / breathing line names its buttons as keycaps, like the takeoff banner's chips; rebuilt only when it changes.
const wipeoutRetry=wipeoutHud.querySelector<HTMLElement>('.wipeout-retry')!;let wipeoutRetryLine='';
const setWipeoutRetry=(text:string,...keys:string[])=>{const line=[...keys,text].join(' ');if(line===wipeoutRetryLine)return;wipeoutRetryLine=line;
 wipeoutRetry.replaceChildren(...keys.map(key=>Object.assign(document.createElement('kbd'),{textContent:key})),text);};
const wipeoutAudioButton=document.createElement('button');wipeoutAudioButton.id='wipeout-audio';wipeoutAudioButton.textContent='Enable wipeout audio';rideControls.append(wipeoutAudioButton);
const unlockWipeoutAudio=()=>{for(const sound of wipeoutSounds)if(!sound.status.ready||!sound.status.unlocked||sound.status.error)void sound.unlock();};
window.addEventListener('pointerdown',unlockWipeoutAudio);window.addEventListener('keydown',unlockWipeoutAudio);
// Arriving from the menus, the sound starts by itself (user, Nov 2026: no second click on the sponsor screen to get the
// audio going). The browser lets a page play sound when the page it came from on this site was clicked or keyed, so
// every unlock above is tried as the stage arrives, with no press. (Each listens for 'pointerdown' on the window and
// nothing else does: a bare event runs them all.) Where the browser still refuses, the first real press works as before.
const tryAudioWithoutAPress=()=>{if(document.hidden||(document as Document&{prerendering?:boolean}).prerendering)return;window.dispatchEvent(new Event('pointerdown'));};
const audioTries=[0,500,1500,4000,8000].map(ms=>window.setTimeout(tryAudioWithoutAPress,ms));
document.addEventListener('prerenderingchange',tryAudioWithoutAPress);document.addEventListener('visibilitychange',tryAudioWithoutAPress);
if(import.meta.hot)import.meta.hot.dispose(()=>{audioTries.forEach(clearTimeout);document.removeEventListener('prerenderingchange',tryAudioWithoutAPress);document.removeEventListener('visibilitychange',tryAudioWithoutAPress);});
wipeoutAudioButton.addEventListener('click',()=>{if(wipeoutSounds.every(s=>s.status.ready)){const muted=!wipeoutAudio.muted;wipeoutSounds.forEach(s=>s.setMuted(muted));}else unlockWipeoutAudio();});
wipeoutAudioButton.title='Impact cues, followed by birds and light wind while waiting to restart.';
function updateWipeoutFeedback(){
 const w=surferLab.wipeout;w.setBreathing(rideKeys.has('ShiftLeft')||rideKeys.has('ShiftRight')||padSteering&&padInput.crouch>.5);
 wipeoutHud.hidden=!w.active||!w.impact;
 // QS / CT heats breathe too (ladderBreathing switches auto-surface off), so they get the breathing prompt.
 if(w.holding){const rhythm=`${Math.round(w.breathProgress*100)}% rhythm`;if(!(sessionSetup.breathing||ladderBreathing))setWipeoutRetry('HOLD STEADY · SURFACING');else if(w.breathPhase>.5)setWipeoutRetry(`HOLD · BREATHE · ${rhythm}`,'SHIFT','✕');else setWipeoutRetry(`RELEASE · STAY CALM · ${rhythm}`);}
 else if(settings.profile&&!carvingTest&&!superAirDemo)setWipeoutRetry('NEXT WAVE INCOMING');else setWipeoutRetry('NEXT WAVE','R','L2+R2');
 const age=w.impactAge;
 const pop=reducedMotion.matches?1:age<.12?.65+.53*Math.max(0,age)/.12:age<.28?1.18-.18*(age-.12)/.16:1;
 wipeoutHud.style.setProperty('--wipeout-pop',String(pop));
 wipeoutAudio.update(w.active&&w.impact,document.hidden||(paused&&!w.finished));
 // Practice still permits manual retry; automatic wave transitions do not open a waiting screen.
 waitingAudio.update(w.active&&w.finished&&!waveCloseout.active,document.hidden);
 const audio=wipeoutAudio.status;
 Object.assign(wipeoutHud.dataset,{phase:w.phase,elapsed:String(w.elapsed),impactAge:String(age),finished:String(w.finished),audioReady:String(audio.ready),audioPlaying:String(audio.playing),audioStarts:String(audio.starts),audioError:audio.error});
 Object.assign(wipeoutHud.dataset,{waitingAudioReady:String(waitingAudio.status.ready),waitingAudioPlaying:String(waitingAudio.status.playing),waitingAudioError:waitingAudio.status.error});
 wipeoutAudioButton.textContent=wipeoutSounds.some(s=>s.status.error)?'Retry wipeout audio':!wipeoutSounds.every(s=>s.status.ready)?'Enable wipeout audio':wipeoutAudio.muted?'Unmute wipeout audio':'Mute wipeout audio';
 if(w.active){aerialHud.hidden=true;boostHud.hidden=true;barrelHud.hidden=true;}
}
document.addEventListener('visibilitychange',updateWipeoutFeedback);
if(import.meta.hot)import.meta.hot.dispose(()=>{window.removeEventListener('pointerdown',unlockWipeoutAudio);window.removeEventListener('keydown',unlockWipeoutAudio);document.removeEventListener('visibilitychange',updateWipeoutFeedback);wipeoutSounds.forEach(s=>s.dispose());wipeoutHud.remove();});
let barrelCameraOverride=false;
const syncBarrelVisibility=()=>barrelSounds.forEach(s=>s.update(!!surfMotion&&isDynamic(surfMotion)&&surfMotion.barrel.inside&&!surfMotion.reason&&!surferLab.wipeout.active,paused||document.hidden));
document.addEventListener('visibilitychange',syncBarrelVisibility);
if(import.meta.hot)import.meta.hot.dispose(()=>document.removeEventListener('visibilitychange',syncBarrelVisibility));
aerialHud.innerHTML='<small id="aerial-hud-phase">ABOVE THE LIP</small><strong id="aerial-hud-trick">Airborne</strong><span id="aerial-hud-hint">Circle + left stick / D-pad · E + arrows</span><small id="aerial-cycle"></small><div id="aerial-catch-track" hidden role="meter" aria-label="Trick catch timing: amber sloppy, green clean, red perfect" aria-valuemin="0" aria-valuemax="405"><em aria-hidden="true"></em><i class="catch-early" aria-hidden="true"></i><i class="catch-clean" aria-hidden="true"></i><i class="catch-late" aria-hidden="true"></i><i class="catch-perfect" aria-hidden="true"></i><b aria-hidden="true"></b></div><span id="aerial-timing-shout" role="status" aria-live="polite"></span><span id="aerial-catch-cue"></span><small id="aerial-catch-legend">AMBER: SLOPPY · GREEN: CLEAN · RED: PERFECT</small><small id="aerial-time-left"></small><span id="aerial-sequence"></span><small id="aerial-grace-cue" hidden>AIR CATCH BONUS · 90% TRICK SPEED</small>';document.body.append(aerialHud);scoreHud.dockAirCue(aerialHud);
document.getElementById('aerial-catch-track')!.insertAdjacentHTML('beforebegin','<span id="aerial-last-chance" role="status" aria-live="polite" hidden>LAST CHANCE</span>');
function updateBoostFeedback(dt:number){
 const tube=surfMotion&&isDynamic(surfMotion)?surfMotion.barrel:undefined;
 const inTube=!!tube?.inside&&!surfMotion?.reason&&!surferLab.wipeout.active;
 if(import.meta.env.DEV&&freezeTube&&inTube){freezeTubeFor+=dt;if(freezeTubeFor>1&&devTimeScale===1){devTimeScale=.01;console.info('[dev] froze in the tube');}}
 barrelSounds.forEach(s=>s.update(inTube,paused||document.hidden));
 const audio=barrelAudio.status,heartbeat=barrelHeartbeat.status,audioReady=audio.ready&&heartbeat.ready,audioError=audio.error||heartbeat.error;
 Object.assign(audioStatus.dataset,{playing:String(audio.playing),starts:String(audio.starts),ready:String(audioReady),duration:String(audio.duration),heartbeatPlaying:String(heartbeat.playing),heartbeatStarts:String(heartbeat.starts),heartbeatDuration:String(heartbeat.duration),error:audioError});
 audioStatus.textContent=audioError?`Audio unavailable: ${audioError}`:!audioReady?'Click or press a key once to enable the barrel cue + heartbeat':barrelAudio.muted?'Barrel audio muted':heartbeat.playing?'Barrel heartbeat playing':'Barrel cue + heartbeat ready';
 audioButton.textContent=!audioReady?'Enable barrel audio':barrelAudio.muted?'Unmute barrel audio':'Mute barrel audio';
 barrelHud.hidden=!tube||!tube.inside&&tube.resultTime<=0||!!surfMotion?.takeoff&&surfMotion.takeoff.phase!=='riding';
 tubeDisciplineHud.update(tube,tubeProgress,settings.profile?.id??'wave-pool',paused||document.hidden?0:dt,tube?.inside?surfScoring.active:surfScoring.last);
 // Tube rhythm (tube-rhythm-hud.ts): its lane each frame while it shows; a ride ended under it (a wipeout, a new wave) ends it.
 if(tubeRhythm.active&&(!surfMotion||surfMotion!==tubeRhythmRide||!!surfMotion.reason||surferLab.wipeout.active))tubeRhythmHud.end(endTubeRhythm(tubeRhythm),false,surfMotion?.age??0);
 if(tubeRhythmHud.visible)tubeRhythmHud.frame(tubeRhythm,surfMotion?.age??0,tubeRhythmKeys);
 if(!surfMotion&&exitSave.status!=='idle')exitSave.reset();
 exitSaveHud.frame(exitSave,!padSteering,performance.now()/1000);
 barrelRocketsHud.frame(barrelRockets.count,!!surfMotion&&!surfMotion.reason&&!paused,!!surfMotion&&isDynamic(surfMotion)&&surfMotion.barrel.inside&&!(surfMotion.barrel.rocket! >0),!padSteering,performance.now()/1000);
 barrelHeartbeat.setVolume(.14+.35*(tube?.foamDanger??0));
 barrelEdges.style.opacity=String(tube?.inside&&!reducedMotion.matches?tube.danger*.38:0);
 if(tube){
  document.getElementById('barrel-title')!.textContent=surfMotion?.reason?'Ride ended':tube.foamPush>0?'Foamball push!':tube.resultTime>0?(tube.result.startsWith('Clean barrel!')?'Clean barrel!':tube.result):tube.inside?(tube.exitWindow>.4?'EXIT OPEN · DRIVE!':tube.pumpLoaded?'PUMP LOADED · RELEASE':tube.stall>.1?(tube.stall<.5&&tube.depth>.25&&tube.depth<.9&&tube.foamDanger<.75&&Math.abs(Math.sin(surfMotion?.course??0))<.3?'PRECISION STALL':'STALLING · WATCH THE FOAM'):`Barrel · ${tube.time.toFixed(1)} s`):tube.stall>.1?'Tail stall':tube.drag>.1?'Arm drag':'Find the pocket';
  document.getElementById('barrel-cue')!.textContent=surfMotion?.reason?`${surfMotion.reason} L2 + R2 / R: next wave.`:tube.cue;
  (document.getElementById('barrel-danger') as HTMLMeterElement).value=tube.danger;
  document.getElementById('barrel-score')!.textContent=`${surfScoring.byKind.barrel} pts · ${tube.completed} clean exits${tube.stall>.02?` · Stall ${Math.round(tube.stall/.8*100)}% · release Down to drive`:tube.drive>.1?' · Driving toward the exit':' · Hold Down: stall · Up: drive'} · L1 / R1: walls`;
  barrelHud.dataset.foamPush=String(tube.foamPush);barrelHud.dataset.foamPushes=String(tube.foamPushes);
  barrelHud.dataset.lipContactTime=String(tube.lipContactTime);barrelHud.dataset.foamDanger=String(tube.foamDanger);
  Object.assign(barrelHud.dataset,{inside:String(tube.inside),distance:String(tube.distance),danger:String(tube.danger),stall:String(tube.stall),stallHold:String(tube.stallHold),drive:String(tube.drive),drag:String(tube.drag),score:String(tube.score),completed:String(tube.completed),reason:surfMotion?.reason??'',tubeTime:String(tube.time),tubeDepth:String(tube.depth),depthPressure:String(tube.depthPressure),riskSeconds:String(tube.riskSeconds),riskPoints:String(tube.riskPoints),tubePumps:String(tube.pumpCycles),tubeBest:String(tubeProgress.bestTime),tubeSkill:String(tube.skillLevel),exitWindow:String(tube.exitWindow),line:String(surfMotion?.u),rearLoad:String(surfMotion&&isDynamic(surfMotion)?surfMotion.rearLoad:.5),speed:String(surfMotion?.speed),heading:String(surfMotion?.heading),yawRate:String(surfMotion?.yawRate),age:String(surfMotion?.age)});
 }
 const enabled=surfaceStyle.value>=2;
 const intensity=enabled&&surfMotion&&!paused&&!surfMotion.reason?boost.intensity:0;
 const air=surfMotion&&isDynamic(surfMotion)&&surferLab.visual==='authored'?surfMotion.aerial:undefined;
 const showAir=!!air&&air.phase!=='grounded';
 const superOpportunity=surfMotion&&isDynamic(surfMotion)?superAirOpportunity(surfMotion,surfStartTime+surfMotion.age,rideWaveSettings()):null;
 superAirHint.hidden=!surferLab.enabled||paused||rideFinish.active||waveCloseout.active||!flowmeter.ready||!superOpportunity;
 if(superOpportunity){
  const loaded=!!air?.wasHeld;
  superAirHint.dataset.loaded=String(loaded);
  superAirHint.querySelector('small')!.textContent=`SUPER AIR RAMP · ${Math.max(0,Math.round(superOpportunity.distance))}m`;
  superAirHint.querySelector('strong')!.textContent='NEXT AIR = SUPER AIR';
  superAirHint.querySelector('span')!.textContent='Take off normally · Your next air uses the full Flowmeter';
 }

 const finishApproach=!!surfMotion&&settings.profile?.id==='teahupoo'&&breakProgress(settings.profile,surfMotion.x)>=.80;
 finishAirCue.hidden=!surferLab.enabled||rideFinish.active||waveCloseout.active||!!surfMotion?.reason||!finishApproach||air?.phase==='wipeout'||!!air?.finishAirLanded;
 finishAirCue.dataset.phase=air?.phase??'grounded';
 const showSpecialMeter=surferLab.enabled&&surferLab.visual==='authored'&&!surfMotion?.reason&&!surferLab.wipeout.active&&air?.phase!=='wipeout';
 const showCue=!!air&&(air.phase==='flight'||air.phase==='launch')&&(!!air.superAir||!!air.wedge||!!air.trick.id||!!air.trick.queuedTrick||!!air.trick.message);
 // The catch/sequence card owns this HUD area during a special. Barrel advice
 // is irrelevant in free flight and otherwise overlaps a longer linked name.
 if(showCue)barrelHud.hidden=true;
 const track=document.getElementById('aerial-catch-track')!;
 const automatic=(air?.trick.catchMode??airCatchMode)==='auto';
 aerialHud.dataset.catchMode=automatic?'auto':'manual';
 finishAirCue.querySelector('strong')!.textContent=air?.phase==='launch'||air?.phase==='flight'?(automatic?'LAND THE FINAL AIR':'PERFECT OR WIPEOUT'):'FINAL AIR OPPORTUNITY';
 finishAirCue.querySelector('span')!.textContent=air?.phase==='launch'||air?.phase==='flight'?(automatic?'Tap a trick · auto catch · land on the face':'One super air · release your trick on PERFECT'):'Take the ramp, or drive hard round the bowl';
 const lastChance=showCue&&airTrickLastChance(air.trick);
 document.getElementById('aerial-last-chance')!.hidden=!lastChance;
 aerialHud.dataset.lastChance=String(lastChance);
 const timingResult=showCue&&(air.trick.phase==='recovering'||air.trick.phase==='caught')?air.trick.timing:undefined;
 aerialHud.dataset.timingResult=timingResult??'';
 aerialHud.dataset.paused=String(paused||document.hidden);
 document.getElementById('aerial-timing-shout')!.textContent=timingResult==='perfect'?'PERFECT!':timingResult==='sloppy'?'SLOPPY':'';
 aerialHud.hidden=!showSpecialMeter||!showCue;boostHud.hidden=!enabled||showAir;
 aerialHud.dataset.meterMode=showCue?'active':'standby';
 document.getElementById('aerial-catch-legend')!.hidden=automatic;
 if(!showCue){
  Object.assign(aerialHud.dataset,{catch:'idle',mermaidGrace:'false',trick:'',trickPhase:'idle',rotation:'0',weight:'0',flightTime:'0'});
  track.hidden=false;track.dataset.kind='rotation';track.style.setProperty('--catch-progress','0%');
  track.setAttribute('aria-valuenow','0');track.setAttribute('aria-valuetext','Ready — launch and start a Square or Triangle special');
  document.getElementById('aerial-hud-phase')!.textContent='□ SPECIAL TRICK METER';
  document.getElementById('aerial-hud-trick')!.textContent=showAir?'Choose your special':'Take to the air';
  document.getElementById('aerial-catch-cue')!.textContent='□ / △ + direction · 1–8 / Alt+1–8';
  document.getElementById('aerial-grace-cue')!.hidden=!mermaidRewards.unlocked;
  for(const id of ['aerial-cycle','aerial-time-left','aerial-sequence'])document.getElementById(id)!.textContent='';
 }
 if(air&&showAir){
  document.getElementById('aerial-hud-phase')!.textContent=air.wedge&&air.phase!=='wipeout'?'SUPER WEDGE · OVER THE ROCK':air.phase==='landing'?'BACK ON THE LIP':air.phase==='wipeout'?'WIPEOUT':air.landingAssist>.15?'MAGNETIC LIP CATCH':'ABOVE THE LIP';
  document.getElementById('aerial-hud-trick')!.textContent=air.phase==='landing'?(air.grab.performed.map(grabLabel).join(' + ')||'Clean air'):air.grab.id&&air.grab.weight>.05?grabLabel(air.grab.id):air.phase==='launch'?'Launch':air.phase==='wipeout'?'Try again':'Airborne';
  document.getElementById('aerial-hud-hint')!.textContent=air.phase==='landing'?'Carry speed into your next turn':air.phase==='wipeout'?'Restart ride to retry':air.landingAssist>.15?'Hands open · board finding the lip':'○ grabs · □ flips · △ signatures · stick / D-pad';
  if(air.trick.id){
   document.getElementById('aerial-hud-trick')!.textContent=airTrickName(air.trick.id,airTrickTargetTurns(air.trick));
   document.getElementById('aerial-hud-hint')!.textContent=air.phase==='landing'?(automatic?'Banked · smooth ride-out earns +10%':'Ride out 0.75 s to bank'):air.trick.message;
   document.getElementById('aerial-hud-phase')!.textContent=air.phase==='wipeout'?'WIPEOUT':air.trick.phase==='failed'?'MISSED CATCH':air.trick.phase.toUpperCase();
  }
  const cue=airTrickCue(air.trick);
  if(air.perfectLandingRequired){
   if(cue.stage==='ready'&&air.trick.phase==='executing'&&!cue.label.startsWith('PERFECT'))cue.label='WAIT FOR PERFECT · RELEASE IN THE RED NOTCH';
   if((air.trick.phase==='caught'||air.trick.phase==='recovering')&&air.trick.timing!=='perfect')cue.label='NOT PERFECT · LANDING WILL WIPE OUT';
  }
  aerialHud.dataset.catch=showCue?cue.stage:'idle';
  const grace=!automatic&&showCue&&!!air.trick.mermaidGrace;
  aerialHud.dataset.mermaidGrace=String(grace);
  document.getElementById('aerial-grace-cue')!.hidden=!(grace||!showCue&&mermaidRewards.unlocked);
  track.hidden=automatic;
  paintAirTrickMeter(track,air.trick);
  track.setAttribute('aria-valuetext',showCue?cue.label:air.phase==='landing'?'Landed — next special available on your next air':'Ready — hold Square or Triangle and a direction');
  track.dataset.kind=air.trick.retryReset?'recatch':isExtensionAir(air.trick.id)?'extension':'rotation';
  if(air.superAir&&!air.trick.id)cue.label=padSteering?'TAP □ / △ + DIRECTION · LINK UP TO 4 TRICKS':'TAP 1–8 / ALT+1–8 · LINK UP TO 4 TRICKS';
  if(air.wedge&&!air.trick.id)cue.label=padSteering?'SUPER WEDGE · TAP □ / △ + DIRECTION · LINK YOUR TRICKS':'SUPER WEDGE · TAP 1–8 / ALT+1–8 · LINK YOUR TRICKS';
  document.getElementById('aerial-catch-cue')!.textContent=showCue?cue.label:air.phase==='landing'?'Ride out to bank · next air, next special':'Hold □ / △ + direction · release to catch';
  document.getElementById('aerial-sequence')!.textContent=air.moves.length?air.moves.map(airMoveLabel).join(' + '):'';
  const resetMeter=air.trick.phase==='retry'||air.trick.phase==='failed'&&!!air.trick.retryReset;
  const targetTurns=resetMeter?1:airTrickTargetTurns(air.trick);
  document.getElementById('aerial-cycle')!.textContent=air.superAir?`${air.trick.completed?.length??0} / 4 TRICKS CAUGHT · 5TH RISKS WIPEOUT`:automatic?'AUTO CATCH · L1 / R1 SPIN':lastChance?'← RETURN SWEEP · SECOND CLICK':showCue&&!isExtensionAir(air.trick.id)?`${targetTurns} / ${air.trick.multi?3:1} CYCLES · CATCH AT ${targetTurns*360}`:'';
  document.getElementById('aerial-time-left')!.textContent=automatic?(showCue?`~${(air.remainingTime??0).toFixed(1)}s to face · release spin to line up`:''):showCue&&(air.trick.multi||lastChance)?`~${(air.remainingTime??0).toFixed(1)}s to face · ${resetMeter?'Combo still live':air.trick.phase==='caught'?'Land the whole sequence':lastChance?'Catch then land':'Release to catch'}`:'';
  Object.assign(aerialHud.dataset,{trick:air.trick.id??'',trickPhase:air.trick.phase,rotation:air.trick.rotation.toFixed(4),weight:air.trick.weight.toFixed(4),flightTime:air.flightTime.toFixed(4)});
  Object.assign(aerialHud.dataset,{turns:String(airTrickTargetTurns(air.trick)),moves:JSON.stringify(air.moves),remainingTime:String(air.remainingTime??0),retryUsed:String(!!air.trick.retryUsed)});
 }
 if(activeControlPlan==='flow'&&!carvingTest&&!superAirDemo&&!hiddenReplay){
  boostHud.hidden=true;aerialHud.hidden=!showAir;
  if(tube){document.getElementById('barrel-cue')!.textContent=surfMotion?.reason?'L2 + R2 / R: next wave':tube.inside?'Down: deeper · Up: drive out · LT / Z: tuck · RT / V: pump':'Find the pocket';document.getElementById('barrel-score')!.textContent=`${tube.completed} clean exits · ${flowPump.cycles} pumps · combo banks on timeout`;if(tube.inside)document.getElementById('barrel-title')!.textContent=tube.stall>.1?'Stalling · multiplier frozen':`Barrel · ${tube.time.toFixed(1)} s`;}
  document.getElementById('aerial-hud-hint')!.textContent=padSteering?'Right stick + Circle / B: grab · Square / X: flips · Triangle / Y: signatures · bumpers: spin':'E + arrows: grab · 1–8: flips · Alt+1–8: signatures · F/G: spin';
  if(!showCue){document.getElementById('aerial-catch-cue')!.textContent='Release spin to align for landing';document.getElementById('aerial-cycle')!.textContent='PLAN B · EARNED PROJECTION';track.hidden=true;}
 }
 boostPreviewButton.hidden=!enabled||activeControlPlan==='flow';
 (document.getElementById('boost-meter') as HTMLMeterElement).value=boost.charge;boostHud.style.setProperty('--boost',boost.charge.toFixed(3));
 const boostState=!surfMotion||!isDynamic(surfMotion)||paused?'idle':intensity>0?'boosting':!boost.armed?'locked':boost.charge<1?'charging':'ready';
 if(boostHud.dataset.state!==boostState)boostHud.dataset.state=boostState;
 if(boostHud.dataset.pad!==String(padSteering))boostHud.dataset.pad=String(padSteering);
 document.getElementById('boost-label')!.textContent=!surfMotion?'Ride to charge':!isDynamic(surfMotion)?'Momentum mode':paused?'Paused':intensity>0?'Boosting':!boost.armed?'Let go to rearm':boost.charge<1?'Charging':'Ready';
 boostEdges.style.opacity=String(intensity*.3);
 const airPulse=air?.phase==='launch'?Math.sin(Math.min(1,air.flightTime/.28)*Math.PI)*3:air?.phase==='landing'?-Math.sin(Math.min(1,air.time/.32)*Math.PI)*1.2:0;
 if(isPlayerCameraView(cameraControl.value))return;
 const target=(usesSurfCamera()?48:44)+(reducedMotion.matches?0:intensity*6+airPulse+stylePunch);
 stylePunch*=Math.exp(-dt*3);camera.fov+=(target-camera.fov)*(1-Math.exp(-dt*10));camera.updateProjectionMatrix();
}
const previousRider=new THREE.Vector3();let followReady=false;
const gamepad=createSurfGamepad();let padInput=gamepad.read([]),padSteering=false;
// Tube rhythm (tube-rhythm.ts; the user, Nov 21 2026): in the barrel, prompts slide to a gate on a beat; hit in time they
// keep his balance, missed they cost it, and with none left the lip takes him. The longer and deeper in, the harder.
// Pad presses are this step's edges of padInput.beat; keyboard presses (T E Shift Q ← →) are queued as they come.
const tubeRhythm=createTubeRhythm(),tubeRhythmHud=createTubeRhythmHud(),tubeRhythmPresses:BeatPress[]=[],tubeRhythmHeld=new Set<BeatButton>();
const tubeRhythmTally={points:0,accuracy:0,judged:0,hits:0,level:0};
let tubeRhythmRide:DynamicRide|undefined,tubeRhythmEncounter=-1,tubeRhythmKeys=false,tubeRhythmPad=0,tubeRhythmBot:BeatAuto|undefined;
/** Where the last tube's rhythm left off, for a flicker back into cover (TUBE_RHYTHM.carryGap). */
let tubeRhythmCarry:{ride:DynamicRide;at:number;time:number}|undefined;
const TUBE_RHYTHM_KEYS:readonly (readonly [string,BeatButton])[]=[['KeyT','triangle'],['KeyE','circle'],['ShiftLeft','cross'],['ShiftRight','cross'],['KeyQ','square'],['ArrowLeft','left'],['ArrowRight','right']];
{const q=routeQuery.get('tubeRhythm');
 if(q==='on'||q==='off')tubeRhythmSetting.override(q==='on');
 // (Dev: ?tubeRhythm=auto plays it dead on the beat. Headless test drivers get the plain tube unless they ask, so their
 // scripted riders ride tubes as they always have.)
 else if(import.meta.env.DEV&&q==='auto'){tubeRhythmSetting.override(true);tubeRhythmBot='perfect';}
 else if(import.meta.env.DEV&&(navigator.webdriver||/HeadlessChrome/.test(navigator.userAgent)))tubeRhythmSetting.override(false);}
addEventListener('keydown',e=>{
 if(e.repeat||paused||!tubeRhythm.active||!surfMotion||(e.target as HTMLElement|null)?.closest?.('input,select,textarea,[contenteditable="true"]'))return;
 const key=TUBE_RHYTHM_KEYS.find(k=>k[0]===e.code);if(key){tubeRhythmPresses.push({button:key[1],at:surfMotion.age});tubeRhythmKeys=true;}
});
/** The tube rhythm for this step of the ride: begun as he's covered (never for a scripted rider, nor switched off),
 * its prompts judged, the beat sounded; his balance gone, the lip takes him. */
function stepTubeRhythmRide(m:DynamicRide,scripted:boolean){
 const wanted=tubeRhythmSetting.on&&!scripted&&m.barrel.inside&&!m.reason&&m.aerial.phase==='grounded'&&(!m.takeoff||m.takeoff.phase==='riding');
 if(tubeRhythm.active&&(!wanted||tubeRhythmRide!==m||m.barrel.encounterId!==tubeRhythmEncounter)){
  const banked=tubeRhythmRide===m&&!m.reason&&m.barrel.lastExit?.id===tubeRhythmEncounter;
  if(tubeRhythmRide===m)tubeRhythmCarry={ride:m,at:m.age,time:tubeRhythm.now-tubeRhythm.started};
  tubeRhythmHud.end(endTubeRhythm(tubeRhythm),banked,m.age);
 }
 if(!wanted){tubeRhythmPresses.length=0;readTubeRhythmPad();return;}
 if(!tubeRhythm.active){
  tubeRhythmRide=m;tubeRhythmEncounter=m.barrel.encounterId;
  // (Back in cover a moment after slipping out: it carries on where it was, never a fresh easy start.)
  const c=tubeRhythmCarry,carry=c&&c.ride===m&&m.age-c.at<=TUBE_RHYTHM.carryGap?c:undefined;
  startTubeRhythm(tubeRhythm,m.age,(m.barrel.seed*2654435761^m.barrel.encounterId*40503)>>>0||1,carry);tubeRhythmHud.start(tubeRhythm);
  m.barrel.rhythm={points:0,accuracy:0,judged:0,hits:0,level:0};
 }
 const pressed=readTubeRhythmPad();
 for(let i=0;i<BEAT_BUTTONS.length;i++)if(pressed&1<<i)tubeRhythmPresses.push({button:BEAT_BUTTONS[i],at:m.age});
 for(const [code,b] of TUBE_RHYTHM_KEYS)if(rideKeys.has(code))tubeRhythmHeld.add(b);
 const events=stepTubeRhythm(tubeRhythm,m.age,tubeRhythmPresses,tubeRhythmHeld,m.barrel.depth,tubeRhythmBot);tubeRhythmPresses.length=0;
 // (Score only, the user Nov 22 2026: "an additional (optional) way to super boost your wave score … nothing more". Its
 // presses answer by ear and pad; they never touch his balance, line, speed or depth.)
 for(const e of events){
  tubeRhythmHud.event(e,m.age);
  if(e.kind==='beat')actionAudio.tubeBeat(e.accent);
  else if(e.kind==='grade'){
   // Every press answers by ear: a bell dead on, a mallet note near it, a dull flam when sloppy, a bwomp for a miss.
   const hit=e.grade==='perfect'||e.grade==='good',sloppy=e.grade==='sloppy';actionAudio.tubeNote(hit||sloppy?e.grade as 'perfect'|'good'|'sloppy':'miss');
   // (And the pad's tick, a double tick dead on, or a dull thud: pad-haptics.ts, gated there. Sloppy was still taken.)
   padHaptics.pulse(e.grade==='perfect'?'rhythm-perfect':hit||sloppy?'rhythm-hit':'rhythm-miss');
  }
  else if(e.kind==='phrase')actionAudio.tubeCall('sfx:tube-pocket');
 }
 Object.assign(m.barrel.rhythm??={points:0,accuracy:0,judged:0,hits:0,level:0},tallyTubeRhythm(tubeRhythm,tubeRhythmTally));
}
/** Barrel Rockets (barrel-rockets.ts): the count in hand and its tag; one earned for a high score or something
 * monumental (earnBarrelRocket), one fired in the tube with L1 + L2 + R1 + R2 (K) to be driven out through it and spat out. */
const barrelRockets=createBarrelRockets((()=>{try{return localStorage;}catch{return undefined;}})()),barrelRocketsHud=createBarrelRocketsHud();
let rocketHeld=false;
// (Dev, once: a full hand to test with — the user, Nov 23 2026: "give me 5 rockets so i can test it". Refill from the
// console with __breakwaterDev.rocket({set:5}).)
if(import.meta.env.DEV)try{const k='stab-barrel-rockets-test-grant-1';if(!localStorage.getItem(k)){localStorage.setItem(k,'1');barrelRockets.set(5);}}catch{}
function earnBarrelRocket(reason:RocketReason){
 if(!barrelRockets.earn())return false;
 barrelRocketsHud.call(`+1 BARREL ROCKET · ${ROCKET_REASONS[reason]}`,performance.now()/1000,4);padHaptics.pulse('combo-complete');return true;
}
/** Whether a rocket would fire now: in the tube, on his feet, one in hand, none burning. */
const barrelRocketReady=()=>!!surfMotion&&isDynamic(surfMotion)&&surfMotion.barrel.inside&&!surfMotion.reason&&surfMotion.aerial.phase==='grounded'&&barrelRockets.count>0&&!(surfMotion.barrel.rocket! >0);
/** A step of the ride: all four shoulder buttons (K) pressed in the tube fires one. Never for a scripted rider. */
function stepBarrelRocketRide(m:DynamicRide,scripted:boolean,force=false){
 const down=!scripted&&(padSteering?padInput.rocket:rideKeys.has('KeyK')),pressed=down&&!rocketHeld||force;rocketHeld=down;
 if(!pressed||!barrelRocketReady()||!fireBarrelRocket(m.barrel))return false;
 barrelRockets.spend();
 // (Its blast: the blowout's plume, shake and sound, at once, at full strength.)
 Object.assign(m.blowout,{active:true,age:0,strength:1,id:m.blowout.id+1,count:m.blowout.count+1});
 padHaptics.pulse('blowout');rideCall.show('BARREL ROCKET','HOLD YOUR LINE','gap');barrelRocketsHud.call('ROCKET AWAY',performance.now()/1000,1.6);
 return true;
}
/** Saving an exit (exit-save.ts; the user, Nov 23 2026: the pull-out wipeout tricks like Nose Dive "should be reversible
 * if a user can hit a very hard fast code of 4-6 button combo presses and the board should retract and user can continue
 * surfing"): while a □ + △ exit runs in the air its code is up; made in time, the exit runs back to the board
 * (surf-air-tricks.ts saveExitAir) and he's left to land it. Never for a scripted rider. */
const exitSave=createExitSave(),exitSaveHud=createExitSaveHud();
let exitSaveBot=false,exitSaveBotDown=false,exitSaveSlow=1;
/** The game's clock while the code is up (EXIT_SAVE `slow`; the user, Nov 23 2026: "too hard … add in a exit save time
 * slowdown"): the whole world slows as it shows, the air and the code's own clock with it, and eases back to full speed
 * once it's made or gone. */
function exitSaveTimeScale(dt:number){
 const want=exitSave.status==='live'?EXIT_SAVE.slow:1;
 exitSaveSlow+=(want-exitSaveSlow)*Math.min(1,dt*(want<1?EXIT_SAVE.slowIn:EXIT_SAVE.slowOut));
 return Math.abs(exitSaveSlow-1)<.002?1:exitSaveSlow;
}
function stepExitSaveRide(m:DynamicRide,scripted:boolean){
 const a=m.aerial,flying=!scripted&&!m.reason&&(a.phase==='launch'||a.phase==='flight');
 const exiting=flying&&(a.trick.phase==='executing'&&isExitAir(a.trick.id)||exitSave.status==='saved');
 const p=padSteering?padInput.beat:undefined;
 let held={triangle:p?p.triangle:rideKeys.has('KeyT'),circle:p?p.circle:rideKeys.has('KeyE'),cross:p?p.cross:rideKeys.has('ShiftLeft')||rideKeys.has('ShiftRight'),square:p?p.square:rideKeys.has('KeyQ')};
 // (Dev: the game enters the code itself, a press every other step.)
 if(exitSaveBot&&exitSave.status==='live'){exitSaveBotDown=!exitSaveBotDown;held={triangle:false,circle:false,cross:false,square:false};if(exitSaveBotDown)held[exitSave.code[exitSave.entered]]=true;}
 for(const e of exitSave.step(exiting,held,m.age,a.remainingTime??0,Math.random()*0x100000000>>>0)){
  if(e.kind==='start')actionAudio.tubeBeat(true);
  else if(e.kind==='hit'){actionAudio.tubeNote('good');padHaptics.pulse('rhythm-hit');}
  else if(e.kind==='missed'){actionAudio.tubeNote('miss');padHaptics.pulse('rhythm-miss');}
  else if(saveExitAir(a.trick)){
   actionAudio.tubeNote('perfect');padHaptics.pulse('rhythm-perfect');
   rideCall.show('SAVED!',`${AIR_TRICKS[a.trick.id!].name.toUpperCase()} · PULLED BACK`,'gap');
  }
 }
}
/** The pad's tube rhythm buttons held now (into tubeRhythmHeld) and those newly down since the last step, as bits in
 * BEAT_BUTTONS' order. */
function readTubeRhythmPad(){
 const p=padSteering?padInput.beat:undefined;
 const bits=p?(p.triangle?1:0)|(p.circle?2:0)|(p.cross?4:0)|(p.square?8:0)|(p.left?16:0)|(p.right?32:0):0;
 const pressed=bits&~tubeRhythmPad;tubeRhythmPad=bits;if(pressed)tubeRhythmKeys=false;
 tubeRhythmHeld.clear();for(let i=0;i<BEAT_BUTTONS.length;i++)if(bits&1<<i)tubeRhythmHeld.add(BEAT_BUTTONS[i]);
 return pressed;
}
const padPanel=document.createElement('div');
padPanel.innerHTML='<small>PS5 / DualSense: stick ←/→ rails; ↑/↓ front/back foot. □ power turn (re-entry at the lip) · × compress (R2 also works) · ○ cutback on the face, held (R1 + ○ at the lip: tail flair) · △ at the lip: frontside snap to tail release, backside fin blast &amp; tailslide (signature in the air) · Options pause. R1 / keyboard B: hold boost in V3. Keyboard: Q power / re-entry, E cutback (G + E at the lip: tail flair), T snap to tail release / fin blast, Shift compress. V4 aerials: hold Cross / Shift up the face; release at the lip for extra pop, or keep holding for a basic air; use L1/R1 to spin in air; release to align. Air grabs: hold Circle + left stick / D-pad (keyboard E + arrows). Circle alone: Indy. Release steering for the magnetic lip catch.</small><pre id="surfer-pad-status">Press a controller button with this page focused.</pre>';
padPanel.querySelector('small')!.textContent=padPanel.querySelector('small')!.textContent!.replace('↑/↓ front/back foot','↑ trim / ↓ tail stall').replace('R1 / keyboard B','L3 (left-stick click) / keyboard B')+' Hold D-pad Down or pull the left stick back to press the tail down and stall immediately, even while crouching or grabbing. Push Up / forward inside the barrel to drive toward the exit. Release Down to recover speed. L1 / F: left wall. R1 / G: right wall. Hold both to open both arms; only wet fingers brake. Left/right follows travel, regardless of stance. Barrel controls require Momentum mode. L2 + R2 together: catch next wave (release both to rearm). Keyboard R: next wave.';
rideControls.prepend(padPanel);
const classicPadGuide=padPanel.querySelector('small')!.textContent!,classicRideHint=rideHint.textContent!;
const flowControls=createFlowControls(rideControls,selectedControlPlan,plan=>{selectedControlPlan=plan;},()=>{(document.getElementById('surfer-controller') as HTMLSelectElement).value='dynamic';startRide();});
const animationLink=document.createElement('a');animationLink.href='/motion.html';animationLink.target='_blank';animationLink.rel='noopener';animationLink.textContent='Motion studies · paddle, stand, normal / power / grab';animationLink.style.display='block';animationLink.style.margin='12px 0';rideControls.prepend(animationLink);
const padStatus=document.getElementById('surfer-pad-status')!;
function pollSurfGamepad(){
 if(hiddenInspection||bottomTurnInspection||takeoffInspection)return; // Isolated visual review must not consume the player's live controller.
 const inputBlocked=sfxMixer.active||sessionDesk?.active||studio?.active;
 const focused=!inputBlocked&&!document.hidden&&document.hasFocus();
 const airborne=!!surfMotion&&isDynamic(surfMotion)&&(surfMotion.aerial.phase==='launch'||surfMotion.aerial.phase==='flight');
 try{padInput=gamepad.read(navigator.getGamepads?Array.from(navigator.getGamepads()):[],focused,airborne,activeControlPlan,!!surfMotion&&isDynamic(surfMotion)&&surfMotion.barrel.inside);}
 catch{padInput=gamepad.read([]);padInput.status='Browser gamepad access unavailable. Keyboard remains available.';}
 if(inputBlocked){clearRideKeys();padSteering=false;if(sessionDesk?.active)sessionDesk.update(navigator.getGamepads?Array.from(navigator.getGamepads()).find(p=>p?.connected&&p.mapping==='standard')??undefined:undefined);return;}
 if(padStatus.textContent!==padInput.status)padStatus.textContent=padInput.status;
 // Flying around: the fly camera reads the controller itself (fly-around.ts).
 if(flyAround.active){clearRideKeys();padSteering=false;return;}
 if(hueyScreens.open){clearRideKeys();padSteering=false;hueyScreens.update(navigator.getGamepads?Array.from(navigator.getGamepads()).find(p=>p?.connected&&p.mapping==='standard')??undefined:undefined,performance.now());return;}
 if(nominatorHud?.resultsOpen){clearRideKeys();padSteering=false;nominatorHud.updateResults(navigator.getGamepads?Array.from(navigator.getGamepads()).find(p=>p?.connected&&p.mapping==='standard')??undefined:undefined,performance.now());return;}
 if(runHud?.resultsOpen){clearRideKeys();padSteering=false;runHud.updateResults(navigator.getGamepads?Array.from(navigator.getGamepads()).find(p=>p?.connected&&p.mapping==='standard')??undefined:undefined,performance.now());return;}
 if(pauseMenu?.active){clearRideKeys();padSteering=false;pauseMenu.update(navigator.getGamepads?Array.from(navigator.getGamepads()).find(p=>p?.connected&&p.mapping==='standard')??undefined:undefined,performance.now());return;}
 if(entryZonePickerOpen){
  if(padInput.entryLeft)moveEntryZone(-1);
  if(padInput.entryRight)moveEntryZone(1);
  if(padInput.entryConfirm)confirmEntryZone();
  return;
 }
 if(playerSelect.active){padSteering=false;return;}
 if(heatVersus.active){if(padInput.pause)heatVersus.skip();padSteering=false;return;}
 if(!focused||!padInput.connected){if(padSteering)clearRideKeys();if(padSteering&&surfMotion&&!paused)togglePause();padSteering=false;return;}
 // (L2 + R2 is half of a Barrel Rocket's four: in the tube with one in hand, it never throws the wave away.)
 if(padInput.restart&&!barrelRocketReady()){catchNextWave();return;}
 if(padInput.pause)togglePause(true);
 if(padInput.active){padSteering=true;carvingTest=false;superAirDemo=false;hiddenReplay=false;}
}
// A-frame shoulder choice (see stepSurf). The mirror flip happens under a
// short fade so it reads as a cut rather than a jump.
let shoulderHold=0,ridingSince=-Infinity;
/** Face band (u) where a pad trick chord is a trick request, not stall/power. */
const LIP_CHORD_U=[.17,.26] as const;
/** Game speed during a snap or blast (the move plays at about half speed). */
if(routeQuery.get('sections'))setWaveMoodOverride(parseWaveMoods(routeQuery.get('sections')!));
// Dev review hooks (dev builds only): slow the whole game down and force a move.
let devPoolLens:boolean|undefined,devFreeCam=false,devTimeScale=1,freezeTubeFor=0,devFov=0,devRainOnWater=1;
/** Dev (?freezeTube=1): slow the game to 1% a second into a barrel, for visual inspection. */
const freezeTube=import.meta.env.DEV&&routeQuery.get('freezeTube')==='1';
/** Dev (?place=1): move the paddler freely while the set rolls in and read off
 * the exact takeoff spot. I/K: out to sea / toward shore, J/L: along the reef
 * (hold Shift for fast), T: freeze/unfreeze the wave, Y: save the spot (kept for
 * later waves and copied). C is the replay camera-roll key, so never used here. */
const placeMode=import.meta.env.DEV&&routeQuery.get('place')==='1';
const placeKeys=new Set<string>();let placeReadout='',placeSaved='',placeSpotApplied:unknown=null;
// v2: the spot is a fixed point on the reef (along x, cross-shore z), never
// relative to the moving set (v1 put the paddler out by the incoming wave).
const PLACE_STORAGE='breakwater.devPlaceSpot.v2';
const readPlaceSpot=(id:string):{along:number;z:number}|undefined=>{try{return JSON.parse(localStorage.getItem(PLACE_STORAGE)??'{}')[id];}catch{return undefined;}};
const placeHud=placeMode?document.body.appendChild(Object.assign(document.createElement('pre'),{id:'place-hud'})):undefined;
if(placeHud)Object.assign(placeHud.style,{position:'fixed',top:'8px',left:'50%',transform:'translateX(-50%)',zIndex:'9999',margin:'0',padding:'8px 12px',background:'rgba(0,0,0,.72)',color:'#e8ffb0',font:'12px/1.45 ui-monospace,monospace',borderRadius:'6px',pointerEvents:'none',whiteSpace:'pre'});
if(placeMode){
 addEventListener('keydown',e=>{
  if(['KeyI','KeyJ','KeyK','KeyL'].includes(e.code)){placeKeys.add(e.code);e.preventDefault();e.stopPropagation();}
  if(e.code==='KeyT'){e.preventDefault();e.stopPropagation();devTimeScale=devTimeScale<1?1:.02;}
  if(e.code==='KeyU'){e.preventDefault();e.stopPropagation();try{const all=JSON.parse(localStorage.getItem(PLACE_STORAGE)??'{}');delete all[settings.profile?.id??''];localStorage.setItem(PLACE_STORAGE,JSON.stringify(all));}catch{}placeSaved='Saved spot cleared — next paddle-in uses the default start';}
  if(e.code==='KeyY'&&placeReadout){
   e.preventDefault();e.stopPropagation();
   const m=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined;
   if(m?.takeoff&&settings.profile&&m.takeoff.worldZ!==undefined){
    const spot={along:m.x-entryZone(settings.profile,'peak').x,z:m.takeoff.worldZ};
    try{const all=JSON.parse(localStorage.getItem(PLACE_STORAGE)??'{}');all[settings.profile.id]=spot;localStorage.setItem(PLACE_STORAGE,JSON.stringify(all));}catch{}
   }
   placeSaved='SAVED (U clears) '+new Date().toLocaleTimeString()+'\n'+placeReadout;
   navigator.clipboard?.writeText(placeReadout).catch(()=>{});console.info('[place]\n'+placeReadout);
  }
 },true);
 addEventListener('keyup',e=>placeKeys.delete(e.code),true);
}
function stepBlowoutVisuals(dt:number){
 const m=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined;
 // A new blowout sounds its warning as it winds up; the plume fires with the blast.
 if(m&&(m.blowout!==lastBlowoutState||m.blowout.id!==lastBlowoutId)){
  if(m.blowout.active&&m.blowout.age<0)actionAudio.blowoutWarning();
  lastBlowoutState=m.blowout;lastBlowoutId=m.blowout.id;lastBlowoutFired=m.blowout.active&&m.blowout.age>=0?m.blowout.id:-1;
 }
 if(m&&m.blowout.active&&m.blowout.age>=0&&lastBlowoutFired!==m.blowout.id){lastBlowoutFired=m.blowout.id;blowoutMist.burst(previousRider,new THREE.Vector3(handedness,0,0),new THREE.Vector3(0,0,-1),m.blowout.strength,Math.max(2,settings.height*.6),6,new THREE.Vector3(0,0,settings.waveSpeed/3.6));}
 blowoutMist.update(dt);
 blowoutWhiteout.style.opacity=String(Math.min(.92,blowoutMist.density(camera.position)*1.1));
 blowoutShake=m&&m.blowout.active&&m.blowout.age>=0?Math.max(0,1-m.blowout.age/2.2)*m.blowout.strength:0;
}
const natureSectionsLanded=new WeakSet<object>();
const natureRight=new THREE.Vector3(),natureRel=new THREE.Vector3(),natureCurl=new THREE.Vector3(),natureCentre=new THREE.Vector3(),natureAxis=new THREE.Vector3(),natureCarry=new THREE.Vector3(),natureViewport=new THREE.Vector2();
let natureWipeout=false,natureCloseout=false,natureSectionAt=0;
/** How much of the lip's outside strike is drawn (barrel-exterior-impact.ts `fade`): none while the lens is in the tube. */
let exteriorFade=1;
/** Nature mode, after the camera has moved: the soundscape follows the ride
 * (curl, tube, speed, air), gulls fly over and call, mist blows through the tube. */
function updateNature(dt:number,realDt:number){
 const m=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined;
 const inRide=natureMode&&!!surfMotion&&!heatVersus.active&&!playerSelect.active&&!rideFinish.active&&!superAirReplay.active&&!studio?.active;
 const riding=inRide&&!surfMotion!.reason&&!surferLab.wipeout.active;
 const tubed=riding&&!!m?.barrel.inside;
 const depth=tubed?Math.min(1,Math.max(0,m!.barrel.depthPressure)):0,tube=tubed?.55+.45*depth:0;
 camera.getWorldDirection(natureRel);natureRight.set(-natureRel.z,0,natureRel.x).normalize();
 // The breaking curl: the peel along the wave, on the wave's crest line.
 const rideWave=rideWaveSettings(),life=waveLifecycle(time,rideWave),peel=peelPosition(life.peelTime,rideWave);
 natureCurl.set(peel*handedness,rideWave.height*.5,life.z);natureRel.subVectors(natureCurl,camera.position);
 const curlDistance=natureRel.length(),breaking=life.stage==='Peeling'||life.stage==='Whitewater'?1:life.breaking;
 let curl=inRide?breaking*Math.exp(-Math.max(0,curlDistance-6)/26):0,curlPan=natureRel.dot(natureRight)/Math.max(1,curlDistance);
 // A section down the line (line-sections.ts) is heard as well as seen: it roars from where it breaks, rising as
 // its peak stands up, and cracks as its lip lands (below), so a rider can read it coming.
 let sectionLanded:{level:number;pan:number;distance:number}|undefined;
 if(inRide)for(const o of rideWave.secret?[]:waveLineSections(rideWave)){
  const age=life.peelTime-o.onset;if(age<-2||age>10)continue;
  natureRel.set(o.peak*handedness,rideWave.height*.5,life.z).sub(camera.position);
  const distance=natureRel.length(),near=Math.exp(-Math.max(0,distance-6)/26);
  const level=near*(age<0?.6*(1+age/2):Math.exp(-age/6)),pan=natureRel.dot(natureRight)/Math.max(1,distance);
  if(level>curl){curlPan=curl>0?(curlPan*curl+pan*level)/(curl+level):pan;curl=level;}
  if(age>=.3&&!natureSectionsLanded.has(o)){natureSectionsLanded.add(o);sectionLanded={level:near,pan,distance};}
 }
 const [wx,wz]=weatherWind(weatherSelection,1,forecastWind);
 natureSound.update({active:natureMode,suspended:document.hidden,speed:riding&&!paused?surfMotion!.speed:0,airborne:riding&&!paused&&!!m&&isAirMovePhase(m.aerial.phase),
  tube:paused?0:tube,curl:paused?curl*.4:curl,curlPan,wind:Math.hypot(wx,wz),pov:isPovCamera(cameraControl.value)},realDt);
 {
  // The board on the water (ride-water-sound.ts), in every mode: heard from where he is on screen.
  const shown=!!surfMotion&&!heatVersus.active&&!playerSelect.active&&!rideFinish.active&&!superAirReplay.active&&!studio?.active;
  const up=shown&&!surfMotion!.reason&&!surferLab.wipeout.active&&(surfMotion!.takeoff?.phase??'riding')==='riding';
  natureRel.copy(surferLab.position);natureRel.x*=handedness;const distance=natureRel.distanceTo(camera.position);natureRel.project(camera);
  rideWater.update({active:shown,suspended:paused||document.hidden,speed:up?surfMotion!.speed:0,bank:up?surfMotion!.bank:0,
   grounded:up&&(!m||m.aerial.phase==='grounded'),tube:up&&m?.barrel.inside?Math.min(1,Math.max(0,m.barrel.depthPressure)):0,
   airHeight:m?m.aerial.height:0,landings:m?m.aerial.landings:0,pan:Number.isFinite(natureRel.x)?natureRel.x:0,distance},realDt);
 }
 if(inRide&&!paused){
  // The lip landing on you, and the wave closing out behind the ride.
  const wiping=surferLab.wipeout.active;if(wiping&&!natureWipeout)natureSound.crash(1,0,.05);natureWipeout=wiping;
  const closing=waveCloseout.active;if(closing&&!natureCloseout&&!wiping)natureSound.crash(.85,curlPan,.3);natureCloseout=closing;
  // The pitching lip detonates section by section along the peel behind you.
  natureSectionAt-=dt;if(curl>.35&&!tubed&&natureSectionAt<=0){natureSound.crash(.55+.35*curl,curlPan,.6-.3*curl);natureSectionAt=2.6+Math.random()*3.2;}
  // A section down the line landing.
  if(sectionLanded&&sectionLanded.level>.05&&!wiping)natureSound.crash(.6+.35*sectionLanded.level,sectionLanded.pan,.65-.3*sectionLanded.level);
 }else{natureWipeout=surferLab.wipeout.active;natureCloseout=waveCloseout.active;}
 natureGulls.update(paused?0:dt,camera,{sheltered:tubed});
 for(const call of natureGulls.calls)natureSound.gull(call.pan,call.distance);
 // Mist only where the lens is in the tube's air pocket (the jetski films from the channel).
 const radius=Math.max(2,rideWave.height*.6);
 natureCentre.copy(surferLab.position);natureCentre.x*=handedness;natureCentre.y+=radius*.85;
 // (Along the tube, round its bend where the crest bends round: wave.ts crestTurnAt.)
 const turn=crestTurnAt(surferLab.position.x,time,rideWave),bent=Math.hypot(1,turn);
 natureAxis.set(handedness/bent,0,turn/bent);natureCarry.set(0,0,rideWave.waveSpeed/3.6);renderer.getDrawingBufferSize(natureViewport);
 const lensInTube=Math.hypot(camera.position.y-natureCentre.y,(camera.position.z-natureCentre.z)*natureAxis.x-(camera.position.x-natureCentre.x)*natureAxis.z)<radius*1.25;
 // The lip's outside strike, and V5's curtain froth (water.ts reefCurtainFroth), fade while the lens is in the tube:
 // from in there, through the clear curtain, its splash sheets and froth read as cauliflower clumps where the user's
 // clip shows only fine mist (Nov 1 2026: "can we swap the round puff balls or cauliflowers to a fine mist like the
 // reference here"); the tube's own spray is that mist.
 const lensTubed=!!m?.barrel.inside&&!m.reason&&lensInTube&&!keepsShotThroughTube(cameraControl.value);
 exteriorFade+=((lensTubed?0:1)-exteriorFade)*Math.min(1,(paused?0:dt)*4);
 impactWhitewater.exteriorMaterial!.uniforms.fade.value=mainWaveExterior.material.uniforms.fade.value=waveReef.reefCurtainFroth.value=exteriorFade;
 // (The whitewater's billows too: from in there they become fine mist, whitewater.ts insideMist.)
 for(const w of [impactWhitewater,...sectionWhitewater])w.material.uniforms.insideMist.value=1-exteriorFade;
 barrelMist.update(paused?0:dt,camera,{intensity:tubed&&lensInTube&&!keepsShotThroughTube(cameraControl.value)?.55+.45*depth:0,axis:natureAxis,centre:natureCentre,radius,depth,carry:natureCarry,viewport:natureViewport});
}
// False travel distance (coast-parallax.ts): at Duranbah the coast recedes with
// the ride, so the beach and Point Danger's hill draw closer by only part of the
// way. Each ride starts from the real coast; the offset builds once riding.
let parallaxRide:unknown,parallaxOn=false,parallaxX0=0,parallaxZ0=0;
/** ?parallax=0 shows the true distance, to compare. */
const parallaxOff=routeQuery.get('parallax')==='0';
function updateCoastParallax(){
 const m=surfMotion,id=settings.profile?.id;
 if(!m||!id||!COAST_PARALLAX[id]||parallaxOff){parallaxRide=undefined;parallaxOn=false;breakEnvironment.setParallax(0,0);return;}
 if(m!==parallaxRide){parallaxRide=m;parallaxOn=false;breakEnvironment.setParallax(0,0);}
 const z=waveLifecycle(time,rideWaveSettings()).z;
 if(!parallaxOn){if(m.takeoff&&m.takeoff.phase!=='riding')return;parallaxOn=true;parallaxX0=m.x;parallaxZ0=z;}
 const [dx,dz]=coastParallax(id,parallaxX0,parallaxZ0,m.x,z);breakEnvironment.setParallax(dx,dz);
}
function stepPlacement(realDt:number){
 if(!placeHud)return;
 const m=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined,e=m?.takeoff,s=settings;
 if(!m||!e||!s.profile){placeHud.textContent='PLACE MODE · start a ride (free surf)';return;}
 const fast=rideKeys.has('ShiftLeft')||rideKeys.has('ShiftRight')?3:1,v=10*fast*realDt;
 if(e.phase==='paddling'){
  // A saved spot is where each new paddle-in starts (along the reef, out from the set).
  const saved=readPlaceSpot(s.profile.id);
  if(saved&&Number.isFinite(saved.z)&&placeSpotApplied!==e&&e.worldZ!==undefined){
   placeSpotApplied=e;m.x=entryZone(s.profile,'peak').x+saved.along;e.worldZ=saved.z;
   // Wind the wave clock so the set starts 40 m out to sea from the spot (a
   // spot further out than the default would otherwise already be passed).
   const lead=40,w0=waveLifecycle(surfStartTime+m.age,s),shift=(w0.z-(saved.z-lead))/(s.waveSpeed/3.6);
   if(Number.isFinite(shift)){time-=shift;surfStartTime-=shift;}
  }
  if(placeKeys.has('KeyJ'))m.x-=v;if(placeKeys.has('KeyL'))m.x+=v;
  if(e.worldZ!==undefined){if(placeKeys.has('KeyI'))e.worldZ-=v;if(placeKeys.has('KeyK'))e.worldZ+=v;}
 }
 const t=surfStartTime+m.age,w=waveLifecycle(t,s),peel=peelPosition(w.peelTime,s),peak=entryZone(s.profile,'peak');
 placeReadout=[`break ${s.profile.id} seed ${s.profile.seed} · phase ${e.phase}${devTimeScale<1?' · FROZEN (T)':''}`,
  `along reef: ${(m.x-peak.x).toFixed(1)} m from the peak zone (x ${m.x.toFixed(1)})`,
  `ahead of peel: ${(m.x-peel).toFixed(1)} m${e.phase!=='paddling'?` · popped at ${e.entryGap.toFixed(1)} m`:''}`,
  `lineup (fixed): z ${e.worldZ?.toFixed(1)??'-'} · out from wave now: ${e.worldZ!==undefined?(e.worldZ-w.z).toFixed(1):'-'} m · breaking ${(w.breaking*100).toFixed(0)}%`,
  // The set pitches at a fixed distance offshore (waveLifecycle: z -22 to -5),
  // so this is how broken it will be when it reaches this spot.
  `at this spot the wave arrives ${e.worldZ!==undefined?(smooth(-22,-5,e.worldZ)*100).toFixed(0):'-'}% broken (I = further out, K = further in)`,
  'I/K out/in · J/L along · Shift fast · T freeze · Y save · U clear'].join('\n');
 placeHud.textContent=placeReadout+(placeSaved?'\n\n'+placeSaved:'');
}
if(import.meta.env.DEV)(window as Window&{__breakwaterDev?:unknown}).__breakwaterDev={
 timeScale(x:number){devTimeScale=Math.max(.01,Math.min(1,x));},
 /** The extreme trick cam: its zoom (0-1), the move it frames and the clock it runs at (a share of real time). */
 trickCam(){return {zoom:+trickCam.zoom.toFixed(3),kind:trickCam.kind,scale:+trickCam.timeScale(1).toFixed(3),camera:cameraReadout.textContent};},
 /** The wave sheet's worker (wave-sheet-host.ts): running, its last wait and build (ms); verify compares its frames with the page's. */
 waveSheet(o?:{verify?:boolean;worker?:boolean;slow?:number}){if(o?.verify!==undefined){sheetChecks.on=o.verify;Object.assign(sheetChecks,{frames:0,columns:0,seas:0,mismatches:0,first:''});}
  if(waveSheetHost&&o?.worker!==undefined)waveSheetHost.enabled=o.worker;if(waveSheetHost&&o?.slow!==undefined)waveSheetHost.slow=o.slow;
  return {shared:sharedSheet,isolated:globalThis.crossOriginIsolated,stride:sheet.stride,...waveSheetHost?.diagnostics,checks:{...sheetChecks}};},
 /** Measuring (tools/perf): a fresh free-surf wave now, out of any pause. */
 ride(){if(paused)togglePause();startFreeSurfRide();return surfMotion?.takeoff?.phase??null;},
 // The heat's rival in the lineup (lineup-rival.ts). `heatWave(true)`: a new heat wave with the rival holding priority.
 lineupRival(){const at=lineupRival.position;return {state:lineupRival.state,at:at?at.toArray().map(v=>+v.toFixed(2)):null,rider:surferLab.position.toArray().map(v=>+v.toFixed(2)),queue:heat.priority?.queue.slice()??null,early:heat.early??null,elapsed:+heat.elapsed.toFixed(1),rival:heat.entrants[1]?.waves.map(w=>w.score)??[],phase:surfMotion?.takeoff?.phase??null};},
 heatWave(rivalFirst=false,goes=false){devRivalGoes=goes;if(paused)togglePause();const p=enableHeatPriority(heat);if(p&&rivalFirst&&!p.riding['cpu-0'])p.queue=['cpu-0',...p.queue.filter(id=>id!=='cpu-0')];startCompetitionRide(true,true);return lineupRival.state;},
 /** Today's conditions on this wave (daily-forecast.ts) and the Wave of the Day (wave-of-the-day.ts): what the wave took. */
 forecast(){const f=todaysForecast();return {forecast:f,lines:f&&forecastLines(f),conditions:settings.conditions,variant:settings.waveVariant,wind:forecastWind,wotd:wotd&&{day:wotd.day,breakId:wotd.breakId,seed:wotd.seed,variant:wotd.variant,save:readWotd(careerStorage).days[wotd.day],board:dayBoard}};},
 /** The surfer's-eyes view (pov-camera.ts): where it looks and where the rider's head faces (radians), how much of it
  * is locked to the body in the air, the ride's phase and the air's. followHead false: the old gaze on the water (line
  * of travel and the face down the line), to compare. */
 pov(followHead?:boolean){if(followHead!==undefined)povFollowHead=followHead;
  const m=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined,look=povRig.target.clone().sub(povRig.position).normalize();
  return {yaw:povRig.yaw,pitch:povRig.pitch,roll:povRig.roll,lookYaw:Math.atan2(look.z,look.x),lookPitch:Math.asin(look.y),up:povRig.up.toArray(),airLock:povRig.airLock,u:m?.u,airPhase:m?.aerial.phase,spin:m?.aerial.spin,trick:m?.aerial.trick.id??null,
   faceYaw:Math.atan2(povFace.z,povFace.x),facePitch:Math.asin(povFace.y),following:Number.isFinite(povRig.faceYaw),boardYaw:Math.atan2(povNose.z,povNose.x),deck:povDeck.toArray(),fov:povRig.fov,
  phase:surfMotion?.takeoff?.phase??null,air:cameraReadout.dataset.airborne==='true',wipeout:surferLab.wipeout.active||!!surfMotion?.reason,paused,tube:povTube,speed:surfMotion?.speed??0};},
 /** Every frame-profiler section's mean and p95 over its last 120 samples (tools/perf/frame-cost.mjs prints them). */
 profile(reset=false){const r=Object.fromEntries(profiler.names().map(n=>[n,profiler.summary(n)]));if(reset)profiler.reset();return r;},
 /** Rain on the water (rain-surface.ts): x its share (0 off, 1 as the weather); returns the rain the water has now. */
 rainOnWater(x?:number){if(x!==undefined)devRainOnWater=Math.max(0,x);return clearwaterUniforms.cwRain.value;},
 /** Lightning (lightning.ts): a strike now where the camera looks; returns the flash and bolts showing. */
 lightning(strike=true){if(strike)lightning.strike(camera,700,ocean.position.y);return {flash:lightning.flash,bolts:lightning.bolts,segments:(lightning.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount,visible:lightning.mesh.visible};},
 /** Cloud shadows (cloud-shadow.ts): their strength (0 off); returns it and the key light's share at the rider. */
 cloudShadows(strength?:number){if(strength!==undefined){CLOUD_SHADOW.strength=Math.max(0,Math.min(1,strength));cloudShadow.invalidate();}return {strength:CLOUD_SHADOW.strength,key:cloudShadow.key};},
 /** The upscale sharpening (cas-sharpen.ts): on/off; returns whether it's on and the amount this frame gets. */
 sharpen(on?:boolean){if(on!==undefined)CAS_SHARPEN.enabled=on;return {enabled:CAS_SHARPEN.enabled,amount:casAmount(devicePixelRatio/renderer.getPixelRatio())};},
 /** Water model E's sea (web-ocean.ts): its wind sea and swell, per-cascade heights, slopes and folding, foam cover. */
 webOcean(set?:Record<string,number|number[]>){
  for(const [k,v] of Object.entries(set??{})){const u=(webOceanUniforms as Record<string,{value:unknown}>)[k];if(u&&typeof u.value==='number'&&typeof v==='number')u.value=v;else if(Array.isArray(v))(u?.value as {fromArray?:(a:number[])=>void})?.fromArray?.(v);}
  return {sun:lighting.skySun.value.toArray(),skyOn:webSky.active,sunE:webSky.sunIlluminance.toArray(),...webOcean.stats()};
 },
 /** The kayak cam on this wave's kayakers now, as if aired or sprayed (to see the cut, the drench and the lurch). */
 kayakCut(kind?:'air'|'spray'){
  if(!kind)return {cut:kayakCut?{...kayakCut}:null,scale:+kayakCutScale.toFixed(3),anchor:(()=>{const a=new THREE.Vector3(),n=new THREE.Vector3(),l=new THREE.Vector3(),b=new THREE.Vector3();return wildlifeView.kayakAnchor(a,n,l,b)?{at:a.toArray(),normal:n.toArray(),along:l.toArray(),shore:b.toArray()}:null;})(),reason:surfMotion?.reason??null,camera:cameraReadout.textContent};
  const e=encounters.find(k=>k.species==='kayak');if(!e)return 'no kayakers on this wave';if(kind==='spray'||!e.done){e.done=e.rewarded=true;e.how=kind;}startKayakCut(kind);return kind;},
 /** The action mixer's loops and voices now (the props in the water: prop-audio.ts). */
 sounds(){const st=actionAudio.status;return {looping:[...st.looping],playing:[...st.playing],error:st.error};},
 /** The World Tour career's Goal Tape here (career-ladder.ts): the venue, its goals' state and the last wave's ride log.
  * 'complete' makes the next objective (objectives.ts) as a wave would, banner and save included, to see the HUD. */
 tape(action?:'complete'){
  if(action==='complete'&&ladder&&ladderVenue){const g=nextObjective(tapeFor(ladderVenue,ladderTier),ladder.goals,!!ladderHeatTier);if(g)tapeResult({ladder:{...ladder,goals:{...ladder.goals,[g.id]:{value:g.target,done:true}}},completed:[g]});}
  return {venue:ladderVenue??null,goals:ladder?.goals??null,logging:rideLog.active,last:lastRideSummary??null};
 },
 /** The flow meter (surf-flowmeter.ts): its zone and what it opens. 'fire' fills it, 'spend' spends a super air,
  * 'wipeout' takes that demerit, 'reset' starts it COLD. */
 flow(action?:'fire'|'spend'|'wipeout'|'reset'){
  if(action==='fire')flowmeter.fillForPractice();else if(action==='spend')flowmeter.consume();else if(action==='wipeout')showFlow(flowmeter.wipeout());
  else if(action==='reset'){flowmeter.reset();flowHud.reset();}
  return {zone:flowmeter.zone.id,heat:flowmeter.ratio,multiplier:flowmeter.multiplier,perfectWindow:flowmeter.perfectWindow,tubeStall:flowmeter.tubeStallUnlocked,superAir:flowmeter.ready,superAirsUsed:flowmeter.superAirsUsed};
 },
 /** Angourie's close whale (ambient-whales.ts) launches beside the rider in `seconds` (to see it; false: none here);
  * no seconds: where it is and what it's done, and the water on the lens. */
 whale(seconds?:number){if(seconds!==undefined)return ambientWhales.launchClose(seconds);const st=ambientWhales.closeStatus();const ndc=st?new THREE.Vector3(...st.world).project(camera).toArray().map(v=>+v.toFixed(2)):null;return {...st,ndc,lens:lensDrops.on,sheet:+lensDrops.sheet.toFixed(2),camera:camera.position.toArray().map(v=>+v.toFixed(1))};},
 /** Water thrown on the lens (lens-drops.ts) as a splash this strong (0-1) would, from `side` (-1..1): to watch the
  * drops gather and run. The drops on it now. */
 lens(strength?:number,side=0){if(strength!==undefined)lensDrops.splash(strength,side);return lensDrops.drops.map(d=>[+d.x.toFixed(3),+d.y.toFixed(3),+d.r.toFixed(4)]);},
 /** Wildlife and hazards (wildlife.ts): this wave's encounters. A species makes the next wave bring it. */
 /** A beach park's obstacles on this wave and the gaps made on it (park-gaps.ts), and those found at the break. */
 parkGaps(){return {spots:parkGaps.spots.map(o=>({...o})),chain:parkGaps.chain,made:Object.fromEntries(parkGaps.made),rider:{...parkRider,flair:parkRider.flair&&{...parkRider.flair}}};},
 wildlife(species?:Species|'on-line',beside=0){
  // 'on-line': this wave's hazards onto the rider's own line, 25 m ahead (to try a hit); `beside`: that many metres up
  // the face from it (to try a near miss: a hurdle is hit only where his board touches it, wildlife.ts boardTouches).
  if(species==='on-line'){const m=surfMotion;if(m)for(const e of encounters)if(isHazard(e.species)||isObstacle(e.species)){e.x=m.x+25;e.u=m.u+beside/(wildRider.metresPerU??HURDLE_TOUCH.metresPerU);for(const member of e.members){member.dx=0;member.du=0;}}}
  // (A species: on this wave now, re-rolled with it, as well as the next.)
  // (The lab's face start is a practice ride, with no wildlife: forcing one makes it a ride that has them.)
  else if(species){forcedSpecies=species;encountersRolled=false;tubePractice=false;}
  return {off:Object.entries({competitionActive,tubePractice,carvingTest,superAirDemo,hiddenReplay}).filter(([,v])=>v).map(([k])=>k),next:forcedSpecies??null,encounters:encounters.map(e=>({species:e.species,x:+e.x.toFixed(1),u:e.u,warned:e.warned,done:e.done,rewarded:e.rewarded,hit:e.hit,breach:+e.breach.toFixed(2),calls:wildlifeView.calls(e)??null,called:callsHeard.has(e)})),faceMark:{...hazardFaceMark.state},riderX:surfMotion?.x,
  riderU:surfMotion?.u,metresPerU:wildRider.metresPerU,board:wildRider.board?{...wildRider.board}:undefined,reason:surfMotion?.reason||null,
  seen:wildlifeView.group.children.filter(c=>c.visible).map(c=>c.getWorldPosition(new THREE.Vector3()).toArray().map(n=>+n.toFixed(1))),
  // The replay studio's (its own view, drawn from a clip's frames) beside the live view's, to the mm, and the tape's
  // clock now (a clip's frame times).
  replay:{tape:sessionTapeClock,live:wildlifeView.group.visible?wildlifeView.group.children.filter(c=>c.visible).map(c=>c.getWorldPosition(new THREE.Vector3()).toArray().map(n=>+n.toFixed(3))):[],
   seen:replayWildlife.group.visible?replayWildlife.group.children.filter(c=>c.visible).map(c=>c.getWorldPosition(new THREE.Vector3()).toArray().map(n=>+n.toFixed(3))):[]},
  // The crew and the channel boats (surf-crew.ts, channel-boats.ts), where they are.
  props:[...crew.group.children,...channelBoats.group.children].filter(c=>c.visible).map(c=>({name:c.name,at:c.getWorldPosition(new THREE.Vector3()).toArray().map(n=>+n.toFixed(1))})),
  // Those and the pickups as the live views draw them and as the replay studio does (prop-replay.ts), by name, to the mm.
  replayProps:{live:shownProps(liveProps),seen:shownProps([replayCrew.group,replayBoats.group,...Object.values(replayMarkers).map(v=>v.group)])}};},
 /** Stat points (stat-points.ts): the surfer's found pickups, spent pips and this wave's pickups. 'grant' marks his next
  * unfound pickup found (to try the STATS page). */
 /** Social status (social-status.ts): the rider's following and boosts, this stop's IG boost on the wave; 'boost-here' lays
  * it 40 m ahead of the rider (a grounded pickup at the face), 'tape-here' shows the stop's secret tape 30 m ahead (to
  * look at), 'add' 10,000 followers. */
 social(action?:'boost-here'|'tape-here'|'add'){
  const storage=statStorage(),here=boostAt(ladderTier,ladderVenue);
  if(action==='add')rewardFollowers(10_000,'DEV');
  if(action==='boost-here'&&here&&surfMotion){igBoostLaid=true;igBoost={id:here.id,char:`phone:${here.value}`,spot:'lip',x:surfMotion.x+40,u:.2,collected:false};}
  const tape=tapeAt(ladderTier,ladderVenue);
  if(action==='tape-here'&&tape&&surfMotion){secretTapeLaid=true;secretTape={id:tape.id,char:'tape',spot:'barrel',hide:tape.hide,x:surfMotion.x+30,u:.2,collected:false};}
  return {rider:riderId,...readSocial(storage,riderId),stop:here?.id,boost:igBoost?{x:igBoost.x,spot:igBoost.spot,collected:igBoost.collected}:undefined,tape:secretTape?{x:secretTape.x,hide:secretTape.hide,collected:secretTape.collected}:undefined,tapes:readTapes(storage,riderId),riderX:surfMotion?.x};
 },
 stats(action?:'grant'|'touch',ahead=25){
  const storage=statStorage();
  // 'touch': the first pickup onto the open face `ahead` m ahead on his line as a tube one (taken out here only by
  // touching it).
  if(action==='touch'&&surfMotion&&statPickups[0])Object.assign(statPickups[0] as unknown as {x:number;u:number;spot:string},{x:surfMotion.x+ahead,u:surfMotion.u,spot:'barrel'});
  if(action==='grant'){const points=readStatPoints(storage,riderId),next=STAT_VENUES.flatMap(v=>[pickupId(v,1),pickupId(v,2)]).find(id=>!points.found.includes(id));if(next)findPickup(storage,riderId,next);}
  const points=readStatPoints(storage,riderId);
  return {surfer:riderId,found:points.found,spent:points.spent,applied:riderUpgrades(),devStats,unspent:unspent(points),pickups:statPickups.map(p=>({id:p.id,spot:p.spot,x:+p.x.toFixed(1),collected:p.collected})),riderX:surfMotion?.x};
 },
 /** The 2-minute run (timed-run.ts): its clock, points (best two), waves, targets and letters. 'horn' runs the clock
  * out; 'letters' lays a wave's letters from where the rider is now (a look at them without riding one); 'wave' gives
  * the wave being ridden more points (the second argument; as C-O-M-B-O's bonus does) and paddles into the next,
  * banking it. */
 run(action?:'horn'|'letters'|'touch'|'wave',beside=2.5,ahead=20){
  if(action==='horn'&&timedRun)timedRun.step(timedRun.remaining);
  if((action==='letters'||action==='touch')&&timedRun&&surfMotion){comboLetters.begin(placeRunLetters(surfMotion.x,rideWaveSettings()));runLettersLaid=true;}
  // 'touch': the B and the last O onto the open face `ahead` m ahead as tube letters (taken only in the tube, so out
  // here only by touching them as drawn, pickup-touch.ts): the B on his line, the O `beside` m up the face from it.
  if(action==='touch'&&timedRun&&surfMotion){const m=surfMotion,[,,,b,o]=comboLetters.letters as unknown as {x:number;u:number;spot:string}[];
   Object.assign(b,{x:m.x+ahead,u:m.u,spot:'deep'});Object.assign(o,{x:m.x+ahead,u:m.u+beside/(wildRider.metresPerU??HURDLE_TOUCH.metresPerU),spot:'deep'});}
  if(action==='wave'&&timedRun&&!timedRun.finished){surfScoring.awardWaveBonus(beside);startFreeSurfRide();}
  return timedRun?{remaining:timedRun.remaining,score:timedRun.score(surfScoring.total),live:surfScoring.total,waves:[...timedRun.waves],counting:timedRun.counting(surfScoring.total),needs:timedRun.needs(surfScoring.total),
   targets:timedRun.targets,combo:timedRun.combo,finished:timedRun.finished,riderX:surfMotion?.x,
   letters:comboLetters.letters.map(l=>({char:l.char,spot:l.spot,x:+l.x.toFixed(1),u:l.u,collected:l.collected})),inBarrel:surfMotion&&isDynamic(surfMotion)?surfMotion.barrel.inside:null,
   sprites:lettersView?.group.children.map(c=>({visible:c.visible,at:c.position.toArray().map(n=>+n.toFixed(1)),scale:+c.scale.x.toFixed(2)}))}:null;
 },
 /** Stacked bonuses (stack-bonus.ts): one of the user's examples (stack-bonus-examples.ts: 'reverse-section',
  * 'grabs-barrel', 'alley-m-kayak', 'repeat-grabs') played through the ride's own detector, callout and payout, its
  * moves just done (ending now on the ride's clock) on a string of their own (the wave's earlier stacks cleared, so the
  * judged mark shows this example's lift alone); no argument: the string so far. Returns the calls, the points, and the
  * wave's judged mark with its stacks (`mark`) and without (`unstacked`). */
 /** The pad's rumble (pad-haptics.ts): an event played past the pause and OFF gates ('landing', 'wipeout', 'gnarly', …;
  * 'all': each in turn, 1.1 s apart); nothing: what the pad and browser offer, the settings and the last effects sent. */
 haptics(event?:HapticEvent|'all'){return padHaptics.dev(event);},
 stack(example?:StackExampleId){
  const calls:StackCall[]=[],before=surfScoring.total;
  if(example){
   stackBonus.reset();const steps=STACK_EXAMPLES[example](),now=surfMotion?.age??0,shift=now-.05-steps[steps.length-1].at;
   for(const st of steps){const at=st.at+shift;if(st.feat)stackBonus.feat(st.feat,at);
    const call=stackBonus.step(at,st.move?[{...st.move,at:(st.move.at??st.at)+shift}]:[],!!st.busy);if(call){calls.push(call);awardStack(call);}}
  }
  return {calls,value:stackBonus.value,items:stackBonus.items.map(i=>i.feats.map(f=>f.label)),paid:stackBonus.paid,points:surfScoring.total-before,total:surfScoring.total,
   showing:stackHud.showing?.word??null,run:timedRun?{score:timedRun.score(surfScoring.total),live:surfScoring.total}:null,
   peaks:stackBonus.peaks,lift:stackBonus.lift,mark:waveSummary().judging.score,unstacked:finishSummary(surfScoring.total,surfScoring.count,surfScoring.judged).judging.score};
 },
 /** The Nominator (nominator.ts): 'call' makes the next call now (`id` picks it: 'indy-360'), 'make' lands the open
  * call, 'time' runs its clock out, 'wipeout' wipes out with it on you; the state either way. */
 nominator(action?:'call'|'make'|'time'|'wipeout'|'finale',id?:string){
  const n=nominator;if(!n)return null;
  if(action==='call'&&id){const e=n.force(id);if(e)nominatorEvent(e);}
  else if(action==='call'&&n.phase==='waiting')for(const e of n.step(60,false))nominatorEvent(e);
  // The session's last call now: an exit air (id one, or the first), made by recognising it in the air.
  if(action==='finale'){const e=n.force(id??EXIT_CALLS[0].id,NOMINATOR.sessionCalls);if(e)nominatorEvent(e);}
  if(action==='make'&&n.phase==='called'&&n.call){if(n.clock>=n.limit)n.step(.05,true);for(const e of n.offer(scoreMaking(n.call)))nominatorEvent(e);}
  if(action==='time'&&n.phase==='called')for(const e of n.step(n.clock+.01,true))nominatorEvent(e);
  if(action==='wipeout'&&n.phase==='called'){n.step(.01,true);for(const e of n.step(0,false,true))nominatorEvent(e);}
  return {phase:n.phase,round:n.round,of:NOMINATOR.sessionCalls,survived:n.survived,call:n.call?.id,title:n.call?.title,clock:+n.clock.toFixed(2),limit:n.limit,running:n.running,resultsOpen:!!nominatorHud?.resultsOpen};
 },
 /** The filmed views' lens (cine-lens.ts): forced on or off at once, or back to the view's (no argument). */
 cineLens(on?:boolean){devCine=on;if(on!==undefined)Object.assign(cineLens,on?{vignette:CINE_LENS.vignette,grain:CINE_LENS.grain,soften:CINE_LENS.soften}:{vignette:0,grain:0,soften:0});return {...cineLens};},
 /** The wave pool's long lens (pool-lens.ts) forced on or off at once (undefined: the game's own again); the lens. */
 poolLens(on?:boolean){devPoolLens=on;if(on!==undefined)Object.assign(cineLens,{dof:on?1:0,grainAll:on?POOL_LENS.grain:0});return {...cineLens};},
 /** Review: give the current wave variant n's peel surges (0 = as authored); returns its stretches in wave metres. */
 variant(n:number){const p=settings.profile;if(!p)return [];setBreakVariant(p,n);updateWave();return peelSurges(p).map(r=>({x0:breakPosition(p,r.start),x1:breakPosition(p,r.end),pace:r.pace}));},
 /** Review: the peel's wave-space position now, and the world x sign (lefts mirror). */
 peel(){return {x:peelPosition(waveLifecycle(time,settings).peelTime,settings),hand:handedness};},
 // Foam audit (wave-body-foam.ts): the water draws the foam it lays on each wave's unbroken body (tools/foam-audit); the sheet's x-range to frame its ends.
 foamAudit(mode?:false|'paint'|'frame'){if(mode!==undefined)setFoamAudit(mode);return {mode:foamAuditOn(),sheet:[sheet.xStart,sheet.xEnd]};},
 /** Review: a floater (surf-floater.ts) as the ridden wave's next section down the line starts to pitch, Triangle
  * held `hold` s (riding its lip). */
 floater(hold=.6){devFloater=true;devFloaterHold=hold;return true;},
 /** Review: a closeout turn (surf-closeout-turn.ts) off the ridden wave's next section down the line, `ahead` m down the
  * line of its peak, hit once the lip there has pitched `at` m past its breaking front (the apex newly formed about -5). */
 closeoutTurn(at=-5,ahead=4){devCloseout={at,ahead};return true;},
 /** Review: this wave's sections down the line (line-sections.ts): kind, peak x, the curl's lead there (m), and
  * the game time its peak pitches. */
 /** The wave pool's air section claps (pool-clap-spray.ts): where, when (peel time) and how high the crest is. */
 poolWedge(){return poolCrumble.frame;},
 poolClaps(){const m=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined,s=rideWaveSettings(),t=m?surfStartTime+m.age:time,peelTime=waveLifecycle(t,s).peelTime;
  return {claps:poolClap.claps,clock:+t.toFixed(3),peelTime:+peelTime.toFixed(3),curl:+peelPosition(peelTime,s).toFixed(2),rider:m?{x:+m.x.toFixed(2),u:+m.u.toFixed(3),air:m.aerial.phase,height:+m.aerial.height.toFixed(2),reason:m.reason||undefined,failure:m.aerial.failure||undefined,result:m.aerial.lastResult||undefined}:null};},
 sections(){const s=rideWaveSettings();return waveLineSections(s).map(o=>({kind:o.kind,peak:+o.peak.toFixed(1),lead:+o.peakLead.toFixed(1),strength:+o.strength.toFixed(2),
  time:+(o.onset+40/(s.waveSpeed/3.6)+29/s.speed).toFixed(2),shoal:+o.shoal.x.toFixed(1)}));},
 /** Review: the break's shoals (line-sections.ts) and the ride's speeds they are laid for. */
 shoals(){const s=rideWaveSettings();return {speed:s.speed,waveSpeed:s.waveSpeed,variant:s.profile?breakVariant(s.profile):0,list:s.profile?breakShoals(s.profile,s.speed,s.waveSpeed/3.6).map(o=>({kind:o.kind,x:+o.x.toFixed(1),reach:+o.reach.toFixed(1)})):[]};},
 /** Review: where the ride's waves break as the curl reaches wave-local x (world metres; the shoals lie out to sea of it). */
 breakLine(x:number){const s=rideWaveSettings();if(!s.profile)return null;return [x*handedness,0,pocketZ(s.profile,x,s)];},
 /** Review: the wave's surface at wave-local x and face position u now, in world metres. */
 sample(x:number,u:number){const p=sampleTravellingWave(x,u,time,rideWaveSettings());return [p[0]*handedness,p[1],p[2]];},
 /** Review: this wave's fork (wave-fork.ts) — where it splits and the path taken, if any. */
 fork(){const f=waveFork.fork;return f?{origin:f.origin,path:waveFork.path??null,hand:handedness}:null;},
 /** Free camera for scenery checks: position and target in world metres (orbit stays on). */
 view(px:number,py:number,pz:number,tx:number,ty:number,tz:number,fov?:number){devFreeCam=true;cameraControl.value='overview';camera.clearViewOffset();surfCamera.reset();(document.getElementById('surfer-follow') as HTMLInputElement).checked=false;orbit.maxDistance=1e5;orbit.maxPolarAngle=Math.PI;devFov=fov??0;if(fov){camera.fov=fov;camera.updateProjectionMatrix();}camera.position.set(px,py,pz);orbit.target.set(tx,ty,tz);orbit.update();},
 /** The rider's spot on the face in world space (dev, for clip-matched cameras):
  * contact point, out of the face, down the line, and the face's foot and crest heights. */
 face(){const m=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined;if(!m)return null;const t=surfStartTime+m.age,c=faceContact(m.x,m.u,t,settings),w=(v:THREE.Vector3)=>[v.x*handedness,v.y,v.z].map(n=>+n.toFixed(3));
  return {point:w(c.position),normal:w(c.normal),along:w(c.along),foot:+faceContact(m.x,1/7,t,settings).position.y.toFixed(3),crest:+faceContact(m.x,2/7,t,settings).position.y.toFixed(3)};},
 rider(){return previousRider.toArray();},
 /** The surfer being ridden (dev). */
 riderId(){return riderId;},
 /** The camera's world position and where it looks (dev). */
 /** The see-through method, overriding the Graphics setting ('screen' | 'three'), or back to the setting's (no argument);
  * whether its back faces are drawn, and at what share of the resolution (0: the setting's, GraphicsTier.backFaces);
  * whether the copy carries distances for the water's depth check (false: as before Nov 8). */
 seeThrough(mode?:'screen'|'three',backFaces?:boolean,backScale?:number,depthCheck?:boolean){seeThroughOverride=mode??null;if(depthCheck!==undefined)seeThroughCopy.depthCheck=depthCheck;if(backFaces!==undefined)seeThroughCopy.backFaces=backFaces;if(backScale!==undefined){backScaleOverride=backScale||undefined;seeThroughCopy.backScale=backScale||graphics.tier.backFaces;seeThroughCopy.prepare(seeThroughCopy.active);}return {mode:seeMode,backScale:seeThroughCopy.backScale,backDrawn:seeThroughCopy.backDrawn};},
 /** Cost per frame, timed honestly (gpu-bench.ts): drawn `frames` times back to back with the loop held, then a fence.
  * 'draw' (the GPU's cost): the main view and its post only, nothing simulated. 'frame': the whole frame with the clock
  * held (the CPU's wave sheet included, ~35 ms headless). Toggle a feature between two runs to price it. */
 /** A ripple ring (impact-rings.ts) to look at: on the sea `where` m in front of the camera, or at a world point;
  * returns how many are live. */
 ring(kind:ImpactKind='breach',where:number|[number,number,number]=12){
  if(typeof where==='number'){camera.getWorldDirection(impactAt);impactAt.y=0;impactAt.normalize().multiplyScalar(where).add(camera.position);impactAt.y=0;}
  else impactAt.fromArray(where);
  impactRings.add(impactAt,kind,time);impactRings.update(time);return impactRings.live;},
 /** Wipes the rider out now (to see the wipeout and its hold-down shot, holddown-camera.ts); with `onlyRiding`, not
  * before he's up and riding with his animation loaded (it says what it's waiting for until then). */
 wipeout(reason='Wiped out (dev)',onlyRiding=false){
  if(!surfMotion)return null;
  const phase=isDynamic(surfMotion)?surfMotion.takeoff?.phase??'riding':'riding';
  if(onlyRiding&&(phase!=='riding'||!surferLab.animationReady))return {waiting:phase,animation:surferLab.animationReady};
  surfMotion.reason=reason;return reason;},
 /** Under the water now (underwater.ts): on, and the surface's height above the camera. */
 underwater(){return {on:underwaterUniforms.uwOn.value>.5,level:+underwaterUniforms.uwLevel.value.toFixed(2),camera:camera.position.toArray().map(n=>+n.toFixed(2))};},
 /** The FPV drone's frame check (drone-cam.ts; dev): the rider's head, hips and feet as the lens sees them (normalized
  * device coords: in frame while |x| and |y| are under 1, in front of the lens while z is), whether the drawn wave (its
  * grid, wave-local) is between the lens and his head or his hips, whether his hips are inside the water (swallowed by
  * the lip: no lens sees him), and whether the lens is under the water. */
 riderInView(){
  const h=handedness,eye=camera.position,bones:{head?:THREE.Vector3;hips?:THREE.Vector3}={};
  surferLab.root.updateWorldMatrix(true,true);
  surferLab.root.traverse(o=>{if(!(o as THREE.Bone).isBone)return;const n=o.name.toLowerCase();
   if(!bones.head&&/head$/.test(n))bones.head=o.getWorldPosition(new THREE.Vector3());
   if(!bones.hips&&/pelvis|hips$/.test(n))bones.hips=o.getWorldPosition(new THREE.Vector3());});
  const feet=previousRider.clone(),head=bones.head??feet.clone().setY(feet.y+1.7),hips=bones.hips??feet.clone().setY(feet.y+.9);
  camera.updateMatrixWorld();
  const ndc=(p:THREE.Vector3)=>p.clone().project(camera).toArray().map(n=>+n.toFixed(3));
  const ray=new THREE.Ray(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),hit=new THREE.Vector3();
  const corner=(out:THREE.Vector3,i:number,j:number)=>out.fromArray(positions,(i*(nu+1)+j)*3);
  const blocked=(p:THREE.Vector3)=>{
   const o=new THREE.Vector3(eye.x*h,eye.y,eye.z),t=new THREE.Vector3(p.x*h,p.y,p.z),length=o.distanceTo(t);
   ray.set(o,t.clone().sub(o).normalize());
   const lo=Math.min(o.x,t.x)-.5,hi=Math.max(o.x,t.x)+.5,near=(q:THREE.Vector3)=>q.distanceTo(o)<length-.15;
   for(let i=0;i<nx;i++){
    const x0=positions[i*(nu+1)*3],x1=positions[(i+1)*(nu+1)*3];if(Math.max(x0,x1)<lo||Math.min(x0,x1)>hi)continue;
    for(let j=0;j<nu;j++){
     corner(a,i,j);corner(b,i+1,j);corner(c,i,j+1);if(ray.intersectTriangle(a,b,c,false,hit)&&near(hit))return true;
     corner(a,i+1,j);corner(b,i+1,j+1);corner(c,i,j+1);if(ray.intersectTriangle(a,b,c,false,hit)&&near(hit))return true;
    }
   }
   return false;
  };
  // (Inside the water: an odd number of the sheet's crossings straight up from his hips.)
  const inside=(p:THREE.Vector3)=>{
   const o=new THREE.Vector3(p.x*h,p.y,p.z);ray.set(o,new THREE.Vector3(0,1,0));let n=0;
   for(let i=0;i<nx;i++){
    const x0=positions[i*(nu+1)*3],x1=positions[(i+1)*(nu+1)*3];if(Math.max(x0,x1)<o.x-.01||Math.min(x0,x1)>o.x+.01)continue;
    for(let j=0;j<nu;j++){
     corner(a,i,j);corner(b,i+1,j);corner(c,i,j+1);if(ray.intersectTriangle(a,b,c,false,hit))n++;
     corner(a,i+1,j);corner(b,i+1,j+1);corner(c,i,j+1);if(ray.intersectTriangle(a,b,c,false,hit))n++;
    }
   }
   return n%2===1;
  };
  return {head:ndc(head),hips:ndc(hips),feet:ndc(feet),blocked:{head:blocked(head),hips:blocked(hips)},engulfed:inside(hips),under:underwaterUniforms.uwOn.value>.5,distance:+eye.distanceTo(hips).toFixed(2),fov:+camera.fov.toFixed(1)};
 },
 /** The water's life under it (underwater-life.ts): turns its parts on or off ({caustics,bubbles,specks}), and what
  * it's doing. Caustics off: the value-noise folds it replaced. */
 underwaterLife(o:{caustics?:boolean;bubbles?:boolean;specks?:boolean;size?:number}={}){return underwaterLife.set(o);},
 /** Coming up from a hold-down (holddown-camera.ts, lens-drops.ts, resurface-spray.ts): the shot's phase, the wave's end
  * waiting on it, his upset (s back on his board; -1 not) and whether his voice has played, the spray's age (s; -1 off)
  * and the water on the lens. */
 /** The crew's voices (surf-crew.ts, wildlife.ts RIDE_ALONG): who's talking, how far the safety ski and the calling
  * girl are from him (m) and how loud their lines are for it. */
 voices(){voiceRider.copy(surferLab.position);surferLab.root.localToWorld(voiceRider);const ski=crew.ski.getWorldPosition(new THREE.Vector3()),girl=girlCaller&&wildlifeView.callerAt(girlCaller,new THREE.Vector3())?wildlifeView.callerAt(girlCaller,voiceAt)&&voiceAt.clone():undefined;
  return {lifeguard:actionAudio.crewTalking('lifeguard'),girl:actionAudio.crewTalking('girl'),ski:+voiceRider.distanceTo(ski).toFixed(1),skiLevel:+voiceGain(ski).toFixed(2),girlAt:girl?+voiceRider.distanceTo(girl).toFixed(1):null,
   along:girlCaller?.along?{rolling:girlCaller.along.rolling,v:+girlCaller.along.v.toFixed(1),behind:+((surfMotion?.x??0)-girlCaller.x).toFixed(1)}:null,down:!!surfMotion?.reason,phase:surfMotion&&isDynamic(surfMotion)?surfMotion.takeoff?.phase??null:null,heckle:crew.heckle};},
 /** The lifeguard heckles this wave, now (if he's not said his piece already). */
 heckle(){crew.heckleNow();return crew.heckle;},
 resurface(){return {phase:holdDown.phase,surfacing:holdDown.surfacing,upset:+surferLab.wipeoutUpsetAge.toFixed(2),voiced:upsetVoiced,spray:+resurfaceSpray.age.toFixed(2),drops:lensDrops.drops.length,drain:lensDrops.drain,sheet:+lensDrops.sheet.toFixed(2)};},
 /** The live rings: [x, y, z, seconds since] and [size, height] of each. */
 rings(){return clearwaterUniforms.cwImpacts.value.map((v,i)=>[...v.toArray().map(n=>+n.toFixed(2)),...clearwaterUniforms.cwImpactLook.value[i].toArray().map(n=>+n.toFixed(3))]).filter(r=>r[5]>0);},
 async bench(frames=300,what:'draw'|'frame'='draw'){
  const at=last,draw=what==='frame'?()=>{frame(at);cancelAnimationFrame(raf);}
   :()=>clearwaterGlare.render(()=>renderer.render(scene,camera),clearwaterUniforms.cwEnabled.value>.5&&!rideFinish.active);
  cancelAnimationFrame(raf);
  try{return {what,...await benchFrames(renderer.getContext() as WebGL2RenderingContext,draw,frames)};}
  finally{frameClock.reset();cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);}
 },
 graphics(quality?:GraphicsQuality){if(quality)setGraphics(quality);return {quality:graphics.quality,...graphics.tier,applied:renderer.getPixelRatio(),seeThrough:seeMode,copies:seeThroughCopy.copies,depthChecked:seeThroughCopy.depthChecked};},
 /** Review: the section warning's turn (section-cue.ts): how far (0-1), toward what, at wave x. */
 sectionCue(){return {weight:+sectionCue.weight.toFixed(3),kind:sectionCue.kind,x:+sectionCue.x.toFixed(1)};},
 camera(){const d=new THREE.Vector3();camera.getWorldDirection(d);return {position:camera.position.toArray(),direction:d.toArray(),fov:camera.fov,rigFov:gameCamera.fov};},
 broadcast(){return {shot:broadcastDirector.shot,reason:broadcastDirector.reason,tube:broadcastDirector.insideTube};},
 /** Force a barrel blowout now (dev). */
 blowout(){const m=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined;if(!m)return false;Object.assign(m.blowout,{active:true,age:-BLOWOUT.warning,strength:1,id:m.blowout.id+1,count:m.blowout.count+1});return true;},
 plume(){return blowoutMist.stats();},
 /** Nature mode diagnostics (dev): soundscape, gulls and barrel mist. */
 /** The synthesised board-on-water layer (ride-water-sound.ts): its state; `level` (0-3) sets how loud it is, `slap` (0-1) plays a landing. */
 rideWater(level?:number,slap?:number,spray?:'square'|'triangle'){if(level!==undefined)rideWater.setLevel(level);if(slap!==undefined)rideWater.slap(slap);if(spray)rideWater.spray(spray);return rideWater.status;},
 nature(){return {mode:natureMode,sound:natureSound.status,gulls:natureGulls.status,mist:barrelMist.status,pov:povActive,cpu:profiler.summary('Nature mode')};},
 /** The coast's false-travel offset (dev): wave-local metres along the line and shoreward. */
 coastParallax(){return breakEnvironment.uniforms.reefParallax.value.toArray();},
 /** Send a gull flyover now (dev). */
 flyover(){natureGulls.flyover(camera);return natureGulls.status;},
 /** World point on the game shoreline at local x (m along the wave), `inland` metres shoreward, `up` metres high. */
 shore(x:number,inland=0,up=0){const id=settings.profile?.id;if(!id)return null;const L=settings.profile!.length;const z=reefLine(id,x)+coastalShoreOffset(id,x,L)+inland;return [x*handedness,up,breakEnvironment.worldZ(x,z)];},
 /** World positions of objects with this name (dev). */
 find(name:string){const out:number[][]=[];scene.traverse(o=>{if(o.name===name&&o.visible){const p=new THREE.Vector3();o.getWorldPosition(p);out.push(p.toArray().map(v=>+v.toFixed(1)));}});return out;},
 triangles(){return renderer.info.render.triangles;},
 /** Temporal upscaling (taa-upscale.ts): on/off, the scene's share of the pixels, this frame's share of the picture. */
 taa(on?:boolean,scale?:number,blend?:number,clip?:number){if(on!==undefined){taaWanted=on;temporalUpscale.engage(on&&clearwaterUniforms.cwEnabled.value>.5&&!rideFinish.active);}if(scale)TAA_UPSCALE.scale=scale;if(blend)TAA_UPSCALE.blend=blend;if(clip)TAA_UPSCALE.clip=clip;seeThroughCopy.prepare(seeThroughCopy.active);return {on:temporalUpscale.engaged,...TAA_UPSCALE};},
 /** GPU-compressed models (ktx2-textures.ts): how many loaded from their KTX2 copy, and how many fell back. */
 ktx2(){return {...ktx2Stats(),textures:renderer.info.memory.textures};},
 /** The real coast's ground height (m) at a wave-local point, if known (dev: the beach cameras' spot, shoreline-spot.ts). */
 ground(x:number,z:number){return breakEnvironment.groundSeenAt(x,z);},
 /** The first object with this name (for headless checks). */
 object(name:string){let r:THREE.Object3D|undefined;scene.traverse(o=>{if(!r&&o.name===name)r=o;});return r;},
 named(re:string){const out:string[]=[];const rx=new RegExp(re,'i');scene.traverse(o=>{if(rx.test(o.name)&&o.visible){const p=new THREE.Vector3();o.getWorldPosition(p);out.push(o.name+' @'+p.toArray().map(v=>v.toFixed(0)).join(','));}});return out.slice(0,30);},
 triCost(){const m=new Map<string,number>();scene.traverseVisible(o=>{const g=(o as THREE.Mesh).geometry;if(!g||!(o as THREE.Mesh).isMesh)return;const t=(g.index?g.index.count:g.attributes.position?.count??0)/3*((o as THREE.InstancedMesh).count??1);m.set(o.name,(m.get(o.name)??0)+t);});return [...m].sort((a,b)=>b[1]-a[1]).slice(0,14).map(([k,v])=>k+' '+(v/1e6).toFixed(2)+'M');},
 inside(){const m=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined;return !!m?.barrel.inside;},
 /** In the tube `past` m past the ride's end (negative: short of it), the curl catching him (dev, after super-air practice:
  * Teahupoʻo's end bowl, its spit and the dry reef). */
 tubeAt(past:number){const p=settings.profile,m=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined;if(!p||!m)return false;
  const end=breakPosition(p,1),peel=(t:number)=>peelPosition(waveLifecycle(t,settings).peelTime,settings);let t=0;while(peel(t)<end+past&&t<600)t+=.02;
  surfStartTime=t-m.age;time=t;Object.assign(m,{x:peel(t)+1.5,u:.189,heading:0,course:0,speed:12,velocityAlong:12,velocityAcross:0,reason:''});m.barrel.inside=false;
  if(waveCloseout.active)resetWaveCloseout();surferLab.resetAnimation();return true;},
 /** Tube rhythm (dev; tube-rhythm.ts): on or off for this session, the game playing it (`auto`: 'perfect', or {accuracy}:
  * a rider who misses more the harder it gets; null: the player), and what it is doing now. */
 /** Exit save (dev; exit-save.ts): `auto` has the game enter the code itself; `exit` starts one; what it is doing now. */
 exitSave(opts?:{auto?:boolean;exit?:AirTrickId}){
  if(opts?.auto!==undefined)exitSaveBot=opts.auto;
  const a=surfMotion&&isDynamic(surfMotion)?surfMotion.aerial:undefined;
  // (`exit`: in the air now, that exit begun whatever the airtime.)
  if(opts?.exit&&a?.phase==='flight'&&!a.trick.id&&isExitAir(opts.exit))Object.assign(a.trick,{id:opts.exit,phase:'executing',heldTime:0,rotation:0,weight:0});
  return {auto:exitSaveBot,status:exitSave.status,code:[...exitSave.code],entered:exitSave.entered,left:+exitSave.left.toFixed(2),trick:a?.trick.id??null,trickPhase:a?.trick.phase,air:a?.phase,remaining:a?.remainingTime,moves:a?.moves.map(m=>m.kind==='special'?m.id:m.kind)};
 },
 /** Barrel Rockets (dev; barrel-rockets.ts): `set` the count in hand, `earn` one, `fire` one now (in the tube); the state. */
 rocket(opts?:{set?:number;earn?:RocketReason;fire?:boolean}){
  if(opts?.set!==undefined)barrelRockets.set(opts.set);if(opts?.earn)earnBarrelRocket(opts.earn);
  const m=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined,fired=!!opts?.fire&&!!m&&stepBarrelRocketRide(m,false,true);
  return {count:barrelRockets.count,fired,ready:barrelRocketReady(),burn:m?.barrel.rocket??0,inside:!!m?.barrel.inside,depth:m?+m.barrel.depth.toFixed(2):0,distance:m?+m.barrel.distance.toFixed(1):0,along:m?+m.velocityAlong.toFixed(1):0,result:m?.barrel.result,reason:m?.reason||undefined};
 },
 tubeRhythm(opts?:{on?:boolean;auto?:BeatAuto|null}){
  if(opts?.on!==undefined)tubeRhythmSetting.override(opts.on);if(opts&&'auto' in opts)tubeRhythmBot=opts.auto??undefined;
  const r=tubeRhythm;return {on:tubeRhythmSetting.on,auto:tubeRhythmBot??null,active:r.active,level:r.level.level,name:r.level.name,bpm:r.level.bpm,maxLevel:r.maxLevel,
   points:r.points,streak:r.streak,counts:{...r.counts},tubeTime:r.active?+(r.now-r.started).toFixed(2):0,hud:tubeRhythmHud.state,
   notes:r.notes.map(n=>({at:+n.at.toFixed(3),buttons:n.buttons.join('+'),hold:+n.hold.toFixed(2),state:n.state,grade:n.grade??null}))};},
 /** Pull off over the back now (dev; pull-off.ts), as ✕ ✕ ✕ would where it's offered: true if it began. */
 pullOff(){if(surfMotion&&isDynamic(surfMotion)&&surfMotion.barrel.inside)pullOutOfTube(surfMotion.barrel);beginWaveCloseout(false,true);return !!pullOff;},
 /** Teahupoʻo's dry reef (dev): the wave's line it is laid along at x (teahupoo-dry-reef.ts). */
 dryReef(x:number){return dryReef?{line:dryReefLine(dryReef,x),height:(z:number)=>reefFlatAt(x,z)??null}:null;},
 /** The ride-in after the wave (dev): where the board is, the ground and water under it, the run in and the fins' stop. */
 closeout(){if(!waveCloseout.active)return null;const at=closeoutPosition,g=rideGround(at.x,at.z);
  const subjects=surferLab.focusSubjects.map(g=>({name:g.name,visible:g.visible,world:g.getWorldPosition(new THREE.Vector3()).toArray().map(v=>+v.toFixed(1))}));
  return {lab:{visible:surferLab.root.visible,subjects},age:+waveCloseout.age.toFixed(2),carrying:waveCloseout.carrying,at:at.toArray().map(v=>+v.toFixed(2)),ground:g===undefined?null:+g.toFixed(2),line:dryReef?+dryReefLine(dryReef,at.x).toFixed(1):null,run:shoreRun?{reef:!!shoreRun.reef}:null,
   stop:finStop?{age:+finStop.age.toFixed(2),landed:finStop.landed===undefined?null:+finStop.landed.toFixed(2),rest:+finStop.rest.toFixed(2),sand:+finStop.sand.toFixed(2)}:null};},
 /** Place the paddler (dev): metres along the reef from the peak zone and out from the incoming wave. */
 place(alongFromPeak:number,outFromWave:number){const m=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined;if(!m?.takeoff||!settings.profile)return false;const w=waveLifecycle(surfStartTime+m.age,settings);m.x=entryZone(settings.profile,'peak').x+alongFromPeak;m.takeoff.worldZ=w.z+outFromWave;return true;},
 placeReadout(){return placeReadout;},
 /** Wave surface experiments for the barrel-roof seam: transmission, faces drawn, wireframe. */
 wave(o:{transmission?:number;side?:'front'|'back'|'double';wireframe?:boolean}){const m=water as THREE.MeshPhysicalMaterial;if(o.transmission!==undefined){seeThroughAmount=o.transmission;setWaterSeeThrough(m,seeThroughAmount,seeMode);}if(o.side)m.side=o.side==='front'?THREE.FrontSide:o.side==='back'?THREE.BackSide:THREE.DoubleSide;if(o.wireframe!==undefined)m.wireframe=o.wireframe;m.needsUpdate=true;return {transmission:m.transmission,side:m.side,wireframe:m.wireframe};},
 /** Visible drawables, for bisecting visual artifacts: [id, name, type]. */
 meshes(){const out:[number,string,string,number?][]=[];scene.traverseVisible(o=>{if((o as THREE.Mesh).isMesh||(o as THREE.Points).isPoints||(o as THREE.Line).isLine)out.push([o.id,o.name||'(unnamed)',o.type,(o as THREE.InstancedMesh).count]);});return out;},
 show(id:number,visible:boolean){const o=scene.getObjectById(id);if(!o)return false;o.userData.devMask??=o.layers.mask;o.layers.mask=visible?o.userData.devMask:0;return true;}, // by layer: the game resets .visible each frame
 /** The water round rocks in the surf (rock-surge.ts), each with the rock's wave-local box. */
 rockSurge(){return rockSurges.map((r,i)=>({...r.stats,bounds:breakEnvironment.solids[i]?.bounds}));},
 /** The fly-around camera while it is up: where it is and the way it looks (yaw, pitch; rad); `to` moves it there (holding the game and flying, if not already). */
 fly(to?:{position?:[number,number,number];yaw?:number;pitch?:number}){const pose=flyAround.pose;if(!flyAround.active){if(!to)return null;if(!paused)togglePause();clearRideKeys();orbit.enabled=false;flyAround.enter();}
  if(to){if(to.position)pose.position.fromArray(to.position);if(to.yaw!==undefined)pose.yaw=to.yaw;if(to.pitch!==undefined)pose.pitch=to.pitch;pose.velocity.set(0,0,0);}
  return {position:pose.position.toArray(),yaw:pose.yaw,pitch:pose.pitch};},
 /** The reef judges' tower out now (reef-judging-towers.ts): its foot and the judges' camera in the world, the breaking line at x, the live lip at the peel against it. */
 reefTower(x?:number){const t=reefTowers.group.children.find(c=>c.visible);if(!t||!reefTowers.group.visible)return null;const e=reefTowers.eye;return {at:t.getWorldPosition(new THREE.Vector3()).toArray(),yaw:t.rotation.y*handedness,eye:e?[e.x*handedness,e.y,e.z]:null,line:x!==undefined&&settings.profile?breakingLineZ(settings,x):undefined,peel:(()=>{if(!settings.profile)return undefined;const px=peelPosition(waveLifecycle(time,settings).peelTime,settings);return {x:px,lip:sampleTravellingWave(px,3/7,time,settings)[2],line:breakingLineZ(settings,px),time};})()};},
 /** Where the wave meets land (sand or a rock) at x along the ride (break-profile.ts breakShoreZ). */
 shoreline(x:number){return settings.profile?breakShoreZ(settings.profile,x):null;},
 geography(){return {fit:breakEnvironment.geography,hand:handedness,camera:camera.position.toArray(),real:breakEnvironment.realStatus,end:settings.profile?+breakPosition(settings.profile,1).toFixed(1):null,landEnd:settings.profile?+breakPosition(settings.profile,breakRideEnd(settings.profile)).toFixed(1):null};},
 /** Ride state for headless checks; `face` is the height up the face (0 bottom, 1 crest line). */
 state(){const m=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined;if(!m)return null;const t=surfStartTime+m.age,y=(u:number)=>faceContact(m.x,u,t,settings).position.y,b=y(1/7);
  return {u:+m.u.toFixed(3),age:+m.age.toFixed(3),phase:m.tailFlair.phase,mode:m.tailFlair.mode,time:+m.tailFlair.time.toFixed(3),heading:+m.heading.toFixed(2),x:+m.x.toFixed(2),face:+((y(m.u)-b)/(y(2/7)-b)).toFixed(2),reason:m.reason||undefined,board:surferLab.reoBoard,closeoutUp:m.tailFlair.mode==='closeout'?surferLab.closeoutUp:undefined,cutClip:m.tailFlair.mode==='cutback'?+cutbackClip(m.tailFlair).time.toFixed(3):undefined,air:m.aerial.phase,trick:m.aerial.trick?.id??undefined,turn:+(m.aerial.trick?.rotation??0).toFixed(2),grab:m.aerial.grab.id??undefined,clip:surferLab.clipName};},
 /** Start a carving 360 from the rider's current spot: at the lip, past vertical. */
 carve360(){if(!surfMotion||!isDynamic(surfMotion))return false;const m=surfMotion,h=Math.PI/2+.5;
  Object.assign(m,{u:.25,heading:h,course:h,velocityAlong:m.speed*Math.cos(h),velocityAcross:m.speed*Math.sin(h),yawRate:2});return startTailBlast(m,'blast');},
 /** Send the rider up the face near 12 o'clock and flick into the top turn at
  * the lip: a backside reo on a backside wave, a frontside snap to tail release
  * on a frontside one (with `triangle` held, the snap to tail release); push =
  * seconds to hold the push (0: just the flick). */
 /** Out on the face going along the line, press Circle: a cutback (dev). `projecting`: instead low on the
  * face projecting up off a bottom turn, as in the player's clip, Circle held until it lays over at the top.
  * `double`: Circle double-tapped, the speed carve. `gauge`: Circle held until the hold gauge reads this
  * (surf-cutback.ts CUTBACK_HOLD: 100 perfect, under 60 sloppy, 125 or more held too long). */
 cutback(fromFoam?:number,projecting=false,double=false,gauge=100){devCutbackDouble=double;devCutbackGauge=gauge;if(!surfMotion||!isDynamic(surfMotion))return false;const m=surfMotion,h=projecting?.55:.25,v=Math.max(projecting?12:11,m.speed);
  // Optionally this far (m) down the line from the curl, with room to carve back to it (cutbackEligible).
  if(fromFoam!==undefined)m.x=peelPosition(waveLifecycle(surfStartTime+m.age,settings).peelTime,settings)+fromFoam;
  Object.assign(m.tailFlair,createTailFlair(),{id:m.tailFlair.id});
  Object.assign(m,{u:projecting?cutbackShareU(m.x,surfStartTime+m.age,settings,.3):.222,heading:h,course:h,speed:v,velocityAlong:v*Math.cos(h),velocityAcross:v*Math.sin(h),yawRate:0});devCutback=true;return true;},
 /** Ride the Super Wedge (dev): onto its speed pad as the wave reaches it, then up and off the lip (super-wedge.ts). */
 superWedge(){devSuperWedge='wait';return !!superWedgePad(settings);},
 /** The Super Wedge speed pad's shader uniforms (dev): box (x0,x1,u0,u1), (shown, seconds since ridden over), and the peel. */
 superWedgePad(){const m=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined;return {pad:superWedgePadUniform.value.toArray(),fx:superWedgeFx.value.toArray(),lip:lipState.value.toArray(),flight:m?.aerial.wedge,landing:settings.profile?superWedgeLanding(settings):undefined};},
 /** Start a face or tube trick now if he is where it is done (dev; surf-face-trick.ts); a held one holds until
  * faceTrick(null). */
 faceTrick(id:FaceTrickId|null){
  // (A face trick from the face's middle, trimming along it, so a ride still low in the flats can show it.)
  if(id&&FACE_TRICKS[id].where==='face'&&!isArcMove(id)&&surfMotion&&isDynamic(surfMotion)&&!surfMotion.barrel.inside){const m=surfMotion,h=.1,v=Math.max(9,m.speed);Object.assign(m,{u:.205,heading:h,course:h,speed:v,velocityAlong:v*Math.cos(h),velocityAcross:v*Math.sin(h)});}
  devFaceTrick=id;return true;},
 /** A □ + △ turn move from where it can start (surf-arc-moves.ts): climbing at the lip (Tail Chuck, Layback Slide), up
  * the face (Gouge) or along it, out where a cutback can go (Revert Cutback, Rebound); then why not, if it couldn't. */
 move(id:ArcMoveId){if(!surfMotion||!isDynamic(surfMotion))return false;const m=surfMotion,from=ARC_MOVES[id].from,h=from==='lip'?1.1:from==='face'?.6:.2,v=from==='lip'?11:10;
  Object.assign(m,{u:from==='lip'?.228:.205,heading:h,course:h,speed:v,velocityAlong:v*Math.cos(h),velocityAcross:v*Math.sin(h)});
  const why=arcMoveRefusal(m,id,surfStartTime+m.age,rideWaveSettings());if(why)return why;devFaceTrick=id;return true;},
 /** Up the face toward the lip at speed (dev), `metres` on down the line: to launch an air with ✕ (Shift) off what's there. */
 /** Put the rider on the face (dev, filming): crest x, across u, heading (rad from down the line) and speed (m/s). */
 trimAt(x:number,u:number,heading:number,speed:number){if(!surfMotion||!isDynamic(surfMotion))return false;Object.assign(surfMotion,{x,u,heading,course:heading,speed,velocityAlong:speed*Math.cos(heading),velocityAcross:speed*Math.sin(heading),yawRate:0});return true;},
 climb(metres=0,speed=12){if(!surfMotion||!isDynamic(surfMotion))return false;const m=surfMotion,h=1.05;m.x+=metres;
  Object.assign(m,{u:.215,heading:h,course:h,speed,velocityAlong:speed*Math.cos(h),velocityAcross:speed*Math.sin(h),yawRate:0});return true;},
 /** Hold the rider in one animation clip's pose (dev): `name` at `time` s, or back to live riding with no name. */
 clip(name?:string,time=0){return surferLab.inspectClip(name,time);},
 /** Ride natural or goofy (dev): frontside or backside on this wave. */
 setStance(next:'natural'|'goofy'){stance=next;stanceOverride=true;syncStanceControl();updateSurfer();return surferFacing(stance,handedness);},
 reo(push=0,triangle=false,hold?:number,curl?:number){if(!surfMotion||!isDynamic(surfMotion))return false;const m=surfMotion,h=Math.PI/2-.2,v=Math.max(13,m.speed);
  // (`curl`: put him this far (m) ahead of the curl first, where the face stands steepest, as in a real ride's re-entry.)
  if(curl!==undefined)m.x=peelPosition(waveLifecycle(surfStartTime+m.age,settings).peelTime,settings)+curl;
  Object.assign(m.tailFlair,createTailFlair(),{id:m.tailFlair.id});
  Object.assign(m,{u:.21,heading:h,course:h,speed:v,velocityAlong:v*Math.cos(h),velocityAcross:v*Math.sin(h),yawRate:0});devReo={push:push>0?REO.pivot+push:0,started:false,triangle,square:!triangle,hold,held:0};return true;},
};
// Dev: film the player's lip moves to debug/recordings/ for review (src/move-recorder.ts).
const moveRecorder=import.meta.env.DEV?createMoveRecorder(renderer.domElement):undefined;
// The stage reached through the broadcast transition starts held (broadcast-arrival.ts releases it).
if(new URLSearchParams(location.search).get(PRELOAD_PARAM)==='1')holdStage();
let stageReadyFrames=0;
onStageRelease(()=>frameClock.reset());
let devSuperWedge:'wait'|'climb'|undefined;
// Waimea's shorey this ride (waimea-shorey.ts): reset with each new ride.
const shorey:{motion?:object;state:ShoreyState}={state:newShorey()};
/** The cameras' turn toward a section coming down the line (section-cue.ts). */
const sectionCue=createSectionCue();
const SNAP_SHOWCASE_SCALE=.5,REO_SHOWCASE_SCALE=.6;let devFaceTrick:FaceTrickId|null=null;
let snapTimeScale=1,shakeTime=0,devReo:{push:number;started:boolean;triangle?:boolean;square?:boolean;hold?:number;held:number}|undefined,devCutback=false,devCutbackDouble=false,devCutbackGauge=100,devFloater=false,devFloaterHold=0,devCloseout:{at:number;ahead:number}|undefined;
/** How well the rider on this board rides a floater's lip (surf-floater.ts floaterSkill), set at each ride start. */
let rideFloaterSkill=0;
/** Seconds a Circle press stays good for a cutback; held down, it stays good up to CIRCLE_HOLD_ARM s, until the
 * cutback can start (the player, Oct 14: a press coming to the top was too often refused or misread). */
const MOVE_BUTTON_BUFFER=.3,CIRCLE_HOLD_ARM=1.2;let circleWasHeld=false,circleSincePress=1e9,circleHeldFor=0;
// The tube stance switch (R3 / N): a click while covered swaps the tube stance (frontside: a compressed crouch;
// backside: the pigdog for a no-hands pigdog); a click again swaps back. It holds through flickers at the tube's
// mouth and resets once the rider has been out of the tube a moment (user, Oct 2026).
const TUBE_STANCE_RESET=.5;let tubeStanceOn=false,tubeStanceWasDown=false,tubeOutFor=0;
/** Dev: why the pending Circle press couldn't start a cutback, logged if it runs out (debug/recordings/*-cutback-refused). */
let circleRefusal:Record<string,string|number>|undefined;
/** Two Circle presses within this (s): a double tap, the speed carve (surf-cutback.ts). */
const CIRCLE_DOUBLE_TAP=.35;
/** A Square press on the way up the face still counts at the lip (s). */
const LIP_PRESS_BUFFER=.5;let squareWasHeld=false;
/** The snap to tail release's hit: a freeze-frame the instant the snap is
 * thrown (real seconds, and the time scale held through it), then straight back
 * to full speed. A long slow-motion made the move float, like a weak slide. */
const HIT_STOP={time:.085,scale:.06};let hitStop=0,hitStopId=-1;
const CAMERA_SHAKE_STORAGE='breakwater.cameraShake';
let cameraShakeOn=(()=>{try{return localStorage.getItem(CAMERA_SHAKE_STORAGE)!=='off';}catch{return true;}})();
let seaEdge=-Infinity; // seaward z of the ridden wave mesh, last frame
const OCEAN_SLOPE_LIGHT=3.5;
// The set rolls on in real time after the ridden wave's clock stops.
const swellClock=createSwellClock();let swellStamp=performance.now(),lastSwellFrame:SwellTrainFrame|undefined;
const shoulderFade=document.createElement('div');shoulderFade.id='shoulder-switch-fade';shoulderFade.setAttribute('aria-hidden','true');
shoulderFade.style.cssText='position:fixed;inset:0;z-index:28;pointer-events:none;background:#061018;opacity:0';document.body.append(shoulderFade);
function switchShoulder(){
 setHandedness(-handedness as 1|-1);
 sessionNotice(handedness===-1?'Going right':'Going left');
 // (A switch on the drop comes after the Goal Tape's ride log began: without this a right set up as a left stayed a left,
 // and "a left and a right" was never made. The user, Nov 27 2026.)
 rideLog.side(handedness===-1?'right':'left');
 if(settings.profile)try{localStorage.setItem(`breakwater.aFrameShoulder.${settings.profile.id}`,String(handedness));}catch{}
 if(reducedMotion.matches)return;
 shoulderFade.style.transition='none';shoulderFade.style.opacity='.9';
 requestAnimationFrame(()=>requestAnimationFrame(()=>{shoulderFade.style.transition='opacity .35s ease-out';shoulderFade.style.opacity='0';}));
}
/** The paddle-in whose TOO EARLY presses have been called, and how many (stepSurf). */
let tooEarlyEntry:PaddleEntry|undefined,tooEarlyCalls=0;
/** The last chandelier to hit the rider, so one clump counts once. */
let chandelierHitBy:SurfMotion|undefined,chandelierHitId=-1;
/** The Goal Tape's ride log, once a simulation step (ride-log.ts): begun when the wave is first being ridden. */
function logRideStep(m:SurfMotion,scored:readonly TrickScore[],s:WaveSettings){
 const dynamic=isDynamic(m),riding=!m.reason&&(!dynamic||!m.takeoff||m.takeoff.phase==='riding');
 if(rideLogPending){if(!riding)return;rideLogPending=false;rideLogSectionX=NaN;
  rideLog.begin({id:tubeRunId,breakId:s.profile?.id??'wave-pool',side:handedness===-1?'right':'left',board:s.equipment??'shortboard',height:s.height,x:m.x,zones:rideZones(s),perfectWave:!!(s.profile&&breakPacingLayout(s.profile)?.perfect)});
  // A showdown wave is spent once it's being ridden; one begun after the last is the showdown lost.
  if(showdown&&!showdown.over){if(showdown.waves>=showdown.limit)endShowdown(false);else{showdown.waves++;paintBoard();}}
  // A tour stage's wave is used once it's being ridden too (hueys.ts).
  hueyWaveRidden();}
 const step=rideLogStep;step.x=m.x;step.speed=m.speed;step.riding=riding;
 // The section under the rider, looked up every couple of metres rather than every step.
 if(!(Math.abs(m.x-rideLogSectionX)<2)){rideLogSectionX=m.x;step.section=rideSectionAt(s,m.x);}
 if(dynamic){step.drive=m.drive;step.exit=m.barrel.lastExit;step.stance=m.tubeStance;}
 rideLog.fork(waveFork.path);rideLog.step(step,scored,m.age);
}
function stepSurf(m:SurfMotion,rail:number,dt:number,t:number,s:WaveSettings,crouch=0){
 if(breakComplete&&!carvingTest)return;
 if(surferLab.visual==='authored'&&!surferLab.animationReady&&surferLab.animationPending)return;
 const flow=activeControlPlan==='flow'&&!carvingTest&&!superAirDemo&&!hiddenReplay&&!hiddenPath.cinematic;
 if(isDynamic(m)&&m.takeoff&&m.takeoff.phase!=='riding'){
  const lead=nextWavePaddleLead>0&&!rideKeys.has('KeyS')&&!rideKeys.has('ArrowDown')&&!(padSteering&&padInput.stall>.05);nextWavePaddleLead=Math.max(0,nextWavePaddleLead-dt);
  const effort=lead||paddlePointer?1:padSteering?Math.max(0,-padInput.foreAft):Number(rideKeys.has('KeyW')||rideKeys.has('ArrowUp'));
  // Down backs the board off tail-first; left/right (rail) turns its nose freely (surf-takeoff.ts PADDLE_TURN_RATE).
  const back=lead||paddlePointer?0:padSteering?Math.max(0,padInput.foreAft)*.85:Number(rideKeys.has('KeyS')||rideKeys.has('ArrowDown'))*.85;
  const requestedPop=popupPointer||(padSteering?padInput.aerial:rideKeys.has('ShiftLeft')||rideKeys.has('ShiftRight'));
  const priority=competitionActive?enableHeatPriority(heat):undefined;
  const denied=priority&&m.takeoff.phase==='paddling'?priorityReason(priority,'player'):'';
  // With no priority he can still go, unpenalised. Back from a wave or out of waves, not.
  const dropIn=denied===NO_PRIORITY;
  const beforeEntry=m.takeoff.phase;
  // A-frame: paddling, the board's nose turned toward the other shoulder takes it (paddleNoseSwitchesShoulder), still
  // pointing the same way once mirrored; popping up, holding the steering toward it (wave-local negative rail) does.
  if(s.profile&&isAFrameBreak(s.profile.id)&&shoulderChoiceOpen(m.takeoff.phase,0,0)){
   if(m.takeoff.phase==='paddling'){shoulderHold=0;if(paddleNoseSwitchesShoulder(m.heading)){m.heading=m.course=mirroredPaddleHeading(m.heading);switchShoulder();}}
   else{const choice=stepShoulderChoice(shoulderHold,handedRail(padSteering?padInput.rail:rail,handedness),dt,SHOULDER_DROP_SWITCH_SECONDS);shoulderHold=choice.hold;if(choice.switch)switchShoulder();}
  }else shoulderHold=0;
  // Dev (?autoPop=1): paddle hard and pop as soon as the wave allows, for headless takeoff review.
  const autoPop=import.meta.env.DEV&&routeQuery.get('autoPop')==='1';
  stepPaddleEntry(m,dt,t,s,{effort:autoPop?1:effort,back:autoPop?0:back,rail:handedRail(padSteering?padInput.rail:rail,handedness),pop:autoPop?autoPopNow(m,t,s):requestedPop&&(!denied||dropIn)});
  if(beforeEntry==='paddling'&&m.takeoff.phase!=='paddling'&&m.takeoff.phase!=='missed'&&priority){
   if(!dropIn)claimPriority(priority,'player',competitionWaveId,HEAT_SECONDS+10);
   // (No interference for it: the user, Nov 26 2026, "we cant penalise users when they cant even see the other surfer".
   // The rival's ride is not drawn on his wave, so the wave is simply his and scores in full.)
   else if(interferePriority(priority,'player',competitionWaveId,HEAT_SECONDS+10))saveHeat();
  }
  // Popped too early (surf-takeoff.ts TOO_EARLY_MESSAGE): called on screen and voiced, once a press.
  if(m.takeoff!==tooEarlyEntry){tooEarlyEntry=m.takeoff;tooEarlyCalls=0;}
  if(m.takeoff.tooEarly>tooEarlyCalls){tooEarlyCalls=m.takeoff.tooEarly;rideCall.show('TOO EARLY!','NOT YET · WAIT FOR THE WAVE TO LIFT YOU','rule');actionAudio.tooEarly();}
  if(beforeEntry==='popup'&&String(m.takeoff.phase)==='riding')ridingSince=m.age;
  if(flow&&beforeEntry==='popup'&&String(m.takeoff.phase)==='riding'){const scale=flowTakeoffScale(m.takeoff.quality,m.takeoff.entryGap);m.velocityAlong*=scale;m.velocityAcross*=scale;m.speed*=scale;}
  // The pad's one firm bump as he pops up and catches it (pad-haptics.ts).
  if(beforeEntry==='paddling'&&String(m.takeoff.phase)==='popup')padHaptics.pulse('popup');
  popupPointer=false;
  return;
 }
 if(sessionSetup.crowds&&!tubePractice&&!m.reason&&sessionCrowd.collision){m.reason='Paddler collision';return;}
 // A chandelier coming down on the rider (chandeliers.ts): square on it knocks them off; a glancing one costs speed.
 if(isDynamic(m)&&!m.reason&&(!m.takeoff||m.takeoff.phase==='riding')&&!isAirborne(m.aerial)){
  const hit=chandelierHit(t,s,sampleTravellingWave(m.x,m.u,t,s));
  if(hit&&(chandelierHitBy!==m||chandelierHitId!==hit.id)){
   chandelierHitBy=m;chandelierHitId=hit.id;
   if(hit.full){m.reason=CHANDELIER_WIPEOUT;return;}
   m.speed*=.7;m.velocityAlong*=.7;m.velocityAcross*=.7;
  }
 }
 const popHeld=padSteering?padInput.aerial:rideKeys.has('ShiftLeft')||rideKeys.has('ShiftRight');
 if(m.takeoff?.blockAir&&!popHeld)m.takeoff.blockAir=false;
 stepBoost(boost,boostPreview>0||(padSteering?padInput.boost:rideKeys.has('KeyB')&&!rideKeys.has('KeyF')&&!rideKeys.has('KeyG')),surfaceStyle.value>=2&&isDynamic(m)&&!carvingTest&&!superAirDemo&&!flow,dt);
 boostPreview=Math.max(0,boostPreview-dt);
 if(flow)boost.intensity=0;
 if(padSteering&&!carvingTest){rail=padInput.rail;crouch=padInput.crouch;}
 if(flow&&!padSteering)crouch=Number(rideKeys.has('KeyZ'));
 if(flow)crouch=Math.max(crouch,padSteering?padInput.pump:Number(rideKeys.has('KeyV')));
 // The tail flair's balance slide steers unhanded; the reo's tailslide is an ordinary push.
 if(!carvingTest&&!(isDynamic(m)&&m.tailFlair.phase==='slide'&&!isLipBlast(m.tailFlair.mode)))rail=handedRail(rail,handedness);
 // Dev (__breakwaterDev.reo): flick into the top turn at the lip, then hold the push.
 if(devCutback&&isDynamic(m)){const f=m.tailFlair;if(f.mode==='cutback'&&f.phase!=='idle'&&(devCutbackDouble||f.phase==='landed'||cutbackHoldGauge(f)>=devCutbackGauge)){devCutback=false;if(devCutbackDouble){m.circleDouble=MOVE_BUTTON_BUFFER;devCutbackDouble=false;}}}
 // Dev (__breakwaterDev.floater): as the wave's next section down the line starts to pitch, climbing at it: a floater.
 if(devFloater&&isDynamic(m)&&!m.reason&&(!m.takeoff||m.takeoff.phase==='riding')){
  const pt=waveLifecycle(t,s).peelTime,o=waveLineSections(s).find(q=>pt>q.onset-.5&&pt<q.onset+.4);
  if(o){const [a]=shoalExtent(o.shoal),x=Math.max(a+2,o.peak-3),h=.75,v=12;
   Object.assign(m,{x,u:.235,heading:h,course:h,speed:v,velocityAlong:v*Math.cos(h),velocityAcross:v*Math.sin(h),yawRate:0});
   startFloaterMove(m);devFloater=false;}
 }
 devFloaterHold=devFloater?devFloaterHold:Math.max(0,devFloaterHold-dt);
 // Dev (__breakwaterDev.closeout): climbing at the wave's next section as its lip there has pitched far enough: a closeout turn.
 if(devCloseout&&isDynamic(m)&&!m.reason&&(!m.takeoff||m.takeoff.phase==='riding')){
  const pt=waveLifecycle(t,s).peelTime,o=waveLineSections(s).find(q=>pt>q.onset-4&&pt<q.onset+4),x=o?o.peak+devCloseout.ahead:0;
  if(o&&breakDistance(x,pt,s)>=devCloseout.at){const h=1.15,v=12;
   Object.assign(m,{x,u:.25,heading:h,course:h,speed:v,velocityAlong:v*Math.cos(h),velocityAcross:v*Math.sin(h),yawRate:0});
   startCloseoutTurnMove(m,t,s);devCloseout=undefined;}
 }
 // Dev (__breakwaterDev.superWedge): onto the Super Wedge's speed pad 14 m ahead of the curl, then up the face and off the lip.
 let devWedgeHeld=false;
 if(devSuperWedge&&isDynamic(m)&&!m.reason&&(!m.takeoff||m.takeoff.phase==='riding')){
  const pad=superWedgePad(s);
  if(!pad)devSuperWedge=undefined;
  else if(devSuperWedge==='wait'){
   // (Held on the open face well ahead of the curl until then, so nothing on the way wipes the rider out.)
   const peel=peelPosition(waveLifecycle(t,s).peelTime,s),h=.35,v=13,arrived=peel>=pad.x0+1-14;
   Object.assign(m,{x:arrived?pad.x0+1:peel+80,u:arrived?.2:.12,heading:h,course:h,speed:v,velocityAlong:v*Math.cos(h),velocityAcross:v*Math.sin(h),yawRate:0});
   // (Held below the pad's band: passing over it on the way would spend it.)
   if(arrived){devSuperWedge='climb';m.superWedge=undefined;}
  }
  if(devSuperWedge==='climb'){
   if(m.aerial.phase!=='grounded')devSuperWedge=undefined;else{rail=m.heading<1?.8:0;devWedgeHeld=m.u<.234;}
  }
 }
 if(devReo&&isDynamic(m)){const f=m.tailFlair,live=(f.mode==='reo'||f.mode==='release')&&(f.phase==='pivot'||f.phase==='slide');devReo.started||=live;if(devReo.started)devReo.held+=dt;
  // Flicked about where the player does (their recorded snaps start ~u .23, the clip's at ~.78 of the face).
  if(!devReo.started){rail=m.u>=.233?-1:0;if(m.velocityAcross<0)devReo=undefined;}else if(live&&devReo.push>0){rail=-1;devReo.push-=dt;}else{rail=0;if(f.phase!=='pivot'&&f.phase!=='slide'&&f.phase!=='reentry')devReo=undefined;}}
 // A-frame: the choice stays open down the drop until the first bottom turn.
 // The local ride carries on unchanged (already ahead of the new shoulder's
 // curl); the same held key now carves down the new shoulder.
 if(isDynamic(m)&&m.takeoff?.phase==='riding'&&s.profile&&isAFrameBreak(s.profile.id)&&!carvingTest&&shoulderChoiceOpen('riding',m.age-ridingSince,m.bank,rail)){
  const choice=stepShoulderChoice(shoulderHold,rail,dt,SHOULDER_DROP_SWITCH_SECONDS);shoulderHold=choice.hold;
  if(choice.switch){switchShoulder();rail=-rail;}
 }
 const sectionScores:TrickScore[]=[];
 const wasGrounded=isDynamic(m)&&m.aerial.phase==='grounded';
 let squarePower=0;
 if(isDynamic(m)){
  m.barrel.skillLevel=barrelSkillLevel(tubeProgress);
  m.aerial.superAirReady=flowmeter.ready;m.aerial.nextSuperAir=flowmeter.superAirsUsed+1;
  m.aerial.mermaidGrace=mermaidRewards.unlocked||superAirDemo&&(document.getElementById('special-air-grace-preview') as HTMLInputElement).checked;
  const beforeSound=aerialSoundSnapshot(m.aerial),beforeMoveSound=moveSoundSnapshot(m);
  const priorHidden=hiddenPath.phase;
  if(!carvingTest&&!superAirDemo&&hiddenPath.before(m,dt,t,settings))actionAudio.cue('hiddenPath');
  if(priorHidden==='riding'&&hiddenPath.cinematic){sectionScores.push(...surfScoring.endSection());actionAudio.cue('hiddenReturn');}
  // At a fork's split the rider's line picks the path (wave-fork.ts).
  prepareFork();waveFork.step(m);
  s=rideWaveSettings();
  if(superAirApproachCue.step(m,t,s,flowmeter.ready&&surferLab.visual==='authored'&&!carvingTest&&!hiddenReplay&&!hiddenPath.cinematic))actionAudio.cue('superAirApproach');
  const sectionCall=sectionCaller.step(m,t,s,(!m.takeoff||m.takeoff.phase==='riding')&&!carvingTest&&!superAirDemo&&!hiddenReplay&&!hiddenPath.cinematic);if(sectionCall)actionAudio.sectionCall(sectionCall);
  const secretDemo=hiddenReplay;
  const secretInput=hiddenPreviewInput(m,hiddenPath,t,s);
  const demo:{rail:number;crouch:number;foreAft:number;grab?:number;power?:number}|undefined=superAirDemo?{rail:0,crouch:0,foreAft:0,grab:0,power:0}:carvingTest?(lineDemo?.update(m,dt)??dynamicDemoInput(m)):undefined;
  if(lineDemo&&carvingTest)m.phase=lineDemo.phase;
  rail=secretDemo?secretInput.rail:demo?.rail??rail;
  // Near the lip a pad trick chord (Square/Triangle + direction, e.g. Square +
  // Down for a backflip) only queues the trick. Its buttons are also power turn
  // and stall on the ground; letting them act bled up-face speed and launched
  // a lower air than an ordinary one.
  // Only while setting up an air (Cross held): Square + stick is otherwise a
  // power carve, and cutting its power near the lip stood the rider up then
  // flicked him back into the carve.
  const lipTrickChord=padSteering&&padInput.aerial&&m.aerial.phase==='grounded'&&!!padInput.trick?.id&&m.u>=LIP_CHORD_U[0]&&m.u<=LIP_CHORD_U[1];
  // In the tube rhythm □ (Q) is a prompt, never the power that lets go of the tube's line (surf-barrel-line.ts).
  const rhythmLive=tubeRhythm.active&&tubeRhythmRide===m&&m.barrel.inside;
  squarePower=flow||secretDemo||hiddenPath.cinematic||superAirDemo||lipTrickChord||rhythmLive?0:carvingTest?(demo?.power??0):padSteering?padInput.power:rideKeys.has('KeyQ')&&!(chordTricksEnabled()&&rideKeys.has('KeyT'))?1:0;
  const grab=flow?0:carvingTest||superAirDemo?(demo?.grab??0):padSteering?padInput.grab:rideKeys.has('KeyE')?1:0;
  scriptedCircleHeld=carvingTest&&grab>.35;
  // Backside and covered: the rider drops into a pigdog on the outside (toe)
  // rail by themselves; Circle/E holds it through the exit. Ordinary turn grabs
  // stay off (Circle is the lip extension).
  m.backside=surferStanceSign(stance,handedness)===1;
  // Move buttons: at the lip Triangle is the snap to tail release (frontside)
  // or the fin blast and tailslide (backside), and Square the re-entry (either
  // side; pressed on the way up or held). Climbing at a section down the line,
  // Triangle held is a floater: it locks onto the lip like a grind and rides it
  // while held, drive pumping along it; let go to come down (surf-floater.ts). Neither while Cross loads an air
  // (Triangle + direction is a signature air there), and with no button the lip
  // stays free for the air. A Circle press on the face is a cutback, held good a
  // moment so a press just before the face qualifies still counts.
  const scripted=carvingTest||superAirDemo||secretDemo||hiddenPath.cinematic;
  // A chord held riding: a face trick (○ + △) or, in the tube, a tube trick (○ + △, ✕ + ○) (
  // surf-face-trick.ts), not the cutback, rail grab or △ moves. Keyboard: E + T, Shift + E, with the arrows.
  const keyPoseFamily:PoseTrickFamily|null=!padSteering&&chordTricksEnabled()&&m.aerial.phase==='grounded'?rideKeys.has('KeyE')?rideKeys.has('KeyT')?'circle-triangle':m.barrel.inside&&(rideKeys.has('ShiftLeft')||rideKeys.has('ShiftRight'))?'cross-circle':null
   :rideKeys.has('KeyQ')&&rideKeys.has('KeyT')?'square-triangle':null:null;
  const keyFaceChord=!!keyPoseFamily;
  const poseChord=padSteering?padInput.poseChord:keyPoseFamily?{family:keyPoseFamily,x:Number(rideKeys.has('ArrowRight'))-Number(rideKeys.has('ArrowLeft')),y:Number(rideKeys.has('ArrowDown'))-Number(rideKeys.has('ArrowUp'))}:null;
  m.faceTrickRequest=devFaceTrick??(scripted||!poseChord?null:selectPoseTrick(m.barrel.inside?'tube':'face',poseChord.family,poseChord.x,poseChord.y));
  // The Super Stall is the tube stall's, so it opens with it (at WARM on the flow meter; practice rides keep it).
  if(m.faceTrickRequest==='super-stall'&&!tubePractice&&!flowmeter.tubeStallUnlocked&&!devFaceTrick){m.faceTrickRequest=null;flowHud.locked('SUPER STALL · NEEDS WARM');}
  if(devFaceTrick&&!FACE_TRICKS[devFaceTrick].hold)devFaceTrick=null;
  // R1 + Circle (G + E) at the lip is the tail flair (surf-tail-flair.ts), not a cutback press; only at the lip
  // (flairChordAt): anywhere else R1 is the hand drag and Circle still the cutback.
  const flairChord=carvingTest||flairChordAt(m,t,s)&&(padSteering?padInput.rightDrag>0:rideKeys.has('KeyG'));
  const circleNow=!scripted&&!flairChord&&!keyFaceChord&&(devCutback||(padSteering?padInput.grab>.35:rideKeys.has('KeyE')));
  m.triangle=!scripted&&!popHeld&&!keyFaceChord&&(!!devReo?.triangle&&(devReo.hold===undefined||devReo.held<devReo.hold)||devFloaterHold>0||(padSteering?padInput.triangle>0:rideKeys.has('KeyT')));
  m.floaterSkill=rideFloaterSkill;
  const circlePress=circleNow&&!circleWasHeld;circleSincePress+=dt;
  m.circleDouble=circlePress&&circleSincePress<=CIRCLE_DOUBLE_TAP?MOVE_BUTTON_BUFFER:Math.max(0,(m.circleDouble??0)-dt);if(circlePress)circleSincePress=0;
  // (A press made in the air is the grab, not a cutback on landing. Held down on the face, a press stays good until
  // the cutback can start, up to CIRCLE_HOLD_ARM.)
  circleHeldFor=circlePress?0:circleHeldFor+dt;
  const circleArmed=circleNow&&circleHeldFor<CIRCLE_HOLD_ARM&&(m.circleBuffer??0)>0;
  m.circle=circleNow;m.circleBuffer=circlePress&&m.aerial.phase==='grounded'?MOVE_BUTTON_BUFFER:circleArmed?Math.max(m.circleBuffer??0,2*dt):Math.max(0,(m.circleBuffer??0)-dt);circleWasHeld=circleNow;
  // (Reaching the lip with R1 held, a cutback press still pending is the flair's: dropped, never a cutback under it.)
  if(flairChord&&!carvingTest)m.circleBuffer=0;
  // (Nor ○: a prompt, not a cutback waiting for the tube's exit.)
  if(rhythmLive)m.circleBuffer=0;
  const squareNow=!scripted&&!popHeld&&(!!devReo?.square&&(devReo.hold===undefined||devReo.held<devReo.hold)||squarePower>.35);
  m.square=squareNow;m.squareBuffer=squareNow&&!squareWasHeld?LIP_PRESS_BUFFER:Math.max(0,(m.squareBuffer??0)-dt);squareWasHeld=squareNow;
  const tubeStanceDown=!scripted&&(padSteering?padInput.tubeStance:rideKeys.has('KeyN'));
  tubeOutFor=m.barrel.inside?0:tubeOutFor+dt;if(tubeOutFor>TUBE_STANCE_RESET||m.aerial.phase!=='grounded')tubeStanceOn=false;
  if(tubeStanceDown&&!tubeStanceWasDown&&m.barrel.inside&&m.aerial.phase==='grounded')tubeStanceOn=!tubeStanceOn;tubeStanceWasDown=tubeStanceDown;
  m.tubeStance=tubeStanceOn?m.backside?'noHands':'crouch':undefined;
  // No hands: the rider rides off the rail, so no pigdog grab (Circle still grabs it if he wants the rail back).
  const pigdogRequest=m.tubeStance==='noHands'?grab:m.barrel.inside||m.pigdog?Math.max(m.barrel.inside?1:0,grab):0;
  m.pigdog=wantsPigdog(m.pigdog,{requested:pigdogRequest,stanceSign:surferStanceSign(stance,handedness),grounded:m.aerial.phase==='grounded',inside:m.barrel.inside,ready:surferLab.visual==='authored'&&!m.reason&&!m.aerial.groundGrabBlocked});
  const selection=stepGrabRail(grabRail,m.grab,m.pigdog?pigdogRequest:0,m.lean,rail,m.yawRate,m.pigdog?1:undefined);
  grabRail=selection.rail;
  const stallInput=m.aerial.phase!=='grounded'||carvingTest||superAirDemo||lipTrickChord?0:padSteering?padInput.stall:Number(rideKeys.has('KeyS')||rideKeys.has('ArrowDown')||flow&&rideKeys.has('KeyX'));
  // The tube stall opens at WARM on the flow meter (user, Oct 16 2026); practice rides keep it.
  const stallLocked=m.barrel.inside&&!tubePractice&&!flowmeter.tubeStallUnlocked;
  if(stallLocked&&stallInput>.01)flowHud.locked('TUBE STALL · NEEDS WARM');
  const stall=stallLocked?0:stallInput;
  const barrelDrive=carvingTest||superAirDemo?0:padSteering?padInput.drive:(rideKeys.has('KeyW')||rideKeys.has('ArrowUp'))&&m.aerial.phase==='grounded'?1:0;
  // The tube stance holds its crouch (the lip clears a compressed rider's head, surf-barrel.ts; let go, the tube pump
  // drives him on): deep for the frontside crouch, half for the no-hands pigdog's semi-crouch.
  if(m.tubeStance&&m.barrel.inside)crouch=Math.max(crouch,m.tubeStance==='crouch'?.88:.5);
  const wallDrag=wallDragInputs(flow||carvingTest?0:padSteering?padInput.leftDrag:rideKeys.has('KeyF')?1:0,flow||carvingTest?0:padSteering?padInput.rightDrag:rideKeys.has('KeyG')?1:0,handedness,m.heading);
  if(flow){
   const rightX=Number(rideKeys.has('ArrowRight'))-Number(rideKeys.has('ArrowLeft')),rightY=Number(rideKeys.has('ArrowDown'))-Number(rideKeys.has('ArrowUp'));
   const turn=padSteering?padInput.turnIntensity:rideKeys.has('KeyQ')?1:Math.hypot(rightX,rightY)>0?.55:0;
   const tuck=padSteering?padInput.crouch:Number(rideKeys.has('KeyZ'));
   const pumpAcceleration=stepFlowPump(flowPump,{dt,pressure:padSteering?padInput.pump:Number(rideKeys.has('KeyV')),u:m.u,across:m.velocityAcross,speed:m.speed,alignment:Math.cos(m.heading-m.course),bank:m.bank,grounded:m.aerial.phase==='grounded',inside:m.barrel.inside,blocked:stall>.1||popHeld||!!m.reason,distance:m.distance,ceiling:s.secret?26:18});
   stepDynamicRide(m,rail,dt,t,s,crouch,padSteering?padInput.weight:rightY*.6,0,0,0,
    {carryAssist:!!ladderAssists?.carry,catchMode:ladderAssists?.autoCatch?'auto':airCatchMode,held:!m.takeoff?.blockAir&&popHeld,tilt:surferLab.aerialLaunchTilt,spin:padSteering?padInput.airSpin:(Number(rideKeys.has('KeyG'))-Number(rideKeys.has('KeyF')))*.65,
     trick:padSteering?padInput.trick:keyboardAirChord(rideKeys)??keyboardAirTrick(rideKeys),grab:padSteering?padInput.aerialGrab:keyboardAirChord(rideKeys)?null:selectAerialGrab(rideKeys.has('KeyE'),rightX,rightY)},
    {stall,drive:barrelDrive,armDrag:0},false,undefined,{turn,pumpAcceleration,tuck});
  }
  else if(secretDemo||hiddenPath.cinematic)stepDynamicRide(m,hiddenPath.cinematic?0:secretInput.rail,dt,t,s,secretInput.crouch,0,0,0,0,{held:secretDemo&&secretInput.held,tilt:surferLab.aerialLaunchTilt,grab:null},{stall:secretInput.stall,drive:secretInput.drive,armDrag:0});
  else if(superAirDemo)stepDynamicRide(m,0,dt,t,s,0,0,0,0,0,{carryAssist:airCarryAssist,catchMode:airCatchMode,held:superAirDemoHeld(m),tilt:surferLab.aerialLaunchTilt,...airSequenceDemoInput(trickDemoPlan,m.aerial,trickDemoTiming)},{stall:0,armDrag:0});
  else stepDynamicRide(m,rail,dt,t,s,demo?.crouch??crouch,demo?.foreAft??(padSteering?(lipTrickChord?0:padInput.foreAft):stall>0?1:barrelDrive>0?-1:0),squarePower,selection.grab,boost.intensity,surferLab.visual==='authored'?{carryAssist:ladderAssists?.carry?true:airCarryAssist,catchMode:ladderAssists?.autoCatch?'auto':airCatchMode,spin:padSteering?padInput.airSpin:Number(rideKeys.has('KeyA'))-Number(rideKeys.has('KeyD')),held:!carvingTest&&!m.takeoff?.blockAir&&(devWedgeHeld||(padSteering?padInput.aerial:(rideKeys.has('ShiftLeft')||rideKeys.has('ShiftRight')))),tilt:surferLab.aerialLaunchTilt,trick:carvingTest?undefined:padSteering?padInput.trick:keyboardAirChord(rideKeys)??keyboardAirTrick(rideKeys),grab:carvingTest?null:padSteering?padInput.aerialGrab:keyboardAirChord(rideKeys)?null:selectAerialGrab(rideKeys.has('KeyE'),Number(rideKeys.has('ArrowRight'))-Number(rideKeys.has('ArrowLeft')),Number(rideKeys.has('ArrowDown'))-Number(rideKeys.has('ArrowUp')))}:undefined,carvingTest?{stall:0,armDrag:0}:{stall,drive:barrelDrive,armDrag:wallDrag.inside,curtainDrag:wallDrag.curtain,handContact:surferLab.handContact(m.age),curtainContact:surferLab.curtainContact(m.age)},lipExtensionEligible&&squarePower>.35,{held:grab>.35,eligible:lipExtensionEligible,chord:flairChord});
  stepTubeRhythmRide(m,scripted);stepExitSaveRide(m,scripted);if(isDynamic(m))stepBarrelRocketRide(m,scripted);
  // Dev: a Circle press that ran out without a cutback, and why (for the player's refused presses, Oct 14).
  if(import.meta.env.DEV&&!carvingTest&&!superAirDemo){
   const pending=(m.circleBuffer??0)>0,f=m.tailFlair;
   if(pending&&!(f.mode==='cutback'&&f.phase!=='idle'&&f.phase!=='landed')){
    const lip=m.aerial.phase!=='grounded'?'air':f.phase!=='idle'&&f.phase!=='landed'?`in ${f.mode}`:m.takeoff&&m.takeoff.phase!=='riding'?'takeoff':cutbackRefusal(m,t+dt,settings)??'waiting at the top';
    circleRefusal={move:f.id,reason:lip,brk:settings.profile?.id??'',u:+m.u.toFixed(3),share:+cutbackShare(m.x,t+dt,settings,m.u).toFixed(2),heading:+m.heading.toFixed(2),speed:+m.speed.toFixed(1),
     climb:+(m.velocityAcross/Math.max(.1,m.speed)).toFixed(2),gap:+cutbackCurlGap(m,t+dt,settings).toFixed(1),room:+cutbackRoom(t+dt,settings).toFixed(1),sincePress:+circleHeldFor.toFixed(2)};
   }else if(!pending&&circleRefusal){
    // (Logged unless a new move started: its id moved on.)
    if(f.id===circleRefusal.move)void fetch('/__move-recorder',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'cutback-refused',frames:[{t:+t.toFixed(2),...circleRefusal}]})}).catch(()=>{});
    circleRefusal=undefined;
   }
  }
  if(!carvingTest&&!superAirDemo)hiddenPath.after(m,t+dt,settings,secretDemo||(padSteering?padInput.foreAft<-.35:rideKeys.has('KeyW')||rideKeys.has('ArrowUp')));
  if(wasGrounded&&m.aerial.superAir&&isAirMovePhase(m.aerial.phase)){flowmeter.consume();superAirReplay.begin();actionAudio.beginReplayRecording(t);}
  actionAudio.setReplayTime(t+dt);
  actionAudio.aerialStep(beforeSound,aerialSoundSnapshot(m.aerial));
  // The basic moves' SFX, the moment each happens (moveSoundEvents, surf-action-audio.ts).
  actionAudio.moveStep(beforeMoveSound,moveSoundSnapshot(m));
  // The lip moves' spray (ride-water-sound.ts): built in, till their SFX slot is given a recording (or silenced).
  for(const id of moveSoundEvents(beforeMoveSound,moveSoundSnapshot(m)))if((id==='sfx:reentry'||id==='sfx:snap'||id==='sfx:fin-blast')&&!assignmentFor(id))rideWater.spray(id==='sfx:reentry'?'square':'triangle');
  padHaptics.rideStep(m,dt,padHaptics.live?moveSoundEvents(beforeMoveSound,moveSoundSnapshot(m)):undefined);
  // Waimea's Super Wedge (super-wedge.ts): the call and the banner as its speed pad is ridden over.
  if(m.superWedge&&!m.superWedge.called){m.superWedge.called=true;actionAudio.superWedge();superWedgeHud.show('pad');}
 }else stepBaseline(m,rail,dt,t,s,crouch);
 const scored=[...sectionScores,...(hiddenPath.cinematic||isDynamic(m)&&m.aerial.transfer==='return'?[]:surfScoring.step(m,dt,hiddenPath.bonus,{waveHeight:settings.height,stalled:flow&&isDynamic(m)&&m.barrel.stall>.1,squareHeld:squarePower>.35,intensity:Math.max(Math.abs(rail),squarePower,crouch),
   // In a double-up's barrel, got into through the back door (break-pacing.ts): a backdoor barrel.
   backdoor:!!settings.profile&&s===settings&&isDynamic(m)&&m.barrel.inside&&((sampleBreak(settings.profile,breakProgress(settings.profile,m.x)).backdoor??0)>.5
    // (Or a section down the line's peak, got under from behind it: line-sections.ts.)
    ||lineSectionShapeAt(waveLineSections(settings),m.x)?.section.kind==='backdoor')}))];
 collectFlow();stepFlow(m,s,dt);stepRun(m,s);stepCareerLetters(m,s);stepStatPickups(m,s);stepIgBoost(m,s);stepSecretTape(m,s);stepStatue(m,s);stepWildlife(m,s,dt,t);stepParkGaps(m,s,dt,scored);stepStack(m,s,scored);stepNominator(scored,isDynamic(m)?m.aerial:undefined);
 if(rideLogPending||rideLog.active)logRideStep(m,scored,s);
 // Bests beaten are called as it happens (judges-note.ts bestCall): the air and the tube as they bank, the wave as its
 // points pass the old best.
 {const was=scoringRecords.best,beaten=scoringRecords.record(scored,surfScoring.total,eligibleSession()&&isFreeSurf);
  if(freeSurfScores)for(const key of beaten)if(key!=='highestWave'){const call=bestCall(key,was[key],scoringRecords.best[key]);if(call)rideCall.show(call[0],call[1],'gap');}
  if(highScoreWatch.check(surfScoring.total,eligibleSession()&&isFreeSurf)){actionAudio.newHighScore();earnBarrelRocket('high-score');const call=freeSurfScores&&bestCall('highestWave',was.highestWave,surfScoring.total);if(call)rideCall.show(call[0],call[1],'gap');}}
 // REPEAT on a move in the tricks list whose kind has been done before on this wave (the judges add little for it).
 if(scored.some(move=>move.status==='banked'))comboHud.setRepeats(judgesNotes?repeatTags(judgeSurfWave(surfScoring.judged)):undefined);
 for(const move of scored)if(move.status==='banked'&&move.kind==='air'){const look=playstylePresentation(settings.playstyle,move);stylePunch=Math.max(stylePunch,look.cameraPunch);}
 for(const move of scored)if(move.status==='banked'&&move.kind==='air'&&(move.rotation>=360||move.duration>=1.5))studio?.highlight({kind:'big-air',id:`${tubeRunId}:air:${move.id}`,label:move.name,eligible:eligibleSession()});
 if(isDynamic(m)&&m.barrel.lastExit&&m.barrel.lastExit.id!==tubeExitHandled){
  tubeExitHandled=m.barrel.lastExit.id;
  // Spat out of Teahupoʻo's end bowl as it shuts (surf-barrel.ts): the tube blows its spit out after him.
  if(m.barrel.lastExit.spat)spitBurst=time;
  const clean=scored.some(score=>score.kind==='barrel'&&score.status==='banked');
  if(clean&&!tubePractice&&!carvingTest&&!superAirDemo&&!hiddenReplay){
   
   const result=recordTubeExit(tubeProgress,tubeRunId,m.barrel.lastExit,settings.profile?.id??'wave-pool');
   if(result.recorded){
    if(result.newBest)studio?.highlight({kind:'tube-pb',id:`${tubeRunId}:tube:${tubeExitHandled}`,label:`${m.barrel.lastExit.time.toFixed(1)}s tube PB`,eligible:true});
    if(sessionDesk?.client.hasSession&&settings.profile)try{const id=`${tubeRunId}:tube:${tubeExitHandled}`;communityOutbox.add({id,kind:'tube',payload:{submissionId:id,breakId:settings.profile.id,tubeSeconds:m.barrel.lastExit.time,waveScore:waveSummary().judging.score,cleanExit:true,...(forecastSnapshot?{forecastId:forecastSnapshot.id}:{})}});void flushCommunity();}catch(e){sessionNotice(String(e));}
    tubeProgress=result.progress;const saved=saveTubeProgress(tubeProgress,tubeStorage);
    const notice=result.unlocked.length?`UNLOCKED · ${result.unlocked.includes('foamball-burst')?'FOAMBALL BURST':'TUBE DRIVE'}`:result.newBest?`NEW TUBE BEST · ${m.barrel.lastExit.time.toFixed(1)}s`:`${m.barrel.lastExit.spat?'SPAT OUT':'CLEAN EXIT'} · ${m.barrel.lastExit.time.toFixed(1)}s`;
    tubeDisciplineHud.announce(notice+(saved?'':' · session only'));
   }
  }
 }
 if(superAirReplay.recording&&isDynamic(m)){
  if(m.aerial.phase==='landing'||m.aerial.phase==='wipeout'||m.reason)superAirReplay.contact(m.aerial.pierceContact?m.aerial.lipCrossing:undefined);
  const result=scored.find(score=>score.kind==='air'&&score.superAir&&score.status!=='building');
  if(result)superAirReplay.finish({outcome:result.status==='banked'?'landed':'wipeout',name:result.name,points:result.points,reason:superAirFailureReason(m.aerial.failure||m.reason||result.detail,m.aerial.trick.catchMode)});
  else if(m.aerial.phase==='wipeout'||m.reason)superAirReplay.finish({outcome:'wipeout',name:'Super Air',points:0,reason:superAirFailureReason(m.aerial.failure||m.reason||'Missed the landing face.',m.aerial.trick.catchMode)});
  if(superAirReplay.pending)actionAudio.endReplayRecording();
 }
 // Hidden-wave rewards are the existing ×3 scoring multiplier.
 if(!carvingTest&&!superAirDemo){
  praiseAudio.update(!m.reason&&(!isDynamic(m)||m.aerial.phase!=='wipeout'),paused||document.hidden||waveCloseout.active);
  for(const score of scored)praiseAudio.cue(score);
 }
 stepBodyMotion(bodyMotion,{rail,lean:m.lean,compression:m.compression,u:m.u,heading:m.heading,yawRate:m.yawRate,speed:m.speed},dt);
 bodyMotion.reference=stepLiveSurfMotion(liveSurfMotion,{lean:m.lean,compression:m.compression,speed:m.speed,yawRate:m.yawRate,power:isDynamic(m)?m.power:0,grab:isDynamic(m)?m.grab:0,stanceSign:surferStanceSign(stance,handedness),action:bodyMotion},dt);
}
document.getElementById('surfer-controller')!.addEventListener('change',()=>{stopRide();updateSurfer();});
function clearRideFinish(){document.getElementById('contest-wave-result')?.remove();finishPostShot=false;if(finishLighting){applyLighting(finishLighting);finishLighting=undefined;}rideFinish.reset();finishScene.reset();finishHud.update(rideFinish);document.body.classList.remove("ride-finale");}
function submitCompetitionWave(){
 if(judgedRide){
  // The horn can sound during the run-out after this wave was already banked.
  if(sealSurfHeat(heat)){judgedRide.heat=heatStandings(heat);saveHeat();}
  return judgedRide;
 }
 surfScoring.endSection(!!surfMotion?.reason);collectFlow();surfScoring.finishRide();scoringRecords.record([],surfScoring.total,eligibleSession()&&isFreeSurf);
 judgedRide=waveSummary();
 const best=[...surfScoring.completed].sort((a,b)=>b.points-a.points)[0],combo=surfScoring.combo.best;
 recordHeatWave(heat,judgedRide.judging,competitionWaveId,{move:best?{name:best.name,points:best.points}:undefined,combo:combo?{name:combo.moves.join(' + '),points:combo.points}:undefined},heat.elapsed>=HEAT_SECONDS);
 judgedRide.heat=heatStandings(heat);recordFinishedWave(judgedRide);saveHeat();return judgedRide;
}
function chooseCompetitionSurfer(withEntry=false){
 if(isFreeSurf){startFreeSurfRide();return;}
 if(careerEventId){startCompetitionRide(withEntry,true);return;}
 const id=settings.profile?.id;if(!id){startCompetitionRide(withEntry,true);return;}
 if(playerSelect.active)return;
 clearRideKeys();frameClock.reset();
 playerSelect.start(readSelectedSurfer(),id,selected=>{
  // (A heat's entrant is one of the tour's eight: player select won't lock a secret surfer in for one.)
  if(!isSurferId(selected))return;
  saveSelectedSurfer(selected);riderId=selected;surferLab.setSurfer(selected);if(!stanceOverride){stance=surferProfile(selected).stance;syncStanceControl();}competitionActive=false;
  heat=newSurfHeat(id,1,crypto.getRandomValues(new Uint32Array(1))[0],selected);
  startCompetitionRide(withEntry,true);
 },()=>{clearRideKeys();frameClock.reset();});
}
/** Free surf (and the lab): CHANGE LOCATION in the pause menu. Every break on the free surf map (and the wave pool in
 * free surf); going there loads the game at that break with the same surfer, mode and settings. (Not in a heat or a
 * career mission: those set the place.) */
function changeLocation():PauseLocationControl|undefined{
 if(!(isFreeSurf||gameMode==='debug'))return;
 const options=BREAK_IDS.map(id=>{const [name,region='']=BREAK_NAMES[id].split(' · ');return {id,name,region};});
 return {current:()=>isWavePool?'wave-pool':settings.profile?.id??'',options:isFreeSurf?[...options,{id:'wave-pool',name:'Wave Pool',region:'California'}]:options,
  go(id){
   const url=new URL(location.href),q=url.searchParams;
   // (The wave's own numbers belong to the break being left: the new one starts from its own.)
   for(const key of ['break','venue','seed','start','rideLength','sections'])q.delete(key);
   if(id==='wave-pool')q.set('venue','wave-pool');else q.set('break',id);
   q.set('seed','1');q.set('start','0');q.set('surferId',riderId);
   location.assign(url.pathname+'?'+q.toString());
  },
  // (The same rule the stage itself loads by, so nothing is offered here that would bounce back to the map.)
  locked(id){
   let storage:Storage|undefined;try{storage=localStorage;}catch{}
   if(!isFreeSurf||!isOwnItem(`break:${id}`))return undefined;
   const info=lockInfo(storage,`break:${id}` as OwnItem);
   return info.owned?undefined:info.how;
  }};
}
/** Free surf (and the lab): pick another surfer from the pause menu, then a fresh ride as him. Cancelled, back to the
 * pause menu. (Not in a heat: the heat's entrant is the surfer who entered it.) */
function changeSurfer(){
 const id=settings.profile?.id;if(!id||playerSelect.active){pauseMenu?.open();return;}
 clearRideKeys();frameClock.reset();
 playerSelect.start(riderId,id,selected=>{
  saveSelectedRider(selected,statStorage());riderId=selected;surferLab.setSurfer(selected);if(!stanceOverride){stance=riderProfile(selected).stance;syncStanceControl();}
  if(paused)togglePause();clearRideKeys();
  if(isFreeSurf)startFreeSurfRide();else startRide(false,0,!!surfMotion?.takeoff);
 },()=>{clearRideKeys();frameClock.reset();if(paused)pauseMenu?.open();},undefined,isFreeSurf?'freesurf':'tour');
}
/** The player paddling for a new heat wave: the rival beside him if he is in the lineup (not away on a wave of his own,
 * nor out of waves). Holding priority the rival takes this wave or lets it go, and the player is told which. */
let devRivalGoes=false,rivalCall:[string,string]|undefined;
function seatLineupRival(){
 lineupRival.clear();rivalCall=undefined;
 const m=surfMotion,rival=heat.entrants[1],p=heat.priority,cpu='cpu-0';
 if(!m||!isDynamic(m)||!m.takeoff||m.takeoff.worldZ===undefined||!rival||!p||heat.runs||heat.finished||heat.opponents!==1||p.riding[cpu]||!p.queue.includes(cpu))return;
 const holds=p.queue[0]===cpu,ride=holds&&(devRivalGoes||rivalGoes(heat.seed,p.attempts[cpu]??0))?rivalTakesWave(heat,0,heat.elapsed+PADDLE_ENTRY_LEAD_TIME):undefined;
 // (Not seated to wait if his own scheduled wave comes before this one has passed: he is out the back for it.)
 if(!ride){const next=nextRivalRide(heat,0);if(holds&&next&&next.start<heat.elapsed+PADDLE_ENTRY_LEAD_TIME+4)return;}
 lineupRival.enhancedLighting=surferLab.enhancedLighting;
 lineupRival.begin({time:surfStartTime+m.age,s:rideWaveSettings(),x:m.x,worldZ:m.takeoff.worldZ,u:m.u,surferId:rival.surferId,name:rival.name,scale:heat.field==='groms'?GROM_SCALE:1,priority:holds,ride});
 // (Called once the heat is on screen: the versus intro may still be up.)
 rivalCall=ride?[`${rival.name.toUpperCase()} HAS PRIORITY`,'PADDLING FOR THIS WAVE · THE NEXT ONE IS YOURS']:holds?[`${rival.name.toUpperCase()} LETS IT GO`,'THIS WAVE IS YOURS']:undefined;
}
function startCompetitionRide(withEntry=true,selectionConfirmed=false){
 if(isFreeSurf){startFreeSurfRide();return;}
 // (A pool heat's report carries the pool's stand-in break, tour-career.ts POOL_HEAT_BREAK.)
 const breakId=isWavePool?POOL_HEAT_BREAK:settings.profile?.id;
 let finals=false,draw:ReturnType<typeof currentDraw>;
 if(careerEventId){
  draw=currentDraw();if(!draw||draw.event.breakId!==(isWavePool?'wave-pool':breakId)){location.href=isTourMode?careerHubUrl():`/results/event/?surferId=${careerSurfer}`;return;}
  finals=draw.match.round===2;
  const expected=createDrawHeat(draw.event,draw.match,careerSurfer);
  if(heat.finished||heat.seed!==expected.seed||heat.breakId!==expected.breakId||heat.entrants.map(e=>e.surferId).join()!==expected.entrants.map(e=>e.surferId).join())heat=expected;
  saveSelectedSurfer(careerSurfer);selectionConfirmed=true;
 }

 if(!selectionConfirmed&&!!breakId&&(heat.breakId!==breakId||heat.finished||heatVersusGate.pending(heat))){chooseCompetitionSurfer(withEntry);return;}

 if(competitionActive&&!judgedRide&&surfMotion&&surfMotion.age>1)submitCompetitionWave();
 const id=breakId;if(id&&(heat.breakId!==id||heat.finished))heat=newSurfHeat(id,1,crypto.getRandomValues(new Uint32Array(1))[0],readSelectedSurfer());
 const showVersus=!!id&&heatVersusGate.claim(heat);
 // The board's round label, and the event's other heats for its top five waves.
 const match=draw?.match;
 // (The rounds before the quarterfinals, tour-career.ts openingRounds: R1 or R2 beside the clock.)
 {const event=match&&draw?{...(match.round<0?{labels:[match.id==='r2'?'R2':'R1','H1'] as const}:{}),round:match.round<0?undefined:match.round as 0|1|2,heat:match.slot+1,heats:draw.event.matches.filter(m=>m!==match&&m.heat).map(m=>m.heat!)}:{};heatHud.setEvent(event);heatBug.setEvent(event);}
 startRide(false,0,withEntry);competitionActive=!!id;competitionWaveId=crypto.randomUUID();if(id&&withEntry){enableHeatPriority(heat);seatLineupRival();}saveHeat();
 if(showVersus){
  const begin=()=>heatVersus.start(heat,()=>{clearRideKeys();frameClock.reset();},{finals});
  // Held behind the broadcast transition (stage-preload.ts): the versus intro waits for the reveal.
  if(stage.held)onStageRelease(begin);else begin();
 }
}
function resetWaveCloseout(){
 if(swappingCloseout)return;
 wipeTicket++;wipeHoldPending=false;eraserWipe.clear();
 waveCloseout.reset();finStop=undefined;shoreRun=undefined;impactWhitewater.mesh.position.set(0,0,0);previousWaveHud.reset();nextWavePaddleLead=0;inspectCloseoutAt=0;inspectNextEntry=false;
}
function beginWaveCloseout(wipedOut=false,pullingOff=false){
 if(!surfMotion||waveCloseout.active||!settings.profile||!wipedOut&&(surfMotion.reason||isDynamic(surfMotion)&&surfMotion.aerial.phase==='wipeout'))return;
 pullOff=undefined;pullOffNext=false;pullOffTaps.reset();pullOffHud.show(false,0);
 surfScoring.endSection(wipedOut);collectFlow();surfScoring.finishRide();scoringRecords.record([],surfScoring.total,eligibleSession()&&isFreeSurf);
 const result=competitionActive?submitCompetitionWave():waveSummary();
 if(!competitionActive){recordFinishedWave(result);paddleNote=judgesNotes&&freeSurfScores?judgesNote(result.judging,rideFaults(surfScoring.judged)).text:undefined;}
 // (No wave score card with Free Surf's scores off: the next wave just rolls in.)
 // A heat wave: its score revealed over the whole screen (the user, Nov 25 2026: "use it for all other events"), the game
 // and the heat's clock stopped under it; leaving it, the wave's end plays on and he paddles back out. Not after the horn:
 // the heat's last wave goes to the judges on the beach (beginRideFinish).
 if(competitionActive&&!heat.finished&&heat.elapsed<HEAT_SECONDS){const score=result.judging.score;const note=judgesNote(result.judging,rideFaults(surfScoring.judged)),told=judgesNotes&&noteShown(note,noteLevel(isTourMode||careerEventId?routeCircuit:undefined))?note.text:'';requestAnimationFrame(()=>{if(!scoreRevealOpen&&competitionActive)revealScore(score,()=>{if(paused)togglePause();},told);});}
 else if(competitionActive||freeSurfScores)previousWaveHud.show(competitionActive?heat.entrants[0].name:riderProfile(riderId).name,result.judging.score);
 if(wipedOut){clearRideKeys();praiseAudio.reset();
  // The eraser wipe; with the game's MOTION off, the fade to black.
  if(motionReduced()){waveCloseout.start('wipeout');return;}
  waveCloseout.start('wipeout','wipe');wipeTicket++;wipeHoldPending=true;return;}
 closeoutStart.copy(surferLab.position);closeoutPosition.copy(closeoutStart);closeoutFocus.copy(closeoutStart);finStop=undefined;
 closeoutCamera.copy(camera.position);closeoutTarget.copy(orbit.target);
 closeoutHeading=new THREE.Euler().setFromQuaternion(surferLab.boardOrientation,'YXZ').y;
 closeoutSpeed=Math.min(12,Math.max(3,surfMotion.speed));closeoutU=surfMotion.u;closeoutWave=rideWaveSettings();
 const splash=isDynamic(surfMotion)&&surfMotion.superWedge?.landed?surfMotion.aerial.velocity:undefined;
 // (Carving out to sea: past the Rock the beach is close and runs across the line of flight.)
 closeoutGlide=splash?{dir:new THREE.Vector3(splash[0],0,splash[2]).normalize().add(new THREE.Vector3(0,0,-SUPER_WEDGE.glideOut)).normalize(),speed:Math.min(10,Math.hypot(splash[0],splash[2]))}:undefined;
 closeoutSurfaceOffset.copy(closeoutStart).sub(new THREE.Vector3().fromArray(sampleTravellingWave(closeoutStart.x,closeoutU,time,closeoutWave)));
 shoreRun=!closeoutGlide&&closeoutStart.z>breakShoreZ(settings.profile,closeoutStart.x)-SHORE_RUN.reach?{age:0}:undefined;
 // Teahupoʻo's wave over in its end bowl (spat out of the tube, or caught): on in onto the reef flat inside it, if it lies
 // on his way in (not out past the bowl's end, over the pass).
 if(!shoreRun&&!closeoutGlide&&dryReef&&closeoutStart.x>=dryReef.x0&&closeoutStart.x<=dryReef.x1&&reefOnRunIn(dryReef))shoreRun={age:0,reef:true};
 if(shoreRun)closeoutSpeed=Math.max(shoreRun.reef?REEF_RUN.speed:SHORE_RUN.speed,surfMotion.speed);
 // Pulling off over the back (pull-off.ts): no straightening in toward the beach, nor on in onto the reef or the sand.
 if(pullingOff){shoreRun=undefined;closeoutGlide=undefined;pullOff={x:closeoutStart.x,u:closeoutU,crest:pullOffCrest(closeoutStart.x,closeoutU,time,closeoutWave),speed:closeoutSpeed,heading:closeoutHeading,style:pullOffStyle(isDynamic(surfMotion)&&!!surfMotion.backside)};}
 clearRideKeys();surferLab.resetAnimation();waveCloseout.start();
 // Hold any finishing commentary through runout and the cut, then resume on the next wave.
 praiseAudio.update(true,true);
}
/** Whether the reef flat lies on the run in onto it from where the wave is over for him (2.5 s of it). */
function reefOnRunIn(r:DryReef){
 let x=closeoutStart.x,z=closeoutStart.z;
 for(let age=0;age<2.5;age+=.1){const h=reefRunHeading(r,closeoutStart.x,closeoutHeading,age);x+=Math.cos(h)*REEF_RUN.speed*.1;z-=Math.sin(h)*REEF_RUN.speed*.1;if(reefFlatAt(x,z)!==undefined)return true;}
 return false;
}
function advanceWaveCloseout(dt:number){
 waveCloseout.step(dt);
 if(waveCloseout.phase!=='black')return;
 // Release the old runout BEFORE startRide updates the new pose and camera.
 swappingCloseout=true;
 try{handoffWaveCloseout(waveCloseout,()=>{
  if(competitionActive&&heat.elapsed>=HEAT_SECONDS)beginRideFinish();
  else {
   selectedEntryZoneId='peak';if(!isPlayerCameraView(cameraControl.value))cameraControl.value='surf';camera.clearViewOffset();
   (document.getElementById('surfer-follow') as HTMLInputElement).checked=true;
   if(competitionActive)startCompetitionRide(true,true);
   else if(isFreeSurf)startFreeSurfRide();
   else startRide(false,0,true);
   nextWavePaddleLead=2.5;updateSurfer();focusSurfer();
  }
 });}finally{swappingCloseout=false;}
 // Under the still: the next wave's first frames drawn, then it's rubbed away onto him paddling into it.
 if(waveCloseout.wipe){const ticket=wipeTicket;requestAnimationFrame(()=>requestAnimationFrame(()=>{if(ticket===wipeTicket)eraserWipe.erase();}));}
 impactWhitewater.mesh.position.set(0,0,0);
}
/** A pool run is over (the wave reached the end wall, or he fell): the wave is judged, the rival's answer comes up beside
 * it, and the next run starts from the result, or the heat ends on its last. No finish scene: the pool has none. */
function endPoolRun(){
 if(!surfMotion||breakComplete||!competitionActive)return;
 breakComplete=true;
 const result=submitCompetitionWave();
 revealScore(result.judging.score,()=>{if(heat.finished)leaveFinishedHeat();else startCompetitionRide();});
}
const scoreRevealAudio=createScoreRevealAudio();
if(import.meta.hot)import.meta.hot.dispose(()=>scoreRevealAudio.dispose());
/** A heat wave's score, revealed over the whole screen (score-reveal.ts): the judges' scores, the wave score, where the
 * heat stands; the crowd answers it and the announcer reads it (score-reveal-audio.ts). The game is stopped under it
 * (the heat's clock with it) and its music plays on; `next` runs as the player leaves it. */
function revealScore(score:number,next:()=>void,note=''){
 if(!paused)togglePause();
 scoreRevealOpen=true;
 try{scoreRevealAudio.setMuted(localStorage.getItem('breakwater-versus-muted')==='true');}catch{}
 const venue=isWavePool?'WAVE POOL':settings.profile?BREAK_NAMES[settings.profile.id].split(' · ')[0].toUpperCase():'';
 showScoreReveal(heat,score,()=>{scoreRevealOpen=false;scoreRevealAudio.stop();next();},
  {card:()=>{scoreRevealAudio.card();padHaptics.pulse('rhythm-hit');},score:excellent=>{scoreRevealAudio.score(score);padHaptics.pulse(excellent?'combo-complete':'rhythm-hit');}},
  motionReduced(),venue?`PUNX PRO TOUR · ${venue}`:'PUNX PRO TOUR',note);
}
function beginRideFinish(preview=false){
 if(!surfMotion||!settings.profile||rideFinish.active||breakComplete||competitionActive&&!preview&&heat.elapsed<HEAT_SECONDS)return;
 if(!hasBreakFinale(settings.profile.id)){
  breakComplete=true;surfScoring.endSection();collectFlow();surfScoring.finishRide();scoringRecords.record([],surfScoring.total,eligibleSession()&&isFreeSurf);
  if(!paused)togglePause();updateBreakReadout();
  if(competitionActive&&!preview){const result=submitCompetitionWave();revealScore(result.judging.score,()=>{if(heat.finished)leaveFinishedHeat();else startCompetitionRide();});}
  return;
 }
 if(settings.profile.id==='cloudbreak'){finishLighting=(document.getElementById('lighting') as HTMLSelectElement).value as LightingPreset;applyLighting('midday');}
 breakComplete=true;surfScoring.endSection();collectFlow();surfScoring.finishRide();scoringRecords.record([],surfScoring.total,eligibleSession()&&isFreeSurf);
 const result=competitionActive&&!preview?submitCompetitionWave():waveSummary(true);
 if(!result.heat)result.heat=heatStandings(heat.breakId===settings.profile.id?heat:newSurfHeat(settings.profile.id,1));
 surferLab.resetAnimation();rideFinish.start(settings.profile.id,surferLab.position.clone(),surfMotion.heading,result,settings.profile.length);document.body.classList.add("ride-finale");
}
/** Moves just settled, into the flow meter oldest first (surf-flowmeter.ts; each id counts once). */
function collectFlow(){const moves=surfScoring.recent;for(let i=moves.length-1;i>=0;i--)showFlow(flowmeter.move(moves[i]));}
let flowEventSerial=0,flowSectionX=NaN,flowTookOff=false,flowWipedOut=false;
/** Fills fly into the orb (a move's trick stamp melts in; LINKED, NEW MOVE… go by name); demerits drop off it. */
function showFlow(events:readonly FlowEvent[]){
 for(const e of events){if(e.demerit){flowHud.demerit(e.label);actionAudio.flowDemerit();}else if(e.amount>0)flowHud.award(e.moveId??-(++flowEventSerial),e.amount*100,e.moveId===undefined?e.label:undefined);}
}
const flowStepInput:FlowStepInput={dt:0,riding:false,grounded:true,inBarrel:false,speed:0,x:0};
/** The flow meter's ride signals, once a simulation step: the drop, the section under the rider (looked up every
 * couple of metres, as the ride log does), speed stalls, pump strokes and closeout lines. Its zone sets the hold
 * gauges' perfect window. */
function stepFlow(m:SurfMotion,s:WaveSettings,dt:number){
 const dynamic=isDynamic(m),riding=!m.reason&&(!dynamic||!m.takeoff||m.takeoff.phase==='riding');
 if(riding&&!flowTookOff){flowTookOff=true;if(dynamic&&m.takeoff)showFlow(flowmeter.takeoff(takeoffLateness(m.takeoff.entryGap,takeoffWindow(s))));}
 const f=flowStepInput;
 if(!(Math.abs(m.x-flowSectionX)<2)){flowSectionX=m.x;f.section=rideSectionAt(s,m.x);}
 f.dt=dt;f.riding=riding;f.grounded=!dynamic||m.aerial.phase==='grounded';f.inBarrel=dynamic&&m.barrel.inside;f.speed=m.speed;f.x=m.x;f.drive=dynamic?m.drive:undefined;
 showFlow(flowmeter.step(f));
 setPerfectWindowScale(flowmeter.perfectWindow);
}
/** The 2-minute run (timed-run.ts), from Free Surf's 2-MINUTE RUN (?run=1): the run, this wave's C-O-M-B-O letters
 * (combo-letters.ts), the HUD and the letters on the water. */
const timedRunMode=isFreeSurf&&routeQuery.get('run')==='1';
let timedRun:TimedRun|undefined,runLettersLaid=false,runWipedFor=0,runNextScore=-1,runNextWaves=-1,runNext:ReturnType<TimedRun['next']>;
/** A ride of this run has begun: the next ride banks it (not the wave before the run, nor the last run's horn wave). */
let runRideBegun=false;
// The high-score table (high-scores.ts): this browser's copy and the dev server's save file merged before the run, so its
// BEST is the best saved anywhere.
if(timedRunMode)void syncHighScores((()=>{try{return localStorage;}catch{return undefined;}})(),{server:import.meta.env.DEV});
const comboLetters=createComboLetters(),runHud=timedRunMode?createTimedRunHud():undefined,lettersView=timedRunMode||ladderVenue?createComboLettersView(scene,{camera}):undefined;
/** Whether the rider as drawn touches marker `i` of a pickups view as drawn (pickup-touch.ts): his body's box and his
 * board, in the wave's frame (the views draw in the world's, mirrored from it on a left). Only near one (`near` m down
 * the line), so his bones are measured only then. */
const TOUCH_NEAR=12,touchBody=new THREE.Box3(),touchTail=new THREE.Vector3(),touchNose=new THREE.Vector3(),touchAt=new THREE.Vector3();
function touchesMarker(view:ReturnType<typeof createComboLettersView>|undefined,i:number){
 const piece=view?.centre(i,touchAt);if(!piece)return false;
 surferLab.root.updateWorldMatrix(true,false);surferLab.root.worldToLocal(piece.at);
 const body=surferLab.airCameraBounds(touchBody)??standingBody(surferLab.position,touchBody);
 const half=boardLength(settings.equipment)*.0254/2,forward=surferLab.boardForward;
 touchTail.copy(surferLab.position).addScaledVector(forward,-half);touchNose.copy(surferLab.position).addScaledVector(forward,half);
 return touchesPiece(piece.at,piece.radius,body,touchTail,touchNose);
}
const runRider:LetterRider={x:0,u:0,grounded:true,airHeight:0,inBarrel:false,touches:l=>Math.abs(l.x-runRider.x)<=TOUCH_NEAR&&touchesMarker(lettersView,l.index)};
const runView:RunHudView={visible:false,remaining:TIMED_RUN.seconds,score:0,combo:false,over:false};
function beginTimedRun(){
 timedRun=createTimedRun(settings.profile?.id??'wave-pool');runLettersLaid=false;runWipedFor=0;runNextScore=-1;runNextWaves=-1;runRideBegun=false;comboLetters.clear();
 // Each run is a surf of its own: its first wave brings up the day's conditions again.
 forecastShown=false;
 // A run is a session of its own: the flow meter starts it COLD.
 flowmeter.reset();flowHud.reset();
}
/** This wave's letters from where the ride starts: the break's air and barrel sections (and backdoor sections down the
 * line) and its sections down the line to float give them their places. */
function placeRunLetters(startX:number,s:WaveSettings){
 const p=s.profile;if(!p)return placeComboLetters({startX});
 const spots=breakOpportunities(p),at=(kind:'air'|'barrel')=>spots.filter(o=>o.kind===kind).map(o=>breakPosition(p,o.progress));
 const lines=s.secret?[]:waveLineSections(s),backdoors=lines.filter(l=>l.kind==='backdoor').map(l=>l.peak);
 return placeComboLetters({startX,endX:breakPosition(p,1),air:at('air'),barrel:[...at('barrel'),...backdoors],sections:lines.filter(l=>l.kind!=='backdoor').map(l=>l.peak)});
}
/** The rider as the letters see him (combo-letters.ts): where he is, in the air, how deep in the tube, up on a floater. */
function letterRider(m:DynamicRide){
 const r=runRider;r.x=m.x;r.u=m.u;r.grounded=m.aerial.phase==='grounded';r.airHeight=m.aerial.height;r.inBarrel=m.barrel.inside;r.superAir=!!m.aerial.superAir;
 r.barrelDepth=m.barrel.inside?m.barrel.depth:0;r.floater=m.tailFlair.mode==='floater'&&tailFlairActive(m.tailFlair);
 return r;
}
/** A try for a letter that missed, and why (combo-letters.ts createLetterMisses): the run flashes it under the letters,
 * a career stop calls it with what the letter asks. */
const letterMisses=createLetterMisses();
/** World Tour career stops (the user: "add combo to career stops as a goal and they are for on one run only"): C-O-M-B-O
 * laid fresh on every wave of the session, heats too (the CT's stops are heats); a wipeout loses the wave's letters. The
 * stop's tape reads how many one wave held (ride-log.ts `letters`, career-ladder.ts lettersGoal). */
function stepCareerLetters(m:SurfMotion,s:WaveSettings){
 if(!ladderVenue||timedRun||!isDynamic(m))return;
 if(m.reason||m.takeoff&&m.takeoff.phase!=='riding')return;
 if(!runLettersLaid){runLettersLaid=true;comboLetters.begin(placeRunLetters(m.x,s));}
 const r=letterRider(m);
 for(const l of comboLetters.step(r)){
  stackBonus.feat(letterFeat(l.char,comboLetters.letters.indexOf(l)),m.age);
  const all=comboLetters.complete;if(all)earnBarrelRocket('combo-letters');actionAudio.runCue(all?'sfx:combo-complete':'sfx:combo-letter');padHaptics.pulse(all?'combo-complete':'combo-letter');
  rideCall.show(all?'C-O-M-B-O':`${l.char} · ${comboLetters.count}/5`,all?'ALL FIVE ON ONE WAVE':'C-O-M-B-O · ONE WAVE','friend');
 }
 const miss=letterMisses.step(comboLetters.active?comboLetters.letters:[],r);if(miss)rideCall.show(miss.reason,letterHint(miss.letter),'rule');
}
/** Once a simulation step: the letters laid out as the wave is first ridden, then taken as the rider reaches them; all
 * five is C-O-M-B-O (a points bonus and flow, once a run). */
function stepRun(m:SurfMotion,s:WaveSettings){
 if(!timedRun||timedRun.finished||!isDynamic(m))return;
 if(m.reason||m.takeoff&&m.takeoff.phase!=='riding')return;
 if(!runLettersLaid){runLettersLaid=true;if(!timedRun.combo&&!timedRun.over)comboLetters.begin(placeRunLetters(m.x,s));}
 const r=letterRider(m);
 for(const l of comboLetters.step(r)){stackBonus.feat(letterFeat(l.char,comboLetters.letters.indexOf(l)),m.age);if(!comboLetters.complete){runHud?.call(`${l.char} · ${comboLetters.count}/5`,'letter');actionAudio.runCue('sfx:combo-letter');padHaptics.pulse('combo-letter');}}
 const miss=letterMisses.step(comboLetters.active?comboLetters.letters:[],r);if(miss)runHud?.miss(miss.reason);
 if(comboLetters.complete&&timedRun.completeCombo()){
  const bonus=comboBonusPoints(timedRun.breakId);surfScoring.awardWaveBonus(bonus);showFlow(flowmeter.bonus('C-O-M-B-O',TIMED_RUN.comboFlow));
  runHud?.call(`C-O-M-B-O! +${bonus.toLocaleString('en-US')}`,'combo');actionAudio.runCue('sfx:combo-complete');padHaptics.pulse('combo-complete');
 }
}
/** On a wave (popped up, riding it out or wiping out on it, or in the closeout's cut to the next): at the horn it is
 * finished first. Out the back, the run ends at the horn. */
function runOnWave(){
 if(waveCloseout.active)return true;
 const m=surfMotion;if(!m||!isDynamic(m))return false;
 return !!m.takeoff&&(m.takeoff.phase==='riding'||m.takeoff.phase==='popup')||!m.takeoff&&!m.reason;
}
/** Each frame: the clock (in the water, not paused, not the judges), the horn, targets beaten, the run's end, the HUD
 * and the letters on the water. */
function updateTimedRun(dt:number){
 const run=timedRun;
 if(run&&!run.finished){
  if(surfMotion&&!rideFinish.active){
   const wasOver=run.over;run.step(dt);
   if(run.over&&!wasOver){actionAudio.runCue('sfx:run-horn');runHud?.call(runOnWave()?"TIME'S UP · FINISH YOUR WAVE":"TIME'S UP",'horn',true);}
  }
  for(const t of run.reached(surfScoring.total)){runHud?.call(`${t.label} SCORE!`,'target');actionAudio.runCue('sfx:run-target');}
  // Wiped out after the horn and the wave never handed over (no closeout to cut through): end it a few seconds on.
  runWipedFor=run.over&&surfMotion?.reason?runWipedFor+dt:0;
  if(run.over&&(!runOnWave()||runWipedFor>5))endTimedRun();
 }
 if(runHud){
  const live=surfScoring.total,score=timedRun?.score(live)??0,waves=timedRun?.scoringWaves??0,v=runView;
  // Best two, the next target and what a wave needs for it: only when the score or the banked waves change.
  if(score!==runNextScore||waves!==runNextWaves){runNextScore=score;runNextWaves=waves;runNext=timedRun?.next(live);v.counting=timedRun?.counting(live);v.needs=timedRun?.needs(live);}
  v.visible=!!timedRun&&!timedRun.finished&&!!surfMotion&&surferLab.enabled&&!rideFinish.active;
  v.remaining=timedRun?.remaining??TIMED_RUN.seconds;v.score=score;v.next=runNext;v.letters=comboLetters.active?comboLetters.letters:undefined;
  v.combo=!!timedRun?.combo;v.over=!!timedRun?.over&&!timedRun.finished;
  // The next letter coming up and what it asks, in plain words: none of them is taken just riding past.
  const at=surfMotion?.x,next=comboLetters.active&&at!==undefined?comboLetters.letters.find(l=>!l.collected&&l.x>=at-COMBO_LETTERS.reach[l.spot]&&l.x-at<=45):undefined;
  v.hint=next?letterHint(next):undefined;
  runHud.update(v,dt);
 }
 if(lettersView){const ride=rideWaveSettings();lettersView.update(comboLetters.letters,comboLetters.active,surfMotion?.x??0,dt,(x,u)=>sampleTravellingWave(x,u,time,ride),v=>waveWorld.localToWorld(v));}
}
/** The horn's wave is over (or the rider was out the back): the count, the break's record, the results. */
function endTimedRun(){
 const run=timedRun;if(!run||run.finished)return;
 const summary=run.finish(surfScoring.total);comboLetters.clear();runHud?.clearCall();
 let storage:Storage|undefined;try{storage=localStorage;}catch{}
 const {record,newBest}=saveRunRecord(storage,summary);if(newBest){actionAudio.newHighScore();earnBarrelRocket('run-best');}
 // Into the break's high scores, kept in the browser and the dev server's save file (high-scores.ts).
 const row=runScoreFrom(summary,{surferId:riderId,board:settings.equipment,height:settings.height}),scores=row?recordRunScore(storage,row,{server:import.meta.env.DEV}):undefined;
 if(import.meta.env.DEV)void fetch('/__run-log',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...summary,height:settings.height,board:settings.equipment,flow:flowmeter.difficulty})}).catch(()=>{});
 clearRideKeys();
 runHud?.showResults(summary,record,newBest,settings.profile?BREAK_NAMES[settings.profile.id]:'Wave pool',{
  again:()=>{timedRun=undefined;startFreeSurfRide();},
  freeSurf:()=>{const url=new URL(location.href);url.searchParams.delete('run');location.href=url.toString();},
  menu:()=>{location.href='/?screen=home';},
 },scores&&{runs:breakHighScores(scores.table,summary.breakId),rank:scores.rank});
}
/** The Nominator (nominator.ts), from Free Surf's THE NOMINATOR (?nominator=1): a trick called on the banner and in the
 * announcer's voice together, made exactly before its clock (riding time) runs out to survive to the next; out of
 * clock, or a wipeout with a call on you, and you are eliminated. A session is NOMINATOR.sessionCalls calls; its last,
 * an exit air, made in the air completes it. */
const nominatorMode=isFreeSurf&&routeQuery.get('nominator')==='1';
const nominatorHud=nominatorMode?createNominatorHud():undefined,nominatorVoice=nominatorMode?createNominatorVoice({level:()=>actionAudio.muted?0:actionAudio.volume}):undefined;
/** After ELIMINATED (or COMPLETE) comes up, the results this long after (s of play). */
const NOMINATOR_OUT_SECONDS=2.6;
let nominator:Nominator|undefined,nominatorWiped=false,nominatorOutFor=-1;
const nominatorSeen=new Set<number>();
const nominatorView:NominatorHudView={visible:false,round:0,of:NOMINATOR.sessionCalls,survived:0,clock:0,limit:0,running:false};
function beginNominator(){
 // Air calls anywhere (✕ off any lip); tube calls only where the break throws a barrel.
 const p=settings.profile,allowed={air:true,barrel:!!p&&breakOpportunities(p).some(o=>o.kind==='barrel')};
 nominator=createNominator(p?.id??'wave-pool',allowed);nominatorWiped=false;nominatorOutFor=-1;nominatorSeen.clear();
 nominatorVoice?.preload([...NOMINATOR_CALLS.filter(c=>callAllowed(c,allowed)),...EXIT_CALLS]);
}
function nominatorEvent(e:NominatorEvent){
 if(e.type==='call'){nominatorHud?.call(e.call,e.round,e.clock);nominatorVoice?.call(e.call);}
 else if(e.type==='made'){nominatorHud?.survived(e.call,e.spare);nominatorVoice?.line(NOMINATOR_LINES.survived);}
 else if(e.type==='tick')nominatorVoice?.line(NOMINATOR_LINES.tick);
 else if(e.type==='complete'){nominatorHud?.complete(e.call,e.spare,e.round);nominatorVoice?.line(NOMINATOR_LINES.complete);nominatorOutFor=0;}
 else{nominatorHud?.eliminated(e.call,e.cause);nominatorVoice?.line(NOMINATOR_LINES.eliminated);nominatorOutFor=0;}
}
/** Once a simulation step: each move banked is offered to the call (once); the call made, the next one comes with it.
 * An exit air is recognised in flight, so the finale is made before the fall into the water that ends the ride. */
function stepNominator(scored:readonly TrickScore[],air:AerialState|undefined){
 if(!nominator||nominator.finished)return;
 for(const score of scored)if(score.status==='banked'&&!nominatorSeen.has(score.id)){nominatorSeen.add(score.id);for(const e of nominator.offer(score))nominatorEvent(e);}
 const id=air?.trick.id;
 if(id&&isExitAir(id)&&air.trick.phase==='executing'&&(air.phase==='launch'||air.phase==='flight'))for(const e of nominator.recognise(id))nominatorEvent(e);
}
/** Each frame: the clock (on your feet on the wave), a wipeout with a call on you, the results once you are out, the HUD. */
function updateNominator(dt:number){
 const n=nominator;
 if(n&&!n.finished){
  const m=surfMotion,riding=!!m&&isDynamic(m)&&!m.reason&&(!m.takeoff||m.takeoff.phase==='riding')&&!rideFinish.active&&!waveCloseout.active&&!hiddenPath.cinematic;
  const wipe=!!surferLab.wipeout.active&&!!surferLab.wipeout.impact,wiped=wipe&&!nominatorWiped;nominatorWiped=wipe;
  for(const e of n.step(dt,riding,wiped))nominatorEvent(e);
 }
 if(n?.finished&&nominatorOutFor>=0&&!nominatorHud?.resultsOpen){nominatorOutFor+=dt;if(nominatorOutFor>=NOMINATOR_OUT_SECONDS)endNominator();}
 if(nominatorHud){
  const v=nominatorView;v.visible=!!n&&!!surfMotion&&surferLab.enabled&&!rideFinish.active&&!nominatorHud.resultsOpen;
  v.round=n?.round??0;v.of=NOMINATOR.sessionCalls;v.survived=n?.survived??0;v.clock=n?.clock??0;v.limit=n?.limit??0;v.running=!!n?.running;v.call=n?.phase==='called'?n.call:undefined;
  nominatorHud.update(v,dt);
 }
}
/** Out or complete: the calls survived, the break's record, the results. */
function endNominator(){
 const n=nominator;if(!n||!n.finished||nominatorHud?.resultsOpen)return;
 nominatorOutFor=-1;
 const summary=n.summary();let storage:Storage|undefined;try{storage=localStorage;}catch{}
 const {record,newBest}=saveNominatorRecord(storage,summary);if(newBest)nominatorVoice?.line(NOMINATOR_LINES.newBest);
 clearRideKeys();
 nominatorHud?.showResults(summary,record,newBest,settings.profile?BREAK_NAMES[settings.profile.id]:'Wave pool',{
  again:()=>{nominator=undefined;startFreeSurfRide();},
  freeSurf:()=>{const url=new URL(location.href);url.searchParams.delete('nominator');location.href=url.toString();},
  menu:()=>{location.href='/?screen=home';},
 });
}
/** Stat points (stat-points.ts): this wave's pickups for the surfer being ridden (the ones he hasn't found), laid out as
 * the wave is first ridden; one found goes straight into his save. Not in heats, practice or demos. */
const statPickupsView=createComboLettersView(scene,{count:2,palette:'stat',name:'stat-pickups',camera}),statToast=createStatToast();
let statPickups:StatPickup[]=[],statPickupsLaid=false;
const statRider:PickupRider={x:0,u:0,grounded:true,airHeight:0,inBarrel:false};
/** A stat point or an IG boost taken: in its zone (stat-points.ts), or touched as drawn (pickup-touch.ts). */
const pickupTaken=(p:StatPickup,r:PickupRider,view:ReturnType<typeof createComboLettersView>,i:number)=>pickupHit(p,r)||Math.abs(p.x-r.x)<=TOUCH_NEAR&&touchesMarker(view,i);
const statStorage=()=>{try{return localStorage;}catch{return undefined;}};
const venueBarrelsCache=new Map<string,boolean>();
/** Whether the break barrels (its first pickup is in a barrel, else a big air). */
function venueBarrels(id:string){let b=venueBarrelsCache.get(id);if(b===undefined){b=isBreakId(id)&&breakOpportunities(createBreakProfile(id)).some(o=>o.kind==='barrel');venueBarrelsCache.set(id,b);}return b;}
/** The surfer being ridden rides with his own spent pips (rider-upgrades.ts). */
/** Social status (social-status.ts): the rider's IG following, built as he succeeds and boosted by the IG boost hidden
 * at ten of the World Tour career's stops (a smartphone showing its boost; found once by each surfer). */
const socialHud=createSocialStatusHud(),igBoostView=createComboLettersView(scene,{count:1,palette:'ig',name:'ig-boost',camera});
let igBoost:StatPickup|undefined,igBoostLaid=false;
function rewardFollowers(amount:number,label?:string,storage=statStorage()):FollowerGain|undefined{
 if(!(amount>0))return;const gain=addFollowers(storage,riderId,amount);socialHud.gained(gain,label);return gain;
}
function stepIgBoost(m:SurfMotion,s:WaveSettings){
 if(competitionActive||tubePractice||carvingTest||superAirDemo||hiddenReplay||!isDynamic(m))return;
 if(m.reason||m.takeoff&&m.takeoff.phase!=='riding')return;
 const here=boostAt(ladderTier,ladderVenue);if(!here)return;
 if(!igBoostLaid){
  igBoostLaid=true;if(readSocial(statStorage(),riderId).boosts.includes(here.id))return;
  const venue=s.profile?.id??'wave-pool',p=s.profile,spots=p?breakOpportunities(p):[],at=(kind:'air'|'barrel')=>p?spots.filter(o=>o.kind===kind).map(o=>breakPosition(p,o.progress)):[];
  igBoost=placeBoost(here,{startX:m.x,endX:p?breakPosition(p,1):undefined,air:at('air'),barrel:at('barrel'),barrels:venueBarrels(venue)});
 }
 if(!igBoost||igBoost.collected)return;
 const r=statRider;r.x=m.x;r.u=m.u;r.grounded=m.aerial.phase==='grounded';r.airHeight=m.aerial.height;r.inBarrel=m.barrel.inside;
 if(!pickupTaken(igBoost,r,igBoostView,0))return;
 igBoost.collected=true;const gain=findBoost(statStorage(),riderId,here);if(!gain)return;
 socialHud.gained(gain,'IG BOOST FOUND');actionAudio.runCue('sfx:ig-boost');
 careerTape?.announce('IG BOOST FOUND',`+${here.value} FOLLOWERS`,gain.promoted?`NEW STATUS · ${gain.promoted}`:'');
}
/** Secret tapes (secret-tapes.ts): one at each career stop, in the hardest place its wave has. */
const secretTapeView=createComboLettersView(scene,{count:1,palette:'tape',name:'secret-tape',camera});
let secretTape:TapePickup|undefined,secretTapeLaid=false;
const tapeRider:TapeRider={x:0,u:0,grounded:true,airHeight:0,inBarrel:false,tubeTime:0,superAir:false};
function stepSecretTape(m:SurfMotion,s:WaveSettings){
 if(competitionActive||tubePractice||carvingTest||superAirDemo||hiddenReplay||!isDynamic(m))return;
 if(m.reason||m.takeoff&&m.takeoff.phase!=='riding')return;
 const here=tapeAt(ladderTier,ladderVenue);if(!here)return;
 if(!secretTapeLaid){
  secretTapeLaid=true;if(readTapes(statStorage(),riderId).includes(here.id))return;
  const venue=s.profile?.id??'wave-pool',p=s.profile,spots=p?breakOpportunities(p):[],at=(kind:'air'|'barrel')=>p?spots.filter(o=>o.kind===kind).map(o=>breakPosition(p,o.progress)):[];
  secretTape=placeTape(here,{startX:m.x,endX:p?breakPosition(p,1):undefined,air:at('air'),barrel:at('barrel'),barrels:venueBarrels(venue)});
 }
 if(!secretTape||secretTape.collected)return;
 const r=tapeRider;r.x=m.x;r.u=m.u;r.grounded=m.aerial.phase==='grounded';r.airHeight=m.aerial.height;r.inBarrel=m.barrel.inside;r.tubeTime=m.barrel.inside?m.barrel.time:0;r.superAir=!!m.aerial.superAir;
 if(!tapeHit(secretTape,r))return;
 secretTape.collected=true;const storage=statStorage();if(!findTape(storage,riderId,here))return;
 actionAudio.runCue('sfx:secret-tape');
 careerTape?.announce('SECRET TAPE FOUND',`${readTapes(storage,riderId).length} / ${SECRET_TAPES.length} TAPES`,`${ladderVenueName} · ${here.tier.toUpperCase()}`);
}
/** Gilgamesh statues (hueys.ts GILGAMESH_STATUES): four in the whole game, each one more HUEY, found once in a save. */
const statueView=createComboLettersView(scene,{count:1,palette:'statue',name:'gilgamesh',camera});
let statuePickup:StatuePickup|undefined,statueLaid=false;
const statueRider:StatueRider={x:0,u:0,grounded:true,airHeight:0,inBarrel:false,tubeTime:0,superAir:false};
function stepStatue(m:SurfMotion,s:WaveSettings){
 if(competitionActive||tubePractice||carvingTest||superAirDemo||hiddenReplay||!isDynamic(m))return;
 if(m.reason||m.takeoff&&m.takeoff.phase!=='riding')return;
 const here=statueAt(ladderTier,ladderVenue);if(!here)return;
 if(!statueLaid){
  statueLaid=true;if(!statueWaiting(readHueys(statStorage()),here))return;
  const venue=s.profile?.id??'wave-pool',p=s.profile,spots=p?breakOpportunities(p):[],at=(kind:'air'|'barrel')=>p?spots.filter(o=>o.kind===kind).map(o=>breakPosition(p,o.progress)):[];
  statuePickup=placeStatue(here,{startX:m.x,endX:p?breakPosition(p,1):undefined,air:at('air'),barrel:at('barrel'),barrels:venueBarrels(venue)});
 }
 if(!statuePickup||statuePickup.collected)return;
 const r=statueRider;r.x=m.x;r.u=m.u;r.grounded=m.aerial.phase==='grounded';r.airHeight=m.aerial.height;r.inBarrel=m.barrel.inside;r.tubeTime=m.barrel.inside?m.barrel.time:0;r.superAir=!!m.aerial.superAir;
 if(!statueHit(statuePickup,r))return;
 statuePickup.collected=true;const found=findStatue(statStorage(),here);if(!found.found)return;
 hueysHeld=found.save.held;hueyCue('huey:found');hueyHud?.flash('found');
 careerTape?.announce('POSEIDON FOUND','+1 HUEY',`${hueysHeld} IN HAND · ${found.save.found.length} / ${GILGAMESH_STATUES.length} FOUND`);
}
/** A cheat code keyed in on the pause menu (secret-surfers.ts): its unlock, kept for good, and the line the menu shows. */
function onCheat(cheat:CheatCode){
 const fresh=unlockCheat(cheat,statStorage());actionAudio.runCue('sfx:cheat');
 return `${fresh?'CHEAT UNLOCKED':'ALREADY UNLOCKED'} · ${cheat.name}${cheat.surfer?' · FREE SURF › CHANGE SURFER':''}`;
}
// (His gold pips also pace his air tricks: air-trick-pace.ts.)
setAirTrickPacing(true);
// Dev (pause menu DEV · STAT POINTS): ride with none, half or every rating maxed in place of the surfer's own, to feel
// the whole range (air-trick-pace.ts, rider-upgrades.ts); remembered in this browser, never in a build.
const DEV_STAT_PRESETS={earned:null,none:0,half:3,max:6} as const;type DevStats=keyof typeof DEV_STAT_PRESETS;
const DEV_STATS_STORAGE='breakwater.devStats';
let devStats:DevStats=(()=>{if(!import.meta.env.DEV)return 'earned';try{const v=localStorage.getItem(DEV_STATS_STORAGE);return v&&v in DEV_STAT_PRESETS?v as DevStats:'earned';}catch{return 'earned';}})();
function applyRiderUpgrades(){const n=DEV_STAT_PRESETS[devStats];setRiderUpgrades(n===null?readStatPoints(statStorage(),riderId).spent:Object.fromEntries(STAT_KEYS.map(k=>[k,n])));}
function stepStatPickups(m:SurfMotion,s:WaveSettings){
 if(competitionActive||tubePractice||carvingTest||superAirDemo||hiddenReplay||!isDynamic(m))return;
 if(m.reason||m.takeoff&&m.takeoff.phase!=='riding')return;
 if(!statPickupsLaid){
  statPickupsLaid=true;const venue=s.profile?.id??'wave-pool',p=s.profile,found=new Set(readStatPoints(statStorage(),riderId).found);
  const spots=p?breakOpportunities(p):[],at=(kind:'air'|'barrel')=>p?spots.filter(o=>o.kind===kind).map(o=>breakPosition(p,o.progress)):[];
  statPickups=placeStatPickups(venue,{startX:m.x,endX:p?breakPosition(p,1):undefined,air:at('air'),barrel:at('barrel'),barrels:venueBarrels(venue)},found);
 }
 if(!statPickups.length)return;
 const r=statRider;r.x=m.x;r.u=m.u;r.grounded=m.aerial.phase==='grounded';r.airHeight=m.aerial.height;r.inBarrel=m.barrel.inside;
 for(const [i,pickup] of statPickups.entries())if(!pickup.collected&&pickupTaken(pickup,r,statPickupsView,i)){
  pickup.collected=true;const storage=statStorage();
  if(findPickup(storage,riderId,pickup.id)){statToast.show(unspent(readStatPoints(storage,riderId)));actionAudio.runCue('sfx:stat-point');}
 }
}
/** Wildlife and hazards (wildlife.ts): this wave's encounters, rolled as it is first ridden; the calls, sounds, bonuses
 * and penalties. Not in heats (the CPU surfers never meet them), practice or demos. */
const wildlifeView=createWildlifeView(waveWorld),rideCall=createRideCall(),hazardCounter=createHazardCountdown();void loadWildlifeModels();
/** The replay studio's encounters (wildlife-replay.ts): drawn from a clip's frames, in place of the live wave's. */
const replayWildlife=createWildlifeView(waveWorld);replayWildlife.group.visible=false;
/** The same hazard marked on the wave face ahead of him, at its height there (hazard-face-mark.ts). */
// Its alert as it pops up and a beep each beat (sfx:hazard-alert, sfx:hazard-beep).
const hazardFaceMark=createHazardFaceMark(waveWorld,{cue:(kind,near,urgent)=>kind==='alert'?actionAudio.hazardAlert():actionAudio.hazardBeep(faceBeep(near,urgent))});softParticles.exclude(hazardFaceMark.mesh);
// Humpbacks breaching out to sea where they pass (ambient-whales.ts: Angourie), scenery on their own clock. (Out of
// the soft-particle depth pass: there its blows and white water wrote solid squares the sea drew black.)
const ambientWhales=createAmbientWhales(waveWorld);softParticles.exclude(ambientWhales.group);
// Water thrown on the lens by a splash near the camera (lens-drops.ts: the close whale's).
const lensDrops=createLensDrops(),lensSplash=new THREE.Vector3();
/** How far off (m) a whale out to sea is still heard (its song, launch and splash, fading out to there). */
const WHALE_HEARD=260;
/** The crew (surf-crew.ts: the filming drone, the safety jet ski) and the boats in the channel (channel-boats.ts). */
const crew=createCrew(waveWorld),channelBoats=createChannelBoats(waveWorld),reefTowers=createReefTowers(waveWorld);
/** The replay studio's crew, channel boats and pickups (prop-replay.ts): drawn from a clip's frames in place of the live
 * ones, which it hides while it shows a clip (their visibility then: studioLiveProps) and puts back after. */
const replayCrew=createCrew(waveWorld),replayBoats=createChannelBoats(waveWorld),replayMarkers:Record<MarkerKind,ReturnType<typeof createComboLettersView>>={
 letters:createComboLettersView(scene,{camera}),stats:createComboLettersView(scene,{count:2,palette:'stat',name:'stat-pickups',camera}),
 ig:createComboLettersView(scene,{count:1,palette:'ig',name:'ig-boost',camera}),tape:createComboLettersView(scene,{count:1,palette:'tape',name:'secret-tape',camera})};
[replayCrew.group,replayBoats.group,...Object.values(replayMarkers).map(v=>v.group)].forEach(g=>g.visible=false);
const liveProps=[crew.group,channelBoats.group,statPickupsView.group,igBoostView.group,secretTapeView.group,statueView.group,...lettersView?[lettersView.group]:[]];
let studioLiveProps:boolean[]|undefined;
/** The props these groups show, by name, where they are in the world (to the mm): the dev readout's. */
function shownProps(groups:readonly THREE.Object3D[]){return groups.filter(g=>g.visible).flatMap(g=>g.children.filter(c=>c.visible).map(c=>({name:c.name,at:c.getWorldPosition(new THREE.Vector3()).toArray().map(n=>+n.toFixed(3))})));}
// The props heard where they are (prop-audio.ts): the drone, the safety ski, the jet ski hurdles and the boats in the channel.
const propAudio=createPropAudio(actionAudio),propAudioView:PropAudioView={dt:0,active:false,listener:camera.position,jetskis:[],kayaks:[],dinghies:[],boats:[],dolphins:[],whales:[],orcas:[]};
let encounters:Encounter[]=[],encountersRolled=false,forcedSpecies:Species|undefined;
/** Which of the whale out the back's sounds have played (its song, launch, splash). */
const whaleHeard=new WeakMap<Encounter,{sing:boolean;launch:boolean;splash:boolean}>();
/** The hurdles whose crew have called out to him already, and how near (m down the line) he is when they do. */
const callsHeard=new WeakSet<Encounter>(),CALL_WITHIN=10;
/** The hurdle whose girl called out last: her line's level follows her as she rides along (wildlife.ts RIDE_ALONG). */
let girlCaller:Encounter|undefined;
/** The girl's held her call this long (s) while the lifeguard's mid-line (0: not holding): her ski chases him the while,
 * and she calls once he's done (the user, Nov 15 2026: both in full), or lets it go after GIRL_HOLDS s. */
let girlHolds=0;const GIRL_HOLDS=5;
/** How loud a voice from `at` (world space) is at the surfer, as near as he is to it (prop-audio.ts voiceLevel): the
 * lifeguard yelling from his ski, the bikini girl calling out. */
const voiceAt=new THREE.Vector3(),voiceRider=new THREE.Vector3();
function voiceGain(at:THREE.Vector3){voiceRider.copy(surferLab.position);surferLab.root.localToWorld(voiceRider);return voiceLevel(voiceRider.distanceTo(at));}
/** Seconds to the kayakers' next yell of abuse (user, Oct 2026: "kayakers need their own yelling out abuse sfx"). */
let kayakYellIn=Infinity;
const KAYAK_YELL={first:.8,every:[2.6,3.8] as const,within:40};
/** The kayak cam (user, Oct 2026: "brief animation cutscene of them looking up and seeing the surfer air them … of them
 * getting sprayed"): a slow-motion cut to the kayakers as he goes up to air them (low in front of the boat, looking up
 * past them at him) or sprays them (down the line beside the boat, his spray coming over onto them), then straight back. */
const KAYAK_CUT={air:{scale:.35,min:.8,max:2.4},spray:{scale:.35,seconds:1.5},ease:{in:.06,out:.18}} as const;
let kayakCut:{kind:'air'|'spray';t:number;/** Seen him in the air (the air cut ends once he's down). */flown?:boolean;/** The shot's frame, set as it starts. */framed?:boolean}|undefined,kayakCutScale=1,kayakCutCamera=false;
const kayakCam={at:new THREE.Vector3(),normal:new THREE.Vector3(),rider:new THREE.Vector3(),along:new THREE.Vector3(),shore:new THREE.Vector3()};
function startKayakCut(kind:'air'|'spray'){
 kayakCut={kind,t:0};
 // His spray thrown at them for the rest of the move (surfer-lab.ts sprayTarget follows the boat: kayakCam.at).
 if(kind==='spray'&&wildlifeView.kayakAnchor(kayakCam.at,kayakCam.normal))surferLab.sprayTarget=kayakCam.at;
}
function endKayakCut(){kayakCut=undefined;surferLab.sprayTarget=undefined;}
/** Each real frame: the cut's clock (in real seconds, so slow motion doesn't stretch it) and its slow motion. */
function stepKayakCut(dt:number){
 const m=surfMotion,c=kayakCut;
 if(c&&!paused){
  c.t+=dt;const air=KAYAK_CUT.air,landed=!!m&&isDynamic(m)&&m.aerial.phase==='grounded';c.flown||=!landed;
  if(!m||m.reason||(c.kind==='spray'?c.t>=KAYAK_CUT.spray.seconds:c.t>=air.max||c.t>=air.min&&c.flown&&landed))endKayakCut();
 }
 const want=kayakCut?KAYAK_CUT[kayakCut.kind].scale:1;
 kayakCutScale+=(want-kayakCutScale)*(1-Math.exp(-dt/(kayakCut?KAYAK_CUT.ease.in:KAYAK_CUT.ease.out)));
 if(!kayakCut&&kayakCutScale>.999)kayakCutScale=1;
}
/** Each real frame: the extreme trick cam's crash zoom toward the middle of the move under way (trick-cam.ts), or
 * straight out (and real time) on any other view, under the water with the hold-down or paused (held). */
function stepTrickCam(dt:number){
 const m=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined,w=surferLab.wipeout;
 if(cameraControl.value!==TRICK_CAM_VIEW||!m||devFreeCam||flyAround.active||rideFinish.active||waveCloseout.active||holdDown.active){trickCam.reset();return;}
 if(paused)return;
 const at=trickCamFocus({tailFlair:m.tailFlair,aerial:m.aerial,wipeout:surferLab.enabled?{active:w.active,finished:w.finished,elapsed:w.elapsed,impactAge:w.impactAge}:undefined});
 trickCam.step(!!at?.focus,dt,at?.kind,!!at?.down);
}
function filmKayakers(){
 const c=kayakCut!,{at,rider,along,shore}=kayakCam;
 rider.set(surferLab.position.x*handedness,surferLab.position.y,surferLab.position.z);
 // The frame (down the line, toward the beach) is set as the shot starts, so it holds as he goes over them.
 if(!c.framed){c.framed=true;along.y=0;along.normalize();shore.y=0;shore.normalize();}
 camera.clearViewOffset();camera.up.set(0,1,0);
 if(c.kind==='air'){
  // Low on the beach side of the boat, a little down the line: the kayakers in the foreground, him going over above.
  camera.position.copy(at).addScaledVector(shore,5.5).addScaledVector(along,3.5);camera.position.y+=.3;
  orbit.target.copy(at).setY(at.y+.8).lerp(rider,.45);camera.fov=70;
 }else{
  // Down the line beside the boat, up and out in front of the face: his spray coming over onto them.
  camera.position.copy(at).addScaledVector(along,6).addScaledVector(shore,2.5);camera.position.y+=2.6;
  orbit.target.copy(at).lerp(rider,.35);orbit.target.y+=.7;camera.fov=55;
 }
 camera.updateProjectionMatrix();camera.lookAt(orbit.target);
 cameraReadout.textContent=c.kind==='air'?'Kayak cam · looking up':'Kayak cam · soaked';cameraReadout.dataset.preset='kayak-cam';
}
const wildRider:WildlifeRider={x:0,u:0,grounded:true,riding:false},wildBoard={length:1.8,width:.5};
const WILDLIFE_CALLS:Readonly<Record<Species,{warn:readonly [string,string,WildlifeSound];bonus?:string;spray?:string;hit?:readonly [string,string,WildlifeSound]}>>={
 dolphins:{warn:['DOLPHINS!','RIDE ALONGSIDE THEM','sfx:dolphins'],bonus:'RODE WITH THE DOLPHINS'},
 turtle:{warn:['TURTLE','COME OFF THE BOTTOM BY IT','sfx:turtle'],bonus:'SAID HI TO THE TURTLE'},
 whale:{warn:['WHALE OUT THE BACK','STAY ON YOUR WAVE','sfx:whale'],bonus:'WHALE BREACH'},
 orca:{warn:['ORCAS OUT THE BACK','STAY ON YOUR WAVE','sfx:orca'],bonus:'ORCA BREACH'},
 shark:{warn:['SHARK!','FIN LOW ON THE FACE · GO HIGH OR AIR IT','sfx:shark-warning'],hit:['SHARK!','BAILED TO GET CLEAR','sfx:shark-bail']},
 jellyfish:{warn:['BLUEBOTTLES','KEEP YOUR BOTTOM TURN OFF THEM','sfx:bluebottles'],hit:['STUNG!','BLUEBOTTLES IN THE TROUGH','sfx:jellyfish-sting']},
 jetski:{warn:['JET SKI!','AIR IT OR SPRAY IT','sfx:jetski'],bonus:'HURDLED THE JET SKI',spray:'SPRAYED · JET SKI SUNK',hit:['JET SKI!','RAN INTO IT','sfx:obstacle-hit']},
 kayak:{warn:['KAYAKERS ON THE LIP','AIR THEM OR SPRAY THEM','sfx:kayaker-angry'],bonus:'AIRED THE KAYAKERS',spray:'SPRAYED · KAYAKERS SUNK',hit:['KAYAKERS!','RAN THEM DOWN','sfx:kayak-hit']},
 kook:{warn:['KOOK!','RIDING THE SHOULDER · AIR OVER THEM','sfx:kook'],bonus:'AIRED THE KOOK',spray:'SPRAYED · KOOK WIPED OUT',hit:['KOOK!','RAN THEM OVER','sfx:obstacle-hit']},
 loneski:{warn:['JET SKI ON THE LIP','AIR IT OR SPRAY IT','sfx:jetski'],bonus:'HURDLED THE JET SKI',spray:'SPRAYED · JET SKI SUNK',hit:['JET SKI!','RAN INTO IT','sfx:obstacle-hit']},
 dinghy:{warn:['DINGHY','HIGH ON THE FACE · AIR IT OR SPRAY IT','sfx:dinghy'],bonus:'HURDLED THE DINGHY',spray:'SPRAYED · DINGHY SUNK',hit:['DINGHY!','RAN INTO IT','sfx:obstacle-hit']},
};
function stepWildlife(m:SurfMotion,s:WaveSettings,dt:number,t:number){
 if(competitionActive||tubePractice||carvingTest||superAirDemo||hiddenReplay||!isDynamic(m))return;
 const riding=!m.reason&&(!m.takeoff||m.takeoff.phase==='riding');
 if(!encountersRolled){
  if(!riding)return;
  encountersRolled=true;const p=s.profile;
  encounters=rollEncounters(p?.id??'wave-pool',m.x,wotd?seededRandom(wotd.seed):Math.random,p?breakPosition(p,1):Infinity,forcedSpecies);forcedSpecies=undefined;kayakYellIn=Infinity;endKayakCut();
 }
 if(!encounters.length)return;
 const r=wildRider;r.x=m.x;r.u=m.u;r.grounded=m.aerial.phase==='grounded';r.riding=riding;r.airHeight=m.aerial.height;
 // His board as it lies, and the face's metres a unit of u where he is: a hurdle is hit only where the board touches it.
 const hi=sampleTravellingWave(m.x,m.u+.01,t,s),lo=sampleTravellingWave(m.x,m.u-.01,t,s);
 r.heading=m.heading;r.board=wildBoard;wildBoard.length=boardLength(settings.equipment)*.0254;r.metresPerU=Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/.02;
 // A move throwing spray (a lip move, a cutback, a □ + △ turn) sinks a hurdle it lands on (HURDLE_SPRAY); not a floater.
 const f=m.tailFlair;r.lipMove=tailFlairActive(f)&&isLipBlast(f.mode)&&f.mode!=='floater';
 for(const {type,encounter:e} of stepEncounters(encounters,r,dt)){
  const call=WILDLIFE_CALLS[e.species];
  if(e.species==='kayak'&&type!=='warn'){actionAudio.kayakerAbuse();kayakYellIn=Infinity;}
  if(type==='warn'){rideCall.show(call.warn[0],call.warn[1],isHazard(e.species)?'hazard':isObstacle(e.species)?'rule':'friend');actionAudio.wildlifeCue(call.warn[2]);if(e.species==='kayak')kayakYellIn=KAYAK_YELL.first;}
  else if(type==='bonus'){
   const w=WILDLIFE[e.species as 'dolphins'|'turtle'|'whale'|'orca'|'jetski'|'kayak'|'dinghy'|'loneski'|'kook'],points=isObstacle(e.species)?HURDLE_AIR_BONUS:Math.round(runReference(s.profile?.id??'wave-pool')*w.points/50)*50;
   surfScoring.awardWaveBonus(points);showFlow(flowmeter.wildlife(e.species.toUpperCase(),w.flow));
   if(isObstacle(e.species))stackBonus.feat(hurdleFeat(e.species,e.x),m.age);
   rideCall.show(call.bonus??'WILDLIFE',`+${points.toLocaleString('en-US')}`,'friend');
   if(e.species==='kayak')actionAudio.wildlifeCue('sfx:kayak-air','sfx:hurdle');else actionAudio.wildlifeCue(isObstacle(e.species)?'sfx:hurdle':'sfx:wildlife-bonus');
  }else if(type==='spray'){
   ringAtMember(e.species,'spray');
   const points=HURDLE_SPRAY.bonus,kayak=e.species==='kayak';
   surfScoring.awardWaveBonus(points);showFlow(flowmeter.wildlife(kayak?'KAYAKERS SUNK':e.species==='jetski'||e.species==='loneski'?'JET SKI SUNK':e.species==='kook'?'KOOK WIPED OUT':'DINGHY SUNK',HURDLE_SPRAY.flow));stackBonus.feat(sprayFeat(e.species,e.x),m.age);
   rideCall.show(call.spray??'SPRAYED',`+${points.toLocaleString('en-US')}`,'friend');actionAudio.wildlifeCue(kayak?'sfx:kayak-spray':'sfx:hurdle');
   if(kayak)startKayakCut('spray');
  }else if(call.hit){
   rideCall.show(call.hit[0],call.hit[1],'hazard');actionAudio.wildlifeCue(call.hit[2],e.species==='kayak'?'sfx:obstacle-hit':undefined);
   // A shark: bail to get clear (the wipeout and its demerit); a hurdle hit, the same. Bluebottles: a sting, the meter's hazard demerit.
   if(e.species==='shark')m.reason='Shark! Bailed to get clear of it.';
   else if(isObstacle(e.species))m.reason=`Ran into the ${e.species==='kayak'?'kayakers':e.species==='jetski'||e.species==='loneski'?'jet ski':e.species==='kook'?'kook':'dinghy'}.`;
   else showFlow(flowmeter.hazard('STUNG'));
  }
 }
 // The whale out the back (the user, Oct 24 2026: whale SFX): its song WHALE_CYCLE.sing s before it bursts up through
 // the surface (as he's coming at it, at his speed now), the launch, and its splash back down; each once.
 for(const e of encounters){if(e.species!=='whale')continue;
  const w=WILDLIFE.whale,heard=whaleHeard.get(e)??{sing:false,launch:false,splash:false};whaleHeard.set(e,heard);
  if(!heard.sing&&e.breach<0&&(e.x-r.x-w.breachAt)/Math.max(4,m.speed)+w.seconds*.115<=WHALE_CYCLE.sing){heard.sing=true;actionAudio.whaleCue('sfx:whale-sing');}
  if(!heard.launch&&e.breach>=w.seconds*.115){heard.launch=true;actionAudio.whaleCue('sfx:whale-launch');}
  if(!heard.splash&&e.breach>=w.seconds*.885){heard.splash=true;actionAudio.whaleCue('sfx:whale-splash');}
 }
 // Whoever's aboard a hurdle and calls out (the bikini girl, on the loose jet ski or in the dinghy: the user, Oct 24
 // 2026) does so as he comes past her, once, and only in the looks she's in (wildlife-view.ts calls).
 for(const e of encounters){if(callsHeard.has(e)||!r.riding||Math.abs(e.x-r.x)>CALL_WITHIN)continue;
  const call=wildlifeView.calls(e);if(call==='sfx:bikini-girl-call'){callsHeard.add(e);if(wildlifeView.callerAt(e,voiceAt)){girlCaller=e;rideAlong(e);if(actionAudio.crewTalking('lifeguard'))girlHolds=1e-6;else{girlHolds=0;actionAudio.bikiniGirlCall(voiceGain(voiceAt));}}}}
 // A breaching whale or orca rings the water as it bursts out, and again as it falls back in (impact-rings.ts).
 for(const e of encounters)if((e.species==='whale'||e.species==='orca')&&e.breach>=0){
  const rung=ringBreaches.get(e)??0,back=WILDLIFE[e.species].peak+.8;
  if(rung<1){ringBreaches.set(e,1);ringAtMember(e.species,'breach',e.species==='whale'?1:.6);}
  else if(rung<2&&e.breach>=back){ringBreaches.set(e,2);ringAtMember(e.species,'breach',e.species==='whale'?1:.6);}
 }
 // Going up to air the kayakers: the kayak cam (in the air by them, at or above their lip).
 const ahead=encounters.find(e=>e.species==='kayak'&&e.warned&&!e.done);
 if(ahead&&!kayakCut&&riding&&!r.grounded&&ahead.x-m.x>-1&&ahead.x-m.x<9&&m.u>ahead.u-.12)startKayakCut('air');
 // The kayakers keep yelling while he's close and they're still in his way.
 const kayak=kayakYellIn<Infinity?encounters.find(e=>e.species==='kayak'&&!e.done):undefined;
 if(kayak&&Math.abs(kayak.x-m.x)<KAYAK_YELL.within&&(kayakYellIn-=dt)<=0){actionAudio.kayakerAbuse();kayakYellIn=KAYAK_YELL.every[0]+Math.random()*(KAYAK_YELL.every[1]-KAYAK_YELL.every[0]);}
}
/** A beach park's gaps (park-gaps.ts): each obstacle's own move made on it, named in gold with its points, its fill and
 * its place in the line; NEW GAP the first time it's found at the break. */
const parkGaps=createParkGaps(),parkRider:ParkRider={x:0,grounded:true,inBarrel:false,riding:false},parkFlair={id:0,mode:''};let parkGapsBegun=false;
const parkGapStore=(()=>{try{return localStorage;}catch{return undefined;}})();
function stepParkGaps(m:SurfMotion,s:WaveSettings,dt:number,scored:readonly TrickScore[]){
 if(competitionActive||tubePractice||carvingTest||superAirDemo||hiddenReplay||!isDynamic(m))return;
 const riding=!m.reason&&(!m.takeoff||m.takeoff.phase==='riding');
 if(!parkGapsBegun){if(!riding)return;parkGapsBegun=true;parkGaps.begin(parkSpots(s));}
 if(!parkGaps.spots.length)return;
 const r=parkRider,f=m.tailFlair;r.x=m.x;r.grounded=m.aerial.phase==='grounded';r.inBarrel=m.barrel.inside;r.riding=riding;
 if(tailFlairActive(f)&&f.mode){parkFlair.id=f.id;parkFlair.mode=f.mode;r.flair=parkFlair;}else r.flair=undefined;
 const id=s.profile?.id??'duranbah';
 for(const e of parkGaps.step(r,scored,dt)){
  const g=PARK_GAPS[e.gap],points=Math.round(runReference(id)*g.points*e.multiplier/50)*50,book=recordGap(parkGapStore,id,e.gap);
  surfScoring.awardWaveBonus(points);showFlow(flowmeter.bonus(g.name,g.flow*e.multiplier));stackBonus.feat(gapFeat(e.gap,g.name),m.age);
  rideCall.show(e.chain>1?`${g.name} ×${e.chain}`:g.name,`+${points.toLocaleString('en-US')}${book.fresh?` · NEW GAP ${book.found}/${book.total}`:e.chain>1?' · PARK LINE':''}`,'gap');
  actionAudio.runCue(book.fresh?'sfx:park-new-gap':'sfx:park-gap');
 }
}
/** Stacked bonuses (stack-bonus.ts), once a simulation step after the scoring and the things done on the way: an air
 * over a section down the line marks it, the step's settled moves go in, and a call climbing to a tier is paid into the
 * wave's points (every mode the scoring runs in; with the scores off it is paid but nothing shows or sounds). */
function stepStack(m:SurfMotion,s:WaveSettings,scored:readonly TrickScore[]){
 if(carvingTest||superAirDemo||hiddenReplay||!isDynamic(m))return;
 const flying=m.aerial.phase==='launch'||m.aerial.phase==='flight';
 if(flying){const at=airSectionAt(m,s);if(at!==undefined)stackBonus.feat(sectionFeat(at),m.age);}
 const busy=isAirborne(m.aerial)||m.barrel.inside||tailFlairActive(m.tailFlair)||surfScoring.awaitingRideOut;
 const call=stackBonus.step(m.age,scored,busy,!!m.reason||m.aerial.phase==='wipeout');
 if(call)awardStack(call);
}
/** In the air off or over a section: one down the line pitching under him (line-sections.ts; the launch's own test,
 * surf-aerial.ts, looks 8 m ahead), or the break's air section (break-cues.ts, the M letter's). Its place, or undefined. */
function airSectionAt(m:DynamicRide,s:WaveSettings){
 const peel=waveLifecycle(surfStartTime+m.age,s).peelTime;
 if(!s.secret)for(const o of waveLineSections(s)){const [a,b]=shoalExtent(o.shoal);if(m.x>a-8&&m.x<b&&peel>o.onset-1.5)return o.peak;}
 const p=s.profile;if(!p)return undefined;
 for(const o of breakOpportunities(p))if(o.kind==='air'){const x=breakPosition(p,o.progress);if(Math.abs(m.x-x)<10)return x;}
 return undefined;
}
function awardStack(call:StackCall){
 surfScoring.awardWaveBonus(call.points);if(call.tier==='crazy')earnBarrelRocket('crazy-stack');
 if(stackWaitsForReplay()){heldStack=holdStackCall(heldStack,call);return;}
 showStack(call);
}
function showStack(call:StackCall){
 if(document.body.classList.contains('scores-off'))return;
 stackHud.show(call);actionAudio.runCue(call.sound);padHaptics.pulse(call.tier);
}
function stopRide(){settleAsyncWave();impactRings.clear();endKayakCut();resetSuperAirReplay();flowmeter.reset();flowHud.reset();setPerfectWindowScale(1);resetWaveCloseout();inspectAirLens=false;inspectSuperLanding=false;inspectSuperMotion=undefined;heatVersus.cancel();playerSelect.cancel();competitionActive=false;judgedRide=undefined;if(isFreeSurf)freeSurfStarted=false;secretInspect=false;clearRideFinish();superAirApproachCue.reset();mermaidRewards.reset();hiddenPath.reset();hiddenReplay=false;breakComplete=false;superAirDemo=false;surfScoring.reset();stackBonus.reset();stackHud.reset();heldStack=undefined;landingImpact.reset();carveTime.reset();rideAudio.reset();actionAudio.reset();praiseAudio.reset();wipeoutSounds.forEach(s=>s.reset());barrelSounds.forEach(s=>s.reset());dropoffCueActive=false;highSpinCueActive=false;handledHighSpinScoreId=-1;dropoffAudio.reset();highSpinAudio.reset();continueGameOverAudio.stop();surferLab.resetAnimation();surfMotion=undefined;bodyMotion=createBodyMotion();liveSurfMotion=createLiveSurfMotion();grabRail=-1;carvingTest=false;surfClock.reset();rideKeys.clear();paddlePointer=popupPointer=false;followReady=false;document.getElementById('ride-readout')!.textContent='Contact mode · start a ride to continue.';}
function startRide(test=false,checkpoint=0,withEntry=false,grabDemo=false,drawnOut=false){
 activeControlPlan=test?'classic':selectedControlPlan;Object.assign(flowPump,createFlowPump());
 padPanel.querySelector('small')!.textContent=activeControlPlan==='flow'?FLOW_GUIDE:classicPadGuide;rideHint.textContent=activeControlPlan==='flow'?FLOW_GUIDE:classicRideHint;slowMoControl.hidden=activeControlPlan==='flow';
 if(activeControlPlan==='flow')(document.getElementById('surfer-controller') as HTMLSelectElement).value='dynamic';
 // Restarting an unfinished async attempt records a zero before the next set.
 settleAsyncWave();
 studio?.resetRecording();studioPose=undefined;studioFits=new WeakMap();lastComboHighlight=0;lastFailHighlight='';
 if(competitionActive&&heat.priority&&surfMotion?.takeoff?.phase==='riding')releasePriority(heat.priority,'player',heat.elapsed);
 if(sessionDesk?.heat?.status==='open'&&Date.now()<Date.parse(sessionDesk.heat.closesAt)&&withEntry&&!test){const own=sessionDesk.heat.standings.find(row=>row.player.id===sessionDesk!.playerId);asyncWaveNumber=Math.max(0,...(own?.waves.map(w=>w.waveNumber)??[]),...communityOutbox.items.filter(i=>i.kind==='heat'&&i.heatId===sessionDesk?.heat?.id).map(i=>i.kind==='heat'?i.payload.waveNumber:0),asyncWaveNumber)+1;}
 settings.conditions=normalizeSessionConditions({...sessionSetup.conditions,waveIndex:sessionDesk?.heat?Math.max(0,asyncWaveNumber-1):sessionWaveIndex++});settings.equipment=sessionSetup.board;settings.playstyle=sessionSetup.style;
 // Today's conditions (daily-forecast.ts): each wave takes the tide at its takeoff; the Wave of the Day its day's, held.
 {const today=todaysForecast();if(today){settings.conditions=wotd?wotd.conditions:forecastConditions(today,tideAt(today.breakId).level,settings.conditions.waveIndex);if(!forecastShown){forecastShown=true;showForecast(today);paddleNote=undefined;}}setForecastWind(today);}
 // The last wave's judges' note, bottom centre as he paddles back out (Free Surf has no score board to carry it).
 if(paddleNote&&cornerLogo&&judgesNotes&&freeSurfScores)cornerLogo.setConditions(["JUDGES' NOTE",paddleNote.toUpperCase()],9);paddleNote=undefined;
 Object.assign(settings,resolveSessionWaveSettings(settings));
 // Each wave rolls its own racing / fat sections (demo rides stay authored-only).
 // A fresh wave on every takeoff (user): truly random in free surf and the
 // career; an async heat keeps the shared wave N so every player surfs the
 // same one. Kept on the ride's settings so a replay rebuilds the same wave.
 if(settings.profile){
  const variant=rideWaveVariant({test,shared:!!sessionDesk?.heat||!!wotd,waveIndex:settings.conditions?.waveIndex,seed:settings.conditions?.seed});
  settings.waveVariant=variant;setBreakVariant(settings.profile,variant);
 }
 surferLab.wipeout.setAutoSurface(!(sessionSetup.breathing||ladderBreathing));surferLab.setKit(npcPreview?.kit.tee??SURFER_KIT.color,npcPreview?.kit.board??SURFER_KIT.board);

 tubeRunId=crypto.randomUUID();rideLogPending=!!ladderVenue&&!test;if(sessionDesk?.heat?.status==='open'&&Date.now()<Date.parse(sessionDesk.heat.closesAt)&&withEntry&&!test&&asyncWaveNumber<=10){const h=sessionDesk.heat;try{communityOutbox.beginAttempt({id:tubeRunId,kind:'heat',heatId:h.id,payload:{submissionId:tubeRunId,conditionsId:h.conditionsId,waveNumber:asyncWaveNumber,score:0,tubeSeconds:0}});}catch(e){sessionNotice(String(e));}}tubeExitHandled=0;tubePractice=!withEntry||test||checkpoint>0;tubeDisciplineHud.reset();
 // The flow meter carries from wave to wave through a session (stopRide starts the next one COLD); practice starts cold.
 if(test||checkpoint>0)flowmeter.reset();else flowmeter.nextWave();
 flowTookOff=false;flowSectionX=NaN;
 flowHud.reset(flowmeter.points);
 resetSuperAirReplay();resetWaveCloseout();inspectAirLens=false;inspectSuperLanding=false;inspectSuperMotion=undefined;
 heatVersus.cancel();playerSelect.cancel();
 competitionActive=false;judgedRide=undefined;if(isFreeSurf)freeSurfStarted=true;
 secretInspect=false;clearRideFinish();
 superAirApproachCue.reset();sectionCaller.reset();sectionCue.reset();
 mermaidRewards.reset();
 hiddenPath.reset();hiddenReplay=false;waveFork.reset();
 breakComplete=false;superAirDemo=false;
 const profile=settings.profile;
 if(profile?.id==='cloudbreak'&&profile.start<0&&settings.height<SECOND_REEF_HEIGHT){settings.profile=createBreakProfile(profile.id,profile.seed,profile.length,0);syncBreakControls();saveBreakUrl();}
 // The last wave's points into the 2-minute run before the scorer starts the next one: a wave of this run only (RUN IT
 // AGAIN used to bank the last run's horn wave into the new run).
 if(timedRun&&!timedRun.finished&&runRideBegun)timedRun.bankWave(surfScoring.total);
 runRideBegun=!!timedRun&&!timedRun.finished;
 nominator?.newWave();nominatorSeen.clear();
 comboLetters.clear();runLettersLaid=false;runWipedFor=0;
 statPickups=[];statPickupsLaid=false;applyRiderUpgrades();igBoost=undefined;igBoostLaid=false;secretTape=undefined;secretTapeLaid=false;statuePickup=undefined;statueLaid=false;hueyOnWave=false;
 encounters=[];encountersRolled=false;girlHolds=0;parkGaps.clear();parkGapsBegun=false;stackBonus.reset();stackHud.reset();heldStack=undefined;
 // The safety ski starts this wave out the back, not racing over past him from where the last one left it; and this
 // wave's heckle from its lifeguard is rolled (surf-crew.ts CREW.heckle: Snapper's more).
 crew.reset(settings.profile?.id);
 surfScoring.reset();comboHud.setRepeats(undefined);landingImpact.reset();highScoreWatch.reset(scoringRecords.best.highestWave);broadcastDirector.reset();beachSpotHeld=beachSpotSearchedAt=filmerStand=undefined;filmerLooked=-Infinity;
 carveTime.reset();scriptedCircleHeld=false;
 rideAudio.reset();actionAudio.reset(true);if(!swappingCloseout)praiseAudio.reset();wipeoutSounds.forEach(s=>s.reset());barrelSounds.forEach(s=>s.reset());highSpinCueActive=false;handledHighSpinScoreId=-1;highSpinAudio.reset();continueGameOverAudio.stop();if(!withEntry){dropoffCueActive=false;dropoffAudio.reset();}surferLab.resetAnimation(false);
 boostPreview=0;
 Object.assign(boost,createBoostState());
 padSteering=false;
 time=settings.profile?40/(settings.waveSpeed/3.6)+29/settings.speed:Math.min(45,40/(settings.waveSpeed/3.6)+29/settings.speed);
 const pickedZone=withEntry&&settings.profile?entryZone(settings.profile,selectedEntryZoneId):undefined;
 const entrySelection=pickedZone&&{...pickedZone,x:pickedZone.x+takeoffSpotShift(settings)};
 // Align the advancing peel with the intended takeoff section. The shared
 // paddle start places the rider upstream so the approach does not use it up.
 if(entrySelection&&settings.profile)time+=breakPeelTime(settings.profile,entrySelection.x-entryPeelLead(settings),settings.speed)+entryPeelDelay(settings);
 const dynamic=(document.getElementById('surfer-controller') as HTMLSelectElement).value==='dynamic';
 lineDemo=test&&dynamic&&surferLab.visual==='authored'?createSurfLineDemo(grabDemo?'grab':drawnOut?'extended':'power'):undefined;
 // Inspect the loaded apex, not the later rail release that hid the body bend.
 if(dynamic&&checkpoint>0)checkpoint=checkpoint===2.4?1.25:checkpoint===5.4?3.0:2;
 bodyMotion=createBodyMotion();liveSurfMotion=createLiveSurfMotion();grabRail=-1;
 const entryClock=time;
 rideFloaterSkill=floaterSkill(riderProfile(riderId).stats,getBoardHandling(settings.equipment,settings.height));surferLab.setSurfer(riderId);if(npcPreview)surferLab.setLook(npcPreview.look);
 surfStartTime=entryClock;surfSettings=JSON.stringify(settings);carvingTest=test;surfMotion=dynamic?(surferLab.visual==='authored'?startV4Ride(entryClock,settings):startDynamicRide(entryClock,settings)):test?startCarvingTest(entryClock,settings):startSurf(entryClock,settings);surfClock.reset();rideKeys.clear();paddlePointer=popupPointer=false;followReady=false;
 if(withEntry&&isDynamic(surfMotion)){
  time=surfStartTime=startPaddleEntry(surfMotion,entryClock,settings,entrySelection);
 }
 else if(dynamic){time=surfStartTime=barrelEntryTime(time,settings);}
 // Blowouts come at random; the Wave of the Day's are its own, the same on every try.
 if(isDynamic(surfMotion)){surfMotion.barrel.seed=wotd?wotd.seed:barrelRideSeed++;surfMotion.blowout.rng=wotd?(wotd.seed^0x5bd1e995)>>>0||1:(Math.random()*4294967296)>>>0||1;}
 surferLab.enabled=true;
 for(let i=0;i<Math.round(checkpoint/SURF_STEP)&&!surfMotion.reason;i++){
  stepSurf(surfMotion,carvingTestRail(surfMotion.age),SURF_STEP,surfStartTime+surfMotion.age,settings);
  // Inspection must advance the pose envelopes as well as the board solver;
  // otherwise a held-turn checkpoint shows only the first frame of its lean.
  surferLab.animateBody(surfMotion,bodyMotion,grabRail);
 }
 time=surfStartTime+surfMotion.age;
 (document.getElementById('surfer-enabled') as HTMLInputElement).checked=true;
 (document.getElementById('surfer-probes') as HTMLInputElement).checked=false;
 (document.getElementById('surfer-rail') as HTMLInputElement).value='0';
 if(checkpoint>0){if(!paused)togglePause();}else if(paused)togglePause();updateWave();focusSurfer();
 (document.activeElement as HTMLElement)?.blur();
}
function startFreeSurfRide(){
 if(!isFreeSurf)return;
 // A tour stage out of waves: the continue screen instead of another wave (hueys.ts).
 if(hueyGate())return;
 // A 2-minute run: no new wave while its results are up, the run's end instead of one after the horn.
 if(runHud?.resultsOpen)return;
 if(timedRun?.over&&!timedRun.finished){endTimedRun();return;}
 if(timedRunMode&&!timedRun)beginTimedRun();
 // The Nominator: no new wave while its results are up, its results instead once you are out.
 if(nominatorHud?.resultsOpen)return;
 if(nominator?.finished){endNominator();return;}
 if(nominatorMode&&!nominator)beginNominator();
 (document.getElementById('surfer-model') as HTMLSelectElement).value='authored';surferLab.visual='authored';bodyControls.hidden=true;
 freeSurfStarted=true;startRide(false,0,true);
}
document.getElementById('surfer-ride')!.addEventListener('click',()=>startCompetitionRide());
const careerLinks=document.createElement('nav');careerLinks.style.cssText='display:flex;flex-wrap:wrap;gap:16px;margin:14px 0';careerLinks.innerHTML='<a href="/results/event/" target="_blank" rel="noopener">Event draw ↗</a><a href="/results/" target="_blank" rel="noopener">Season standings ↗</a><span id="career-save-status" role="status"></span>';rideControls.append(careerLinks);
const heatControls=document.createElement('details');heatControls.innerHTML='<summary>Competition heat · 3 minutes</summary><p>HEAD-TO-HEAD · 2 SURFERS</p><small>Best two waves count. Five judges score each wave; the highest and lowest are dropped. At the horn, finish the wave you have already caught; judges appear when it ends or you wipe out. No new wave starts after the horn. Pausing stops the heat clock.</small><button id="heat-new">Start new three-minute heat</button>';rideControls.append(heatControls);
heatControls.querySelector('button')!.onclick=()=>chooseCompetitionSurfer(true);
const finishPreview=document.createElement('button');finishPreview.id='finish-preview';finishPreview.textContent='Preview ride finish · beach / island';compareControls.append(finishPreview);
const finishInvite=new URLSearchParams(location.search).get('finish')==='1'&&hasBreakFinale(settings.profile?.id)?document.createElement('div'):null;
if(finishInvite){finishInvite.id='finish-invite';finishInvite.innerHTML='<p>Preview this break’s judging cutscene.</p><button>Play finish preview</button>';document.body.append(finishInvite);finishInvite.querySelector('button')!.onclick=()=>finishPreview.click();}
finishPreview.addEventListener('click',()=>{if(!settings.profile||!hasBreakFinale(settings.profile.id)||!surferLab.animationReady)return;finishInvite?.remove();startRide();if(!surfMotion)return;surfMotion.x=breakPosition(settings.profile,1);surfMotion.u=.18;surfMotion.heading=0;time=40/(settings.waveSpeed/3.6)+29/settings.speed+breakPeelTime(settings.profile,surfMotion.x-12,settings.speed);surfStartTime=time-surfMotion.age;updateWave();updateSurfer();beginRideFinish(true);});
const closeoutPreview=document.createElement('button');closeoutPreview.id='closeout-preview';closeoutPreview.textContent='Preview wave closeout → next wave';compareControls.append(closeoutPreview);
closeoutPreview.onclick=()=>{
 if(!settings.profile||!surferLab.animationReady)return;
 startRide();if(!surfMotion)return;
 surfMotion.x=breakPosition(settings.profile,1);surfMotion.u=.18;surfMotion.heading=0;
 time=40/(settings.waveSpeed/3.6)+29/settings.speed+breakPeelTime(settings.profile,surfMotion.x-12,settings.speed);surfStartTime=time-surfMotion.age;
 updateWave();updateSurfer();focusSurfer();beginWaveCloseout();
};
const closeoutInspect=document.createElement('button');closeoutInspect.textContent='Inspect whitewater · 3 seconds';compareControls.append(closeoutInspect);
closeoutInspect.onclick=()=>{closeoutPreview.click();inspectCloseoutAt=3;};
const entryInspect=document.createElement('button');entryInspect.textContent='Inspect next wave · after fade';compareControls.append(entryInspect);
entryInspect.onclick=()=>{closeoutPreview.click();inspectNextEntry=true;};
if(routeQuery.get('inspectCloseout')==='1'){
 const replay=document.createElement('aside');replay.id='closeout-inspector';
 replay.style.cssText='position:fixed;top:8px;right:8px;z-index:10000;display:flex;gap:6px;background:#071926;padding:8px';
 for(const [label,action] of [ ['Run closeout',()=>closeoutPreview.click()],['Wipeout → next wave',()=>wipeoutPreview.click()],['Whitewater 3s',()=>closeoutInspect.click()],['Next wave',()=>entryInspect.click()],['Resume',()=>{if(paused)togglePause();}] ] as const){
  const b=document.createElement('button');b.textContent=label;b.onclick=action;replay.append(b);
 }
 const status=document.createElement('output');status.id='closeout-inspector-status';replay.append(status);document.body.append(replay);
}
const heatCloseoutInspect=document.createElement('button');heatCloseoutInspect.textContent='Preview heat horn during closeout';compareControls.append(heatCloseoutInspect);
heatCloseoutInspect.disabled=isFreeSurf||!!careerEventId;
heatCloseoutInspect.onclick=()=>{
 if(isFreeSurf||careerEventId||!settings.profile)return;
 closeoutPreview.click();if(!waveCloseout.active)return;
 heat=newSurfHeat(settings.profile.id,1,42,readSelectedSurfer());advanceSurfHeat(heat,176);
 competitionActive=true;competitionWaveId=crypto.randomUUID();judgedRide=undefined;
 const result=submitCompetitionWave();previousWaveHud.show(heat.entrants[0].name,result.judging.score);
};
const wipeoutPreview=document.createElement('button');wipeoutPreview.id='surfer-wipeout-preview';wipeoutPreview.textContent='Preview wipeout';compareControls.append(wipeoutPreview);
wipeoutPreview.addEventListener('click',()=>{
 if(!surferLab.animationReady)return;
 (document.getElementById('surfer-model') as HTMLSelectElement).value='authored';surferLab.visual='authored';
 startRide();if(surfMotion)surfMotion.reason='Lost balance';updateSurfer();
});

const barrelPractice=document.createElement('button');barrelPractice.id='surfer-barrel-practice';barrelPractice.textContent='Barrel practice · approach the pocket';rideControls.append(barrelPractice);
barrelPractice.addEventListener('click',()=>{
 (document.getElementById('surfer-controller') as HTMLSelectElement).value='dynamic';startRide();tubePractice=true;
 if(surfMotion&&isDynamic(surfMotion)){
  surfMotion.x=peelPosition(waveLifecycle(time,settings).peelTime,settings)+2;
  surfMotion.barrel.distance=-2;
  surfMotion.u=.189;surfMotion.heading=surfMotion.course=0;surfMotion.speed=Math.max(4,settings.speed+1);
  surfMotion.velocityAlong=surfMotion.speed;surfMotion.velocityAcross=0;
 }
 updateSurfer();focusSurfer();
});
const tubeInspection=document.createElement('details');tubeInspection.id='tube-inspection';
tubeInspection.innerHTML='<summary>Tube discipline inspection</summary><small>Paused practice using the normal ride solver. Records and ability unlocks are disabled.</small><button type="button" id="tube-inspect-start">Inspect tube · pause at pocket</button><button type="button" id="tube-stall-start">Inspect tail stall · normal start</button><button type="button" id="tube-line-test">Test paddle → stall → hold</button><output id="tube-line-result" aria-live="polite"></output><label>Tube input<select id="tube-inspect-input"><option value="coast">Coast</option><option value="drive">Up · drive toward exit</option><option value="stall">Down · tail stall / deeper</option></select></label><label><input type="checkbox" id="tube-inspect-tuck"> Hold tuck / Cross</label><button type="button" id="tube-inspect-step">Advance tube input · 0.25 s</button>';
barrelPractice.after(tubeInspection);
tubeInspection.querySelector('#tube-inspect-start')!.addEventListener('click',()=>{barrelPractice.click();if(!paused)togglePause();});
tubeInspection.querySelector('#tube-stall-start')!.addEventListener('click',()=>{
 (document.getElementById('surfer-controller') as HTMLSelectElement).value='dynamic';startRide();tubePractice=true;if(!paused)togglePause();updateSurfer();focusSurfer();
});
// Reproduce a real paddle/pop through the same input and scoring path as play.
// Wait half a second after standing, hold Down until cover, then coast for 8 s.
// No position, velocity, collision or barrel flag is written by this test.
tubeInspection.querySelector('#tube-line-test')!.addEventListener('click',()=>{
 if(competitionActive)return;
 const result=tubeInspection.querySelector<HTMLOutputElement>('#tube-line-result')!;
 if(!surferLab.animationReady){result.textContent='Wait for the rider to load, then retry.';return;}
 (document.getElementById('surfer-controller') as HTMLSelectElement).value='dynamic';startRide(false,0,true);tubePractice=true;if(!paused)togglePause();
 if(!surfMotion||!isDynamic(surfMotion))return;
 const m=surfMotion,keys=[...rideKeys],usingPad=padSteering;padSteering=false;
 let standing=-1,entered=-1,held=0,longest=0,outside=-Infinity,maxFaceHeight=0;
 try{
  for(let i=0;i<40/SURF_STEP&&!m.reason;i++){
   rideKeys.clear();
   if(m.takeoff?.phase!=='riding'){rideKeys.add('KeyW');rideKeys.add('ShiftLeft');}
   else{if(standing<0)standing=m.age;if(entered<0&&m.age-standing>=.5)rideKeys.add('KeyS');}
   stepSurf(m,0,SURF_STEP,surfStartTime+m.age,settings);
   if(m.barrel.inside){if(entered<0)entered=m.age;held+=SURF_STEP;}else held=0;
   longest=Math.max(longest,held);
   if(m.barrel.inside){
    const t=surfStartTime+m.age,board=sampleTravellingWave(m.x,m.u,t,settings),lip=sampleTravellingWave(m.x,3/7,t,settings);
    outside=Math.max(outside,board[2]-lip[2]);
    const floor=sampleTravellingWave(m.x,1/7,t,settings),crown=sampleTravellingWave(m.x,2/7,t,settings);
    maxFaceHeight=Math.max(maxFaceHeight,(board[1]-floor[1])/Math.max(1,crown[1]-floor[1]));
   }
   if(entered>=0&&m.age-entered>=8)break;
  }
 }finally{rideKeys.clear();keys.forEach(key=>rideKeys.add(key));padSteering=usingPad;}
 const passed=!m.reason&&longest>=8&&outside<=0&&(settings.profile?.id!=='skeleton-bay'||maxFaceHeight<=.18);
 Object.assign(result.dataset,{passed:String(passed),held:String(longest),outside:String(outside),takeoff:String(standing),entry:String(entered),faceHeight:String(maxFaceHeight),reason:m.reason});
 result.textContent=`${passed?'PASS':'FAIL'} · real paddle/pop · ${longest.toFixed(1)} s continuous cover${Number.isFinite(outside)?` · ${Math.abs(outside).toFixed(1)} m ${outside<=0?'inside':'outside'} lip · ${Math.round(maxFaceHeight*100)}% face height`:''}${m.reason?' · '+m.reason:entered<0?' · never reached cover':''}`;
 time=surfStartTime+m.age;updateWave();updateSurfer();focusSurfer();
});
tubeInspection.querySelector('#tube-inspect-step')!.addEventListener('click',()=>{
 if(!paused||competitionActive||!surfMotion||!isDynamic(surfMotion)||surfMotion.reason||surfMotion.takeoff&&surfMotion.takeoff.phase!=='riding')return;
 tubePractice=true;
 const mode=(tubeInspection.querySelector('#tube-inspect-input') as HTMLSelectElement).value,tuck=(tubeInspection.querySelector('#tube-inspect-tuck') as HTMLInputElement).checked;
 const keys=[...rideKeys],usingPad=padSteering;padSteering=false;rideKeys.clear();
 if(mode==='drive')rideKeys.add('KeyW');if(mode==='stall')rideKeys.add('KeyS');if(tuck)rideKeys.add('ShiftLeft');
 try{for(let i=0;i<30&&!surfMotion.reason;i++)stepSurf(surfMotion,0,SURF_STEP,surfStartTime+surfMotion.age,settings,tuck?1:0);}
 finally{rideKeys.clear();keys.forEach(key=>rideKeys.add(key));padSteering=usingPad;}
 time=surfStartTime+surfMotion.age;updateWave();updateSurfer();
});
const wallInspection=document.createElement('details');
wallInspection.innerHTML='<summary>Wall reach inspection</summary><small>Paused reach poses at the current wave size. Space resumes normal controls; unreachable water does not brake.</small><label>Reach location<select id="wall-reach-location"><option value="tube">Inside barrel</option><option value="high-face">Higher open face · cross-chest regression</option></select></label>';
barrelPractice.after(wallInspection);
for(const [label,left,right] of [['Inspect L1 · left wall',1,0],['Inspect R1 · right wall',0,1],['Inspect L1 + R1 · both walls',1,1]] as const){
 const button=document.createElement('button');button.textContent=label;wallInspection.append(button);
 button.addEventListener('click',()=>{
  (document.getElementById('surfer-controller') as HTMLSelectElement).value='dynamic';startRide();
  if(surfMotion&&isDynamic(surfMotion)){
   const highFace=(document.getElementById('wall-reach-location') as HTMLSelectElement).value==='high-face';
   const requested=wallDragInputs(left,right,handedness);
   surfMotion.x=peelPosition(waveLifecycle(time,settings).peelTime,settings)+(highFace?3:-3);
   surfMotion.u=highFace?.23:.189;surfMotion.heading=surfMotion.course=0;surfMotion.lean=surfMotion.bank=0;surfMotion.compression=.25;
   surfMotion.barrel.distance=highFace?-3:3;surfMotion.barrel.dragRequest=requested.inside;surfMotion.barrel.curtainRequest=requested.curtain;
  }
  if(!paused)togglePause();updateSurfer();focusSurfer();
 });
}
const aerialPractice=document.createElement('button');aerialPractice.id='surfer-air-practice';aerialPractice.textContent='Aerial practice · paused approach';entryButton.after(aerialPractice);
const aerialHint=document.createElement('small');aerialHint.textContent='V4: Hold Cross / Shift to load; release at the lip for extra pop. Keep holding through the lip for a basic air at 50% height. Practice starts paused: hold Shift, then Space to ride. Hold A/D or L1/R1 with X/Shift on the lip approach to wind up a faster spin; starting in flight spins slower. Release rotation to line up the landing. Land with the board along your travel. Circle + left stick / D-pad / E + arrows selects an air grab. Release steering for the magnetic lip catch.';aerialPractice.after(aerialHint);
const grabGuide=document.createElement('details');grabGuide.innerHTML=`<summary>Aerial grabs · Circle + left stick / D-pad</summary><p>Keyboard: hold E + arrow keys. Circle/E alone: Indy. The stick selects grabs; L1/R1 controls air spins. D-pad takes priority when both are used. A/D spins on keyboard. Grabs release before touchdown so both feet can catch the lip.</p><table><tbody>${AERIAL_GRABS.map(g=>`<tr><td style="padding:3px 12px 3px 0">${g.direction}</td><td>${g.label}</td></tr>`).join('')}</tbody></table>`;aerialHint.after(grabGuide);
const superAirControls=document.createElement('details');superAirControls.id='super-air-controls';
superAirControls.innerHTML='<summary>Super air · apex practice</summary><p>Choose a break with an air wedge, including Teahupoʻo. Practice starts with a full Flowmeter. In a real ride, bank 15,000 / 35,000 / 50,000 trick points on Easy / Medium / Hard to fill it and unlock one Super Air. Once full, your next successful air automatically becomes a Super Air. Take off normally; no extra button hold or special ramp is required. Failed takeoffs keep the charge. The meter empties at launch. Link four tricks, or risk a fifth: an unfinished trick at touchdown wipes out. The first Super Air earns ×2. Refill on the same wave for ×3, 30% more airtime and blue rocket flames. The repeat bonus resets on the next wave. Auto catch banks on landing; a smooth 0.75 s ride-out adds 10%. Imperfect contact loses the Super Air multiplier; wipeout before landing loses the air. Manual catch retains timed catches, ride-out banking and the Teahupoʻo PERFECT challenge.</p><button id="super-air-practice">Practice super-air approach · paused</button><button id="super-air-demo">Watch scripted super-air example</button><small id="super-air-help">Uses your selected break/shape; choose a named break first. The example is a replay, not a player result.</small>';
grabGuide.after(superAirControls);
const lensReview=document.createElement('div');
lensReview.innerHTML='<label><input id="air-lens-enabled" type="checkbox"> Big-air lens · 90 mm / anamorphic diffusion</label><button id="air-lens-inspect">Inspect big-air lens · freeze at apex</button>';
superAirControls.append(lensReview);
const inspectSuperLandingButton=document.createElement('button');
inspectSuperLandingButton.textContent='Inspect Super Air landing · freeze before contact';
inspectSuperLandingButton.addEventListener('click',()=>{startSuperAirPractice(true);inspectSuperLanding=superAirDemo;});
superAirControls.append(inspectSuperLandingButton);
for(const phase of ['rising','falling'] as const){
 const inspect=document.createElement('button');inspect.textContent=phase==='rising'?'Inspect Super Air · rocket ascent':'Inspect Super Air · meteor descent';
 inspect.addEventListener('click',()=>{startSuperAirPractice(true);if(superAirDemo)inspectSuperMotion=phase;});superAirControls.append(inspect);
}
const inspectRepeatAir=document.createElement('button');inspectRepeatAir.id='repeat-super-air-inspect';inspectRepeatAir.textContent='Inspect second Super Air · blue flame apex';
inspectRepeatAir.onclick=()=>{startSuperAirPractice(true,12,true);inspectAirLens=superAirDemo;};superAirControls.append(inspectRepeatAir);
const lensEnabled=lensReview.querySelector('input')!;lensEnabled.checked=airLens.enabled;
lensEnabled.addEventListener('change',()=>{airLens.enabled=lensEnabled.checked;});
lensReview.querySelector('button')!.addEventListener('click',()=>{startSuperAirPractice(true);inspectAirLens=superAirDemo;});
function startSuperAirPractice(replay:boolean,approachSpeed=12,repeat=false){
 trickDemo=null;trickDemoPlan={specials:[]};
 const setup=superAirPracticeSetup(settings,approachSpeed);
 if(!setup){document.getElementById('super-air-help')!.textContent='Select a break with an air opportunity first; the original laboratory has no authored apex rewards.';return;}
 (document.getElementById('surfer-model') as HTMLSelectElement).value='authored';surferLab.visual='authored';bodyControls.hidden=true;
 (document.getElementById('surfer-controller') as HTMLSelectElement).value='dynamic';startRide();
 const {time:practiceTime,...approach}=setup;
 surfStartTime=time=practiceTime;surfMotion=startDynamicRide(time,settings);Object.assign(surfMotion,approach);superAirDemo=replay;
 flowmeter.fillForPractice(); // Explicit practice setup only.
 if(repeat){flowmeter.consume();flowmeter.fillForPractice();}
 if(isDynamic(surfMotion))surfMotion.aerial.superAirReady=true;
 document.getElementById('super-air-help')!.textContent=replay?'SCRIPTED EXAMPLE · same load, release, flight and scoring rules. Pauses after banking/failure.':'Full Flowmeter: your next air is a Super Air. Resume with Options / Space and take off normally. Tap 1–8 or Square + direction to link tricks.';
 if(!replay&&!paused)togglePause();updateWave();focusSurfer();
}
const hiddenControls=document.createElement('details');hiddenControls.id='hidden-path-controls';
hiddenControls.innerHTML='<summary>Secret wave · split-lip transfer</summary><p>The discovery sound warns of a wedge behind the main lip. Steer up the face toward the split with speed. Hold Cross and left-stick Up (keyboard Shift + W), then release Cross at the gold arrows on the marked lip. Release spin to catch the receiving face. Made moves earn ×3 for 30 seconds, then a quick return air brings you back in under two seconds. Ordinary airs without Up stay on the main wave.</p><button id="hidden-path-practice">Practice secret transfer · paused approach</button><button id="hidden-path-demo">Watch scripted secret-wave encounter</button><button id="hidden-path-inspect">Inspect secret wave · mid-ride</button><small id="hidden-path-help">A 12 metre set at your current break, with faster board drive.</small>';
superAirControls.after(hiddenControls);hiddenControls.hidden=!HIDDEN_WAVE.enabled; // (the secret wave is out of the game)
function startHiddenPractice(replay:boolean){
 secretInspect=false;
 const setup=hiddenPracticeSetup(settings);if(!setup){document.getElementById('hidden-path-help')!.textContent='Choose a surf break first.';return;}
 (document.getElementById('surfer-model') as HTMLSelectElement).value='authored';surferLab.visual='authored';bodyControls.hidden=true;
 (document.getElementById('surfer-controller') as HTMLSelectElement).value='dynamic';startRide();
 const {time:practiceTime,...approach}=setup;surfStartTime=time=practiceTime;surfMotion=startDynamicRide(time,settings);Object.assign(surfMotion,approach);hiddenReplay=replay;
 // Practice starts before the discovery edge; the warning plays on resuming.
 document.getElementById('hidden-path-help')!.textContent=replay?'SCRIPTED PREVIEW · actual input, transfer collision and 30-second timer.':'Resume with Space. Steer toward the lip with the left stick (A/D on keyboard), holding Cross + Up / Shift + W. Release Cross / Shift at the split lip. Centre sideways input to land.';
 if(!replay&&!paused)togglePause();updateWave();focusSurfer();
}
document.getElementById('hidden-path-practice')!.addEventListener('click',()=>startHiddenPractice(false));
document.getElementById('hidden-path-demo')!.addEventListener('click',()=>startHiddenPractice(true));
document.getElementById('hidden-path-inspect')!.addEventListener('click',()=>{startHiddenPractice(true);secretInspect=true;});
if(import.meta.env.DEV){
 const stepSecret=document.createElement('button');stepSecret.textContent='Advance barrel preview · 0.5s';
 stepSecret.title='While the scripted secret-wave preview is paused, advance its real water, rider and spray clocks together.';
 stepSecret.onclick=()=>{
  if(!paused||!hiddenReplay||!surfMotion||!isDynamic(surfMotion)||surfMotion.reason||hiddenPath.phase==='complete')return;
  for(let i=0;i<60&&!surfMotion.reason;i++)stepSurf(surfMotion,0,SURF_STEP,surfStartTime+surfMotion.age,settings);
  time=surfStartTime+surfMotion.age;updateWave();updateSurfer();
 };
 const inspectExterior=document.createElement('button');inspectExterior.textContent='Inspect exterior lip impact';
 inspectExterior.title='A repeatable shoreward view of the secret wave lip strike; use Advance barrel preview to check motion.';
 const frameExterior=(s:WaveSettings,label:string)=>{
  if(!paused)togglePause();
  const pocket=peelPosition(waveLifecycle(time,s).peelTime,s),b=barrelDimensions(s,pocket);
  const strike=sampleTravellingWave(pocket-b.contact-9,3/7,time,s);
  cameraControl.value='overview';camera.clearViewOffset();camera.fov=54;camera.updateProjectionMatrix();
  orbit.target.set((pocket-17)*handedness,s.height*.28,strike[2]+6);
  camera.position.set((pocket+12)*handedness,s.height*.80,strike[2]+30);
  cameraReadout.textContent=label;orbit.update();
 };
 inspectExterior.onclick=()=>{const s=hiddenPath.settings(settings);if(s.secret)frameExterior(s,'Secret wave · exterior impact');};
 const inspectMainExterior=document.createElement('button');inspectMainExterior.textContent='Inspect main-wave lip impact';
 inspectMainExterior.onclick=()=>frameExterior(settings,'Main wave · exterior impact');
 hiddenControls.append(stepSecret,inspectExterior,inspectMainExterior);
}


document.getElementById('super-air-practice')!.addEventListener('click',()=>startSuperAirPractice(false));
document.getElementById('super-air-demo')!.addEventListener('click',()=>startSuperAirPractice(true));
if(import.meta.env.DEV){
 const hornAirInspect=document.createElement('button');hornAirInspect.id='heat-last-wave-inspect';
 hornAirInspect.textContent='Inspect heat horn · land and keep the wave';hornAirInspect.disabled=isFreeSurf||!!careerEventId;
 hornAirInspect.onclick=()=>{
  if(isFreeSurf||careerEventId||!settings.profile||!surferLab.animationReady)return;
  startSuperAirPractice(true);if(!superAirDemo)return;
  heat=newSurfHeat(settings.profile.id,1,42,readSelectedSurfer());advanceSurfHeat(heat,179);
  competitionActive=true;competitionWaveId=crypto.randomUUID();judgedRide=undefined;
 };
 superAirControls.append(hornAirInspect);
}
const specialGuide=document.createElement('details');specialGuide.id='special-air-controls';
specialGuide.innerHTML=`<summary>Flip / spin airs and signatures · □ / △ + direction</summary><p>Auto catch is the default. Tap Square + direction for one flip/spin, or Triangle + direction for a signature. Hold Triangle to extend suitable poses; the board catches automatically. Link up to four tricks in a super air; tap a fifth only if you want to risk an unfinished landing. Circle holds grabs. Left stick / D-pad selects tricks; L1/R1 spins, release to align. A successful landing banks the air; a smooth ride-out adds 10%. Pause / Options → Air catch switches to the original Manual challenge for the next air.</p>${(['square','triangle',...(chordTricksEnabled()?['circle-triangle','cross-circle','square-triangle'] as const:[])] as const).map(family=>`<h4>${family==='square'?'□ Flips / spins':family==='triangle'?'△ Signatures':family==='circle-triangle'?'○ + △ Flips and airs (keys E + T + arrow)':family==='cross-circle'?'✕ + ○ Grabs and kicks (keys Shift + E + arrow)':'□ + △ Exits: bail into the water on purpose (keys Q + T + arrow)'}</h4><table><tbody>${(Object.keys(AIR_TRICKS) as AirTrickId[]).filter(id=>AIR_TRICKS[id].family===family).map(id=>`<tr><td>${AIR_TRICKS[id].direction} · ${AIR_TRICKS[id].name}</td><td>tap ${AIR_TRICKS[id].key}</td></tr>`).join('')}</tbody></table>`).join('')}${chordTricksEnabled()?([['face','circle-triangle','○ + △ on the face · face tricks (E + T)'],['face','square-triangle','□ + △ on the face · turn moves (Q + T)'],['tube','circle-triangle','○ + △ in the tube (E + T)'],['tube','cross-circle','✕ + ○ in the tube (Shift + E)'],['tube','square-triangle','□ + △ in the tube (Q + T)']] as const).map(([where,family,title])=>`<h4>${title}</h4><table><tbody>${(Object.keys(FACE_TRICKS) as FaceTrickId[]).filter(id=>FACE_TRICKS[id].where===where&&FACE_TRICKS[id].family===family).map(id=>`<tr><td>${FACE_TRICKS[id].direction==='*'?'any':FACE_TRICKS[id].direction} · ${FACE_TRICKS[id].name}</td><td>${FACE_TRICKS[id].hold?'hold':'press'}</td></tr>`).join('')}</tbody></table>`).join(''):''}<p>Keyboard: 1–8 for flips/spins, Alt + 1–8 for signatures. 9 / 0 retain Rodeo Clown / 360 shove-it. The meter measures a complete trick cycle; McTwist includes 540° of yaw. Release spin after a half-turn trick to align nose-first before touchdown. Holding spin overrides catch alignment. Keep the board aligned with travel; sideways and uncaught landings still fail.</p><label>Example trick <select id="special-air-selection">${(Object.keys(AIR_TRICKS) as AirTrickId[]).map(id=>`<option value="${id}">${AIR_TRICKS[id].name}</option>`).join('')}</select></label><label><input type="checkbox" id="special-air-grace-preview"> Preview Mermaid’s Grace in the scripted example</label><button id="special-air-demo">Watch selected trick</button><small>Examples use your selected catch mode and the real launch and landing rules. Release-timing and multi-rotation examples apply to Manual catch.</small>`;
superAirControls.after(specialGuide);
specialGuide.querySelector('#special-air-demo')!.insertAdjacentHTML('beforebegin','<p>Manual catch only: release in amber for SLOPPY, green for CLEAN, or red for PERFECT. Auto catch completes one move per tap; it does not use this timing meter.</p><label>Example release timing <select id="special-air-timing"><option value="clean">Clean</option><option value="sloppy-early">Sloppy · early buffer</option><option value="perfect">Perfect · red centre</option><option value="sloppy-late">Sloppy · late buffer</option></select></label>');
specialGuide.querySelector('#special-air-demo')!.insertAdjacentHTML('beforebegin',`<label>Rotations <select id="special-air-rotations"><option value="1">Single</option><option value="2">Double · 2 cycles</option><option value="3">Triple · 3 cycles</option></select></label><label>After the catch <select id="special-air-follow"><option value="none">Land this trick</option><option value="indy">+ Indy grab</option>${(Object.keys(AIR_TRICKS) as AirTrickId[]).map(id=>`<option value="${id}">+ ${AIR_TRICKS[id].name}</option>`).join('')}</select></label><label>Approach speed <select id="special-air-speed"><option value="12">Standard · 12 m/s setup</option><option value="24">Fast · 24 m/s setup</option></select></label><small>Qualified super airs now provide room to link four tricks. The fifth risks an uncaught landing. These are approach speeds, not guaranteed launch results. All examples obey gravity and real catch/landing checks.</small>`);
specialGuide.querySelector('#special-air-demo')!.insertAdjacentHTML('beforebegin','<label><input type="checkbox" id="special-air-fumble"> Miss the first catch, then retry · LAST CHANCE</label>');
document.getElementById('special-air-selection')!.addEventListener('change',()=>{
 const rotations=document.getElementById('special-air-rotations') as HTMLSelectElement;
 rotations.disabled=isExtensionAir((document.getElementById('special-air-selection') as HTMLSelectElement).value as AirTrickId);if(rotations.disabled)rotations.value='1';
});
padPanel.querySelector('small')!.textContent+=' In flight: □ + eight directions for flips/spins; △ + eight directions for signatures; ○ for grabs. Tap □ / △ for auto catch. L1/R1 spins. Pause / Options offers Manual catch.';
document.getElementById('special-air-demo')!.addEventListener('click',()=>{
 startSuperAirPractice(true,Number((document.getElementById('special-air-speed') as HTMLSelectElement).value));if(superAirDemo){
  trickDemo=(document.getElementById('special-air-selection') as HTMLSelectElement).value as AirTrickId;
  trickDemoTiming=(document.getElementById('special-air-timing') as HTMLSelectElement).value as AirTrickDemoTiming;
  const turns=isExtensionAir(trickDemo)?1:Number((document.getElementById('special-air-rotations') as HTMLSelectElement).value) as 1|2|3;
  const follow=(document.getElementById('special-air-follow') as HTMLSelectElement).value;
  trickDemoPlan={specials:[{id:trickDemo,turns}],grab:follow==='indy'?'indy':undefined,fumbleFirst:(document.getElementById('special-air-fumble') as HTMLInputElement).checked};
  if(follow!=='none'&&follow!=='indy')trickDemoPlan.specials.push({id:follow as AirTrickId,turns:1});
 }
});
aerialPractice.addEventListener('click',()=>{
 (document.getElementById('surfer-model') as HTMLSelectElement).value='authored';surferLab.visual='authored';bodyControls.hidden=true;
 (document.getElementById('surfer-controller') as HTMLSelectElement).value='dynamic';startRide();
 if(surfMotion&&isDynamic(surfMotion)){surfMotion.u=.202;surfMotion.heading=surfMotion.course=1.05;surfMotion.speed=8.8;surfMotion.velocityAlong=8.8*Math.cos(1.05);surfMotion.velocityAcross=8.8*Math.sin(1.05);}
 if(!paused)togglePause();updateSurfer();focusSurfer();
});
if(import.meta.env.DEV){
 const lipEntryInspect=document.createElement('button');lipEntryInspect.textContent='Inspect lip crossing · 2m laboratory';specialGuide.append(lipEntryInspect);
 lipEntryInspect.onclick=()=>{
  Object.assign(settings,ridingDefaults,{height:2,profile:undefined});syncBreakControls();
  for(const key of Object.keys(settings)){const input=document.getElementById(key);if(input instanceof HTMLInputElement&&input.type==='range')input.value=String(settings[key as keyof WaveSettings]);}
  (document.getElementById('surfer-model') as HTMLSelectElement).value='authored';surferLab.visual='authored';
  startRide();tubePractice=true;superAirDemo=false;
  const x=30,gap=1,along=8,across=12;
  surfStartTime=time=40/(settings.waveSpeed/3.6)+29/settings.speed+(x-gap-4)/settings.speed;
  const m=startDynamicRide(time,settings);surfMotion=m;
  Object.assign(m,{x,u:.24,heading:Math.atan2(across,along),course:Math.atan2(across,along),speed:Math.hypot(along,across),velocityAlong:along,velocityAcross:across});
  m.aerial.charge=.4;m.aerial.wasHeld=true;m.aerial.carry.enabled=false;
  tryAerialLaunch(m,false,SURF_STEP,time,settings);
  if(!paused)togglePause();updateWave();updateSurfer();focusSurfer();
 };
}
const landingStep=document.createElement('button');landingStep.textContent='Inspect landing · advance 0.05 s';specialGuide.append(landingStep);
landingStep.onclick=()=>{
 if(!paused||competitionActive||!surfMotion||!isDynamic(surfMotion)||surfMotion.reason)return;
 tubePractice=true;
 for(let i=0;i<6&&!surfMotion.reason;i++)stepSurf(surfMotion,0,SURF_STEP,surfStartTime+surfMotion.age,settings);
 time=surfStartTime+surfMotion.age;updateWave();updateSurfer();
};
const paddlePractice=document.createElement('button');paddlePractice.textContent='Practice paddle takeoff';compareControls.append(paddlePractice);paddlePractice.onclick=()=>{(document.getElementById('surfer-model') as HTMLSelectElement).value='authored';surferLab.visual='authored';(document.getElementById('surfer-controller') as HTMLSelectElement).value='dynamic';startRide(false,0,true);tubePractice=true;};
const paddleStep=document.createElement('button');paddleStep.textContent='Inspect paddle input · advance 0.25 s';compareControls.append(paddleStep);
paddleStep.onclick=()=>{if(!paused||competitionActive||!surfMotion?.takeoff||surfMotion.reason)return;for(let i=0;i<30&&!surfMotion.reason;i++)stepSurf(surfMotion,0,SURF_STEP,surfStartTime+surfMotion.age,settings);time=surfStartTime+surfMotion.age;updateWave();updateSurfer();};
entryButton.addEventListener('click',()=>{unlockExtraAudio();if(isFreeSurf){startFreeSurfRide();return;}(document.getElementById('surfer-model') as HTMLSelectElement).value='authored';surferLab.visual='authored';bodyControls.hidden=true;if(settings.profile){entryZoneLaunchPending=true;openEntryZonePicker();}else startCompetitionRide(true);});
document.getElementById('surfer-replay')!.addEventListener('click',()=>startRide(true));
const extendedLineButton=document.createElement('button');extendedLineButton.id='surfer-extended-line';extendedLineButton.textContent='Replay drawn-out bottom arc · no grab';compareControls.append(extendedLineButton);extendedLineButton.onclick=()=>startRide(true,0,false,false,true);
const grabLineButton=document.createElement('button');grabLineButton.id='surfer-grab-line';grabLineButton.textContent='Play tail flair · balance & re-entry';compareControls.append(grabLineButton);grabLineButton.onclick=()=>{
 startRide(true);if(!surfMotion||!isDynamic(surfMotion))return;
 const m=surfMotion;m.u=.255;m.heading=m.course=1.05;m.speed=13;
 m.velocityAlong=13*Math.cos(m.heading);m.velocityAcross=13*Math.sin(m.heading);
 lineDemo={get phase(){return 3;},get label(){return 'Tail flair · balance & re-entry';},get finished(){return m.tailFlair.phase==='landed'||!!m.reason;},update(){
  const f=m.tailFlair;return {rail:f.phase==='slide'?Math.max(-1,Math.min(1,-f.balance*.8-f.balanceVelocity*.6)):-.6,crouch:.7,foreAft:.6,power:0,grab:f.slideTime<1.25?1:0};
 }};if(paused)togglePause();
};
document.getElementById('surfer-bottom')!.addEventListener('click',()=>startRide(true,2.4));
document.getElementById('surfer-carve')!.addEventListener('click',()=>startRide(true,4.25));
document.getElementById('surfer-lip-play')!.addEventListener('click',()=>{
 startRide(true);
 if(!surfMotion||!isDynamic(surfMotion))return;
 const m=surfMotion;
 m.u=.276;m.heading=m.course=.9;m.speed=12;
 m.velocityAlong=12*Math.cos(m.heading);m.velocityAcross=12*Math.sin(m.heading);
 lineDemo={get phase(){return 3;},get label(){return 'Fins-out carve';},get finished(){return m.age>1.1;},
  update(){return {rail:m.age<.65?-.6:.4,crouch:.7,foreAft:.6,power:m.age<.65?1:0,grab:0};}};
 updateSurfer();if(paused)togglePause();
});
document.getElementById('surfer-carve-play')!.addEventListener('click',()=>{startRide(true,4.1);if(paused&&!surfMotion?.reason)togglePause();});
document.getElementById('surfer-rail')!.addEventListener('input',()=>{carvingTest=false;padSteering=false;});
centreRail.addEventListener('click',()=>{padSteering=false;});
document.getElementById('surfer-stop')!.addEventListener('click',()=>{stopRide();updateSurfer();});
const onRideKeyDown=(e:KeyboardEvent)=>{
 if(!surfMotion||(e.target as HTMLElement).closest('input,select,button,textarea,[contenteditable="true"]'))return;
 if(activeControlPlan==='flow'&&['KeyV','KeyZ','KeyX'].includes(e.code)){e.preventDefault();padSteering=false;rideKeys.add(e.code);return;}
 if(['Digit0','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','AltLeft','AltRight','KeyA','KeyD','KeyW','KeyS','KeyQ','KeyE','KeyT','KeyF','KeyG','KeyB','KeyN','KeyK','ShiftLeft','ShiftRight','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();carvingTest=false;superAirDemo=false;hiddenReplay=false;padSteering=false;rideKeys.add(e.code);}
};
const onRideKeyUp=(e:KeyboardEvent)=>rideKeys.delete(e.code);
const clearRideKeys=()=>{cancelFlowPump(flowPump);paddlePointer=popupPointer=false;rideKeys.clear();if(!superAirReplay.active&&surfMotion&&isDynamic(surfMotion)&&surfMotion.aerial.phase==='grounded'){surfMotion.aerial.charge=0;surfMotion.aerial.wasHeld=false;surfMotion.aerial.releaseBuffer=0;}};
window.addEventListener('keydown',onRideKeyDown);window.addEventListener('keyup',onRideKeyUp);window.addEventListener('blur',clearRideKeys);
document.addEventListener('visibilitychange',clearRideKeys);
const labValue=(id:string)=>Number((document.getElementById(id) as HTMLInputElement).value);
rideControls.querySelector(':scope > small')!.textContent='Momentum integrates gravity, drag, grip and bounded arcade wave drive. Contact follows the moving face; V4 includes lip aerials; no free buoyancy simulation.';
function updateSurfer(){
 const entry=surfMotion?.takeoff;
 updateEntryZoneUi();
 takeoffHud.hidden=!entry||entry.phase==='riding'||heatVersus.active||playerSelect.active;
 if(entry){const paddleButton=takeoffHud.querySelector<HTMLButtonElement>('#paddle-hold')!;paddleButton.disabled=entry.phase!=='paddling';takeoffHud.querySelector<HTMLButtonElement>('#paddle-pop')!.disabled=entry.phase!=='paddling';setText(paddleButton,paddlePointer?'Stop paddling':'Paddle');paddleButton.setAttribute('aria-pressed',String(paddlePointer));setData(takeoffHud,'phase',entry.phase);setData(takeoffHud,'gap',entry.gap.toFixed(2));setData(takeoffHud,'waveDistance',Number.isFinite(entry.waveDistance)?entry.waveDistance.toFixed(2):'');setData(takeoffHud,'worldZ',entry.worldZ?.toFixed(2)??'');setData(takeoffHud,'arrived',String(entry.arrived));setData(takeoffHud,'quality',entry.quality.toFixed(3));setData(takeoffHud,'shoreSpeed',entry.shoreSpeed.toFixed(2));setData(takeoffHud,'alongSpeed',entry.alongSpeed.toFixed(2));
 takeoffHud.querySelector('#takeoff-cue')!.textContent=entry.message;
 const zone=entry.zoneId&&settings.profile?entryZone(settings.profile,entry.zoneId):undefined;
 setData(takeoffHud,'zone',zone?.id??'');setData(takeoffHud,'u',surfMotion?.u.toFixed(3)??'');
 takeoffHud.querySelector('#takeoff-detail')!.textContent=entry.phase==='popup'?'LIFT → PLANT → DROP':entry.phase==='missed'?'Hit retry to take the next wave':entry.popBuffer>0?'CATCH ARMED · hold your line':settings.profile&&isAFrameBreak(settings.profile.id)?`A-FRAME PEAK · Set up to go ${handedness===-1?'right':'left'} · lean A / D toward the other shoulder, any time before your first bottom turn, to go ${handedness===-1?'left':'right'}`:`${zone?.shortLabel??'PEAK'} · Paddle, then press or hold to commit`;
 }

 if(waveCloseout.carrying){
  const age=waveCloseout.age;
  if(pullOff){
   // Pulling off (pull-off.ts): frontside round straight up the face, off its top, the board let go; backside out over
   // the shoulder into the channel. Then out.
   const p=samplePullOff(pullOff,age,time,closeoutWave??settings);
   closeoutPosition.fromArray(p.position).addScaledVector(closeoutSurfaceOffset,1-ease(age/.6));
   if(p.board)surferLab.finishClaim(closeoutPosition,p.heading,p.claim,p.board);
   else surferLab.finishPose(closeoutPosition,p.heading,'standing' in p?p.standing:0,false,p.pitch);
   closeoutFocus.copy(closeoutPosition);
   // Down out the back on the water (or out of time): the page wipe (the fade with the game's MOTION off).
   if(p.down||age>=(pullOff.style==='channel'?PULL_OFF.channel.out:PULL_OFF.out)){const wipe=!motionReduced();if(waveCloseout.endRunout(wipe?'wipe':'fade')&&wipe){wipeTicket++;wipeHoldPending=true;}}
   takeoffHud.hidden=true;barrelHud.hidden=true;boostHud.hidden=true;aerialHud.hidden=true;
   return;
  }
  // Follow the leading edge of the actual travelling wave; its existing broken
  // face and particle emitter remain intact behind the board.
  const targetHeading=-Math.PI/2+.12;
  const turn=Math.atan2(Math.sin(targetHeading-closeoutHeading),Math.cos(targetHeading-closeoutHeading));
  const heading=shoreRun?.reef&&dryReef?reefRunHeading(dryReef,closeoutStart.x,closeoutHeading,age):shoreRun?shoreRunHeading(closeoutHeading,-Math.PI/2,age):closeoutHeading+(closeoutGlide?0:turn*ease(age/2.2));
  if(closeoutGlide)closeoutPosition.copy(closeoutStart).addScaledVector(closeoutGlide.dir,closeoutGlide.speed*SUPER_WEDGE.glide*(1-Math.exp(-age/SUPER_WEDGE.glide)));
  else if(!finStop){
   if(shoreRun){
    // Riding on in at his own pace, angled in, on the water (ahead of the whitewater as often as not).
    const step=Math.max(0,age-shoreRun.age);shoreRun.age=age;
    closeoutPosition.x+=Math.cos(heading)*closeoutSpeed*step;closeoutPosition.z-=Math.sin(heading)*closeoutSpeed*step;
    closeoutPosition.y=aerialSurface(closeoutPosition.x,closeoutPosition.z,time,closeoutWave??settings)?.position.y??closeoutPosition.y;
   }else{
    closeoutPosition.fromArray(sampleCloseoutRide(closeoutStart.x,closeoutU,closeoutSpeed,age,time,closeoutWave??settings));
    closeoutPosition.addScaledVector(closeoutSurfaceOffset,1-ease(age/2.2));
   }
   // Carried in no further than the beach's water's edge (the shown coast's ground, by its dry sand: not a reef
   // flat out to sea): the wave dies on the beach (wave.ts waveLandfall), the rider stays in the shallows (the
   // player at Lowers, Oct 2026, was carried on up the cobbles).
   // (Riding in under his own steam, whatever ground his fins meet stops him: he never rides up onto the land. On
   // Teahupoʻo's reef flat, inches under him: riding on the sea over it, not up the bowl's water, if it is there.)
   const nearBeach=!!settings.profile&&closeoutPosition.z>breakShoreZ(settings.profile,closeoutPosition.x)-40;
   let finsIn=!!shoreRun&&(!shoreRun.reef||closeoutPosition.y<=REEF_RUN.water)&&(rideGround(closeoutPosition.x,closeoutPosition.z)??-Infinity)>(shoreRun.reef?closeoutPosition.y:0)-CLOSEOUT_SHORE_DEPTH;
   for(let i=0;!shoreRun&&nearBeach&&i<80&&(breakEnvironment.groundAt(closeoutPosition.x,closeoutPosition.z)??-Infinity)>-CLOSEOUT_SHORE_DEPTH;i++){closeoutPosition.z-=.5;finsIn=true;}
   // There the fins dig into the sand: the board stops dead and he's thrown on over its nose, face first into the sand
   // (beach-faceplant.ts; the user, Oct 27 2026: "standing there like a robot looks stupid"), yelping as it stops.
   if(finsIn){
    const speed=shoreRun?closeoutSpeed:0,ahead=faceplantReach(speed)-FACEPLANT.slide/2,ground=rideGround(closeoutPosition.x,closeoutPosition.z);
    // (The sand where he lands, and the beach's rise along him: he lies along it.)
    const sandAt=(d:number)=>rideGround(closeoutPosition.x+Math.cos(heading)*d,closeoutPosition.z-Math.sin(heading)*d)??0;
    finStop={at:closeoutPosition.clone(),y:closeoutPosition.y,rest:Math.max(ground??0,0),heading,speed,age,
     sand:sandAt(ahead),slope:Math.atan2(sandAt(ahead+.9)-sandAt(ahead-.9),1.8)};
    actionAudio.faceplantShock();
   }
  }
  if(finStop){
   // The board stays where its fins stopped it, settling as the whitewater drains off it; he lies on the sand ahead.
   const f=faceplantPose(age-finStop.age,finStop.speed);
   closeoutPosition.copy(finStop.at);closeoutPosition.y=finStop.y+(finStop.rest-finStop.y)*ease((age-finStop.age)/1.2);
   surferLab.finishFaceplant(closeoutPosition,finStop.heading,{...f,pitch:f.pitch-finStop.slope*f.down},Math.max(finStop.sand,finStop.rest)-closeoutPosition.y-.055);
   if(f.landed&&finStop.landed===undefined){finStop.landed=age;actionAudio.faceplant();}
   // A moment lying there, then the page wipe to paddling for the next wave (the fade with the game's MOTION off),
   // not the finished ride's full runout and fade.
   if(finStop.landed!==undefined&&age-finStop.landed>=FACEPLANT.wipeAfter){const wipe=!motionReduced();if(waveCloseout.endRunout(wipe?'wipe':'fade')&&wipe){wipeTicket++;wipeHoldPending=true;}}
   closeoutFocus.set(Math.cos(finStop.heading)*f.forward,0,-Math.sin(finStop.heading)*f.forward).add(closeoutPosition);
  }
  else surferLab.finishPose(closeoutPosition,heading,shoreRun?0:.25*ease((age-1.8)/3));
  if(!finStop)closeoutFocus.copy(closeoutPosition);
  takeoffHud.hidden=true;barrelHud.hidden=true;boostHud.hidden=true;aerialHud.hidden=true;
  return;
 }
 if(rideFinish.active){const pose=rideFinish.sample();surferLab.finishPose(pose.position,pose.heading,pose.standing,pose.onFoot);return;}
 updateBreakReadout();
 surferLab.stance=stance;
 surferLab.handedness=handedness;
 surferLab.enabled=(byId('surfer-enabled') as HTMLInputElement).checked;
 marker.visible=!surferLab.enabled;
 // Shape sliders deform the live surface; they must not silently remove the
 // rider. Timeline changes (including wave-speed reset) still end the old ride.
 if(surfMotion&&(!surferLab.enabled||Math.abs(time-(surfStartTime+surfMotion.age))>.15&&!surfMotion.reason))stopRide();
 surfSettings=JSON.stringify(settings);
 surferLab.waterSurface=rideWaveSettings()===settings?renderedWaterContact:undefined;
 surferLab.viewer=camera.position;
 const report=surferLab.update(time,rideWaveSettings(),labValue('surfer-offset'),labValue('surfer-line'),labValue('surfer-heading')*Math.PI/180,(byId('surfer-probes') as HTMLInputElement).checked,surfMotion,bodyMotion,grabRail);
 Object.assign(barrelHud.dataset,{handGap:String(surferLab.handWaterGap),handContact:String(surfMotion?surferLab.handContact(surfMotion.age):0),curtainGap:String(surferLab.curtainWaterGap),curtainContact:String(surfMotion?surferLab.curtainContact(surfMotion.age):0),insideRequest:String(surfMotion&&isDynamic(surfMotion)?surfMotion.barrel.dragRequest:0),curtainRequest:String(surfMotion&&isDynamic(surfMotion)?surfMotion.barrel.curtainRequest:0),headClearance:String(surfMotion&&isDynamic(surfMotion)?surfMotion.barrel.headClearance:Infinity),clearance:String(surfMotion&&isDynamic(surfMotion)?surfMotion.barrel.clearance:Infinity)});
 if(surfMotion){
  const p=surferLab.position.clone();p.x*=handedness;
  // Keep the lip visible beneath the air. Following 100% of board height made
  // the crest fall out of frame and flattened the perceived vertical arc.
  if(isDynamic(surfMotion)&&(surfMotion.aerial.phase==='launch'||surfMotion.aerial.phase==='flight'))p.y-=surfMotion.aerial.height*.4;
  if(followReady&&cameraControl.value!=='drone-orbit'&&!usesSurfCamera()&&(byId('surfer-follow') as HTMLInputElement).checked){const delta=p.clone().sub(previousRider);camera.position.add(delta);orbit.target.add(delta);}
  previousRider.copy(p);followReady=true;
  setText(byId('ride-readout'),surfMotion.reason?`Ride ended · ${surfMotion.reason}\nStart / restart ride to retry.`:`${paused?'Paused pose':'Riding'} ${surfMotion.age.toFixed(1)} s · ${(surfMotion.speed*3.6).toFixed(1)} km/h*\nBody lean ${(surfMotion.lean*180/Math.PI).toFixed(0)}° · rail ${(surfMotion.bank*180/Math.PI).toFixed(0)}°\nLateral support ${(surfMotion.lateralAcceleration/9.81).toFixed(2)} g · slip ${((surfMotion.heading-surfMotion.course)*180/Math.PI).toFixed(0)}°\nLine ${surfMotion.u.toFixed(3)} · ${surfMotion.distance.toFixed(1)} m travelled\n*Assisted moving face; approximate forces.\n120 Hz · constrained contact, not buoyancy.`);
 }
 if(surfMotion&&isDynamic(surfMotion)&&!surfMotion.reason){
  const flying=isAirborne(surfMotion.aerial);
  const names=['Drop','Load bottom turn','Climb / release','Face carve','Recover / trim'];
  const readout=byId('ride-readout');
  Object.assign(readout.dataset,{workingRailGap:String(surferLab.workingRailGap??''),heading:String(surfMotion.heading),yawRate:String(surfMotion.yawRate),speed:String(surfMotion.speed),compression:String(surfMotion.compression),drivePush:String(surfMotion.drive.push),driveWork:String(surfMotion.drive.work)});
  Object.assign(readout.dataset,{lipActive:String(surfMotion.lipCarve.active),lipExposure:String(surfMotion.lipCarve.exposure),lipHeight:String(surfMotion.lipCarve.ghostHeight),flairPhase:surfMotion.tailFlair.phase,flairBalance:String(surfMotion.tailFlair.balance),flairSlideTime:String(surfMotion.tailFlair.slideTime)});
  const carveSurface=surferLab.carveSurfaceContact;Object.assign(readout.dataset,{carveHipGap:String(carveSurface?.hipGap??''),carveHandGap:String(carveSurface?.handGap??''),carveShift:String(carveSurface?.shift??'')});
  setText(readout,`${carvingTest?(lineDemo?.label??names[surfMotion.phase]):'Manual ride'} · Momentum\n${paused?'Paused':'Running'} ${surfMotion.age.toFixed(1)} s · ${(surfMotion.speed*3.6).toFixed(1)} km/h relative to face\nLean ${(surfMotion.lean*180/Math.PI).toFixed(0)}° · ${surferLab.visual==='authored'?'authored bank':'bank'} ${(surferLab.visual==='authored'?surferLab.authoredBankDegrees:surfMotion.bank*180/Math.PI).toFixed(0)}°\nGrip demand ${(surfMotion.gripUsage*100).toFixed(0)}% · rear foot ${(surfMotion.rearLoad*100).toFixed(0)}%\n${flying?'Airborne — rail forces released':surfMotion.gripUsage>1?'Grip saturated — ease loading':'Rail holding'}\n${flying?'Gravity flight · moving-face landing':'Arcade wave drive · constrained face contact'}\nBoard 6′2″ · curved rocker`);
  if(superAirDemo)readout.textContent=readout.textContent.replace('Manual ride','Scripted super-air example');
  readout.textContent+=`\n${superAirDemo?'Scripted controls — pauses after result':carvingTest?(lineDemo?'Full line — real controls and forces':'Timed 9-second test'):'Continuous ride — no replay timer'}\n${flying?'Free flight':surfMotion.lipCarve.active?'Fins-out carve — draw back onto the face':surfMotion.recovery==='lip'?'Lip recovery — redirect down the face':surfMotion.recovery==='flats'?'Flats recovery — load a rail to return':'Face contact'}`;
  if(surferLab.visual==='authored'){const a=surfMotion.aerial;setData(readout,'aerialPhase',a.phase);setData(readout,'superAirOrdinal',String(a.superAir?.waveOrdinal??0));setData(readout,'superAirsUsed',String(flowmeter.superAirsUsed));setData(readout,'line',surfMotion.u.toFixed(5));setData(readout,'airProgress',a.progress.toFixed(5));setData(readout,'superAirMotion',surferLab.superAirFeedback.phase);setData(readout,'superAirBodyWeight',String(surferLab.superAirBodyFeedback?.weight??0));setData(readout,'superAirArmWeight',String(surferLab.superAirBodyFeedback?.arms??0));setData(readout,'superAirStreakStrength',surferLab.superAirFeedback.strength.toFixed(3));setData(readout,'simTime',surfMotion.age.toFixed(5));setData(readout,'airGrab',a.grab.id??'');setData(readout,'airGrabWeight',a.grab.weight.toFixed(4));setData(readout,'airPalmError',String(surferLab.airGrabContactError??''));setData(readout,'landingAssist',a.landingAssist.toFixed(4));readout.textContent+=`\nAerial: ${a.phase==='grounded'?(a.charge>0&&a.armed?(surfMotion.u>.222&&surfMotion.u<.251?'Release now — extra pop':'Loaded — drive up to the lip'):'Ready — release Cross / Shift at lip'):a.phase} · ${a.height.toFixed(1)} m clearance${a.lastResult?'\n'+a.lastResult:''} · ${a.landings} landed`;if(a.grab.id&&a.grab.weight>.01)readout.textContent+=`\nAir grab: ${grabLabel(a.grab.id)} · ${Math.round(a.grab.weight*100)}%`;if(a.landingAssist>.1)readout.textContent+='\nMagnetic lip catch';}
 }
 if(surfMotion&&surferLab.visual!=='authored')byId('ride-readout').textContent+=`\nBody: ${bodyMotion.phase} · load ${Math.round(bodyMotion.load*100)}% · drive ${Math.round(bodyMotion.drive*100)}%`;
 if(surfMotion&&surferLab.visual!=='authored'&&bodyMotion.reference)byId('ride-readout').textContent+=`\nLive body: ${bodyMotion.reference.kind} · commitment ${Math.round(bodyMotion.reference.phase*100)}%`;
 if(surfMotion&&isDynamic(surfMotion))byId('ride-readout').textContent+=`\nGrab ${Math.round(surfMotion.grab*100)}%${surferLab.bodyContact?.grabError!=null?` · palm/rail ${(surferLab.bodyContact.grabError*100).toFixed(1)} cm`:''}`;
 if(surferLab.animationStatus){const readout=byId('ride-readout');const animation=`V4: ${surferLab.animationStatus}${surfMotion?.takeoff?' · '+surfMotion.takeoff.phase:''}`;if(surfMotion)readout.textContent+=`\n${animation}`;else setText(readout,`Contact mode · start a ride to continue.\n${animation}`);}
 setText(byId('surfer-readout'),surfMotion?report.split('\n').slice(0,3).join('\n'):report||'Contact test off · scale marker visible.');
}
function focusSurfer(){
 if(!surferLab.enabled)return;
 if(usesSurfCamera()){surfCamera.reset();gameCamera.reset();povRig.reset();updateSurfCamera(0,true);return;}
 const p=surferLab.position;orbit.target.set((p.x+(surfMotion?1:0))*handedness,p.y+.65,p.z);
 const close=surferLab.visual!=='procedural';
 camera.position.set((p.x+(close?4.8:surfMotion?6:5))*handedness,p.y+(close?2.2:3.3),p.z+(close?7.5:surfMotion?10:7));orbit.update();
}
let coastalCameraBlend=0;
let flairCameraActive=false;
let superAirCameraActive=false;
let beforeSuperAirCamera='surf',beforeSuperAirFollow=true;
const airCameraBounds=new THREE.Box3();
const coastalCameraPosition=new THREE.Vector3(),coastalCameraTarget=new THREE.Vector3();
/** An ordinary air of decent height (a timed release) or a super air, while
 * airborne: the ones that get the launch punch, camera lag and air haze. */
function bigAirDrama(){
 const a=surfMotion&&isDynamic(surfMotion)&&!surfMotion.reason&&!surferLab.wipeout.active?surfMotion.aerial:undefined;
 return a&&isAirMovePhase(a.phase)&&!a.transfer&&(!!a.superAir||a.launchVy>=NORMAL_AIR_SLIPSTREAM_LAUNCH)?a:undefined;
}
const cameraLift=createCameraLift();
// A Super Wedge flight's camera (super-wedge.ts): it trails the rider across the bay from the seaward side, so the
// Rock and the beach pass beyond them, looking on ahead down the flight.
let wedgeCameraLive=false;const wedgeCamera={position:new THREE.Vector3(),target:new THREE.Vector3(),want:new THREE.Vector3(),look:new THREE.Vector3()};
function superWedgeCamera(a:AerialState,dt:number){
 const w=a.wedge!,dx=(w.to[0]-w.from[0])*handedness,dz=w.to[2]-w.from[2],l=Math.hypot(dx,dz)||1,fx=dx/l,fz=dz/l;
 const sx=fx>0?fz:-fz,sz=fx>0?-fx:fx; // across the flight, out to sea (smaller z)
 const rx=a.position[0]*handedness,ry=a.position[1],rz=a.position[2];
 // Eased as offsets from the rider, so at 50 m/s the camera keeps up instead of falling behind.
 wedgeCamera.want.set(-fx*13+sx*6,3,-fz*13+sz*6);wedgeCamera.look.set(fx*24,-3,fz*24);
 if(!wedgeCameraLive){wedgeCamera.position.set(camera.position.x-rx,camera.position.y-ry,camera.position.z-rz);wedgeCamera.target.set(orbit.target.x-rx,orbit.target.y-ry,orbit.target.z-rz);wedgeCameraLive=true;}
 wedgeCamera.position.lerp(wedgeCamera.want,1-Math.exp(-dt/.35));wedgeCamera.target.lerp(wedgeCamera.look,1-Math.exp(-dt/.25));
 camera.clearViewOffset();camera.position.set(rx,ry,rz).add(wedgeCamera.position);orbit.target.set(rx,ry,rz).add(wedgeCamera.target);camera.up.set(0,1,0);camera.lookAt(orbit.target);
 cameraReadout.textContent='Super Wedge · over the Rock';
}
function updateSurfCamera(dt:number,snap=false){
 beachLensBlur=0;cineView=false;
 // POV tilts the camera's up vector and shifts its lens; every other view starts level and centred.
 if(povActive){camera.clearViewOffset();camera.updateProjectionMatrix();}
 povActive=false;camera.up.set(0,1,0);
 // (A dev camera, __breakwaterDev.view, holds through the ride-in too.)
 if(waveCloseout.carrying&&!devFreeCam){
  closeoutDelta.copy(closeoutFocus).sub(closeoutStart);closeoutDelta.x*=handedness;
  camera.position.copy(closeoutCamera).add(closeoutDelta);
  orbit.target.copy(closeoutTarget).add(closeoutDelta);
  camera.lookAt(orbit.target);cameraReadout.textContent=closeoutGlide?'Super Wedge · past the Rock':shoreRun?.reef?'Shallow reef · ride in':'Whitewater · ride in';return;
 }
 if(rideFinish.active)return;
 // The wipeout's hold-down, filmed from under the water (holddown-camera.ts); POV's own lens goes under with him, and
 // the FPV drone flies on through it (one shot, never a cut: drone-cam.ts).
 if(!devFreeCam&&surferLab.enabled&&!isPovCamera(cameraControl.value)&&cameraControl.value!==DRONE_CAM_VIEW){
  const w=surferLab.wipeout,s=rideWaveSettings();
  const was=holdDown.active;
  if(holdDown.update({active:w.active,finished:w.finished,impactAge:w.impactAge,onSand:w.onSand,rider:surferLab.position,
   surface:(x,z)=>aerialSurface(x,z,time,s)?.position.y??0,seabed:(x,z)=>breakEnvironment.seabedAt(x,z)},dt)){
   // (Cut under: the surfacing's spray readied now, under the cut, so its shaders aren't built as the lens comes up.)
   if(!was)resurfaceSpray.prepare();
   holdDownAt=time;holdDownUp=holdDown.phase!=='under';
   surferLab.root.localToWorld(camera.position.copy(holdDown.position));surferLab.root.localToWorld(orbit.target.copy(holdDown.target));
   camera.lookAt(orbit.target);cameraReadout.textContent=holdDown.phase==='under'?'Wipeout · held under':'Wipeout · coming up';return;
  }
  // (Cut back to the ride's camera from the lens that came up with him: another lens, a dry one.)
  if(holdDownUp){holdDownUp=false;lensDrops.clear();}
 }else holdDown.reset();
 if(kayakCut&&!devFreeCam&&cameraControl.value!==DRONE_CAM_VIEW&&wildlifeView.kayakAnchor(kayakCam.at,kayakCam.normal,kayakCut.framed?undefined:kayakCam.along,kayakCut.framed?undefined:kayakCam.shore)){filmKayakers();kayakCutCamera=true;return;}
 if(kayakCutCamera){kayakCutCamera=false;setCamera(cameraControl.value);snap=true;}
 const wedgeAir=surfMotion&&isDynamic(surfMotion)&&surfMotion.aerial.wedge&&surfMotion.aerial.phase!=='grounded'?surfMotion.aerial:undefined;
 if(wedgeAir&&!isPovCamera(cameraControl.value)&&cameraControl.value!==DRONE_CAM_VIEW&&!devFreeCam){superWedgeCamera(wedgeAir,dt);return;}
 wedgeCameraLive=false;
 const inBarrel=!!surfMotion&&isDynamic(surfMotion)&&surfMotion.barrel.inside&&!surfMotion.reason&&!surferLab.wipeout.active;
 // Broadcast: the director picks this moment's view (a change is a cut). Stepped here, ahead of the tube's barrel
 // camera, which it hands the lens to once deep in a tube (broadcast-director.ts).
 const broadcasting=cameraControl.value===BROADCAST_CAMERA;
 if(broadcasting){
  const ridden=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined,entry=surfMotion?.takeoff,air=ridden?.aerial;
  broadcastDirector.step({entry:entry?.phase,takeoffNear:entry?.phase==='paddling'&&entry.gap<24,
   rideAge:entry?entry.phase==='riding'?surfMotion!.age-entry.plantedAge:0:surfMotion?.age??0,
   airborne:!!air&&(air.phase==='launch'||air.phase==='flight'),airHeight:air?.height??0,tube:inBarrel,
   snap:!!ridden&&tailFlairActive(ridden.tailFlair)&&isSnapMove(ridden.tailFlair.mode),lipMove:!!ridden&&tailFlairActive(ridden.tailFlair)&&!isSnapMove(ridden.tailFlair.mode),
   bigTurn:!!ridden&&!ridden.reason&&ridden.power>.35&&ridden.aerial.phase==='grounded',section:sectionCue.weight>.5,
   wipeout:surferLab.wipeout.active||!!surfMotion?.reason,finished:waveCloseout.active||rideFinish.active,
   beachFar:!!broadcastBeach&&broadcastBeach.id===(settings.profile?.id??'')&&broadcastBeach.distance>BROADCAST.beachFar,
   // (A reef tower's shot while the rider is near enough for it: not the takeoff, a kilometre up the reef at Cloudbreak.)
   tower:!!reefTowers.eye&&Math.hypot(reefTowers.eye.x*handedness-previousRider.x,reefTowers.eye.z-previousRider.z)<BROADCAST.beachFar},paused?0:dt);
 }
 liveCameraView=broadcasting?broadcastDirector.shot:cameraControl.value;
 // The jetski view films from the channel (like real Teahupoo footage), so it
 // keeps its own lens through the tube, as the judges' tower does from its deck; every other view hands it to the
 // barrel camera (keepsShotThroughTube).
 if(inBarrel&&surferLab.enabled&&(broadcasting?broadcastDirector.insideTube:!keepsShotThroughTube(cameraControl.value))&&!isPovCamera(cameraControl.value)&&!devFreeCam){
  // The drone into the barrel films face-on from down the tube; every other view from behind the rider.
  const facing=!broadcasting&&cameraControl.value==='barrel-drone'?'ahead':'behind';
  // Own the lens immediately for every selected view, including manual orbit.
  // Keep the player's selection intact for the clean exit or wipeout.
  // (The lab panel's box is read only while it shows: reading it forced a page layout every frame.)
  const {width,height}=labPanel.hidden?{width:innerWidth,height:innerHeight}:surfCameraViewport(innerWidth,innerHeight,document.querySelector('aside')!.getBoundingClientRect());
  barrelCamera.update({rider:surferLab.position,handedness,aspect:width/height,forward:surferLab.boardForward,depth:surfMotion&&isDynamic(surfMotion)?surfMotion.barrel.depthPressure:0,facing,turn:crestTurnAt(surferLab.position.x,time,rideWaveSettings())});
  finishWaveSheet();barrelCamera.clearWave(positions,nx,nu,surfaceStyle.value>=2?2:1,surferLab.position,handedness);
  camera.setViewOffset(innerWidth,innerHeight,(innerWidth-width)/2,(innerHeight-height)/2,innerWidth,innerHeight);
  camera.position.copy(barrelCamera.position);orbit.target.copy(barrelCamera.target);
  // (The extreme trick cam crash-zooms the barrel camera's lens for a tube trick: trick-cam.ts tubeZoom.)
  const tubeZoom=cameraControl.value===TRICK_CAM_VIEW?1-(1-TRICK_CAM.tubeZoom)*trickCam.zoom:1;
  camera.fov=2*Math.atan(Math.tan(barrelCamera.fov*Math.PI/360)*tubeZoom*innerHeight/height)*180/Math.PI;
  camera.updateProjectionMatrix();camera.up.set(0,1,0);camera.lookAt(orbit.target);
  cameraReadout.textContent=cameraControl.value===TRICK_CAM_VIEW?'Extreme trick cam · in the tube':facing==='ahead'?(broadcasting?'Broadcast · Drone into the barrel':'Drone into the barrel · face-on'):broadcasting?'Broadcast · Barrel cam':'Barrel · tight follow behind';
  Object.assign(cameraReadout.dataset,{preset:'barrel-tight',selected:cameraControl.value,distance:String(camera.position.distanceTo(new THREE.Vector3(surferLab.position.x*handedness,surferLab.position.y,surferLab.position.z))),airborne:'false'});
  barrelCameraOverride=true;return;
 }
 if(barrelCameraOverride){barrelCameraOverride=false;surfCamera.reset();gameCamera.reset();cameraReadout.dataset.preset=cameraControl.value;setCamera(cameraControl.value);snap=true;}
 const aerial=surfMotion&&isDynamic(surfMotion)?surfMotion.aerial:undefined;
 const superFollow=!!aerial?.superAir&&isAirMovePhase(aerial.phase)&&!surfMotion?.reason&&!surferLab.wipeout.active;
 const autoSuperFollow=superFollow&&!isPlayerCameraView(cameraControl.value);
 if(autoSuperFollow){
  if(!superAirCameraActive){beforeSuperAirCamera=cameraControl.value;beforeSuperAirFollow=(document.getElementById('surfer-follow') as HTMLInputElement).checked;}
  // Only Super Air owns this temporary follow override.
  const needsSnap=!usesSurfCamera()||!(document.getElementById('surfer-follow') as HTMLInputElement).checked;
  cameraControl.value='surf';(document.getElementById('surfer-follow') as HTMLInputElement).checked=true;
  if(needsSnap&&!superAirCameraActive){surfCamera.reset();snap=true;}
 }else if(superAirCameraActive){
  cameraControl.value=beforeSuperAirCamera;
  (document.getElementById('surfer-follow') as HTMLInputElement).checked=beforeSuperAirFollow;
 }
 superAirCameraActive=autoSuperFollow;
 const flair=surfMotion&&isDynamic(surfMotion)&&tailFlairActive(surfMotion.tailFlair)?surfMotion.tailFlair:undefined;
 if(flair&&!flairCameraActive&&!isPlayerCameraView(cameraControl.value)){cameraControl.value='surf';(document.getElementById('surfer-follow') as HTMLInputElement).checked=true;surfCamera.reset();snap=true;}
 flairCameraActive=!!flair;
 if(!usesSurfCamera()||!surferLab.enabled)return;
 if(!(document.getElementById('surfer-follow') as HTMLInputElement).checked){cameraControl.value='overview';camera.clearViewOffset();surfCamera.reset();return;}
 const input=surfCameraInput,p=surferLab.position,rideWave=rideWaveSettings();
 input.rider.copy(p);input.crest.fromArray(sampleTravellingWave(p.x+3,5/7,time,rideWave));
 input.lip!.fromArray(sampleTravellingWave(p.x+3,3/7,time,rideWave));
 input.anticipation=0;
 if(settings.profile&&!['transfer','riding','returning'].includes(hiddenPath.phase)){
  const next=breakOpportunities(settings.profile).find(e=>breakPosition(settings.profile!,e.progress)>p.x+5);
  if(next){const x=breakPosition(settings.profile,next.progress),ahead=x-p.x;
   input.anticipation=smooth(5,12,ahead)*(1-smooth(22,34,ahead));
   input.opportunity!.fromArray(sampleTravellingWave(x,2/7,time,settings));
  }
 }
 const hiddenTarget=hiddenPath.target(time);
 if(hiddenTarget&&['forming','open','transfer'].includes(hiddenPath.phase)){input.opportunity!.fromArray(hiddenTarget);input.anticipation=.85;}
 // A section coming down the line: the camera turns to show it (section-cue.ts, stepped with the ride).
 input.sectionCue=sectionCue.weight;
 if(input.sectionCue>0)input.sectionAt!.fromArray(sampleTravellingWave(sectionCue.x,SECTION_CUE.u,time,rideWave));
 input.giantBarrel=hiddenPath.phase==='riding';
 const entryRush=surfMotion?.takeoff?.phase==='popup'?takeoffRush(surfMotion.takeoff.popupTime):0;
 // Big airs: lens punch off the lip, a camera that trails the rise (air-drama.ts).
 const dramaAir=bigAirDrama();
 const airFov=dramaAir&&!reducedMotion.matches?AIR_PUNCH_DEGREES*airPunch(dramaAir.flightTime):0;
 if(!isPlayerCameraView(cameraControl.value)&&!(devFreeCam&&devFov)){const fov=(input.giantBarrel?68:48)+(reducedMotion.matches?0:6*entryRush)+airFov;if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}}
 input.height=rideWave.height;input.speed=surfMotion?.speed??6;input.course=surfMotion?.course??0;
 input.line=surfMotion?.u??labValue('surfer-line');input.yawRate=surfMotion?.yawRate??0;input.pressure=surfMotion?.pressure??0;
 input.power=surfMotion&&isDynamic(surfMotion)?surfMotion.power:0;
 const barrel=surfMotion&&isDynamic(surfMotion)?surfMotion.barrel:undefined;
 input.style=hiddenPath.phase==='riding'?'action':cameraControl.value==='planning'||['transfer','returning'].includes(hiddenPath.phase)?'planning':'action';
 // The next lip is the destination to frame during an open-face bottom turn.
 input.ahead.fromArray(sampleTravellingWave(p.x+8,input.style==='planning'?.24:2/7,time,rideWave));
 // The offshore big set has room for normal open-face framing. Enter the
 // close tube view only when the surfer is actually under the lip.
 input.tube=barrel?.inside&&!surfMotion?.reason?1:0;
 input.airHeight=surfMotion&&isDynamic(surfMotion)?Math.max(0,surfMotion.aerial.height):0;
 input.airborne=!!surfMotion&&isDynamic(surfMotion)&&!surfMotion.reason&&!surferLab.wipeout.active&&isAirMovePhase(surfMotion.aerial.phase);
 input.superAir=superFollow;
 input.airBounds=undefined;
 if(input.airborne){
  // Use the rendered carrier, including flip pivot and grab adjustments.
  const carrier=surferLab.focusSubjects[0];
  input.rider.copy(carrier.position);input.airOrientation!.copy(carrier.quaternion);
  // (The extreme trick cam frames the middle of his turning pose when it crash-zooms in on an air.)
  if(superFollow||cameraControl.value===TRICK_CAM_VIEW||cameraControl.value===DRONE_CAM_VIEW)input.airBounds=surferLab.airCameraBounds(airCameraBounds);
 }
 // (Crash-zoomed in, the trick cam keeps him where he is: the lift's lag would take him out of so tight a frame.)
 const trickZoom=cameraControl.value===TRICK_CAM_VIEW?trickCam.zoom:0,riderY=input.rider.y;
 input.rider.y=cameraLift.update(input.rider.y,!!dramaAir&&!reducedMotion.matches,(dramaAir?.velocity[1]??0)>0,dt);
 input.rider.y+=(riderY-input.rider.y)*trickZoom;
 if(surferLab.wipeout.active){input.airHeight=0;input.power=0;input.course=0;input.yawRate=0;input.pressure=0;input.tube=0;input.line=.18;}
 input.handedness=handedness;
 // Off-axis projection centres play in the space not covered by the lab panel.
 // (The lab panel's box is read only while it shows: reading it forced a page layout every frame.)
 const {width:freeWidth,height:freeHeight}=labPanel.hidden?{width:innerWidth,height:innerHeight}:surfCameraViewport(innerWidth,innerHeight,document.querySelector('aside')!.getBoundingClientRect());
 camera.setViewOffset(innerWidth,innerHeight,(innerWidth-freeWidth)/2,(innerHeight-freeHeight)/2,innerWidth,innerHeight);
 input.aspect=freeWidth/freeHeight;
 input.fov=2*Math.atan(Math.tan(camera.fov*Math.PI/360)*freeHeight/innerHeight)*180/Math.PI;
 if(isPovCamera(cameraControl.value)){
  // The surfer's own eyes at the head joint, turning with the head as it does in life
  // (without a head: along the line of travel, eyeing the face down the line and the exit in the tube).
  // In the air they turn with the rider's heading (where the flight's nose points, catch assist and all; held while
  // it points straight down) and trick rotation (flips, rodeos), not the flight's climb, dive or lean to the face.
  const m=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined,entryPhase=surfMotion?.takeoff?.phase;
  let povBody:THREE.Quaternion|undefined;
  if(input.airborne&&m){
   const trick=m.aerial.trick.id?airTrickRotation(m.aerial.trick,povTrick):undefined;
   povTurn.fromArray(m.aerial.orientation);if(trick)povTurn.multiply(povAxisTurn.copy(trick).invert());
   const nose=povFlightNose.set(1,0,0).applyQuaternion(povTurn);
   if(Math.hypot(nose.x,nose.z)>.2)povHeading=Math.atan2(-nose.z,nose.x);
   povBody=povTurn.setFromAxisAngle(povFlightNose.set(0,1,0),povHeading);if(trick)povBody.multiply(trick);
  }
  const povFaced=surferLab.povFrame(povHead,povBoard,povNose,povDeck,povFace,povBody);
  const paddling=entryPhase==='paddling'||entryPhase==='missed';
  povGlance.copy(input.ahead);povGlance.x*=handedness;
  // Eased like the gaze so the lens never jumps on entering or leaving the tube.
  povTube+=((m?.barrel.inside&&!m.reason?1:0)-povTube)*(1-Math.exp(-dt/.35));
  povRig.update({head:povHead,anchor:povBoard,board:povNose,deck:povDeck,face:povFaced&&povFollowHead?povFace:undefined,speed:surfMotion?.speed??0,takeoff:!!entryPhase&&entryPhase!=='riding',airborne:!!input.airborne,wipeout:surferLab.wipeout.active||!!surfMotion?.reason,
   tube:m?.barrel.inside&&!m.reason?1:0,exit:povExit.set(handedness,0,0),glance:povGlance,glanceWeight:paddling?.45:.3,aspect:input.aspect,reducedMotion:reducedMotion.matches,lens:povLens(cameraControl.value)},dt,snap);
  camera.position.copy(povRig.position);orbit.target.copy(povRig.target);
  camera.near=POV_NEAR;
  // The lower field of vision: shift the lens down so the board under the feet shows.
  camera.setViewOffset(innerWidth,innerHeight,(innerWidth-freeWidth)/2,(innerHeight-freeHeight)/2+povEyeLine(povTube)*freeHeight,innerWidth,innerHeight);
  camera.fov=2*Math.atan(Math.tan((povRig.fov+airFov*.5)*Math.PI/360)*innerHeight/freeHeight)*180/Math.PI;
  camera.updateProjectionMatrix();camera.up.copy(povRig.up);camera.lookAt(orbit.target);
  povActive=true;
  cameraReadout.textContent=cameraControl.value===POV_WIDE_CAMERA?POV_WIDE_LABEL:POV_LABEL;
  Object.assign(cameraReadout.dataset,{preset:cameraControl.value,distance:'0',airborne:String(input.airborne)});
  return;
 }
 // Broadcast: the director's shot this moment (stepped above); every view below then works as if chosen.
 const chosen=broadcasting?broadcastDirector.shot:isGameCameraPreset(cameraControl.value)?cameraControl.value:undefined;
 // The Carpark view where the location has one (Angourie's main car park); elsewhere, or till its coast is in, the
 // beach filmer.
 const carparkSpot=isCarparkView(chosen)?breakEnvironment.carpark:undefined;
 const preset=isCarparkView(chosen)&&!carparkSpot?'beach-filmer':chosen;
 if(preset){
  const shoreX=p.x+24;
  const profile=settings.profile;
  const shoreZ=profile?breakEnvironment.worldZ(shoreX,reefLine(profile.id,shoreX)+coastalShoreOffset(profile.id,shoreX,profile.length)+4):p.z+75;
  // On a real coast laid along the reef (Temae), film from its real sand, in sight of the rider (beach-film.ts).
  const film=profile?breakEnvironment.realFilm:undefined;
  // Its long lens focused on the rider: the far shore soft, the scene antialiased (air-lens.ts steady).
  const filmerCam=(preset==='beach-filmer'||preset==='beach-zoom')&&!!film?.filmer;
  if(preset==='beach-follow'||preset==='beach-filmer'||preset==='judges-tower'||preset==='beach-zoom')beachLensBlur=film?.blur??0;
  else if(carparkSpot)beachLensBlur=CARPARK.blur;
  // (The trick cam's crash zoom: a long lens's depth of field, the far coast soft behind him.)
  else if(preset===TRICK_CAM_VIEW)beachLensBlur=TRICK_CAM.blur*trickZoom;
  // The filmer lines the rider up with the far coast's towns (Temae: Papeete), from as far up the beach as that takes.
  // (It stands on the sand: not up a bank in the trees, where the beach ends in a wooded rise.)
  const filmerSpot=(x:number,z:number)=>{const eye=film!.filmer!.eye,b=film!.beach(x,z,eye);return b&&b[1]-eye<=FILMER_SAND?b:undefined;};
  const filmCoast=film?{beach:filmerCam?filmerSpot:(x:number,z:number)=>film.beach(x,z),sees:film.sees,clear:beachClearance.clear,toward:filmerCam?film.toward:undefined}:undefined;
  const beach=film&&filmCoast&&profile?(filmerCam?beachFilmer:beachFilm).update(p.x,[p.x,p.y,p.z],filmCoast,x=>breakEnvironment.worldZ(x,reefLine(profile.id,x)),film.ahead):undefined;
  // Elsewhere (Snapper), on the sand at the water's edge in from the shoreline estimate, in front of the beachfront
  // buildings rather than back among them (shoreline-spot.ts); the estimate itself where no real ground is known.
  // At Cloudbreak and Teahupoʻo the judges' tower stands out on the reef (reef-judging-towers.ts): its shot films from its deck.
  const towerEye=preset==='judges-tower'?reefTowers.eye:undefined;
  const beachView=preset==='beach-follow'||preset==='beach-filmer'||preset==='judges-tower'&&!towerEye||preset==='beach-zoom';
  let sand:{x:number;z:number;y:number}|undefined;
  if(!beach&&beachView){
   const spot=shorelineSpot(z=>breakEnvironment.groundSeenAt(shoreX,z),shoreZ,p.z);
   if(spot)sand=beachSpotHeld={x:shoreX,...spot};
   else if(breakEnvironment.groundSeenAt(p.x,p.z)!==undefined){
    // No beach straight in (Duranbah's river mouth, the Tweed behind): the last spot on the sand, the filmer panning
    // from the end of the beach; else the nearest beach along the coast, looked for once a stretch of ride.
    if(beachSpotHeld&&Math.abs(beachSpotHeld.x-shoreX)>SHORELINE_SPOT.aside)beachSpotHeld=undefined;
    if(!beachSpotHeld&&(beachSpotSearchedAt===undefined||Math.abs(beachSpotSearchedAt-shoreX)>SHORELINE_SPOT.aside/2)){
     beachSpotSearchedAt=shoreX;beachSpotHeld=nearestShoreSpot((x,z)=>breakEnvironment.groundSeenAt(x,z),shoreX,p.z,Math.sign(shoreZ-p.z)||1);
    }
    sand=beachSpotHeld;
   }
  }
  // The beach filmer there stands where it can see the rider, and cuts to the next stand down the beach once they're
  // well past or the land is in the way (FILMER_STAND). With none in sight it stands in from the rider, or (Duranbah's
  // river mouth) where it was: never back at the shoreline estimate over the Tweed, and never walking with the ride.
  if(!beach&&(preset==='beach-filmer'||preset==='beach-zoom')){
   const [sx,sz]=breakEnvironment.parallax,ground=(x:number,z:number)=>breakEnvironment.groundSeenAt(x,z),rider=[p.x,p.y+1,p.z];
   // (The houses and palms, a longer check, now and then for a stand kept; always for a new one.)
   const scenery=++filmerChecks%20===0;
   const sees=(from:readonly number[],to:readonly number[])=>landClear(ground,from,to)&&(!scenery||beachClearance.clear(from,to));
   const held=filmerStand&&[filmerStand.x+sx,filmerStand.y,filmerStand.z+sz],now=performance.now()/1000;
   // (Not where the wave has come in to the sand: from there it films its back.)
   const landward=Math.sign(gameCameraBeachZ(p.x)-p.z)||1,reached=(at:readonly number[])=>waveReachedStand(at[2],sampleTravellingWave(at[0],2/7,time,rideWave)[2],landward);
   if((!held||!keepsStand(held,rider,sees)||reached(held))&&now-filmerLooked>=FILMER_STAND.retry){
    filmerLooked=now;let found:typeof filmerStand;
    for(let a=FILMER_STAND.ahead;a>=FILMER_STAND.nearest&&!found;a-=FILMER_STAND.step){
     const x=p.x+a,from=profile?breakEnvironment.worldZ(x,reefLine(profile.id,x)+coastalShoreOffset(profile.id,x,profile.length)+4):p.z+75;
     const s=shorelineSpot(z=>ground(x,z),from,p.z),at=s&&[x,s.y,s.z];
     if(at&&landClear(ground,at,rider)&&beachClearance.clear(at,rider)&&!reached(at))found={x:x-sx,y:s.y,z:s.z-sz};
    }
    filmerStand=found??(sand?{x:sand.x-sx,y:sand.y,z:sand.z-sz}:filmerStand);
   }
   if(filmerStand)sand={x:filmerStand.x+sx,y:filmerStand.y,z:filmerStand.z+sz};
  }
  if(carparkSpot)gameCameraShore.set(...carparkSpot);
  else if(beach)gameCameraShore.set(...beach);else gameCameraShore.set(sand?.x??shoreX,sand?.y??5,sand?.z??shoreZ);
  if(towerEye)gameCameraShore.set(towerEye.x,towerEye.y-JUDGES_TOWER.up,towerEye.z);
  if(beachView)broadcastBeach={id:profile?.id??'',distance:Math.hypot(gameCameraShore.x-p.x,gameCameraShore.z-p.z)};
  gameCameraShoulder.fromArray(sampleTravellingWave(p.x+Math.max(14,input.height*3),.08,time,rideWave));
  // The shoulder jetski rides further up, on the wave's own unbroken shoulder ahead.
  if(preset==='shoulder-jetski')gameCameraShoulderFace.fromArray(sampleTravellingWave(p.x+Math.max(SHOULDER_JETSKI.ahead,input.height*SHOULDER_JETSKI.aheadHeights),SHOULDER_JETSKI.u,time,rideWave));
  // The apex: just ahead of the peel, where the lip starts to pitch into the barrel.
  gameCameraApex.fromArray(sampleTravellingWave(peelPosition(waveLifecycle(time,rideWave).peelTime,rideWave)+2,3/7,time,rideWave));
  // Bottom turn toward the lip: low on the face with the rail loaded, or climbing.
  const lipFocus=surfMotion&&isDynamic(surfMotion)&&!surfMotion.reason&&surfMotion.aerial.phase==='grounded'&&!surfMotion.barrel.inside
   ?(1-smooth(.19,.25,surfMotion.u))*Math.min(1,Math.max(Math.abs(surfMotion.bank)/.45,surfMotion.velocityAcross>1?1:0)):0;
  const carveFocus=surfMotion&&isDynamic(surfMotion)&&!surfMotion.reason&&surfMotion.aerial.phase==='grounded'?Math.max(smooth(.15,.5,Math.abs(surfMotion.bank)),smooth(.35,.8,surfMotion.power)):0;
  // A move under way, for the Carpark view's zoom: a lip move or face trick, a power carve, an air, the tube.
  const ridden=surfMotion&&isDynamic(surfMotion)&&!surfMotion.reason&&!surferLab.wipeout.active?surfMotion:undefined;
  const move=!!ridden&&(tailFlairActive(ridden.tailFlair)||ridden.aerial.phase!=='grounded'||ridden.barrel.inside||ridden.power>.35);
  // (A landmark the jetski frames: world, as wave-local before mirroring.)
  const landmark=breakEnvironment.frameLandmark(gameCameraLandmark);if(landmark)landmark.x*=handedness;
  // The shoreline drone climbs over the set's waves rolling in between it and the rider: their crests where
  // its sightline crosses them (its own x, just down the line, and the rider's), now and 0.6 s on as they roll in.
  shoreDroneCrests.length=0;
  if(preset==='shore-drone')for(let k=0;k<4;k++){lineupCrestsAhead(settings,lastSwellFrame,k<2?p.x+SHORE_DRONE.ahead:p.x,k&1?.6:0,shoreDroneScratch);for(const v of shoreDroneScratch)shoreDroneCrests.push(v);}
  // The jetski on the wave ahead rides that wave's crest, where it is level with the rider (just down the line).
  else if(preset==='set-jetski'){lineupCrestsAhead(settings,lastSwellFrame,p.x+SET_JETSKI.ahead,0,shoreDroneScratch);for(const v of shoreDroneScratch)shoreDroneCrests.push(v);}
  // The jetski filmer stays on the rider's side of the next wave in (halfway to it at most).
  else if(preset==='jetski-filmer'||preset==='jetski-angled'||preset==='drone-angled'||preset===TRICK_CAM_VIEW){if(--jetskiFilmerCrestsAge<=0){jetskiFilmerCrestsAge=10;lineupCrestsAhead(settings,lastSwellFrame,p.x,0,jetskiFilmerCrests);}for(const v of jetskiFilmerCrests)shoreDroneCrests.push(v);}
  // And the ridden wave's own crest where it hovers.
  if(preset==='shore-drone'){const column=travellingWaveColumn(p.x+SHORE_DRONE.ahead,time,rideWave);shoreDroneFront[0]=-Infinity;shoreDroneFront[1]=-Infinity;
   for(let j=0;j<=24;j++){const q=sampleTravellingWaveAt(column,j/24);if(q[1]>shoreDroneFront[1]){shoreDroneFront[1]=q[1];shoreDroneFront[0]=q[2];}}}
  // The skate cam: his travel over the wave (along the line, and up or down the face as far as that carries him across
  // the water: the face's own slope where he is), on the water only, so a spin, an air or a wipeout never turns it.
  const skate=preset===SKATE_CAM_VIEW,skating=skate&&surfMotion&&isDynamic(surfMotion)&&!surfMotion.reason&&!surferLab.wipeout.active&&!input.airborne?surfMotion:undefined;
  skateWave=skate?rideWave:undefined;
  if(skating){
   const c=travellingWaveColumn(p.x,time,rideWave),a=sampleTravellingWaveAt(c,Math.min(1,skating.u+.03)),b=sampleTravellingWaveAt(c,Math.max(0,skating.u-.03));
   const f=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])||1;
   skateTravel.set(skating.velocityAlong+skating.velocityAcross*(a[0]-b[0])/f,0,skating.velocityAcross*(a[2]-b[2])/f);
  }
  // The FPV drone: what the ride is doing (its angle is picked by it), and the ridden wave to keep out of.
  const drone=preset===DRONE_CAM_VIEW;droneWave=drone?rideWave:undefined;
  if(drone){
   const m=surfMotion,ridden=m&&isDynamic(m)?m:undefined,entry=m?.takeoff;
   droneMoment.entry=entry?.phase;droneMoment.rideAge=entry?entry.phase==='riding'?m!.age-entry.plantedAge:0:m?.age??0;
   droneMoment.along=ridden?ridden.velocityAlong:m?m.speed*Math.cos(m.heading):0;droneMoment.across=ridden?.velocityAcross??0;
   droneMoment.move=ridden&&tailFlairActive(ridden.tailFlair)?ridden.tailFlair.mode:undefined;
   droneMoment.tubeDepth=ridden?.barrel.depthPressure??0;droneMoment.wipeout=surferLab.wipeout.active||!!m?.reason;
  }
  cineView=filmedView(preset);
  gameCamera.update(preset,Object.assign(input,{drone:drone?droneMoment:undefined,droneWater:drone?droneWater:undefined,travel:skating?skateTravel:undefined,floor:skate?skateFloor:undefined,ground:gameCameraGround,lineStart:settings.profile?entryZone(settings.profile,'peak').x:undefined,shore:gameCameraShore,shoulder:gameCameraShoulder,shoulderFace:preset==='shoulder-jetski'?gameCameraShoulderFace:undefined,apex:gameCameraApex,time,lipFocus,carveFocus,landmark,lensFloor:filmerCam?film!.filmer!.lens:film?.lens,shoreCuts:!!beach&&!towerEye,backdrop:filmerCam&&film!.toward&&beach&&filmAlignment(beach,[p.x,p.y,p.z],film!.toward)<FILMER_BACKDROP?gameCameraBackdrop.set(...film!.toward):undefined,foreground:shoreDroneCrests,waveFront:preset==='shore-drone'?shoreDroneFront:undefined,beachZ:gameCameraBeachZ,seenGround:gameCameraGroundSeen,move,trickZoom,trickHalf:trickCam.half}) as GameCameraInput,dt,snap||paused);
  camera.position.copy(gameCamera.position);orbit.target.copy(reducedMotion.matches?gameCamera.target:gameCamera.aim); // handheld sway off for reduced motion
  // Convert the fitted unobscured vertical field back to the full viewport.
  // (The pop-up's rush and an air's lens punch open the frame by degrees: none crash-zoomed in on a trick.)
  camera.fov=2*Math.atan(Math.tan((gameCamera.fov+((reducedMotion.matches?0:6*entryRush)+airFov)*(1-trickZoom))*Math.PI/360)*innerHeight/freeHeight)*180/Math.PI;
  camera.updateProjectionMatrix();camera.up.copy(gameCamera.up);camera.lookAt(orbit.target); // (up: the jetski filmer's roll on the swell, the FPV drone's banking)
  cameraReadout.textContent=broadcasting?`Broadcast · ${broadcastDirector.label}`:drone?`FPV drone · ${gameCamera.droneShot}`:GAME_CAMERA_PRESETS.find(view=>view.value===preset)!.label;
  cameraReadout.dataset.preset=preset;
  cameraReadout.dataset.distance=String(camera.position.distanceTo(orbit.target));
  cameraReadout.dataset.airborne=String(input.airborne);
  return;
 }
 delete cameraReadout.dataset.preset;
 surfCamera.update(input,dt,snap||paused);
 camera.position.copy(surfCamera.position);orbit.target.copy(surfCamera.target);
 const coastShot=!input.giantBarrel&&cameraControl.value==='coastal'&&(input.tube??0)<.5&&!(surfMotion&&isDynamic(surfMotion)&&isAirborne(surfMotion.aerial));
 if(input.airborne)coastalCameraBlend=0;
 const coastWeight=coastShot?1:0;coastalCameraBlend=snap||paused?coastWeight:coastalCameraBlend+(coastWeight-coastalCameraBlend)*(1-Math.exp(-dt*5));
 if(coastalCameraBlend>.001){
  if(settings.profile?.id==='snapper'){coastalCameraPosition.set((p.x+32)*handedness,p.y+24,p.z+24);coastalCameraTarget.set((p.x+4)*handedness,p.y+2,p.z+7);}
  else {coastalCameraPosition.set((p.x+22)*handedness,p.y+6,p.z+14);coastalCameraTarget.set((p.x-3)*handedness,p.y+2,p.z+6);}
  camera.position.lerp(coastalCameraPosition,coastalCameraBlend);orbit.target.lerp(coastalCameraTarget,coastalCameraBlend);
 }
 const entry=surfMotion?.takeoff;
 const paddleView=superFollow?0:entry?.phase==='paddling'||entry?.phase==='popup'?1:entry?.phase==='riding'?1-smooth(0,1.5,surfMotion!.age-entry.plantedAge):0;
 if(paddleView>0){
  // Look back from the open shoulder as the lip folds; a shoreward camera
  // looks straight through the opaque curtain during a low pop-up.
  const shoulder=entry?.phase==='paddling'?1-smooth(12,26,entry.gap):1;
  camera.position.lerp(new THREE.Vector3((p.x+4+shoulder*2)*handedness,p.y+4-shoulder*3.4,p.z+8-shoulder*7.2),paddleView);
  orbit.target.lerp(new THREE.Vector3(p.x*handedness,p.y+.3,p.z),paddleView);
 }
 if(flair&&!superFollow){
  const frame=tailFlairFrame(surfMotion!.x,time,rideWave,flair),chase=tailFlairFollow(p,frame.along,frame.face,handedness);
  const weight=flair.phase==='reentry'?flair.weight:1;
  camera.position.lerp(chase.position,weight);orbit.target.lerp(chase.target,weight);
 }
 camera.up.set(0,1,0);camera.lookAt(orbit.target);
 const shotLabel=input.airborne?surfCamera.shot.phase:flair?'Lip slide · follow':coastShot?'Coastal surf · geography':hiddenPath.phase==='riding'?'12 metre set · surf follow':input.style==='planning'?'Wide planning':(input.tube??0)>.7?'Tube · behind surfer':surfCamera.shot.phase;
 if(cameraReadout.textContent!==shotLabel)cameraReadout.textContent=shotLabel;
 cameraReadout.dataset.yaw=String(Math.atan2((camera.position.x-orbit.target.x)*handedness,camera.position.z-orbit.target.z));
 cameraReadout.dataset.distance=String(camera.position.distanceTo(orbit.target));
 cameraReadout.dataset.airborne=String(input.airborne);
 cameraReadout.dataset.elevation=String(Math.atan2(camera.position.y-orbit.target.y,Math.hypot(camera.position.x-orbit.target.x,camera.position.z-orbit.target.z)));
}
for(const id of ['surfer-enabled','surfer-offset','surfer-line','surfer-heading','surfer-probes'])document.getElementById(id)!.addEventListener('input',()=>updateSurfer());
document.getElementById('surfer-focus')!.addEventListener('click',focusSurfer);
function previewSurfer(imported=false){
 stopRide();
 time=40/(settings.waveSpeed/3.6)+29/settings.speed;
 // Keep the complete test within the timeline for every speed preset.
 if(!settings.profile)time=Math.min(59,time);
 if(!paused)togglePause();
 (document.getElementById('surfer-enabled') as HTMLInputElement).checked=true;
 (document.getElementById('surfer-probes') as HTMLInputElement).checked=false;
 for(const [id,value] of [['surfer-offset',settings.profile?'16':'6'],['surfer-line',imported?'.175':'.20'],['surfer-heading','0']])(document.getElementById(id) as HTMLInputElement).value=value;
 updateWave();focusSurfer();
 if(imported&&!usesSurfCamera()){const p=surferLab.position;camera.position.set((p.x+4)*handedness,p.y+2,p.z+6.5);orbit.update();}
}
document.getElementById('surfer-reset')!.addEventListener('click',()=>previewSurfer());
document.getElementById('surfer-preview')!.addEventListener('click',()=>{
 previewSurfer(true);
});
/** Mirror the wave about its peak at A-frame breaks (see isAFrameBreak). */
function updateAFrame(){
 const on=!!settings.profile&&isAFrameBreak(settings.profile.id)&&!rideFinish.active;
 aFrameMirror.update(on,on?aFramePeak(settings):0);
}
const reefDrawSample:ReefDrawSample={draw:0};
// The wave sheet's inputs for this frame's rebuild (updateWave), so a column can be built again later in the frame.
const sheet:WaveSheetFrame={stride:1,pocket:0,time:0,hiddenFocus:0,hiddenVisibility:0,xStart:0,xEnd:0,lipImpact:undefined,frame:undefined,seaLevel:0};
const sheetArrays={positions,foamWeights,surfaceFlow,surfaceLead,crest:crestFrame};
/** Builds column i of the wave sheet (crest sample i, every row across the face) from this frame's inputs. */
function buildWaveColumn(i:number){
 buildWaveSheetColumn(i,nx,nu,settings,sheet,sheetArrays,reefDrawSample,hiddenBackwashCut);
 waveColumns.record(i,positions,i*(nu+1)*3,(i*(nu+1)+nu+1)*3,3*sheet.stride);
}
/** Sets this frame's sheet inputs and starts the rebuild of its columns (in view, or due in turn): in the worker when it
 * can (true; finishWaveSheet collects them), else not yet (false: updateWave builds them). */
function beginWaveSheet(cullOffscreen:boolean,lipImpact:LipDeformationImpact|undefined,secretWave:boolean){
 finishWaveSheet();
 const stride=surfaceStyle.value>=2?2:1,pocket=peelPosition(waveLifecycle(time,settings).peelTime,settings);
 // (This rebuild's inputs, kept for buildWaveColumn: a camera cut later in the frame builds what it brings into view.)
 sheet.stride=stride;sheet.pocket=pocket;sheet.time=time;sheet.seaLevel=ocean.position.y;
 sheet.hiddenFocus=['riding','returning','failed'].includes(hiddenPath.phase)?surfMotion?.x??hiddenPath.entrance:hiddenPath.entrance;
 sheet.hiddenVisibility=studioWorld?0:hiddenPath.visibility; // (none while there's no secret wave: the per-vertex cut is skipped)
 sheet.xStart=crestSampleX(0,nx,pocket);sheet.xEnd=crestSampleX(nx,nx,pocket);
 sheet.lipImpact=secretWave?undefined:lipImpact;
 // Column-constant wave terms (section lookup, barrel size, lip timing, foam pulse) are
 // evaluated once per crest sample, not per vertex; output is bit-identical (bench/wave-frame.bench.ts).
 sheet.frame=waveLifecycle(time,settings);sheet.hand=handedness;crestFrame.refZ=sheet.frame.z;crestFrame.hand=handedness;
 if(cullOffscreen)waveViews??=[wave,aFrameMirror.copyOf(wave)!];
 waveColumns.begin(camera,waveViews??[],time,cullOffscreen);
 // (The main loop's rebuild only: a rebuild of every column for a scrub or a setting is built here, at once. So is
 // the secret wave's, whose cut through its backwash lives on this thread.)
 if(!cullOffscreen||!waveSheetHost?.ready||sheet.hiddenVisibility>0)return false;
 const due:number[]=[];for(let i=0;i<=nx;i+=stride)if(waveColumns.due(i,stride))due.push(i);
 return waveSheetHost.post(sheet,settings,Int32Array.from(due),geometry.index===arcadeIndex?2:1);
}
let sheetBoundaryCut=0,sheetPosted=0,seaInWorker=false;
// (Dev: __breakwaterDev.waveSheet({verify:true}) builds each of the worker's frames again here and compares them, bit for bit.)
const sheetChecks={on:false,frames:0,columns:0,seas:0,mismatches:0,first:''};
function verifyWaveSheet(columns:Int32Array,sea?:SeaFrame){
 const bits=(a:Float32Array)=>new Uint32Array(a.buffer,a.byteOffset,a.length),stride=sheet.stride,row=nu+1;
 const copy={positions:Float32Array.from(positions),foamWeights:Float32Array.from(foamWeights),surfaceFlow:Float32Array.from(surfaceFlow),surfaceLead:Float32Array.from(surfaceLead)};
 const differ=(name:string,a:Float32Array,b:Float32Array,from:number,to:number)=>{const x=bits(a),y=bits(b);for(let k=from;k<to;k++)if(x[k]!==y[k]){sheetChecks.mismatches++;sheetChecks.first||=`${name}[${k}] ${a[k]} vs ${b[k]}`;return;}};
 for(const i of columns){
  buildWaveSheetColumn(i,nx,nu,settings,sheet,copy,{draw:0},hiddenBackwashCut);
  differ('position',positions,copy.positions,i*row*3,(i+1)*row*3);differ('foam',foamWeights,copy.foamWeights,i*row,(i+1)*row);
  differ('flow',surfaceFlow,copy.surfaceFlow,i*row*3,(i+1)*row*3);differ('lead',surfaceLead,copy.surfaceLead,i*row,(i+1)*row);
  const e=new Float32Array(6);columnExtent(positions,i*row*3,(i*row+row)*3,3*stride,e,0);differ('extent',sheetExtent.subarray(i*6,i*6+6),e,0,6);
  sheetChecks.columns++;
 }
 const d=new Float32Array(surfaceDistance.length),along=new Float32Array(surfaceAlong.length);updateWaveSurfaceDistance(positions,d,nx,nu,stride,0,nx,crestFrame,along);
 differ('distance',surfaceDistance,d,0,d.length);differ('along',surfaceAlong,along,0,along.length);
 const n=new Float32Array(positions.length),index=geometry.index!;computeNormalsInto(positions,index.array,index.count,n);differ('normal',sheetNormals!,n,0,n.length);
 {const f=new Float32Array(foamPositions.length);buildFoamDroplets(f,0,foamCount,foamCount,sheet.time,settings,sheet.frame!);differ('foam droplets',foamPositions,f,0,f.length);}
 if(sea){
  const p=oceanGeometry.attributes.position.array as Float32Array,q=oceanGeometry.attributes.normal.array as Float32Array,a=Float32Array.from(p),b=new Float32Array(q.length);
  buildSeaSurface(a,b,oceanGeometry.index!.array,OCEAN_GRID,sea.frame,sea.time,sea.seaLevel,sea.lower,sea.xStart,sea.xEnd,settings,sea.slope);
  differ('sea',p,a,0,a.length);differ('sea normal',q,b,0,b.length);sheetChecks.seas++;
 }
 sheetChecks.frames++;
}
/** Collects the worker's columns of this frame's sheet (beginWaveSheet), finishing it as updateWave would have: before
 * anything reads the sheet (the barrel camera, the frame's draw). If the worker has failed, builds them here. */
function finishWaveSheet(){
 if(!waveSheetHost?.busy)return;
 const waitStart=performance.now(),result=waveSheetHost.finish()!;
 profiler.record('Wave sheet wait',performance.now()-waitStart);
 const start=performance.now(),stride=sheet.stride;
 if(result.ok){
  for(const i of result.columns)waveColumns.recorded(i);foamGeometry.attributes.position.needsUpdate=true;
  if(import.meta.env.DEV&&sheetChecks.on)verifyWaveSheet(result.columns,result.seaOk?result.sea:undefined);
 }
 // (It failed: the same columns again, here, from the same inputs.)
 else{for(const i of result.columns)buildWaveColumn(i);updateWaveSurfaceDistance(positions,surfaceDistance,nx,nu,stride,0,nx,crestFrame,surfaceAlong);computeVertexNormalsFast(geometry);
  buildFoamDroplets(foamPositions,0,foamCount,foamCount,sheet.time,settings,sheet.frame!);foamGeometry.attributes.position.needsUpdate=true;}
 if(result.sea){if(result.seaOk){oceanGeometry.attributes.position.needsUpdate=true;oceanGeometry.attributes.normal.needsUpdate=true;}else buildSea(result.sea);}
 const offshoreEdge=waveColumns.minZ(stride); // (columns out of view keep their last extent)
 seaEdge=offshoreEdge; // next frame's swell train starts seaward of this
 openOceanUniforms.ooBoundary.value=offshoreEdge-sheetBoundaryCut;nagiOceanUniforms.noBoundary.value=webOceanUniforms.eoBoundary.value=openOceanUniforms.ooBoundary.value;
 const a=geometry.attributes;a.surfaceDistance.needsUpdate=a.surfaceAlong.needsUpdate=a.surfaceFlow.needsUpdate=a.foamWeight.needsUpdate=a.position.needsUpdate=a.normal.needsUpdate=true;
 profiler.record('Wave shape',sheetPosted+performance.now()-start);profiler.record('Wave sheet worker',waveSheetHost.diagnostics.build);
}
/** Each frame before rendering: the see-through mode, and the copy sized to the frame. 'screen' needs the frame drawn into
 * a texture, as it is while Clearwater's glare runs (else it goes straight to the screen and three's pass draws it). */
function chooseSeeThrough(){
 const wanted=seeThroughOverride==='screen'||seeThroughOverride==='three'?seeThroughOverride:graphics.tier.screenRefraction?'screen':'three';
 const mode:SeeThroughMode=wanted==='screen'&&clearwaterUniforms.cwEnabled.value>.5&&!rideFinish.active?'screen':'three';
 if(mode!==seeMode){seeMode=mode;setWaterSeeThrough(water,seeThroughAmount,seeMode);}
 seeThroughCopy.backScale=backScaleOverride??graphics.tier.backFaces;
 seeThroughCopy.prepare(seeMode==='screen');
}
/** After the camera has moved this frame: builds the wave columns now in view that the rebuild left for later (a cut). */
function catchUpWaveSheet(){
 finishWaveSheet();
 if(!waveViews||!waveColumns.catchUp(camera,waveViews,buildWaveColumn,sheet.stride))return;
 crestFrame.refZ=sheet.frame!.z;crestFrame.hand=handedness;updateWaveSurfaceDistance(positions,surfaceDistance,nx,nu,sheet.stride,0,nx,crestFrame,surfaceAlong);
 const a=geometry.attributes;a.surfaceDistance.needsUpdate=a.surfaceAlong.needsUpdate=a.surfaceFlow.needsUpdate=a.surfaceLead.needsUpdate=a.foamWeight.needsUpdate=a.position.needsUpdate=true;
 computeVertexNormalsFast(geometry);
}
function updateWave(updateRider=true,cullOffscreen=false){
 const reefVisible=hasBreakScenery(settings.profile?.id)&&reefControls.querySelector<HTMLInputElement>('#reef-visible')!.checked;
 breakEnvironment.configure(settings.profile?.id,settings.profile?.length??480,handedness,rideFinish.active?undefined:settings);
 suckShelfVisual.configure(settings.secret||rideFinish.active?undefined:settings.profile);suckShelfVisual.root.visible=reefVisible;
 if(camera.far!==breakEnvironment.viewDistance){camera.far=breakEnvironment.viewDistance;camera.updateProjectionMatrix();}
  breakEnvironment.root.visible=reefVisible&&!(rideFinish.active&&rideFinish.id==='cloudbreak');breakEnvironment.uniforms.reefShape.value.x=reefVisible?1:0;breakEnvironment.update(time,camera.position.y,false,{x:camera.position.x*handedness,z:camera.position.z});
 const reefDescription=settings.profile?BREAK_GEOGRAPHY[settings.profile.id].description:'Choose a break to explore its seabed and coastal geography.';
 wavePoolStage?.update(settings,handedness,camera,renderer,time);
 updateAFrame();
 if(wavePoolStage){
  const bottom=breakEnvironment.uniforms;
  bottom.reefShape.value.set(1,0,handedness,.9);
  bottom.reefBottom.value.set(0,1);
  bottom.reefPoolInverse.value.copy(wavePoolStage.root.matrixWorld).invert();
 }
 {const disabled=!hasBreakScenery(settings.profile?.id);reefControls.querySelectorAll<HTMLButtonElement>('button').forEach(button=>{if(button.disabled!==disabled)button.disabled=disabled;});}
 heatControls.hidden=!settings.profile||isFreeSurf;
 careerLinks.hidden=isFreeSurf;
 finishPreview.disabled=!hasBreakFinale(settings.profile?.id);
 if(!hasBreakFinale(settings.profile?.id))finishInvite?.remove();
 const reefText=reefControls.querySelector('#reef-description')!;if(reefText.textContent!==reefDescription)reefText.textContent=reefDescription;

 const updateStart=performance.now();
 // The wind at the wave: the weather's, or a break's ever-present trades (trade-winds.ts surfZoneWind: Beran's).
 const wind=surfZoneWind(settings.profile?.id,weatherWind(weatherSelection,handedness,forecastWind)),sea=seaWind(settings.profile?.id,wind);
 clearwaterUniforms.cwChop.value=surfZoneChop(settings.profile?.id,wind);
 // The open sea's wind: a trade-wind break's trades (trade-winds.ts), or the local wind when stronger.
 openOceanWind.set(sea.wind[0]*handedness,sea.wind[1]);nagiOceanUniforms.noTrade.value=sea.trade;nagiOceanUniforms.noInside.value=sea.inside;nagiOceanUniforms.noTradeDeep.value=sea.deep;
 // (Few whitecaps inside the line the set breaks on: the broken waves have cleaned that water.)
 setNagiBreakLine(nagiOceanUniforms,wavePoolStage?undefined:rideWaveSettings(),handedness,aFrameMirror.root.visible);
 webOceanUniforms.eoTrade.value=sea.trade;webOceanUniforms.eoInside.value=sea.inside;webOceanUniforms.eoTradeDeep.value=sea.deep;
 surferLab.wind=wind;
 const v5=surfaceStyle.value===3,enhancedWhitewater=enhancedWhitewaterForStyle(surfaceStyle.value),gust=v5?visualWindGust(time):1;
 const visualWind:readonly [number,number]=v5?[wind[0]*gust,wind[1]*gust]:wind;
 surfaceWind.value.set(visualWind[0]*handedness,visualWind[1]);
 oceanWater.surfaceWind.value.copy(surfaceWind.value);
 hiddenVisual.water.surfaceStyle.value=surfaceStyle.value;
 hiddenVisual.water.waveClarity.value=waveClarity.value;
 setWaterSeeThrough(hiddenVisual.water.material,seeThroughAmount,seeMode);
 hiddenVisual.water.surfaceWind.value.copy(surfaceWind.value);
 const effectsWave=studioWorld?.settings??rideWaveSettings();
 const lipHit=studioWorld?studioWorld.lipHit:superAirReplay.active?superAirReplay.lipCrossing:surfMotion&&isDynamic(surfMotion)?surfMotion.aerial.lipCrossing:undefined;
 const lipAge=lipHit?.touchdownTime===undefined?-1:time-lipHit.touchdownTime;
 // The impulse travels with this patch of water, not with the surfer. It
 // reshapes the actual lit mesh while leaving the lower planing face intact.
 const lipImpact:LipDeformationImpact|undefined=lipHit&&lipAge>=0&&lipAge<LIP_DEFORMATION_LIFETIME?{
  center:sampleTravellingWave(lipHit.position[0],lipHit.u,time,effectsWave),normal:lipHit.normal,age:lipAge,strength:1
 }:undefined;
 // The sheet's columns go to the worker now, built while the spray, the surfer and the HUD are worked out.
 const postStart=performance.now(),sheetInWorker=beginWaveSheet(cullOffscreen,lipImpact,!!effectsWave.secret);sheetPosted=performance.now()-postStart;seaInWorker=sheetInWorker;
 if(!studioWorld)hiddenVisual.update(time,hiddenPath,surfMotion?.x??hiddenPath.entrance,settings,effectsWave.secret?lipImpact:undefined);else hiddenVisual.root.visible=false;
 forkVisual.water.surfaceStyle.value=surfaceStyle.value;forkVisual.water.waveClarity.value=waveClarity.value;forkVisual.water.surfaceWind.value.copy(surfaceWind.value);
 setWaterSeeThrough(forkVisual.water.material,seeThroughAmount,seeMode);
 if(!studioWorld){prepareFork();forkVisual.update(time,waveFork);}else forkVisual.root.visible=false;
 barrelSpit.update(time,effectsWave,innerHeight*renderer.getPixelRatio(),visualWind,v5,spitBurst);
 barrelSpit.mesh.visible=barrelSpit.mesh.visible&&(byId('surface') as HTMLSelectElement).value==='water';
 crestSpray.update(time,effectsWave,innerHeight*renderer.getPixelRatio(),visualWind,v5,reefLook?reefFace(effectsWave.profile?.id).feather:0,reefFeatherWind(wind,REEF_LOOK.featherCalm));
 crestSpray.mesh.visible=(byId('surface') as HTMLSelectElement).value==='water';
 chandeliers.update(time,effectsWave);
 chandeliers.mesh.visible&&=crestSpray.mesh.visible;
 // (A crumbling lip feathers at any water style: Beran's, wave.ts RAGGED_LIP; the user's photo of it.)
 arcadeCrest.mesh.visible=(surfaceStyle.value>=2||!!raggedLip(effectsWave))&&(byId('surface') as HTMLSelectElement).value==='water';
 // (Beran's crest feathers in full: tall ribbons streaming off the whole leading crest, at any water style, riding
 // its lip as it throws: arcade-crest.ts LIP_FEATHER.)
 // (V6 · Reef: little of it in still air, all of it in a wind, reefFeatherWind; a ragged lip keeps its own.)
 if(arcadeCrest.mesh.visible)arcadeCrest.update(time,effectsWave,visualWind,v5||!!raggedLip(effectsWave),raggedLip(effectsWave)?2.2:1,!!raggedLip(effectsWave),reefLook&&!raggedLip(effectsWave)?reefFeatherWind(wind,REEF_LOOK.featherCalm):1);
 // (V4 · LV curtain only: its mist streaming back off the crest, wherever the curtain throws.)
 crestMist.mesh.visible=lvCurtain&&!effectsWave.secret&&!performanceWave(effectsWave.profile?.id)&&(byId('surface') as HTMLSelectElement).value==='water';
 if(crestMist.mesh.visible)crestMist.update(time,effectsWave,visualWind);
 // (V5 · Wind & light at the heavy reefs: spray torn off the lip, blown up and back over the crest in tall plumes.)
 // (Only in an offshore or cross-shore wind: an onshore one blows no plumes back off the lip, water-v5.ts v5VeilWind.)
 const heavyCurtain=v5Curtain(surfaceStyle.value,effectsWave.profile?.id),veilGain=(heavyCurtain?.veil??0)*v5VeilWind(wind);
 lipVeil.mesh.visible=veilGain>0&&!effectsWave.secret&&crestSpray.mesh.visible;
 if(lipVeil.mesh.visible){lipVeil.material.uniforms.mistGain.value=veilGain;lipVeil.update(time,effectsWave,visualWind);}
 // The explosion behind the curl: B, the impact wall, at Beran or with ?explosion=b; A, the whitewater pool's own,
 // elsewhere or with ?explosion=a (and on the secret set).
 const wallExplosion=!effectsWave.secret&&(explosionChoice==='b'||explosionChoice!=='a'&&!!raggedLip(effectsWave));
 impactWhitewater.update(time,effectsWave,innerHeight*renderer.getPixelRatio(),wind,Math.min(1,surfaceStyle.value),enhancedWhitewater,undefined,wallExplosion?1:0);
 if(wallExplosion){impactWall.update(time,effectsWave,wind);impactWall.mesh.visible&&=(byId('surface') as HTMLSelectElement).value==='water';}
 else impactWall.mesh.visible=false;
 impactWhitewater.mesh.visible=impactWhitewater.mesh.visible&&(byId('surface') as HTMLSelectElement).value==='water';
 {const arms=effectsWave.secret?undefined:activeSectionWhitewater(time,effectsWave);
  sectionWhitewater.forEach((w,i)=>{const source=arms?(i===0?arms.down:arms.up):undefined;
   if(source&&source.reach>.5){w.update(time,effectsWave,innerHeight*renderer.getPixelRatio(),wind,Math.min(1,surfaceStyle.value),enhancedWhitewater,source);w.mesh.visible=w.mesh.visible&&impactWhitewater.mesh.visible;}
   else w.mesh.visible=false;});}
 // (NATURAL CREST: the lip crumbling ahead of the curl, none out on the shoulder; ?crest=natural.)
 crestCrumble.update(time,effectsWave,innerHeight*renderer.getPixelRatio(),visualWind,Math.min(1,surfaceStyle.value),enhancedWhitewater);
 crestCrumble.points.visible&&=!effectsWave.secret&&(byId('surface') as HTMLSelectElement).value==='water';
 poolClap.update(time,effectsWave,innerHeight*renderer.getPixelRatio(),Math.min(1,surfaceStyle.value),enhancedWhitewater);
 poolCrumble.update(time,effectsWave,innerHeight*renderer.getPixelRatio(),Math.min(1,surfaceStyle.value),enhancedWhitewater);poolCrumble.points.visible&&=isWavePool&&(byId('surface') as HTMLSelectElement).value==='water';poolClap.points.visible&&=(byId('surface') as HTMLSelectElement).value==='water';
 // The shared impact layer covers ordinary surfing. Add the main wave's own
 // placement only when that shared layer moves onto the secret set.
 if(effectsWave.secret){
  mainWaveExterior.update(time,settings,wind);
  mainWaveExterior.mesh.visible&&=(byId('surface') as HTMLSelectElement).value==='water';
 }else mainWaveExterior.mesh.visible=false;
 if(import.meta.env.DEV&&effectsWave.secret&&barrelAerosolLayer!=='all'){
  barrelSpit.mesh.visible&&=barrelAerosolLayer==='impact';
  crestSpray.mesh.visible&&=barrelAerosolLayer==='crest';
  arcadeCrest.mesh.visible&&=barrelAerosolLayer==='crest';
  impactWhitewater.mesh.visible&&=barrelAerosolLayer==='breaking';
  mainWaveExterior.mesh.visible&&=barrelAerosolLayer==='breaking';
 }
 profiler.record('Particles',performance.now()-updateStart-sheetPosted);
 const state=waveLifecycle(time,settings);
 lipState.value.set(peelPosition(state.peelTime,settings),smooth(.96,1,state.breaking));
 roundTubeUniform.value=roundTubeLook(settings.roundTube&&!settings.secret,!!performanceWave(settings.profile?.id)||!!bayWall(settings))?1:0;
 if(roundTubeUniform.value)setRoundTubeWater(settings.profile?.id);
 waveTubeView.value=surfMotion&&isDynamic(surfMotion)&&surfMotion.barrel.inside&&camera.position.distanceTo(previousRider)<14?1:0;
 // Waimea's shorebreak draining over the sand (break-pacing.ts): sand churned up its face from where it starts.
 {const sx=shoreyStartX(settings.secret?undefined:settings.profile);shoreSand.value.set(Number.isFinite(sx)?sx:0,30,Number.isFinite(sx)?1:0,0);}
 {// Waimea's Super Wedge speed pad on the face (super-wedge.ts), until ridden over.
  const pad=superWedgePad(settings),hit=surfMotion&&isDynamic(surfMotion)?surfMotion.superWedge:undefined;
  if(pad)superWedgePadUniform.value.set(pad.x0,pad.x1,pad.u0,pad.u1);
  superWedgeFx.value.set(pad&&surfMotion?1:0,hit&&surfMotion?Math.max(0,surfMotion.age-hit.at):-1);
 }
 const pocket=peelPosition(state.peelTime,settings),local=localWaveSettings(settings,pocket);
 const barrel=barrelDimensions(settings,pocket);
 barrelBounds.value.set(...barrelOpticsBounds(local));
 // (V4: the face's top, the crest's height just ahead of the curl, where its water starts to fall: water.ts reefFaceTop.)
 if(lvCurtain||v5Curtain(surfaceStyle.value,settings.profile?.id)){let top=1;for(const u of [.29,2.5/7,3/7])top=Math.max(top,sampleTravellingWave(pocket+12,u,time,settings)[1]);waveReef.reefFaceTop.value=top;}
 setText(byId('barrel-size'),`Hollow length ${barrel.depth.toFixed(1)} m · throw ${barrel.projection.toFixed(1)} m`);
 {const waveType=byId<HTMLSelectElement>('wave-type'),hollow=String(settings.hollow);if(waveType.value!==hollow)waveType.value=hollow;}
 updateSeaSurface(!paused);seaInWorker=false;
 {const lineupStart=performance.now();
  // (A bay's set at half strength: at full they hung down its face like a curtain.)
  clearwaterUniforms.cwFaceLines.value=reefLook&&!settings.secret?reefFace(settings.profile?.id).lines:faceLines(settings)?bayWall(settings)?.5:1:0;
  reefFaceUniform(clearwaterUniforms.cwReefFace.value,reefLook&&!settings.secret,settings.profile?.id,settings.height);clearwaterUniforms.cwFaceCalm.value=faceGlass(settings);waveReef.reefCrumble.value=raggedLip(settings)?.crumble??0;waveReef.reefLipStreaks.value=lvCurtain&&!performanceWave(settings.profile?.id)?1:v5Curtain(surfaceStyle.value,settings.profile?.id)?.curtain??0;
  // The beach cameras don't draw the set's waves rolling in between them and the rider (lineup-waves.ts `ahead`).
  const beachView=liveCameraView==='beach-follow'||liveCameraView==='beach-filmer'||liveCameraView==='judges-tower'||liveCameraView==='beach-zoom';
  lineupWaves.update(settings,lastSwellFrame,{time,camera,world:waveWorld,seaLevel:ocean.position.y,style:surfaceStyle.value,clarity:waveClarity.value,wind:surfaceWind.value,transmission:seeThroughAmount,seeThrough:seeMode,thickness:settings.thickness,pixelScale:innerHeight*renderer.getPixelRatio(),show:!rideFinish.active&&!studioWorld,ahead:!beachView});
  profiler.record('Lineup waves',performance.now()-lineupStart);}
 // Keep the larger hidden set and its landing zone inside the protected surf area.
 sheetBoundaryCut=hiddenVisual.root.visible?Math.abs(hiddenPath.branch?.secret?.offset??0)+150:0;
 if(!sheetInWorker){
 const shapeStart=performance.now(),stride=sheet.stride;
 for(let i=0;i<=nx;i+=stride)if(waveColumns.due(i,stride))buildWaveColumn(i);
 const offshoreEdge=waveColumns.minZ(stride); // (columns out of view keep their last extent)
 seaEdge=offshoreEdge; // next frame's swell train starts seaward of this
 openOceanUniforms.ooBoundary.value=offshoreEdge-sheetBoundaryCut;nagiOceanUniforms.noBoundary.value=webOceanUniforms.eoBoundary.value=openOceanUniforms.ooBoundary.value;
 crestFrame.refZ=sheet.frame!.z;crestFrame.hand=handedness;updateWaveSurfaceDistance(positions,surfaceDistance,nx,nu,stride,0,nx,crestFrame,surfaceAlong);
 geometry.attributes.surfaceDistance.needsUpdate=geometry.attributes.surfaceAlong.needsUpdate=true;
 geometry.attributes.surfaceFlow.needsUpdate=true;
 geometry.attributes.foamWeight.needsUpdate=true;
 profiler.record('Wave shape',sheetPosted+performance.now()-shapeStart);
 const normalStart=performance.now();
 geometry.attributes.position.needsUpdate=true;computeVertexNormalsFast(geometry);
 profiler.record('Wave normals',performance.now()-normalStart);
 }
 // (Built by the sheet's workers with the sheet when they build it: finishWaveSheet.)
 if(!sheetInWorker){buildFoamDroplets(foamPositions,0,foamCount,foamCount,time,settings,state);foamGeometry.attributes.position.needsUpdate=true;}
 marker.position.set(10,oceanSwell(10,18,time)*.5+.06,18);
 if((byId('barrel-marker') as HTMLInputElement).checked){
  const x=peelPosition(state.peelTime,settings)+1;
  const floor=sampleTravellingWave(x,.19,time,settings),tip=sampleTravellingWave(x,3/7,time,settings);
  marker.position.set(x,floor[1]+.06,(floor[2]+tip[2])*.5);
 }
 const timelineInput=byId('timeline') as HTMLInputElement;
 timelineInput.max=String(settings.profile?Math.max(60,40/(settings.waveSpeed/3.6)+29/settings.speed+breakPeelTime(settings.profile,breakPosition(settings.profile,1.1),settings.speed)):60);
 timelineInput.value=String(time);
 setText(byId('stage'),state.stage);
 waterTime.value=time;
 oceanWater.clock.value=time;
 water.thickness=settings.thickness;
 if(updateRider)updateSurfer();
 profiler.record('Update total',performance.now()-updateStart);
}
let droneAnchorX=0,droneAnchorZ=0;
function updateDroneFollow(){
 if(waveCloseout.carrying)return;
 if((document.getElementById('camera') as HTMLSelectElement).value!=='drone-orbit')return;
 const state=waveLifecycle(time,settings),x=peelPosition(state.peelTime,settings)*handedness;
 const dx=x-droneAnchorX,dz=state.z-droneAnchorZ;
 camera.position.x+=dx;camera.position.z+=dz;
 orbit.target.x+=dx;orbit.target.z+=dz;
 droneAnchorX=x;droneAnchorZ=state.z;
}
function setCamera(name:string){
 surfCamera.reset();gameCamera.reset();povRig.reset();camera.clearViewOffset();
 if(!isPlayerCameraView(name)){camera.fov=['surf','planning','coastal'].includes(name)?48:44;camera.updateProjectionMatrix();}
 scene.fog=name==='underwater'?new THREE.FogExp2(settings.profile?BREAK_GEOGRAPHY[settings.profile.id].fog:0x31535c,.058):null;
 if(name==='surf'||name==='planning'||name==='coastal'||isPlayerCameraView(name)){(document.getElementById('surfer-follow') as HTMLInputElement).checked=true;updateSurfCamera(0,true);return;}
 const state=waveLifecycle(time,settings),pocket=peelPosition(state.peelTime,settings);
 const presets:Record<string,number[]>={overview:[70,25,72,0,1,0],beach:[7,4,84,0,1,-12],section:[45,4,12,-8,2,4],above:[5,108,9,0,0,0]};
 if(settings.profile){const centerX=Math.max(20,Math.min(settings.profile.length,pocket)),centerZ=breakEnvironment.worldZ(centerX,reefLine(settings.profile.id,centerX));
  const shore=coastalShoreOffset(settings.profile.id,centerX,settings.profile.length);
  presets.reef=[centerX-110,settings.profile.id==='teahupoo'?350:250,centerZ-170,centerX+100,12,breakEnvironment.worldZ(centerX+100,reefLine(settings.profile.id,centerX+100)+shore*.85)];
  presets.coast=[centerX+35,7,centerZ-15,centerX,settings.profile.id==='teahupoo'?110:24,breakEnvironment.worldZ(centerX,reefLine(settings.profile.id,centerX)+shore+90)];
  presets.underwater=[centerX+8,-.8,centerZ+15,centerX-5,-3.2,centerZ-3];
 }else {presets.reef=presets.overview;presets.underwater=presets.overview;presets.coast=presets.overview;}
 const oceanZ=Math.min(state.z-180,openOceanUniforms.ooBoundary.value-150);
 presets['open-ocean']=[pocket,14,oceanZ,pocket+80,0,oceanZ-260];
 orbit.maxDistance=name==='reef'||name==='coast'?1400:180;orbit.maxPolarAngle=name==='underwater'?Math.PI*.96:Math.PI*.51;
 const barrel=barrelDimensions(settings,pocket);
 presets.section=[pocket+9,settings.height*.6,state.z+barrel.projection+4,pocket-barrel.depth*.5,settings.height*.48,state.z+barrel.projection*.45];
 presets.inside=[pocket-4-barrel.depth*.4,settings.height*.46,state.z+barrel.projection*.25,pocket+12,settings.height*.44,state.z+barrel.projection*1.35];
 presets.transmission=[pocket+1,settings.height*1.3,state.z+barrel.projection+6,pocket+1,settings.height*.4,state.z+barrel.projection*.3];
 presets['back-wave']=[pocket+1,settings.height*.68,state.z-12,pocket+1,settings.height*.5,state.z+35];
 // From the unbroken-wall side, above and shoreward of the crest, look
 // diagonally down into the open mouth rather than at the offshore backing.
 presets['drone-orbit']=[pocket+settings.height*2.1,settings.height*2.4,state.z+barrel.projection+settings.height*1.8,
  pocket-barrel.depth*.35,settings.height*.48,state.z+barrel.projection*.4];
 droneAnchorX=pocket*handedness;droneAnchorZ=state.z;
 const p=presets[name];camera.position.set(p[0]*handedness,p[1],p[2]);orbit.target.set(p[3]*handedness,p[4],p[5]);orbit.update();
}
function selectGameCamera(name:string){
 cameraControl.value=name;
 // A choice made while paused takes ownership from any temporary cinematic.
 superAirCameraActive=false;flairCameraActive=false;barrelCameraOverride=false;
 setCamera(name);
 const url=new URL(location.href);url.searchParams.set('camera',name);history.replaceState(null,'',url);
}
document.getElementById('camera')!.addEventListener('change',e=>selectGameCamera((e.target as HTMLSelectElement).value));
document.getElementById('surface')!.addEventListener('change',e=>{const mode=(e.target as HTMLSelectElement).value;wave.material=mode==='water'?water:mode==='clay'?clay:wire;foam.visible=mode==='water';updateWave();});
document.getElementById('rate')!.addEventListener('change',e=>{rate=Number((e.target as HTMLSelectElement).value);});
/** Open sea: ripples plus the rest of the set rolling in behind the ridden
 * wave (ocean-swell-train.ts). `advancing`: real time moves the set on. */
/** Blew the takeoff: under a quick fade the surfer is back at the paddle-in
 * spot, while the next line of the set, still out the back, becomes the wave
 * to catch. It arrives one set period after the last, like a real session. */
let stuffedRide:SurfMotion|undefined,stuffedHold=0;
function startNextSetWave(f:SwellTrainFrame){
 const lineZ=f.crestZ-f.spacing;
 clearRideKeys();startFreeSurfRide();
 if(!reducedMotion.matches){shoulderFade.style.transition='none';shoulderFade.style.opacity='1';
  requestAnimationFrame(()=>requestAnimationFrame(()=>{shoulderFade.style.transition='opacity .6s ease-out';shoulderFade.style.opacity='0';}));}
 const m=surfMotion;if(!m||!isDynamic(m)||!m.takeoff)return;
 // Rewind the new wave so it starts where that swell line is now; the peel,
 // takeoff window and everything else keep their timing relative to it.
 const earlier=nextSetWaveEta({...f,crestZ:lineZ+f.spacing},waveLifecycle(surfStartTime,settings).z,settings);
 if(earlier>0){surfStartTime-=earlier;time=surfStartTime+m.age;}
 m.takeoff.message='Next wave of the set';
 updateWave();updateSurfer();
}
function updateSeaSurface(advancing:boolean){
 const sea=oceanGeometry.attributes.position;
 const oceanStart=performance.now();
 const swellDt=advancing?Math.min(.1,Math.max(0,(oceanStart-swellStamp)/1000)):0;swellStamp=oceanStart;
 const swellFrame=lastSwellFrame=swellTrainFrame(swellClock.crestZ(time,settings,swellDt),settings,seaEdge,surfMotion?surferLab.position:undefined);
 swellFrame.quiet=lineupWaves.quiet; // (the lines make way where the set's waves stand up)
 // (The lines' gaps as they are now: lineupWaves.update rewrites its array later in the frame.)
 const frame:SeaFrame={frame:{...swellFrame,quiet:swellFrame.quiet?.slice()},time,seaLevel:ocean.position.y,lower:!rideFinish.active,xStart:crestX(0),xEnd:crestX(nx),slope:OCEAN_SLOPE_LIGHT};
 // (In the worker, after its wave sheet, when that is being built there this frame: finishWaveSheet collects it.)
 if(!seaInWorker||!waveSheetHost?.postSea(frame))buildSea(frame);
 profiler.record('Ocean + normals',performance.now()-oceanStart);
}
/** The open sea's sheet for `frame`, here (buildSeaSurface). */
function buildSea(frame:SeaFrame){
 const sea=oceanGeometry.attributes.position,n=oceanGeometry.attributes.normal;
 buildSeaSurface(sea.array as Float32Array,n.array as Float32Array,oceanGeometry.index!.array,OCEAN_GRID,frame.frame,frame.time,frame.seaLevel,frame.lower,frame.xStart,frame.xEnd,settings,frame.slope);
 sea.needsUpdate=true;n.needsUpdate=true;
}
function togglePause(showMenu=false){frameClock.reset();paused=!paused;document.getElementById('pause')!.textContent=paused?'Resume':'Pause';if(paused&&showMenu){clearRideKeys();pauseMenu?.open();}else if(!paused)pauseMenu?.close();if(surfMotion)updateSurfer();}
const sfxMixer=createSfxMixer();
const sfxMixerButton=document.createElement('button');sfxMixerButton.id='sfx-mixer-open';sfxMixerButton.className='sfx-mixer-launch';sfxMixerButton.textContent='SFX mixer · individual volumes';sfxMixerButton.onclick=()=>{clearRideKeys();void sfxMixer.open();};rideControls.append(sfxMixerButton);
if(import.meta.hot)import.meta.hot.dispose(()=>{sfxMixer.dispose();sfxMixerButton.remove();});
// Fly around from the pause menu: a free camera over the break and the coast, the game held still.
// (Dev server: P / Square in Fly Around saves the view as this break's Change Location photo, taken at the frame's end.)
let locationShot=false;
const flyAround=createFlyAround({camera,canvas:renderer.domElement,onExit:()=>{orbit.enabled=true;pauseMenu?.open();},look:{get:()=>flyLook,set:setFlyLook},photo:import.meta.env.DEV?()=>{locationShot=true;}:undefined});
if(import.meta.hot)import.meta.hot.dispose(()=>flyAround.dispose());
// The hangtime badge beside the ride score: the air speed this session flies, on screen whenever the score is.
const airSpeedBadge=createAirSpeedBadge(document.querySelector<HTMLElement>('#surf-score-hud .score-total-readout')!);airSpeedBadge.set(airMoveTimeScale());
pauseMenu=createPauseMenu(()=>{if(paused)togglePause();clearRideKeys();},{get:()=>airCatchMode,set:mode=>{airCatchMode=mode;saveAirCatchMode(mode);}},()=>void sfxMixer.open(),{get:()=>surferLab.outfit,set:changeOutfit},{get:()=>airCarryAssist,set:enabled=>{airCarryAssist=enabled;saveAirCarryAssist(enabled);}},{get:()=>flowmeter.difficulty,set:difficulty=>{flowmeter.setDifficulty(difficulty);saveFlowDifficulty(difficulty);const url=new URL(location.href);url.searchParams.set('difficulty',difficulty);history.replaceState(null,'',url);}},{get:()=>superAirReplay.enabled,set:enabled=>{superAirReplay.enabled=enabled;saveSuperAirReplays(enabled);}},{get:()=>reefLook?REEF_WATER_ART:lvCurtain?LV_WATER_ART:surfaceStyle.value,set:setWaterArt,options:Array.from(waterArtSelect.options,option=>({value:Number(option.value),label:option.text}))},{get:()=>cameraControl.value,set:selectGameCamera,options:GAME_CAMERA_OPTIONS,shown:view=>!isCarparkView(view)||!!(settings.profile&&hasCarparkView(settings.profile.id))},{get:()=>clearwater.model,set:setWaterModel},{get:()=>weatherSelection,set:setWeather,timeOfDay:{get:()=>(document.getElementById('lighting') as HTMLSelectElement).value as LightingPreset,set:setTimeOfDay}},()=>activeControlPlan,{get:()=>selectedControlPlan,set:flowControls.selectPlan,restart:()=>{clearRideKeys();if(isFreeSurf)startFreeSurfRide();else if(isTourMode||competitionActive)startCompetitionRide();else startRide(false,0,!!surfMotion?.takeoff);}},{get:()=>cameraShakeOn,set:enabled=>{cameraShakeOn=enabled;try{localStorage.setItem(CAMERA_SHAKE_STORAGE,enabled?'on':'off');}catch{}}},{get:()=>natureMode,set:setNatureMode},{get:()=>trickBlur.enabled,set:setTrickBlur},()=>{clearRideKeys();orbit.enabled=false;flyAround.enter();},{get:()=>graphics.quality,set:setGraphics},isFreeSurf||gameMode==='debug'?changeSurfer:undefined,changeLocation(),
 {get:()=>RIDE_PACE.speedScale,set:scale=>{setRideSpeed(scale);try{localStorage.setItem(RIDER_SPEED_STORAGE,String(scale));}catch{}},options:RIDE_SPEEDS},
 statsPauseControl({surfer:()=>riderId,storage:statStorage,onSpend:applyRiderUpgrades,venue:()=>{const id=settings.profile?.id??'wave-pool';return {id,name:settings.profile?BREAK_NAMES[settings.profile.id]:'Wave pool',barrels:venueBarrels(id)};}}),onCheat,
 freeSurfAirSpeedChoice&&AIR_SPEED_OVERRIDE===null?{get:()=>airSpeed,set:scale=>{airSpeed=scale;setAirMoveTimeScale(scale);applySuperAirGrade(scale);airSpeedBadge.set(scale);try{localStorage.setItem(FREE_SURF_AIR_SPEED_STORAGE,String(scale));}catch{}},options:AIR_SPEED_OPTIONS}:undefined,
 freeSurfAirSpeedChoice?{get:()=>freeSurfScores,set:on=>{freeSurfScores=on;saveFreeSurfScores(on,careerStorage);applyFreeSurfScores(on||!!wotd);}}:undefined,
 // ROUND BARREL: the wave's shape (the sheet workers take it with the settings) and, for ARCADE's paint, the water
 // shaders, rebuilt; kept through a reset and in the link, as the water model is.
 {get:()=>roundBarrel,set:choice=>{
  roundBarrel=choice;const on=choice!=='off';
  settings.roundTube=initialSettings.roundTube=on||undefined;setRoundTubeCompiled(choice==='arcade');
  try{localStorage.setItem(ROUND_BARREL_STORAGE,choice);}catch{}
  const url=new URL(location.href),param=roundBarrelParam(choice);if(param)url.searchParams.set('barrel',param);else url.searchParams.delete('barrel');history.replaceState(null,'',url);
  updateWave();
 }},
 // (Shown at once, to the share the filmed view's lens is in: under the pause menu the game is held, so it doesn't ease.)
 {get:()=>filmGrain,set:on=>{filmGrain=on;saveLensEffect(trickBlurStorage,'grain',on);cineLens.grain=on?CINE_LENS.grain*cineLens.vignette/CINE_LENS.vignette:0;cineLens.grainAll=on&&isWavePool?POOL_LENS.grain:0;}},
 {get:()=>depthOfField,set:on=>{depthOfField=on;saveLensEffect(trickBlurStorage,'dof',on);cineLens.soften=on?CINE_LENS.soften*cineLens.vignette/CINE_LENS.vignette:0;cineLens.dof=on&&isWavePool?1:0;if(!on)airLens.rest();}},
 {get:()=>flyLook,set:setFlyLook},
 import.meta.env.DEV?{get:()=>devStats,set:v=>{devStats=v in DEV_STAT_PRESETS?v as DevStats:'earned';try{localStorage.setItem(DEV_STATS_STORAGE,devStats);}catch{}applyRiderUpgrades();},
  options:[{value:'earned',label:'Earned'},{value:'none',label:'None · Novice'},{value:'half',label:'Half · 18'},{value:'max',label:'Maxed · 36'}]}:undefined,
  playerMusic,
 {get:()=>judgesNotes,set:on=>{judgesNotes=on;saveJudgesNotes(on,careerStorage);if(!on){paddleNote=undefined;comboHud.setRepeats(undefined);}}},()=>bestsLine(scoringRecords.best));
const pauseTrigger=document.createElement('button');pauseTrigger.className='game-pause-trigger';pauseTrigger.id='game-pause-menu';pauseTrigger.textContent='Ⅱ PAUSE';pauseTrigger.setAttribute('aria-label','Open pause menu');document.body.append(pauseTrigger);
function openPauseMenu(){if(playerSelect.active||heatVersus.active)return;if(!paused)togglePause(true);else{clearRideKeys();pauseMenu?.open();}}
pauseTrigger.onclick=openPauseMenu;
if(import.meta.hot)import.meta.hot.dispose(()=>{pauseMenu?.dispose();pauseTrigger.remove();});
function catchNextWave(){
 if(sfxMixer.active||sessionDesk?.active||studio?.active||pauseMenu?.active||playerSelect.active||heatVersus.active||entryZonePickerOpen)return;
 if((competitionActive||isTourMode)&&(rideFinish.active||breakComplete))return;
 clearRideKeys();
 // A retry must never refresh the heat clock or create a wave after the horn.
 if(competitionActive&&heat.elapsed>=HEAT_SECONDS){beginRideFinish();return;}
 if(isFreeSurf)startFreeSurfRide();
 else if(isTourMode||competitionActive)startCompetitionRide();
 else startRide(false,0,true);
}
function reset(){stopRide();time=0;Object.assign(settings,initialSettings);delete settings.conditionRecipe;delete settings.conditionKey;syncShapeControls();saveShapeUrl();updateWave();}
document.getElementById('pause')!.addEventListener('click',()=>paused?togglePause():togglePause(true));document.getElementById('reset')!.addEventListener('click',reset);
window.addEventListener('keydown',e=>{if((e.target as HTMLElement).matches('input,select,button'))return;if(!e.repeat&&(e.code==='Space'||e.code==='Escape')){e.preventDefault();if(paused)togglePause();else openPauseMenu();}if(!e.repeat&&e.code==='KeyR'){e.preventDefault();if(surfMotion||isFreeSurf||isTourMode)catchNextWave();else reset();}});
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);applyGraphics();});
const requestedCamera=new URLSearchParams(location.search).get('camera');
// (Broadcast · TV director unless the URL asks for another: the game's default camera, the user, Oct 26 2026: "make tv
// director the games default camera".)
cameraControl.value=requestedCamera==='open-ocean'?'open-ocean':isPlayerCameraView(requestedCamera)?requestedCamera:new URLSearchParams(location.search).get('camera')==='legacy'?'overview':new URLSearchParams(location.search).get('camera')==='planning'?'planning':new URLSearchParams(location.search).get('camera')==='coastal'?'coastal':new URLSearchParams(location.search).get('camera')==='surf'?'surf':BROADCAST_CAMERA;
setCamera('overview');updateWave();
if(v4Requested||new URLSearchParams(location.search).get('surfer')==='imported')previewSurfer(true);
if(requestedCamera==='open-ocean')setCamera('open-ocean');
const resetFrameClock=()=>frameClock.reset();
document.addEventListener('visibilitychange',resetFrameClock);
let last=performance.now();
let studioPose:ReturnType<typeof createReplayPose>|undefined;
/** Each saved clip's rig, fitted to today's surfer once (none: the same rig, part for part). */
let studioFits=new WeakMap<readonly string[],ReturnType<ReturnType<typeof createReplayPose>['adapter']>>();
let studioSaved:{pose:Float32Array;camera:THREE.PerspectiveCamera;paused:boolean;settings:WaveSettings;handedness:number;visibility:boolean[];outfit:SurferOutfit;weather:WeatherSelection;sky:THREE.Vector4;sun:number;flex:import('./surf-quiver').BoardFlexInput}|undefined;
// Replay studio effects: wake, spray and Super Air flames are driven by the live
// ride, so each studio frame also carries the few numbers that rebuild them.
type StudioFx={x:number;u:number;speed:number;bank:number;age:number;grounded:boolean;air?:{age:number;waveOrdinal:number;velocity:[number,number,number]}};
function studioFx(m:SurfMotion):StudioFx{
 const airborne=isDynamic(m)&&isAirborne(m.aerial),sa=isDynamic(m)&&m.aerial.superAir&&['launch','flight'].includes(m.aerial.phase)?m.aerial:undefined;
 return {x:m.x,u:m.u,speed:m.speed,bank:m.bank,age:m.age,grounded:!airborne,air:sa?{age:m.age,waveOrdinal:sa.superAir!.waveOrdinal??1,velocity:[...sa.velocity] as [number,number,number]}:undefined};
}
let studioTrail:{x:number;u:number;age:number;bank:number;speed:number}[]=[],studioTrailClock=-Infinity;
function renderStudioFx(sample:Parameters<Parameters<typeof createReplayStudio>[0]["render"]>[0],worldTime:number){
 const a=(sample.a.world as {fx?:StudioFx}|undefined)?.fx,b=(sample.b.world as {fx?:StudioFx}|undefined)?.fx;
 if(!a||!b){surferLab.updateReplayWake([],worldTime,settings,true);surferLab.clearSuperAirEffects();return;}
 const k=sample.mix,mix=(x:number,y:number)=>x+(y-x)*k;
 const now={x:mix(a.x,b.x),u:mix(a.u,b.u),age:mix(a.age,b.age),bank:mix(a.bank,b.bank),speed:mix(a.speed,b.speed)};
 // Scrubbing back, jumping ahead or a new ride restarts the trail.
 if(sample.time<studioTrailClock-.05||sample.time>studioTrailClock+.5||(studioTrail.length&&now.age<studioTrail[studioTrail.length-1].age))studioTrail=[];
 studioTrailClock=sample.time;
 if(!studioTrail.length||now.age-studioTrail[studioTrail.length-1].age>=1/60)studioTrail.push(now);else studioTrail[studioTrail.length-1]=now;
 if(studioTrail.length>180)studioTrail.splice(0,studioTrail.length-180);
 surferLab.updateReplayWake(studioTrail,worldTime,settings,a.grounded&&b.grounded);
 if(a.air&&b.air)surferLab.updateSuperAirReplay(mix(a.air.age,b.air.age),a.air.velocity.map((v,i)=>mix(v,b.air!.velocity[i])) as [number,number,number],a.air.waveOrdinal);
 else surferLab.clearSuperAirEffects();
}
studio=createReplayStudio({canvas:renderer.domElement,rig:()=>studioPose?.keys,playable:clip=>!!clip.rig||clip.frames[0]?.pose.length===(studioPose??=createReplayPose(surferLab.focusSubjects)).size,beforeThumbnail(){clearwaterGlare.render(()=>renderer.render(scene,camera),clearwaterUniforms.cwEnabled.value>.5);},onNotice:sessionNotice,onMusicActive:active=>{studioMusicActive=active;updateSoundtrack();},onScreenActive:active=>{if(active)void studioMusic?.unlock();updateSoundtrack();},
 beginPreview(){if(superAirReplay.active)endSuperAirReplay();lensDrops.clear();resurfaceSpray.stop();clearwaterGlare.lensWater(null);pauseMenu?.close();studioPose??=createReplayPose(surferLab.focusSubjects);studioSaved={pose:studioPose.capture(),camera:camera.clone(),paused,settings:structuredClone(settings),handedness,visibility:surferLab.root.children.map(n=>n.visible),outfit:surferLab.outfit,weather:structuredClone(weatherSelection),sky:lighting.weatherSky.value.clone(),sun:lighting.weatherSun.value,flex:{speed:surfMotion?.speed??0,compression:surfMotion&&isDynamic(surfMotion)?surfMotion.compression:0,bank:surfMotion&&isDynamic(surfMotion)?surfMotion.bank:0,grounded:!surfMotion||!isDynamic(surfMotion)||!isAirborne(surfMotion.aerial),time}};paused=true;clearRideKeys();frameClock.reset();surferLab.root.children.forEach(n=>{if(!surferLab.focusSubjects.includes(n as THREE.Group))n.visible=false;});},
 render(sample,options,rig){if(!studioSaved||!studioPose)return;
  // A clip keeps the names of the parts it was recorded on, so it is read part by part on today's surfer; one saved
  // before clips kept them plays only if the rig has not changed since.
  let poseA=sample.a.pose,poseB=sample.b.pose;
  if(rig){if(!studioFits.has(rig))studioFits.set(rig,studioPose.adapter(rig));const fit=studioFits.get(rig);if(fit){poseA=fit(poseA,studioSaved.pose);poseB=fit(poseB,studioSaved.pose);}}
  if(poseA.length!==studioSaved.pose.length)throw Error('it was saved with an older version of the game, on a surfer model that has since changed.');const world=sample.a.world as typeof studioWorld;studioWorld=world;surferLab.setReplayBoard(world?.settings.equipment,world?.flex,world?boardLength(world.settings.equipment,world.settings.height):undefined);if(world?.settings){Object.keys(settings).forEach(k=>delete(settings as unknown as Record<string,unknown>)[k]);Object.assign(settings,world.settings);if(settings.profile&&settings.waveVariant!==undefined)setBreakVariant(settings.profile,settings.waveVariant);}if(world?.handedness){handedness=world.handedness;waveWorld.scale.x=handedness;}if(world?.weather){weatherSelection=world.weather;weatherConditions=resolveWeather(weatherSelection);lighting.weatherSky.value.set(1,weatherConditions.cover,weatherConditions.dark,weatherConditions.cloudSpeed);lighting.weatherSun.value=weatherConditions.sun;}if(world?.sky)lighting.weatherSky.value.fromArray(world.sky);if(world?.sun!==undefined)lighting.weatherSun.value=world.sun;if(world?.outfit)surferLab.outfit=world.outfit;studioPose.apply(poseA,poseB,sample.mix);applyStudioCamera(camera,sample,options);studioDof=options.dof!==false;breakEnvironment.followCamera(camera);const live=time;try{time=sample.worldTime;updateWave(false);}finally{time=live;}
  // The clip's own kayakers, hurdles and animals where and as they were (a clip saved before they were recorded: none),
  // never the live wave's.
  wildlifeView.group.visible=false;hazardFaceMark.clear();{const wave=studioWorld?.settings??rideWaveSettings();replayWildlife.replay(readWildlifeFrame(sample.a.world),readWildlifeFrame(sample.b.world),sample.mix,(x,u)=>sampleTravellingWave(x,u,sample.worldTime,wave),sample.worldTime);}
  // So are the crew's drone and safety ski, the channel boats and the pickups (prop-replay.ts), never the live ones
  // frozen where they were last drawn.
  {const props=readPropsFrame(sample.a.world),next=readPropsFrame(sample.b.world),wave=studioWorld?.settings??rideWaveSettings();
   studioLiveProps??=liveProps.map(g=>g.visible);liveProps.forEach(g=>g.visible=false);
   replayCrew.replay(props?.crew,next?.crew,sample.mix,sample.worldTime,sample.b.time-sample.a.time);replayBoats.replay(props?.boats,wave.profile,sample.worldTime);
   for(const kind of MARKER_KINDS)replayMarkers[kind].replay(props?.markers?.[kind],next?.markers?.[kind],sample.mix,(x,u)=>sampleTravellingWave(x,u,sample.worldTime,wave),v=>waveWorld.localToWorld(v));}
  renderStudioFx(sample,sample.worldTime);lighting.weatherTime.value=sample.worldTime;weatherClouds.update(renderer);sky.position.copy(camera.position);syncRainbow(performance.now(),true);clearwater.prepare(sample.worldTime,camera);prepareOpenWater(sample.worldTime,clearwaterUniforms.cwEnabled.value>.5);softParticles.renderDepth();const fog=scene.fog;try{scene.fog=weatherFog;clearwaterGlare.render(()=>renderer.render(scene,camera),clearwaterUniforms.cwEnabled.value>.5,undefined,poolReplayLens());}finally{scene.fog=fog;}},
 endPreview(){if(!studioSaved)return;surferLab.clearSuperAirEffects();studioTrail=[];studioTrailClock=-Infinity;const saved=studioSaved;studioSaved=undefined;studioWorld=undefined;wildlifeView.group.visible=true;replayWildlife.clear();replayWildlife.group.visible=false;studioLiveProps?.forEach((v,i)=>liveProps[i].visible=v);studioLiveProps=undefined;/* The pad read as it is now: OPTIONS still held from closing the editor is no fresh press to pause the ride. */try{gamepad.read(navigator.getGamepads?Array.from(navigator.getGamepads()):[],false);}catch{/* No pad access: nothing held over. */}[replayCrew.group,replayBoats.group,...Object.values(replayMarkers).map(v=>v.group)].forEach(g=>g.visible=false);Object.keys(settings).forEach(k=>delete(settings as unknown as Record<string,unknown>)[k]);Object.assign(settings,saved.settings);handedness=saved.handedness;waveWorld.scale.x=handedness;weatherSelection=saved.weather;weatherConditions=resolveWeather(weatherSelection);lighting.weatherSky.value.set(1,weatherConditions.cover,weatherConditions.dark,weatherConditions.cloudSpeed);lighting.weatherSun.value=weatherConditions.sun;surferLab.outfit=saved.outfit;studioPose?.apply(saved.pose);surferLab.root.children.forEach((n,i)=>n.visible=saved.visibility[i]);const aspect=camera.aspect;camera.copy(saved.camera);camera.aspect=aspect;camera.updateProjectionMatrix();paused=saved.paused;surferLab.setKit(npcPreview?.kit.tee??SURFER_KIT.color,npcPreview?.kit.board??SURFER_KIT.board);surferLab.setReplayBoard(settings.equipment,saved.flex,boardLength(settings.equipment,settings.height));lighting.weatherSky.value.copy(saved.sky);lighting.weatherSun.value=saved.sun;updateWave(false);frameClock.reset();clearRideKeys();updateSoundtrack();document.getElementById('pause')!.textContent=paused?'Resume':'Pause';}
});
function applySetup(next:SessionSetup){forecastSnapshot=undefined;deskConditions=true;sessionSetup=next;sessionWaveIndex=0;saveSessionSetup(next);settings.conditions=next.conditions;settings.equipment=next.board;settings.playstyle=next.style;setWeather({...weatherSelection,wind:next.conditions.wind==='cross'?'cross-left':next.conditions.wind} as WeatherSelection);if(isFreeSurf)startFreeSurfRide();else startRide(false,0,true);sessionNotice(sessionConditionsSummary(next.conditions));}
sessionDesk=createSessionDesk({swellHeight:()=>settings.height,boardsOpen:()=>boardsOpen,getSetup:()=>sessionSetup,apply:applySetup,notice:sessionNotice,endAttempt:()=>settleAsyncWave(),judging:()=>lastJudging,locked:()=>competitionActive&&!heat.finished||!!sessionDesk?.heat,onActive(active,back){if(active){deskWasPaused=paused;deskFromPause=!!pauseMenu?.active;paused=true;pauseMenu?.close();clearRideKeys();void sessionMusic?.unlock();}else{paused=deskWasPaused;frameClock.reset();/* Backed out of a desk opened from the pause menu: back to the pause menu. */if(back&&deskFromPause&&paused)pauseMenu?.open();}updateSoundtrack();},forecast(f){asyncWaveNumber=0;changeBreak(f.breakId,f.seed);Object.assign(settings,ridingDefaults);delete settings.conditionRecipe;delete settings.conditionKey;applySetup({...sessionSetup,conditions:normalizeSessionConditions(f.conditions)});forecastSnapshot=f;},});
const sessionTools=document.createElement('nav');sessionTools.className='session-tools';sessionTools.setAttribute('aria-label','Session tools');sessionTools.innerHTML='<button data-session>SESSION</button><button data-edit>EDIT</button><button data-priority>PASS · P</button><button data-next-wave aria-label="Catch next wave · L2 + R2 or R" title="Reset to catch the next wave · L2 + R2 / LT + RT · Keyboard R">NEXT WAVE · L2 + R2</button>';document.body.append(sessionTools);
sessionTools.querySelector<HTMLButtonElement>('[data-session]')!.onclick=()=>sessionDesk?.open();sessionTools.querySelector<HTMLButtonElement>('[data-edit]')!.onclick=()=>void studio?.open();
function passWave(){if(competitionActive&&heat.priority&&passPriority(heat.priority,'player')){saveHeat();sessionNotice('Wave passed. Priority moves to the next surfer.');}}
sessionTools.querySelector<HTMLButtonElement>('[data-priority]')!.onclick=passWave;
sessionTools.querySelector<HTMLButtonElement>('[data-next-wave]')!.onclick=catchNextWave;
window.addEventListener('keydown',e=>{if(e.repeat||(e.target as HTMLElement).closest('input,select,textarea,dialog')||studio?.active)return;if(e.code==='KeyP'){e.preventDefault();passWave();}});
if(import.meta.hot)import.meta.hot.dispose(()=>{studio?.dispose();sessionDesk?.dispose();sessionCrowd.dispose();sessionTools.remove();lineupNotice.remove();expansionNotice.remove();});
// The player's username, in the very bottom-right corner of the game screen (player-tag.ts).
mountPlayerTag();
const pauseNav=document.querySelector('.pause-lounge nav');
// Clips are saved only here, by the player (the user, Nov 25 2026: "it only saves a clip if you pause and press save",
// then "make it save 15/30/45 secs"): the last 15, 30 or 45 seconds of the surf, named for the break.
for(const n of [15,30,45]){
 // (Plain buttons: the menu adopts them as rows, name before the dot, the rest as the help line.)
 const b=document.createElement('button'),name=`SAVE LAST ${n} SEC`;b.type='button';b.textContent=`${name} · Keep the last ${n} seconds of your surf as a clip in the cutting room. Nothing is saved unless you ask.`;
 const label=(text:string)=>{const l=b.querySelector('.bm-label');if(l)l.textContent=text;else b.textContent=text;};
 b.onclick=()=>{const where=isWavePool?'Wave Pool':settings.profile?BREAK_NAMES[settings.profile.id].split(' · ')[0]:'Free surf';
  label('SAVING…');void (studio?.captureRecent(`${where} · ${n}s`,n)??Promise.resolve('empty' as const)).then(result=>{label(result==='saved'?'CLIP SAVED ✓':result==='full'?'CLIP ROLL FULL · DELETE SOME IN EDIT':'NOTHING TO SAVE YET');window.setTimeout(()=>label(name),2600);});};
 pauseNav?.append(b);}
for(const [label,action] of [['SESSION · QUIVER, CONDITIONS & SHARED SWELL',()=>sessionDesk?.open()],['EDIT · CLIPS & REPLAY STUDIO',()=>void studio?.open()]] as const){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;pauseNav?.append(b);}
let profileStamp=0,raf=0;
const statusElement=document.getElementById('status')!,profileElement=document.getElementById('frame-profile')!;
let arcViewportBox:DOMRect|undefined,arcViewportAge=0;addEventListener('resize',()=>{arcViewportBox=undefined;});
function frame(now:number){
 raf=requestAnimationFrame(frame);profiler.record('Frame interval',now-last);
 const impactDt=Math.min(.1,Math.max(0,(now-last)/1000));
 // The pad's rumble (pad-haptics.ts): the ride's held back while paused or in a replay; the wipeout's at its impact.
 padHaptics.frame(now,paused||!!studio?.active||superAirReplay.active,surferLab.wipeout,surfMotion?.reason);
 if(studio?.active){last=now;updateSoundtrack();return;}
 if(superAirReplay.active){last=now;renderSuperAirReplay(now);return;}
 const dt=frameClock.sample(now,!paused&&!document.hidden&&!heatVersus.active&&!playerSelect.active&&!stage.held);
 if(dt>0)profiler.record('Active frame interval',now-last);last=now;
 superAirReplay.wait(dt,paused||document.hidden);
 pollSurfGamepad();
 const scriptedTurnHeld=scriptedCircleHeld||carvingTest&&!!lineDemo&&!!surfMotion&&isDynamic(surfMotion)&&(surfMotion.power>.35||surfMotion.grab>.35||surfMotion.tailFlair.phase==='pivot'||surfMotion.tailFlair.phase==='slide');
 const turnTimeEligible=!paused&&!document.hidden&&!rideFinish.active&&!!surfMotion&&!waveCloseout.active
  &&!surfMotion.reason&&(!carvingTest||!!lineDemo)&&!superAirDemo&&!hiddenReplay&&!hiddenPath.cinematic&&isDynamic(surfMotion)
  &&surfMotion.aerial.phase==='grounded'&&(!surfMotion.takeoff||surfMotion.takeoff.phase==='riding');
 // Bullet time is opt-in; the lip extension no longer needs it.
 const slowEligible=slowMoEnabled.checked&&turnTimeEligible;
 const turnHeld=activeControlPlan==='flow'?false:carvingTest?scriptedTurnHeld:padSteering?(padInput.power>.35||padInput.grab>.35):(rideKeys.has('KeyQ')||rideKeys.has('KeyE'));
 const airMoveActive=!!surfMotion&&isDynamic(surfMotion)&&!surfMotion.reason&&!rideFinish.active&&!waveCloseout.active&&isAirMovePhase(surfMotion.aerial.phase);
 // Snaps and blasts get a brief slow-motion accent so the move can be seen
 // and savoured, easing in fast and back out gently (off with reduced motion).
 // The reo's and snap to tail release's accent is only the impact: the drop
 // or the tail release runs at full speed. No camera jolt on any of them (user, Oct 2026: "still getting shake on
 // the snap and re-entry"): the slow motion and the snap's freeze-frame are the accent.
 // A cutback is a carve: no impact accent.
 // A floater's accent is its ride along the lip: it comes down at full speed.
 const reoHit=!!surfMotion&&isDynamic(surfMotion)?surfMotion.tailFlair.mode==='reo'?reoImpact(surfMotion.tailFlair):surfMotion.tailFlair.mode==='release'?snapReleaseImpact(surfMotion.tailFlair):surfMotion.tailFlair.mode==='closeout'?closeoutImpact(surfMotion.tailFlair):surfMotion.tailFlair.mode==='cutback'?0:undefined:undefined;
 const releaseMove=!!surfMotion&&isDynamic(surfMotion)&&surfMotion.tailFlair.mode==='release'&&tailFlairActive(surfMotion.tailFlair);
 const floaterDown=!!surfMotion&&isDynamic(surfMotion)&&floaterComingDown(surfMotion.tailFlair);
 const showcase=!releaseMove&&!!surfMotion&&isDynamic(surfMotion)&&!surfMotion.reason&&tailFlairActive(surfMotion.tailFlair)&&isLipBlast(surfMotion.tailFlair.mode)&&(reoHit===undefined||reoHit>0)&&!floaterDown&&!reducedMotion.matches;
 snapTimeScale+=((showcase?reoHit!==undefined?REO_SHOWCASE_SCALE:SNAP_SHOWCASE_SCALE:1)-snapTimeScale)*(1-Math.exp(-dt/(showcase?.06:reoHit!==undefined||floaterDown?.1:.22)));
 if(releaseMove&&surfMotion&&isDynamic(surfMotion)&&surfMotion.tailFlair.id!==hitStopId&&snapReleaseSinceHit(surfMotion.tailFlair)>=0){hitStopId=surfMotion.tailFlair.id;hitStop=reducedMotion.matches?0:HIT_STOP.time;}
 if(hitStop>0){hitStop=Math.max(0,hitStop-dt);snapTimeScale=HIT_STOP.scale;}
 stepKayakCut(dt);stepTrickCam(dt);eraserWipe.step(dt);
 // (Full speed off the lip and into the landing, the air speed through the hang: surf-carve-time.ts airHang.)
 const airClockHang=airMoveActive&&surfMotion&&isDynamic(surfMotion)?airHang(surfMotion.aerial.flightTime,surfMotion.aerial.remainingTime):1;
 const airClockPeak=airMoveActive&&surfMotion&&isDynamic(surfMotion)?airPeak(surfMotion.aerial.velocity[1],surfMotion.aerial.launchVy):0;
 const airClockLanding=airMoveActive&&surfMotion&&isDynamic(surfMotion)?airLanding(surfMotion.aerial.remainingTime):0;
 const clockDt=carveTime.advance(dt,turnHeld,slowEligible,airMoveActive,airClockHang,airClockPeak,airClockLanding)*snapTimeScale*devTimeScale*kayakCutScale*exitSaveTimeScale(dt);
 // (The extreme trick cam's slow motion through the middle of a move: trick-cam.ts.)
 const gameDt=dt>0&&trickCam.zoom>0?dt*trickCam.timeScale(clockDt/dt):clockDt;
 if(placeMode)stepPlacement(dt);
 stepBlowoutVisuals(gameDt);
 lipExtensionEligible=turnTimeEligible&&turnHeld;
 slowMoHud.hidden=!slowEligible||carveTime.scale>.995;
 setText(slowMoHud,`SLOW MOTION · ${Math.round(carveTime.scale*100)}% SPEED`);
 const readout=byId('ride-readout');
 setData(readout,'timeScale',String(carveTime.scale));
 setData(readout,'airSlowMotion',String(airMoveActive));
 const airCarry=surfMotion&&isDynamic(surfMotion)?surfMotion.aerial.carry:undefined;
 setData(readout,'airCarryEnabled',String(airCarryAssist));
 setData(readout,'lipPierceContact',String(!!(surfMotion&&isDynamic(surfMotion)&&surfMotion.aerial.pierceContact)));
 setData(readout,'airCarryActive',String(airMoveActive&&airCarry?.active===true));
 setData(readout,'airCarryAddedSpeed',String(airCarry?.addedSpeed??0));
 setData(readout,'worldTime',String(time));
 const modelStatus=byId('surfer-model-status');
 if(finishInvite?.isConnected)finishInvite.querySelector('button')!.disabled=!surferLab.animationReady;
 if(takeoffInspectionPending&&surferLab.animationReady){takeoffInspectionPending=false;startRide(false,0,true);tubePractice=true;if(!paused)togglePause();}
 if(bottomTurnInspectionPending&&surferLab.animationReady){bottomTurnInspectionPending=false;startRide(true,2.4);}
 if(hiddenInspectionPending&&surferLab.animationReady){hiddenInspectionPending=false;startHiddenPractice(true);secretInspect=true;}
 if(isFreeSurf&&!freeSurfStarted&&surferLab.animationReady){startFreeSurfRide();}
 else if(careerEntryPending&&surferLab.animationReady){careerEntryPending=false;startCompetitionRide(true);}
 // Held behind the broadcast transition (stage-preload.ts): ready once the surfer, the coast and the ride are up and
 // a few frames have drawn them (shaders compiled, textures on the GPU).
 if(stage.held&&!stage.ready&&(!isFreeSurf||freeSurfStarted)&&surferLab.animationReady&&!!surfMotion&&breakEnvironment.realStatus!=='loading'&&++stageReadyFrames>=3)markStageReady();
 if(modelStatus.textContent!==surferLab.modelStatus){
  setText(modelStatus,surferLab.modelStatus);
  // Async assets need a complete contact/board refresh even with time frozen.
  if(paused)updateSurfer();
 }
 // The ride ended and the game held still: the set still rolls in (not in menus, nor flying around: that is still).
 if(paused&&surfMotion?.reason&&!pauseMenu?.active&&!flyAround.active&&!document.hidden&&!heatVersus.active&&!playerSelect.active){
  updateSeaSurface(true);
  // Blew the takeoff in free surf: the next wave of the set is the second
  // chance, arriving when the next swell line reaches the lineup. Held a
  // moment first so the reason reads.
  if(isFreeSurf&&!competitionActive&&lastSwellFrame&&takeoffStuffed(surfMotion.takeoff?.phase,surfMotion.reason,surfMotion.age-ridingSince)){
   if(stuffedRide!==surfMotion){stuffedRide=surfMotion;stuffedHold=0;}
   stuffedHold+=impactDt;if(stuffedHold>=STUFFED_TAKEOFF_HOLD)startNextSetWave(lastSwellFrame);
  }
 }
 if(!paused&&!heatVersus.active&&!playerSelect.active){
  const heatTakeoffPhase=surfMotion?.takeoff?.phase;
  if(competitionActive&&!rideFinish.active&&surfMotion){advanceSurfHeat(heat,dt);const second=Math.floor(heat.elapsed);if(second!==heatSavedSecond){heatSavedSecond=second;saveHeat();
   // (A QS heat's comeback: behind with a minute or less to go.)
   if(ladderVenue&&!heat.finished&&HEAT_SECONDS-heat.elapsed<=60){const st=heatStandings(heat).standings,me=st.find(e=>e.id==='player');if(me&&st.some(e=>e.id!=='player'&&e.total>me.total))heatBehindLate=String(heat.seed);}}}
  const advance=surfMotion?gameDt*rate:Math.min(gameDt*rate,Math.max(0,60-time));
  if(waveCloseout.departing&&surfMotion){surfMotion.age+=advance;advanceWaveCloseout(advance);}
  else if(rideFinish.active&&surfMotion){rideFinish.step(advance);if(waveCloseout.active)waveCloseout.step(advance);}
  else if(surfMotion&&!surfMotion.reason){if(waveCloseout.active)waveCloseout.step(advance);surfClock.advance(advance,h=>{
   if(rideFinish.active||carvingTest&&(lineDemo?lineDemo.finished:surfMotion!.age>=9))return;
   stepSurf(surfMotion!,carvingTest?carvingTestRail(surfMotion!.age):rideKeys.has('KeyA')?-1:rideKeys.has('KeyD')?1:labValue('surfer-rail'),h,surfStartTime+surfMotion!.age,settings,rideKeys.has('ShiftLeft')||rideKeys.has('ShiftRight')?1:0);
  // (Shorter steps while the play is slowed: a snap's slow motion and hit-stop, bullet time. The dev time scale keeps
  // whole steps, so scripted checks step as play does.)
  },slowedSurfStep(dt>0&&devTimeScale>0?gameDt/(dt*devTimeScale):1));}
  // A wave that simply passes the stationary rider is a calm retry state. It
  // must not enter the authored ragdoll timeline, which is reserved for a
  // caught-inside impact and real riding/aerial failures.
  const calmEntryMiss=calmTakeoffMiss(surfMotion?.takeoff);
  const animateFailure=surferLab.visual==='authored'&&surferLab.animationReady&&!calmEntryMiss;
  // (A failure's clock stops once he's back on his board, the wave about to end; it runs on while the hold-down's lens
  // comes up with him.)
  if(surfMotion?.reason&&animateFailure&&(!surferLab.wipeout.finished||holdDownLingers()||wipeVoice.holding))surfMotion.age+=advance;
  if(surfMotion&&surferLab.visual==='authored')time=surfStartTime+surfMotion.age;else time+=advance;
  // The resort has its own animated lagoon. Do not rebuild hidden gameplay
  // waves and spray while the broadcast camera is on the island ceremony.
  if(!(rideFinish.active&&rideFinish.id==='cloudbreak'))updateWave(false,true);
  // E's sea lies flat round everyone on the water, so its crests can't rise through the surf over them: the surfer
  // wherever he is, riding or waiting and paddling between waves (user, Oct 2026: "make sure that E doesnt do that
  // between waves so the surfer doesnt sink"), heat rivals on their waves and paddlers in the lineup.
  {const calm=webOceanUniforms.eoCalm.value,others=sessionCrowd.paddlers(contestScene.riders([]));
   calm[0].set(surferLab.position.x*handedness,surferLab.position.z,surferLab.enabled&&surferLab.root.visible?1:0);
   for(let k=1;k<calm.length;k++){const o=others[k-1];if(o)calm[k].set(o.x,o.z,1);else calm[k].z=0;}}
  // The water's play round rocks standing in the surf (Waimea's Rock; rock-surge.ts).
  syncRockSurges();for(const r of rockSurges)r.update(advance,time,settings,camera);
  // Board contact, its balance frame and the skeleton consume the same state.
  // Water and rider now consume the same render-frame time; no 30 Hz stepping.
  // (Teahupoʻo's reef flat, laid inside this wave's end bowl: teahupoo-dry-reef.ts.)
  dryReef=teahupooDryReef(settings);
  updateSurfer();
  if(!superAirReplay.waiting&&!rideFinish.active&&!waveCloseout.active&&surfMotion&&!carvingTest){
   // (Back on his board, the wave ends: once the hold-down's lens has come up with him and held its moment.)
   const ended=!!surfMotion.reason&&animateFailure&&surferLab.wipeout.finished&&!holdDownLingers();
   const voiceHeld=wipeVoice.update(ended,ended&&actionAudio.talking(SURFER_WIPEOUT_LINES),dt);
   const failed=!!surfMotion.reason&&(!animateFailure||ended&&!voiceHeld);
   // The wave pool: the wave runs into the far end wall, or the surfer runs out of face at a side wall: the ride is over.
   if(wavePoolStage&&!failed&&surfMotion.takeoff?.phase==='riding'&&wavePoolStage.rideOver(waveWorld.localToWorld(poolRider.copy(surferLab.position)))){rideLog.ended('wall');if(competitionActive)endPoolRun();else{surfScoring.endSection();surfScoring.finishRide();recordFinishedWave(waveSummary());startFreeSurfRide();}}
   const settled=!isDynamic(surfMotion)||surfMotion.aerial.phase==='grounded'&&!surfScoring.awaitingRideOut;
   // A closeout ends the wave (break-profile.ts closeoutFinish): once it reaches a riding surfer
   // the wave is over; still in the tube they are swallowed, otherwise they ride it out clean.
   // Ridden in until the wave dies on the sand under them (wave.ts waveLandfall): it throws
   // the rider up onto the dry sand, like the real thing.
   const landX=settings.profile&&!settings.secret&&breakRideEnd(settings.profile)<1?breakPosition(settings.profile,breakRideEnd(settings.profile)):Infinity;
   // A Super Wedge flight (super-wedge.ts) is across the bay, clear of the wave dumping on the sand behind it;
   // its clean splashdown past the Rock ends the wave.
   const wedgeFlight=isDynamic(surfMotion)&&!!surfMotion.aerial.wedge&&surfMotion.aerial.phase!=='grounded',wedgeLanded=wedgeFlight&&isDynamic(surfMotion)&&!!surfMotion.superWedge?.landed;
   if(wedgeLanded){superWedgeHud.show('landed');actionAudio.superWedgeLanded();}
   if(isDynamic(surfMotion)&&!wedgeFlight&&!surfMotion.reason&&surfMotion.takeoff?.phase!=='paddling'&&surfMotion.takeoff?.phase!=='popup'&&waveLandfall(surfMotion.x,time,settings)>=.5){surfMotion.reason=SAND_SLAM_REASON;actionAudio.sandSlam();}
   // Waimea's shorey (waimea-shorey.ts), judged as its shorebreak closes out: out of the draining barrel by then,
   // having ridden it, the bonus and the wave is over clean (no slam up the sand); still inside, swallowed.
   // A closeout or a section coming down the line (section-cue.ts): the cameras turn to show it, its sound plays.
   {const ride=rideWaveSettings(),riding=isDynamic(surfMotion)&&!surfMotion.reason&&(!surfMotion.takeoff||surfMotion.takeoff.phase==='riding');
    const coming=sectionCue.step(time,riding&&isDynamic(surfMotion)?sectionsAhead(waveLifecycle(time,ride).peelTime,ride,surfMotion.x,surfMotion.velocityAlong):[]);
    if(coming==='closeout')actionAudio.closeoutIncoming();else if(coming)actionAudio.sectionIncoming();}
   let shoreyMade=false;
   if(isDynamic(surfMotion)&&settings.profile&&!settings.secret&&!wedgeFlight&&!surfMotion.reason&&(!surfMotion.takeoff||surfMotion.takeoff.phase==='riding')){
    if(shorey.motion!==surfMotion){shorey.motion=surfMotion;shorey.state=newShorey();}
    stepShorey(shorey.state,settings.profile,surfMotion.x,surfMotion.barrel.inside);
    const verdict=shorey.state.judged?'riding':shoreyVerdict(settings.profile,peelPosition(waveLifecycle(time,settings).peelTime,settings),shorey.state.tubed,surfMotion.barrel.inside);
    if(verdict!=='riding')shorey.state.judged=true;
    if(verdict==='made-it'){rideLog.ended('shorey');surfScoring.awardWaveBonus(SHOREY.bonus);superWedgeHud.show('shorey');actionAudio.waimeaShorey();shoreyMade=true;}
    else if(verdict==='swallowed'){surfMotion.reason=CLOSEOUT_SWALLOWED_REASON;actionAudio.closeoutSwallowed();}
   }
   // (Teahupoʻo's final air, landed, has flown its end bowl: the ride finishes, the bowl shutting behind it.)
   let closeout=!shoreyMade&&settings.profile&&!settings.secret&&isDynamic(surfMotion)&&!wedgeFlight&&!surfMotion.reason&&!surfMotion.aerial.finishAirLanded&&(!surfMotion.takeoff||surfMotion.takeoff.phase==='riding')
    ?closeoutFinish(settings.profile,peelPosition(waveLifecycle(time,settings).peelTime,settings),surfMotion.x,surfMotion.barrel.inside,{heading:surfMotion.heading,u:surfMotion.u,airborne:surfMotion.aerial.phase!=='grounded'}):'riding';
   if((closeout==='swallowed'||closeout==='caught')&&isDynamic(surfMotion)){surfMotion.reason=closeout==='caught'?CLOSEOUT_CAUGHT_REASON:CLOSEOUT_SWALLOWED_REASON;actionAudio.closeoutSwallowed();}
   else if(closeout==='over')rideLog.ended('closeout');
   // The shorebreak dumping by the beach slams the rider and throws them up the sand,
   // rather than letting them ride the whitewater in across it.
   if(closeout==='over'&&isDynamic(surfMotion)&&!surfMotion.reason&&surfMotion.x>=landX-SAND_SLAM_ZONE){surfMotion.reason=SAND_SLAM_REASON;actionAudio.sandSlam();closeout='riding';}
   // (A closeout air lands first.)
   // Pulling off over the back as the wave ends (pull-off.ts): ✕ (Shift) three times fast where it's offered. Out of
   // the tube he pulls off now; in it, he pulls out of it (banked), and pulls off the frame after, once it's scored.
   let pulledOff=pullOffNext;pullOffNext=false;
   if(isDynamic(surfMotion)&&!settings.secret&&!wedgeFlight&&!failed&&!pulledOff&&surfMotion.aerial.phase==='grounded'&&(!surfMotion.takeoff||surfMotion.takeoff.phase==='riding')&&!hiddenPath.cinematic){
    if(pullOffLast&&time>pullOffLast.t)pullOffPace+=((surfMotion.x-pullOffLast.x)/(time-pullOffLast.t)-pullOffPace)*Math.min(1,(time-pullOffLast.t)/.4);
    pullOffLast={x:surfMotion.x,t:time};
    const offered=pullOffOffered(settings.profile,surfMotion.x,pullOffPace);
    if(pullOffTaps.step(padSteering?padInput.aerial:rideKeys.has('ShiftLeft')||rideKeys.has('ShiftRight'),time,offered)){if(pullOutOfTube(surfMotion.barrel))pullOffNext=true;else pulledOff=true;}
    // (Its prompt where it's prompted, or once he's tapping: down Snapper's Superbank it's offered the whole way.)
    pullOffHud.show(offered&&(pullOffPrompted(settings.profile,surfMotion.x,pullOffPace)||pullOffTaps.count(time)>0)&&!pulledOff&&!pullOffNext,pullOffTaps.count(time));
   }else if(!pulledOff){pullOffLast=undefined;pullOffTaps.reset();pullOffHud.show(false,0);}
   const waveEnded=pulledOff||shoreyMade||wedgeLanded||!wedgeFlight&&closeout==='over'&&isDynamic(surfMotion)&&surfMotion.aerial.phase==='grounded'||!wedgeFlight&&!!settings.profile&&eligibleForFinish(surfMotion.x,Math.max(breakPosition(settings.profile,breakFinishProgress(settings.profile)),hiddenPath.returns?hiddenPath.finishX:0),!!surfMotion.reason,!isDynamic(surfMotion)||surfMotion.aerial.phase==='grounded',surfScoring.awaitingRideOut,hiddenPath.phase,isDynamic(surfMotion)&&surfMotion.barrel.inside);
   // (A pool heat: a fall ends the run, as does missing the wave: each surfer gets the machine's wave once.)
   if(isWavePool&&competitionActive){if(failed)endPoolRun();}
   else if(waveEnded)beginWaveCloseout(false,pulledOff);
   else if(failed&&!calmEntryMiss&&!superAirDemo&&!hiddenReplay&&settings.profile)beginWaveCloseout(true);
   else if(competitionActive){
    const action=competitionRideAction(heat,{waveEnded,failed,settled,hasFailure:!!surfMotion.reason,takeoffPhase:heatTakeoffPhase,missedEntry:calmEntryMiss});
    if(action==='judges')beginRideFinish();
    else if(action==='next-wave')beginWaveCloseout(failed);
    // A missed paddle still lets the player retry their chosen drop-off.
    else if(action==='retry'){submitCompetitionWave();competitionActive=false;}
   }
  }
  if(secretInspect&&hiddenPath.phase==='riding'&&hiddenPath.remaining<25){secretInspect=false;togglePause();}
  if(!superAirReplay.waiting&&!paused&&!rideFinish.active&&!waveCloseout.active&&(hiddenReplay&&hiddenPath.phase==='complete'&&surfMotion&&isDynamic(surfMotion)&&surfMotion.aerial.phase==='grounded'||superAirDemo&&surfMotion&&(surfScoring.last?.kind==='air'||surfMotion.age>=6*(isDynamic(surfMotion)?superAirAirtimeScale(surfMotion.aerial.superAir):1))||!surfMotion&&time>=Number((byId('timeline') as HTMLInputElement).max)||surfMotion?.reason&&(!animateFailure||surferLab.wipeout.finished&&!holdDownLingers()&&!wipeVoice.holding)||carvingTest&&surfMotion&&!surfMotion.reason&&(lineDemo?lineDemo.finished:surfMotion.age>=9)))togglePause();
 }
 // A replay can pause on the same fixed step as touchdown. Clear the air clock
 // on contact as well as at the next frame, so no slow-motion state leaks out.
 if(airMoveActive&&(!surfMotion||!isDynamic(surfMotion)||!!surfMotion.reason||!isAirMovePhase(surfMotion.aerial.phase))){
  carveTime.reset();setData(readout,'timeScale','1');setData(readout,'airSlowMotion','false');
 }
 previousWaveHud.update(paused||document.hidden||heatVersus.active||playerSelect.active?0:dt,waveCloseout.departing,waveCloseout.opacity,rideFinish.active||breakComplete,waveCloseout.covered);
 crowdWarning=surfMotion?sessionCrowd.update(time,settings,surfMotion.x,surfMotion.u,sessionSetup.crowds&&!rideFinish.active):'';
 const cloudDrift=sessionSetup.weatherDrift?.12+.12*Math.sin(time/24+(settings.conditions?.seed??1)) :0;
 lighting.weatherSky.value.y=THREE.MathUtils.clamp(weatherConditions.cover+cloudDrift,0,1);lighting.weatherSky.value.z=THREE.MathUtils.clamp(weatherConditions.dark+cloudDrift*.6,0,1);lighting.weatherSun.value=weatherConditions.sun*(1-cloudDrift*.6);
 updateBoostFeedback(dt);superWedgeHud.update(paused?0:dt,!surferLab.enabled||rideFinish.active);tapeLive(performance.now());careerTape?.update(paused?0:dt,!surfMotion||waveCloseout.active||isDynamic(surfMotion)&&surfMotion.takeoff?.phase==='paddling',!surferLab.enabled||rideFinish.active);socialHud.update(paused?0:dt);updateWipeoutFeedback();updateRideAudio();updateExtraAudio();updateEntryJetskiAudio();
 if(flyAround.active)flyAround.update(impactDt);else{updateDroneFollow();orbit.update();updateSurfCamera(paused?0:dt);}
 // The filmed views draw from further out (game-camera.ts FILMED_NEAR): the far coast resolves without stripes.
 {const near=flyAround.active||povActive||!cineView?.1:filmedNear(camera.position,camera.getWorldDirection(filmedNearDirection),camera.fov,ocean.position.y,previousRider);
  if((!povActive||flyAround.active)&&Math.abs(camera.near-near)>1e-3){camera.near=near;camera.updateProjectionMatrix();}}
 // Candid, non-perfect framing on every camera (off with reduced motion).
 if(!reducedMotion.matches&&cameraShakeOn&&!flyAround.active){shakeTime+=paused?0:dt;const [px,py,pz]=cameraShake(shakeTime);camera.rotateX(px);camera.rotateY(py);camera.rotateZ(pz);
  // The blowout's blast rattles the lens (as much of the picture on every camera: a zoom lens takes a smaller
  // angle, impactShakeScale).
  if(blowoutShake>0){const k=blowoutShake*.022*impactShakeScale(camera.fov);camera.rotateX(Math.sin(shakeTime*61)*k);camera.rotateY(Math.sin(shakeTime*47+1)*k);camera.rotateZ(Math.sin(shakeTime*53+2)*k*.6);}}renderer.info.reset();
 renderPasses.frameStart();
 updateCoastParallax();
 const natureStart=performance.now();updateNature(gameDt,impactDt); // visuals on game time (slow motion), sound on wall time
 profiler.record('Nature mode',performance.now()-natureStart);
 updateSoundtrack();beachAmbience.update();
 contestScene.update(heat,!isFreeSurf&&!isWavePool&&competitionActive&&!rideFinish.active&&!heatVersus.active&&!playerSelect.active&&!hiddenPath.cinematic,time,settings,surfMotion,handedness,surfaceStyle.value);
 {const showBoard=careerBoard?!rideFinish.active&&!playerSelect.active:!isFreeSurf&&competitionActive&&!rideFinish.active&&!heatVersus.active&&!playerSelect.active;
  heatHud.update(careerBoard??heat,showBoard,paused,waveCloseout.departing,
   !!surfMotion&&!surfMotion.reason&&(!surfMotion.takeoff||surfMotion.takeoff.phase==='riding')&&!waveCloseout.active,careerBoard?careerBoardView:undefined);
  heatBug.update(careerBoard??heat,showBoard,paused,waveCloseout.departing,careerBoard?careerBoardView:undefined);}
 if(rivalCall&&competitionActive&&!paused&&!heatVersus.active&&!playerSelect.active&&lineupRival.state!=='away'){rideCall.show(rivalCall[0],rivalCall[1],'rule');rivalCall=undefined;}
 if(!competitionActive||rideFinish.active||!surfMotion||lineupRival.state==='waiting'&&heat.priority?.riding['cpu-0'])lineupRival.clear();else lineupRival.update(paused||document.hidden||heatVersus.active||playerSelect.active?0:dt,time,rideWaveSettings(),heat.elapsed);
 finishScene.update(rideFinish);finishHud.update(rideFinish);
 if(rideFinish.active&&!flyAround.active){
  const end=rideFinish.target,island=rideFinish.id==='cloudbreak',venueShot=finishVenueShot(rideFinish.id,end);
  const desired=isNewFinish(rideFinish.id)?venueShot.position:end.clone().add(new THREE.Vector3(.4,3.8,island?9.5:-8));
  const focus=isNewFinish(rideFinish.id)?venueShot.focus:end.clone().add(new THREE.Vector3(0,2,island?-2.2:3));
  desired.x*=handedness;focus.x*=handedness;
  const report=byId('finish-hud-layout').getBoundingClientRect();
  const narrowFinish=innerWidth<=800,finishWidth=narrowFinish?innerWidth:Math.max(300,report.left-20),finishHeight=narrowFinish?Math.max(200,report.top-12):innerHeight;
  desired.sub(focus).multiplyScalar(Math.max(1,1.15/(finishWidth/finishHeight))).add(focus);
  if(!finishPostShot)camera.position.copy(desired);else camera.position.lerp(desired,1-Math.exp(-dt*2.5));
  finishPostShot=true;
  camera.clearViewOffset();camera.fov=45;
  if(finishPostShot){
   const freeWidth=finishWidth,freeHeight=finishHeight;
   // Centre the ceremony in the region left clear by the report, including
   // the bottom-sheet arrangement on narrow screens.
   camera.setViewOffset(innerWidth,innerHeight,(innerWidth-freeWidth)/2,(innerHeight-freeHeight)/2,innerWidth,innerHeight);

  }
  camera.updateProjectionMatrix();camera.lookAt(focus);orbit.target.copy(focus);
 }

 // Project the rendered rider after the camera update; HUD timing stays in real time.
 camera.updateMatrixWorld(true);
 const balanceVisible=!!surfMotion&&isDynamic(surfMotion)&&tailFlairActive(surfMotion.tailFlair)&&!isLipBlast(surfMotion.tailFlair.mode)&&surfMotion.tailFlair.mode!=='face'; // a blast has no balance game
 arcHudProjection.copy(surferLab.position);arcHudProjection.x*=handedness;if(!balanceVisible)arcHudProjection.y+=.55;
 arcHudProjection.project(camera);
 // (The canvas's box, read again only after a resize and twice a second: read every frame it forced a page layout
 // after the frame's HUD writes, about 1 ms a frame on LOW. Nov 10 2026.)
 if(!arcViewportBox||arcViewportAge++>=30){arcViewportBox=renderer.domElement.getBoundingClientRect();arcViewportAge=0;}
 const arcViewport=arcViewportBox;
 const arcAnchor={x:arcViewport.left+(arcHudProjection.x+1)*arcViewport.width*.5,
  y:arcViewport.top+(1-arcHudProjection.y)*arcViewport.height*.5,
  visible:!!surfMotion&&!rideFinish.active&&!waveCloseout.carrying&&Number.isFinite(arcHudProjection.x)&&Number.isFinite(arcHudProjection.y)
   &&arcHudProjection.z>=(camera.reversedDepth?0:-1)&&arcHudProjection.z<=1&&Math.abs(arcHudProjection.x)<=1&&Math.abs(arcHudProjection.y)<=1,
  viewportWidth:innerWidth,viewportHeight:innerHeight};
 let boardAngle=0;
 if(balanceVisible){
  arcHudNose.set(1,0,0).applyQuaternion(surferLab.boardOrientation).add(surferLab.position);arcHudNose.x*=handedness;arcHudNose.project(camera);
  boardAngle=Math.atan2(-(arcHudNose.y-arcHudProjection.y)*arcViewport.height,(arcHudNose.x-arcHudProjection.x)*arcViewport.width);
  if(boardAngle>Math.PI/2)boardAngle-=Math.PI;if(boardAngle< -Math.PI/2)boardAngle+=Math.PI;
 }
 scoreHud.update(surfScoring,dt,!!surfMotion&&surferLab.enabled&&!waveCloseout.departing,paused||document.hidden,surferLab.wipeout.active,carvingTest||superAirDemo||hiddenReplay);
 recentWavesHud.update({visible:(minimalGameMode||competitionActive)&&!!surfMotion&&surferLab.enabled&&!rideFinish.active&&!heatVersus.active&&!playerSelect.active,heat:competitionActive?heat:undefined,holdNewest:previousWaveHud.holding});
 // (No live judging panel: it showed the wave's score as it was surfed, and the judges' reveal after the wave had
 // nothing left to tell. The user, Nov 26 2026: it "defeats the whole purpose and suspense of the judges scores".)
 {const m=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined,phase=m?m.aerial.phase:'grounded',wiped=surferLab.wipeout.active&&surferLab.wipeout.impact;
  // Rings where the rider comes down on the water (harder the faster he falls) and where he wipes out.
  if(m&&phase==='landing'&&(ringAirPhase==='flight'||ringAirPhase==='launch'))impactRings.add(surferLab.root.localToWorld(impactAt.copy(surferLab.position)),'landing',time,.3+Math.max(0,-m.aerial.velocity[1])/10);
  if(wiped&&!ringWiped)impactRings.add(surferLab.root.localToWorld(impactAt.copy(surferLab.position)),'wipeout',time);
  ringAirPhase=phase;ringWiped=wiped;impactRings.update(time);}
 landingImpact.update(surfScoring.last,impactDt,!!surfMotion&&surferLab.enabled&&!rideFinish.active&&!waveCloseout.departing&&!surferLab.wipeout.active&&!document.body.classList.contains('pause-lounge-open'));
 scoreHud.positionArc({...arcAnchor,boardAngle},dt,paused||document.hidden);
 const flowWipe=!!surferLab.wipeout.active&&!!surferLab.wipeout.impact;
 if(flowWipe&&!flowWipedOut){showFlow(flowmeter.wipeout());if(comboLetters.fail()>0){runHud?.call('LETTERS LOST','lost');if(!runHud&&ladderVenue)rideCall.show('LETTERS LOST','C-O-M-B-O · ONE WAVE ONLY','hazard');actionAudio.runCue('sfx:combo-lost');}}
 flowWipedOut=flowWipe;
 updateTimedRun(dt);updateNominator(dt);
 {const ride=rideWaveSettings(),surface=(x:number,u:number)=>sampleTravellingWave(x,u,time,ride);wildlifeView.update(encounters,dt,surface,time);
  channelBoats.sync(settings.profile);channelBoats.update(time);reefTowers.sync(rideFinish.active?undefined:settings,breakEnvironment.worldZ,handedness,breakEnvironment.root.visible);
  const m=surfMotion,riding=!!m&&surferLab.enabled&&!rideFinish.active;
  // The nearest hurdle or shark ahead, counted down (hazard-countdown.ts): only while the wave is being ridden.
  hazardCounter.update(riding&&isDynamic(m)&&!m.reason&&(!m.takeoff||m.takeoff.phase==='riding')?hazardCountdown(encounters,m.x):undefined);
  // And on the wave face ahead of him (hazard-face-mark.ts), the same while; gone at once in a replay or flying around.
  if(superAirReplay.active||studio?.active||flyAround.active)hazardFaceMark.clear();
  else hazardFaceMark.update(riding&&isDynamic(m)&&!m.reason&&(!m.takeoff||m.takeoff.phase==='riding')?faceTarget(encounters,m.x):undefined,m&&isDynamic(m)?m.x:0,surface,camera,paused?0:dt);
  // (The close whale launches beside a rider, coming down where the camera sees it. Its splash down, within 90 m of the
  // camera, throws water on the lens (the close one's a good spray whatever the distance): only the splash down, and only
  // 2-4 s after it, as the water thrown up comes down on the camera (the user, Oct 24 2026: "make sure the drops only
  // hit the lens 2-4 seconds after the splashdown").)
  const up=riding&&!!m&&!(isDynamic(m)&&m.takeoff&&m.takeoff.phase!=='riding');
  ambientWhales.update(paused?0:dt,settings.profile?.id,up?{x:m!.x,back:x=>sampleTravellingWave(x,.72,time,ride)[2],
   sees:p=>{lensSplash.copy(p).project(camera);return (camera.reversedDepth?lensSplash.z>0:lensSplash.z<1)&&Math.abs(lensSplash.x)<.72&&lensSplash.y<.85;}}:undefined,(at,close,size)=>{
   if(size<1)return;const d=camera.position.distanceTo(at);if(d>=90&&!close)return;lensSplash.copy(at).project(camera);
   lensDrops.splash(size*Math.max(close?.6:0,Math.pow(Math.max(0,1-d/90),.6)),(camera.reversedDepth?lensSplash.z>0:lensSplash.z<1)?THREE.MathUtils.clamp(lensSplash.x,-1,1):0,2+Math.random()*2);},
   // Its song, launch and splash: the one beside you full, the humpbacks out to sea quieter the further off.
   (sound,at,close)=>{const gain=close?1:Math.pow(Math.max(0,1-camera.position.distanceTo(at)/WHALE_HEARD),1.5);if(gain>.05)actionAudio.whaleCue(`sfx:whale-${sound}`,gain);});
  lensDrops.update(paused?0:dt);
  // (Refracted through the picture's last pass while any water is on the lens.)
  clearwaterGlare.lensWater(lensDrops.on?lensDrops.texture:null,lensDrops.wet,lensDrops.sheet,lensDrops.sheetAt,lensDrops.drain);
  // The spray coming down after a hold-down, till it's done or the wave's over (resurface-spray.ts).
  if(surferLab.wipeout.active){resurfaceSpray.update(paused?0:dt);if(resurfaceSpray.active)resurfaceSpray.follow(resurfacePoint(resurfaceAt));}
  else{resurfaceSpray.stop();resurfaced=false;upsetVoiced=false;}
  // Back on his board, upset (wipeout-upset.ts): his voice as he starts shaking his head. (Its clock runs only while the
  // hold-down's lens holds on him, so only then.)
  if(!upsetVoiced&&surferLab.wipeoutUpsetAge>=WIPEOUT_UPSET.delay){upsetVoiced=true;actionAudio.wipeoutUpset();}
  // The crew's voices ride along with him (the user, Nov 14 2026: "never the complete audio ... Make them ride along"):
  // the lifeguard's ski stays by him till his line's done and he never talks over himself (surf-crew.ts); the girl on
  // the loose ski gives chase while she talks (wildlife.ts RIDE_ALONG); each line as loud as its speaker is near him now.
  const lifeguardTalking=actionAudio.crewTalking('lifeguard'),girlTalking=actionAudio.crewTalking('girl');
  if(lifeguardTalking){voiceRider.copy(surferLab.position);surferLab.root.localToWorld(voiceRider);crew.group.worldToLocal(voiceRider);}
  if(crew.update({dt,riding,ski:!!settings.profile,riderX:m?.x??0,riderU:m?.u??.2,down:!!m?.reason&&!(isDynamic(m)&&m.takeoff&&m.takeoff.phase!=='riding'),up:!!m&&!m.reason&&!(isDynamic(m)&&m.takeoff&&m.takeoff.phase!=='riding')&&!rideFinish.active,tube:!!m&&isDynamic(m)&&m.barrel.inside,hush:girlTalking,talking:lifeguardTalking,...lifeguardTalking?{riderAt:voiceRider}:{}},surface)&&!paused)actionAudio.lifeguardYell(voiceGain(crew.ski.getWorldPosition(voiceAt)));
  else if(lifeguardTalking&&crew.group.visible&&crew.ski.visible)actionAudio.crewVoiceLevel('lifeguard',voiceGain(crew.ski.getWorldPosition(voiceAt)));
  if(girlHolds>0&&girlCaller){
   if(!lifeguardTalking){girlHolds=0;if(!paused&&(girlCaller.along||Math.abs(girlCaller.x-(m?.x??0))<25)&&wildlifeView.callerAt(girlCaller,voiceAt))actionAudio.bikiniGirlCall(voiceGain(voiceAt));}
   else if(!paused&&(girlHolds+=dt)>GIRL_HOLDS)girlHolds=0;}
  if(girlCaller?.along)girlCaller.along.talking=girlTalking||girlHolds>0;
  if(girlTalking&&girlCaller&&wildlifeView.callerAt(girlCaller,voiceAt))actionAudio.crewVoiceLevel('girl',voiceGain(voiceAt));
  propAudioView.dt=paused?0:dt;propAudioView.active=riding&&!paused&&!document.hidden;propAudioView.drone=crew.drone;propAudioView.ski=crew.ski;propAudioView.jetskis=wildlifeView.members('jetski');propAudioView.kayaks=wildlifeView.members('kayak');propAudioView.dinghies=wildlifeView.members('dinghy');propAudioView.boats=channelBoats.boats;propAudioView.dolphins=wildlifeView.audible('dolphins');propAudioView.whales=wildlifeView.audible('whale');propAudioView.orcas=wildlifeView.audible('orca');propAudio.update(propAudioView);statPickupsView.update(statPickups,statPickups.length>0,surfMotion?.x??0,dt,(x,u)=>sampleTravellingWave(x,u,time,ride),v=>waveWorld.localToWorld(v),STAT_POINTS.showAhead);igBoostView.update(igBoost?[igBoost]:undefined,!!igBoost,surfMotion?.x??0,dt,(x,u)=>sampleTravellingWave(x,u,time,ride),v=>waveWorld.localToWorld(v),STAT_POINTS.showAhead);secretTapeView.update(secretTape?[secretTape]:undefined,!!secretTape,surfMotion?.x??0,dt,(x,u)=>sampleTravellingWave(x,u,time,ride),v=>waveWorld.localToWorld(v),SECRET_TAPE.showAhead);statueView.update(statuePickup?[statuePickup]:undefined,!!statuePickup,surfMotion?.x??0,dt,(x,u)=>sampleTravellingWave(x,u,time,ride),v=>waveWorld.localToWorld(v),GILGAMESH.showAhead);paintHueys();}
 flowHud.update(flowmeter,dt,!!surfMotion&&surferLab.enabled&&!rideFinish.active&&!waveCloseout.departing,paused||document.hidden);
 if(waveCloseout.carrying||surfMotion?.takeoff&&surfMotion.takeoff.phase!=='riding'){barrelHud.hidden=true;boostHud.hidden=true;aerialHud.hidden=true;}
 flowControls.update(flowPump,activeControlPlan==='flow'&&!!surfMotion&&!carvingTest&&!superAirDemo&&!hiddenReplay&&!waveCloseout.departing&&!rideFinish.active&&(!surfMotion.takeoff||surfMotion.takeoff.phase==='riding'),surfMotion?.speed??0,surfScoring.flowWindow?.section??'flat',surfScoring.flowWindow?.open??false,paused||document.hidden);
 if(heldStack&&!stackWaitsForReplay()){const call=heldStack;heldStack=undefined;showStack(call);}
 stackHud.update(dt,paused||document.hidden);
 comboHud.update(surfScoring,!waveCloseout.departing&&surferLab.enabled&&surferLab.visual==='authored'&&(!surfMotion?.takeoff||surfMotion.takeoff.phase==='riding'),paused||document.hidden);
 actionAudioControls.update();
 hiddenHud.update(hiddenPath,!!surfMotion&&surferLab.enabled,hiddenReplay);
 const islandFinish=rideFinish.active&&rideFinish.id==='cloudbreak';
 // Hide only the gameplay water for the separate, authored resort lagoon.
 // Visibility is restored in the same frame, including after renderer errors.
 const concealed=islandFinish?[sky,wave,ocean,foam,impactWhitewater.mesh,mainWaveExterior.mesh,crestSpray.mesh,barrelSpit.mesh,arcadeCrest.mesh,crestMist.mesh,lipVeil.mesh,hiddenVisual.root,shadowSun,light]:rideFinish.active&&finishScene.waterDiagnostics?.state==='ready'?[ocean,wave,foam,impactWhitewater.mesh,mainWaveExterior.mesh,crestSpray.mesh,barrelSpit.mesh,arcadeCrest.mesh,hiddenVisual.root]:[];
 lighting.weatherTime.value=time;
 finishWaveSheet(); // (the worker's sheet, before anything draws)
 if(sky.visible&&!islandFinish){const cloudStart=performance.now();weatherClouds.update(renderer);profiler.record('Cloud panorama submit',performance.now()-cloudStart);}
 cloudShadowFocus.copy(surferLab.position).multiply(waveWorld.scale); // (the wave's world is mirrored for a left)
 cloudShadow.update(renderer,camera.position,cloudShadowFocus,paused?0:dt);light.intensity=shadowSun.intensity=keyLight*cloudShadow.key;
 weatherRain.update(time,camera,weatherConditions.rain,weatherWind(weatherSelection,1,forecastWind),cameraControl.value==='underwater'||islandFinish);
 // (And on the water: rings, craters and their stipple, rain-surface.ts. Not seen from under it.)
 clearwaterUniforms.cwRain.value=cameraControl.value==='underwater'?0:weatherConditions.rain*devRainOnWater;
 // Under the water (underwater.ts): looked for only where game cameras never go (the reef views, orbit, Fly Around)
 // or while a wipeout holds him under (the hold-down shot, POV's lens), close to sea level or below. Its own extinction then stands in for the view's fog.
 {const gameView=!flyAround.active&&!(surferLab.wipeout.active&&surferLab.wipeout.impact)&&(isPlayerCameraView(cameraControl.value)||['surf','planning','coastal'].includes(cameraControl.value));
  const at=!gameView&&camera.position.y<UNDERWATER.checkBelow?waterAbove(camera.position,[wave,ocean]):undefined;
  // (Under it, the sea draws nothing over the wave's body: underwater.ts UNDER_WAVE.)
  layWaveFootprint(!!at?.under&&wave.visible,crestX(0),crestX(nx),handedness,(x,u)=>sampleTravellingWave(x,u,time,settings));
  updateUnderwater(camera,at,time,lighting.skySun.value,settings.profile?BREAK_GEOGRAPHY[settings.profile.id].fog:0x31535c,1-.85*Number(lightingPresets[lightingName].night),holdDown.active?1:0);
  breakEnvironment.dressSeabed(camera,underwaterUniforms.uwOn.value>.5,time);
  underwaterLife.update({time,share:graphics.tier.underwaterLife,holdDown:lifeHoldDown()});
  // A wipeout's lens (the hold-down's, POV's) coming up out of the water, not cut away from it: water runs off the glass
  // and the wave's spray is still coming down round him. Once a wipeout.
  const under=underwaterUniforms.uwOn.value>.5;
  if(lensUnder&&!under&&!resurfaced&&surferLab.wipeout.active&&camera.position.distanceToSquared(lensWas)<1){
   resurfaced=true;lensDrops.surface();
   // (Toward the beach: the wave's frame is the rider's root's, mirrored for a left.)
   const p=surferLab.position;resurfacePoint(resurfaceAt);surferLab.root.localToWorld(resurfaceShore.set(p.x,0,p.z+1)).sub(surferLab.root.localToWorld(lensWas.set(p.x,0,p.z)));
   resurfaceSpray.start(resurfaceAt,resurfaceShore);
  }
  lensUnder=under;lensWas.copy(camera.position);}
 // (Strikes under a storm deck, whose base is ~700 m: weather-clouds.ts.)
 lightning.update(paused?0:gameDt,camera,cameraControl.value==='underwater'||underwaterUniforms.uwOn.value>.5||islandFinish?0:lightningRate(weatherConditions.clouds,weatherConditions.rain),700,ocean.position.y,weatherFog.density,renderer.domElement.height);
 const visibility=concealed.map(o=>o.visible),savedFog=scene.fog;
 if(!scene.fog)scene.fog=weatherFog;
 if(underwaterUniforms.uwOn.value>.5&&clearwaterUniforms.cwEnabled.value>.5)scene.fog=null;
 concealed.forEach(o=>o.visible=false);if(islandFinish)scene.fog=null;
 const transferStart=performance.now();surferLab.updateAppearance();profiler.record('Character transfer',performance.now()-transferStart);
 // POV: the lens sits inside the head; hide it and the body against the eyes for this
 // frame's passes only (replays capture bone scale after rendering, so it is restored below).
 surferLab.setFirstPerson(povActive&&!flyAround.active);
 setData(document.documentElement,'characterStatus',surferLab.characterStatus);
 const waterDetailStart=performance.now();clearwater.prepare(time,camera,!rideFinish.active&&!document.hidden);profiler.record('Water B submit',performance.now()-waterDetailStart);
 lighting.realSea.value=usesRealSea(clearwater.model)?1:0; // water models C, D and E: photographic whitewater and sea
 // The shallows tint stands in for Clearwater's seabed only where C has to fall back without it.
 breakEnvironment.setShallows(usesRealSea(clearwater.model)&&!!clearwater.diagnostics.error);
 const oceanDetailStart=performance.now();prepareOpenWater(time,clearwaterUniforms.cwEnabled.value>.5&&!rideFinish.active&&!document.hidden);profiler.record('Distant ocean submit',performance.now()-oceanDetailStart);
 const distantStatus=byId('distant-ocean-status'),distantDetail=openOcean.diagnostics;
 setText(distantStatus,distantDetail.error||(openOcean.choice==='current'?'Current distant water':clearwater.model==='a'?'Spectral preview needs water model B or C':`Spectral ocean · ${distantDetail.state} · 3 scales · ${distantDetail.passes} passes`));
 Object.assign(distantStatus.dataset,{state:distantDetail.state,frames:String(distantDetail.frames),passes:String(distantDetail.passes),targets:String(distantDetail.targets),textureMiB:String(distantDetail.textureMiB)});
 const waterDetail=clearwater.diagnostics,waterStatus=byId('water-model-status');
 const nagiDetail=waterDetail.model==='d'?nagiOcean.diagnostics:undefined,webDetail=waterDetail.model==='e'?webOcean.diagnostics:undefined;
 setText(waterStatus,waterDetail.error||(waterDetail.model==='a'?'A · Current water':waterDetail.model==='b'?`B · Clearwater trial · ${waterDetail.state}`:webDetail?(webFailed?'E · web-ocean could not run here · showing C water':webDetail.error||`E · web-ocean · ${webDetail.state} · ${webDetail.passes} passes`):!nagiDetail?`C · Photographic · ${waterDetail.state}`:nagiFailed?'D · NAGI ocean could not run here · showing C water':nagiDetail.error||`D · NAGI ocean · ${nagiDetail.state} · ${nagiDetail.passes} passes`));
 Object.assign(waterStatus.dataset,{model:waterDetail.model,state:waterDetail.state,frames:String(waterDetail.frames),passes:String(waterDetail.passes),targets:String(waterDetail.targets),textureMiB:String(waterDetail.textureMiB)});
 temporalUpscale.engage(taaWanted&&clearwaterUniforms.cwEnabled.value>.5&&!rideFinish.active);
 catchUpWaveSheet();chooseSeeThrough();
 const depthStart=performance.now();if(!islandFinish)softParticles.renderDepth();profiler.record('Depth submit',performance.now()-depthStart);
 sky.position.copy(camera.position);syncRainbow(now);
 const renderStart=performance.now();
 try{
  if(rideFinish.active){
   finishScene.prepare(renderer,scene,camera,rideFinish.age);
   const waterStatus=finishScene.waterDiagnostics;
   const finishElement=document.getElementById('ride-finish');
   if(finishElement&&waterStatus)Object.assign(finishElement.dataset,{waterRenderer:'coastal-ocean',waterLocation:rideFinish.id,waterState:waterStatus.state,waterFrames:String(waterStatus.frame??0),waterCaptures:String(waterStatus.captures??0),waterError:waterStatus.error});
  }
  if(riderRimTick++%30===0)riderMoonRim.attach(surferLab.focusSubjects);riderMoonRim.update(riderRimColor,lighting.skySun.value,camera);
  airLensFocus.copy(surferLab.position);airLensFocus.y+=.65;surferLab.root.localToWorld(airLensFocus);
  const lensAerial=surfMotion&&isDynamic(surfMotion)?surfMotion.aerial:undefined;
  updateAFrame();breakEnvironment.followCamera(camera);
  {const m=surfMotion&&isDynamic(surfMotion)?surfMotion:undefined;clearwaterUniforms.cwMirrorOn.value=0;
   if(m&&surferLab.enabled&&clearwaterUniforms.cwEnabled.value>.5&&liveReflections()){
    const c=faceContact(m.x,m.u,surfStartTime+m.age,settings);
    mirrorPoint.set(c.position.x*handedness,c.position.y,c.position.z);mirrorNormal.set(c.normal.x*handedness,c.normal.y,c.normal.z).normalize();
    // (The surfer and the lights on the mirror's layer: only they are drawn for it.)
    surferLab.root.traverse(o=>o.layers.enable(SURFER_MIRROR.layer));for(const o of scene.children)if((o as THREE.Light).isLight)o.layers.enable(SURFER_MIRROR.layer);
    if(surferMirror.render(scene,camera,mirrorPoint,mirrorNormal))clearwaterUniforms.cwMirrorOn.value=1;
   }}
  if(clearwaterUniforms.cwEnabled.value>.5&&probeCaptures()){waterProbe.update(performance.now()/1000,camera.position,isolateWaterProbe);clearwaterUniforms.cwProbeOn.value=waterProbe.ready?1:0;
   // Each new capture goes into the water's own environment maps (every water sheet carries surfaceFlow).
   if(waterProbe.version!==waterProbeVersion&&waterProbe.environment){waterProbeVersion=waterProbe.version;const env=waterProbe.environment;waveWorld.traverse(o=>{const w=o as THREE.Mesh;if(w.isMesh&&w.geometry?.attributes.surfaceFlow&&(w.material as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial)(w.material as THREE.MeshPhysicalMaterial).envMap=env;});}renderer.domElement.dataset.waterProbe=waterProbe.cost.toFixed(1);}
  const riderLive=!!surfMotion&&surferLab.enabled&&!waveCloseout.active&&!surfMotion.reason&&!surferLab.wipeout.active&&!rideFinish.active&&!heatVersus.active&&!playerSelect.active&&!hiddenPath.cinematic;
  // Blur the rider through flips, and a touch through other airs and lip moves; the lens pass and its depth sit inside it.
  trickBlurStrength=advanceTrickBlur(trickBlurStrength,riderLive&&surfMotion&&isDynamic(surfMotion)?trickBlurTarget({trick:surfMotion.aerial.trick,airborne:isAirborne(surfMotion.aerial),lipMove:tailFlairActive(surfMotion.tailFlair)}):0,dt);
  // The grain sits on the background only, from behind the rider (cine-lens.ts): his distance along this view.
  cineLens.focus=Math.max(1,-cineFocusPoint.copy(previousRider).applyMatrix4(camera.matrixWorldInverse).z);
  // The wave pool's long lens (pool-lens.ts): at every camera, focused on the rider as drawn (the air lens's point).
  const poolFocus=-cineFocusPoint.copy(airLensFocus).applyMatrix4(camera.matrixWorldInverse).z;
  advancePoolLens(cineLens,devPoolLens??(isWavePool&&!rideFinish.active&&!devFreeCam),poolFocus,dt,filmGrain,depthOfField);
  // V6 · Reef (reef-look.ts): its grade, and the filmed views' lens, at every camera (Fly Around keeps the grade).
  advanceReefGrade(cineLens,reefLook&&!devFreeCam,dt);flyLens.grade=cineLens.grade;
  // (Depth Of Field off: no big-air focus pull and no long-lens blur, the air haze kept. Fly Around films through its own
  // lens: FILM, a long lens on the rider at least, a big air's focus pull held; CLEAR, no lens blur, haze or trick blur.)
  const flying=flyAround.active,flyFilm=flying&&flyLook==='film',lensDof=flying?flyFilm:depthOfField;
  lightning.lit(()=>clearwaterGlare.render(()=>trickBlur.render(()=>airLens.render(dt,!lensDof?0:lensAerial?.wedge?Math.min(lensAerial.height,1.5):lensAerial?.height??0,lensDof?lensAerial?.phase??'grounded':'grounded',airLensFocus,riderLive&&(!flying||flyFilm),
   // (A Super Wedge flight keeps the bay and the Rock sharp: they are the show, so no big-air lens or haze.)
   (()=>{const a=bigAirDrama();return a&&!a.wedge&&!reducedMotion.matches?airHaze(a.velocity[1]):0;})(),time,flyFilm?Math.max(beachLensBlur,FLY_LOOK.blur):lensDof?beachLensBlur:0),flying&&!flyFilm?0:trickBlurStrength,()=>airLens.depthTexture),clearwaterUniforms.cwEnabled.value>.5&&!rideFinish.active,()=>airLens.depthTexture??trickBlur.depthTexture,
   // (Fly Around's FILM at the wave pool takes its long lens too, CLEAR none.)
   flying?(flyAroundLens(flyLens,flyLook,cineLens.focus),isWavePool&&flyFilm?holdPoolLens(flyLens,poolFocus):holdPoolLens(flyLens,poolFocus,false,false)):advanceCineLens(cineLens,devCine??((cineView||reefLook)&&!!surfMotion&&!rideFinish.active&&!devFreeCam),dt,filmGrain,depthOfField)));
  Object.assign(waterStatus.dataset,{glarePasses:String(clearwaterGlare.diagnostics.passes),glareMiB:clearwaterGlare.diagnostics.textureMiB.toFixed(2)});
  // The wipeout's last frame, held as the eraser wipe's still while the next wave goes in under it.
  if(wipeHoldPending){wipeHoldPending=false;if(waveCloseout.wipe&&waveCloseout.phase==='out'){eraserWipe.hold(renderer.domElement);waveCloseout.wipeCovered();}}
  if(moveRecorder&&surfMotion&&isDynamic(surfMotion)&&!paused){const m=surfMotion,f=m.tailFlair,b=surferLab.reoBoard;
   moveRecorder.capture(performance.now()/1000,{age:+m.age.toFixed(3),cutClip:f.mode==='cutback'?+cutbackClip(f).time.toFixed(3):null,u:+m.u.toFixed(4),heading:+m.heading.toFixed(3),course:+m.course.toFixed(3),speed:+m.speed.toFixed(2),bank:+m.bank.toFixed(3),
    rail:+m.pressure.toFixed(2),across:+m.velocityAcross.toFixed(2),mode:f.mode??null,phase:f.phase,time:+f.time.toFixed(3),extra:+(f.extra??0).toFixed(3),weight:+f.weight.toFixed(3),
    backside:!!m.backside,clip:surferLab.clipName??null,gapTail:b?+b.tail.toFixed(3):null,gapCentre:b?+b.centre.toFixed(3):null,gapNose:b?+b.nose.toFixed(3):null,frameWeight:b?+b.weight.toFixed(2):null,
    hand:handedness,brk:settings.profile?.id??null,
    // The move buttons' holds and the hold gauges' grades, to see a "the gauge didn't show" report in the frames.
    square:m.square?1:0,squareHeld:+(m.squareHeld??0).toFixed(3),reentryArmed:m.reentryArmed?1:0,release:f.release??null,held:+(f.held??0).toFixed(3),letGo:f.letGo?1:0,timing:f.timing??null,lipAt:f.lipAt===undefined?null:+f.lipAt.toFixed(2),out:f.out===undefined?null:+f.out.toFixed(2),
    gauge:document.getElementById('hold-gauge')?.hidden===false?1:0,plan:activeControlPlan,
    // Airs too (the user, Oct 25: an air landed through the lip called a wipeout): where along the wave, how far ahead of
    // the curl (m, + down the line), the flight and how it ended (debug/recordings/*-air).
    x:+m.x.toFixed(2),curl:+(m.x-peelPosition(waveLifecycle(surfStartTime+m.age,settings).peelTime,settings)).toFixed(2),
    air:m.aerial.phase,airFail:m.aerial.failure||null,flight:+m.aerial.flightTime.toFixed(3),airY:+m.aerial.position[1].toFixed(2),
    airVy:+m.aerial.velocity[1].toFixed(2),lipU:m.aerial.lipU===null?null:+m.aerial.lipU.toFixed(3),reason:m.reason||null},
    // (Ended by the ride ending too: a wipeout stays airborne, and the take is sent once it stops.)
    tailFlairActive(f)?f.mode??'flair':m.aerial.phase!=='grounded'&&!m.reason?'air':undefined);}
 }finally{concealed.forEach((o,i)=>o.visible=visibility[i]);scene.fog=savedFog;if(povActive)surferLab.setFirstPerson(false);}
 if(inspectCloseoutAt&&waveCloseout.carrying&&waveCloseout.age>=inspectCloseoutAt){inspectCloseoutAt=0;if(!paused)togglePause();}
 const closeoutDiagnostic=document.getElementById('closeout-inspector-status');
 if(closeoutDiagnostic){setText(closeoutDiagnostic,`${waveCloseout.phase} · ${waveCloseout.age.toFixed(1)}s · ${surfMotion?.takeoff?.phase??'ride'} · ${surfMotion?.takeoff?.zoneId??''}`);Object.assign(closeoutDiagnostic.dataset,{riderX:String(surferLab.position.x),riderY:String(surferLab.position.y),riderZ:String(surferLab.position.z),cameraDistance:String(camera.position.distanceTo(orbit.target)),strokeTime:String(surfMotion?.takeoff?.strokeTime??0)});}
 if(inspectNextEntry&&!waveCloseout.active&&surfMotion?.takeoff?.phase==='paddling'){inspectNextEntry=false;if(!paused)togglePause();}
 if(inspectSuperMotion&&surfMotion&&isDynamic(surfMotion)&&surfMotion.aerial.superAir&&surfMotion.aerial.phase==='flight'){
  const a=surfMotion.aerial;
  if(inspectSuperMotion==='rising'?a.flightTime>.65&&a.velocity[1]>3:a.flightTime>.65&&a.velocity[1]<-6){inspectSuperMotion=undefined;if(!paused)togglePause();}
 }
 if(!superAirReplay.pending&&inspectSuperLanding&&surfMotion&&isDynamic(surfMotion)&&surfMotion.aerial.phase==='flight'&&surfMotion.aerial.velocity[1]<0&&(surfMotion.aerial.remainingTime??Infinity)<.65){inspectSuperLanding=false;if(!paused)togglePause();}
 if(!superAirReplay.pending&&inspectAirLens&&surfMotion&&isDynamic(surfMotion)&&surfMotion.aerial.phase==='flight'&&surfMotion.aerial.velocity[1]<=0){inspectAirLens=false;if(!paused)togglePause();}
 Object.assign(replayView.root.dataset,{enabled:String(superAirReplay.enabled),recording:String(superAirReplay.recording),recordedFrames:String(superAirReplay.count),pending:String(!!superAirReplay.pending),delaySeconds:String(superAirReplay.delay)});
 if(superAirReplay.enabled&&!paused&&surfMotion&&isDynamic(surfMotion)&&surferLab.animationReady&&!rideFinish.active&&!waveCloseout.active){
  replayPose??=createReplayPose(surferLab.focusSubjects);
  // Seal the attempt after its result; live riding/wipeout continues during the two-second delay.
  if(!surfMotion.reason&&surfMotion.aerial.phase!=='wipeout')superAirReplay.capture({time,height:surfMotion.aerial.height,pose:replayPose.capture(),air:surfMotion.aerial.superAir&&['launch','flight'].includes(surfMotion.aerial.phase)?{age:surfMotion.age,waveOrdinal:surfMotion.aerial.superAir.waveOrdinal,velocity:[...surfMotion.aerial.velocity] as [number,number,number]}:undefined,audioEvents:actionAudio.takeReplayEvents()});
  if(superAirReplay.pending)superAirReplay.seal();
  if(superAirReplay.ready)startSuperAirReplay();
 }
 if(now>communityRetryAt&&communityOutbox.items.length){communityRetryAt=now+30000;void flushCommunity();}
 if(noticeUntil&&now>noticeUntil){setText(expansionNotice,'');noticeUntil=0;}
 // (Heat priority is on the scoreboard: a P on the surfer's colour; surf-heat-hud.ts.)
 const hazard=settings.conditions&&surfMotion?sessionHazardAt(surfMotion.x+18,settings.conditions):undefined;
 setText(lineupNotice,[sessionDesk?.heat?(asyncWaveNumber>10?'ASYNC HEAT · TEN ATTEMPTS COMPLETE':`ASYNC HEAT · WAVE ${asyncWaveNumber}/10 · BEST TWO COUNT`):null,hazard?.label,crowdWarning].filter(Boolean).join(' / '));
 if(heat.finished&&competitionActive&&lastHeatEvidence!==String(heat.seed)){lastHeatEvidence=String(heat.seed);recordTapeHeat();}
 if(!paused&&surfMotion&&surferLab.animationReady&&!rideFinish.active&&!waveCloseout.active){
  sessionTapeClock+=gameDt;
  // (60 a second, as live: at 30 fast tricks replayed with half their frames; user, Oct 2026.)
  if(sessionTapeClock-sessionTapeStamp>=1/60){sessionTapeStamp=sessionTapeClock;studioPose??=createReplayPose(surferLab.focusSubjects);const focus=surferLab.position.clone();surferLab.root.localToWorld(focus);studio?.record({time:sessionTapeClock,worldTime:time,pose:studioPose.capture(),target:focus.toArray() as [number,number,number],heading:handedness<0?Math.PI-surfMotion.heading:surfMotion.heading,waterLevel:0,world:{fx:studioFx(surfMotion),settings:structuredClone(rideWaveSettings()),handedness,outfit:surferLab.outfit,weather:weatherSelection,sky:lighting.weatherSky.value.toArray(),sun:lighting.weatherSun.value,flex:{speed:surfMotion.speed,compression:isDynamic(surfMotion)?surfMotion.compression:0,bank:isDynamic(surfMotion)?surfMotion.bank:0,grounded:!isDynamic(surfMotion)||!isAirborne(surfMotion.aerial),time},lipHit:isDynamic(surfMotion)?surfMotion.aerial.lipCrossing:undefined,wildlife:wildlifeView.frame(),props:propsFrame(crew.frame(),channelBoats.frame(),{letters:lettersView?.frame(),stats:statPickupsView.frame(),ig:igBoostView.frame(),tape:secretTapeView.frame()})}});}
  if(surfMotion.reason&&lastFailHighlight!==tubeRunId){lastFailHighlight=tubeRunId;studio?.highlight({kind:'wipeout',id:`${tubeRunId}:fail`,label:surfMotion.reason,eligible:!tubePractice});}
  const combo=surfScoring.combo.best;if(combo&&combo.points>=2500&&combo.points>lastComboHighlight){lastComboHighlight=combo.points;studio?.highlight({kind:'combo',id:`${tubeRunId}:combo:${combo.points}`,label:`${combo.points.toLocaleString()} point combo`,eligible:eligibleSession()});}
 }
 if(locationShot){locationShot=false;const id=isWavePool?'wave-pool':settings.profile?.id;
  if(id){const name=id==='wave-pool'?'WAVE POOL':BREAK_NAMES[id].split(' · ')[0].toUpperCase();
   void saveLocationPhoto(id,grabLocationPhoto(renderer.domElement)).then(()=>flyAround.notice(`SAVED · ${name} PHOTO`),(e:Error)=>flyAround.notice(`NOT SAVED · ${e.message}`.toUpperCase()));}}
 profiler.record('Color submit',performance.now()-renderStart);renderPasses.frameEnd(now);
 if(!paused&&!document.hidden&&graphics.frame(now,performance.now()-now))applyGraphics();
 setText(statusElement,`${paused?'Paused':'Running'} · ${time.toFixed(1)} s · shoreward ${waveLifecycle(time,settings).z.toFixed(1)} m`);
 if(now-profileStamp>500&&diagnostics.open){
  profileStamp=now;
  setText(profileElement,['Frame interval','Active frame interval','Update total','Particles','Ocean + normals','Wave shape','Wave normals','Nature mode','Character transfer','Water B submit','Distant ocean submit','Depth submit','Color submit'].map(name=>{const s=profiler.summary(name);return `${name}: ${s.mean.toFixed(1)} ms / p95 ${s.p95.toFixed(1)}`;}).join('\n')+`\nDraw calls: ${renderer.info.render.calls}\nTriangles: ${renderer.info.render.triangles.toLocaleString()}\nGeometries: ${renderer.info.memory.geometries} · textures: ${renderer.info.memory.textures}\nReef inventory: ${breakEnvironment.stats.triangles.toLocaleString()} triangles / ${breakEnvironment.stats.drawCalls} batches\nSurfer spray: ${surferLab.wakeMetrics.visibleDrops} active / ${surferLab.wakeMetrics.capacity} pooled · ${surferLab.wakeMetrics.drawCalls} wake draws\nDPR: ${renderer.getPixelRatio()} · ${paused?'paused':'running'}`);
 }
}
raf=requestAnimationFrame(frame);
// Prerendered (the menu preloads the stage while the player picks a surfer: stage-preload.ts), the page gets no
// animation frames until it is shown. Pump the loop on a timer until the stage is ready, so the surfer, shaders and
// ride are there by then; the clock stays at zero meanwhile (document hidden and the stage held), so nothing plays.
if((document as Document&{prerendering?:boolean}).prerendering){
 // (No gamepad polling while prerendering: Chrome cancels a prerender that asks for the gamepad.)
 const gamepads=navigator.getGamepads?.bind(navigator);navigator.getGamepads=()=>[];
 // Locked in on another surfer than the stage was prerendered with: swap the rider in place (also if the saved
 // choice reaches this page a moment after it is shown).
 const swapToChosen=()=>{const chosen=isFreeSurf?freeSurfRider():readSelectedSurfer();
  if(chosen!==riderId){riderId=chosen;surferLab.setSurfer(chosen);if(!stanceOverride){stance=riderProfile(chosen).stance;syncStanceControl();}if(isFreeSurf)startFreeSurfRide();}};
 const onSaved=(e:StorageEvent)=>{if(e.key===SELECTED_SURFER_KEY||e.key===SECRET_RIDER_KEY)swapToChosen();};
 document.addEventListener('prerenderingchange',()=>{if(gamepads)navigator.getGamepads=gamepads;
  // (A tour heat's surfer is the career's own, fixed by its URL.)
  if(isFreeSurf){swapToChosen();addEventListener('storage',onSaved);setTimeout(()=>removeEventListener('storage',onSaved),3000);}},{once:true});
 const pump=()=>{if(!(document as Document&{prerendering?:boolean}).prerendering||stage.ready)return;cancelAnimationFrame(raf);frame(performance.now());setTimeout(pump,120);};
 setTimeout(pump,120);
}
if(import.meta.hot)import.meta.hot.dispose(()=>{shadowSun.dispose();environment?.dispose();skyBaker?.dispose();});
if(import.meta.hot)import.meta.hot.dispose(()=>barrelHeartbeat.dispose());
if(import.meta.hot)import.meta.hot.dispose(()=>{scoreHud.dispose();flowHud.dispose();landingImpact.dispose();});
if(import.meta.hot)import.meta.hot.dispose(()=>{comboHud.dispose();stackHud.dispose();});
if(import.meta.hot)import.meta.hot.dispose(()=>{slowMoHud.remove();cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',resetFrameClock);window.removeEventListener('keydown',onRideKeyDown);window.removeEventListener('keyup',onRideKeyUp);window.removeEventListener('blur',clearRideKeys);document.removeEventListener('visibilitychange',clearRideKeys);window.removeEventListener('pointerdown',unlockBarrelAudio);window.removeEventListener('keydown',unlockBarrelAudio);barrelAudio.dispose();barrelHud.remove();barrelEdges.remove();impactWhitewater.dispose();mainWaveExterior.dispose();boostHud.remove();boostEdges.remove();arcadeCrest.dispose();surferLab.dispose();airLens.dispose();weatherRain.dispose();softParticles.dispose();orbit.dispose();renderer.dispose();});

if(import.meta.hot)import.meta.hot.dispose(()=>breakEnvironment.dispose());
if(import.meta.hot)import.meta.hot.dispose(()=>wavePoolStage?.dispose());
if(import.meta.hot)import.meta.hot.dispose(()=>{hiddenVisual.dispose();hiddenHud.dispose();});

if(import.meta.hot)import.meta.hot.dispose(()=>{recentWavesHud.dispose();previousWaveHud.dispose();finishScene.dispose();finishHud.dispose();heatHud.dispose();heatVersus.dispose();playerSelect.dispose();document.body.classList.remove("ride-finale");});

organiseDevPanel(labPanel,{ride:rideControls,surfer:surferPanel,visual:visualControls,compare:compareControls,contact:contactControls,body:bodyControls,pad:padPanel,entryHint,rideHint,aerialHint,grab:grabGuide,wall:wallInspection,heat:heatControls,career:careerLinks,diagnostics});
document.getElementById('dev-pane-ride')!.prepend(document.getElementById('flow-control-panel')!);
