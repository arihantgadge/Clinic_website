// The large pictures: the first picture of the phone app and the icon. Each has a set of its own.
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

export const SETS = {
  icon: {
    width: 1024, height: 1024, passes: 90, type: 'image/png', out: [[512, 512, 1], [192, 192, 1]], from: [0, 0.35, 9], to: [0, -0.10, 0], lens: 0.172, focus: 8.7, open: 0.01,
    room: NO_ROOM.replace('return vec4(0.);', 'float g=exp(-dot(at-vec2(.36,.66),at-vec2(.36,.66))*2.6); return vec4(mix(vec3(.004,.150,.150),vec3(.035,.50,.47),g),1.);'),
    map: 'vec2 map(vec3 p){ vec3 t=p; t.xz*=rot(.30); return vec2(tooth(t),ENAMEL); }',
  },
  // The first picture of the phone app: a tooth with a shield, and rings of light around it. It moves for six seconds and begins again without a jump:
  // the tooth turns to and fro, a pearl runs along each ring, the shield spins once and flashes, and the stars twinkle.
  welcome: {
    width: 1500, height: 1500, passes: 100, out: [[900, 900, 0.86], [480, 480, 0.86]], room: NO_ROOM, from: [0, 0.75, 9], to: [0, 0.02, 0], lens: 0.182, focus: 8.6, open: 0.02,
    film: { seconds: 6, still: 0, size: { width: 720, height: 720, passes: 22 }, clear: [480, 480] },
    map: `uniform float uTime;
    float turn_,nod,dip,spin,hop,flash; vec2 lean,pearl; vec4 lit;
    vec3 onA(vec3 p){ p-=vec3(0.,-.10+dip*.4,0.); p.xy*=rot(lean.x); p.yz*=rot(lean.y); return p; }
    vec3 onC(vec3 p){ p-=vec3(0.,-.28+dip*.4,0.); p.xy*=rot(-.13-lean.y*.3); p.yz*=rot(.06+lean.x*.2); return p; }
    // How far behind its pearl a point of a ring is, from 0 to a whole round.
    float behind(vec3 p,float at){ return mod(at-atan(p.z,p.x),2.*PI); }
    vec2 ring(vec3 p,float far,float thin,float at,float size,float m){
      float tail=exp(-1.5*behind(p,at)); vec2 r=vec2((length(vec2(length(p.xz)-far,p.y))-thin-.017*tail)*.8,GLOW);
      return U(r,vec2(length(p-far*vec3(cos(at),0.,sin(at)))-size,m));
    }
    float twinkle(vec3 p,float r){ return r<.02?9.:star4(p,r); }
    vec2 map(vec3 p){
      vec3 t=p-vec3(-.06,.12+dip,0.); t.yz*=rot(nod); t.xz*=rot(turn_); vec2 r=vec2(tooth(t/1.14)*1.14,ENAMEL);
      vec3 s=p-vec3(.52,-.06-dip*.5+.10*hop,.94+.20*hop); s.xz*=rot(spin); s.z=abs(s.z); r=U(r,shield(s/.88)*vec2(.88,1.));
      r=U(r,ring(onA(p),1.42,.012,pearl.x,.120,WHITE)); r=U(r,ring(onC(p),1.24,.008,pearl.y,.084,PEACH));
      float k=twinkle(p-vec3(-1.18,.86,.2),.17*lit.x); k=min(k,twinkle(p-vec3(1.18,1.02,.1),.21*lit.y)); k=min(k,twinkle(p-vec3(1.36,.42,.3),.11*lit.z)); k=min(k,twinkle(p-vec3(-1.36,.34,.2),.10*lit.w)); r=U(r,vec2(k,STAR));
      return U(r,vec2(twinkle(p-vec3(.84,.30,1.16),.26*flash),GLINT)); }`,
    ready: `void ready(){
      float a=uTime*2.*PI/6.,u=clamp((uTime-3.)/1.15,0.,1.),after=max(0.,uTime-4.05);
      turn_=.32+.55*sin(a); nod=.05*sin(a+1.); dip=.05*sin(2.*a); lean=vec2(.20+.05*sin(a),-.12+.04*cos(a)); pearl=vec2(2.9+a,-.4-a);
      hop=4.*u*(1.-u); spin=-.22+.13*sin(a)+2.*PI*u*u*(3.-2.*u)+.22*exp(-4.5*after)*sin(9.*after); flash=smoothstep(4.0,4.25,uTime)*smoothstep(4.85,4.35,uTime);
      lit=.70+.34*sin(vec4(2.,1.,3.,2.)*a+vec4(.6,1.1,2.4,3.6)); }`,
    paint: 'void paint(float m,vec3 p,inout Mat k){ if(m==GLOW){ vec3 a=onA(p),c=onC(p); bool first=abs(length(a.xz)-1.42)+abs(a.y)<abs(length(c.xz)-1.24)+abs(c.y); float tail=exp(-1.1*behind(first?a:c,first?pearl.x:pearl.y)); k.a=mix(vec3(.30,.80,.76),vec3(.02,.50,.48),tail); k.glow*=.55*(1.-tail); } }',
  },
};
