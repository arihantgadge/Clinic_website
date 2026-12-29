// The large pictures: the first picture of the phone app, the teeth that move into line, and the icon. Each has a set of its own.
// The pieces are in shader.js. Here the camera has a real lens, so what is near or far goes soft. The films at the top of the website are in top.js.
export const PROPS = `
#define MINT 21.
#define WHITE 22.
#define TEAL 23.
#define LEAF 24.
#define CHROME 25.
#define PEACH 26.
#define FOAM 27.
#define SKY 28.
#define SEAT 29.
#define WOOD 30.
#define WALL 31.
#define APPLE 32.
#define FLESH 33.
#define LAMP 34.
#define LENS 35.
#define GLINT 36.
// A magnifying glass: where its middle is, where it looks, and how strong it is. seen: the light has gone through it.
vec3 lensAt,lensTo=vec3(0.,0.,1.); float lensFar=2.; bool seen=false;
float shield2(vec2 p){
  p.x=abs(p.x); float r=1.02,w=.46; float side=p.y>0.?p.x-w:length(p-vec2(w-r,0.))-r;
  return smax(side,p.y-.40-.09*smoothstep(.40,.0,p.x),.06);
}
// A shield with a cross on it, facing us.
vec2 shield(vec3 p){
  p.z+=.10*p.x*p.x; float s=shield2(p.xy); float body=smax(s,abs(p.z)-.075,.06); vec2 r=vec2(body,TEAL);
  float rim=length(vec2(s+.030,p.z-.070))-.030; r=U(r,vec2(rim,GOLD));
  vec2 q=p.xy-vec2(0.,-.03); float x=min(box2(q,vec2(.075,.215),.03),box2(q,vec2(.215,.075),.03)); r=U(r,vec2(smax(x,abs(p.z-.09)-.055,.03),WHITE)); return r;
}
// A toothbrush that lies along x, bristles up. The head is at the right end.
vec2 brush(vec3 p){
  float x=p.x; float bow=.10*sin(clamp((x+1.9)*.95,0.,PI)); vec3 q=vec3(x,p.y-bow,p.z);
  float neck=mix(.115,.050,smoothstep(-.25,.55,x)); float d=max(abs(x+.45)-1.55,length(vec2(q.y,q.z*.86))-neck); d=smin(d,length(vec3(max(abs(x+.45)-1.50,0.),q.y,q.z*.86))-neck,.02);
  float head=box(p-vec3(1.42,.02,0.),vec3(.40,.052,.150),.05); vec2 r=vec2(smin(d,head,.09)*.85,WHITE);
  r=U(r,vec2(box(q-vec3(-1.05,.03,0.),vec3(.62,.115,.085),.08)*.9,TEAL));
  vec3 b=p-vec3(1.42,.215,0.); vec2 c=vec2(.082,.078); vec2 id=clamp(floor(b.xz/c+.5),vec2(-4.,-1.),vec2(4.,1.)); vec2 l=b.xz-id*c; float h=.155+.030*cos(id.x*1.55);
  float t=max(length(l)-.037,abs(b.y+.155-h)-h); float o=mod(id.x+id.y+8.,2.); return U(r,vec2(t*.8,o<.5?TEAL:MINT));
}
float leaf(vec3 p){ float l=length(p.xy*vec2(1.,.46)-vec2(.30,0.))-.46; float o=length(p.xy*vec2(1.,.46)+vec2(.30,0.))-.46; float d=smax(l,o,.02); float z=p.z-.25*p.x*p.x-.02*cos(p.y*22.+abs(p.x)*16.)*.25; return smax(d,abs(z)-.012,.02)*.55; }
`;

export const LENS = `
uniform vec3 uFrom; uniform vec3 uTo; uniform vec3 uLens; uniform float uOpen;
uniform vec4 uPart; // Which piece of the whole picture this is: where it begins, and how large the whole is.
const float FAR=26.;
bool march(vec3 o,vec3 d,out float t,out float m){
  t=0.; m=0.; for(int i=uZero;i<STEPS;i++){ vec2 h=map(o+d*t); if(h.x<.0006+t*.00003){ m=h.y; return true; } t+=h.x*.92; if(t>FAR) return false; } return false;
}
vec3 normalAt(vec3 p){ vec3 n=vec3(0.); for(int i=uZero;i<4;i++){ vec3 e=.5773*(2.*vec3((((i+3)>>1)&1),((i>>1)&1),(i&1))-1.); n+=e*map(p+e*.0014).x; } return normalize(n); }
float panel(vec3 d,vec3 c,vec3 up,vec2 s,float soft){ float z=dot(d,c); if(z<=.02) return 0.; vec3 u=normalize(cross(up,c)),v=cross(c,u); vec2 q=vec2(dot(d,u),dot(d,v))/z; return smoothstep(soft,-soft,box2(q,s,.12)); }
`;

