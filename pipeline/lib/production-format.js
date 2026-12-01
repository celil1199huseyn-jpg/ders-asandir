export const FORMATS = Object.freeze({
  finance: Object.freeze({width:1080,height:1920,fps:60,audio:'forbidden'}),
  lesson: Object.freeze({width:1920,height:1080,fps:60,audio:'required'}),
  short: Object.freeze({width:1080,height:1920,fps:60,audio:'required'}),
});
export function productionFormat(kind) {
  const value=FORMATS[kind]; if(!value) throw new Error('Unknown production format'); return value;
}
export function assertProductionMedia(media, kind) {
  const spec=productionFormat(kind), streams=media.streams||[];
  const video=streams.filter(s=>s.codec_type==='video');
  const audio=streams.filter(s=>s.codec_type==='audio');
  const v=video[0], [n,d]=String(v?.avg_frame_rate||'0/1').split('/').map(Number);
  const duration=Number(v?.duration||media.format?.duration);
  if(video.length!==1||v.width!==spec.width||v.height!==spec.height||!d||Math.abs(n/d-spec.fps)>.001||!Number.isFinite(duration)||duration<=0)
    throw new Error(`${kind}: production dimensions/FPS/duration failed`);
  if(streams.some(s=>s.codec_type==='subtitle')) throw new Error('Subtitle stream is prohibited');
  if(spec.audio==='forbidden'&&audio.length) throw new Error('Finance preview must have no audio track');
  if(spec.audio==='required'&&(!audio.length||audio.some(s=>!Number.isFinite(Number(s.duration))||Math.abs(Number(s.duration)-duration)>.08)))
    throw new Error('Narration duration must match picture');
  return {kind,...spec,duration,technicalPassed:true,creativeAccepted:false};
}
