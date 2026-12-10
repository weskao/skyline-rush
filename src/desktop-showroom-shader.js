// The only raster is the city seen through the glass. Architecture, highlights
// and floor are analytic and stay sharp at desktop sizes without a large plate.
export const desktopShowroomFragment = `
uniform sampler2D image;
uniform vec2 viewCss;
uniform vec2 windowCss;
varying vec2 v;

float band(float x, float center, float halfWidth, float edge) {
  return 1. - smoothstep(halfWidth, halfWidth + edge, abs(x - center));
}
vec3 sky(vec2 point) {
  vec2 photo = clamp(point, vec2(0.), vec2(1.));
  return texture2D(image, photo).rgb;
}

void main() {
  vec2 p = vec2(v.x, 1. - v.y);
  float corner = .545;
  float upper = .215 - .21 * (p.x - corner);
  float lower = .54 + .07 * (p.x - corner);
  float wallBase = .515 + .045 * p.x;
  float lit = exp(-3.2 * length((p - vec2(.39,.32)) * vec2(2.,2.3)));
  vec3 wall = mix(vec3(.012,.020,.037), vec3(.115,.063,.064), lit);
  float beam = band(p.x + .67 * (p.y - .46), .22, .012, .002);
  wall += beam * vec3(.024,.092,.144) * smoothstep(.25,.43,p.y);
  wall += band(p.x, corner, .007, .002) * vec3(.028,.019,.024);

  // Keep the photo band within its authored 724 × 241 CSS-pixel footprint.
  vec2 extent = windowCss / viewCss;
  vec2 uv = vec2((p.x - (1. - extent.x)) / extent.x, (lower - p.y) / extent.y);
  vec3 view = sky(uv);
  view = mix(view, vec3(.24,.092,.135), .12 * clamp(uv.y,0.,1.));
  float grid = max(band(fract((p.x-corner)*7.8 + .48*(p.y-lower)), .5,.024,.012),
                   band(p.y, upper+.012, .007,.002));
  view *= 1. - grid * .81;
  view += band(p.y, lower-.005, .004, .002) * vec3(.21,.076,.051);
  vec3 room = p.x > corner && p.y >= upper && p.y < lower ? view : wall;

  if (p.y < upper) {
    float perspective = (p.x - corner) / max(.12,.38 - p.y);
    float seam = band(fract(perspective*.52),.45,.015,.012);
    float light = band(fract(perspective*.40 + .12),.52,.016,.012);
    room = vec3(.010,.015,.024) + seam * vec3(.027,.025,.031);
    room += light * smoothstep(.065,.15,p.y) * vec3(.22,.088,.046);
  }
  if (p.y > max(wallBase, p.x > corner ? lower : wallBase)) {
    float depth = clamp((p.y - .53) / .47, 0., 1.);
    float perspective = (p.x - .52) / (.19 + depth);
    float tile = band(fract(perspective*.81), .5,.008,.009);
    float seam = band(fract(depth*4.4),.5,.007,.01);
    // Re-shape the existing window reflection rather than layering another
    // full-screen effect: one oblique sheen, damped toward the action deck.
    float glassRidge = band(p.x - .31 * (p.y - .59), .827, .027, .026);
    float reflection = glassRidge * exp(-3.15 * depth) * (1. - smoothstep(.79,.87,p.y));
    room = vec3(.036,.049,.067) + vec3(1.04,.245,.035) * reflection;
    room += (tile + seam*.63) * vec3(.026,.031,.039) * (1.-depth);
    room += vec3(.020,.031,.075) * exp(-4. * abs(p.x - .36)) * (1.-depth);
    float shadow = exp(-3. * pow((p.x-.58)/.30, 2.) - 3. * pow((p.y-.69)/.12, 2.));
    room *= 1. - .72 * shadow;
    room = mix(room, vec3(.008,.016,.028), smoothstep(.72, 1., p.y));
  }
  room *= mix(.69,1.,smoothstep(0.,.27,min(p.x,1.-p.x)));
  gl_FragColor = vec4(room,1.);
  #include <colorspace_fragment>
}`;
