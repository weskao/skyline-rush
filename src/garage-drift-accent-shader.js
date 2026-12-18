export const accentVertex = /* glsl */ `
  attribute vec3 contact, roadUp, roadSide;
  attribute vec4 birthSeedPower;
  attribute float facetShade;
  uniform float time, style;
  varying vec2 vShape;
  varying float vAge, vSeed, vStrength, vShade, vSpark, vFacing;
  void main() {
    vShape = vec2(position.x + position.z, position.y);
    vShade = facetShade;
    vSeed = birthSeedPower.y;
    vSpark = birthSeedPower.w;
    float age = max(0., time - birthSeedPower.x);
    float life = mix(.68, 1.22, vSeed);
    bool rubber = style < .5, prism = style > 1.5 && style < 2.5;
    bool ice = style > 2.5 && style < 3.5, arc = style > 3.5 && style < 4.5;
    bool faceted = prism || ice;
    if (arc) life *= .68; // a short electrical pulse, never a long cloud
    if (vSpark > .5) life = mix(.25, .61, vSeed);
    vAge = age / life;
    vStrength = birthSeedPower.z;
    vFacing = 1.;
    if (vAge >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }

    // Each pair of tyres supplies a real road frame. The wake stays behind the contact
    // point even on camber, and ages continuously without any CPU particle updates.
    vec3 wake = cross(roadSide, roadUp);
    float spread = (vSeed - .5) * (.16 + .72 * vAge);
    float travel = .12 + age * (.48 + .30 * vSeed);
    vec2 size = vec2(.37, .58);
    float rise = .22 + .49 * vAge;
    if (rubber) {
      size = vec2(.39, .25) * mix(.72, 2.16, vAge);
      rise = .08 + .50 * vAge;
    } else if (prism) {
      size = vec2(.21, .20);
      rise = .12 + .34 * vAge;
    } else if (ice) {
      size = vec2(.33, .63);
      rise = .14 + .20 * 4. * vAge * (1. - vAge);
    } else if (arc) {
      size = vec2(.28, .30);
      spread *= .42;
      travel *= .46;
      rise = .20 + .06 * sin(vAge * 18. + vSeed * 6.28);
    } else if (style > 4.5) {
      size = vec2(.49, .30) * mix(.84, 1.42, vAge);
      rise = .16 + .53 * vAge;
    }
    if (vSpark > .5) {
      size *= ice ? .31 : .30;
      rise += .41 * vAge * (2. - vAge);
      spread *= 1.7;
    }
    vec3 spawn = contact + roadUp * rise + roadSide * spread + wake * travel;
    float turn = (vSeed - .5) * 1.18 + vAge * (prism ? 2.6 : ice ? 1.1 : .30);
    float scale = mix(.72, 1.24, vSeed) * mix(.75, 1., vStrength);
    vec3 right = roadSide * cos(turn) + wake * sin(turn);
    vec3 depth = cross(right, roadUp);
    if (ice) size *= 1. - .46 * smoothstep(.20, 1., vAge);
    vec3 lever = right * position.x * size.x + depth * position.z * size.x
      + (roadUp + wake * (arc ? .13 : .32)) * position.y * size.y;
    vec4 viewPoint = modelViewMatrix * vec4(spawn + lever * scale, 1.);
    if (!faceted) {
      vec3 face = abs(position.z) > .5 ? right : depth;
      vFacing = abs(dot(normalize(mat3(modelViewMatrix) * face), normalize(-viewPoint.xyz)));
    }
    gl_Position = projectionMatrix * viewPoint;
  }
`;

