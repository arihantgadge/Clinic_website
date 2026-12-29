// The five films at the top of the website. Only the laptop layout shows them, one for each tab.
// uTime is the second we are at. The things are small, so that the headline on the left and the tabs on the right have room.

const CAMERA = { from: [0, 0.42, 8.6], to: [0, -0.13, 0], lens: 0.27, focus: 8.3, open: 0.055 };
const X = 0.92; // Where the things stand: in the middle between the headline and the tabs.

// The walls and lamps of the teal studio. back() is what the camera sees behind everything, brightest at x, y.
export const tealRoom = (x, y) => `
vec4 back(vec2 at){
  vec2 q=at-vec2(${x},${y}); q.x*=1.55; float g=exp(-dot(q,q)*3.4); vec3 deep=vec3(.0025,.070,.080),lit=vec3(.022,.300,.290);
  vec3 c=mix(deep,lit,g); c=mix(c,vec3(.0025,.060,.068),smoothstep(.45,.0,at.y)*.55*(1.-g*.6)); return vec4(c,1.);
}
vec3 env(vec3 d){
  vec3 wall=mix(vec3(.05,.36,.36),vec3(.34,.40,.36),smoothstep(-.6,.9,d.x)); vec3 c=mix(wall*.35,wall*.95,smoothstep(-.8,.8,d.y));
  c+=vec3(1.,.975,.93)*13.*panel(d,normalize(vec3(-.55,.80,.52)),vec3(0.,1.,0.),vec2(.46,.36),.06);
  c+=vec3(1.,.80,.68)*6.*panel(d,normalize(vec3(.95,.22,-.30)),vec3(0.,1.,0.),vec2(.18,.80),.08);
  c+=vec3(.60,1.,.96)*4.*panel(d,normalize(vec3(-.92,.05,-.42)),vec3(0.,1.,0.),vec2(.14,.80),.08);
  c+=vec3(1.)*1.1*panel(d,normalize(vec3(.35,.92,.30)),vec3(0.,0.,1.),vec2(.7,.5),.25);
  return c;
}
`;

const TIME = `
uniform float uTime;
const float X=${X};
float slow(float a,float b){ return smoothstep(a,b,uTime); }
float land(float a,float b){ float t=clamp((uTime-a)/(b-a),0.,1.); return 1.-pow(1.-t,3.); }
// Heavy things have a simple body around them. Outside it only the distance to that body counts, which saves most of the work.
float round_(vec3 p,float low,float high,float r){ return length(max(vec2(length(p.xz)-r,abs(p.y-.5*(low+high))-.5*(high-low)),0.)); }
const float CLOSE=.10;
float bubble(vec3 p,vec3 c,float r){ return abs(length(p-c)-r)-.0035; }
// Goes a little too far and comes back.
float pop(float t){ t=clamp(t,0.,1.); float u=t-1.; return 1.+2.6*u*u*u+1.6*u*u; }
`;

// A row of teeth that runs round a horseshoe: seven on each side of the middle, 0 1 2 to the right and -1 -2 -3 to the left.
export const ARCH = `
const float WIDE[8]=float[8](.225,.205,.225,.225,.225,.32,.32,.32);
const float EDGE[8]=float[8](0.,.225,.43,.655,.88,1.105,1.425,1.745);
const float DEEP[8]=float[8](.084,.080,.098,.112,.118,.145,.145,.145);
const float TALL[8]=float[8](.350,.325,.375,.325,.310,.285,.270,.270);
int side_(int i){ return i<0?-i-1:i; }
int toothAt(float x){ float t=abs(x); int n=0; for(int i=1;i<7;i++) if(t>EDGE[i]) n=i; return x<0.?-n-1:n; }
float midOf(int i){ int n=side_(i); float x=EDGE[n]+WIDE[n]*.5; return i<0?-x:x; }
float archTooth(vec3 q,int n){
  float w=WIDE[n]*.5,h=TALL[n],d=DEEP[n],v=clamp(q.y/h,-.5,1.3),x=q.x/w;
  float k=mix(.74,1.,smoothstep(-.20,.55,v))*(1.-.07*smoothstep(.70,1.1,v)); float f;
  if(n<3) f=smax(box2(vec2(q.x/k,q.y-h*.5+.12),vec2(w-.003,h*.5+.12),.066),max(q.z-d*(1.-.30*x*x-.10*v*v),-d*mix(1.,.12,smoothstep(-.10,1.05,v))-q.z),.062);
  else f=box(vec3(q.x/k,q.y-h*.5+.12,q.z),vec3(w-.003,h*.5+.12,d),n<5?.066:.085);
  float top=n<2?h-.012*x*x:n==2?h-.085*smoothstep(.05,1.,abs(x)):n<5?h-.050*smoothstep(.05,1.,abs(x))-.075*smoothstep(.075,.0,abs(q.z)):h-.055*smoothstep(.40,.0,abs(x))-.050*smoothstep(.09,.0,abs(q.z));
  return smax(f,(q.y-top)*.85,.055)*.55;
}
float archGum(vec3 b,int at){
  float x=(b.x-midOf(at))/WIDE[side_(at)]; float line=.055*(1.-cos(2.*PI*x))-.030; float up=smoothstep(-.26,-.02,b.y);
  float g=box2(vec2(b.y+.150-line*up,b.z*(1.+.22*up)),vec2(.150,.185),.115); return smax(g,abs(b.x)-1.84,.15)*.6;
}
`;

