import assert from "node:assert/strict";
import {legacyMonsterNameChanges, migrateLegacyMonsterNames} from "../module/helpers/legacy-monster-names.mjs";
const old={type:"npc", name:"Slowfer 2 (Level 1)",system:{npc:{archetype:"Slowfer",notes:"Ein Slowfer."},details:{appearance:"Slowfer"}} ,getFlag:()=>"slowfer"};
assert.deepEqual(legacyMonsterNameChanges(old),{
 name:"Schlurfer 2 (Level 1)","system.npc.archetype":"Schlurfer","system.details.appearance":"Schlurfer",
 "system.npc.notes":"Ein Schlurfer.","flags.tears.galleryCategory":"schlurfer"
});
assert.deepEqual(legacyMonsterNameChanges({...old,name:"Schlurfer (Level 1)"}).name,undefined);
assert.deepEqual(legacyMonsterNameChanges({
  type:"npc", name:"Schlurfer (Level 1)", system:{
    npc:{archetype:"Schlurfer",specialName:"Slowfer-Griff"},
    details:{background:"Ein Slowfer wurde gesichtet."}
  },getFlag:()=>"schlurfer"
}),{"system.details.background":"Ein Schlurfer wurde gesichtet.","system.npc.specialName":"Schlurfer-Griff"});
assert.deepEqual(legacyMonsterNameChanges({type:"character",name:"Slowfer"}),{});
assert.deepEqual(legacyMonsterNameChanges({type:"npc",name:"Eigener Name",system:{npc:{archetype:"Anderer"}}}),{});
let changes;
globalThis.game={user:{id:"gm",isGM:true},users:{activeGM:{id:"gm"}},actors:{contents:[{...old,update:async c=>{changes=c}}]},scenes:{contents:[]}};
await migrateLegacyMonsterNames();assert.equal(changes.name,"Schlurfer 2 (Level 1)");
console.log("Namenskorrektur geprüft");
