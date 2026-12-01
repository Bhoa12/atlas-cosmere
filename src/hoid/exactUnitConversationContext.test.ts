import { describe, expect, it, vi } from "vitest";
import {
  emptyHoidUnitProgressSnapshot,
  HoidUnitProgressLedger,
  validateHoidUnitProgressSnapshot,
  type HoidUnitProgressSnapshot,
  type HoidUnitProgressStore,
} from "./unitProgressLedger";
import { createHoidUnitProgressCursor } from "./unitProgressCursor";
import { HoidUnitProgressCoordinator } from "./unitProgressCoordinator";
import { createHoidExactUnitReadingFocusCoordinator } from "./exactUnitReadingFocusCoordinator";
import {
  createHoidExactUnitConversationContextSession,
  HoidExactUnitConversationContextSession,
  isHoidExactUnitConversationContextSession,
} from "./exactUnitConversationContext";

const NOW="2026-12-01T04:00:00.000Z";
const confirmed=Object.freeze({confirmed:true as const});

class MemoryStore implements HoidUnitProgressStore {
  value:unknown=emptyHoidUnitProgressSnapshot();
  failReads=false;
  async read():Promise<unknown>{
    if(this.failReads) throw new Error("synthetic read failure");
    return this.value;
  }
  async compareAndSwap(expectedRevision:number,next:HoidUnitProgressSnapshot):Promise<boolean>{
    const current=validateHoidUnitProgressSnapshot(this.value);
    const candidate=validateHoidUnitProgressSnapshot(next);
    if(current.status!=="valid"||candidate.status!=="valid"||
      current.snapshot.revision!==expectedRevision) return false;
    this.value=candidate.snapshot;
    return true;
  }
}

function cursor(bookId:string,chapterNumber:number){
  const result=createHoidUnitProgressCursor(bookId,{chapterNumber});
  if(result.status!=="ready") throw new Error("Synthetic cursor unavailable");
  return result.cursor;
}

async function setup(bookIds:readonly string[]=["tfe"]){
  const store=new MemoryStore();
  const writer=new HoidUnitProgressLedger(store,()=>NOW);
  let revision=0;
  for(const bookId of bookIds){
    const result=await writer.setInitialCursor(
      bookId,cursor(bookId,bookId==="twok"?7:3),revision,confirmed,
    );
    if(result.status!=="ready") throw new Error("Synthetic seed failed");
    revision=result.snapshot.revision;
  }
  const progress=new HoidUnitProgressCoordinator(store,()=>NOW);
  const focus=createHoidExactUnitReadingFocusCoordinator(progress);
  return {store,writer,progress,focus};
}

function sessionFor(
  focus:ReturnType<typeof createHoidExactUnitReadingFocusCoordinator>,
  bookId="tfe",
){
  const result=createHoidExactUnitConversationContextSession(focus,bookId);
  if(result.status!=="ready") throw new Error("Synthetic session unavailable");
  return result.session;
}