export const TRACE = `
vec3 ball(){ vec3 r=rnd(); float z=2.*r.x-1.,a=2.*PI*r.y,s=sqrt(1.-z*z); return vec3(s*cos(a),s*sin(a),z)*pow(r.z,1./3.); }
vec4 trace(vec3 o,vec3 d,vec2 at){
  vec3 L=vec3(0.),T=vec3(1.); bool straight=true; seen=false;
  for(int b=uZero;b<10;b++){
    float t,m; if(!march(o,d,t,m)){ if(straight){ vec4 k=back(at); return vec4(L+T*k.rgb*k.a,mix(1.-dot(T,vec3(.3333)),1.,k.a)); } L+=T*env(d); break; }
    vec3 p=o+d*t,n=normalAt(p); if(dot(n,d)>0.) n=-n;
    float c=clamp(-dot(n,d),0.,1.); vec3 r=rnd();
    if(m==CLEAR){
      float F=.05+.95*pow(1.-c,4.);
      if(r.x<F){ d=normalize(reflect(d,n)+.012*ball()); o=p+n*.004; straight=false; }
      else { T*=mix(vec3(.70,.95,.94),vec3(.95,.995,.99),c); o=p+d*(.013/max(c,.09)); }
      continue;
    }
    // A lens turns the light towards its middle, so what is behind it looks larger.
    if(m==LENS){
      if(!straight){ o=p+d*.04; continue; }
      vec3 off=p-lensAt; off-=lensTo*dot(off,lensTo); vec3 round_=normalize(lensTo+off*.55);
      if(r.x<.035+.5*pow(1.-c,4.)){ d=reflect(d,dot(d,round_)<0.?round_:-round_); o=p+n*.01; straight=false; }
      else { d=normalize(d/abs(dot(d,lensTo))-off/lensFar); o=p+d*.04; T*=vec3(.96,.995,.99); seen=true; }
      continue;
    }
    Mat k=look(m,p); L+=T*k.glow; straight=false;
    if(k.metal>.5){ vec3 F=k.a+(1.-k.a)*pow(1.-c,5.); d=normalize(reflect(d,n)+k.rough*ball()); if(dot(d,n)<=0.) d=reflect(d,n); T*=F; }
    else { float F=k.coat+(1.-k.coat)*.9*pow(1.-c,5.);
      if(r.x<F){ d=normalize(reflect(d,n)+k.coatRough*ball()); if(dot(d,n)<=0.) d=reflect(d,n); }
      else { d=normalize(n+.999*normalize(ball()+1e-4)); T*=k.a; } }
    o=p+n*.003;
    float q=max(T.x,max(T.y,T.z)); if(b>3){ if(rnd().x>q) break; T/=q; }
  }
  return vec4(min(L,vec3(9.)),1.);
}
void main(){
  seed=uvec3(uvec2(gl_FragCoord.xy),uint(uFrame)); rnd(); ready();
  vec4 sum=vec4(0.);
  vec3 f=normalize(uTo-uFrom),x=normalize(cross(f,vec3(0.,1.,0.))),y=cross(x,f);
  for(int s=uZero;s<SPP;s++){
    vec3 j=rnd(); vec2 g=sqrt(-2.*log(max(j.x,1e-5)))*vec2(cos(2.*PI*j.y),sin(2.*PI*j.y))*.45;
    vec2 u=(2.*(gl_FragCoord.xy+uPart.xy+g)-uPart.zw)/uPart.w; vec3 l=rnd(); vec2 lens=sqrt(l.x)*vec2(cos(2.*PI*l.y),sin(2.*PI*l.y))*uOpen;
    vec3 aim=uFrom+(f+(x*u.x+y*u.y)*uLens.x)*uLens.y; vec3 o=uFrom+x*lens.x+y*lens.y;
    sum+=trace(o,normalize(aim-o),(gl_FragCoord.xy+uPart.xy)/uPart.zw);
  }
  outColor=sum/float(SPP);
}`;

