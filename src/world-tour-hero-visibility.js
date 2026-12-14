// Runtime visibility and clocks are independent of how landmark meshes are authored.
export function updateWorldTourHeroVisibility(officeAndLandmarks, distance, currentTime, holdMotion, detailedTokyo, referencePlanet) {
  for(const hero of officeAndLandmarks.children){
    const {kind,at}=hero.userData.entry;
    hero.visible=!detailedTokyo&&!(referencePlanet&&kind==='planet')&&Math.abs(distance-at)<1900;
    if(hero.visible&&kind==='office')hero.userData.officeFlagTime.value=holdMotion?0:currentTime;
    if(hero.visible&&kind==='temple')hero.userData.templeLanternTime.value=holdMotion?0:currentTime;
  }
}
