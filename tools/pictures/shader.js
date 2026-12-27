// Follows light through a small studio with one object in it, on the graphics card.
// An object is a formula: map(p) says how far the point p is from its nearest surface, and what that surface is made of.
export const HEAD = `#version 300 es
precision highp float; precision highp int;
uniform vec2 uRes; uniform int uFrame; uniform int uZero; uniform vec3 uView; uniform vec3 uCrop;
out vec4 outColor;
#define PI 3.14159265
uvec3 seed;
uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 rnd(){ seed=pcg(seed); return vec3(seed)*(1./4294967296.); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*h*k*(1./6.); }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float box(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float box2(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float ell(vec3 p,vec3 r){ float k0=length(p/r),k1=length(p/(r*r)); return k0*(k0-1.)/k1; }
float cap(vec3 p,vec3 a,vec3 b,float r){ vec3 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
float cone(vec3 p,vec3 a,vec3 b,float ra,float rb){ vec3 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(ra,rb,h); }
// Two balls of different size with a smooth skin over both.
float rcone(vec3 p,vec3 a,vec3 b,float r1,float r2){
  vec3 ba=b-a,pa=p-a; float l2=dot(ba,ba),rr=r1-r2,a2=l2-rr*rr,il2=1./l2,y=dot(pa,ba),z=y-l2; vec3 xx=pa*l2-ba*y; float x2=dot(xx,xx),y2=y*y*l2,z2=z*z*l2,k=sign(rr)*rr*rr*x2;
  if(sign(z)*a2*z2>k) return sqrt(x2+z2)*il2-r2; if(sign(y)*a2*y2<k) return sqrt(x2+y2)*il2-r1; return (sqrt(x2*a2*il2)+y*rr)*il2-r1;
}
float cyl(vec3 p,float h,float r,float e){ vec2 d=vec2(length(p.xz)-r+e,abs(p.y)-h+e); return min(max(d.x,d.y),0.)+length(max(d,0.))-e; }
// The nearer of two things.
vec2 U(vec2 a,vec2 b){ return a.x<b.x?a:b; }
// What things are made of. Their colours are in look().
#define ENAMEL 1.
#define GUM 2.
#define STEEL 3.
#define GOLD 4.
#define CLEAR 5.
#define DARK 7.
#define GLOW 8.
#define PULP 9.
#define DENTIN 10.
#define SOFT 11.
#define TITAN 12.
#define YELLOW 13.
#define MIRROR 14.
#define DROP 15.
#define LIP 16.
#define STAR 17.
#define DIM 18.
#define IVORY 19.
#define SHADOW 20.
`;
export const PARTS = `
// A back tooth: a soft square crown with four rounded cusps, a narrow neck and two short roots.
float crown(vec3 p){
  float n=smoothstep(-.42,.25,p.y); vec3 q=p; q.xz/=mix(.80,1.,n);
  float d=box(q-vec3(0.,.16,0.),vec3(.66,.46,.54),.33);
  vec3 c=vec3(abs(q.x)-.345,q.y-.50,abs(q.z)-.27);
  d=smin(d,ell(c,vec3(.31,.30,.27)),.22);
  d=smax(d,-ell(q-vec3(0.,.83,0.),vec3(.15,.20,.60)),.22);
  d=smax(d,-ell(q-vec3(0.,.86,0.),vec3(.60,.17,.12)),.20);
  return d*.86;
}
float roots(vec3 p){
  vec3 q=vec3(abs(p.x),p.y,p.z*.80);
  float bend=.10*sin(clamp((-q.y-.15)*2.4,0.,PI));
  q.x-=bend;
  return rcone(q,vec3(.31,-.10,0.),vec3(.335,-.93,0.),.315,.120)*.9;
}
float tooth(vec3 p){ return smin(crown(p),roots(p),.26); }
// A front tooth that hangs down: neck at the top, biting edge at the bottom. s: half its size.
float front(vec3 p,vec3 s){
  float v=clamp(p.y/s.y,-1.2,1.2); float w=mix(1.,.70,smoothstep(-.30,1.15,v));
  float sil=box2(vec2(p.x/w,p.y),s.xy,s.x*.40);
  float ahead=s.z*(1.-.26*(p.x*p.x)/(s.x*s.x)-.16*v*v+.022*cos(9.4*p.x/s.x)*smoothstep(.4,-.8,v));
  float back=-s.z*mix(1.,.10,smoothstep(.7,-1.1,v));
  return smax(sil,max(p.z-ahead,back-p.z),s.x*.42)*.72;
}
// A whole front tooth that stands on one root, biting edge at the top.
float incisor(vec3 p){
  float v=clamp((p.y-.36)/.62,-1.2,1.2); float w=mix(1.,.62,smoothstep(.45,-1.10,v));
  float sil=box2(vec2(p.x/w,p.y-.36),vec2(.47,.62),.20);
  float ahead=.33*(1.-.30*(p.x*p.x)/.22-.20*v*v+.020*cos(20.*p.x)*smoothstep(-.3,.9,v)); float back=-.33*mix(1.,.12,smoothstep(-.6,1.1,v));
  float c=smax(sil,max(p.z-ahead,back-p.z),.20)*.72;
  vec3 q=vec3(p.x*1.02,p.y,p.z*.94); return smin(c,rcone(q,vec3(0.,-.14,0.),vec3(.03,-1.02,-.04),.275,.105)*.9,.20);
}
// A drop of liquid.
float drop(vec3 p,float r1,float r2,float h){
  vec2 q=vec2(length(p.xz),p.y); q.x+=.075*smoothstep(.12,.55,q.y/h)*smoothstep(1.02,.62,q.y/h);
  float b=(r1-r2)/h,a=sqrt(1.-b*b),k=dot(q,vec2(-b,a)); return k<0.?length(q)-r1:k>a*h?length(q-vec2(0.,h))-r2:dot(q,vec2(a,b))-r1;
}
// Gum over a row of teeth w apart. Its edge is high over every tooth and dips between them. Teeth hang down from it.
float gumRow(vec3 p,float w,float hx,float edge,float top,float z){
  float c=cos(2.*PI*p.x/w); float line=edge-.135*pow(.5-.5*c,1.6);
  float sil=box2(p.xy-vec2(0.,(top+edge)*.5-.15),vec2(hx,(top-edge)*.5+.15),.24); sil=smax(sil,line-p.y,.10);
  float bulge=.050*c*smoothstep(top,edge,p.y)+.05*smoothstep(edge+.05,edge+.30,p.y);
  return smax(sil,abs(p.z)-z-bulge,.20)*.62;
}
// A bracket on the front of a tooth, wire side towards us.
vec2 bracket(vec3 p,float k,float body,float tie){
  p/=k; float pad=box(p-vec3(0.,0.,.02),vec3(.175,.155,.045),.04);
  float mid=box(p-vec3(0.,0.,.09),vec3(.135,.10,.075),.03);
  vec3 q=vec3(abs(p.x)-.085,abs(p.y)-.125,p.z-.145); float wing=box(q,vec3(.055,.062,.040),.026);
  float d=min(smin(pad,mid,.03),wing);
  d=smax(d,-box(p-vec3(0.,0.,.19),vec3(.5,.032,.075),.01),.012);
  float ring=length(vec2(box2(p.xy,vec2(.158,.150),.085),p.z-.098))-.034;
  return U(vec2(d*k,body),vec2(ring*k*.95,tie));
}
// A titanium screw that points down.
float screw(vec3 p,float top,float bottom,float r){
  float h=clamp((p.y-bottom)/(top-bottom),0.,1.); float a=atan(p.z,p.x); float core=mix(r*.52,r,pow(h,.6));
  float w=fract(p.y/.17+a/(2.*PI))-.5; float thread=.060*smoothstep(.5,.0,abs(w)*1.25)*smoothstep(-.02,.10,h)*smoothstep(1.02,.90,h);
  float d=length(p.xz)-core-thread; d=smax(d,p.y-top,.03); d=smax(d,bottom-p.y,.12); return d*.62;
}
// Bends space, so that a straight row runs round a horseshoe that faces us: (along, up, outwards).
vec3 bend(vec3 p,float r,float open){ if(p.z>0.) return vec3(r*atan(p.x,p.z),p.y,length(p.xz)-r); return vec3(sign(p.x)*(r*PI*.5-p.z),p.y,abs(p.x)-r+open*p.z); }
// One side of a jaw: five narrow teeth and then broad ones. b is in bent space, teeth point up from y=0.
float jaw(vec3 b,float h,float last){
  float t=abs(b.x),n,w,x; if(t<1.){ w=.2; n=floor(t/w); x=t-(n+.5)*w; } else { w=.30; n=5.+min(floor((t-1.)/w),last-5.); x=t-1.-(n-4.5)*w; }
  float back=smoothstep(1.5,4.5,n); float hh=h*(n==1.?.90:n==2.?1.03:mix(1.,.76,back)); float d=mix(.085,.155,back);
  float up=smoothstep(0.,hh,b.y); vec3 q=vec3(x/mix(.82,1.,smoothstep(-.05,hh*.6,b.y)),b.y,b.z/mix(1.,mix(.50,1.,back),up));
  float f=box(q-vec3(0.,hh*.5-.12,0.),vec3(w*.5-.002,hh*.5+.12,d),mix(.075,.085,back));
  if(n>2.) f=smax(f,-(length(vec2(q.z,(q.y-hh-.035)*.9))-.085),.07);
  return f*.55;
}
// A flat plate with rounded corners.
float slab(vec3 p,vec3 b,float corner,float k){ return smax(box2(p.xy,b.xy,corner),abs(p.z)-b.z,k); }
// The stump a cap sits on.
float stump(vec3 p,float r,float h){ float w=mix(r,r*.66,smoothstep(-h,h,p.y)); return smin(box(vec3(p.x,p.y,p.z*1.14),vec3(w,h,w),r*.52),ell(p-vec3(0.,-h,0.),vec3(r*1.12,h*.5,r)),.08)*.74; }
// A sparkle.
float star4(vec3 p,float r){ p=abs(p); float z=p.z; vec2 q=p.xy/r; float d=(pow(q.x+1e-4,.62)+pow(q.y+1e-4,.62)-1.)*r*.42; return smax(d,z-r*.20*(1.-clamp(length(q)*.8,0.,.85)),r*.10)*.55; }
`;
// What the materials look like: colour, roughness, metal or not, a clear coat, and light of its own.
export const MATERIALS = `
struct Mat{ vec3 a; float rough; float metal; float coat; float coatRough; vec3 glow; };
Mat look(float m,vec3 p){
  Mat k=Mat(vec3(.955,.950,.935),1.,0.,.055,.045,vec3(0.));
  if(m==GUM) k=Mat(vec3(.90,.30,.31),1.,0.,.05,.16,vec3(0.));
  if(m==LIP) k=Mat(vec3(.86,.115,.185),1.,0.,.07,.14,vec3(0.));
  if(m==STEEL) k=Mat(vec3(.84,.87,.88),.16,1.,0.,0.,vec3(0.));
  if(m==MIRROR) k=Mat(vec3(.88,.96,.96),.02,1.,0.,0.,vec3(0.));
  if(m==TITAN) k=Mat(vec3(.64,.69,.71),.24,1.,0.,0.,vec3(0.));
  if(m==GOLD) k=Mat(vec3(.003,.335,.305),1.,0.,.06,.10,vec3(0.));
  if(m==DARK) k=Mat(vec3(.006,.030,.034),1.,0.,.045,.05,vec3(0.));
  if(m==GLOW) k=Mat(vec3(.60,1.,.96),1.,0.,.04,.10,vec3(.42,.98,.92)*.80);
  if(m==DIM) k=Mat(vec3(.30,.72,.70),1.,0.,.04,.10,vec3(.10,.42,.40)*.6);
  if(m==PULP) k=Mat(vec3(.95,.20,.14),1.,0.,.05,.12,vec3(.10,.01,.005));
  if(m==DENTIN) k=Mat(vec3(.97,.80,.50),1.,0.,.04,.25,vec3(0.));
  if(m==SOFT) k=Mat(vec3(.66,.90,.88),1.,0.,.045,.12,vec3(0.));
  if(m==YELLOW) k=Mat(vec3(.94,.68,.25),1.,0.,.045,.12,vec3(0.));
  if(m==IVORY) k=Mat(vec3(.99,.88,.66),1.,0.,.075,.06,vec3(.03,.02,.0));
  if(m==SHADOW) k=Mat(vec3(.04,.14,.15),1.,0.,.05,.06,vec3(0.));
  if(m==DROP) k=Mat(vec3(.03,.55,.55),1.,0.,.10,.02,vec3(.0,.08,.08));
  if(m==STAR) k=Mat(vec3(.02,.47,.43),1.,0.,.06,.10,vec3(.0,.10,.09));
  return k;
}
`;
export const MAIN = `
const float R=2.6;
vec2 hitSphere(vec3 o,vec3 d){ float b=dot(o,d),c=dot(o,o)-R*R,h=b*b-c; if(h<0.) return vec2(-1.); h=sqrt(h); return vec2(-b-h,-b+h); }
bool march(vec3 o,vec3 d,out float t,out float m){
  vec2 s=hitSphere(o,d); if(s.y<0.) return false; t=max(s.x,0.); m=0.;
  for(int i=uZero;i<STEPS;i++){ vec2 h=map(o+d*t); if(h.x<.0005){ m=h.y; return true; } t+=h.x*.92; if(t>s.y) return false; }
  return false;
}
vec3 normalAt(vec3 p){ vec3 n=vec3(0.); for(int i=uZero;i<4;i++){ vec3 e=.5773*(2.*vec3((((i+3)>>1)&1),((i>>1)&1),(i&1))-1.); n+=e*map(p+e*.0012).x; } return normalize(n); }
float panel(vec3 d,vec3 c,vec3 up,vec2 s,float soft){ float z=dot(d,c); if(z<=.02) return 0.; vec3 u=normalize(cross(up,c)),v=cross(c,u); vec2 q=vec2(dot(d,u),dot(d,v))/z; return smoothstep(soft,-soft,box2(q,s,.12)); }
// The studio: one big soft lamp high on the left, mint walls on the left, peach walls on the right.
vec3 env(vec3 d){
  vec3 wall=mix(vec3(.40,.66,.66),vec3(.86,.64,.55),smoothstep(-.75,.85,d.x));
  vec3 c=mix(wall*.24,wall*.62+vec3(.06),smoothstep(-.85,.9,d.y));
  c+=vec3(1.,.975,.94)*11.*panel(d,normalize(vec3(-.62,.70,.64)),vec3(0.,1.,0.),vec2(.46,.38),.05);
  c+=vec3(1.,.93,.88)*5.*panel(d,normalize(vec3(.96,.28,-.20)),vec3(0.,1.,0.),vec2(.20,.85),.06);
  c+=vec3(.72,1.,.97)*3.2*panel(d,normalize(vec3(-.95,.05,-.32)),vec3(0.,1.,0.),vec2(.16,.80),.06);
  c+=vec3(1.)*1.5*panel(d,normalize(vec3(.30,.95,.30)),vec3(0.,0.,1.),vec2(.7,.5),.25);
  return c;
}
${MATERIALS}vec3 ball(){ vec3 r=rnd(); float z=2.*r.x-1.,a=2.*PI*r.y,s=sqrt(1.-z*z); return vec3(s*cos(a),s*sin(a),z)*pow(r.z,1./3.); }
vec4 trace(vec3 o,vec3 d){
  vec3 L=vec3(0.),T=vec3(1.); bool straight=true;
  for(int b=uZero;b<9;b++){
    float t,m; if(!march(o,d,t,m)){ if(straight) return vec4(L,1.-dot(T,vec3(.3333))); L+=T*env(d); break; }
    vec3 p=o+d*t,n=normalAt(p); if(dot(n,d)>0.) n=-n;
    float c=clamp(-dot(n,d),0.,1.); vec3 r=rnd();
    if(m==CLEAR){
      float F=.06+.94*pow(1.-c,4.);
      if(r.x<F){ d=normalize(reflect(d,n)+.02*ball()); o=p+n*.004; straight=false; }
      else { T*=mix(vec3(.62,.93,.92),vec3(.92,.99,.99),c); o=p+d*(.013/max(c,.09)); }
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
  return vec4(min(L,vec3(12.)),1.);
}
void main(){
  seed=uvec3(uvec2(gl_FragCoord.xy),uint(uFrame)); rnd();
  vec4 sum=vec4(0.);
  for(int s=uZero;s<SPP;s++){
    vec3 j=rnd(); vec2 g=sqrt(-2.*log(max(j.x,1e-5)))*vec2(cos(2.*PI*j.y),sin(2.*PI*j.y))*.45;
    vec2 u=(2.*(gl_FragCoord.xy+g)-uRes)/uRes.y;
    vec3 f=normalize(-uView),x=normalize(cross(f,vec3(0.,1.,0.))),y=cross(x,f);
    u=uCrop.xy+u*uCrop.z; vec3 o=-f*9.; vec3 d=normalize(f+(x*u.x+y*u.y)/9.);
    sum+=trace(o,d);
  }
  outColor=sum/float(SPP);
}`;

