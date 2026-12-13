import { TOKYO_CROSSING, TOKYO_TOWER } from './tokyo-layout.ts';
import { COSMIC_DETAIL_GATE_MOUNT } from './cosmic-flight-gate-layout.ts';

// One scenery system for five distinct destinations. Locations are authored as
// race-distance + roadside offsets; meshes follow the *real* 3D driving path.
export const WORLD_THEMES = {
  taipei: {
    top:'#405970',horizon:'#91a4a4',fog:'#74868b',rock:'#657e83',road:'#373e41',ground:'#536374',rail:'#929f9a',sun:'#c3c9c5',warmth:.08,
    buildings:'#ad6e59',accent:'#f3c47b',prop:'city',landmarks:[
      {kind:'office',at:1600,side:-1,offset:128,scale:1.7,yaw:-1.1,plaza:750,radius:55},
      {kind:'gate',at:2070,side:1,offset:71,scale:1.12,plaza:160,radius:23,shelterOnly:true},
      {kind:'temple',at:5150,side:-1,offset:75,scale:1.25,plaza:240,radius:20,shelterOnly:true},
    ],
  },
  tokyo: {
    top:'#1c315c',horizon:'#4b6895',fog:'#405473',rock:'#29364a',road:'#202b3b',ground:'#2a3649',rail:'#838a98',sun:'#a7b8d2',warmth:0,
    buildings:'#29305c',accent:'#ff49bd',prop:'neon',landmarks:[
      {kind:'crossing',at:TOKYO_CROSSING,side:-1,offset:68,scale:1.2},
      {kind:'tower',at:TOKYO_TOWER.at,side:-1,offset:TOKYO_TOWER.offset,scale:1.25,plaza:580,radius:36},
      {kind:'railway',at:5180,side:-1,offset:78,scale:1.05},
    ],
  },
  alpine: {
    top:'#4c6876',horizon:'#95aca6',fog:'#74877f',rock:'#53665a',road:'#414640',ground:'#547367',rail:'#a7b0a3',sun:'#a1acaa',warmth:0,
    buildings:'#526c65',accent:'#f9dba2',prop:'mountain',landmarks:[
      {kind:'tunnel',at:1760,side:1,offset:80,scale:1.3},
      {kind:'railway',at:3290,side:-1,offset:110,scale:1.25},
      {kind:'mountain',at:6060,side:-1,offset:145,scale:1.4,plaza:560},
    ],
  },
  coastal: {
    top:'#577b90',horizon:'#a6b7b1',fog:'#899ea6',rock:'#697785',road:'#454b49',ground:'#557985',rail:'#9eaca3',sun:'#c2ccc7',warmth:0,
    buildings:'#d6b99b',accent:'#ffeeaa',prop:'coast',landmarks:[
      {kind:'lighthouse',at:1630,side:-1,offset:100,scale:1.35,plaza:400},
      {kind:'bridge',at:3160,side:-1,offset:130,scale:1.2},
      {kind:'arch',at:5060,side:1,offset:125,scale:1.6},
    ],
  },
  cosmic: {
    top:'#10182b',horizon:'#34374e',fog:'#212c47',rock:'#293148',road:'#22293c',ground:'#212941',rail:'#55798c',sun:'#778da1',warmth:0,
    buildings:'#263371',accent:'#ad73ff',prop:'space',landmarks:[
      {kind:'planet',at:1610,side:1,offset:290,scale:2.1},
      {kind:'cosmic-gate',at:4100,side:-1,offset:96,scale:1.5,plaza:420,
        detailedMount:COSMIC_DETAIL_GATE_MOUNT},
      {kind:'planet',at:6740,side:-1,offset:310,scale:1.9},
    ],
  },
};
