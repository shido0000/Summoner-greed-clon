import { PHASE_1 } from './phase1';
import { PHASE_2 } from './phase2';
import { PHASE_3 } from './phase3';
import { PHASE_4 } from './phase4';
import { PHASE_5 } from './phase5';
import { PHASE_6 } from './phase6';
import { UnityPhase } from './types';

export const UNITY_PHASES: UnityPhase[] = [
  PHASE_1,
  PHASE_2,
  PHASE_3,
  PHASE_4,
  PHASE_5,
  PHASE_6,
];

export const ALL_UNITY_FILES = UNITY_PHASES.flatMap((phase) => phase.files);
