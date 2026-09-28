import {initialBreakRecord} from './initial-breaks';
import type {BreakId} from './break-profile';
import type {CoastalWaterStyle} from './vendor/coastal-ocean';

/** Art-direction presets for judging environments, not measured water chemistry.
 * All six judging venues share the renderer with their own settings; these
 * do not alter surfing physics. Colours are linear RGB. */
export const COASTAL_WATER_PRESETS:Record<BreakId,CoastalWaterStyle>={
 ...initialBreakRecord<CoastalWaterStyle>((_,d)=>({name:d.name+' coastal water',swellAngle:2,swellGain:d.recommendedHeight/5,surfaceWind:.8,absorption:d.substrate==='coral'?[.22,.055,.032]:[.28,.09,.065],scatter:d.substrate==='coral'?[.003,.044,.070]:[.009,.046,.060],sand:[.55,.50,.36],rock:[.10,.14,.10]})),
 cloudbreak:{name:'Tavarua reef lagoon',swellAngle:1.45,swellGain:.80,surfaceWind:.62,absorption:[.21,.049,.025],scatter:[.002,.040,.083],sand:[.63,.60,.41],rock:[.10,.19,.12]},
 jbay:{name:'Jeffreys Bay rock shelves',swellAngle:2.10,swellGain:1.02,surfaceWind:.95,absorption:[.27,.095,.069],scatter:[.008,.043,.055],sand:[.39,.35,.25],rock:[.042,.056,.043]},
 snapper:{name:'Snapper sand point',swellAngle:2.06,swellGain:.94,surfaceWind:.80,absorption:[.26,.08,.046],scatter:[.007,.050,.074],sand:[.52,.45,.31],rock:[.07,.065,.055]},
 hts:{name:'HTs coral shelf',swellAngle:2.00,swellGain:.86,surfaceWind:.58,absorption:[.22,.055,.032],scatter:[.003,.044,.070],sand:[.57,.54,.36],rock:[.11,.17,.10]},
 'desert-point':{name:'Desert Point reef',swellAngle:1.94,swellGain:.91,surfaceWind:.73,absorption:[.24,.066,.039],scatter:[.003,.042,.061],sand:[.49,.44,.29],rock:[.10,.13,.075]},
 teahupoo:{name:'Teahupoo reef drop-off',swellAngle:2.00,swellGain:1.06,surfaceWind:.72,absorption:[.20,.043,.024],scatter:[.002,.031,.075],sand:[.57,.58,.42],rock:[.09,.17,.13]},
};