// What the props are made of, on top of the materials in shader.js.
export const MORE = `
Mat look(float m,vec3 p){
  Mat k=look0(m,p);
  if(m==MINT) k=Mat(vec3(.30,.70,.66),1.,0.,.05,.22,vec3(0.));
  if(m==TEAL) k=Mat(vec3(.006,.285,.275),1.,0.,.06,.10,vec3(0.));
  if(m==WHITE) k=Mat(vec3(.93,.95,.94),1.,0.,.055,.07,vec3(0.));
  if(m==LEAF) k=Mat(vec3(.05,.36,.16),1.,0.,.06,.14,vec3(0.));
  if(m==CHROME) k=Mat(vec3(.90,.93,.93),.05,1.,0.,0.,vec3(0.));
  if(m==PEACH) k=Mat(vec3(.93,.52,.38),1.,0.,.05,.16,vec3(0.));
  if(m==FOAM) k=Mat(vec3(.90,.97,.96),1.,0.,.05,.10,vec3(0.));
  if(m==SEAT) k=Mat(vec3(.012,.30,.29),1.,0.,.05,.24,vec3(0.));
  if(m==WOOD) k=Mat(vec3(.42,.68,.66),1.,0.,.045,.10,vec3(0.));
  if(m==WALL) k=Mat(mix(vec3(.46,.72,.70),vec3(.80,.74,.68),smoothstep(-1.6,2.4,p.x)),1.,0.,.02,.5,vec3(0.));
  if(m==SKY){ float s=.62+.38*smoothstep(.10,.22,abs(fract(p.x*5.5)-.5)); k=Mat(vec3(.5),1.,0.,.04,.2,vec3(.98,1.,.97)*1.10*s*mix(.75,1.15,smoothstep(-.6,1.6,p.y))); }
  if(m==LAMP) k=Mat(vec3(.9),1.,0.,.04,.2,vec3(1.,.97,.90)*5.);
  if(m==APPLE) k=Mat(mix(vec3(.72,.045,.04),vec3(.86,.30,.08),smoothstep(-.1,.5,p.y+.35*p.x)*.55),1.,0.,.05,.06,vec3(0.));
  if(m==FLESH) k=Mat(vec3(.98,.90,.66),1.,0.,.045,.16,vec3(0.));
  if(m==GLINT) k=Mat(vec3(.9),1.,0.,.04,.10,vec3(.90,1.,.97)*3.2);
  paint(m,p,k);
  return k;
}
`;

export const NO_ROOM = `
vec4 back(vec2 at){ return vec4(0.); }
vec3 env(vec3 d){
  vec3 wall=mix(vec3(.42,.70,.69),vec3(.88,.66,.57),smoothstep(-.75,.85,d.x)); vec3 c=mix(wall*.30,wall*.68+vec3(.06),smoothstep(-.85,.9,d.y));
  c+=vec3(1.,.975,.94)*11.*panel(d,normalize(vec3(-.60,.72,.62)),vec3(0.,1.,0.),vec2(.46,.38),.05);
  c+=vec3(1.,.93,.88)*5.*panel(d,normalize(vec3(.96,.28,-.20)),vec3(0.,1.,0.),vec2(.20,.85),.06);
  c+=vec3(.72,1.,.97)*3.4*panel(d,normalize(vec3(-.95,.05,-.32)),vec3(0.,1.,0.),vec2(.16,.80),.06);
  c+=vec3(1.)*1.5*panel(d,normalize(vec3(.30,.95,.30)),vec3(0.,0.,1.),vec2(.7,.5),.25);
  return c;
}
`;

