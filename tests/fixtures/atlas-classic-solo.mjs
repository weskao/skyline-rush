// The short flight starts on the centreline; the full replay steers gently
// against crosswind. Optional shortcut uses the real controls and air corridor.
export function atlasClassicSoloInput(car,gap,full=false,shortcut,travelSpeed=Infinity){
  const aimForShortcut=shortcut&&car.distance>=shortcut.from-225&&car.distance<shortcut.to;
  const target=aimForShortcut?shortcut.x:0;
  const fly=(gap&&car.distance>=gap.from-70&&car.distance<gap.to+12)||
    (aimForShortcut&&car.distance>=shortcut.from-125&&car.altitude+car.verticalSpeed*.34<shortcut.altitude-.02);
  const gain=shortcut ? .23 : .19, max=shortcut ? .65 : .55;
  // The angled nose continues to carry the car sideways as the steering winds down.
  const predictedX=car.x+(car.heading??0)*car.speed*.3;
  // Capping a winding-course diagnostic uses normal accelerator/brake input,
  // including after tunnel boosts. Flight and the short gap probes stay as authored.
  const cruise=full&&!fly;
  const brake=cruise&&car.speed>travelSpeed+2;
  return {throttle:!cruise||car.speed<travelSpeed,brake,fly,steer:full?Math.max(-max,Math.min(max,(target-predictedX)*gain-car.steering*.08)):0};
}

// The solo QA driver is not a balance target: brake normally before the measured
// wet, icy or volcanic bends rather than steering through a kerb at unrestricted speed.
export const atlasSoloCruiseSpeed=id=>(id==='stormline-megacity'||id==='frostbite-canyon')?45:id==='volcanic-crown'?50:id==='alpine'?82:Infinity;
