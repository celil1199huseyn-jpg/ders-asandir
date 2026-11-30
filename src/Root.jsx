import React from 'react';
import { Composition } from 'remotion';
import { Lesson } from './Lesson.jsx';
import { Gen } from './Gen.jsx';
import { LessonThumbnail } from './Thumbnail.jsx';
import { FinanceThumbnail } from './FinanceThumbnail.jsx';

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
    width={1920}
    height={1080}
    durationInFrames={FPS * 12}
    defaultProps={demo}
    calculateMetadata={meta}
  />
  <Composition
    id="LessonThumbnail"
    component={LessonThumbnail}
    fps={24}
    width={1280}
    height={720}
    durationInFrames={1}
    defaultProps={{ subject: 'Riyaziyyat', grade: 5, lessonNumber: 1, title: 'Yeni dərs', variant: 0 }}
  />
  <Composition id="FinanceThumbnail" component={FinanceThumbnail} fps={24} width={1280} height={720} durationInFrames={1} defaultProps={{ variant: 0, title: 'A SURPRISE BILL?' }} />
  </>
);
