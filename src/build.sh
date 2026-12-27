#!/bin/sh
# Builds ../docs, a folder any static host can serve, from index.html. Needs node.
set -e
cd "$(dirname "$0")"
[ -d node_modules ] || npm install
npx esbuild net.js --bundle --minify --format=iife --target=es2022 --outfile=../docs/net.js --log-level=warning
cp node_modules/three/build/three.min.js ../docs/three.min.js
node -e '
const fs=require("fs");let s=fs.readFileSync("index.html","utf8");
const r=(a,b)=>{if(!s.includes(a))throw Error("missing: "+a);s=s.replace(a,()=>b)};
r("<script src=\"https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js\"></script>","<script src=\"net.js\"></script>\n<script src=\"three.min.js\"></script>");
r("<claude-people></claude-people><claude-comment></claude-comment><claude-share></claude-share>","");
s=s.replace(/<meta name="claude:search"[^>]*>/,`<meta name="description" content="Write a letter to the old year and burn it with your friends. The last one sets off the sky.">
<meta property="og:title" content="Come sit by the fire">
<meta property="og:description" content="Write a letter to the old year and burn it with your friends. The last one sets off the sky.">
<meta name="referrer" content="no-referrer">`);
r("/*voice*/{}/*voice*/",fs.readFileSync("voice/lines.json","utf8").trim());
fs.writeFileSync("../docs/index.html",s)'
{ echo "three.js r128"; cat node_modules/three/LICENSE; echo; echo "Trystero"; cat node_modules/trystero/LICENSE; echo; echo "The voice of the bear is computer-generated, with a stock voice of Supertonic 3 by Supertone Inc. (code MIT, model OpenRAIL-M)"; } > ../docs/LICENSES.txt
rm -rf ../docs/voice; mkdir ../docs/voice; cp voice/*.mp3 ../docs/voice/
touch ../docs/.nojekyll
