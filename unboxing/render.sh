#!/usr/bin/env bash
set -euo pipefail
scene=${1:?scene number}
mode=${2:-smoke}
case "$scene" in
1) action='A well-dressed man presents a completely closed cream gift box to the woman. She reacts with natural surprise. No contents visible.';;
2) action='The woman gently takes the fully closed gift box with both hands. The man releases it naturally. No contents visible.';;
3) action='The woman steadies the cream gift box on the marble table and begins lifting the lid. The contents remain hidden.';;
4) action='The woman carefully lifts the lid and reacts with delighted surprise as the rigid 15 cm black-dress miniature figurine becomes visible in cream satin.';;
5) action='The woman smiles and carefully reaches toward her personalized 15 cm rigid figurine in the fully open gift box.';;
6) action='The woman holds the rigid 15 cm personalized figurine upright in one hand next to her face, turns it slightly toward the camera and smiles naturally.';;
*) exit 2;;
esac
if [[ "$mode" == smoke ]]; then frames=9; steps=4; w=256; h=448; else frames=41; steps=20; w=320; h=576; fi
mkdir -p models "out/$scene/frames"
fetch() { local url=$1 file=$2; if [[ ! -s "$file" ]]; then curl --fail --location --retry 3 --output "$file.part" "$url"; mv "$file.part" "$file"; fi; }
fetch https://huggingface.co/off-grid-ai/Wan2.2-TI2V-5B-GGUF/resolve/main/Wan2.2-TI2V-5B-Q4_K_S.gguf models/wan.gguf
fetch https://huggingface.co/off-grid-ai/Wan2.2-TI2V-5B-GGUF/resolve/main/wan2.2_vae.safetensors models/vae.safetensors
fetch https://huggingface.co/off-grid-ai/Video-Companions-GGUF/resolve/main/umt5-xxl-encoder-Q4_K_M.gguf models/t5.gguf
ffmpeg -hide_banner -loglevel error -y -i "scenes/$scene.png" -vf "scale=$w:$h:force_original_aspect_ratio=increase,crop=$w:$h" -frames:v 1 "out/$scene/input.png"
./engine/build/bin/sd-cli -M vid_gen --diffusion-model models/wan.gguf --vae models/vae.safetensors --t5xxl models/t5.gguf -i "out/$scene/input.png" -p "Photorealistic premium live-action product advertisement, same woman with long black hair, bangs, pearl necklace and black strapless dress. Consistent cream box, marble table, white flowers. Natural movements, stable identity, realistic physics. $action" -n 'extra fingers, deformed hands, face change, distorted sculpture, text, watermark, flicker, changing box size, premature reveal, cartoon human, morphing' -W "$w" -H "$h" --video-frames "$frames" --fps 8 --steps "$steps" --cfg-scale 5 --sampling-method euler --flow-shift 3 --seed "$((4200+scene))" --rng cpu --fa --vae-tiling -t 4 -o "out/$scene/frames/frame_%03d.png" 2>&1 | tee "out/$scene/generation.log"
python3 - "$scene" "$frames" <<'PY'
import glob,sys,os
s,n=sys.argv[1],int(sys.argv[2])
f=sorted(glob.glob(f'out/{s}/frames/frame_*.png'))
assert len(f)>=n,(len(f),n)
for i,p in enumerate(f[:n]): os.rename(p,f'out/{s}/frames/seq_{i:03}.png')
PY
length=5; [[ "$mode" == smoke ]] && length=1
ffmpeg -hide_banner -loglevel error -y -framerate 8 -i "out/$scene/frames/seq_%03d.png" -vf "tpad=stop_mode=clone:stop_duration=0.5,minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir,scale=1080:1920:flags=lanczos,setsar=1,format=yuv420p" -t "$length" -c:v libx264 -threads 4 -preset fast -crf 18 -an "out/$scene/clip.mp4"
