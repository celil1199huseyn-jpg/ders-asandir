import { makeProject } from '@motion-canvas/core';
import decimalStory from './scenes/decimal-story?scene';
import financeStory from './scenes/finance-story?scene';
import financePortrait from './scenes/finance-portrait?scene';
import financeProof from './scenes/finance-proof?scene';
import physicsProof from './scenes/physics-proof?scene';

const story = import.meta.env.VITE_MOTION_STORY || 'decimal';
const selected = story === 'finance-portrait' ? financePortrait : story === 'finance-proof' ? financeProof : story === 'physics-proof' ? physicsProof : story === 'finance' ? financeStory : decimalStory;
export default makeProject({
  scenes: [selected],
  name: story,
});
