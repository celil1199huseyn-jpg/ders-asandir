import { makeProject } from '@motion-canvas/core';
import decimalStory from './scenes/decimal-story?scene';
import financeStory from './scenes/finance-story?scene';

const finance = import.meta.env.VITE_MOTION_STORY === 'finance';
export default makeProject({
  scenes: [finance ? financeStory : decimalStory],
  name: finance ? 'finance-wordless-story' : 'decimal-story',
});
