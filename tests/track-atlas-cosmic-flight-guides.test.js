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
  assert.ok(launch.every(x=>x.s<flight.from));
  const launchCentres=launch.filter((_,i)=>i%2===0).map((x,i)=>(x.lane+launch[2*i+1].lane)/2);
  assert.ok(launchCentres[0]>flight.x+3,'start the cue nearer the lane centre');
  assert.equal(launchCentres.at(-1),flight.x,'reach the exact flight line before the trigger');
  assert.ok(launchCentres.slice(1).every((x,i)=>x<launchCentres[i]),
    'gradually move into the actual flight lane without moving the shortcut');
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

test('Cosmic deck has a dashed centreline between continuous edge stripes in the existing batch',()=>{
  const mesh={count:0}, lines=[];
  for(const row of [10,11]){
    details.placeWorldTourLaneMarks(mesh,(_,index,id,station,lane,lift,[width,height,length])=>{
      lines.push({index,station,lane,lift,width,length});
    },'cosmic','orbital',row,row*12,0,140,12);
  }
  const centre=lines.filter(line=>line.lane===0);
  const sides=lines.filter(line=>line.lane!==0);
  assert.equal(centre.length,2,'one centre dash per row');
  assert.equal(sides.length,4);
  assert.equal(centre[1].station-centre[0].station,12);
  assert.ok(centre.every(line=>line.length>=5&&line.length<=6&&line.width>=.22&&line.lift<.09));
  assert.ok(sides.every(line=>Math.abs(line.lane)===10.6&&line.length===12));
  assert.equal(new Set(lines.map(line=>line.index)).size,6);
  assert.equal(mesh.count,140*3,'within the existing three-marks-per-row capacity');
});
