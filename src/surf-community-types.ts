import type {BreakId} from './break-profile';

export type CommunityVerification = 'self-reported';
export interface CommunityConditions {
  seed:number; waveIndex:number; swellSize:number; swellPeriod:number; swellDirection:number;
  tide:number; wind:'calm'|'offshore'|'onshore'|'cross'; windStrength:number;
  variability:number; currentStrength:number;
}
export interface CommunityProfile {id:string; name:string; createdAt:string}
export interface CommunityForecast {
  id:string; version:1; conditionsId:string; startsAt:string; endsAt:string; serverTime:string;
  seed:number; breakId:BreakId; title:string; conditions:CommunityConditions;
}
export interface TubeSubmission {
  submissionId:string; breakId:BreakId; tubeSeconds:number; waveScore:number;
  cleanExit:true; forecastId?:string;
}
export interface CommunityTube extends TubeSubmission {
  id:string; player:CommunityProfile; createdAt:string; verification:CommunityVerification;
}
export interface CommunityLeaderboard {
  verification:CommunityVerification; ranking:'best-clean-tube-seconds';
  entries:CommunityTube[]; serverTime:string;
}
export interface HeatWaveSubmission {
  submissionId:string; conditionsId:string; waveNumber:number; score:number; tubeSeconds:number;
}
export interface CommunityHeatWave extends HeatWaveSubmission {createdAt:string}
export interface CommunityHeatStanding {
  rank:number; player:CommunityProfile; waves:CommunityHeatWave[];
  bestTwo:number[]; total:number; tubeSeconds:number; wavesRemaining:number;
}
export interface CommunityHeat {
  id:string; label:string; createdAt:string; closesAt:string; status:'open'|'closed';
  ownerId:string; conditionsId:string; forecast:CommunityForecast;
  verification:CommunityVerification; maxWaves:10; maxPlayers:8;
  standings:CommunityHeatStanding[]; serverTime:string;
}
export interface CommunityHealth {ok:true; version:1; verification:CommunityVerification; serverTime:string}
