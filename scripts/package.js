/* Reproducible ZIP using Node's standard library; no Python or shell policy changes. */
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const root=path.resolve(__dirname,'..');
const extension=path.join(root,'extension');
const manifest=JSON.parse(fs.readFileSync(path.join(extension,'manifest.json'),'utf8'));
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
if(pkg.version!==manifest.version)throw Error('package.json and the extension manifest have different versions.');

function extensionFiles(directory=''){
  const entries=fs.readdirSync(path.join(extension,directory),{withFileTypes:true});
  return entries.filter(entry=>!entry.name.startsWith('.')).flatMap(entry=>{
    const name=path.posix.join(directory,entry.name);
    if(entry.isDirectory())return extensionFiles(name);
    if(entry.isFile())return [[name,path.join(extension,name)]];
    throw Error('Unexpected entry in extension/: '+name);
  });
}

const files=[
  ...extensionFiles(),
  ['LICENSE',path.join(root,'LICENSE')],
  ['effects.md',path.join(root,'docs/effects.md')]
].sort(([a],[b])=>a<b?-1:a>b?1:0);
function crc32(buffer){let crc=0xffffffff;for(const byte of buffer){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
const parts=[],directory=[];let offset=0;
for(const [file,source] of files){
  const name=Buffer.from(file),data=fs.readFileSync(source),compressed=zlib.deflateRawSync(data),crc=crc32(data);
  const header=Buffer.alloc(30);header.writeUInt32LE(0x04034b50);header.writeUInt16LE(20,4);header.writeUInt16LE(8,8);
  header.writeUInt16LE(0x5021,12); // 2020-01-01 00:00:00, independent of local time.
  header.writeUInt32LE(crc,14);header.writeUInt32LE(compressed.length,18);header.writeUInt32LE(data.length,22);header.writeUInt16LE(name.length,26);
  parts.push(header,name,compressed);
  const entry=Buffer.alloc(46);entry.writeUInt32LE(0x02014b50);entry.writeUInt16LE(0x0314,4);entry.writeUInt16LE(20,6);entry.writeUInt16LE(8,10);
  entry.writeUInt16LE(0x5021,14);entry.writeUInt32LE(crc,16);entry.writeUInt32LE(compressed.length,20);entry.writeUInt32LE(data.length,24);entry.writeUInt16LE(name.length,28);
  entry.writeUInt32LE(0o100644*65536,38);entry.writeUInt32LE(offset,42);directory.push(entry,name);offset+=header.length+name.length+compressed.length;
}
const central=Buffer.concat(directory),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);end.writeUInt32LE(central.length,12);end.writeUInt32LE(offset,16);
const output=path.join(root,'dist','youtube-theme-studio-'+manifest.version+'.zip');fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,Buffer.concat([...parts,central,end]));console.log(output+' ('+files.length+' files)');
