/* Measures CPU-only generation, not browser paint or live YouTube performance. */
const {performance} = require('node:perf_hooks');
const Theme = require('../extension/shared/theme.js');
const Paint = require('../extension/shared/text-paint.js');
const baseThemes = [
  {}, {backgroundMode:'gradient',gradientType:'aurora',gradientMotion:true},
  {feedColumns:4,feedGap:24,elements:{thumbnail:{base:{radius:24},hover:{shadow:20,translateY:-3}}}},
  {titleFont:'georgia',typeAreas:{titleFont:{size:22,spacing:1,weight:700}},surfaces:{header:{blur:20,drift:true}}}
];
const spectrum=Paint.evenlySpaced(['#ff4932','#ffcf3d','#9aef56','#2debd0','#4d83ff','#b451ff']);
const animated={textFinishes:{titles:{fill:'gradient',motion:'flow',stops:spectrum,seconds:6,glow:9,glowFollowsInk:true}}};
function measure(inputs){
  const themes=inputs.map(Theme.normalize), samples=[];
  let bytes=0;
  for(let i=0;i<200;i++)Theme.renderCSS(themes[i%themes.length]);
  for(let i=0;i<1000;i++){
    const start=performance.now();
    const css=Theme.renderCSS(themes[i%themes.length]);
    samples.push(performance.now()-start);bytes+=Buffer.byteLength(css);
  }
  samples.sort((a,b)=>a-b);
  return {iterations:1000,medianMs:+samples[500].toFixed(3),p95Ms:+samples[950].toFixed(3),averageCSSBytes:Math.round(bytes/1000)};
}
console.log(JSON.stringify({scope:'CPU-only CSS generation for normalized themes',base:measure(baseThemes),animatedText:measure([animated])},null,2));
