// Buyers with a story: who they are, what they say, and the news that comes back after the sale. Plain data, read by the Trading Post in index.html. Classic script: loads after js/data/car-profiles.js; see docs/MODULARISATION.md.
// pays scales a normal offer. {car} is the car's name. IDs are saved with offers, so never rename or reuse one.
// for (all optional, all must match): cats, ids, minPrice/maxPrice (new price in CARS), minDisp, drive, maxModSpend, minWins, kind ('pit' = seen at the track).
const BUYER_STORIES=[
  {id:'influencer',buyer:'Car channel host',pays:1.05,line:"It'd star in a twelve-part build series.",news:"Episode one of the {car} build is up. It's bright pink now."},
  {id:'collector',buyer:'Private collector',pays:1.12,line:'Nine years looking for one this original.',news:"The {car} sits under a cover in a heated shed. It hasn't turned a wheel since.",for:{ids:['vlturbo','toranaslr5000','chargere49','xyfalcongt','audirs4b7','m3','r34gtt','evo8'],maxModSpend:2000}},
  {id:'film',buyer:'Film company',pays:1.15,line:"It's for a car chase. It gets blown to pieces in the finale.",news:'The {car} got one take. They found the bonnet two paddocks over.'},
  {id:'first_car',buyer:'Kid with a learner log book',pays:.88,line:"Two years of savings. It'd be a first car.",news:"The {car} gets washed every Sunday. There's a photo to prove it.",for:{maxPrice:12000}},
  {id:'project',buyer:'Dad and daughter',pays:.92,line:'They want something to work on together.',news:'She did the brakes on the {car} herself. He just held the torch.',for:{maxPrice:20000}},
  {id:'wedding',buyer:'Married couple',pays:1,line:'They left their wedding in one just like it.',news:'A postcard from Apollo Bay. The {car} did the whole Great Ocean Road.',for:{cats:['Australian Cars','Australian Classics']}},
  {id:'burnout',buyer:'Burnout crew',pays:1.03,line:"They'll use up the tyres first, then the rest of it.",news:'The {car} won the burnout comp. It went home on a trailer.',for:{minDisp:4.7,drive:'RWD'}},
  {id:'farmer',buyer:'Farmer near Echuca',pays:.9,line:'The kids need a paddock basher.',news:'The {car} has been in the dam. Twice.',for:{maxPrice:9000}},
  {id:'beaten',buyer:'Racer from the other lane',pays:1.05,line:'Sick of looking at your tail-lights.',news:'They rang to ask how you launch the {car}.',for:{minWins:1,kind:'pit'}}
];
// Share of offers that come from one of these buyers, and how many days later their news arrives.
const BUYER_STORY_SHARE=.33;
const BUYER_NEWS_DAYS=[4,10];