// What happens to the two half pictures. Bright light is pressed together first, so that one bright dot does not count for everything.
const SHEETS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uSheet0,uSheet1; uniform float uPasses,uWhich; out vec4 outColor;
vec4 at(sampler2D s,ivec2 p){ return texelFetch(s,clamp(p,ivec2(0),textureSize(s,0)-1),0); }
`;
export const FINISH = {
  sum: `${SHEETS}void main(){ ivec2 p=ivec2(gl_FragCoord.xy); outColor=(at(uSheet0,p)+at(uSheet1,p))/uPasses; }`,
  // One half, pressed, and how much chance there is around each point.
  press: `${SHEETS}
vec3 press(vec4 c){ vec3 v=max(c.rgb/(uPasses*.5),0.); return sqrt(v/(1.+v)); }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); float v=0.,n=0.;
  for(int y=-3;y<=3;y++) for(int x=-3;x<=3;x++){ vec3 d=press(at(uSheet0,p+ivec2(x,y)))-press(at(uSheet1,p+ivec2(x,y))); float w=exp(-float(x*x+y*y)/6.); v+=w*dot(d,d)/6.; n+=w; }
  outColor=vec4(press(uWhich<.5?at(uSheet0,p):at(uSheet1,p)),sqrt(v/n));
}`,
  // Points whose surroundings look the same are put together. Each half decides for the other one, so chance cannot vote for itself.
  clean: `${SHEETS}
