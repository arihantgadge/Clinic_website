// The nine pictures of the braces care page, one for each tip. The three on the home page are short films as well.
// Everything stands on a soft coloured ground and is seen whole, so nothing is cut off at the edge.
import { ARCH } from './top.js';

const THINGS = `
uniform float uTime;
#define GROUND 43.
#define CARROT 44.
#define CORE 45.
#define SEED 46.
#define WRAP 47.
#define CORAL 48.
#define CREAM 49.
#define BALL 50.
#define STITCH 51.
#define BAT 52.
#define NUT 53.
#define HONEY 54.
#define CANDY 55.
#define PLASTER 56.
#define GLUE 57.
#define ROSE 58.
float slow(float a,float b){ return smoothstep(a,b,uTime); }
vec2 ground(vec3 p,float low){ return vec2(smin(p.y+low,p.z+5.4,3.)*.95,GROUND); }
`;

// One clear lamp high on the right and much soft light from everywhere, so that the shadows stay friendly.
const LIGHT = `
vec4 back(vec2 at){ return vec4(.5,.8,.77,1.); }
vec3 env(vec3 d){
  vec3 wall=mix(vec3(.74,.95,.93),vec3(1.,.90,.83),smoothstep(-.7,.9,d.x)); vec3 c=mix(wall*.30,wall*.80,smoothstep(-.4,.9,d.y));
  c+=vec3(1.,.97,.92)*19.*panel(d,normalize(vec3(.60,.84,.56)),vec3(0.,0.,1.),vec2(.22,.19),.05); c+=vec3(.80,1.,.97)*2.2*panel(d,normalize(vec3(-.95,.25,.20)),vec3(0.,1.,0.),vec2(.18,.80),.08); return c;
}
`;

// Five teeth of the upper jaw with brackets, as a piece of their own. Tooth 0 is the one in the middle.
const PIECE = `
const float W=.63;
vec3 sizeOf(int i){ int n=abs(i); return n==0?vec3(.313,.575,.25):n==1?vec3(.309,.555,.25):vec3(.304,.535,.24); }
vec3 spot(int i){ float x=float(i)*W; return vec3(x,.06-sizeOf(i).y*.92,-.055*x*x); }
vec3 into(vec3 p,int i){ p-=spot(i); p.xz*=rot(-.10*float(i)*W); return p; }
vec3 hook(int i){ return spot(i)+vec3(0.,-.04,.375); }
int toothAt(float x){ return int(clamp(floor(x/W+.5),-2.,2.)); }
float gumOf(vec3 p){ p.z+=.055*p.x*p.x; return gumRow(p-vec3(0.,.02,-.03),W,1.70,-.13,.50,.34)*.86; }
`;

const paint = (left, right, more = '') => `void paint(float m,vec3 p,inout Mat k){
  if(m==GROUND) k=Mat(mix(vec3(${left}),vec3(${right}),smoothstep(-3.4,3.8,p.x+.5*p.z)),1.,0.,.0,.5,vec3(0.));
  if(m==CARROT) k=Mat(vec3(.95,.27,.03),1.,0.,.045,.16,vec3(0.));
  if(m==CORE) k=Mat(vec3(.98,.46,.10),1.,0.,.045,.20,vec3(0.));
  if(m==SEED) k=Mat(vec3(.10,.035,.02),1.,0.,.05,.10,vec3(0.));
  if(m==CORAL) k=Mat(vec3(.93,.16,.10),1.,0.,.07,.07,vec3(0.));
  if(m==CREAM) k=Mat(vec3(.98,.74,.30),1.,0.,.04,.20,vec3(0.));
  if(m==BALL) k=Mat(vec3(.62,.022,.020),1.,0.,.055,.12,vec3(0.));
  if(m==STITCH) k=Mat(vec3(.95,.90,.80),1.,0.,.03,.3,vec3(0.));
  if(m==BAT) k=Mat(vec3(.90,.66,.38)*(.94+.06*sin(p.x*38.+sin(p.y*3.)*2.)),1.,0.,.04,.2,vec3(0.));
  if(m==NUT) k=Mat(vec3(.93,.66,.36),1.,0.,.045,.16,vec3(0.));
  if(m==HONEY) k=Mat(vec3(.74,.27,.035),1.,0.,.07,.05,vec3(0.));
  if(m==PLASTER) k=Mat(vec3(.96,.56,.36),1.,0.,.03,.3,vec3(0.));
  if(m==GLUE) k=Mat(vec3(.90,.72,.46),1.,0.,.04,.3,vec3(0.));
  if(m==ROSE) k=Mat(vec3(.96,.36,.36),1.,0.,.07,.05,vec3(0.));
  ${more}
}`;
const MINT = '.20,.60,.58';
const FOAMY = '.46,.80,.76';
const PEACHY = '1.,.55,.40';
const SAND = '.98,.76,.62';