export const accentFragment = /* glsl */ `
  uniform float style;
  uniform vec3 tint, core;
  varying vec2 vShape;
  varying float vAge, vSeed, vStrength, vShade, vSpark, vFacing;

  float softBand(float d, float w) { return 1. - smoothstep(w * .42, w, abs(d)); }

  vec2 flame(vec2 p) {
    float h = p.y * .5 + .5;
    float lean = .59 * h * h * sign(vSeed - .5) + .15 * sin(h * 8. - vAge * 5.);
    float width = mix(.73, .06, h) * smoothstep(0., .21, h);
    float d = p.x - lean;
    float tongue = softBand(d, max(.018, width)) * (1. - smoothstep(.63, .98, h));
    float ember = softBand(p.x + .28 * sign(vSeed - .5), .095) * softBand(h - .82, .081);
    return vec2(max(tongue, ember), max(softBand(d, max(.018, width * .54)) * (1. - h), ember));
  }

  void main() {
    if (vAge >= 1.) discard;
    vec2 p = vShape;
    float alpha, hot;
    vec3 color = tint;
    if (style < .5) {
      // Neutral, low-opacity tyre dust has a soft inner body and an uneven expanding edge.
      float d = length(p * vec2(.88, 1.));
      float curl = .82 + .18 * sin(p.x * 5. + p.y * 4. + vSeed * 6. - vAge * 8.);
      alpha = (1. - smoothstep(.21, .97, d)) * curl * .45;
      hot = (1. - smoothstep(0., .71, d)) * .34;
    } else if (vSpark > .5) {
      vec2 point = abs(p);
      float starDot = 1. - smoothstep(.09, .65, length(p * vec2(1.15, .84)));
      float gleam = max(softBand(point.x, .10) * softBand(point.y, .79),
        softBand(point.x, .62) * softBand(point.y, .12));
      alpha = style > 2.5 && style < 3.5 ? .69 : max(starDot * .66, gleam * .76);
      hot = style > 2.5 && style < 3.5 ? vShade : max(starDot, gleam);
      if (style > 1.5 && style < 2.5) {
        color = .12 + .63 * clamp(abs(fract(vSeed + vec3(0., .67, .33)) * 6. - 3.) - 1., 0., 1.);
      }
    } else if (style < 1.5) {
      vec2 lit = flame(p);
      alpha = lit.x * .80;
      hot = lit.y;
    } else if (style < 2.5) {
      float pearlescent = 1. - smoothstep(.06, .76, length(p * vec2(1., 1.4)));
      alpha = pearlescent * .54;
      hot = softBand(p.x + p.y * .45, .18) * vShade * .52;
      color = (.15 + .63 * clamp(abs(fract(vSeed + p.y * .24 + vec3(0., .67, .33)) * 6. - 3.) - 1., 0., 1.)) * (.60 + .53 * vShade);
    } else if (style < 3.5) {
      float reflection = .5 + .5 * sin(p.y * 7. - p.x * 3. - vAge * 3.);
      color *= .42 + .66 * vShade;
      alpha = .73;
      hot = vShade * (.37 + .48 * reflection) + .20 * smoothstep(.55, 1., p.y);
    } else if (style < 4.5) {
      float h = p.y * .5 + .5;
      float zig = (1. - abs(fract(h * 2.8 + vSeed) * 2. - 1.)) * .55;
      float edge = softBand(p.x - zig + .25, .10);
      float branch = softBand(p.x + h * .92 - .53, .074) * (1. - smoothstep(.46, .73, h));
      alpha = (edge + branch * .56) * smoothstep(.04, .26, h) * (1. - smoothstep(.68, .99, h));
      hot = max(edge, branch);
    } else {
      vec2 point = abs(p);
      float cloud = (1. - smoothstep(.07, .98, length(p * vec2(1., 1.12))))
        * (.68 + .32 * sin(p.x * 5. - p.y * 3. + vAge * 6.));
      float star = max(softBand(point.x, .11) * softBand(point.y, .66),
        softBand(point.x, .61) * softBand(point.y, .12));
      alpha = max(.43 * cloud, star * .75);
      hot = star * (.72 + .28 * sin((vAge + vSeed) * 6.283));
    }
    float fade = smoothstep(0., .15, vAge) * (1. - smoothstep(.28, 1., vAge));
    alpha *= fade * vStrength * mix(.48, 1., smoothstep(.10, .81, vFacing));
    if (alpha < .012) discard;
    gl_FragColor = vec4(mix(color, core, clamp(hot, 0., 1.) * .82), min(.81, alpha));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