const int FAR_=6,NEAR=2;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); vec4 a[25],b[25]; int n=0;
  for(int j=-NEAR;j<=NEAR;j++) for(int i=-NEAR;i<=NEAR;i++){ a[n]=at(uSheet0,p+ivec2(i,j)); b[n]=at(uSheet1,p+ivec2(i,j)); n++; }
  vec3 c=.5*(a[12].rgb+b[12].rgb);
  // The background has no chance in it and stays as it is.
  if(a[12].a>4e-5){
    vec3 sa=vec3(0.),sb=vec3(0.); float na=0.,nb=0.;
    for(int y=-FAR_;y<=FAR_;y++) for(int x=-FAR_;x<=FAR_;x++){
      ivec2 o=p+ivec2(x,y); float da=0.,db=0.; vec3 ca,cb; n=0;
      for(int j=-NEAR;j<=NEAR;j++) for(int i=-NEAR;i<=NEAR;i++){
        vec4 u=at(uSheet0,o+ivec2(i,j)),w=at(uSheet1,o+ivec2(i,j)); if(n==12){ ca=u.rgb; cb=w.rgb; }
        float here=a[n].a*a[n].a,there=u.a*u.a,low=3.*(here+min(here,there)),all=1./(2e-6+.36*(here+there)); vec3 ea=a[n].rgb-u.rgb,eb=b[n].rgb-w.rgb;
        da+=(dot(ea,ea)-low)*all; db+=(dot(eb,eb)-low)*all; n++;
      }
      float wa=exp(-max(0.,da/75.)),wb=exp(-max(0.,db/75.)); sa+=wb*ca; na+=wb; sb+=wa*cb; nb+=wa;
    }
    c=.5*(sa/na+sb/nb);
  }
  c*=c; outColor=vec4(c/max(1.-c,1e-4),1.);
}`,
};