const STAGE = (thing) => `${TIME}${thing}
vec2 map(vec3 w){
  vec3 p=w-vec3(X,0.,0.); vec2 r=thing(p);
  r=U(r,vec2(cyl(p-vec3(0.,-1.12,0.),.09,.96,.04),MINT)); r=U(r,vec2(cyl(p-vec3(0.,-1.31,0.),.10,1.27,.045),TEAL));
  float b=bubble(p,vec3(-1.30,.94,-.50),.15); b=min(b,bubble(p,vec3(1.16,1.24,-.40),.10)); b=min(b,bubble(p,vec3(-1.52,-.44,.30),.09)); b=min(b,bubble(p,vec3(1.44,.80,-.80),.07)); b=min(b,bubble(p,vec3(-1.58,.30,-.30),.055));
  r=U(r,vec2(b*.9,CLEAR)); return U(r,vec2(min(length(p-vec3(1.02,-1.13,.50))-.08,length(p-vec3(-.98,1.28,-.9))-.05),ENAMEL));
}`;

// still: the second that is shown as a picture. melt: how long the end takes to turn into the beginning again.
const film = ([seconds, still, melt], thing, ready, more = {}) => ({
  width: 2400, height: 1290, passes: 60, clean: true, out: [[1920, 1032, 0.82], [1100, 591, 0.8]], room: tealRoom(0.62, 0.56), ...CAMERA,
  map: STAGE(thing), ready, film: { seconds, still, melt }, ...more,
});

