/** Opaque wash of iron-rich sand, eroded seams, and small broken stone.
 * Coordinates are absolute to avoid a texture sliding past the roadside. */
export const CANYON_FLOOR_UNIFORMS = `
  uniform vec3 canyonFloorOrigin;

  float canyonFloorHash(vec2 cell) {
    return fract(sin(dot(cell,vec2(37.81,91.47)))*6298.113);
  }
  vec3 canyonSandstoneGrain(vec3 base,vec2 site,float range) {
    float bed = site.x*.029 + site.y*.057 + .54*sin(site.x*.021-site.y*.017);
    float streak = sin(.149*site.x+.086*site.y+1.4*sin(bed));
    float deposit = .50 + .29*sin(bed) + .19*streak;
    float fade = 1.0-smoothstep(310.0,770.0,range);
    vec3 rust = mix(vec3(.78,.64,.57),vec3(1.16,1.07,.96),deposit);
    vec2 stones=site*.44;
    vec2 cell=floor(stones);
    float sampleWidth=max(fwidth(stones.x),fwidth(stones.y));
    float detail=1.0-smoothstep(.16,.45,sampleWidth);
    float seed=canyonFloorHash(cell);
    vec2 scatter=vec2(canyonFloorHash(cell+vec2(7.1,2.3)),
                      canyonFloorHash(cell+vec2(-2.3,11.5)));
    vec2 offset=(fract(stones)-(.23+.54*scatter))*vec2(1.0,1.32);
    float rock=(1.0-smoothstep(.095,.145+sampleWidth,length(offset)))
      * smoothstep(.62,.92,seed) * detail;
    vec3 color=base*mix(vec3(1.0),rust,fade*.82);
    return mix(color,vec3(.092,.054,.035),rock*fade*.44);
  }
`;
export const CANYON_FLOOR_COLOR = `
  if (canyonFloorOrigin.z > 0.0) {
    vec2 terrainSite=p.xz + canyonFloorOrigin.xy;
    col=mix(col,canyonSandstoneGrain(col,terrainSite,terrainRange),canyonFloorOrigin.z);
  }
`;
