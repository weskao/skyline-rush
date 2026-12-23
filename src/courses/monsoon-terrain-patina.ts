import type { MeshStandardMaterial } from 'three';
import { monsoonEntryWallWeathering } from './monsoon-entry-retaining-wall.ts';
import { monsoonCascadeAt, monsoonFallsAnchor, monsoonFallsYaw } from './monsoon-gorge.ts';

/** Local quarry strata on the vertical dry flanks, not the lip or water curtain. */
function gorgeWeathering() {
  const anchor=monsoonFallsAnchor(), yaw=monsoonFallsYaw();
  const outer=monsoonCascadeAt(2).x+monsoonCascadeAt(2).width/2;
  const gl=(value:number)=>value.toFixed(7);
  return `
    if (vMonsoonGorgeRock > .5) {
      vec3 rock=vMonsoonGround-vec3(${anchor.map(gl).join(',')});
      float across=dot(rock.xz,vec2(${gl(Math.cos(yaw))},${gl(-Math.sin(yaw))}));
      float gorgeDryFlank=smoothstep(${gl(outer+1.55)},${gl(outer+4.65)},abs(across));
      float face=1.-smoothstep(.33,.70,vMonsoonGroundUp);
      float course=(rock.y+.65*sin(across*.26)+.36*sin(across*.73+rock.z*.52))/3.3;
      float px=fwidth(course);
      float joint=(1.-smoothstep(.047,.115+px,abs(fract(course+.5)-.5)))
        *(1.-smoothstep(.17,.56,px));
      float slate=.5+.5*sin(floor(course)*2.57+.25*sin(across*.38));
      float seep=.5+.5*sin(across*.62+.36*sin(rock.y*.39));
      vec3 layered=mix(vec3(1.37,1.44,1.50),vec3(2.52,2.41,2.35),slate);
      diffuseColor.rgb*=mix(vec3(1.),layered*(1.-.47*joint-.14*seep),
        gorgeDryFlank*face*smoothstep(-.5,3.4,rock.y));
    }
  `;
}

/** Damp mottled banks, anchored before floating-origin translation. No texture
 * or second material; fade fine surface grain when it becomes sub-pixel. */
