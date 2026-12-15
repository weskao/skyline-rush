import * as THREE from 'three';

/** Decorative speed tunnel meshes are reused; the driving reward remains in game.js. */
export function createWorldTourBoostTunnel(group,cube){
  const boostGroup=new THREE.Group();boostGroup.name='Playable speed tunnel';group.add(boostGroup);
  const portalGeo=new THREE.TorusGeometry(13,0.36,8,48);
  const portalMat=new THREE.MeshBasicMaterial({color:'#7296a1',toneMapped:true});
  const portalSecondary=new THREE.MeshBasicMaterial({color:'#b1a080',toneMapped:true});
  const glassMat=new THREE.MeshStandardMaterial({color:'#2dddf3',emissive:'#0c5b77',
    metalness:.08,roughness:.7,transparent:true,opacity:.1,depthWrite:false,side:THREE.DoubleSide});
  const sideGlass=new THREE.InstancedMesh(cube,glassMat,32);
  const ceilingGlass=new THREE.InstancedMesh(cube,glassMat,16);
  sideGlass.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  ceilingGlass.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for(const panel of [sideGlass,ceilingGlass]){panel.frustumCulled=false;boostGroup.add(panel);}
  const portals=Array.from({length:16},(_,i)=>{
    const root=new THREE.Group();root.name='Energy hoop '+i;
    const halo=new THREE.Mesh(portalGeo,i%3===0?portalSecondary:portalMat);
    halo.position.y=3.2;root.add(halo);
    const crown=new THREE.Mesh(cube,i%3===0?portalSecondary:portalMat);
    crown.position.set(0,17.25,0);crown.scale.set(10,.28,.36);root.add(crown);
    boostGroup.add(root);return root;
  });
  const arrowGroup=new THREE.Group();group.add(arrowGroup);
  const boostArrows=Array.from({length:18},()=>{
    const root=new THREE.Group();
    for(const side of [-1,1]){
      const slash=new THREE.Mesh(cube,portalMat);
      slash.position.set(side*2.6,.055,0);
      slash.scale.set(.35,.065,5.6);
      slash.rotation.y=side*.62;root.add(slash);
    }
    arrowGroup.add(root);return root;
  });
  return {
    configure(id,edge){
    glassMat.color.set(edge);
    portalMat.color.set(id==='cosmic'?'#688b9a':id==='tokyo'?'#55c6d7':'#9b9587');
    portalSecondary.color.set(id==='cosmic'?'#8b819f':id==='tokyo'?'#dd83c5':'#aa9b83');
    },
    update({tunnel,id,rebuild,low,pose,instance,origin,distance,reducedMotion,time}){
      // Physical driving reward is granted by game.js; portals are only the
      // matching visible markers along the main driving lane.
      boostGroup.visible=!!tunnel;
      arrowGroup.visible=boostGroup.visible && (id==='tokyo'||id==='cosmic');
      sideGlass.visible=ceilingGlass.visible=id==='tokyo';
      if(tunnel){
        if(rebuild){
          const spacing=(tunnel.to-tunnel.from)/(portals.length-1);
          sideGlass.count=low?16:32;ceilingGlass.count=low?8:16;
          for(let i=0;i<portals.length;i++){
            const s=tunnel.from+i*spacing; pose(portals[i],id,s,0,0,origin); if(!sideGlass.visible)continue;
            const mid=Math.min(tunnel.to,s+spacing*.45);
            for(const side of [-1,1]){
              instance(sideGlass,i*2+(side===1?1:0),id,mid,side*12.65,6.8,[.35,12.5,spacing],origin);
            }
            instance(ceilingGlass,i,id,mid,0,16.15,[24,.25,spacing],origin);
          }
          if(sideGlass.visible)sideGlass.instanceMatrix.needsUpdate=ceilingGlass.instanceMatrix.needsUpdate=true;
          for(let i=0;i<boostArrows.length;i++){
            const s=tunnel.from+12+i*(tunnel.to-tunnel.from-24)/boostArrows.length;
            pose(boostArrows[i],id,s,0,0,origin);
          }
        }
        if(boostGroup.visible){
          for(let i=0;i<portals.length;i++){
            const s=tunnel.from+i*(tunnel.to-tunnel.from)/(portals.length-1);
            // Realistic alpine rock bores and coastal/Taipei arcades have no
            // identical high-intensity rings. Distinct tunnel architecture is
            // built from absolute-distance tunnel sections by tunnelKit.
            const enabled=id==='cosmic'||id==='tokyo';
            portals[i].visible=s>=distance-150&&s<=distance+1400&&(i%(id==='cosmic'?4:5)===0||!low&&i===1);
            portals[i].children.forEach(mesh=>{mesh.visible=enabled;});
            const twinkle=reducedMotion?1:1+.045*Math.sin(time*3.5+i*.8);
            portals[i].scale.setScalar(twinkle);
          }
          for(let i=0;i<boostArrows.length;i++){
            const s=tunnel.from+12+i*(tunnel.to-tunnel.from-24)/boostArrows.length;
            boostArrows[i].visible=s>distance-70&&s<distance+1250&&!low;
          }
        }
      }
    },
    dispose(){portalGeo.dispose();portalMat.dispose();portalSecondary.dispose();glassMat.dispose();sideGlass.dispose();ceilingGlass.dispose();},
  };
}