describe("Hoid exact-unit conversation context",()=>{
  it("rejects structural coordinator lookalikes, null and unknown work IDs",async()=>{
    expect(createHoidExactUnitConversationContextSession({
      getSnapshot:()=>({status:"ready"}),subscribe:()=>()=>{},refresh:async()=>({status:"ready"}),
    },"tfe")).toEqual({status:"unavailable",reason:"invalid-coordinator"});
    expect(createHoidExactUnitConversationContextSession(null,"tfe")).toEqual({
      status:"unavailable",reason:"invalid-coordinator",
    });
    expect(() => new HoidExactUnitConversationContextSession({
      getSnapshot: () => ({ status: "ready" }),
      subscribe: () => () => {},
      refresh: async () => ({ status: "ready" }),
    }, "tfe")).toThrow();
    const {focus}=await setup();
    expect(createHoidExactUnitConversationContextSession(focus,"not-a-work")).toEqual({
      status:"unavailable",reason:"invalid-selection",
    });
  });

  it("refreshes durable progress and projects exact chapter ordinal in a single-work scope",async()=>{
    const {focus}=await setup();
    const session=sessionFor(focus);
    expect(isHoidExactUnitConversationContextSession(session)).toBe(true);
    expect(await session.refresh()).toMatchObject({
      status:"ready",
      context:{
        kind:"hoid-exact-unit-conversation-context",
        scope:{mode:"single-work",bookIds:["tfe"]},
        focus:{
          bookId:"tfe",title:"El Imperio Final",status:"in-progress",
          currentUnit:{chapterNumber:3,ordinal:3,labelAmbiguous:false},
          completedThroughOrdinal:2,
        },
        authorizationEffect:"none",
      },
    });
  });

  it("does not mint a turn before the first durable refresh",async()=>{
    const {focus}=await setup();
    expect(sessionFor(focus).prepareTurn()).toEqual({
      status:"withheld",reason:"session-not-ready",
    });
  });

  it("mints an immutable turn and accepts it only in its originating session",async()=>{
    const {focus}=await setup();
    const first=sessionFor(focus), second=sessionFor(focus);
    await first.refresh();
    const prepared=first.prepareTurn();
    expect(prepared.status).toBe("ready");
    if(prepared.status!=="ready") return;
    expect(Object.isFrozen(prepared.turn)).toBe(true);
    expect(Object.isFrozen(prepared.turn.context)).toBe(true);
    expect(first.validateTurn(prepared.turn).status).toBe("ready");
    expect(second.validateTurn(prepared.turn)).toEqual({
      status:"withheld",reason:"invalid-turn",
    });
  });

  it("keeps a conversation pinned to its selected work and rejects scope widening",async()=>{
    const {focus}=await setup(["tfe","twok"]);
    const session=sessionFor(focus,"tfe");
    await session.refresh();
    const prepared=session.prepareTurn();
    if(prepared.status!=="ready") throw new Error("Turn unavailable");
    expect(prepared.turn.context.scope.bookIds).toEqual(["tfe"]);
    expect(session.validateTurn(prepared.turn,"twok")).toEqual({
      status:"withheld",reason:"scope-mismatch",
    });
  });

  it("revokes a turn immediately when shared progress publishes a change",async()=>{
    const {focus,progress,writer}=await setup();
    const session=sessionFor(focus);
    await session.refresh();
    const prepared=session.prepareTurn();
    if(prepared.status!=="ready") throw new Error("Turn unavailable");
    expect((await writer.advance("tfe",cursor("tfe",4),1,confirmed)).status).toBe("ready");
    await progress.refresh();
    expect(session.getSnapshot()).toMatchObject({status:"stale",reason:"progress-changed"});
    expect(session.validateTurn(prepared.turn)).toEqual({
      status:"withheld",reason:"stale-progress",
    });
  });

  it("refreshes to the new exact unit and never reuses the previous turn",async()=>{
    const {focus,progress,writer}=await setup();
    const session=sessionFor(focus);
    await session.refresh();
    const previous=session.prepareTurn();
    if(previous.status!=="ready") throw new Error("Turn unavailable");
    await writer.advance("tfe",cursor("tfe",4),1,confirmed);
    await progress.refresh();
    expect(await session.refresh()).toMatchObject({
      status:"ready",context:{focus:{currentUnit:{chapterNumber:4,ordinal:4}}},
    });
    expect(session.validateTurn(previous.turn)).toEqual({
      status:"withheld",reason:"stale-progress",
    });
  });

  it("invalidates the session when another caller replaces the focus snapshot",async()=>{
    const {focus}=await setup();
    const session=sessionFor(focus);
    await session.refresh();
    const prepared=session.prepareTurn();
    if(prepared.status!=="ready") throw new Error("Turn unavailable");
    await focus.refresh("tfe");
    expect(session.getSnapshot().status).toBe("stale");
    expect(session.validateTurn(prepared.turn).status).toBe("withheld");
  });

  it("fails closed when durable progress cannot be read",async()=>{
    const {focus,store}=await setup();
    const session=sessionFor(focus);
    store.failReads=true;
    expect(await session.refresh()).toEqual({
      status:"unavailable",reason:"progress-unavailable",
    });
    expect(session.prepareTurn()).toEqual({
      status:"withheld",reason:"session-not-ready",
    });
  });

  it("does not invent a work when no progress exists",async()=>{
    const store=new MemoryStore();
    const progress=new HoidUnitProgressCoordinator(store,()=>NOW);
    const focus=createHoidExactUnitReadingFocusCoordinator(progress);
    const session=sessionFor(focus);
    expect(await session.refresh()).toEqual({
      status:"unavailable",reason:"no-active-work",
    });
  });

  it("rejects a selected work that is not active",async()=>{
    const {focus}=await setup();
    expect(await sessionFor(focus,"elantris").refresh()).toEqual({
      status:"unavailable",reason:"selected-work-not-active",
    });
  });

  it("does not expose progress credentials, cursors, locators, evidence or source text",async()=>{
    const {focus}=await setup();
    const result=await sessionFor(focus).refresh();
    if(result.status!=="ready") throw new Error("Context unavailable");
    const serialized=JSON.stringify(result.context);
    for(const key of ["progressRevision","progressFingerprint","editionId","manifestId",
      "cursor","unitId","locator","evidence","epub","summary"]){
      expect(serialized).not.toContain(key);
    }
  });

  it("invalidates prepared turns when the session is refreshed again",async()=>{
    const {focus}=await setup();
    const session=sessionFor(focus);
    await session.refresh();
    const prepared=session.prepareTurn();
    if(prepared.status!=="ready") throw new Error("Turn unavailable");
    await session.refresh();
    expect(session.validateTurn(prepared.turn)).toEqual({
      status:"withheld",reason:"stale-progress",
    });
  });

  it("disposes only the session and leaves the shared focus coordinator usable",async()=>{
    const {focus}=await setup();
    const session=sessionFor(focus);
    await session.refresh();
    const prepared=session.prepareTurn();
    if(prepared.status!=="ready") throw new Error("Turn unavailable");
    session.dispose();
    expect(session.getSnapshot()).toEqual({status:"disposed"});
    expect(session.validateTurn(prepared.turn)).toEqual({
      status:"withheld",reason:"session-disposed",
    });
    expect((await focus.refresh("tfe")).status).toBe("ready");
  });

  it("contains subscriber exceptions",async()=>{
    const {focus}=await setup();
    const session=sessionFor(focus);
    const listener=vi.fn(()=>{throw new Error("observer failure");});
    session.subscribe(listener);
    expect((await session.refresh()).status).toBe("ready");
    expect(listener).toHaveBeenCalled();
  });

  it("returns deeply immutable metadata and no authorization grant",async()=>{
    const {focus}=await setup();
    const result=await sessionFor(focus).refresh();
    if(result.status!=="ready") throw new Error("Context unavailable");
    expect(Object.isFrozen(result.context.scope)).toBe(true);
    expect(Object.isFrozen(result.context.scope.bookIds)).toBe(true);
    expect(Object.isFrozen(result.context.focus.currentUnit)).toBe(true);
    expect(result.context.authorizationEffect).toBe("none");
  });

  it("rejects accessor-backed forged turn objects without evaluating getters",async()=>{
    const {focus}=await setup();
    const session=sessionFor(focus);
    await session.refresh();
    let evaluated=false;
    const fake=Object.defineProperty({}, "context", {
      enumerable:true,get:()=>{evaluated=true;return null;},
    });
    expect(session.validateTurn(fake)).toEqual({
      status:"withheld",reason:"invalid-turn",
    });
    expect(evaluated).toBe(false);
  });

  it("revokes outstanding turns when the shared focus coordinator is disposed",async()=>{
    const {focus}=await setup();
    const session=sessionFor(focus);
    await session.refresh();
    const prepared=session.prepareTurn();
    if(prepared.status!=="ready") throw new Error("Turn unavailable");
    focus.dispose();
    expect(session.validateTurn(prepared.turn)).toEqual({
      status:"withheld",reason:"stale-progress",
    });
  });
});
