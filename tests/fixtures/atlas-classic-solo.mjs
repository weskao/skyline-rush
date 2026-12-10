// The short flight starts on the centreline; the full replay steers gently
// against crosswind. Optional shortcut uses the real controls and air corridor.
export function atlasClassicSoloInput(car,gap,full=false,shortcut){
  const aimForShortcut=shortcut&&car.distance>=shortcut.from-225&&car.distance<shortcut.to;
  const target=aimForShortcut?shortcut.x:0;
  const fly=(gap&&car.distance>=gap.from-70&&car.distance<gap.to+12)||
    (aimForShortcut&&car.distance>=shortcut.from-125&&car.altitude+car.verticalSpeed*.34<shortcut.altitude-.02);
  const gain=shortcut ? .23 : .19, max=shortcut ? .65 : .55;
  // The angled nose continues to carry the car sideways as the steering winds down.
  const predictedX=car.x+(car.heading??0)*car.speed*.3;
  return {throttle:true,fly,steer:full?Math.max(-max,Math.min(max,(target-predictedX)*gain-car.steering*.08)):0};
}
