const hasOwn=(v,k)=>Object.prototype.hasOwnProperty.call(v,k);
const requiredString=v=>typeof v==="string"&&v.trim().length>0&&v.length<=256;
export function createPostgresEvidenceStore(pool){
 if(!pool||typeof pool.connect!=="function")throw new TypeError("A PostgreSQL-compatible pool with connect() is required");
 return Object.freeze({async readSourceHandles(args){
  if(!args||typeof args!=="object"||Array.isArray(args))throw new TypeError("Invalid evidence-store request");
  const keys=Reflect.ownKeys(args),allowed=["readerId","workId","sourceId","editionId","expectedRevision"];
  if(keys.length!==allowed.length||keys.some(k=>typeof k!=="string"||!allowed.includes(k))||allowed.some(k=>!hasOwn(args,k)||!requiredString(args[k])))throw new TypeError("Incomplete or unexpected evidence-store scope");
  const client=await pool.connect();let open=false;
  try{
   await client.query("BEGIN READ ONLY");open=true;
   await client.query("SELECT set_config('app.reader_id', $1, true), set_config('app.work_id', $2, true)",[args.readerId,args.workId]);
   const sql="SELECT r.index_revision, h.evidence_handle FROM hoid_evidence_index_revisions r LEFT JOIN hoid_evidence_source_handles h ON h.reader_id=r.reader_id AND h.work_id=r.work_id AND h.edition_id=r.edition_id AND h.source_id=r.source_id WHERE r.reader_id=$1 AND r.work_id=$2 AND r.source_id=$3 AND r.edition_id=$4 ORDER BY h.evidence_handle";
   const result=await client.query(sql,[args.readerId,args.workId,args.sourceId,args.editionId]);
   if(!Array.isArray(result?.rows)||result.rows.length===0)throw new Error("Evidence index scope not found");
   const revision=result.rows[0].index_revision;
   if(!requiredString(revision)||result.rows.some(row=>row.index_revision!==revision))throw new Error("Inconsistent evidence index revision");
   if(revision!==args.expectedRevision)throw new Error("Stale evidence index revision");
   const handles=result.rows.map(row=>row.evidence_handle).filter(v=>v!==null&&v!==undefined);
   if(handles.some(v=>!requiredString(v))||new Set(handles).size!==handles.length)throw new Error("Malformed or duplicate evidence handles");
   await client.query("COMMIT");open=false;
   return Object.freeze({revision,handles:Object.freeze(handles)});
  }catch(error){if(open){try{await client.query("ROLLBACK");}catch{}}throw error;}
  finally{client.release();}
 }});
}
