import { inflateRawSync } from "node:zlib";
import { TextDecoder } from "node:util";
const fail = code => ({ok:false,code});
const decode = new TextDecoder("utf-8",{fatal:true});
const defaults = Object.freeze({maxArchiveBytes:32*1024*1024,maxEntries:256,maxEntryBytes:4*1024*1024,maxTotalInflatedBytes:16*1024*1024,maxCompressionRatio:100});
function crc32(b){let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^(0xedb88320&-(c&1));}return(c^0xffffffff)>>>0;}
function safePath(p){return !!p&&!p.startsWith("/")&&!p.includes("\\")&&!p.includes("\0")&&!/^[a-z][a-z0-9+.-]*:/i.test(p)&&p.split("/").every(x=>x!==".."&&x!==".");}
function eocd(b){const min=Math.max(0,b.length-65557);for(let i=b.length-22;i>=min;i--)if(b.readUInt32LE(i)===0x06054b50&&i+22+b.readUInt16LE(i+20)===b.length)return i;return -1;}
export function openEpubArchive(input,options={}){
 try{
  if(!(input instanceof Uint8Array))return fail("ARCHIVE_BYTES_REQUIRED");
  const b=Buffer.from(input.buffer,input.byteOffset,input.byteLength),lim={...defaults,...options};
  if(b.length>lim.maxArchiveBytes)return fail("ARCHIVE_SIZE_LIMIT");
  if(b.length<22)return fail("ZIP_EOCD_MISSING");
  const end=eocd(b);if(end<0)return fail("ZIP_EOCD_MISSING");
  if(b.readUInt16LE(end+4)||b.readUInt16LE(end+6)||b.readUInt16LE(end+8)!==b.readUInt16LE(end+10))return fail("MULTI_DISK_UNSUPPORTED");
  const count=b.readUInt16LE(end+10),size=b.readUInt32LE(end+12),offset=b.readUInt32LE(end+16);
  if(count===0xffff||size===0xffffffff||offset===0xffffffff)return fail("ZIP64_UNSUPPORTED");
  if(!count||count>lim.maxEntries)return fail("ENTRY_COUNT_LIMIT");
  if(offset+size>end)return fail("CENTRAL_DIRECTORY_BOUNDS");
  const entries=new Map();let p=offset;
  for(let i=0;i<count;i++){
   if(p+46>end||b.readUInt32LE(p)!==0x02014b50)return fail("CENTRAL_DIRECTORY_INVALID");
   const made=b.readUInt16LE(p+4),flags=b.readUInt16LE(p+8),method=b.readUInt16LE(p+10),crc=b.readUInt32LE(p+16),cs=b.readUInt32LE(p+20),us=b.readUInt32LE(p+24),nl=b.readUInt16LE(p+28),el=b.readUInt16LE(p+30),cl=b.readUInt16LE(p+32),disk=b.readUInt16LE(p+34),attrs=b.readUInt32LE(p+38),local=b.readUInt32LE(p+42),next=p+46+nl+el+cl;
   if(next>end||disk)return fail("ENTRY_BOUNDS_INVALID");
   if(flags&0x41)return fail("ENCRYPTED_ENTRY_UNSUPPORTED");
   if(flags&8)return fail("DATA_DESCRIPTOR_UNSUPPORTED");
   if(!(flags&0x800))return fail("UTF8_FILENAME_REQUIRED");
   if(method!==0&&method!==8)return fail("COMPRESSION_UNSUPPORTED");
   if(cs===0xffffffff||us===0xffffffff||local===0xffffffff)return fail("ZIP64_UNSUPPORTED");
   if(us>lim.maxEntryBytes)return fail("ENTRY_SIZE_LIMIT");
   if((cs===0&&us>0)||(cs>0&&us/cs>lim.maxCompressionRatio))return fail("COMPRESSION_RATIO_LIMIT");
   const name=decode.decode(b.subarray(p+46,p+46+nl));
   if(!safePath(name))return fail("UNSAFE_ENTRY_PATH");
   if((made>>>8)===3&&(((attrs>>>16)&0xf000)===0xa000))return fail("SYMLINK_ENTRY_UNSUPPORTED");
   if(name.endsWith("/")){p=next;continue;}
   if(entries.has(name))return fail("DUPLICATE_ENTRY_PATH");
   entries.set(name,{flags,method,crc,cs,us,local});p=next;
  }
  if(p!==offset+size)return fail("CENTRAL_DIRECTORY_SIZE_MISMATCH");
  let total=0;
  return {ok:true,entryNames:[...entries.keys()],readMetadataEntry(path){
   try{
    if(path!=="META-INF/container.xml"&&!path.endsWith(".opf")&&!path.endsWith(".ncx")&&!(Array.isArray(lim.navigationPaths)&&lim.navigationPaths.includes(path)))return fail("ENTRY_NOT_METADATA_ALLOWLISTED");
    const e=entries.get(path);if(!e)return fail("ENTRY_NOT_FOUND");
    const s=e.local;if(s+30>offset||b.readUInt32LE(s)!==0x04034b50)return fail("LOCAL_HEADER_INVALID");
    const flags=b.readUInt16LE(s+6),method=b.readUInt16LE(s+8),localCrc=b.readUInt32LE(s+14),localCs=b.readUInt32LE(s+18),localUs=b.readUInt32LE(s+22),nl=b.readUInt16LE(s+26),el=b.readUInt16LE(s+28);
    if(flags!==e.flags||method!==e.method||localCrc!==e.crc||localCs!==e.cs||localUs!==e.us)return fail("LOCAL_CENTRAL_MISMATCH");
    if(decode.decode(b.subarray(s+30,s+30+nl))!==path)return fail("LOCAL_NAME_MISMATCH");
    const a=s+30+nl+el,z=a+e.cs;if(z>offset)return fail("ENTRY_DATA_BOUNDS");
    const compressed=b.subarray(a,z),data=e.method===0?Buffer.from(compressed):inflateRawSync(compressed,{maxOutputLength:lim.maxEntryBytes});
    if(data.length!==e.us||crc32(data)!==e.crc)return fail("ENTRY_INTEGRITY_FAILURE");
    total+=data.length;if(total>lim.maxTotalInflatedBytes)return fail("TOTAL_INFLATED_LIMIT");
    return {ok:true,bytes:new Uint8Array(data)};
   }catch{return fail("ENTRY_DECOMPRESSION_FAILURE");}
  }};
 }catch{return fail("ARCHIVE_INVALID");}
}
export const epubArchiveLimits=defaults;