const scene = (map, ground, more = {}) => ({
  width: 1440, height: 900, passes: 60, clean: true, out: [[960, 600, 0.84], [480, 300, 0.84]], room: LIGHT, steps: 320,
  from: [0, 2.2, 11], to: [0, 0, 0], lens: 0.158, focus: 10.9, open: 0.035, map: `${THINGS}${map}`, paint: paint(...ground), ...more,
});
const film = (seconds, still, map, ground, { width = 800, height = 500, passes = 26, ...more } = {}) => scene(map, ground, { film: { seconds, still, passes, size: { width, height, passes } }, ...more });

export const CARE = {
  // A brush leans over the brackets and goes to and fro. Foam comes up where it touches.
  'care-brush': film(2.4, 0.3, `${ARCH}
const float K=1.62;
vec3 hook(int i){ return vec3(midOf(i),.175,DEEP[side_(i)]+.082); }
vec2 jawWithBraces(vec3 p){
  float far=length(max(vec2(length(p.xz)-1.95,abs(p.y-.12)-.62),0.)); if(far>.12) return vec2(far,GUM);
  vec3 t=p; t.xz*=rot(.42); t/=K; vec3 b=bend(t,.80,.20); int at=toothAt(b.x); vec2 r=vec2(archGum(b,at),GUM); float wire=1e3;
  for(int j=uZero;j<3;j++){ int i=at+j-1; if(i<-7||i>6) continue; int n=side_(i); vec3 q=b-vec3(midOf(i),0.,0.); r=U(r,vec2(archTooth(q,n),ENAMEL)); if(n>5) continue;
    r=U(r,bracket(q-vec3(0.,.175,DEEP[n]-.004),n<5?.46:.54,STEEL,GOLD)); if(j<2&&i<5) wire=min(wire,cap(b,hook(i),hook(i+1),.015)); }
  r=U(r,vec2(wire*.6,CHROME)); r.x*=K; return r;
}
vec2 map(vec3 p){
  vec2 r=ground(p,1.02); r=U(r,jawWithBraces(p-vec3(-.55,-.44,-.35)));
  float go=.11*sin(uTime*2.*PI/.6); vec3 at=vec3(-.46,-.06,1.08);
  vec3 q=p-at; q.xz*=rot(.22); q.xy*=rot(-.24); q.yz*=rot(.42); q.x-=go; q/=.98;
  r=U(r,brush(vec3(1.42-q.x,.40-q.y,q.z))*vec2(.98,1.));
  float f=1e3; for(int i=uZero;i<7;i++){ float n=float(i); vec3 c=at+vec3(-.50+.150*n+.5*go*sin(n*2.),-.05+.05*sin(n*2.4),.04+.05*cos(n*1.7)); float s=.052+.022*sin(n*1.9)+.012*sin(uTime*2.*PI/.6+n*1.3); f=smin(f,length(p-c)-s,.035); }
  r=U(r,vec2(f,FOAM));
  float b=1e3; for(int i=uZero;i<4;i++){ float n=float(i),u=fract(uTime/2.4+n*.27); vec3 c=at+vec3(-.55+.34*n+.05*sin(u*9.+n),.35+.95*u,.25); float s=(.055+.018*n)*smoothstep(0.,.12,u)*smoothstep(1.,.90,u); if(s>.004) b=min(b,abs(length(p-c)-s)-.0035); }
  return U(r,vec2(b*.9,CLEAR));
}`, [MINT, FOAMY], { from: [0.12, 2.2, 11], to: [0.12, 0.04, 0], lens: 0.168 }),

  // A small brush goes up between the wire and the teeth.
  'care-under': scene(`${PIECE}
vec2 map(vec3 w){
  vec2 r=vec2((w.z+3.)*.95,GROUND); vec3 p=w-vec3(-.12,.62,0.); p.xz*=rot(.36); p/=1.22; int at=toothAt(p.x); vec2 o=vec2(gumOf(p),GUM);
  for(int j=uZero;j<3;j++){ int i=at+j-1; if(i<-2||i>2) continue; vec3 q=into(p,i); o=U(o,vec2(front(q,sizeOf(i)),ENAMEL)); o=U(o,bracket(q-vec3(0.,-.04,sizeOf(i).z*.93),.80,STEEL,GOLD)); if(j<2&&i<2) o=U(o,vec2(cap(p,hook(i),hook(i+1),.026),CHROME)); }
  o=U(o,vec2(min(cap(p,hook(-2),hook(-2)+vec3(-.26,0.,-.07),.026),cap(p,hook(2),hook(2)+vec3(.26,0.,-.07),.026)),CHROME));
  // The brush: fine bristles round a wire, then its handle.
  vec3 a=vec3(.300,-.12,.17),z=vec3(.62,-1.92,.88),d=normalize(z-a); float t=dot(p-a,d); vec3 side=p-a-d*t; float l=length(side); vec3 u=normalize(cross(d,vec3(0.,0.,1.)))
  ,v=cross(d,u); float turn=atan(dot(side,v),dot(side,u)); float thick=mix(.060,.128,smoothstep(0.,.52,t)); float hair=thick*(.76+.24*cos(turn*9.+t*70.)*cos(t*88.-turn*2.));
  o=U(o,vec2(max(l-hair,abs(t-.30)-.31)*.5,GOLD)); o=U(o,vec2(cap(p,a-d*.03,a+d*.80,.014),CHROME));
  o=U(o,vec2(cone(p,a+d*.76,a+d*.92,.040,.085)*.9,WHITE)); o=U(o,vec2(smin(cap(p,a+d*.98,a+d*1.62,.098),cap(p,a+d*1.62,a+d*1.80,.085),.05),TEAL));
  float ribs=1e3; for(int i=uZero;i<4;i++) ribs=min(ribs,max(length(side)-.108,abs(t-1.16-.085*float(i))-.017)); o=U(o,vec2(ribs,MINT));
  o.x*=1.22; return U(r,o);
}`, [PEACHY, SAND], { from: [0, 1.0, 11], to: [0, -0.02, 0], lens: 0.165 }),

  // The apple falls open into slices. Beside it lie rounds of carrot.
  'care-food': film(3.6, 2, `
float apart,lean;
float whole(vec3 p){ p.xz*=1.+.17*smoothstep(.35,-.60,p.y); vec2 q=vec2(length(p.xz),p.y*.86); return (length(vec2(q.x-.215,q.y))-.455)*.92; }
vec2 slices(vec3 p){
  float far=length(max(vec2(length(p.xz)-1.50,abs(p.y-.12)-.80),0.)); if(far>.12) return vec2(far,APPLE);
  p/=1.08; float n=floor(atan(p.z,p.x)/(PI/3.)+.5)*(PI/3.); vec3 q=p; q.xz*=rot(-n); q.x-=apart; q.y+=.46; q.xy*=rot(lean); q.y-=.46;
  float skin=whole(q),cut=abs(q.z)*.866-q.x*.5,heart=.10-length(q.xz); cut=max(cut,heart); float d=smax(skin,cut,.025); vec2 r=vec2(d*.72,cut>skin-.004?FLESH:APPLE);
  vec3 s=vec3(q.x-.235,q.y+.02,abs(q.z)-.130); r=U(r,vec2(ell(s,vec3(.036,.066,.020))*.8,SEED));
  r=U(r,vec2(smax(whole(p),length(p.xz)-.092,.02),FLESH)); r=U(r,vec2(cap(p,vec3(0.,.36,0.),vec3(.06,.70,.02),.026),DENTIN)); vec3 l=p-vec3(.22,.66,.03); l.xy*=rot(-1.15); l.xz*=rot(.5); r=U(r,vec2(leaf(l/.28)*.28,LEAF));
  r.x*=1.08; return r;
}
vec2 coin(vec3 p,float r_){ vec2 r=vec2(cyl(p,.050,r_,.022),CARROT); return U(r,vec2(cyl(p,.053,r_*.52,.01),CORE)); }
vec2 map(vec3 p){
  vec2 r=ground(p,.80); r=U(r,vec2(cyl(p-vec3(0.,-.745,.05),.055,2.05,.05),WHITE)); r=U(r,vec2(abs(length(p.xz-vec2(0.,.05))-1.98)>.2?1e3:length(vec2(length(p.xz-vec2(0.,.05))-1.97,p.y+.68))-.045,WHITE));
  r=U(r,slices(p-vec3(-.42,-.17,-.12)));
  // Rounds of carrot, each on the one behind it, and what is left of the carrot.
  for(int i=uZero;i<5;i++){ float n=float(i); vec3 q=p-vec3(1.20+.10*n-.055*n*n,-.62+.045*min(n,1.),-.20+.255*n); q.xz*=rot(.12*n-.1); q.yz*=rot(-.36*min(n,1.)); r=U(r,coin(q,.215+.008*n)); }
  vec3 c=p-vec3(.86,-.45,-.92); c.xz*=rot(-.34); r=U(r,vec2(smax(rcone(c,vec3(-.10,0.,0.),vec3(.62,.03,0.),.190,.235),-c.x-.02,.02),CARROT)); r=U(r,vec2(cyl((c-vec3(-.015,0.,0.)).yxz,.012,.100,.01),CORE));
  for(int i=uZero;i<4;i++){ float n=float(i); vec3 l=c-vec3(.78,.06,0.); l.xy*=rot(1.05+.22*n); l.yz*=rot(-.5+.34*n); r=U(r,vec2(leaf((l-vec3(0.,.26,0.))/.30)*.30,LEAF)); }
  return r;
}`, [PEACHY, SAND], { from: [0, 4.4, 10.2], to: [0.05, -0.16, 0], lens: 0.152, focus: 10.9, ready: 'void ready(){ float o=slow(.4,1.35)-slow(2.75,3.5); apart=.30*o; lean=.42*o; }' }),

  // Toffee inside a sign that says no, with a piece of chikki and a lollipop.
  'care-sticky': scene(`
vec3 lolly(vec3 p){ p-=vec3(1.72,.10,-.15); p.xy*=rot(-.20); p.xz*=rot(.30); return p; }
vec2 toffee(vec3 p){
  float body=box(p,vec3(.30,.185,.17),.13); vec2 r=vec2(body,WRAP); vec3 q=vec3(abs(p.x),p.yz); float a=atan(q.z,q.y); float w=mix(.045,.215,smoothstep(.29,.60,q.x)); float fan=length(q.yz)-w*(.86+.14*cos(a*9.));
  r=U(r,vec2(smax(max(fan,q.x-.58),.27-q.x,.02)*.55,WRAP)); return r;
}
vec2 map(vec3 p){
  vec2 r=ground(p,.98);
  vec3 q=p-vec3(-.02,.10,.10); q.xz*=rot(.16); float ring=length(vec2(length(q.xy)-.86,q.z))-.105; vec3 b=q; b.xy*=rot(-.785); ring=smin(ring,cap(b,vec3(-.84,0.,.10),vec3(.84,0.,.10),.082),.05); r=U(r,vec2(ring,CORAL));
  vec3 t=q-vec3(0.,0.,-.20); t.xy*=rot(.52); r=U(r,toffee(t/1.30)*vec2(1.30,1.));
  // Chikki: nuts in hard sugar.
  vec3 c=p-vec3(-1.62,-.62,.35); c.xz*=rot(.46); c.yz*=rot(-.62); vec2 s=vec2(box(c,vec3(.56,.100,.42),.05),HONEY); vec2 g=clamp(floor(c.xz/.205+.5),vec2(-2.,-1.),vec2(2.,1.)); vec2 e=c.xz-g*.205-.028*vec2(sin(g.x*5.1+g.y*3.),cos(g.x*3.7-g.y*4.3)); float w=sin(g.x*7.+g.y*11.)*2.; e*=rot(w);
  s=U(s,vec2(ell(vec3(e.x,c.y-.085,e.y),vec3(.098,.070,.062))*.9,NUT)); r=U(r,s*vec2(.95,1.));
  vec3 l=lolly(p); r=U(r,vec2(cyl(l.xzy,.105,.52,.09),CANDY)); r=U(r,vec2(cap(l,vec3(0.,-.40,0.),vec3(0.,-1.35,0.),.040),WHITE)); return r;
}`, [SAND, PEACHY, `if(m==CANDY){ vec3 l=lolly(p); float a=atan(l.y,l.x)/(2.*PI),s=fract(length(l.xy)/.21-a); k=Mat(mix(vec3(.96,.30,.32),vec3(.97,.93,.90),smoothstep(.44,.52,s)*smoothstep(1.,.92,s)),1.,0.,.07,.05,vec3(0.)); }
  if(m==WRAP){ vec3 q=p-vec3(-.02,.10,.10); q.xz*=rot(.16); q-=vec3(0.,0.,-.20); q.xy*=rot(.52); float s=abs(fract(q.x/.20)-.5); k=Mat(mix(vec3(.02,.42,.40),vec3(.86,.95,.93),smoothstep(.26,.30,s)),1.,0.,.07,.08,vec3(0.)); }`]),

  // A tooth with a plaster beside a bowl of something soft.
  'care-sore': scene(`
vec2 map(vec3 p){
  vec2 r=ground(p,.98);
  vec3 b=p-vec3(.72,-.10,.10); const vec3 R=vec3(1.18,.86,1.18); float shell=smax(abs(ell(b,R))-.045,b.y-.02,.04); r=U(r,vec2(shell*.9,TEAL)); r=U(r,vec2(cyl(b-vec3(0.,-.82,0.),.07,.50,.03),TEAL)); r=U(r,vec2(length(vec2(length(b.xz)-1.17,b.y-.01))-.050,WHITE));
  float d=length(b.xz),a=atan(b.z,b.x); float swirl=.060*(1.-smoothstep(.2,1.1,d))+.040*cos(a-d*9.)*smoothstep(1.05,.70,d)*smoothstep(.0,.25,d); r=U(r,vec2(max(ell(b,R-.05),b.y+.13-swirl)*.7,CREAM));
  for(int i=uZero;i<3;i++){ float n=float(i); vec3 q=b-vec3(-.42+.27*n,.005+.02*n,.50-.14*n*n+.05*n); q.xy*=rot(.12-.12*n); q.yz*=rot(-.34); r=U(r,vec2(cyl(q,.045,.185,.035),IVORY)); r=U(r,vec2(cyl(q,.049,.060,.02),CORE)); }
  vec3 l=b-vec3(.12,.14,.02); l.yz*=rot(-1.15); l.xy*=rot(.5); r=U(r,vec2(leaf(l/.26)*.26,LEAF));
  vec3 s=b-vec3(.44,.02,-.14); s.xy*=rot(-.60); s.xz*=rot(.42); r=U(r,vec2(cone(s,vec3(0.),vec3(1.46,.02,0.),.036,.058),CHROME)); r=U(r,vec2(ell(s-vec3(-.16,-.02,0.),vec3(.24,.06,.17)),CHROME));
  vec3 t=p-vec3(-1.52,-.16,.10); t.xz*=rot(.30); t.xy*=rot(.10); r=U(r,vec2(tooth(t/.86)*.86,ENAMEL));
  vec3 u=t-vec3(-.02,.26,0.); u.xy*=rot(.66); float skin=tooth(t/.86)*.86; vec2 at=u.xy; float strip=box2(at,vec2(.40,.125),.12); r=U(r,vec2(smax(max(abs(skin-.016)-.016,-t.z),strip,.015)*.7,PLASTER)); r=U(r,vec2(smax(max(abs(skin-.030)-.012,-t.z),box2(at,vec2(.115,.095),.03),.012)*.7,WHITE)); return r;
}`, [MINT, FOAMY], { from: [0, 3.6, 10.6], to: [0.02, -0.12, 0] }),

  // One bracket has come off its tooth and hangs on the wire.
  'care-loose': film(3, 0.75, `${PIECE}
float tip,turn_;
vec2 map(vec3 w){
  vec2 r=vec2((w.z+3.)*.95,GROUND); vec3 p=w-vec3(0.,.52,0.); p.xz*=rot(.20); p/=1.30; int at=toothAt(p.x); vec2 o=vec2(gumOf(p),GUM);
  for(int j=uZero;j<3;j++){ int i=at+j-1; if(i<-2||i>2) continue; vec3 q=into(p,i); o=U(o,vec2(front(q,sizeOf(i)),ENAMEL)); if(i!=0) o=U(o,bracket(q-vec3(0.,-.04,sizeOf(i).z*.93),.80,STEEL,GOLD));
    if(j<2&&i<2){ vec3 a=hook(i),b=hook(i+1); if(i==-1) b+=vec3(0.,-.10,.13); if(i==0) a+=vec3(0.,-.10,.13); o=U(o,vec2(cap(p,a,b,.026),CHROME)); } }
  o=U(o,vec2(min(cap(p,hook(-2),hook(-2)+vec3(-.26,0.,-.07),.026),cap(p,hook(2),hook(2)+vec3(.26,0.,-.07),.026)),CHROME));
  // Where it sat, a little of the glue is left.
  vec3 q=into(p,0); float skin=front(q,sizeOf(0)); o=U(o,vec2(smax(abs(skin-.004)-.006,max(box2(q.xy-vec2(0.,-.04),vec2(.135,.120),.05),-q.z),.01),GLUE));
  vec3 b=p-hook(0)-vec3(0.,-.10,.13); b.yz*=rot(tip); b.xy*=rot(turn_); b.xz*=rot(.18); o=U(o,bracket((b+vec3(0.,0.,.155))/1.06,.80,STEEL,CORAL)*vec2(1.06,1.));
  o.x*=1.30; return U(r,o);
}`, ['.13,.47,.50', '.38,.72,.74'], { width: 640, height: 400, passes: 20, from: [0, 0.5, 11], to: [0, 0, 0], ready: 'void ready(){ float a=uTime*2.*PI/3.; tip=-.62+.26*sin(a); turn_=-.42+.16*sin(a+1.1); }' }),

  // The day of the next visit is marked.
  'care-visits': scene(`
vec2 map(vec3 p){
  vec2 r=ground(p,1.06); vec3 q=p-vec3(-.42,-.02,-.10); q.xz*=rot(-.20); q.yz*=rot(-.13);
  r=U(r,vec2(box(q,vec3(1.30,1.02,.075),.075),WHITE)); r=U(r,vec2(box(q-vec3(0.,-.03,-.10),vec3(1.26,.98,.05),.05),MINT)); r=U(r,vec2(smax(box(q-vec3(0.,0.,.012),vec3(1.30,1.02,.080),.075),.62-q.y,.02),TEAL));
  vec3 k=vec3(abs(q.x)-.62,q.y-1.02,q.z-.02); r=U(r,vec2(length(vec2(length(k.yz)-.150,k.x))-.034,CHROME)); r=U(r,vec2(length(vec3(abs(q.x)-.62,q.y-.86,q.z-.082))-.055,SHADOW));
  vec2 c=vec2(.345,.330); vec2 g=clamp(floor(q.xy/c-vec2(0.,.0)+vec2(.5,.75)),vec2(-3.,-2.),vec2(3.,1.)); vec2 e=q.xy-vec2(g.x,g.y-.25)*c; bool day=g==vec2(1.,-1.); bool empty_=g==vec2(-3.,1.)||g==vec2(-2.,1.)||g==vec2(3.,-2.);
  if(!day) r=U(r,vec2(box(vec3(e,q.z-.078),vec3(.118,.108,.022),.02),empty_?FOAM:MINT));
  vec2 m=q.xy-vec2(1.,-1.25)*c; r=U(r,vec2(box(vec3(m,q.z-.13),vec3(.205,.195,.075),.055),CORAL)); vec3 n=vec3(m,q.z-.215); r=U(r,vec2(min(cap(n,vec3(-.095,-.005,0.),vec3(-.028,-.075,0.),.026),cap(n,vec3(-.028,-.075,0.),vec3(.100,.080,0.),.026)),WHITE));
  vec3 t=p-vec3(1.72,-.30,.42); t.xz*=rot(-.24); r=U(r,vec2(tooth(t/.80)*.80,ENAMEL)); r=U(r,bracket(t-vec3(0.,.12,.425),.98,STEEL,GOLD)); vec3 w=t-vec3(0.,.12,.425+.155); r=U(r,vec2(max(length(vec2(w.y,w.z+.35*w.x*w.x))-.026,abs(w.x)-.60),CHROME)); return r;
}`, [FOAMY, MINT], { from: [0, 1.6, 11] }),

  // A guard for the teeth, a ball and a bat.
  'care-sport': scene(`
vec2 map(vec3 p){
  vec2 r=ground(p,.98);
  // The bat lies behind.
  vec3 b=p-vec3(.30,-.52,-1.05); b.xz*=rot(.20); b.xy*=rot(-.09); b.yz*=rot(-.95); float blade=box(b-vec3(-.55,0.,0.),vec3(1.62,.40,.10),.07); blade=smin(blade,box(b-vec3(-.55,0.,.09),vec3(1.50,.05,.05),.05),.20); r=U(r,vec2(blade*.9,BAT)); r=U(r,vec2(cap(b,vec3(1.0,0.,0.),vec3(2.02,0.,0.),.095),TEAL));
  float rings=1e3; for(int i=uZero;i<5;i++) rings=min(rings,length(vec2(b.x-1.22-.17*float(i),length(b.yz)-.095))-.018); r=U(r,vec2(rings,MINT));
  // The ball with its seam.
  vec3 q=p-vec3(1.12,-.40,.62); q.xy*=rot(.52); q.yz*=rot(.42); float ball_=length(q)-.58; r=U(r,vec2(ball_,BALL)); float l=length(q.xz); r=U(r,vec2(max(abs(length(q)-.585)-.012,abs(q.y)-.035),STITCH));
  float a=atan(q.z,q.x),n=floor(a/(PI/17.)+.5)*(PI/17.); vec3 s=q; s.xz*=rot(-n); s.y=abs(s.y)-.080; r=U(r,vec2(cap(s,vec3(.578,-.018,-.016),vec3(.572,.020,.016),.013),STITCH));
  // The guard, open side up.
  vec3 g=p-vec3(-1.02,-.60,.42); g.yz*=rot(-.42); g.xz*=rot(.34); g/=1.12; vec3 c=bend(g,.62,.12); float u=smax(box2(c.yz,vec2(.215,.235),.10),c.y-mix(.215,-.04,smoothstep(.50,1.42,abs(c.x))),.06); float in_=box2(c.yz-vec2(.13,0.),vec2(.235,.135),.09); float e=abs(c.x)-1.42; float t=smax(smax(u,-in_,.05),e,.10); float wave=.02*cos(c.x*2.*PI/.29)*smoothstep(-.1,.2,c.y); r=U(r,vec2((t+wave*.5)*.62*1.12,GOLD)); return r;
}`, [FOAMY, MINT], { from: [0, 3.4, 10.7], to: [0.05, -0.14, 0] }),

  // A retainer in its open box.
  'care-retainer': scene(`
float half_(vec3 q){ float o=smax(box(q-vec3(0.,.16,0.),vec3(1.10,.50,.86),.32),q.y-.12,.03); return smax(o,-box(q-vec3(0.,.24,0.),vec3(.99,.46,.75),.27),.03); }
vec2 map(vec3 p){
  vec2 r=ground(p,.98); vec3 o=p-vec3(0.,-.62,.10); o.xz*=rot(.30); r=U(r,vec2(half_(o)*.85,TEAL)); r=U(r,vec2(smax(box(o-vec3(0.,.16,0.),vec3(1.02,.45,.78),.28),o.y+.17,.03)*.9,MINT));
  // The lid is open behind it.
  vec3 l=o-vec3(0.,.13,-.88); l.yz*=rot(1.98); l=vec3(l.x,.11-l.y,l.z-.88); r=U(r,vec2(half_(l)*.85,TEAL)); r=U(r,vec2(smax(box(l-vec3(0.,.16,0.),vec3(1.02,.45,.78),.28),l.y+.17,.03)*.9,MINT)); r=U(r,vec2(cap(vec3(abs(o.x),o.yz),vec3(.30,.13,-.90),vec3(.52,.13,-.90),.050),CHROME));
  // The plate, and the wire that lies before the teeth.
  vec3 q=o-vec3(0.,.27,-.16); q.yz*=rot(-.78); float d=length(q.xz*vec2(1.,.94)),a=atan(q.x,q.z); float edge=.60+.022*abs(sin(a*6.))-.012; float flat_=smax(d-edge,-(length(q.xz-vec2(0.,-.66))-.30),.10); float vault=q.y-.20*(1.-d*d*2.2); r=U(r,vec2(smax(flat_,abs(vault)-.034,.035)*.7,ROSE));
  float wire=max(length(vec2(d-.735,q.y-.05))-.021,-q.z+.10); vec3 s=vec3(abs(q.x),q.yz); wire=min(wire,cap(s,vec3(.728,.05,.10),vec3(.70,.17,-.05),.021)); wire=min(wire,cap(s,vec3(.70,.17,-.05),vec3(.50,.10,-.10),.021)); r=U(r,vec2(wire,CHROME)); return r;
}`, [PEACHY, SAND], { from: [0, 4.2, 10.3], to: [0, -0.10, -0.1] }),
};
