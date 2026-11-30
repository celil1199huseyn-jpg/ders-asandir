import React from 'react';
import { Composition } from 'remotion';
import { Lesson } from './Lesson.jsx';
import { Gen } from './Gen.jsx';

const FPS = 24;

const demo = {
  subject: 'Riyaziyyat', grade: 5, title: 'ƏBOB və ƏKOB',
  scenes: [
    { type: 'title', title: 'ƏBOB və ƏKOB', subtitle: '5-ci sinif · Riyaziyyat', seconds: 4 },
    { type: 'gcdlcm', a: 12, b: 18, seconds: 8 }
  ]
};

const meta = ({ props }) => ({
  durationInFrames: Math.max(FPS, Math.round(props.scenes.reduce((s, x) => s + (x.seconds || 4), 0) * FPS))
});

export const Root = () => (
  <>
  <Composition
    id="LessonShort"
    component={Lesson}
    fps={30}
    width={1080}
    height={1920}
    durationInFrames={30 * 12}
    defaultProps={demo}
    calculateMetadata={({ props }) => ({ durationInFrames: Math.max(30, Math.round(props.scenes.reduce((s, x) => s + (x.seconds || 4), 0) * 30)) })}
  />
  <Composition
    id="GenShort"
    component={Gen}
    fps={30}
    width={1080}
    height={1920}
    durationInFrames={30 * 12}
    defaultProps={{ items: [] }}
    calculateMetadata={({ props }) => ({ durationInFrames: Math.max(30, Math.round((props.items || []).reduce((s, x) => s + (x.seconds || 4), 0) * 30)) })}
  />
  <Composition
    id="Lesson"
    component={Lesson}
    fps={FPS}
    width={1280}
    height={720}
    durationInFrames={FPS * 12}
    defaultProps={demo}
    calculateMetadata={meta}
  />
  </>
);