export function setupMonsoonGroundPatina(material: MeshStandardMaterial, ridgeMortar = false, courtyard = false, gorge = false, entryWall = false) {
  const active = { value: 0 };
  let strata = false;
  const markedStone = courtyard || entryWall;
  const original = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '|monsoon-ground-v1' + (ridgeMortar ? '|ridge-mortar-verge' : '') + (courtyard ? '|courtyard-weathering-v3' : '') + (strata ? '|gorge-dry-strata-v1' : '') + (entryWall ? '|entry-retaining-wet-v1' : '');
  material.onBeforeCompile = function (shader, renderer) {
    original.call(this, shader, renderer);
    shader.uniforms.monsoonGroundMix = active;
    shader.vertexShader = 'varying vec3 vMonsoonGround; varying float vMonsoonGroundUp;\n' +
      (ridgeMortar ? 'attribute vec2 monsoonRidgeMortar; varying vec2 vMonsoonRidgeMortar;\n' : '') +
      (markedStone ? 'attribute float monsoonCourtyardWeathering; varying float vMonsoonCourtyardWeathering;\n' : '') +
      (strata ? 'attribute float monsoonGorgeRock; varying float vMonsoonGorgeRock;\n' : '') +
      shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vMonsoonGround=position;
        vMonsoonGroundUp=abs(normal.y);
        ${ridgeMortar ? 'vMonsoonRidgeMortar=monsoonRidgeMortar;' : ''}
        ${markedStone ? 'vMonsoonCourtyardWeathering=monsoonCourtyardWeathering;' : ''}
        ${strata ? 'vMonsoonGorgeRock=monsoonGorgeRock;' : ''}
      `);
    shader.fragmentShader = 'uniform float monsoonGroundMix; varying vec3 vMonsoonGround; varying float vMonsoonGroundUp;\n' +
      (ridgeMortar ? 'varying vec2 vMonsoonRidgeMortar;\n' : '') +
      (markedStone ? 'varying float vMonsoonCourtyardWeathering;\n' : '') +
      (strata ? 'varying float vMonsoonGorgeRock;\n' : '') +
      shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        // The road runs back beside itself: the higher leg's thin bank is also seen from below. Light it as ground.
        if (vMonsoonGroundUp > .6 && dot(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz) < 0.) normal=-normal;
      `).replace('#include <color_fragment>', `#include <color_fragment>
        if (monsoonGroundMix > 0.0) {
          vec2 q=mat2(.8,-.6,.6,.8)*vMonsoonGround.xz;
          vec2 monsoonCells=q*vec2(2.35,2.95);
          vec2 monsoonAA=fwidth(monsoonCells);
          float fine=sin(monsoonCells.x+.8*sin(monsoonCells.y))*sin(monsoonCells.y);
          fine*=1.-smoothstep(.16,1.72,max(monsoonAA.x,monsoonAA.y));
          float monsoonPatch=sin(q.x*.161+.52*sin(q.y*.21))*sin(q.y*.113);
          float wet=1.-smoothstep(-.25,.58,monsoonPatch+fine*.19);
          float bank=smoothstep(.60,.86,vMonsoonGroundUp)*monsoonGroundMix;
          vec3 damp=mix(vec3(.76,.84,.72),vec3(1.31,1.42,1.16),wet);
          diffuseColor.rgb*=mix(vec3(1.),damp+fine*.11,bank);
          ${courtyard ? `
            if (vMonsoonCourtyardWeathering > .5) {
              float runnels=sin(q.x*.82 + .41*sin(q.y*.91+vMonsoonGround.y*.86));
              float courtyardMoss=smoothstep(-.34,.71,.64*monsoonPatch+.40*runnels+.23*vMonsoonGroundUp);
              vec3 washed=diffuseColor.rgb*mix(vec3(.57,.66,.58),vec3(.98,1.04,.91),wet);
              vec3 moss=vec3(.071,.133,.052)*(.65+.26*wet+.12*fine);
              // 148→224 grades up the road-facing sides of the step blocks; 224 and 255 get no contact darkening.
              float stairContact=smoothstep(.588,.683,vMonsoonCourtyardWeathering)
                *(1.-smoothstep(.735,.828,vMonsoonCourtyardWeathering));
              diffuseColor.rgb=mix(washed,moss,courtyardMoss*.80)*(1.-.28*stairContact);
              if (vMonsoonCourtyardWeathering > 235.5/255. && vMonsoonCourtyardWeathering < 245.5/255.) {
                float courtyardAshlarFoot=1.-smoothstep(236./255.,245./255.,vMonsoonCourtyardWeathering);
                float dampSide=1.-smoothstep(.28,.77,vMonsoonGroundUp);
                diffuseColor.rgb*=1.-courtyardAshlarFoot*dampSide*(.28+.15*wet+.07*courtyardMoss);
              }
              if (abs(vMonsoonCourtyardWeathering-250./255.) < .005) {
                // Damped recessed courses on the ruined doorway alone. The
                // irregular stagger avoids a uniform stripe across the jambs.
                float across=(q.x+.31*q.y)/1.92;
                float course=vMonsoonGround.y/1.19+.046*sin(across*5.4);
                vec2 unit=vec2(across+.5*mod(floor(course),2.),course);
                vec2 aa=fwidth(unit);
                vec2 edge=abs(fract(unit+.5)-.5);
                vec2 seams=1.-smoothstep(vec2(.022,.045),vec2(.061,.094)+aa,edge);
                float relief=max(seams.x*.68,seams.y)
                  *(1.-smoothstep(.27,.72,max(aa.x,aa.y)))
                  *(1.-smoothstep(.28,.67,vMonsoonGroundUp));
                float dampCourse=.88+.21*wet+.07*sin(floor(course)*2.19+floor(unit.x)*.77);
                diffuseColor.rgb*=1.-.52*dampCourse*relief;
              }
            }
          ` : ''}

          ${entryWall ? `
            if (abs(vMonsoonCourtyardWeathering-${monsoonEntryWallWeathering}./255.) < .005) {
              // A slanted horizontal projection carries the stagger across both visible sides.
              float wallAlong=dot(vMonsoonGround.xz,vec2(.978,-.644));
              float course=(vMonsoonGround.y+.07*sin(wallAlong*1.8))/.84;
              float block=(wallAlong+.84*mod(floor(course),2.))/1.73;
              vec2 cell=vec2(block,course), pixel=fwidth(cell);
              vec2 seam=1.-smoothstep(vec2(.022,.038),vec2(.066,.102)+pixel,abs(fract(cell+.5)-.5));
              float entryWallJoint=max(seam.x*.56,seam.y)*(1.-smoothstep(.22,.70,max(pixel.x,pixel.y)));
              float dampVein=sin(wallAlong*1.31+.44*sin(vMonsoonGround.y*3.8));
              float moss=smoothstep(-.32,.80,.61*monsoonPatch+.51*dampVein+.29*fine);
              vec3 wetCourse=diffuseColor.rgb*mix(vec3(.65,.73,.69),vec3(1.08,1.13,1.04),wet);
              vec3 mossTint=vec3(.084,.155,.059)*(.76+.22*wet+.09*fine);
              diffuseColor.rgb=mix(wetCourse,mossTint,moss*.69)*(1.-entryWallJoint*.53);
            }
          ` : ''}
          ${strata ? gorgeWeathering() : ''}
          ${ridgeMortar ? `
            if(vMonsoonRidgeMortar.x>.49){
              float height=vMonsoonRidgeMortar.y*1.8;
              float course=(height+.12)/.61;
              float station=(vMonsoonRidgeMortar.x*2.-1.)*8.;
              vec2 tile=vec2((station+mod(floor(course),2.)*1.08)/2.16,course);
              vec2 pixel=fwidth(tile);
              vec2 edge=abs(fract(tile+.5)-.5);
              vec2 seam=1.-smoothstep(vec2(.022,.042),vec2(.038,.074)+pixel,edge);
              float monsoonRidgeMortarLine=max(seam.x,seam.y)*(1.-smoothstep(.22,.73,max(pixel.x,pixel.y)));
              float moss=smoothstep(.72,.92,vMonsoonRidgeMortar.y)*smoothstep(-.36,.56,monsoonPatch+fine*.28);
              vec3 rock=mix(vec3(.112,.132,.119),vec3(.105,.152,.072),moss);
              rock*=.81+.23*wet+.17*fine;
              diffuseColor.rgb=mix(diffuseColor.rgb,rock,.77)*(1.-.62*monsoonRidgeMortarLine);
            } else if(vMonsoonRidgeMortar.y>.02) {
              // Existing ground behind the last wall: moss and scattered dead leaves,
              // not new fern instances, a road decal, or the wall's masonry itself.
              float verge=vMonsoonRidgeMortar.y;
              float monsoonExitVergeBand=smoothstep(.36,.51,verge)*(1.-smoothstep(.767,.80,verge));
              float matPattern=sin(q.x*.82+.74*sin(q.y*.35))*sin(q.y*.95+.55*sin(q.x*.48));
              float green=smoothstep(-.54,.75,matPattern+.28*monsoonPatch);
              float litterSeed=sin(q.x*5.2+sin(q.y*6.1))*sin(q.y*4.7+sin(q.x*3.1));
              float monsoonExitLeafLitter=smoothstep(.52,.92,litterSeed)
                *(1.-smoothstep(.31,1.8,max(monsoonAA.x,monsoonAA.y)));
              vec3 soil=mix(vec3(.070,.061,.034),vec3(.080,.117,.046),green);
              soil=mix(soil,vec3(.166,.097,.033),monsoonExitLeafLitter*.78);
              float patchCoverage=smoothstep(-.56,.58,matPattern+.31*monsoonPatch);
              diffuseColor.rgb=mix(diffuseColor.rgb,soil*(.87+.19*wet),monsoonExitVergeBand*patchCoverage*.84);
            }
          ` : ''}
        }`);
  };
  return (enabled: boolean) => {
    active.value = +enabled;
    // Low retains the original compiled program as well as its original colour.
    if(gorge && strata!==enabled){
      strata=enabled;
      material.needsUpdate=true;
    }
  };
}