// Eight front teeth with a gum. uStep goes from 0 to 1: the brackets come on, the teeth move into line, the brackets come off.
const LINE_UP = `
uniform float uStep;
const float W=.60;
const vec4 OFF[8]=vec4[8](vec4(.02,-.05,.16,.10),vec4(-.05,.10,-.20,-.16),vec4(.07,-.09,.17,.20),vec4(-.05,.045,-.11,-.12),vec4(.06,-.075,.13,.15),vec4(-.03,.12,-.19,-.20),vec4(-.07,-.06,.21,.13),vec4(.03,.05,-.12,-.10));
const vec3 SIZE[8]=vec3[8](vec3(.262,.46,.24),vec3(.277,.54,.25),vec3(.252,.50,.22),vec3(.306,.57,.23),vec3(.306,.57,.23),vec3(.252,.50,.22),vec3(.277,.54,.25),vec3(.262,.46,.24));
const float AT[8]=float[8](-1.885,-1.36,-.845,-.30,.30,.845,1.36,1.885);
// The gum has equal arches. This stretches it, so that every arch stands over its own tooth.
float even(float x){ float a=abs(x); float u=a<.60?a:a<1.09?.60+(a-.60)*.6/.49:a<1.63?1.2+(a-1.09)*.6/.54:1.8+(a-1.63)*.6/.51; return sign(x)*u; }
float moved(){ return 1.-smoothstep(.22,.80,uStep); }
float worn(int i){ float on=smoothstep(0.,.055,uStep-.02-float(i)*.018); return on*(1.-smoothstep(0.,.05,uStep-.86-float(7-i)*.010)); }
vec3 middle(int i){ float x=AT[i]; float k=moved(); return vec3(x+OFF[i].x*k,.06-SIZE[i].y*.92+OFF[i].y*.72*k,-.085*x*x+OFF[i].w*.50*k); }
vec3 into(vec3 p,int i){ float x=AT[i],k=moved(); p-=middle(i); p.xy*=rot(OFF[i].z*k); p.xz*=rot(-.14*x+OFF[i].w*1.5*k); return p; }
vec3 hook(int i){ return middle(i)+vec3(0.,-.05,.235+SIZE[i].z*.35); }
vec2 map(vec3 p){
  int at=int(clamp(floor(even(p.x)/W+4.),0.,7.)); vec2 r=vec2(1e3,0.);
  for(int j=uZero;j<3;j++){ int i=at+j-1; if(i<0||i>7) continue; vec3 q=into(p,i); r=U(r,vec2(front(q,SIZE[i]),ENAMEL));
    float k=worn(i); if(k>.02) r=U(r,bracket(q-vec3(0.,-.05,SIZE[i].z*.93),.80*k,STEEL,GOLD));
    if(i<7&&worn(i)>.6&&worn(i+1)>.6) r=U(r,vec2(cap(p,hook(i),hook(i+1),.026),CHROME)); }
  for(int e=uZero;e<2;e++){ int i=e*7; if(worn(i)>.6) r=U(r,vec2(cap(p,hook(i),hook(i)+vec3(e==0?-.30:.30,0.,-.07),.026),CHROME)); }
  vec3 g=p; g.z+=.085*p.x*p.x; g.x=even(p.x)+W*.5; r=U(r,vec2(gumRow(g-vec3(0.,.02,-.04),W,3.10,-.13,.62,.335)*.86,GUM));
  float s=smoothstep(.95,1.,uStep); if(s>.01){ float k=star4(p-vec3(1.18,-.30,.55),.26*s); k=min(k,star4(p-vec3(1.52,-.02,.50),.13*s)); k=min(k,star4(p-vec3(-1.42,-.86,.50),.17*s)); r=U(r,vec2(k,STAR)); }
  return r;
}`;

export const SETS = {
  straight: { width: 1500, height: 675, passes: 56, frames: 24, out: [[1200, 540, 0.78], [720, 324, 0.76]], room: NO_ROOM, map: LINE_UP, steps: 300, from: [0.5, 0.05, 11], to: [0, -0.24, 0], lens: 0.0915, focus: 10.6, open: 0.01 },
  icon: {
    width: 1024, height: 1024, passes: 90, type: 'image/png', out: [[512, 512, 1], [192, 192, 1]], from: [0, 0.35, 9], to: [0, -0.10, 0], lens: 0.172, focus: 8.7, open: 0.01,
    room: NO_ROOM.replace('return vec4(0.);', 'float g=exp(-dot(at-vec2(.36,.66),at-vec2(.36,.66))*2.6); return vec4(mix(vec3(.004,.150,.150),vec3(.035,.50,.47),g),1.);'),
    map: 'vec2 map(vec3 p){ vec3 t=p; t.xz*=rot(.30); return vec2(tooth(t),ENAMEL); }',
  },
  // The first picture of the phone app: a tooth with a shield, and rings of light around it.
  welcome: {
    width: 1500, height: 1500, passes: 100, out: [[900, 900, 0.86], [480, 480, 0.86]], room: NO_ROOM, from: [0, 0.75, 9], to: [0, 0.02, 0], lens: 0.182, focus: 8.6, open: 0.02,
    map: `vec2 map(vec3 p){
      vec3 t=p-vec3(-.06,.12,0.); t.xz*=rot(.34); vec2 r=vec2(tooth(t/1.14)*1.14,ENAMEL);
      vec3 s=p-vec3(.52,-.06,.94); s.xz*=rot(-.22); r=U(r,shield(s/.88)*vec2(.88,1.));
      vec3 a=p-vec3(0.,-.10,0.); a.xy*=rot(.20); a.yz*=rot(-.10); r=U(r,vec2(length(vec2(length(a.xz)-1.42,a.y))-.011,GLOW));
      vec3 c=p-vec3(0.,-.28,0.); c.xy*=rot(-.13); c.yz*=rot(.06); r=U(r,vec2(length(vec2(length(c.xz)-1.24,c.y))-.006,GLOW));
      float k=star4(p-vec3(-1.18,.86,.2),.15); k=min(k,star4(p-vec3(1.18,1.02,.1),.19)); k=min(k,star4(p-vec3(1.36,.42,.3),.09)); k=min(k,star4(p-vec3(-1.36,.34,.2),.08)); r=U(r,vec2(k,STAR));
      float b=length(p-vec3(1.30,-.62,.55))-.075; b=min(b,length(p-vec3(-1.26,-.58,.6))-.055); return U(r,vec2(b,WHITE)); }`,
  },
};
