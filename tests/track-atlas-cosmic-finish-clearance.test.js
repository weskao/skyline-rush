import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { createFinishFlightClearance } from '../src/race-finish-visual.ts';

test('Cosmic finish lifts the existing header above the flight camera and restores other tracks',()=>{
  const box=new BoxGeometry(1,1,1), plane=new PlaneGeometry(18,2.25), mat=new MeshBasicMaterial();
  const finish=new Group();
  const make=(g,x,y,z,w=1,h=1,d=1)=>{
    const m=new Mesh(g,mat);
    m.position.set(x,y,z);m.scale.set(w,h,d);finish.add(m);return m;
  };
  const left=make(box,-13,7,0,.6,14,.6),right=make(box,13,7,0,.6,14,.6);
  const beam=make(box,0,13,0,26,1.2,.7), sign=make(plane,0,12.9,.4);
  const stripe=make(box,0,.035,0,1.25,.025,3);
  const sample=()=>finish.children.map(o=>[...o.position.toArray(),...o.scale.toArray()]);
  const original=sample();
  const update=createFinishFlightClearance([left,right],beam,sign);
  try{
    assert.equal(update('coastal',false),false);
    assert.deepEqual(sample(),original);
    assert.equal(update('cosmic',false),true);
    assert.ok(sign.position.y-2.25/2>=18,'text never extends into the flight viewing corridor');
    assert.ok(beam.position.y-beam.scale.y/2>=18);
    for(const post of [left,right]){
      assert.equal(post.position.y-post.scale.y/2,0);
      assert.ok(post.position.y+post.scale.y/2>beam.position.y);
      assert.ok(Math.abs(post.position.x)-post.scale.x/2>=12.5);
    }
    assert.deepEqual(stripe.position.toArray(),original[4].slice(0,3));
    assert.deepEqual(finish.children.map(o=>o.geometry),[box,box,box,plane,box]);
    const lifted=sample();
    assert.equal(update('cosmic',false),false);
    assert.deepEqual(sample(),lifted);
    assert.equal(update('cosmic',true),true);
    assert.deepEqual(sample(),original);
    assert.equal(update('cosmic',false),true);
    assert.deepEqual(sample(),lifted);
    assert.equal(update('taipei',false),true);
    assert.deepEqual(sample(),original);
  }finally{ box.dispose();plane.dispose();mat.dispose(); }
});