export const TOP = {
  // A small glass goes over the tooth. Through it we see the inside.
  'top-consultation': film([6, 2.5], `
const float K=.94; vec3 side,upward; float hand;
// What the glass looks at, one after the other.
const vec2 WAY[9]=vec2[9](vec2(1.02,.36),vec2(.44,.42),vec2(-.24,.38),vec2(-.34,-.02),vec2(.10,-.02),vec2(.34,-.56),vec2(-.30,-.62),vec2(-.10,.00),vec2(.56,.18));
vec2 along(float t){
  t=fract(t)*9.; int i=int(t); float u=t-float(i); vec2 a=WAY[(i+8)%9],b=WAY[i],c=WAY[(i+1)%9],e=WAY[(i+2)%9];
  return .5*(2.*b+(c-a)*u+(2.*a-5.*b+4.*c-e)*u*u+(3.*b-a-3.*c+e)*u*u*u);
}
vec2 inside(vec3 q){
  float t=tooth(q),cut=smax(t,q.z-.06,.03),deep=tooth(vec3(q.xy,0.)),skin=.02+.13*smoothstep(-.34,.06,q.y);
  vec2 r=vec2(cut,q.z>.03&&deep<-skin?DENTIN:ENAMEL);
  float bow=.10*sin(clamp((-q.y-.15)*2.4,0.,PI)); vec3 a=vec3(abs(q.x)-bow,q.y,q.z-.05); float c=cone(a,vec3(.16,.08,0.),vec3(.330,-.90,0.),.055,.016);
  c=smin(c,ell(q-vec3(0.,.13,.05),vec3(.26,.15,.09)),.10); return U(r,vec2(c*.8,PULP));
}
vec2 glass(vec3 q){
  vec2 r=vec2((length(vec2(length(q.xy)-.365,q.z))-.034)*.95,CHROME); r=U(r,vec2(max(length(q.xy)-.355,abs(q.z)-.008),LENS));
  q.xy*=rot(hand); vec3 u=normalize(vec3(.60,-1.,.03)); r=U(r,vec2(min(cap(q,u*.39,u*.53,.026),cone(q,u*.53,u*.60,.030,.052)),CHROME)); return U(r,vec2(cap(q,u*.64,u*1.06,.054),TEAL));
}
vec2 thing(vec3 p){
  float far=round_(p,-1.04,.78,.84); vec2 r=vec2(far,ENAMEL);
  if(far<CLOSE){ vec3 t=p-vec3(0.,-.04,0.); t.xz*=rot(.34); t/=K; r=seen?inside(t):vec2(tooth(t),ENAMEL); r.x*=K; }
  vec3 q=p+vec3(X,0.,0.)-lensAt; far=length(q)-1.14; if(far>CLOSE) return U(r,vec2(far,CHROME)); return U(r,glass(vec3(dot(q,side),dot(q,upward),dot(q,lensTo))));
}`, `
void ready(){
  float t=uTime/6.; vec2 c=along(t),v=(along(t+.01)-along(t-.01))/.02;
  lensAt=mix(vec3(c.x+X,c.y,.10),vec3(0.,.42,8.6),.108); // On the line from there to the camera.
  float low=smoothstep(.20,-.50,c.y); lensTo=normalize(vec3(-.12-.10*low+.020*v.x,.10+.30*low+.020*v.y,1.)); side=normalize(cross(vec3(.04,1.,0.),lensTo)); upward=cross(lensTo,side); lensFar=2.5;
  hand=-.45*low;
}`, { paint: `void paint(float m,vec3 p,inout Mat k){
  if(!seen) return;
  if(m==ENAMEL) k.glow=vec3(.17,.155,.145);
  if(m==DENTIN) k=Mat(vec3(1.,.78,.60),1.,0.,.04,.25,vec3(.26,.125,.065));
  if(m==PULP) k=Mat(vec3(.96,.32,.27),1.,0.,.05,.12,vec3(.22,.02,.02));
}` }),

  // Brackets come on one by one, the wire goes through them, and the teeth move into line.
  'top-braces': film([6.4, 5, 0.6], `${ARCH}
// How each front tooth stands before: sideways, up, outwards, turned.
const vec4 BENT[8]=vec4[8](vec4(.012,-.022,.035,-.22),vec4(-.014,.026,-.040,.24),vec4(.016,-.024,.045,-.26),vec4(-.012,.020,-.030,.20),vec4(.012,-.020,.040,.24),vec4(-.016,.030,-.045,-.24),vec4(.014,-.020,.035,.22),vec4(-.012,.022,-.030,-.18));
float bent,reach,shine;
const float FAR_=1.40;
vec4 bentOf(int i){ return i<-4||i>3?vec4(0.):BENT[i+4]*bent; }
float worn(int i){ return clamp((uTime-.30-float(side_(i))*.20)/.42,0.,1.); }
vec3 into(vec3 b,int i){ vec4 o=bentOf(i); vec3 q=b-vec3(midOf(i)+o.x,o.y,o.z); q.xz*=rot(o.w); return q; }
vec3 hook(int i){ vec4 o=bentOf(i); float z=DEEP[side_(i)]+.082; return vec3(midOf(i)+o.x+z*sin(o.w),.175+o.y,o.z+z*cos(o.w)); }
vec2 thing(vec3 p){
  float far=round_(p,-.86,.48,uTime<1.9?2.25:1.50); if(far>CLOSE) return vec2(far,GUM);
  vec3 t=p-vec3(0.,-.20,0.); t.yz*=rot(-.10); t.xz*=rot(.17+.05*sin(uTime*2.*PI/6.4)); t/=1.25; vec3 b=bend(t,.80,.20); int at=toothAt(b.x); vec2 r=vec2(archGum(b,at),GUM); float wire=1e3;
  for(int j=uZero;j<3;j++){ int i=at+j-1; if(i<-7||i>6) continue; int n=side_(i); vec3 q=into(b,i); r=U(r,vec2(archTooth(q,n),ENAMEL)); if(n>5) continue;
    float k=worn(i); if(k>.01){ float away=.60*pow(1.-k,3.); r=U(r,bracket(q-vec3(0.,.175,DEEP[n]-.004+away),(n<5?.46:.54)*max(.05,pop(k)),STEEL,GOLD)); }
    if(j<2&&i<5) wire=min(wire,cap(b,hook(i),hook(i+1),0.)); }
  if(reach>-FAR_){ float line=max(wire-.0150,max(b.x-reach,-FAR_-b.x)); r=U(r,vec2(line*.6,abs(b.x-shine)<.11?GLINT:CHROME)); if(reach<FAR_) r=U(r,vec2((length(vec2(b.x-reach,wire))-.030)*.6,GLINT)); }
  r.x*=1.25; return r;
}`, `void ready(){ bent=1.-slow(3.0,4.3); reach=mix(-FAR_-.02,FAR_+.02,slow(1.75,2.95)); shine=mix(-1.7,1.7,slow(4.2,5.3)); }`, { steps: 420 }),

  // The clear tray comes down over the teeth and goes up again.
  'top-aligners': film([5.6, 0.9], `${ARCH}
float lift,turned;
vec2 thing(vec3 p){
  float far=round_(p,-1.12,.46+1.25*lift,1.52); if(far>CLOSE) return vec2(far,GUM);
  vec3 t=p-vec3(0.,-.40,0.); t.yz*=rot(-.16); t.xz*=rot(turned); t/=1.25; vec3 b=bend(t,.80,.20); int at=toothAt(b.x); vec2 r=vec2(archGum(b,at),GUM);
  int more=at+(b.x>midOf(at)?1:-1); r=U(r,vec2(min(archTooth(b-vec3(midOf(at),0.,0.),side_(at)),more<-7||more>6?1e3:archTooth(b-vec3(midOf(more),0.,0.),side_(more))),ENAMEL));
  // The tray is a thin skin round all the teeth, open below. Its edge goes up between the teeth, as the gum does.
  vec3 c=b-vec3(0.,lift,0.); float s=min(archTooth(c-vec3(midOf(at),0.,0.),side_(at)),more<-7||more>6?1e3:archTooth(c-vec3(midOf(more),0.,0.),side_(more)))/.55-.050;
  float turn=2.*PI/WIDE[side_(at)],way=(c.x-midOf(at))*turn,steep=.0265*turn*sin(way),above=(c.y-.035-.0265*(1.-cos(way)))/sqrt(1.+steep*steep);
  r=U(r,vec2(max(abs(s)-.004,max(-above,abs(b.x)-1.80))*.42,CLEAR)); r=U(r,vec2((length(vec2(max(abs(s)-.004,0.),above))-.0125)*.45,c.z>0.?DROP:CLEAR));
  r.x*=1.25; return r;
}`, `void ready(){ float d=slow(.7,1.9)-slow(3.7,4.9); lift=.004+.56*(1.-d); turned=.16+.14*sin(uTime*2.*PI/5.6); }`, { steps: 620 }),

  // The screw turns into the jaw, the post goes on it, and the new tooth goes on the post.
  'top-implant': film([6, 2.8, 0.6], `
const float K=.62,GAP=.90; float screwAt,postAt,crownAt,turn,star;
vec2 thing(vec3 p){
  float far=min(round_(p,-1.14,.62,1.42),round_(p,-1.,4.,.62)); if(far>CLOSE) return vec2(far,GUM);
  vec3 q=(p-vec3(0.,-.17,0.))/.93; q.xz*=rot(.24);
  vec3 s=q; s.x=abs(s.x)-GAP; vec2 r=vec2(tooth((s-vec3(0.,.18,0.))/K)*K,ENAMEL);
  // The jaw below the gum is clear, so that we see the roots and the screw.
  float glass_=abs(box(q-vec3(0.,-.56,-.04),vec3(1.32,.44,.36),.12))-.004; r=U(r,vec2(glass_*.9,CLEAR));
  float dip=.05*cos(2.*PI*q.x/GAP); float gum=box(q-vec3(0.,-.09+dip*.5,-.04),vec3(1.42,.115,.42),.110); gum=smax(gum,-(length(q.xz)-.170),.05); r=U(r,vec2(gum*.8,GUM));
  vec3 e=q-vec3(0.,screwAt,0.); e.xz*=rot(turn); r=U(r,vec2(screw(e/K,-.10,-1.02,.29)*K,TITAN));
  vec3 b=(q-vec3(0.,postAt,0.))/K; r=U(r,vec2(min(cyl(b-vec3(0.,.12,0.),.26,.17,.03),cyl(b-vec3(0.,-.10,0.),.055,.27,.035))*K,TEAL));
  vec3 c=q-vec3(0.,crownAt,0.); float d=crown((c-vec3(0.,.18,0.))/K)*K; d=smax(d,.02-c.y,.05); r=U(r,vec2(d,ENAMEL)); r.x*=.93;
  if(star>.02) r=U(r,vec2(min(star4(p-vec3(.20,.58,.50),.17*star),star4(p-vec3(.40,.38,.48),.09*star)),GLINT));
  return r;
}`, `void ready(){ screwAt=-.03+2.0*(1.-land(.10,.75))+.60*(1.-slow(.7,2.0)); turn=screwAt/(.17*K)*2.*PI; postAt=2.7*(1.-land(1.9,2.7)); crownAt=2.6*(1.-land(2.6,3.5)); star=slow(3.5,3.9)*(1.-slow(4.9,5.3)); }`, { steps: 320 }),

  // A brush goes over the tooth, foam grows, and the tooth comes out white.
  'top-scaling': film([6, 2.4, 0.6], `
#define STAINED 38.
const float K=.94; vec3 brushAt; float foam,clean,star,lean;
const vec4 BLOBS[14]=vec4[14](vec4(-.38,.66,.26,.13),vec4(-.18,.71,.36,.15),vec4(.03,.69,.38,.14),vec4(.22,.71,.32,.15),vec4(.40,.66,.22,.12),vec4(-.28,.77,.12,.13),vec4(-.05,.81,.16,.15),vec4(.17,.79,.12,.14),vec4(-.47,.54,.32,.085),vec4(.12,.57,.48,.085),vec4(-.14,.55,.50,.075),vec4(.36,.52,.38,.08),vec4(-.32,.52,.44,.06),vec4(.50,.55,.24,.07));
// It stands: the head is up and the bristles look to the left.
vec2 smallBrush(vec3 p){
  float d=smin(box(p-vec3(.035,0.,0.),vec3(.036,.275,.115),.035),cone(p,vec3(.040,-.22,0.),vec3(.050,-.66,0.),.042,.062),.07); vec2 r=vec2(d*.9,WHITE);
  float grip=cap(p,vec3(.052,-.70,0.),vec3(.030,-1.24,0.),.082); r=U(r,vec2(grip,TEAL)); r=U(r,vec2((length(vec2(length(p.xz-vec2(.052,0.))-.066,p.y+.655))-.020)*.9,MINT));
  vec2 c=vec2(.074,.068),id=clamp(floor(p.yz/c+.5),vec2(-3.,-1.),vec2(3.,1.)),l=p.yz-id*c; float long_=.105+.010*cos(id.x*2.1); float t=max(length(l)-.0335,abs(p.x+long_)-long_); return U(r,vec2(t*.85,mod(id.x+id.y+8.,2.)<.5?TEAL:WHITE));
}
vec2 thing(vec3 p){
  float far=round_(p,-1.04,.78,.84); vec2 r=vec2(far,STAINED);
  if(far<CLOSE){ vec3 t=p-vec3(0.,-.04,0.); t.xz*=rot(.34); r=vec2(tooth(t/K)*K,STAINED); }
  vec3 b=p-brushAt; b.xy*=rot(lean); b.xz*=rot(.30); far=round_(b,-1.24,.28,.26); r=U(r,far>CLOSE?vec2(far,WHITE):smallBrush(b/.92)*vec2(.92,1.));
  far=round_(p,.40,1.85,.72); if(foam>.01&&far>CLOSE) r=U(r,vec2(far,FOAM));
  else if(foam>.01){ float f=1e3; for(int i=uZero;i<14;i++){ float g=clamp(foam*2.2-float(i)*.085,0.,1.); if(g>.01) f=smin(f,length(p-BLOBS[i].xyz+vec3(0.,(1.-g)*.05,0.))-BLOBS[i].w*g,.045); } r=U(r,vec2(f*.9,FOAM));
    float u=1e3; for(int i=uZero;i<5;i++){ float a=fract(uTime*.40+float(i)*.23); u=min(u,bubble(p,vec3(-.62+.28*float(i)+.05*sin(a*9.+float(i)),.74+a*.95,.36-.1*float(i)),(.040+.022*float(i%3))*foam*smoothstep(1.,.85,a)*smoothstep(0.,.12,a))); } r=U(r,vec2(u*.9,CLEAR)); }
  if(star>.02) r=U(r,vec2(min(star4(p-vec3(-.60,.62,.50),.20*star),star4(p-vec3(-.80,.32,.46),.10*star)),GLINT));
  return r;
}`, `void ready(){
  float on=slow(.15,.90)-slow(3.4,4.3),rub=slow(.8,1.1)-slow(3.1,3.4);
  brushAt=vec3(mix(1.06,.02,on)+rub*(.15*sin(uTime*14.)+.20*sin(uTime*2.4)),mix(.50,.93,on)+.35*on*(1.-on),.20); lean=-1.42*on;
  foam=slow(.95,2.6)-slow(3.7,4.5); clean=slow(1.2,3.4); star=slow(4.3,4.7)*(1.-slow(5.2,5.5));
}`,
  { steps: 380, paint: `void paint(float m,vec3 p,inout Mat k){ if(m==38.) k=Mat(mix(vec3(.97,.85,.62),vec3(.955,.950,.935),clean),1.,0.,.055,.045,vec3(0.)); }` }),
};
