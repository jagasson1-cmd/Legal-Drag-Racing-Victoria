// A basic check for rude and hateful nicknames. Classic script: loads before nickname.js and the inline game script.
// The words are stored shifted (ROT13) so they don't sit in the open here. RUDE_PART is found anywhere in a word, RUDE_WORD only as a whole word, so ordinary names and cars that happen to contain one get through.
// It is a sieve, not a wall: it catches the obvious. Names already online are checked again wherever other drivers' names are shown.
const RUDE_PART='shpx phag avttre avttn snttbg ovgpu juber fyhg nefrubyr nffubyr qvpxurnq jnaxre pbpxfhpx uvgyre zbgureshpx cnrqbcuvy crqbcuvy',RUDE_WORD='shx spx snt sntf fuvg fuvgf fuvggl fuvgurnq ohyyfuvg gjng gjngf nff nffrf nefr nefrf pbpx pbpxf qvpx qvpxf phz phzf phzzvat wvmm gvgf gvggvrf cravf intvan chffl cbea cbeab encr encre encvfg encrf anmv anmvf ergneq ergneqf ergneqrq cnrqb crqb crqbf cbbs cbbsf cbbsgre qlxr genaal fcnfgvp pbba pbbaf nob nobf obbat obbatf jbt jbtf puvax puvaxf tbbx tbbxf xvxr xvxrf cnxv cnxvf fcvp fcvpf xxx xlf';
const RUDE_FINE=[/scunthorpe/g,/\bdick johnson\b/g];
const rudeOpen=s=>s.replace(/[a-z]/g,c=>String.fromCharCode((c.charCodeAt(0)-84)%26+97));
// Stretched letters still match (a doubled letter needs at least two).
const rudePattern=w=>w.replace(/([a-z])\1/g,'$1{2,}').replace(/([a-z])(?!\{)/g,'$1+');
const rudeAnywhere=new RegExp(rudeOpen(RUDE_PART).split(' ').map(rudePattern).join('|')),rudeWhole=new RegExp('^(?:'+rudeOpen(RUDE_WORD).split(' ').map(rudePattern).join('|')+')$');
function nameRude(name){let text=String(name||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();for(const fine of RUDE_FINE)text=text.replace(fine,' ');
  text=text.replace(/@/g,'a').replace(/\$/g,'s').replace(/([a-z])!(?=[a-z])/g,'$1i');
  // Letters spelled out one at a time are joined up again.
  let words=text.replace(/(^|[^a-z0-9])([a-z0-9](?:[^a-z0-9]+[a-z0-9](?![a-z0-9]))+)/g,(m,before,run)=>before+run.replace(/[^a-z0-9]/g,'')).split(/[^a-z0-9]+/).filter(Boolean);
  let digits=w=>w.replace(/0/g,'o').replace(/1/g,'i').replace(/3/g,'e').replace(/4/g,'a').replace(/5/g,'s').replace(/7/g,'t');
  return words.some(w=>rudeAnywhere.test(w)||/[a-z]/.test(w)&&rudeAnywhere.test(digits(w))||rudeWhole.test(w.replace(/^\d+|\d+$/g,'')))}
// How another driver's name is shown: a rude one becomes the kind of name everyone starts with.
function nameShown(name,id){return nameRude(name)?'Driver '+String(id||'').replace(/[^0-9a-f]/gi,'').slice(0,4).toUpperCase():name}
function namesClean(list){return list.map(x=>x&&x.driver?{...x,driver:nameShown(x.driver,x.driver_id||x.rival_id||x.id)}:x)}
