import test from 'node:test';
import assert from 'node:assert/strict';
import { RACE_TRACKS } from '../src/game.js';
import * as details from '../src/world-tour-details.js';

test('Cosmic flight guides bracket the actual launch and return inside one existing surface-mark batch',()=>{
  const [,flight]=RACE_TRACKS.cosmic.sections;
  assert.equal(flight.type,'shortcut');
  const append=details.appendWorldTourDetailMarks;
  assert.equal(typeof append,'function');
  const run=(id,from,to,quality='high',endless=false)=>{
    const mesh={count:276}, parts=[];
    append(mesh,(_,index,id,s,lane,lift,scale,origin,frame)=>parts.push({index,s,lane,lift,scale,origin,frame}),
      id,from,to,2800,quality,endless);
    assert.equal(mesh.count,276+parts.length);
    return parts;
  };
  const launch=run('cosmic',flight.from-145,flight.from);
  const entry=run('cosmic',flight.to,flight.to+145);
  assert.ok(launch.length&&entry.length);
  for(const [i,marker] of [...launch,...entry].entries()){
    assert.ok(marker.lane<0&&marker.lane>-10.4&&marker.lift<.09);
    assert.equal(marker.origin,2800);
    assert.ok(marker.frame.up.length===3);
    assert.equal(marker.index,276+(i<launch.length?i:i-launch.length));
  }
  assert.ok(launch.every(x=>Math.abs(x.lane-flight.x)<1.5&&x.s<flight.from));
  assert.ok(entry.every(x=>x.s>flight.to));
  assert.ok(entry.at(-1).lane>entry[0].lane,'the inbound markings taper gently into the main lane');
  assert.equal(launch.length+entry.length,20);
  assert.ok(launch.length+entry.length<=details.WORLD_TOUR_DETAIL_MARK_SLOTS);
  assert.equal(details.WORLD_TOUR_DETAIL_MARK_SLOTS,details.TAIPEI_APPROACH_STUD_SLOTS,
    'do not increase the backing instance buffer just for Cosmic');
  for(const [id,from,to,q,endless] of [
    ['cosmic',flight.from,flight.to],['cosmic',2800,3600,'low'],['cosmic',2800,3600,'high',true],['alpine',2800,3600],
  ])assert.deepEqual(run(id,from,to,q,endless),[]);
});
