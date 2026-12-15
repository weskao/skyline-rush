import type { MeshStandardMaterial } from 'three';

/** Grade the two street-facing office wings, not their trim, flag, or arcade. */
export function shadeTaipeiOfficeUpperBrick(material:MeshStandardMaterial) {
  const strength={value:0};
  const compile=material.onBeforeCompile, key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'|taipei-office-upper-brick-v1';
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    shader.uniforms.taipeiOfficeBrick=strength;
    shader.vertexShader='varying vec3 officeUpper;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
        // These are the six front triangles of the two merged wing/pavilion boxes.
        bool wing = normal.z > .999 && abs(position.x) >= 43.
          && position.y >= 7.59 && position.y <= 36.01
          && (abs(position.z-10.5) < .005 || abs(position.z-12.) < .005);
        officeUpper = vec3(position.xy, wing ? 1. : 0.);
      `);
    shader.fragmentShader='varying vec3 officeUpper;\nuniform float taipeiOfficeBrick;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        if (taipeiOfficeBrick > 0. && officeUpper.z > .999
            && officeUpper.y > 8.2 && abs(officeUpper.x) > 10.5) {
          // Use the existing 10 m window bays and 6 m storeys for a gentle
          // diffuse recess. Fine mortar disappears before becoming subpixel.
          float officeBay = abs(fract(abs(officeUpper.x)*.10)-.5);
          float officeLevel = abs(fract((officeUpper.y-13.)/6.+.5)-.5);
          float officeRecess = (1.-smoothstep(.17,.45,officeBay))*
            (1.-smoothstep(.20,.48,officeLevel));
          float officeBrickCourse = officeUpper.y/.26;
          float officeBrickAcross = officeUpper.x/.67+mod(floor(officeBrickCourse),2.)*.5;
          float officeCourseAA = fwidth(officeBrickCourse);
          float officeBrickAA = fwidth(officeBrickAcross);
          float officeCourseJoint = 1.-smoothstep(.028,.056+min(officeCourseAA,.30),
            abs(fract(officeBrickCourse+.5)-.5));
          float officeHeadJoint = 1.-smoothstep(.030,.063+min(officeBrickAA,.30),
            abs(fract(officeBrickAcross+.5)-.5));
          float officeMortar = max(officeCourseJoint,officeHeadJoint)*
            (1.-smoothstep(.20,.75,max(officeCourseAA,officeBrickAA)));
          float officePatina = sin(officeUpper.x*.54+sin(officeUpper.y*.66))
            *sin(officeUpper.y*.79-.6*sin(officeUpper.x*.17));
          float officeElevation = smoothstep(8.2,9.,officeUpper.y);
          float officeGrade = .025-.155*officeRecess+.040*officePatina-.11*officeMortar;
          diffuseColor.rgb *= 1.+taipeiOfficeBrick*officeElevation*officeGrade;
        }
      `);
  };
  return strength;
}
