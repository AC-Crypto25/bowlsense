import fs from 'node:fs/promises';
import {createWriteStream} from 'node:fs';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import path from 'node:path';
const model='models/pose_landmarker_lite.task',source='https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task';
await fs.mkdir('models',{recursive:true});
try{await fs.access(model);}catch{const r=await fetch(source);if(!r.ok||!r.body)throw Error('Pose model download failed: '+r.status);await pipeline(Readable.fromWeb(r.body),createWriteStream(model+'.tmp'));await fs.rename(model+'.tmp',model);}
await fs.rm('dist',{recursive:true,force:true});await fs.mkdir('dist/vendor/wasm',{recursive:true});await fs.mkdir('dist/models',{recursive:true});
for(const name of ['index.html','styles.css','app.js','physics.js','vision-math.js','vision.js','video-reader.js'])await fs.copyFile(name,'dist/'+name);
await fs.copyFile('node_modules/mediabunny/dist/bundles/mediabunny.min.mjs','dist/vendor/mediabunny.min.mjs');
await fs.copyFile('node_modules/@mediapipe/tasks-vision/vision_bundle.mjs','dist/vendor/vision_bundle.mjs');
for(const name of await fs.readdir('node_modules/@mediapipe/tasks-vision/wasm'))if(name.startsWith('vision_wasm'))await fs.copyFile(path.join('node_modules/@mediapipe/tasks-vision/wasm',name),'dist/vendor/wasm/'+name);
await fs.copyFile(model,'dist/'+model);
console.log('Static build prepared in dist/');
