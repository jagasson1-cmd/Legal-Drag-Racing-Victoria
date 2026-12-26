// The cars waiting at Avalon. Kept out of CARS on purpose, so none of them can be for sale, turn up at an ordinary event or be owned.
// look: shape (js/data/car-profiles.js) and colour. ratios: gearbox, final drive last; tyre: driven tyre diameter in inches. Sources and estimates: docs/CAR_SPECS.md. IDs are saved with visits: never rename one.
// AVALON_FIELD: one from each group, slowest first, then the Jaguar. The HSV and the Jaguar are level on paper.
const AVALON_CARS=[
  {id:'av_delorean',look:['wedge','#a9b0b5'],name:'DeLorean DMC-12',power:130,torque:207,weight:1233,drive:'RWD',aero:.34,red:6200,peak:5500,band:[2600,6000],asp:'NA',baseGrip:.84,disp:2.8,cylinders:6,tyre:26.1,ratios:[3.364,2.059,1.381,1.057,.821,3.44]},
  {id:'av_esprit',look:['wedge','#d9c23a'],name:'Lotus Esprit S1',power:160,torque:190,weight:1006,drive:'RWD',aero:.34,red:7000,peak:6200,band:[4000,6900],asp:'NA',baseGrip:.87,disp:2,cylinders:4,tyre:25.3,ratios:[2.92,1.94,1.32,.97,.76,4.375]},
  {id:'av_walkinshaw',look:['sedan','#aeb6c2'],name:'Holden VL SS Group A SV',power:241,torque:380,weight:1415,drive:'RWD',aero:.32,red:5800,peak:5200,band:[3000,5700],asp:'NA',baseGrip:.86,disp:5,cylinders:8,tyre:24.9,ratios:[2.95,1.94,1.34,1,.73,3.08]},
  {id:'av_930',look:['fastback','#b5352c'],name:'Porsche 911 Turbo 3.0',power:256,torque:329,weight:1195,drive:'RWD',aero:.39,red:6800,peak:5500,band:[3500,6500],asp:'turbo',baseGrip:.9,disp:3,cylinders:6,tyre:25.2,ratios:[2.25,1.304,.893,.656,4.222]},
  {id:'av_nsx',look:['midengine','#c23a30'],name:'Honda NSX',power:270,torque:285,weight:1365,drive:'RWD',aero:.32,red:8000,peak:7100,band:[4800,7900],asp:'NA',baseGrip:.9,disp:3,cylinders:6,tyre:24.9,ratios:[3.071,1.727,1.23,.967,.771,4.062]},
  {id:'av_countach',look:['wedge','#e8e6df'],name:'Lamborghini Countach LP500 S',power:370,torque:410,weight:1480,drive:'RWD',aero:.42,red:7500,peak:7000,band:[4200,7400],asp:'NA',baseGrip:.94,disp:4.8,cylinders:12,tyre:24.5,ratios:[2.256,1.769,1.31,.99,.775,4.091]},
  {id:'av_959',look:['fastback','#c9ced2'],name:'Porsche 959',power:444,torque:500,weight:1450,drive:'AWD',aero:.31,red:7600,peak:6500,band:[4000,7300],asp:'turbo',baseGrip:.98,disp:2.8,cylinders:6,tyre:26,ratios:[3.5,2.06,1.41,1.04,.81,.64,4.125]},
  {id:'av_w1',look:['sedan','#3b4650'],name:'HSV GTSR W1',power:636,torque:815,weight:1850,drive:'RWD',aero:.36,red:6600,peak:6500,band:[2500,6550],asp:'supercharged',baseGrip:.96,disp:6.2,cylinders:8,tyre:27,ratios:[2.29,1.61,1.21,1,.82,.68,3.73]},
  {id:'av_xj220',look:['midengine','#8b9bb0'],name:'Jaguar XJ220',power:542,torque:644,weight:1470,drive:'RWD',aero:.36,red:7200,peak:7000,band:[3500,7100],asp:'turbo',baseGrip:.95,disp:3.5,cylinders:6,tyre:27.5,ratios:[3,1.95,1.42,1.09,.85,2.88]}
];
const AVALON_FIELD=[['av_delorean','av_esprit'],['av_walkinshaw','av_930'],['av_nsx','av_countach'],['av_959','av_w1'],['av_xj220']];
for(const c of AVALON_CARS)c.manualMax=c.ratios.slice(0,-1).map(x=>Math.round(c.red*c.tyre*.0254*Math.PI*.06/(x*c.ratios[c.ratios.length-1])));
