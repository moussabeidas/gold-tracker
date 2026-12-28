// The sand, sky and light of the Gold screen, drawn on the graphics chip.
// The crest IS the chart: every column of pixels reads its height from the
// price ridge (lib/ridge.ts), handed over as a 1024-wide texture (uR).
// Lengths are in points, measured from the top left of the screen.

export const VERTEX = `#version 300 es
in vec2 p;
void main(){gl_Position=vec4(p,0.,1.);}`;

export const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes;uniform float uS,uT,uBase,uW;uniform highp sampler2D uR;
uniform vec3 uTop,uMid,uHor,uSunC,uAmb,uL;uniform vec2 uSun;uniform float uDisc,uStars;
out vec4 o;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+17.1;a*=.5;}return s;}
// Height of the crest above the sand line. Stored as two bytes per place.
float R(int i){vec2 t=texelFetch(uR,ivec2(i,0),0).rg;return(t.r*65280.+t.g*255.)/65535.*512.-64.;}
float P(float x){x=x<0.?-x:x;x=x>uW?2.*uW-x:x;float u=clamp(x/uW,0.,1.)*1023.;int i=int(u);return mix(R(i),R(min(i+1,1023)),fract(u));}
const float K=.46;
float H(float x,float z){
  if(z>0.)return P(x)*exp(-z/46.);
  float a=-z,e=exp(-a/210.);
  float w=x+a*.62+20.*sin(a*.017+x*.006)*(1.-exp(-a/60.));
  float h=mix(P(x),P(w),smoothstep(0.,46.,a))*e;
  h+=(1.-exp(-a/90.))*(26.*sin(x*.0105-a*.0165+1.1)+8.*sin(x*.027+a*.021));
  float cap=P(x)+K*a*.93;float d=cap-h;            // never hide the price line
  float sb=.05+14.*smoothstep(0.,60.,a);return d>sb?h:cap-sb*exp((d-sb)/sb);
}
vec3 nor(float x,float z){float e=1.1;return normalize(vec3(H(x-e,z)-H(x+e,z),2.*e,H(x,z-e)-H(x,z+e)));}
vec3 sky(vec2 p){
  float t=clamp(p.y/(uBase-70.),0.,1.);
  vec3 c=mix(uTop,uMid,smoothstep(.10,.66,t));c=mix(c,uHor,pow(smoothstep(.42,1.,t),1.7));
  float r=length(p-uSun);
  c+=uSunC*(.62*exp(-r/92.)+.30*exp(-r/230.))*(.35+.65*uDisc);
  c+=uSunC*uDisc*(1.05*smoothstep(21.,18.5,r)*mix(vec3(1.),vec3(1.,.80,.52),clamp((p.y-uSun.y)/40.+.5,0.,1.))+.62*exp(-max(r-18.,0.)/15.));
  if(uStars>0.){vec2 g=p/15.,id=floor(g);float k=h1(id);if(k>.86){vec2 f=fract(g)-.5-.6*(vec2(h1(id+3.1),h1(id+7.7))-.5);
    c+=vec3(1.,.93,.8)*uStars*(.35+.65*h1(id+1.3))*(.7+.3*sin(uT*(1.+k)+k*90.))*smoothstep(.075,.0,length(f))*(1.-smoothstep(.45,.85,t));}}
  return c;
}
float far(float x,float s,float a){return a*(fb(vec2(x*.0042*s+s*9.,s))-.42)+a*.22*sin(x*.011*s+s*4.);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uS;
  float ry=uBase-P(p.x),dy=p.y-ry;
  float sl=(P(p.x+1.)-P(p.x-1.))*.5,ld=abs(dy)/sqrt(1.+sl*sl);
  vec3 c=sky(p);
  // two hazy ranges a long way off
  for(int i=0;i<2;i++){float s=i==0?1.:1.9,y0=uBase-(i==0?96.:64.)-far(p.x,s,i==0?64.:52.);float d=p.y-y0;
    float hz=i==0?.70:.50;vec3 g=mix(uAmb*.55+uSunC*.10,c,hz);g=mix(g,c,.55*smoothstep(0.,90.,d));c=mix(c,g,smoothstep(-.7,.9,d));}
  if(dy>-1.){
    float U=uBase-p.y,x=p.x;
    float zn=-(p.y-ry)/K*1.25-150.;zn=max(zn,-900.);
    float z=zn,st=-zn/46.,pz=zn;bool hit=false;
    for(int i=0;i<47;i++){if(H(x,z)+K*z>=U){hit=true;break;}pz=z;z+=st;if(z>0.){z=0.;}}
    if(hit){float a=pz,b=z;for(int i=0;i<9;i++){float m=.5*(a+b);if(H(x,m)+K*m>=U)b=m;else a=m;}z=b;}else z=0.;
    float hh=H(x,z);vec3 n=nor(x,min(z,-3.));
    float a=-z;
    // wind ripples and grain
    float wr=fb(vec2(x*.018,z*.012))*9.;float rp=(x*.60-z*.20)+wr*2.1;
    float ra=.20*smoothstep(16.,110.,a)*smoothstep(.30,.72,fb(vec2(x*.013+4.,z*.009)));
    n=normalize(n+vec3(cos(rp)*ra,0.,-sin(rp*.5+wr)*ra*.25));
    float gr=h1(floor(p*uS)+.5)-.5;
    // soft shadow towards the sun
    float sh=1.;vec3 L=normalize(uL);
    for(int i=1;i<20;i++){float t=float(i)*float(i)*.95+2.;float q=hh+L.y*t-H(x+L.x*t,z+L.z*t);sh=min(sh,clamp(.5+q/(3.+t*.16),0.,1.));}
    float df=max(dot(n,L),0.)*sh;
    float sk=.45+.55*n.y;
    vec3 alb=vec3(.86,.60,.27)*(1.+gr*.13)*(.90+.2*fb(vec2(x*.03,z*.02)));
    vec3 g=alb*(uSunC*df*2.1+uAmb*sk);
    // light that leaks through the crest, and mica glints
    float near=exp(-length(p-uSun)/170.);
    g+=uSunC*vec3(1.,.74,.36)*exp(-dy/6.5)*(.20*dot(uSunC,vec3(.5))+1.0*near*uDisc);
    vec3 hv=normalize(L+vec3(0.,K,-1.));float sp=pow(max(dot(n,hv),0.),26.);
    g+=uSunC*sp*sh*.55;
    float mk=h1(floor(p*1.6)+3.);g+=uSunC*step(.987,mk)*df*1.2*(.5+.5*sin(uT*1.7+mk*900.))*.75;
    // settle into the dark under the cards
    g*=mix(1.,.40,smoothstep(70.,330.,dy));
    c=mix(c,g,smoothstep(-.8,.8,dy));
  }
  // sand lifting off the crest
  if(dy<0.){float w=fb(vec2(p.x*.02-uT*.35,p.y*.07+uT*.02));c+=uSunC*exp(-ld/9.)*w*w*(.16+.5*exp(-length(p-uSun)/120.));}
  // the price, drawn on the crest
  float al=smoothstep(1.55,.55,ld);
  c+=vec3(1.,.72,.30)*exp(-ld/4.5)*.30;
  c=mix(c,vec3(1.,.945,.76),al);
  float mx=max(max(c.r,c.g),c.b);c=mix(c,vec3(mx)*vec3(1.,.95,.82),smoothstep(.95,2.1,mx)*.62);c=c/(1.+mx*.20)*1.06;
  c+=(h1(gl_FragCoord.xy+fract(uT))-.5)/160.;
  o=vec4(pow(clamp(c,0.,1.),vec3(.94)),1.);
}`;
