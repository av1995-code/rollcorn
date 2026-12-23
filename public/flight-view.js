// Hang Time's picture: the stadium, the players and the ball, drawn in 3D with WebGL2. It reads the flight (flight.js) and
// never changes it. hang-time.js paints the finished frame onto its own canvas and draws the scoreboard over it.
// Yards; x right, y up, z downfield. Everything is sent to the card relative to the camera's own z, so a long punt stays sharp.
(function () {
  "use strict";
  var K = window.RCFlight;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function hash(n) { var s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }

  // ---------- shaders
  var HEAD = "#version 300 es\nprecision highp float;precision highp int;\n";
  var LIGHT = [
    "uniform vec4 uPt;uniform vec3 uPtC;uniform vec3 uKey,uKeyC,uFillC,uRimC,uSkyA,uGndA,uFog,uCam;uniform float uFogD,uT,uRain,uSnow,uBlack,uHot;",
    "uniform highp sampler2DShadow uSh;uniform mat4 uShM;uniform float uShOn;",
    "float shade(vec3 p,vec3 n){if(uShOn<.5)return 1.;vec4 q=uShM*vec4(p+n*.05,1.);vec3 s=q.xyz*.5+.5;if(s.x<.01||s.y<.01||s.x>.99||s.y>.99||s.z>1.)return 1.;",
    " float a=0.;if(uShOn<1.5){for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)-.5,float(i>>1)-.5)*.0013;a+=texture(uSh,vec3(s.xy+o,s.z-.0016));}return a*.25;}",
    " for(int i=0;i<9;i++){vec2 o=vec2(float(i%3)-1.,float(i/3)-1.);a+=texture(uSh,vec3(s.xy+o*.00072,s.z-.0016))*(o.x*o.y==0.?(o.x==o.y?4.:2.):1.);}return a*.0625;}",
    "vec3 fog(vec3 c,vec3 p){float d=length(p-uCam);float f=1.-exp(-d*uFogD);return mix(c,uFog,f*f*.9+f*.1);}",
    "vec3 lit(vec3 p,vec3 n,vec3 al,float gl,float sp){vec3 v=normalize(uCam-p);float s=shade(p,n);",
    " vec3 L2=normalize(vec3(-uKey.x,uKey.y,uKey.z*.6)),L3=normalize(vec3(-uKey.x*1.7,.50,.42));",
    " float d1=max(dot(n,uKey),0.)*s,d2=max(dot(n,L2),0.),d3=max(dot(n,L3),0.);",
    " vec3 amb=mix(uGndA,uSkyA,n.y*.5+.5);float fr=pow(1.-max(dot(n,v),0.),4.);",
    " float under=.62+.38*smoothstep(-.7,.5,n.y);vec3 c=al*(amb*under+uKeyC*d1*1.12+uFillC*d2*.55+uRimC*d3*.42);",
    " float h1=pow(max(dot(n,normalize(uKey+v)),0.),gl)*s,h2=pow(max(dot(n,normalize(L2+v)),0.),gl);",
    " c+=sp*(uKeyC*h1+uFillC*h2)+uRimC*fr*(.16+sp*.6)*(.30+d3*1.4)*smoothstep(-.5,.4,n.y);vec3 q=uPt.xyz-p;float r2=dot(q,q);c+=al*uPtC*uPt.w*(.35+.65*max(dot(n,q*inversesqrt(r2+.01)),0.))/(1.+r2*.035);return c;}",
    "float h11(float n){return fract(sin(n*127.1)*43758.5453);}float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}",
    "float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}",
    "float fbm(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.27+vn(p*4.3+3.)*.15+vn(p*8.7)*.08;}"
  ].join("\n");

  // A surface under four banks of lights: rough or shiny (ro), how much it reflects head on (f0), how open it is (ao), and, for
  // skin, the light that gets through it. A shiny one shows the stadium: the banks, the stands, the grass.
  var SURE = [
    "float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.14159*d*d);}",
    "vec3 around(vec3 r,float ro){float e=r.y,w=.02+ro*.35;vec3 c=mix(uGndA*1.5+uKeyC*vec3(.022,.050,.018),uSkyA*.55,smoothstep(-w,w,e));float st=smoothstep(-.02-w*.3,.05+w*.3,e)*smoothstep(.50+w,.42-w*.3,e);c=mix(c,vec3(.105,.078,.034)*(uKeyC*.55+.12)*(.75+.5*sin(e*46.)*(1.-smoothstep(.1,.35,ro))),st*.85);",
    " float az=atan(r.x,r.z),row=smoothstep(.075+w,.02,abs(e-.60)),bk=smoothstep(.20+w*.8,.10,abs(fract(az*2.228+.12)-.5));return c+uKeyC*row*bk*5.5*step(.22,abs(r.x))/(1.+ro*14.);}",
    "vec3 sure(vec3 p,vec3 n,vec3 v,vec3 al,float ro,float f0,float ao,float skin,float sheen){float s=shade(p,n),nv=max(dot(n,v),.001),a=ro*ro;vec3 c=vec3(0.);",
    " vec3 Ls[4];Ls[0]=uKey;Ls[1]=normalize(vec3(-uKey.x,uKey.y,uKey.z*.6));Ls[2]=normalize(vec3(-uKey.x*1.7,.50,.42));Ls[3]=normalize(vec3(uKey.x*1.5,.62,.80));vec3 Cs[4];Cs[0]=uKeyC*1.10;Cs[1]=uFillC*.62;Cs[2]=uRimC*.46;Cs[3]=uFillC*.40;",
    " for(int i=0;i<4;i++){vec3 l=Ls[i],hv=normalize(l+v);float nl=dot(n,l),vis=i==0?s:mix(1.,ao,.6),d=max(nl,0.);vec3 df=mix(vec3(d),max((vec3(nl)+vec3(.34,.14,.09))/vec3(1.34,1.14,1.09),0.),skin);float k=(ro+1.)*(ro+1.)*.125,g=1./((d*(1.-k)+k)*(nv*(1.-k)+k)*4.);float F=f0+(1.-f0)*pow(1.-max(dot(hv,v),0.),5.);",
    "  c+=Cs[i]*vis*(al*df+min(ggx(max(dot(n,hv),0.),max(a,.012))*g*F,9.)*d);c+=Cs[i]*vis*al*sheen*pow(1.-nv,3.)*(.15+.85*max(nl+.2,0.))*.55;}",
    " vec3 amb=mix(uGndA+uKeyC*vec3(.020,.042,.016),uSkyA,smoothstep(-.9,.9,n.y));c+=al*amb*ao*1.12;vec3 r=reflect(-v,n);float Fr=f0+(max(1.-ro,f0)-f0)*pow(1.-nv,5.);c+=around(r,ro)*Fr*mix(1.,ao,.85);",
    " vec3 q=uPt.xyz-p;float r2=dot(q,q);c+=al*uPtC*uPt.w*(.35+.65*max(dot(n,q*inversesqrt(r2+.01)),0.))/(1.+r2*.035);return c;}"
  ].join("\n");

  var PART_V = HEAD + [
    "layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aU;",
    "layout(location=3) in vec4 i0;layout(location=4) in vec4 i1;layout(location=5) in vec4 i2;layout(location=6) in vec4 iC;layout(location=7) in vec4 iD;",
    "uniform mat4 uVP;out vec3 vP,vN,vL,vU;flat out vec4 vC,vD;",
    "void main(){mat3 m=mat3(i0.xyz,i1.xyz,i2.xyz);vec3 t=vec3(i0.w,i1.w,i2.w);vP=m*aP+t;vec3 s=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));vN=m*(aN/max(s,vec3(1e-8)));vL=aP;vU=aU;vC=iC;vD=iD;gl_Position=uVP*vec4(vP,1.);}"
  ].join("\n");
  var PART_F = HEAD + LIGHT + SURE + [
    "in vec3 vP,vN,vL,vU;flat in vec4 vC,vD;out vec4 o;uniform sampler2D uNum,uArt;uniform vec4 uArtLogo;",
    "void main(){vec3 n=normalize(vN),v=normalize(uCam-vP);int m=int(vC.a+.5);vec3 al=vC.rgb;float gl=18.,sp=.05;vec3 em=vec3(0);",
    " if(vU.z>.5)al=vD.rgb;",
    " if(m==0){float f=vn(vec2(vU.x*22.,vU.y*9.))*.6+vn(vec2(vU.x*50.,vU.y*21.))*.4;n=normalize(n+vec3(f-.5,(f-.5)*.4,.5-f)*.42);al*=.74+.42*f;al*=.70+.30*smoothstep(.0,.16,vL.y)*smoothstep(1.03,.86,vL.y);gl=20.;sp=.09;}",
    " else if(m==1){",                                                                  // jersey: mesh weave, side panel, sleeve yoke, number front and back
    "  float side=smoothstep(.80,.88,abs(vL.x)/max(length(vL.xz),.001));al=mix(al,vD.rgb,side*step(vL.y,.62));al=mix(al,vD.rgb,smoothstep(.90,.93,vL.y));",
    "  float k=vD.a;if(k>-.5&&abs(vL.z)>.12){vec2 q=vec2(-vL.x*sign(vL.z),vL.y-.52)/vec2(.92,.52)+.5;if(q.x>.05&&q.x<.95&&q.y>.05&&q.y<.95){float c=mod(k,8.),r=floor(k/8.);float a=texture(uNum,vec2((c+q.x)/8.,(r+1.-q.y)/4.)).a;al=mix(al,vD.rgb,a);}}",
    "  float fold=vn(vec2(vL.x*5.+vL.y*4.,vL.y*8.))*.65+vn(vec2(vL.x*13.-vL.y*6.,vL.y*19.))*.35;n=normalize(n+vec3(fold-.5,(fold-.5)*.5,fold-.5)*.62);al*=.70+.42*fold;al*=.62+.38*smoothstep(-.02,.30,vL.y);gl=26.;sp=.10;}",
    " else if(m==2){",                                                                  // helmet: shell, center stripe, the face behind the cage
    "  float st=smoothstep(.13,.11,abs(vL.x))*step(-.2,vL.y);al=mix(al,vD.rgb,st*step(-.6,vL.z));al=mix(al,vC.rgb,smoothstep(.055,.04,abs(vL.x))*st);",
    "  float face=smoothstep(.46,.50,vL.z)*smoothstep(.30,.26,vL.y)*smoothstep(-.80,-.74,vL.y);al=mix(al,vec3(.035,.025,.02),face);",
    "  al=mix(al,vec3(.42,.27,.19),face*smoothstep(.16,.10,abs(vL.y+.18)));float ear=length(vec2(vL.y+.12,vL.z-.02));al*=1.-.75*smoothstep(.10,.07,ear)*step(.6,abs(vL.x));",
    "  gl=90.;sp=.85*(1.-face);vec3 r=reflect(-v,n);em+=(1.-face)*vec3(.9,.95,1.)*smoothstep(.90,.985,r.y*.8+.25*sin(r.x*9.)*.3+.22)*.35*(uKeyC.r*.4);}",
    " else if(m==3){",                                                                  // the ball: pebbled leather, stripes, laces
    "  float a=atan(vL.y,vL.x),z=vL.z;vec2 g=vec2(a*13.,z*22.);vec2 c=fract(g+vec2(.5*mod(floor(g.y),2.),0.))-.5;float b=smoothstep(.45,.1,length(c));al*=.80+.28*b;n=normalize(n+vN*0.+.12*vec3(c.x,c.y,0.));",
    "  float w=smoothstep(.055,.045,abs(abs(z)-.62))*step(.0,sin(a)+.999);al=mix(al,vD.rgb,w);",
    "  float seam=min(abs(abs(a-1.5708)-0.),min(abs(a+1.5708),min(abs(a),3.14159-abs(a))));al*=1.-.55*smoothstep(.03,.012,seam)*step(abs(z),.93);",
    "  float up=abs(a-1.5708);float lace=smoothstep(.045,.035,up)*step(abs(z),.36);float cr=smoothstep(.20,.18,up)*step(abs(z),.34)*smoothstep(.36,.28,abs(fract(z*11.)-.5)*1.);",
    "  float lc=max(lace,cr);al=mix(al,vec3(.93),lc);gl=34.;sp=.32;em+=vD.rgb*max(0.,vD.a)*(.25+.75*pow(1.-max(dot(n,v),0.),2.));}",
    " else if(m==4){em=al*vD.a;al*=.1;}",
    " else if(m==5){gl=60.;sp=.45;al*=.9+.15*vn(vL.xy*9.);}",
    " else if(m==10){vec2 g=vec2(vL.x,vL.z)*vD.a;vec2 c=abs(fract(g)-.5);al=mix(al*.35,al*1.7,smoothstep(.30,.48,max(c.x,c.y))*(1.-smoothstep(.2,.9,length(fwidth(g)))));al=mix(al,vD.rgb,smoothstep(.012,.0,abs(length(vL.xz)-.28)));sp=.05;gl=8.;}",      // a trampoline's bed
    " else if(m==11){float f=vn(vL.xy*vec2(5.,3.)+vC.r*9.)+.5*vn(vL.xy*vec2(13.,9.));n=normalize(n+(f-.7)*vec3(.10,.16,.06));float seam=smoothstep(.030,.014,abs(abs(vL.x)-.70));al*=1.-.45*seam;al=mix(al,vD.rgb,smoothstep(.02,.0,abs(abs(vL.y)-.55)-.035));al*=.86+.2*f;gl=30.;sp=.34;}",      // a vinyl pad
    " else if(m==12){float k=step(.5,fract(vU.x*vD.a));al=mix(vC.rgb,vD.rgb,k);al*=.80+.3*vn(vL.xz*7.);sp=.04;gl=9.;}",      // striped canvas
    " else if(m==6){if(vU.z<.5){vec2 g=vec2(vU.x*12.,vU.y*15.);vec2 c=fract(g)-.5;float d=1.-smoothstep(.25,.62,length(c*vec2(1.,1.1)));al*=.52+.62*d;n=normalize(n+vec3(c.x,c.y*.8,c.x)*.5);gl=50.;sp=.55*d;em=al*(.38+vD.a);}else{al*=.6+.6*vU.y;sp=.08;em=al*.12;}}",
    " else if(m==13){float an=atan(vL.y,vL.x),pan=smoothstep(.012,.0,abs(fract(vL.z*4.5)-.5)*.22)+smoothstep(.02,.0,abs(fract(an*1.9099)-.5)*.42);float az=abs(vL.z);al=mix(al,vD.rgb,smoothstep(.79,.80,az)*smoothstep(.87,.86,az)+smoothstep(.625,.63,az)*smoothstep(.65,.645,az));al*=1.-.35*min(pan,1.);",      // the blimp: panels, gold bands, the mark on each side
    "  vec2 q=vec2(.5+vL.z*sign(vL.x)/1.02,.5-(vL.y-.02)/(1.02*uArtLogo.w*2.92));if(q.x>.01&&q.x<.99&&q.y>.02&&q.y<.98){vec4 L=texture(uArt,uArtLogo.xy+q*vec2(uArtLogo.z,uArtLogo.z*uArtLogo.w));al=mix(al,L.rgb*.85,L.a);em+=L.rgb*L.a*.34;}gl=46.;sp=.40;}",
    " else if(m==7){float s=step(.5,fract(atan(vL.x,vL.z)*2.55+.25));al=mix(vec3(.03),vec3(.92),s);if(vD.a>.5)al=vC.rgb;}",
    " else if(m==8){float f=pow(1.-abs(dot(n,v)),2.2);em=al*(f*3.2+.12);al*=.05;gl=120.;sp=.9;}",
    " else if(m==9){float r=vL.y;float s=step(.5,fract(r*2.+atan(vL.x,vL.z)*.16));al=mix(al,vD.rgb,s);sp=.18;gl=30.;}",
    " vec3 c=sure(vP,n,v,al,clamp(pow(2./(gl+2.),.27),.12,.95),.018+.06*sp,1.,0.,m==0?.3:0.)+em;if(uSnow>.01&&m!=3&&m!=4&&m!=8&&m!=6)c=mix(c,(uSkyA+uKeyC*.8)*.85,uSnow*smoothstep(.62,.9,n.y)*.55);",
    " o=vec4(fog(c,vP),m==3?0.:clamp(length(vP-uCam)/300.,.004,1.));}"
  ].join("\n");
  // The players: one body (athlete.js), bent at the joints here. Each man has a row in uMen: three rows of a matrix for every
  // bone, then his colors. The cloth, the leather and the shell are worked out from where a point is on the body.
  var MEN_IN = "layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aK;layout(location=3) in vec4 aB;layout(location=4) in vec4 aW;layout(location=5) in float iRow;uniform highp sampler2D uMen;uniform mat4 uVP;" +
    "void bent(out vec4 a,out vec4 b,out vec4 c){a=b=c=vec4(0.);int r=int(iRow+.5);for(int i=0;i<4;i++){float w=aW[i];if(w<.001)continue;int k=int(aB[i]+.5)*3;a+=w*texelFetch(uMen,ivec2(k,r),0);b+=w*texelFetch(uMen,ivec2(k+1,r),0);c+=w*texelFetch(uMen,ivec2(k+2,r),0);}}";
  var MEN_V = HEAD + MEN_IN + "out vec3 vP,vN,vB;out float vA;flat out float vM;flat out vec4 vC0,vC1,vC2,vC3,vC4,vC5,vC6,vC7,vC8;" +
    "vec4 kit(int k){return texelFetch(uMen,ivec2(45+k,int(iRow+.5)),0);}" +
    "void main(){vec4 a,b,c;bent(a,b,c);vec4 p=vec4(aP,1.);if(kit(4).a>.5&&aK.y>6.5&&aK.y<7.5)p.xyz=vec3(0.,1.842,.012)+(aP-vec3(0.,1.850,.034))*vec3(.835,.86,.80);vP=vec3(dot(a,p),dot(b,p),dot(c,p));vN=vec3(dot(a.xyz,aN),dot(b.xyz,aN),dot(c.xyz,aN));vB=aP;vA=aK.x;vM=aK.y;vC0=kit(0);vC1=kit(1);vC2=kit(2);vC3=kit(3);vC4=kit(4);vC5=kit(5);vC6=kit(6);vC7=kit(7);vC8=kit(8);gl_Position=uVP*vec4(vP,1.);}";
  var MEN_DEPTH_V = HEAD + MEN_IN + "void main(){vec4 a,b,c;bent(a,b,c);vec4 p=vec4(aP,1.);gl_Position=uVP*vec4(dot(a,p),dot(b,p),dot(c,p),1.);}";
  var MEN_F = HEAD + LIGHT + SURE + [
    "in vec3 vP,vN,vB;in float vA;flat in float vM;flat in vec4 vC0,vC1,vC2,vC3,vC4,vC5,vC6,vC7,vC8;out vec4 o;uniform sampler2D uNum;",
    // a height, in yards, pushed into the normal
    "vec3 bump(vec3 n,vec3 p,float h){vec3 dx=dFdx(p),dy=dFdy(p),r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g);}",
    "float band(float x,float a,float b){float w=fwidth(x)*.7+1e-5;return smoothstep(a-w,a+w,x)*smoothstep(b+w,b-w,x);}",
    "float digits(vec2 q,float k){if(q.x<.03||q.x>.97||q.y<.03||q.y>.97)return 0.;return texture(uNum,vec2((mod(k,8.)+q.x)/8.,(floor(k/8.)+1.-q.y)/4.)).a;}",
    "void main(){vec3 n=normalize(vN),v=normalize(uCam-vP),b=vB,al=vC0.rgb;int m=int(vM+.5);bool bare=vC4.a>.5;if(bare&&m>7)discard;if(dot(n,v)<0.)n=-n;float s=b.x<0.?-1.:1.,ax=abs(b.x),seed=vC1.a,num=vC0.a,ro=.82,f0=.035,skin=0.,sheen=0.,h=0.,px=length(fwidth(b));",
    " float t=(ax-.235)*.6198-(b.y-1.535)*.7848,fine=1.-smoothstep(.0015,.005,px),mid=1.-smoothstep(.006,.022,px);float ang=atan(b.x,b.z);",
    " if(m==0){",                                         // jersey: mesh cloth, stripes on the sleeve, a trim at the neck, the number
    "  float slv=smoothstep(.255,.275,ax);al=mix(al,vC1.rgb,slv*max(band(t,.085,.105),band(t,.122,.142)));float nk=length(vec2(b.x,b.z+.01));al=mix(al,vC1.rgb,step(1.56,b.y)*smoothstep(.108,.104,nk));",
    "  bool back=b.z<0.;vec2 q=back?vec2(b.x/.285+.5,(b.y-1.285)/.245):vec2(-b.x/.235+.5,(b.y-1.275)/.205);float d=digits(q,num)*step(ax,.17);float rim=clamp(digits(q+vec2(.022,0.),num)+digits(q-vec2(.022,0.),num)+digits(q+vec2(0.,.026),num)+digits(q-vec2(0.,.026),num),0.,1.)*step(ax,.17);al=mix(al,vC5.rgb,(rim-d)*.0+0.);al=mix(al,vC1.rgb,d);",
    "  float low=smoothstep(1.42,1.16,b.y),pit=smoothstep(.10,.20,ax)*smoothstep(1.58,1.40,b.y);float f1=vn(vec2(ang*2.1+b.y*8.+seed,b.y*15.-ang*1.6)),f2=vn(vec2(b.x*16.+b.y*22.*s,b.y*13.-b.z*8.+seed*3.)),f3=vn(vec2(ang*5.,b.y*44.+seed));",
    "  h=(pow(1.-abs(f1*2.-1.),2.)*.016*(.25+low)+pow(1.-abs(f2*2.-1.),2.)*.012*(.3+pit)+f3*.004*low)*(1.-.75*d);h+=.0011*d;",
    "  vec2 g=vec2(ang*46.,b.y*210.);h+=fine*.0004*smoothstep(.5,.1,length(fract(g)-.5));al*=1.-.16*fine*smoothstep(.36,.18,length(fract(g)-.5))*(1.-d);sheen=.5;ro=.74;}",
    " else if(m==1){",                                    // pants: tight and a little shiny, a stripe down the side, a belt
    "  al=vC2.rgb;float side=abs(b.z+.004+.02*smoothstep(.6,1.,b.y))/max(.02,1.);float out1=smoothstep(.05,.09,ax-.045*step(b.y,.95));al=mix(al,vC0.rgb,out1*band(side,-1.,.017)*smoothstep(.128,.145,ax+.05*smoothstep(.95,.5,b.y)));",
    "  float belt=band(b.y,1.083,1.118);float f1=vn(vec2(b.x*30.+b.y*11.*s,b.y*26.+b.z*22.+seed)),f2=vn(vec2(b.y*52.+b.z*20.,ax*20.+seed));float crease=smoothstep(.13,.0,abs(b.y-.985))+smoothstep(.10,.0,abs(b.y-.60))*step(b.z,.02);",
    "  h=pow(1.-abs(f1*2.-1.),2.)*.0065*(.25+crease)+f2*.0028*(.2+crease);al=mix(al,vec3(.018),belt);if(b.z>0.)al=mix(al,vec3(.55,.55,.56),belt*band(b.x,-.022,.022)*(1.-band(b.x,-.014,.014)*band(b.y,1.092,1.109)));",
    "  float dirt=smoothstep(.50,.80,vn(vec2(ang*3.+seed*7.,b.y*9.))+.55*smoothstep(.72,.50,b.y)-.18);al=mix(al,al*.35+vec3(.020,.028,.008),dirt*.55);sheen=.35;ro=mix(.55,.35,belt);f0=.045;}",
    " else if(m==2){",                                    // arm: skin, with a sleeve or a wrist band on some
    "  al=vC8.rgb;skin=1.;float cov=mod(floor(seed*7.+step(0.,b.x)),3.);if(cov<.5&&t<.60){al=vC0.rgb*.9+.01;skin=0.;sheen=.5;ro=.7;float f=vn(vec2(t*70.,b.z*40.+seed));h=f*.0022;}else if(cov<1.5&&band(t,.565,.612)>.5){al=mix(vec3(.72),vC1.rgb,step(.5,fract(seed*5.)));skin=0.;ro=.9;}",
    "  if(skin>.5){ro=.42;al*=.90+.20*vn(b.xy*34.);h=.0009*vn(vec2(t*60.,b.z*70.));}}",
    " else if(m==3){float pq=(ax-.235)*.7848+(b.y-1.535)*.6198;al=mix(vC7.rgb,vC1.rgb,step(.0,pq-.004)*band(t,.668,.712)*.9);h=.0018*vn(vec2(t*120.,b.z*120.));ro=.48;f0=.05;if(t<.622)al=mix(vC7.rgb,vC1.rgb,.85);}",
    " else if(m==4){",                                    // leg: skin above, the sock below, with its band
    "  float k=smoothstep(.299,.303,b.y);al=mix(vC3.rgb,vC8.rgb,k);skin=k;al=mix(al,vC1.rgb,max(band(b.y,.262,.274),band(b.y,.238,.250)));ro=mix(.92,.45,k);sheen=.4*(1.-k);h=mix(.0011*step(.5,fract(ang*13.)),.0006*vn(b.xy*60.),k)*fine+.0025*vn(vec2(b.y*46.,ang*2.+seed))*(1.-k)*smoothstep(.22,.08,b.y);}",
    " else if(m==5){",                                    // shoe
    "  al=vec3(.022);float sole=smoothstep(.030,.026,b.y);al=mix(al,vC1.rgb,band(b.z*.62+b.y,.075,.092)*step(.034,b.y)+band(b.z*.62+b.y,.103,.114)*step(.034,b.y));al=mix(al,vec3(.62),sole);float lace=smoothstep(.026,.020,abs(ax-.121))*step(.05,b.z)*step(b.z,.125)*step(.055,b.y);al=mix(al,vec3(.55)*step(.45,fract(b.z*62.)),lace*mid);ro=.38;f0=.05;}",
    " else if(m==6){",                                    // face
    "  al=vC8.rgb;skin=1.;ro=.40;vec2 e=vec2(ax-.034,b.y-1.840);float ey=smoothstep(.0125,.0100,length(e*vec2(.72,1.35)))*step(.10,b.z);al=mix(al,vec3(.62,.60,.57),ey);al=mix(al,vec3(.02,.012,.01),ey*smoothstep(.0062,.0050,length(e)));al*=1.-.62*band(b.y+.18*(ax-.034),1.862,1.871)*step(.09,b.z)*step(ax,.062);",
    "  float lip=band(b.y,1.760,1.779)*step(ax,.026)*step(.10,b.z);al=mix(al,al*vec3(.72,.42,.40),lip*.8);al=mix(al,al*.28,smoothstep(.55,.9,vn(b.xy*160.))*.55*step(b.y,1.785)*step(.03,b.z)*step(.5,fract(seed*3.7)));al=mix(al,vec3(.012),band(b.y,1.809,1.821)*band(ax,.028,.062)*step(.09,b.z));if(ey>.5)ro=.12;}",
    " else if(m==7&&bare){al=vC4.rgb;ro=.85;h=.004*vn(b.xy*90.);}",      // a cap, or hair
    " else if(m==7){",                                    // helmet: a hard gloss shell with stripes, and padding inside
    "  float in1=step(length((b-vec3(0.,1.850,.034))/vec3(.124,.133,.150)),1.);al=vC4.rgb;float up=step(1.86,b.y);al=mix(al,vC5.rgb,max(band(ax,-1.,.0135),band(ax,.021,.030))*step(b.z,.158));float ear=length(vec2(b.y-1.822,b.z-.030));al=mix(al,vec3(.004),smoothstep(.0165,.0140,ear)*step(.10,ax));",
    "  al=mix(al,vC6.rgb,smoothstep(.008,.006,length(vec2(b.y-1.79,b.z-.085)))*step(.10,ax));al=mix(al,vec3(.015),in1);ro=mix(.16,.9,in1);f0=mix(.055,.02,in1);h=in1*.004*vn(b.yz*80.);}",
    " else if(m==8){al=vC6.rgb;ro=.28;f0=.06;}",
    " else{al=vec3(.60);ro=.6;}",
    " if(h!=0.&&mid>.01)n=bump(n,vP,h*1.32*mid);",
    " vec3 c=sure(vP,n,v,al,ro,f0,vA,skin,sheen);if(uSnow>.01)c=mix(c,(uSkyA+uKeyC*.8)*.85,uSnow*smoothstep(.70,.95,normalize(vN).y)*.40);",
    " c*=mix(1.,.90+.10*vA,1.);o=vec4(fog(c,vP),uFogD>0.?clamp(length(vP-uCam)/300.,.004,1.):1.);}"
  ].join("\n");

  // Someone in the stands, drawn once and used thousands of times: how bright the shirt, the skin and the hair are, so every seat can be dressed its own way.
  var FAN_F = HEAD + ["in vec3 vP,vN,vB;in float vA;flat in float vM;flat in vec4 vC0,vC1,vC2,vC3,vC4,vC5,vC6,vC7,vC8;out vec4 o;",
    "float hz(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hz(i),hz(i+vec2(1,0)),f.x),mix(hz(i+vec2(0,1)),hz(i+vec2(1,1)),f.x),f.y);}",
    "void main(){int m=int(vM+.5);if(m>7)discard;vec3 n=normalize(vN);float sd=vC1.a;if(m==0||m==2)n=normalize(n+(vn(vB.xy*vec2(13.,17.)+sd*40.)-.5)*.75);",
    " float l=.20+.62*max(dot(n,normalize(vec3(-.35,.72,-.60))),0.)+.26*max(dot(n,normalize(vec3(.75,.45,-.45))),0.)+.10*(n.y*.5+.5);l*=.45+.55*vA;",
    " vec3 c=vec3(0.);if(m==0||(m==2&&sd<.72))c.r=l;else if(m==2||m==3||m==6)c.g=l;else if(m==7)c.b=l;",
    " if(m==6){vec2 e=vec2(abs(vB.x)-.034,vB.y-1.840);c.g*=1.-.8*smoothstep(.020,.010,length(e*vec2(.8,1.4)));c.g*=1.-.45*smoothstep(.030,.024,abs(vB.x))*smoothstep(.012,.006,abs(vB.y-1.768));}",
    " o=vec4(c,1.);}"].join("\n");

  var DEPTH_V = HEAD + "layout(location=0) in vec3 aP;layout(location=3) in vec4 i0;layout(location=4) in vec4 i1;layout(location=5) in vec4 i2;uniform mat4 uVP;void main(){gl_Position=uVP*vec4(mat3(i0.xyz,i1.xyz,i2.xyz)*aP+vec3(i0.w,i1.w,i2.w),1.);}";
  var DEPTH_F = HEAD + "void main(){}";

  // the ground and the building: a few very large faces, everything on them worked out in the shader
  var BIG_V = HEAD + "layout(location=0) in vec3 aP;layout(location=1) in vec3 aK;uniform mat4 uVP;out vec3 vP,vK;void main(){vP=aP;vK=aK;gl_Position=uVP*vec4(aP,1.);}";
  var BIG_F = HEAD + LIGHT + [
    "in vec3 vP,vK;out vec4 o;uniform sampler2D uArt,uGrass,uFans;uniform float uZ,uN0,uCheer;uniform vec4 uMud[4];uniform vec3 uBall;uniform vec4 uArtLogo;",
    "float line(float d,float w){float a=fwidth(d)*.75+.0001;return (1.-smoothstep(w-a,w+a,abs(d)))*min(1.,w/(a*.7));}",
    "vec4 art(vec2 q,vec4 r){if(q.x<.02||q.y<.05||q.x>.98||q.y>.95)return vec4(0.);vec2 uv=r.xy+q*r.zw;return textureGrad(uArt,uv,dFdx(vP.xz).xy*0.+dFdx(uv),dFdy(uv));}",
    // one field, from the goal line he kicks from to as far as the ball goes: the numbers on it are the yards from the kick
    "float numeral(float n,vec2 q,float dc){if(q.x<=0.||q.x>=1.||q.y<.03||q.y>.97)return 0.;float g=q.x*dc,i=floor(g),d=floor(mod(floor(n/pow(10.,dc-1.-i)+.002),10.)+.5);vec2 k=vec2(dc*.066,.125);return textureGrad(uArt,vec2(d*.1+.017+fract(g)*.066,.75+q.y*.125),dFdx(q)*k,dFdy(q)*k).a;}",
    "vec3 turf(vec3 p){float wz=p.z+uZ,yd=wz+uN0;",
    " float x=p.x,ax=abs(x);float dist=length(p-uCam);",
    " vec3 v=normalize(uCam-p);if(dist<34.){vec2 sl=v.xz/max(v.y,.16)*.055*smoothstep(34.,14.,dist);vec2 o0=vec2(0.);for(int i=0;i<3;i++){float hg=texture(uGrass,(vec2(x*.97-wz*.08,wz)+o0)*.31+.13).r;o0=sl*(hg-.60);}x+=o0.x;wz+=o0.y;ax=abs(x);}",
    " vec3 g1=texture(uGrass,vec2(x,wz)*.155).rgb,g2=texture(uGrass,vec2(x*.93+wz*.05,wz)*.043+.37).rgb;float big=fbm(vec2(x,wz)*.09);",
    " float close=smoothstep(26.,5.,dist);vec3 g3=texture(uGrass,vec2(x*.97-wz*.08,wz)*.31+.13).rgb;float blade=mix(g1.r,g3.r*.72+g1.r*.28,close);float tuft=vn(vec2(x,wz)*2.6)*.6+vn(vec2(x,wz)*6.3+9.)*.4;",
    " vec3 col=mix(vec3(.032,.070,.013),vec3(.052,.086,.019),g1.b)*(.12+4.6*blade*blade)*(.72+.56*tuft)*(.78+.44*g2.r);col=mix(col,vec3(.088,.092,.032)*(.35+1.25*blade),smoothstep(.42,.88,big)*.46);float worn=smoothstep(.56,.80,fbm(vec2(x*.55,wz)*.33+4.))*smoothstep(11.,3.,ax);col=mix(col,vec3(.085,.066,.034)*(.4+1.1*blade),worn*.40);",
    " float mow=smoothstep(-.02,.02,sin(wz*3.14159/5.));float lean=mix(-1.,1.,mow)*(.55+.45*smoothstep(0.,.7,abs(v.z)));col*=1.+.17*lean;",
    " float paint=0.;vec3 pc=vec3(.80,.82,.80),au=vec3(.74,.45,.035);",
    " if(ax<28.6&&yd>-11.6){",
    "  if(ax<26.67&&yd>-10.){",
    "   if(yd>-.2){float k=floor(wz/10.+.5),n=k*10.+uN0,ly=wz-k*10.,cen=step(.5,abs(mod(n,100.)))<.5&&n>5.?1.:0.;",
    "    float dc=n<95.?2.:n<995.?3.:n<9995.?4.:5.,w=dc*2.15,cx=x<0.?x+17.:x-17.;bool num=n>5.&&abs(ly)<w*.5+.3&&abs(cx)<1.95;",
    "    float m5=abs(mod(wz+2.5,5.)-2.5),five=line(m5,.07);if(cen>.5&&abs(ly)<1.)five=line(ly,.20);if(num)five=0.;paint=five;",
    "    float m1=abs(mod(wz+.5,1.)-.5);float hs=max(1.-smoothstep(.33,.37,abs(ax-6.67)),1.-smoothstep(.30,.34,abs(ax-26.1)));paint=max(paint,line(m1,.055)*hs);",
    "    if(num)paint=max(paint,numeral(n,vec2(.5+ly/w,.5+cx/3.5),dc));if(cen>.5&&abs(ly)<w*.5+.3)pc=au*(.75+.5*g1.r);",
    "    if(yd<80.){vec4 L=art(vec2(.5+(yd-50.)/24.,.5+x/(24.*uArtLogo.w)),vec4(uArtLogo.xy,uArtLogo.z,uArtLogo.z*uArtLogo.w));vec3 lp=L.rgb*mix(vec3(1.),vec3(.80,.74,1.),step(L.b+.2,L.r));col=mix(col,lp*(.36+.70*g1.r)*(.75+.35*g2.g),L.a*.90);}}",
    "   else{float ez=yd+10.;vec3 b=vec3(.028,.026,.024)*(.6+1.*g1.r);col=mix(col,b,.90);float a=art(vec2(.5+x/44.,.5-(ez-5.)/7.6),vec4(0.,.875,1.,.125)).a;{float qy=.5-(ez-5.)/7.6;a*=step(.11,qy)*step(qy,.935);}paint=max(paint,a);pc=mix(pc,vec3(.60,.37,.035)*(.62+.6*g1.r)*(.8+.3*g2.g),step(.01,a));}",
    "   paint=max(paint,line(yd,.12));",
    "  }else paint=1.;",
    " }else{col*=.62;if(ax>28.6)col=mix(col,vec3(.055,.055,.06)*(.7+.5*g2.r),.92);}",
    " paint*=.50+.62*smoothstep(.12,.55,blade+.18);col=mix(col,pc,clamp(paint,0.,1.)*.92);float mud=0.,pool2=0.;if(dist<150.)for(int i=0;i<4;i++){vec4 M=uMud[i];if(M.y<.5)continue;vec2 e=vec2((x+.4)/4.3,(p.z-M.x)/(M.y+.5));if(dot(e,e)>2.2)continue;float r=length(e)+(fbm(vec2(x,wz)*.75+M.z*9.)-.5)*.85+(g2.r-.5)*.10;mud=max(mud,smoothstep(1.04,.84,r));pool2=max(pool2,smoothstep(.56,.47,r+(vn(vec2(x,wz)*.9+M.z*5.)-.5)*.55));}",
    " if(mud>0.){float cl=vn(vec2(x,wz)*3.1)*.5+vn(vec2(x,wz)*8.3)*.3+g1.b*.35;col=mix(col,vec3(.058,.036,.018)*(.35+1.1*cl),mud*.96);col=mix(col,vec3(.020,.014,.009),pool2);}",
    " float sn=uSnow*smoothstep(.34,.86,fbm(vec2(x,wz)*.16)+.26*uSnow+.20*g1.b-.10);col=mix(col,vec3(.40,.445,.51)*(.60+.28*g1.r+.40*tuft),clamp(sn*1.15-.55*blade*blade*(1.-sn),0.,1.)*.78*(1.-.94*clamp(paint,0.,1.))*(1.-.85*mud));",
    " vec3 n=normalize(vec3((mix(g1.r,g3.r,close)-.5)*1.1,1.,(mix(g1.g,g3.g,close)-.5)*1.1));n=normalize(mix(n,vec3((vn(vec2(x,wz)*4.+uT*.7)-.5)*.05,1.,(vn(vec2(wz,x)*4.+uT*.6)-.5)*.05),max(pool2,mud*.35)));float s=shade(p,vec3(0,1,0));float pool=.72+.50*pow(.5+.5*cos((wz-22.)*6.28318/44.),2.)*smoothstep(30.,8.,abs(ax-14.))-.16*smoothstep(12.,0.,ax);vec3 c=col*(uSkyA*.9+(uKeyC*max(dot(n,uKey),0.)*1.05*mix(.24,1.,s)+uFillC*.42)*pool);",
    " c*=1.-.24*uRain;float wet=max(uRain,max(pool2*.35,mud*.22));vec3 r=reflect(-v,normalize(mix(n,vec3(0,1,0),wet*.75)));float gz=pow(1.-max(v.y,0.),4.);",
    " float bank=pow(max(0.,1.-abs(fract((wz+p.z*.0+r.z/max(r.y,.06)*20.)/44.)-.5)*2.4),3.)*smoothstep(.25,.75,abs(r.x)/max(r.y,.05)*.35);",
    " c+=uKeyC*(gz*(.03+.07*g1.b)*pool+wet*(.006+.34*bank*gz+.030*gz)*(.35+1.3*tuft*tuft))+uKeyC*pow(max(dot(n,normalize(uKey+v)),0.),60.)*.10*s*blade*(1.-uSnow)+pool2*((uSkyA*.55+vec3(.060,.042,.017)*uKeyC)*(.05+.60*gz)+uKeyC*pow(max(dot(n,normalize(uKey+v)),0.),260.)*.9*s+uFillC*pow(max(dot(n,normalize(normalize(vec3(-uKey.x*1.4,.45,uKey.z*.6))+v)),0.),90.)*.35);",
    " vec2 bd2=p.xz-uBall.xz;float bl=exp(-dot(bd2,bd2)*2.2/(1.+uBall.y*.25))*.55/(1.+uBall.y*.12);c*=1.-bl;{vec3 pq=uPt.xyz-p;float pr=dot(pq,pq);c+=min(col,vec3(.5))*uPtC*uPt.w*1.7/(1.+pr*.022);}c+=vec3(1.,.62,.1)*uHot*.10*exp(-dot(bd2,bd2)*.12)/(1.+uBall.y*.4);return c;}",
    // the crowd: somebody in nearly every seat, each in front of the one behind. fan: one of the 32 people (r shirt, g skin, b hair)
    "vec4 fan(float k,vec2 u,vec2 gx,vec2 gy){if(u.x<.015||u.x>.985||u.y<.004||u.y>.99)return vec4(0.);vec2 c=vec2(.0625,.5);return textureGrad(uFans,(vec2(mod(k,16.),floor(k/16.))+u)*c,gx*c,gy*c);}",
    "vec3 shirtOf(float h,float t,float g){return h<.20+g?vec3(.50,.300,.034)*(.55+.55*t):h<.68+g*.4?vec3(.022,.022,.026)*(.7+2.4*t*t):h<.84?vec3(.40,.41,.43)*(.45+.65*t):h<.90?vec3(.060,.075,.115)*(.6+t):h<.95?vec3(.105,.095,.085)*(.6+t):h<.98?vec3(.20,.045,.035):vec3(.50,.33,.22);}",
    "vec3 skinOf(float h){return h<.70?mix(vec3(.52,.31,.215),vec3(.38,.215,.14),h*1.43):h<.86?vec3(.21,.115,.070):vec3(.10,.055,.036);}",
    "vec3 hairOf(float h,vec3 sh){return h<.34?vec3(.020,.020,.024):h<.55?vec3(.58,.35,.04):h<.70?vec3(.040,.024,.014):h<.80?vec3(.17,.105,.045):h<.86?vec3(.32,.31,.30):h<.93?sh:vec3(.018,.013,.010);}",
    "vec3 crowd(vec3 p,vec2 q,float up){vec2 gx=dFdx(q),gy=dFdy(q);float w=max(length(gx),length(gy))/.64;const vec2 SZ=vec2(1.0,2.0);float row=floor(q.y/.95),cx=q.x/.64,low=step(q.y,59.)*step(up,.42);",
    " float g=(vn(vec2(q.x*.045,q.y*.07+up*40.))-.5)*.42+(vn(vec2(q.x*.21,q.y*.30))-.5)*.16,step1=fract(q.y/.95);vec3 back=mix(vec3(.030,.030,.034),vec3(.012,.012,.014),smoothstep(.0,.5,step1))*(.7+.6*h21(vec2(floor(cx),row)));back+=vec3(.030,.018,.003)*smoothstep(.34,.30,abs(fract(cx)-.5))*smoothstep(.62,.55,step1);",
    " vec3 col=vec3(0.);float al=0.;",
    " for(int j=0;j<2;j++){float r=row-1.+float(j);if(r<-.5)continue;float y=q.y-r*.95;float side=fract(cx)<.5?-1.:1.;for(int i=0;i<2;i++){if(al>.985)break;vec2 id=vec2(floor(cx)+(i==0?0.:side),r+floor(up*7.)*61.);float h=h21(id),h2=h21(id+91.7),h3=h21(id+17.3),h4=h21(id+53.1),h5=h21(id+7.9);if(h4>.955)continue;",
    "  float joy=step(h2,.05+.62*uCheer),bob=joy*abs(sin(uT*(5.5+2.5*h3)+h*40.))*(.05+.17*uCheer)+.012*sin(uT*(1.2+h3)+h*30.);float x=(cx-id.x-.5)*.64-(h3-.5)*.20,sc=.90+.17*h5;vec2 u=vec2(x/(SZ.x*sc)+.5,(y-bob-.04)/(SZ.y*sc));if(h5>.5)u.x=1.-u.x;",
    "  vec4 t=fan(joy>.5?20.+floor(h*11.99):floor(h*19.99),u,gx/SZ,gy/SZ);if(t.a<.004)continue;vec3 sh=shirtOf(h21(id+31.),h5,g);float occ=mix(.30,1.,smoothstep(.10,1.05,y));vec3 c=(sh*t.r+skinOf(h21(id+67.))*t.g+hairOf(h21(id+43.),sh)*t.b)*1.32*occ+vec3(.010,.012,.018)*t.a*occ;",
    "  c+=t.g*vec3(.75,.85,1.)*step(.985,h21(id+5.))*(.25+1.2*uBlack);col+=(1.-al)*c;al+=(1.-al)*t.a;}}",
    " col+=(1.-al)*back;vec3 mean=mix(vec3(.052,.046,.042),vec3(.130,.088,.032),clamp(.34+g*1.5,0.,1.));col=mix(col,mean*(.62+.55*vn(vec2(cx*.8,row*.9))+.25*vn(vec2(cx*.21,row*.3))),smoothstep(.50,1.25,w));",
    // the aisles, with a light on every step and a rail, and the ways in under them
    " float ai=abs(fract(q.x/15.+.5)-.5)*15.,st=fract(q.y/.475);vec3 walk=vec3(.085,.084,.086)*(.55+.55*smoothstep(.10,.35,st))*(.8+.4*vn(q*3.));walk+=vec3(.55,.36,.04)*smoothstep(.10,.04,st)*.40*(1.-smoothstep(.15,.5,w));col=mix(walk,col,smoothstep(.62,.70,ai));col=mix(col,vec3(.16,.16,.17),smoothstep(.045,.02,abs(ai-.03))*.8*step(.25,fract(q.y/2.4)));",
    " if(low>.5){float ev=abs(fract(q.x/30.+.5)-.5)*30.;vec2 e=vec2(ev-1.45,abs(q.y-11.6)-1.55);float dv=max(e.x,e.y);if(dv<.34){float hy=(q.y-10.05)/3.1;vec3 iv=vec3(.105,.085,.060)*(.10+.90*smoothstep(1.45,.75,ev)*smoothstep(-.1,.9,hy))*(.35+.65*hy)+vec3(1.3,1.0,.62)*smoothstep(.05,.02,abs(hy-.90))*step(ev,.75);vec4 wk=fan(floor(h11(floor(q.x/30.+.5))*9.),vec2(((fract(q.x/30.+.5)-.5)*30.-.45)/.95+.5,(q.y-9.75)/2.05),gx/vec2(.95,2.05),gy/vec2(.95,2.05));iv=mix(iv,(vec3(.05,.05,.055)*wk.r+vec3(.30,.18,.12)*wk.g+.02*wk.b)*.8,wk.a);iv=mix(iv,vec3(.40,.25,.03),smoothstep(.05,.02,abs(q.y-10.35))*.8);col=mix(iv,vec3(.115,.113,.115)*(.8+.3*vn(q*4.)),smoothstep(-.02,.04,dv));}}",
    " col*=1.-.70*smoothstep(.10,.0,q.y)*low;",
    " vec3 c2=col*(uSkyA*1.7+(uKeyC*(.66-.16*up)+uFillC*.34)*(.55+.60*pow(.5+.5*cos((q.x-22.)*6.28318/44.),2.))*mix(1.,.66,smoothstep(.35,.9,up)));",
    " vec2 fi=vec2(floor(cx),row);float tw=h21(fi+floor(uT*7.+h21(fi)*9.)*3.1);c2+=vec3(1.,.97,.9)*step(.99980-.0010*uCheer,tw)*smoothstep(.45,.1,length(vec2(fract(cx)-.5,step1-.5)))*5.*(1.-uBlack);",
    " c2+=uBlack*vec3(.13,.15,.18)*smoothstep(.5,1.4,w)*.5;return c2;}",
    // a suite behind glass: a real room, with a ceiling of lights, a bar at the back and people at the window
    "vec3 suite(vec2 q){float H=4.4,W=3.6,hh=2.44,dp=4.6;float cx=q.x/W,u=fract(cx)*W,y=(q.y-.385)*H;float id=floor(cx),h=h11(id+4.),h2=h11(id*1.7+9.);vec3 d=normalize(vP-uCam);vec3 ro=vec3(u,y,0.),rd=vec3(vP.x<0.?d.z:-d.z,d.y,max(abs(d.x),.02));",
    " float tx=((rd.x>0.?W:0.)-u)/(abs(rd.x)<1e-4?1e-4:rd.x),ty=((rd.y>0.?hh:0.)-y)/(abs(rd.y)<1e-4?1e-4:rd.y),tz=dp/rd.z,t=min(tx,min(ty,tz));vec3 a=ro+rd*t;vec3 warm=mix(vec3(1.,.78,.50),vec3(.92,.90,.82),h2);float on=h<.10?.10:.55+.45*h;vec3 c;",
    " if(t==ty){if(rd.y>0.){vec2 g=fract(a.xz/vec2(1.2,1.5))-.5;c=vec3(.34)*warm+warm*2.6*smoothstep(.17,.12,max(abs(g.x),abs(g.y)*.7));}else c=vec3(.10,.075,.055);}",
    " else if(t==tz){float tv=step(abs(a.x-W*.5),.72)*step(abs(a.y-1.72),.36);c=mix(vec3(.30,.24,.18)*(.7+.4*vn(a.xy*3.)),vec3(.25,.42,.24)*(1.+.6*vn(a.xy*7.+uT*2.)),tv);c=mix(c,vec3(.10,.055,.03),step(a.y,.95));c+=warm*.35*smoothstep(.10,.0,abs(a.y-.98));}else c=vec3(.26,.22,.18)*(.8+.3*a.y/hh);",
    " c*=warm*(.45+.65*exp(-a.z*.22));vec2 gx=dFdx(q)*vec2(1.,H),gy=dFdy(q)*vec2(1.,H);",
    " for(int i=1;i>=0;i--){float dz=i==0?.35:1.6;vec3 b=ro+rd*(dz/rd.z);if(b.x<.05||b.x>W-.05)continue;float k=floor(b.x/.72),hp=h21(vec2(id*7.+k,float(i)+3.));if(hp>.42)continue;vec4 f=fan(floor(hp*2.3*10.),vec2((fract(b.x/.72)-.5)*.72/.80+.5,(b.y-.02)/1.60),gx/vec2(.80,1.60),gy/vec2(.80,1.60));vec3 sh=shirtOf(h21(vec2(id+k*3.,7.)),.6+hp,.10)+.035;c=mix(c,(sh*f.r+skinOf(fract(hp*9.))*f.g+hairOf(fract(hp*23.),sh)*f.b)/max(f.a,.01)*warm*(i==0?1.5:1.2)+.010,f.a);}",
    " c*=on*.92*(1.-.60*uBlack);float gl=pow(1.-max(abs(d.x),0.),4.);c=c*(1.-.5*gl)+uKeyC*(.012+.05*gl)+uFillC*.05*pow(max(0.,1.-abs(fract(q.x/44.)-.5)*2.6),6.);",
    " float fr=min(min(u,W-u),min(y+.02,hh-y));float wx=fwidth(q.x)+.01;c=mix(vec3(.050,.050,.056)*(uSkyA*2.+uKeyC*.55),c,smoothstep(.05,.05+wx,fr));c=mix(c,vec3(.10,.10,.11)*(uSkyA+uKeyC*.5),smoothstep(.03+wx*.5,.02,abs(abs(u-W*.5)-.6))*.55);return c;}",
    "void main(){int k=int(vK.x+.5);vec3 c;vec2 q=vK.yz;",
    " if(k==0)c=turf(vP);",
    " else if(k==2)c=crowd(vP,q,vP.y/40.);",
    " else if(k==1){float sm=abs(fract(q.x/2.)-.5)*2.;c=vec3(.024,.023,.024)*(.45+uSkyA*3.+uKeyC*(.55+.55*smoothstep(0.,1.,q.y)))*(.72+.28*smoothstep(1.,.90,sm))*(.85+.3*vn(vec2(q.x*2.3,q.y*5.)));c+=uKeyC*.018*smoothstep(.12,.0,abs(q.y-.80))*smoothstep(1.,.8,sm);float u=fract(q.x/30.);vec4 t=art(vec2((u-.32)/.36,1.-(q.y-.22)/.60),vec4(0.,.875,1.,.125));c=mix(c,vec3(.66,.40,.035)*(.45+uKeyC*.55),t.a);c+=vec3(.50,.30,.02)*smoothstep(.05,.02,abs(q.y-.96));}",
    " else if(k==3){if(q.y>.385&&q.y<.94)c=suite(q);else if(q.y>=.94){c=vec3(.10,.10,.108)*(uSkyA*1.4+uKeyC*.42)*(.85+.3*vn(vec2(q.x*1.7,q.y*40.)));}else{",
    "  c=vec3(.040,.040,.045)*(uSkyA+uKeyC*.5);float s=fract(q.x/60.-uT*.045),led=smoothstep(.335,.325,q.y)*smoothstep(.015,.025,q.y);float t=art(vec2((s-.36)/.28,1.-q.y/.34),vec4(0.,.875,1.,.125)).a;vec2 px=vec2(q.x*9.,q.y*39.6);float fw=max(fwidth(px.x),fwidth(px.y)),dot1=mix(smoothstep(.62,.30,length(fract(px)-.5)*1.25)*1.75,1.,smoothstep(.35,.9,fw));c=mix(c,(vec3(.016,.012,.010)+vec3(1.10,.67,.055)*t+vec3(.62,.37,.025)*smoothstep(.03,.0,abs(q.y-.035)))*dot1,led);}}",
    " else if(k==4){bool roof=vP.y>38.;c=vec3(.062,.063,.069)*(.75+.35*vn(q*.6)+.15*vn(q*vec2(3.,20.)));if(roof){float rb=abs(fract(q.x/7.333)-.5)*7.333,pr=abs(fract(q.y*6.)-.5);c=vec3(.040,.042,.050)*(.7+.5*smoothstep(.0,.25,pr));c=mix(c,vec3(.105,.108,.118),smoothstep(3.36,3.46,rb));c=mix(c,vec3(.085,.088,.098),smoothstep(.44,.47,pr));}else c*=1.-.45*smoothstep(.05,.0,abs(fract(q.x/6.)-.5)*6.);",
    "  c*=uSkyA*1.4+uKeyC*(roof?.22+.40*pow(.5+.5*cos((q.x-22.)*6.28318/44.),3.):.34);c+=vec3(1.,.84,.56)*(roof?.0:.9)*smoothstep(.22,.10,length(vec2((fract(q.x/3.)-.5)*3.,(q.y-.16)*3.)))*(1.-.7*uBlack);}",
    " else if(k==5){float z=vP.z+uZ;float r=abs(fract(z/9.)-.5)*9.;float panel=step(.06,fract(z/3.))*step(.04,fract(q.y*6.));c=vec3(.035,.034,.036)*(.6+.5*panel)*(.5+.5*vn(vec2(z*.8,q.y*30.)));float ring=smoothstep(.20,.12,r);c+=vec3(2.6,1.55,.10)*ring;c+=vec3(1.,.58,.05)*.16*exp(-r*.75);float run=exp(-abs(fract(z/60.-uT*1.6)-.5)*22.);c+=vec3(1.,.7,.2)*ring*run*3.;}",
    " else if(k==6){vec2 u=q;c=vec3(.010,.010,.012);vec4 L=art(vec2(.5+(u.x-.5)*1.5,.5+(u.y-.5)*(1.5*.36/uArtLogo.w)),vec4(uArtLogo.xy,uArtLogo.z,uArtLogo.z*uArtLogo.w));c=mix(vec3(.05,.036,.012),L.rgb*1.5,L.a);c*=.85+.15*step(.5,fract(u.y*90.));float e=min(min(u.x,1.-u.x)*2.8,min(u.y,1.-u.y));c+=vec3(1.6,1.,.06)*smoothstep(.03,.015,e);}",
    " o=vec4(k==5||k==6?c:fog(c,vP),clamp(length(vP-uCam)*(k==2||k==3||k==4?1.45:1.)/300.,.004,1.));}"
  ].join("\n");

  var SKY_V = HEAD + "out vec2 q;void main(){q=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(q*2.-1.,.99999,1.);}";
  var SKY_F = HEAD + LIGHT + "in vec2 q;out vec4 o;uniform vec3 uR,uU,uD;uniform vec3 uTop,uMid,uLow;uniform float uSun;void main(){vec2 p=q*2.-1.;vec3 d=normalize(uD+uR*p.x+uU*p.y);float h=max(d.y,0.);vec3 c=mix(uLow,uMid,smoothstep(0.,.22,h));c=mix(c,uTop,smoothstep(.15,.75,h));" +
    "vec2 u=d.xz/(h+.12);float cl=fbm(u*1.3+uT*.012);float w=smoothstep(.48,.80,cl);c=mix(c,mix(uLow*1.25+.01,uMid,.35)*(1.+uSun*.7),w*(.30+.35*uRain+.3*uSnow+.35*uSun)*smoothstep(.02,.2,h));" +
    "c+=uSun*vec3(1.6,.55,.12)*pow(max(dot(d,normalize(vec3(-.25,.07,1.))),0.),18.)*.8;vec2 s0=d.xy/max(d.z,.1)*150.,s=floor(s0);float st=step(.9965,h21(s))*h21(s+3.)*smoothstep(.32,.0,length(fract(s0)-.5))*2.;c+=st*(1.-uSun)*(1.-uRain)*(1.-uSnow)*(1.-w)*smoothstep(.05,.3,h)*.9;o=vec4(c,1.);}";

  // light, smoke, sparks, rings, signs and rain: faces turned to the camera. Alpha 0 adds light, alpha 1 covers.
  var FX_V = HEAD + "layout(location=1) in vec4 i0;layout(location=2) in vec4 i1;layout(location=3) in vec4 i2;layout(location=4) in vec4 i3;uniform mat4 uVP;uniform vec3 uCam,uRt,uUp;out vec2 q;flat out vec4 vC,vM;out float vD;" +
    "void main(){q=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:-1.,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5?1.:-1.);vec3 p;int k=int(i1.w+.5);float s=i0.w;if(k==13)p=i0.xyz+i1.xyz*(q.y*.5+.5)+vec3(i1.z,0.,-i1.x)/max(length(i1.xz),.01)*q.x*s;else if((k>=10&&k<14)||k==15)p=i0.xyz+vec3(q.x*s,0.,q.y*s);else if(dot(i1.xyz,i1.xyz)>0.){vec3 a=i1.xyz,w=normalize(cross(a,uCam-i0.xyz));p=i0.xyz+a*(q.y*.5)+w*q.x*s;}else p=i0.xyz+(uRt*q.x*i3.y+uUp*q.y)*s;vC=i2;vM=vec4(i3.x,i3.z,i3.w,i1.w);vD=length(p-uCam);gl_Position=uVP*vec4(p,1.);}";
  var FX_F = HEAD + "in vec2 q;flat in vec4 vC,vM;in float vD;out vec4 o;uniform sampler2D uArt,uFolk;uniform vec3 uFog;uniform float uFogD,uT;float hz(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hz(i),hz(i+vec2(1,0)),f.x),mix(hz(i+vec2(0,1)),hz(i+vec2(1,1)),f.x),f.y);}void main(){float r=length(q);int k=int(vM.w+.5);float a=0.;vec3 c=vC.rgb;" +
    "if(k==0){a=pow(max(0.,1.-r),2.);}else if(k==1){float an=atan(q.y,q.x);a=pow(max(0.,1.-r),3.5)+.6*pow(max(0.,1.-r),1.4)*.25+.35*pow(max(0.,1.-abs(q.y)*14.),2.)*pow(max(0.,1.-abs(q.x)),2.);}" +
    "else if(k==3){a=(1.-abs(q.x))*(1.-q.y*q.y);}else if(k==4){vec2 u=q*.5+.5;vec4 t=texture(uArt,vec2((vM.x+u.x)/8.,.625+(1.-u.y)*.125));a=t.a;}" +
    "else if(k==16){vec2 u=q*.5+.5;float i=floor(vM.x+.5);a=texture(uArt,vec2(1536.+(mod(i,5.)+1.-u.x)*102.4,1280.+(floor(i/5.)+1.-u.y)*128.)/2048.).a;}else if(k==5){a=smoothstep(1.,.1,r)*.8;}else if(k==6){vec2 u=q*.5+.5;vec4 t=texture(uFolk,vec2((vM.x+u.x)/16.,u.y));if(t.a<.02)discard;float f=1.-exp(-vD*uFogD);o=vec4(mix(t.rgb*c,uFog*t.a,f*f*.9+f*.1),t.a);return;}" +
    "else if(k==17){if(r>1.)discard;vec2 w=q*1.6+vM.x*vec2(37.,19.);float n=nz(w+nz(w*1.3+uT*.5)*1.1)*.60+nz(w*2.7+vec2(3.,-uT*.8))*.28+nz(w*6.1)*.12;float dn=smoothstep(1.,.30,r+(n-.5)*1.15),ht=vM.z,hm=smoothstep(.04,.55,ht);vec3 fc=mix(vec3(.95,.10,.006),vec3(2.1,.92,.16),smoothstep(.42,1.05,n*1.05+ht*.62-r*.50))*(.30+.85*ht)*(.45+1.0*n);vec3 sc=c*(.45+.95*n)*(.85+.35*q.y);float A=dn*vM.y;o=vec4(mix(sc,fc,hm)*A,A*mix(vC.a,.90,hm));return;}else if(k==7){a=smoothstep(.10,.0,abs(r-.86))*.9+smoothstep(.86,.5,r)*.0;a+=pow(max(0.,1.-abs(r-.8)*2.4),3.)*.25;}" +
    "else if(k==10){a=smoothstep(.07,.0,abs(r-.9))+.35*smoothstep(.45,1.,r)*step(r,.92);}else if(k==11){float an=atan(q.y,q.x)+uT*2.2;a=smoothstep(.12,.05,abs(r-.82))*step(.35,abs(sin(an*2.)))+.22*smoothstep(1.,.2,r)*step(r,.82);}" +
    "else if(k==12){a=smoothstep(1.,.2,r);}else if(k==13){a=(1.-q.x*q.x)*(1.-q.x*q.x)*smoothstep(1.,-.9,q.y);}else if(k==14){a=pow(1.-abs(q.x),1.6)*smoothstep(-1.,1.,q.y)*smoothstep(1.,.86,q.y);}else if(k==15){a=smoothstep(.045,.012,abs(r-.90))*.95+.42*pow(max(0.,1.-abs(r-.90)*5.),2.)+.10*smoothstep(.3,.9,r)*step(r,.9);}" +
    "a=max(a,0.)*vM.y;o=vec4(c*a,a*vC.a);}";

  // The lens. Each point of the picture is blurred along the way it really moved since the last frame (its distance is kept in
  // the alpha; the ball, which the camera follows, has none and stays sharp), and the far stands go softly out of focus.
  var LENS_F = HEAD + "in vec2 q;out vec4 o;uniform sampler2D uC,uFar;uniform vec3 uR,uU,uD,uMove,uEye;uniform mat4 uVP;uniform vec2 uFocus;uniform float uT,uN;" +
    "void main(){vec4 c0=texture(uC,q);float z=c0.a*300.;vec2 v=vec2(0.);if(c0.a>.002){vec2 p=q*2.-1.;vec3 d=normalize(uD+uR*p.x+uU*p.y);vec4 h=uVP*vec4(uEye+d*z+uMove,1.);v=q-(h.xy/max(h.w,.05)*.5+.5);float l=length(v);v*=min(1.,.034/max(l,1e-5));}" +
    "vec3 c=c0.rgb;float w=1.;if(dot(v,v)>1e-7&&uN>1.){float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;for(float i=0.;i<uN;i+=1.){vec2 u=q+v*((i+.5+j*.9)/uN-.5);vec4 t=texture(uC,u);float k=step(.002,t.a)*step(z*.55,t.a*300.);c+=min(t.rgb,vec3(9.))*k;w+=k;}}c/=w;" +
    "vec4 f=texture(uFar,q);float b=smoothstep(uFocus.x,uFocus.y,z)*step(.02,f.a);c=mix(c,f.rgb/max(f.a,.02),b*.40);o=vec4(c,1.);}";
  var FAR_F = HEAD + "in vec2 q;out vec4 o;uniform sampler2D uC;uniform vec2 uPx,uFocus;void main(){vec4 c=vec4(0);for(int i=0;i<4;i++){vec4 t=texture(uC,q+(vec2(float(i&1),float(i>>1))-.5)*2.*uPx);float w=smoothstep(uFocus.x*.8,uFocus.x*1.15,t.a*300.);c+=vec4(min(t.rgb,vec3(12.))*w,w);}o=c*.25;}";
  var POST_F = HEAD + "in vec2 q;out vec4 o;uniform sampler2D uC,uB1,uB2;uniform float uT,uFlash,uRed,uSlow,uSun;vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}" +
    "void main(){vec2 u=q,ca=(q-.5)*dot(q-.5,q-.5)*.0045;vec3 c=vec3(texture(uC,u+ca).r,texture(uC,u).g,texture(uC,u-ca).b);" +
    "c+=texture(uB1,u).rgb*.24+texture(uB2,u).rgb*.36;{vec2 px=1./vec2(textureSize(uC,0));vec3 nb=texture(uC,u+vec2(px.x,0.)).rgb+texture(uC,u-vec2(px.x,0.)).rgb+texture(uC,u+vec2(0.,px.y)).rgb+texture(uC,u-vec2(0.,px.y)).rgb;vec3 dt=texture(uC,u).rgb-nb*.25;c+=clamp(dt,-.12,.12)*.45;}c*=1.26;c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*vec3(.75,.95,1.35),uSlow*.55);c=aces(c);c=pow(c,vec3(1./2.2));" +
    "float l=dot(c,vec3(.3,.59,.11));c=mix(c,c*c*(3.-2.*c),.34);c=mix(vec3(l),c,.94);c+=(vec3(.022,.012,-.014)*l+vec3(-.006,.0,.018)*(1.-l));c*=1.-.24*smoothstep(.18,.70,dot(q-.5,q-.5)*1.25);" +
    "c+=uFlash*vec3(1.,.93,.78)*.30;c=mix(c,vec3(.5,.02,.0)*l*1.6,uRed);float n=fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453);c+=(n-.5)*.016;o=vec4(c,1.);}";
  var BRIGHT_F = HEAD + "in vec2 q;out vec4 o;uniform sampler2D uC;uniform vec2 uPx;uniform float uCut;void main(){vec3 c=vec3(0);for(int i=0;i<4;i++){vec2 s=vec2(float(i&1)-.5,float(i>>1)-.5)*2.;c+=min(texture(uC,q+s*uPx).rgb,vec3(6.));}c*=.25;float l=max(c.r,max(c.g,c.b));o=vec4(c*smoothstep(uCut,uCut+.6,l+.0001),1.);}";
  var BLUR_F = HEAD + "in vec2 q;out vec4 o;uniform sampler2D uC;uniform vec2 uPx;void main(){vec4 c=texture(uC,q)*.227;c+=(texture(uC,q+uPx*1.385)+texture(uC,q-uPx*1.385))*.316;c+=(texture(uC,q+uPx*3.23)+texture(uC,q-uPx*3.23))*.0703;o=c;}";

  // ---------- shapes: position, normal, and (u, v, which of the two colors)
  function shape() { return { v: [], i: [] }; }
  function vert(m, x, y, z, a, b, c, u, w, t) { m.v.push(x, y, z, a, b, c, u, w, t || 0); return m.v.length / 9 - 1; }
  function lathe(m, prof, n, flat, tint) {                 // turned round the y axis; prof: [radius, y]
    var base = m.v.length / 9, i, j, L = prof.length;
    for (j = 0; j < L; j++) {
      var a = prof[Math.max(0, j - 1)], b = prof[Math.min(L - 1, j + 1)], dy = b[1] - a[1], dr = b[0] - a[0], l = Math.sqrt(dy * dy + dr * dr) || 1;
      for (i = 0; i <= n; i++) { var t = i / n * Math.PI * 2, c = Math.sin(t), s = Math.cos(t); vert(m, c * prof[j][0], prof[j][1], s * prof[j][0] * (flat || 1), c * dy / l, -dr / l, s * dy / l / (flat || 1), i / n, j / (L - 1), tint); }
    }
    for (j = 0; j < L - 1; j++) for (i = 0; i < n; i++) { var p = base + j * (n + 1) + i, q = p + n + 1; m.i.push(p, q, p + 1, p + 1, q, q + 1); }
    return m;
  }
  function ballProf(n, pow) { var p = []; for (var i = 0; i <= n; i++) { var y = -Math.cos(i / n * Math.PI); p.push([Math.pow(Math.max(0, 1 - y * y), pow), y]); } return p; }
  function beam(m, a, b, t) {
    var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) || 1; d = d.map(function (q) { return q / l; });
    var h = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], s = cross(d, h), u; s = unit(s); u = cross(s, d);
    [[s, u], [u, [-s[0], -s[1], -s[2]]], [[-s[0], -s[1], -s[2]], [-u[0], -u[1], -u[2]]], [[-u[0], -u[1], -u[2]], s]].forEach(function (f) {
      var n = f[0], w = f[1], k = [];
      [[a, -1], [a, 1], [b, 1], [b, -1]].forEach(function (c, i) { k.push(vert(m, c[0][0] + n[0] * t + w[0] * t * c[1], c[0][1] + n[1] * t + w[1] * t * c[1], c[0][2] + n[2] * t + w[2] * t * c[1], n[0], n[1], n[2], i < 2 ? 0 : 1, (c[1] + 1) / 2)); });
      m.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
    });
  }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function unit(a) { var l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function box(m) {
    [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(function (n) {
      var a = n[1] ? [1, 0, 0] : [0, 1, 0], b = cross(n, a), k = [];
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { k.push(vert(m, (n[0] + a[0] * c[0] + b[0] * c[1]) / 2, (n[1] + a[1] * c[0] + b[1] * c[1]) / 2, (n[2] + a[2] * c[0] + b[2] * c[1]) / 2, n[0], n[1], n[2], (c[0] + 1) / 2, (c[1] + 1) / 2)); });
      m.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
    });
    return m;
  }
  function shapes() {
    var s = {}, m, i, j;
    s.ball = lathe(shape(), ballProf(16, 0.72), 26); s.ball.v = turn(s.ball.v);
    s.orb = lathe(shape(), ballProf(12, 0.5), 18);
    s.pad = lathe(shape(), ballProf(10, 0.5), 14);
    m = shape(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c, k, a) {      // one bay of scaffold, 1 by 1 by 1
      var d = a[(k + 1) % 4]; beam(m, [c[0] / 2, 0, c[1] / 2], [c[0] / 2, 1, c[1] / 2], 0.034); beam(m, [c[0] / 2, 0.02, c[1] / 2], [d[0] / 2, 0.02, d[1] / 2], 0.022); beam(m, k % 2 ? [c[0] / 2, 0, c[1] / 2] : [d[0] / 2, 0, d[1] / 2], k % 2 ? [d[0] / 2, 1, d[1] / 2] : [c[0] / 2, 1, c[1] / 2], 0.018);
    });
    s.bay = m;
    s.box = box(shape());
    m = shape(); (function (r, a, b) { var n = 44, k = 12; for (j = 0; j <= n; j++) for (i = 0; i <= k; i++) { var t = j / n * 6.28319, u = i / k * 6.28319, c = Math.cos(u), q = Math.sin(u); vert(m, Math.cos(t) * (r + a * c), b * q, Math.sin(t) * (r + a * c), Math.cos(t) * c / a, q / b, Math.sin(t) * c / a, j / n, i / k); if (j < n && i < k) { var p = j * (k + 1) + i; m.i.push(p, p + 1, p + k + 1, p + 1, p + k + 2, p + k + 1); } } })(1, 0.085, 0.42); s.rim = m;      // a padded rim, one across
    m = shape(); (function () { var n = 30, k = 6; for (j = 0; j <= n; j++) for (i = 0; i <= k; i++) { var t = j / n * 6.28319, u = i / k * 6.28319; vert(m, Math.cos(t) * (1 + 0.035 * Math.cos(u)), 0.035 * Math.sin(u), Math.sin(t) * (1 + 0.035 * Math.cos(u)), Math.cos(t) * Math.cos(u), Math.sin(u), Math.sin(t) * Math.cos(u)); if (j < n && i < k) { var p = j * (k + 1) + i; m.i.push(p, p + 1, p + k + 1, p + 1, p + k + 2, p + k + 1); } } })(); s.hoop = m;      // a steel tube bent into a ring
    s.bed = lathe(shape(), [[0, -1], [0.25, -0.94], [0.5, -0.75], [0.75, -0.44], [0.9, -0.19], [1, 0]], 36);
    s.dummy = lathe(shape(), ballProf(16, 0.17), 24, 0.5);
    s.hull = lathe(shape(), (function () { for (var p = [], i = 0; i <= 30; i++) { var y = -Math.cos(i / 30 * Math.PI); p.push([Math.pow(Math.max(0, 1 - y * y), 0.56) * (1 + 0.13 * y - 0.05 * y * y), y]); } return p; })(), 40); s.hull.v = turn(s.hull.v);      // an airship, nose downfield
    m = shape(); [1, -1].forEach(function (g) { var e = [[0, 0], [1, 0.12], [1, 0.62], [0, 1]].map(function (c) { return vert(m, 0.04 * g * (1 - c[0] * 0.6), c[0], c[1] - 0.5, g, 0, 0, c[0], c[1]); }); m.i.push(e[0], e[1], e[2], e[0], e[2], e[3]); }); [[0, 1], [1, 2], [2, 3]].forEach(function (k) { var c = [[0, 0], [1, 0.12], [1, 0.62], [0, 1]], a = c[k[0]], b = c[k[1]], n = unit([0, b[1] - a[1], a[0] - b[0]]), e = [[a, 1], [b, 1], [b, -1], [a, -1]].map(function (q) { return vert(m, 0.04 * q[1] * (1 - q[0][0] * 0.6), q[0][0], q[0][1] - 0.5, n[0], n[1], n[2]); }); m.i.push(e[0], e[1], e[2], e[0], e[2], e[3]); }); s.fin = m;      // a tail fin: it stands on y = 0
    m = shape(); (function () { var n = 40, k = 16; for (j = 0; j <= n; j++) for (i = 0; i <= k; i++) { var t = j / n * 6.28319, u = i / k * 6.28319, c = Math.cos(u), q = Math.sin(u), sc = Math.pow(Math.abs(c), 0.55) * (c < 0 ? -1 : 1), sq = Math.pow(Math.abs(q), 0.55) * (q < 0 ? -1 : 1), r = 0.79 + 0.21 * sc; vert(m, 0.5 * sq, Math.cos(t) * r, Math.sin(t) * r, q, Math.cos(t) * c, Math.sin(t) * c, j / n, i / k); if (j < n && i < k) { var p = j * (k + 1) + i; m.i.push(p, p + 1, p + k + 1, p + 1, p + k + 2, p + k + 1); } } })(); s.tire = m;      // it rolls about x, one across and one wide
    m = shape(); for (i = 0; i < 12; i++) { var wa = i * Math.PI / 6; beam(m, [0, Math.cos(wa) * 0.12, Math.sin(wa) * 0.12], [0, Math.cos(wa) * 0.96, Math.sin(wa) * 0.96], 0.022); } s.spokes = m;
    m = shape(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c, k, a) { var d = a[(k + 1) % 4], n = unit([(c[0] + d[0]) / 2 * 0.55, 1, (c[1] + d[1]) / 2 * 0.55]), e = [vert(m, c[0], 0, c[1], n[0], n[1], n[2], 0, 0), vert(m, d[0], 0, d[1], n[0], n[1], n[2], 1, 0), vert(m, d[0] * 0.16, 1, d[1] * 0.16, n[0], n[1], n[2], 0.58, 1), vert(m, c[0] * 0.16, 1, c[1] * 0.16, n[0], n[1], n[2], 0.42, 1)]; m.i.push(e[0], e[1], e[2], e[0], e[2], e[3]); n = [(c[0] + d[0]) / 2, 0, (c[1] + d[1]) / 2]; e = [vert(m, c[0], 0, c[1], n[0], 0, n[2], 0, 0), vert(m, d[0], 0, d[1], n[0], 0, n[2], 1, 0), vert(m, d[0] * 1.02, -0.32, d[1] * 1.02, n[0], 0, n[2], 1, 0), vert(m, c[0] * 1.02, -0.32, c[1] * 1.02, n[0], 0, n[2], 0, 0)]; m.i.push(e[0], e[1], e[2], e[0], e[2], e[3]); }); s.roof = m;      // an awning
    s.pole = lathe(shape(), [[1, 0], [1, 1]], 12);
    m = lathe(shape(), [[0, -1], [0.30, -0.95], [0.40, -0.7], [0.43, -0.35], [0.40, 0.05], [0.32, 0.45], [0.18, 0.80], [0, 0.98]], 14);    // the ear, and its husk
    for (i = 0; i < 4; i++) {
      var a0 = i * Math.PI / 2 + 0.4, rows = [];
      for (j = 0; j <= 6; j++) { var t = j / 6, r = 0.16 + 0.42 * Math.sin(t * 1.9) + 0.42 * t * t, y = -1.12 + 1.15 * t - 0.35 * t * t, w = 0.36 * Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.07)) * (1 - t * 0.35); var cx = Math.sin(a0), cz = Math.cos(a0); rows.push([vert(m, cx * r - cz * w, y, cz * r + cx * w, cx * 0.8, 0.4, cz * 0.8, 0, t, 1), vert(m, cx * r + cz * w, y, cz * r - cx * w, cx * 0.8, 0.4, cz * 0.8, 1, t, 1)]); }
      for (j = 0; j < 6; j++) m.i.push(rows[j][0], rows[j][1], rows[j + 1][0], rows[j + 1][0], rows[j][1], rows[j + 1][1]);
    }
    s.ear = m;
    m = shape(); [[0, 0, 0, 0.62], [0.42, 0.22, 0.10, 0.46], [-0.36, 0.26, -0.18, 0.44], [0.04, -0.10, 0.44, 0.42], [-0.08, 0.40, 0.24, 0.40]].forEach(function (c) { var at = m.v.length; lathe(m, ballProf(5, 0.5).map(function (p) { return [p[0] * c[3], p[1] * c[3]]; }), 7); for (var q = at; q < m.v.length; q += 9) { m.v[q] += c[0]; m.v[q + 1] += c[1]; m.v[q + 2] += c[2]; } });
    s.kern = m;
    return s;
  }
  function turn(v) { for (var i = 0; i < v.length; i += 9) { var y = v[i + 1], z = v[i + 2]; v[i + 1] = -z; v[i + 2] = y; y = v[i + 4]; z = v[i + 5]; v[i + 4] = -z; v[i + 5] = y; } return v; }

  // ---------- matrices (column major)
  function mul(a, b) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
  function persp(sx, sy, n, f) { return new Float32Array([1 / sx, 0, 0, 0, 0, 1 / sy, 0, 0, 0, 0, (f + n) / (f - n), 1, 0, 0, -2 * f * n / (f - n), 0]); }
  function ortho(w, h, n, f) { return new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, 2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); }
  function look(p, r, u, d) { return new Float32Array([r[0], u[0], d[0], 0, r[1], u[1], d[1], 0, r[2], u[2], d[2], 0, -(r[0] * p[0] + r[1] * p[1] + r[2] * p[2]), -(u[0] * p[0] + u[1] * p[1] + u[2] * p[2]), -(d[0] * p[0] + d[1] * p[1] + d[2] * p[2]), 1]); }

  var SKINS = {                                          // leather, stripes and laces, glow
    football: [[0.30, 0.115, 0.048], [0.9, 0.9, 0.88], 0], popcorn: [[0.80, 0.79, 0.74], [0.95, 0.62, 0.03], 0], cob: [[0.03, 0.03, 0.032], [0.95, 0.62, 0.03], 0],
    gold: [[0.95, 0.58, 0.05], [0.98, 0.95, 0.8], 0.12], pig: [[0.035, 0.035, 0.04], [0.16, 0.16, 0.18], 0], dog: [[0.10, 0.30, 0.55], [0.35, 0.85, 1], 0.9]
  };
  var AWAY = { shirt: [0.74, 0.75, 0.77], num: [0.20, 0.010, 0.016], pants: [0.17, 0.010, 0.015], sock: [0.70, 0.71, 0.73], hat: [0.20, 0.008, 0.014], stripe: [0.78, 0.78, 0.80], cage: [0.62, 0.62, 0.64], glove: [0.72, 0.72, 0.74] };
  var HOME = { shirt: [0.024, 0.024, 0.028], num: [0.86, 0.52, 0.035], pants: [0.56, 0.335, 0.045], sock: [0.024, 0.024, 0.028], hat: [0.018, 0.018, 0.022], stripe: [0.95, 0.60, 0.03], cage: [0.03, 0.03, 0.03], glove: [0.03, 0.03, 0.03] };
  var STAR = { shirt: [0.20, 0.010, 0.016], num: [0.86, 0.86, 0.88], pants: [0.74, 0.75, 0.77], sock: [0.17, 0.010, 0.015], hat: [0.62, 0.63, 0.66], stripe: [0.30, 0.012, 0.02], cage: [0.20, 0.01, 0.016], glove: [0.17, 0.01, 0.015] };
  var TINTS = { T: [0.35, 0.75, 1], B: [1, 0.42, 0.12], U: [0.3, 1, 0.62], S: [1, 0.78, 0.15], P: [0.75, 0.45, 1], H: [1, 0.35, 0.45] };
  var CODES = "TSBUPH";

  function make(opts) {
    var canvas = document.createElement("canvas"), gl;
    try { gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: false }); } catch (e) { gl = null; }
    if (!gl) return null;
    var V = { canvas: canvas, ok: true, level: 0 }, P = {}, M = {}, T = {}, W = 0, H = 0, size = null, hdr = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");
    var aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); V.ok = false; });
    canvas.addEventListener("webglcontextrestored", function () { size = null; try { build(); V.ok = true; if (W) V.resize(W, H); } catch (e) { V.ok = false; } });

    function prog(v, f) {
      var p = gl.createProgram(), u = {};
      [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) { var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error("shader: " + gl.getShaderInfoLog(o)); gl.attachShader(p, o); });
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error("link: " + gl.getProgramInfoLog(p));
      for (var i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { var a = gl.getActiveUniform(p, i), k = a.name.replace("[0]", ""); u[k] = { at: gl.getUniformLocation(p, a.name), type: a.type }; }
      return { p: p, u: u };
    }
    function set(p, k, v) {
      var u = p.u[k]; if (!u) return;
      switch (u.type) {
        case gl.FLOAT: gl.uniform1f(u.at, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(u.at, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.at, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.at, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.at, false, v); break; default: gl.uniform1i(u.at, v);
      }
    }
    var N = 20;                                            // numbers per copy of a shape
    function mesh(s) {
      var m = { n: s.i.length, count: 0, data: new Float32Array(N * 64), vao: gl.createVertexArray(), ib: gl.createBuffer() }, vb = gl.createBuffer(), eb = gl.createBuffer(), i;
      gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.v), gl.STATIC_DRAW);
      for (i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(s.i), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); for (i = 0; i < 5; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, N * 4, i * 16); gl.vertexAttribDivisor(3 + i, 1); }
      gl.bindVertexArray(null); return m;
    }
    function grow(m, n) { var d = new Float32Array(m.data.length * 2); d.set(m.data); m.data = d; }
    // one copy: three axes, a place, a color with its material, and a second color with one number of its own
    function put(m, a, b, c, x, y, z, col, mat, col2, k) {
      if ((m.count + 1) * N > m.data.length) grow(m);
      var d = m.data, o = m.count++ * N;
      d[o] = a[0]; d[o + 1] = a[1]; d[o + 2] = a[2]; d[o + 3] = x; d[o + 4] = b[0]; d[o + 5] = b[1]; d[o + 6] = b[2]; d[o + 7] = y; d[o + 8] = c[0]; d[o + 9] = c[1]; d[o + 10] = c[2]; d[o + 11] = z;
      d[o + 12] = col[0]; d[o + 13] = col[1]; d[o + 14] = col[2]; d[o + 15] = mat; col2 = col2 || col; d[o + 16] = col2[0]; d[o + 17] = col2[1]; d[o + 18] = col2[2]; d[o + 19] = k || 0;
    }
    function tex(w, h, fmt, type, internal, filter) { var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, fmt, type, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
    function fbo(t, depth) { var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, depth ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; }
    function upload(t, src, repeat) {
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }

    // ---------- pictures made here: the paint on the field, the numbers on the shirts, the grass
    var logo = null, art = document.createElement("canvas"), logoAt = [0, 0, 1, 0.5];
    art.width = art.height = 2048;
    function paintArt() {
      var c = art.getContext("2d"), i, S = 2048; c.clearRect(0, 0, S, S);
      if (logo && logo.width) { var r = logo.height / logo.width, w = Math.min(S, 1240 / r); logoAt = [0, 0, w / S, r]; c.drawImage(logo, 0, 0, w, w * r); try { var im = c.getImageData(0, 0, Math.ceil(w), Math.ceil(w * r)), px = im.data, k; for (k = 0; k < px.length; k += 4) px[k + 3] = Math.min(255, Math.max(0, Math.max(px[k], px[k + 1]) * 1.6 - 40)); c.putImageData(im, 0, 0); } catch (e) {} }
      c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff";
      for (i = 0; i < 6; i++) { c.save(); c.translate(256 * i + 128, 1280 + 128); c.scale(8.6, 8.6); c.fillStyle = c.strokeStyle = "#fff"; opts.glyph(c, CODES.charAt(i)); c.restore(); }
      c.font = "700 250px " + opts.font;
      for (i = 0; i < 10; i++) c.fillText(i, (i + 0.5) * 204.8, 1536 + 134);
      c.font = "700 118px " + opts.font; for (i = 0; i < 10; i++) c.fillText(i, 1536 + 102.4 * (i % 5 + 0.5), 1280 + 128 * ((i / 5 | 0) + 0.5) + 6);
      c.font = "700 262px " + opts.font; c.save(); c.translate(1024, 1792 + 138); c.scale(1.75, 1); c.fillText("ROLL CORN", 0, 0); c.restore();
      upload(T.art, art, false);
      var n = document.createElement("canvas"); n.width = 1024; n.height = 512; c = n.getContext("2d"); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.font = "700 118px " + opts.font;
      [7, 22, 54, 3, 88, 41, 12, 90, 5, 33, 71, 24, 9, 56, 18, 44, 2, 63, 37, 81, 14, 29, 50, 6, 77, 10, 95, 21, 48, 8, 36, 60].forEach(function (q, k) { c.save(); c.translate(k % 8 * 128 + 64, (k >> 3) * 128 + 70); c.scale(1.12, 0.95); c.fillText(q, 0, 0); c.restore(); });
      upload(T.num, n, false);
    }
    function grass() {                                     // r: how bright a blade is, g: which way it leans, b: how yellow. It repeats without a seam
      var S = 1024, c = document.createElement("canvas"); c.width = c.height = S; var x = c.getContext("2d"), i, k, j; x.fillStyle = "rgb(84,118,110)"; x.fillRect(0, 0, S, S);
      function wrap(a, b, r, draw) { for (k = -1; k < 2; k++) for (j = -1; j < 2; j++) { if (a + k * S < -r || a + k * S > S + r || b + j * S < -r || b + j * S > S + r) continue; draw(a + k * S, b + j * S); } }
      for (i = 0; i < 520; i++) { var r0 = 14 + hash(i + 0.2) * 46, v0 = hash(i + 0.6) < 0.5 ? 20 : 190; wrap(hash(i) * S, hash(i + 0.4) * S, r0, function (a, b) { var q = x.createRadialGradient(a, b, 0, a, b, r0); q.addColorStop(0, "rgba(" + v0 + "," + (60 + v0 * 0.5 | 0) + "," + (hash(i + 0.8) * 255 | 0) + ",.20)"); q.addColorStop(1, "rgba(" + v0 + ",128,128,0)"); x.fillStyle = q; x.fillRect(a - r0, b - r0, r0 * 2, r0 * 2); }); }
      x.lineCap = "round";
      for (i = 0; i < 30000; i++) {
        var up = i / 30000, l = 12 + hash(i + 0.71) * 26, dx = (hash(i + 0.57) - 0.5) * 22, g = Math.floor(22 + up * 110 + hash(i + 0.13) * 118), col = "rgba(" + g + "," + Math.floor(128 + dx * 5.5) + "," + Math.floor(hash(i + 0.29) * 255) + ",.62)"; x.strokeStyle = col; x.lineWidth = 1.3 + hash(i + 0.4) * 1.9;
        wrap(hash(i + 0.05) * S, hash(i + 0.37) * S, 40, function (a, b) { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + dx * 0.3, b + l * 0.6, a + dx, b + l); x.stroke(); });
      }
      upload(T.grass, c, true);
    }

    var bigVao, bigBuf, bigN = 0, bigData = new Float32Array(6 * 6 * 80), fxVao, fxBuf, fxN = 0, fxData = new Float32Array(16 * 4000), empty, sh = {};
    function build() {
      P.part = prog(PART_V, PART_F); P.depth = prog(DEPTH_V, DEPTH_F); P.men = prog(MEN_V, MEN_F); P.menDepth = prog(MEN_DEPTH_V, DEPTH_F); P.fan = prog(MEN_V, FAN_F); P.big = prog(BIG_V, BIG_F); P.sky = prog(SKY_V, SKY_F); P.fx = prog(FX_V, FX_F); P.post = prog(SKY_V, POST_F); P.lens = prog(SKY_V, LENS_F); P.far = prog(SKY_V, FAR_F); P.bright = prog(SKY_V, BRIGHT_F); P.blur = prog(SKY_V, BLUR_F);
      var s = shapes(); for (var k in s) M[k] = mesh(s[k]);
      ["art", "num", "grass"].forEach(function (n) { T[n] = gl.createTexture(); });
      grass(); paintArt(); squad();
      empty = gl.createVertexArray();
      bigVao = gl.createVertexArray(); bigBuf = gl.createBuffer(); gl.bindVertexArray(bigVao); gl.bindBuffer(gl.ARRAY_BUFFER, bigBuf);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      fxVao = gl.createVertexArray(); fxBuf = gl.createBuffer(); gl.bindVertexArray(fxVao); gl.bindBuffer(gl.ARRAY_BUFFER, fxBuf);
      for (var i = 0; i < 4; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(1 + i, 1); }
      gl.bindVertexArray(null);
      sh.s = 2048; sh.t = tex(sh.s, sh.s, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.DEPTH_COMPONENT24, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      sh.f = fbo(sh.t, true); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      folk();
    }
    var LV = [{ s: 1, ms: 4, sh: true }, { s: 0.85, ms: 4, sh: true }, { s: 0.7, ms: 2, sh: true }, { s: 0.55, ms: 0, sh: false }];
    V.resize = function (w, h) {
      W = w; H = h; if (!V.ok) return; var q = LV[V.level], fit = q.s * Math.min(1, Math.sqrt(2.9e6 / (w * h))), a = Math.max(2, Math.round(w * fit)), b = Math.max(2, Math.round(h * fit)), k = a + "x" + b + "x" + q.ms;
      if (size && size.k === k) return;
      if (size) { size.tex.forEach(function (t) { gl.deleteTexture(t); }); size.fb.forEach(function (f) { gl.deleteFramebuffer(f); }); size.rb.forEach(function (r) { gl.deleteRenderbuffer(r); }); }
      canvas.width = a; canvas.height = b; size = { k: k, w: a, h: b, tex: [], fb: [], rb: [] };
      function target(tw, th) { var t = hdr ? tex(tw, th, gl.RGBA, gl.HALF_FLOAT, gl.RGBA16F, gl.LINEAR) : tex(tw, th, gl.RGBA, gl.UNSIGNED_BYTE, gl.RGBA8, gl.LINEAR), f = fbo(t); size.tex.push(t); size.fb.push(f); return { t: t, f: f, w: tw, h: th }; }
      size.out = target(a, b);
      if (hdr && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { hdr = false; size = null; return V.resize(w, h); }
      var fmt = hdr ? gl.RGBA16F : gl.RGBA8, ms = Math.min(q.ms, gl.getParameter(gl.MAX_SAMPLES)), c, d; size.main = gl.createFramebuffer(); size.fb.push(size.main); gl.bindFramebuffer(gl.FRAMEBUFFER, size.main);
      for (;;) {
        c = gl.createRenderbuffer(); d = gl.createRenderbuffer(); size.rb.push(c, d);
        gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, fmt, a, b); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
        gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, a, b); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE || !ms) break; ms = 0;
      }
      size.lens = target(a, b); size.f1 = target(a >> 2, b >> 2); size.f2 = target(a >> 2, b >> 2); size.a1 = target(a >> 2, b >> 2); size.b1 = target(a >> 2, b >> 2); size.a2 = target(a >> 4, b >> 4); size.b2 = target(a >> 4, b >> 4);
    };
    V.quality = function (n) { n = clamp(n, 0, LV.length - 1); if (n === V.level) return; V.level = n; if (W) V.resize(W, H); };

    // ---------- people: one body in three finenesses (athlete.js), and a table of where every man's bones are
    var oz = 0, big = 1.32, A = window.RCAthlete, MW = 56, MOST = 72, men = { n: 0, data: new Float32Array(MW * 4 * MOST), x: [], z: [], lod: [] }, BIND = [];
    function squad() {
      men.lod = [1.1, 1.9, 3.1].map(function (k) {
        var b = A.build(k), m = { n: b.n, vao: gl.createVertexArray(), ib: gl.createBuffer(), rows: new Float32Array(MOST), count: 0 }, vb = gl.createBuffer(), eb = gl.createBuffer(), at = 0;
        gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, b.v, gl.STATIC_DRAW);
        [3, 3, 2, 4, 4].forEach(function (c, i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, gl.FLOAT, false, 64, at); at += c * 4; });
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, b.i, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 1, gl.FLOAT, false, 4, 0); gl.vertexAttribDivisor(5, 1); gl.bindVertexArray(null); return m;
      });
      T.men = tex(MW, MOST, gl.RGBA, gl.FLOAT, gl.RGBA32F, gl.NEAREST);
    }
    function frame(Y, z) { var X = unit(cross(Y, z)); return [X, Y, cross(X, Y)]; }
    (function () {                                         // how each bone lies in the body as it was made
      var F0 = [0, 0, 1], J = A.J, side = function (p, s) { return [p[0] * s, p[1], p[2]]; }, to = function (a, b) { return unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); };
      BIND = [[frame([0, 1, 0], F0), J.hip], [frame([0, 1, 0], F0), J.neck], [frame([0, 1, 0], F0), J.neck]];
      [-1, 1].forEach(function (s) { var d = [A.AD[0] * s, A.AD[1], 0]; BIND.push([frame(d, F0), side(J.shoulder, s)], [frame(d, F0), side(J.elbow, s)], [frame(d, F0), side(J.wrist, s)], [frame(to(side(J.thigh, s), side(J.knee, s)), F0), side(J.thigh, s)], [frame(to(side(J.knee, s), side(J.ankle, s)), F0), side(J.knee, s)], [frame([0, 1, 0], F0), side(J.ankle, s)]); });
    })();
    // Put a man on the field: where, which way he faces, his kit, the pose (hips, neck, hands and feet), his number, and how he tumbles.
    function person(x, y, z, face, kit, pose, num, turnBy) {
      if (men.n >= MOST) return;
      var R = [face, 0, 0], U = [0, 1, 0], F = [0, 0, face], row = men.n++, D = men.data, base = row * MW * 4; z -= oz; men.x[row] = x; men.z[row] = z;
      if (pose.yaw !== undefined) { R = [Math.cos(pose.yaw), 0, -Math.sin(pose.yaw)]; F = [Math.sin(pose.yaw), 0, Math.cos(pose.yaw)]; }
      if (turnBy) { var a = turnBy[0], b = turnBy[1], ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); U = [sb, ca * cb, sa * cb]; F = unit([0, -sa * face, ca * face]); R = unit(cross(U, F)); F = cross(R, U); }
      function set3(k, fr, o) {                            // a bone's matrix: undo how it was made, then lay it where it is now
        var B = BIND[k][0], b0 = BIND[k][1], m = [], c, r, q; for (r = 0; r < 3; r++) for (c = 0; c < 3; c++) m[r * 3 + c] = fr[0][r] * B[0][c] + fr[1][r] * B[1][c] + fr[2][r] * B[2][c];
        var t = [0, 1, 2].map(function (r) { return o[r] - m[r * 3] * b0[0] - m[r * 3 + 1] * b0[1] - m[r * 3 + 2] * b0[2]; }), at = [x, y, z];
        for (r = 0; r < 3; r++) { q = base + (k * 3 + r) * 4; for (c = 0; c < 3; c++) D[q + c] = (R[r] * m[c] + U[r] * m[3 + c] + F[r] * m[6 + c]) * big; D[q + 3] = at[r] + (R[r] * t[0] + U[r] * t[1] + F[r] * t[2]) * big; }
      }
      function mix3(p, X, i, Y, j, Z, k) { return [p[0] + X[0] * i + Y[0] * j + Z[0] * k, p[1] + X[1] * i + Y[1] * j + Z[1] * k, p[2] + X[2] * i + Y[2] * j + Z[2] * k]; }
      function dir(a, b) { return unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); }
      function bend(a, b, l1, l2, h) { var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]), L = clamp(l, 0.16, l1 + l2 - 0.004), t = (l1 * l1 - l2 * l2 + L * L) / (2 * L), o = Math.sqrt(Math.max(0, l1 * l1 - t * t)); d = unit(d); if (l !== L) { b[0] = a[0] + d[0] * L; b[1] = a[1] + d[1] * L; b[2] = a[2] + d[2] * L; } var dot = d[0] * h[0] + d[1] * h[1] + d[2] * h[2]; h = unit([h[0] - d[0] * dot, h[1] - d[1] * dot, h[2] - d[2] * dot]); return [a[0] + d[0] * t + h[0] * o, a[1] + d[1] * t + h[1] * o, a[2] + d[2] * t + h[2] * o]; }
      // the hips turn with the legs and the shoulders against them, as they do in a stride
      var hip = pose.hip, nk = pose.neck, ch = dir(hip, nk), H = pose.hand, G = pose.foot, ty = pose.turn === undefined ? clamp((H[1][2] - H[0][2]) * 0.45, -0.5, 0.5) : pose.turn, py = clamp((G[1][2] - G[0][2]) * 0.30, -0.35, 0.35), i, s, k;
      var fp = frame(unit([ch[0] * 0.45, ch[1] * 0.45 + 0.55, ch[2] * 0.45]), [-Math.sin(py), 0, Math.cos(py)]), fc = frame(ch, [-Math.sin(ty), 0, Math.cos(ty)]), lk = pose.look || [0, 0], fh = frame(unit([ch[0] * 0.22 + lk[0] * 0.1, ch[1] * 0.22 + 0.78, ch[2] * 0.22 - lk[1]]), [-Math.sin(lk[0]), 0, Math.cos(lk[0])]);
      function wide(fr, a, b) { return [fr[0].map(function (q) { return q * a; }), fr[1], fr[2].map(function (q) { return q * b; })]; }
      var hd0 = [nk[0] - ch[0] * 0.040, nk[1] - ch[1] * 0.040, nk[2] - ch[2] * 0.040 + 0.012], burly = kit.slim ? 1 : 1.09;
      set3(0, wide(fp, kit.slim ? 1 : 1.04, 1.04), hip); set3(1, wide(fc, burly, kit.slim ? 1 : 1.07), nk); set3(2, fh, hd0);
      for (i = 0; i < 2; i++) {
        s = i ? 1 : -1; k = 3 + i * 6;
        var hd = H[i].slice(), up1 = clamp((hd[1] - nk[1] + 0.1) / 0.6, 0, 1), sh = mix3(nk, fc[0], s * (0.235 - 0.03 * up1) * burly, fc[1], -0.125 + 0.05 * up1, fc[2], 0), el = bend(sh, hd, A.UPPER, A.FORE, pose.elbow ? [pose.elbow[0] * s, pose.elbow[1], pose.elbow[2]] : [s * 0.8, -0.6, -0.4]), y1 = dir(sh, el), y2 = dir(el, hd), f1 = frame(y1, [y2[0], y2[1] + 0.05, y2[2] + 0.12]), f2 = frame(y2, cross(f1[0], y2));
        set3(k, wide(f1, burly * 1.02, burly * 1.02), sh); set3(k + 1, wide(f2, burly, burly), el); set3(k + 2, f2, hd);
        var hp = mix3(hip, fp[0], s * 0.100, fp[1], -0.05, fp[2], 0), ft = G[i].slice(), kn = bend(hp, ft, A.THIGH, A.SHIN, [s * 0.16, 0, 1]), y3 = dir(hp, kn), y4 = dir(kn, ft), f3 = frame(y3, [-y4[0], 0.06 - y4[1], 0.16 - y4[2]]), f4 = frame(y4, cross(f3[0], y4)), off = clamp((ft[1] - 0.10) / 0.16, 0, 1), toe = pose.toe && pose.toe[i] || 0;
        set3(k + 3, wide(f3, burly, burly), hp); set3(k + 4, wide(f4, burly * 0.98, burly * 0.98), kn);
        var flat = unit([s * 0.16 - Math.sin(py) * 0.5, 0, 1]), hang = unit([f4[2][0] + y4[0] * 0.55, f4[2][1] + y4[1] * 0.55, f4[2][2] + y4[2] * 0.55]), aim = unit([flat[0] * (1 - off) + hang[0] * off, hang[1] * off - toe, flat[2] * (1 - off) + hang[2] * off]), side = unit(cross([0, 1, 0.001], aim)); set3(k + 5, [side, cross(aim, side), aim], ft);
      }
      var sd = hash(num + 0.37), tone = num % 3 ? (num % 5 ? [0.145, 0.072, 0.042] : [0.250, 0.135, 0.082]) : [0.520, 0.315, 0.215];
      [[kit.shirt, num % 32], [kit.num, sd], [kit.pants, 0], [kit.sock, 0], [kit.hat, kit.bare ? 1 : 0], [kit.stripe, 0], [kit.cage, 0], [kit.glove, 0], [tone, 0]].forEach(function (q, n) { var at = base + (45 + n) * 4; D[at] = q[0][0]; D[at + 1] = q[0][1]; D[at + 2] = q[0][2]; D[at + 3] = q[1]; });
    }
    function lineUp(near) {                                // who is close enough to draw finely; near: how far that reaches
      var i, d, q, L = men.lod; L.forEach(function (m) { m.count = 0; }); if (!men.n) return;
      for (i = 0; i < men.n; i++) { d = Math.hypot(men.x[i] - cam.x, men.z[i]); q = d < near ? 0 : d < near * 2.6 ? 1 : 2; L[q].rows[L[q].count++] = i; }
      gl.bindTexture(gl.TEXTURE_2D, T.men); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MW, men.n, gl.RGBA, gl.FLOAT, men.data.subarray(0, MW * 4 * men.n));
    }
    function drawMen(p, u, shadow) {
      if (!men.n) return; gl.useProgram(p.p); for (var k in u) set(p, k, u[k]); bindTex(p, "uNum", T.num, 0); bindTex(p, "uSh", sh.t, 1); bindTex(p, "uMen", T.men, 2);
      men.lod.forEach(function (m, q) {
        var rows = m.rows, n = m.count; if (shadow) { if (q !== 2) return; rows = new Float32Array(men.n); for (n = 0; n < men.n; n++) rows[n] = n; } if (!n) return;
        gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); gl.bufferData(gl.ARRAY_BUFFER, shadow ? rows : rows.subarray(0, n), gl.DYNAMIC_DRAW); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, n);
      });
      gl.bindVertexArray(null);
    }
    function ready(t, ph, c, arms) {                       // low and square, weight on the toes; c crouches; arms: 0 out in front, 1 reaching
      var s = Math.sin(t * 3.1 + ph) * 0.035, st = Math.sin(t * 6.2 + ph) * 0.02, h = 0.86 - 0.20 * c + Math.abs(s) * 0.6, wd = 0.30 + 0.05 * Math.sin(ph * 3), sg = Math.sin(ph) > 0 ? 1 : -1;
      return { hip: [s, h, -0.16 - 0.08 * c], neck: [s * 1.5, h + 0.56 - 0.07 * c + 0.07 * arms, 0.13 + 0.14 * c - 0.10 * arms], foot: [[-wd, 0.08, 0.10 * sg], [wd, 0.08, -0.10 * sg]], elbow: [arms > 0.5 ? 0.7 : 1, -0.5, -0.5],
               hand: [[lerp(-0.36, -0.42, arms), lerp(0.98 - 0.22 * c + st, 1.98, arms), lerp(0.40, 0.42, arms)], [lerp(0.33, 0.42, arms), lerp(1.06 - 0.22 * c - st, 1.98, arms), lerp(0.44, 0.42, arms)]] };
    }
    function running(ph) { var a = Math.sin(ph), b = Math.cos(ph), lift = Math.abs(b) * 0.06; return { hip: [0, 0.93 + lift, 0], neck: [a * 0.03, 1.49 + lift, 0.24], foot: [[-0.10, 0.12 + Math.max(0, b) * 0.46, a * 0.58 - 0.04], [0.10, 0.12 + Math.max(0, -b) * 0.46, -a * 0.58 - 0.04]], elbow: [0.35, -0.5, -1], hand: [[-0.30, 1.14 - a * 0.20, 0.20 - a * 0.42], [0.30, 1.14 + a * 0.20, 0.20 + a * 0.42]] }; }
    function backing(ph) { var a = Math.sin(ph), b = Math.cos(ph); return { hip: [0, 0.84 + Math.abs(b) * 0.03, -0.14], neck: [0, 1.38, 0.12], foot: [[-0.20, 0.10 + Math.max(0, b) * 0.22, -a * 0.36], [0.20, 0.10 + Math.max(0, -b) * 0.22, a * 0.36]], hand: [[-0.44, 1.05 + a * 0.07, 0.30], [0.44, 1.05 - a * 0.07, 0.30]] }; }
    function fallen(k) { k = clamp(k * 2.2, 0, 1); return { hip: [0.12 * k, lerp(0.84, 0.30, k), -0.2], neck: [0.55 * k, lerp(1.4, 0.55, k), -0.1], foot: [[-0.42, 0.1, 0.25], [0.35, 0.1, 0.15]], hand: [[0.05, 0.85, 0.35], [0.85 * k + 0.2, lerp(1, 0.10, k), 0.1]] }; }
    function leaping(jy) { var k = clamp(jy, 0, 1); return { hip: [0, 1.0, 0], neck: [0.03, 1.62, 0.08], foot: [[-0.16, 0.16 + 0.22 * k, -0.24 * k], [0.18, 0.12 + 0.46 * k, -0.40 * k]], hand: [[-0.17, 2.36, 0.20], [0.24, 2.44, 0.16]] }; }
    function cradling(t) {                                 // he has it: a give in the knees, and it is tucked away
      var g = Math.exp(-t * 5) * Math.sin(Math.min(1, t * 6) * Math.PI) * 0.14, e = clamp(t / 0.5, 0, 1), br = Math.sin(t * 2.4) * 0.006; e = e * e * (3 - 2 * e);
      return { hip: [0, 0.92 - g + br, -0.06], neck: [0.01, 1.485 - g * 1.2 + br, 0.07 + g * 0.5], foot: [[-0.19, 0.08, 0.13], [0.19, 0.08, -0.14]], hand: [[lerp(-0.13, 0.04, e), lerp(1.26, 1.17, e) - g, lerp(0.38, 0.30, e)], [lerp(0.13, 0.22, e), lerp(1.24, 1.13, e) - g, lerp(0.38, 0.24, e)]], elbow: [0.9, -0.5, -0.5], look: [0, -0.12 * (1 - e)] };
    }
    function carrying(ph, k) {                             // flat out, with the ball under the near arm; k: how far he has got it there
      var p = running(ph); k = k === undefined ? 1 : k; p.neck[2] += 0.06; p.hand[1] = [lerp(p.hand[1][0], 0.20, k), lerp(p.hand[1][1], 1.17, k), lerp(p.hand[1][2], 0.30, k)]; p.turn = Math.sin(ph) * -0.16; p.look = [0, 0.1]; return p;
    }
    function laidOut(k) { return { hip: [0, 0, 0], neck: [0, 0.60, 0.04], foot: [[-0.20, -0.84, 0.10 - 0.3 * k], [0.16, -0.80, -0.22 * k]], hand: [[-0.20, 1.16, 0.16], [0.22, 1.20, 0.10]], look: [0, 0.3] }; }      // full length, reaching
    function limp(t) { var a = Math.sin(t * 9), b = Math.cos(t * 7); return { hip: [0, 0, 0], neck: [0, 0.62, 0.08], foot: [[-0.32, -0.78, 0.25 * a], [0.30, -0.70, -0.3 * b]], hand: [[-0.62, 0.62 + 0.2 * b, 0.25], [0.60, 0.70 - 0.2 * a, 0.1]] }; }
    function kicking(k) {                                  // 0 set, the ball held out; 0.38 the foot meets the ball; 1 the leg all the way through
      k = clamp(k, 0, 1); var b = Math.sin(clamp(k / 0.34, 0, 1) * Math.PI * 0.62), th = clamp((k - 0.22) / 0.42, 0, 1), e = th * th * (3 - 2 * th), lean = 0.12 - 0.40 * e, hop = 0.16 * Math.sin(clamp((k - 0.45) / 0.55, 0, 1) * Math.PI), step = clamp(k / 0.3, 0, 1);
      return { hip: [0, 0.96 + hop, -0.10 + 0.22 * step], neck: [0.02, 1.58 + hop - 0.03 * e, lean + 0.16 * step], foot: [[-0.13, 0.08 + hop * 0.8, 0.02 + 0.16 * step], [0.12 + 0.03 * e, 0.10 + b * 0.36 * (1 - e) + 1.62 * e * e + hop, -0.08 - 0.62 * b * (1 - e) + 1.02 * Math.sin(e * 2.1)]], elbow: [0.6, -0.5, -0.5],
               hand: [[lerp(-0.13, -0.72, e), lerp(1.12, 1.30, e) + hop, lerp(0.52, 0.42, e)], [lerp(0.13, 0.70, clamp(k * 3, 0, 1)), lerp(1.12, 1.18, e) + hop, lerp(0.52, -0.52, clamp(k * 2.4, 0, 1))]] };
    }
    // the people along the sidelines are pictures of these same players, taken once
    var folkF, FOLK = 8;
    var STAFF = { slim: 1, bare: 1, shirt: [0.022, 0.022, 0.026], num: [0.60, 0.36, 0.04], pants: [0.30, 0.25, 0.17], sock: [0.02, 0.02, 0.02], hat: [0.022, 0.022, 0.026], stripe: [0, 0, 0], cage: [0, 0, 0], glove: [0.42, 0.26, 0.18] };
    function standing(k, hands, el) { var a = Math.sin(k * 2.7), p = { hip: [a * 0.03, 0.925, -0.02], neck: [a * 0.05, 1.49, 0.03 + 0.03 * Math.sin(k * 1.9)], foot: [[-0.16, 0.08, 0.05 * a], [0.16, 0.08, -0.05 * a]], hand: hands, elbow: el || [0.8, -0.5, -0.5], turn: a * 0.12, look: [Math.sin(k * 4.1) * 0.35, 0.05 * Math.sin(k * 3.3)] }; p.yaw = Math.PI + Math.sin(k * 1.37) * 0.45; return p; }
    var HANDS = [                                          // what people do with their hands: ten quiet things, then six when something happens
      [[[-0.25, 0.94, 0.10], [0.25, 0.94, 0.08]]], [[[-0.05, 1.32, 0.36], [0.05, 1.34, 0.37]]], [[[0.13, 1.20, 0.26], [-0.13, 1.25, 0.29]], [1, -0.6, 0.1]], [[[-0.07, 1.62, 0.36], [0.07, 1.62, 0.36]], [0.8, -0.8, 0.1]], [[[-0.24, 1.02, 0.16], [0.06, 1.50, 0.30]]],
      [[[-0.27, 1.04, -0.06], [0.27, 1.04, -0.06]], [1, 0, -0.6]], [[[-0.10, 1.16, 0.34], [0.12, 1.12, 0.34]]], [[[-0.23, 0.98, 0.14], [0.16, 1.56, 0.22]], [0.8, -0.7, 0]], [[[-0.14, 1.72, 0.12], [0.14, 1.72, 0.12]], [1, 0, 0]], [[[-0.03, 1.46, 0.30], [0.03, 1.44, 0.32]], [0.9, -0.6, 0]],
      [[[-0.36, 2.04, 0.08], [0.36, 2.04, 0.08]], [1, 0, -0.2]], [[[-0.25, 1.05, 0.10], [0.26, 2.08, 0.10]], [1, 0, -0.2]], [[[-0.10, 1.98, 0.16], [0.10, 1.98, 0.16]], [1, 0, 0]], [[[-0.33, 1.74, 0.22], [0.33, 1.74, 0.22]], [0.8, -0.6, 0]], [[[-0.30, 2.02, 0.06], [0.12, 1.50, 0.30]], [1, -0.2, 0]], [[[-0.22, 2.06, 0.12], [0.30, 1.96, 0.10]], [1, 0, 0]]
    ];
    function bake(w, h, half, high, y, light, how) {      // a strip of people into a picture, with smooth edges
      var t = gl.createTexture(), f = gl.createFramebuffer(), f2, c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), ms = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
      gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      light.uVP = mul(ortho(half, high, 0.1, 40), look([0, y, -20], [-1, 0, 0], [0, 1, 0], [0, 0, 1])); how(light);
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); f2 = fbo(t);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f2); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 5); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteFramebuffer(f2); gl.deleteRenderbuffer(c); gl.deleteRenderbuffer(d); return t;
    }
    function folk() {
      var i, k, L = { uKey: unit([-0.4, 0.8, -0.5]), uKeyC: [1.15, 1.10, 1.02], uFillC: [0.45, 0.47, 0.52], uRimC: [0.6, 0.65, 0.75], uSkyA: [0.12, 0.13, 0.16], uGndA: [0.05, 0.08, 0.03], uFog: [0, 0, 0], uCam: [0, 1.4, -20], uFogD: 0, uT: 0, uRain: 0, uSnow: 0, uBlack: 0, uHot: 0, uShOn: 0, uPt: [0, 0, 0, 0], uPtC: [0, 0, 0] };
      oz = 0; clear(); big = 1;                            // the stands: 32 people, sixteen across, the quiet ones first
      for (i = 0; i < 32; i++) { k = i < 20 ? HANDS[i % 10] : HANDS[10 + (i - 20) % 6]; person((i % 16 - 7.5) * 0.85, i < 16 ? 0 : 1.7, 0, 1, STAFF, standing(i + 1, k[0].map(function (q) { return q.slice(); }), k[1]), i * 7 + 3); }
      T.fans = bake(2048, 512, 6.8, 1.7, 0.55 + 1.7, L, function (u) { lineUp(99); drawMen(P.fan, u); });
      clear(); big = 1.32;                                 // the sideline: ten of the home team, three coaches and three with cameras
      for (i = 0; i < 16; i++) {
        k = HANDS[[0, 2, 5, 1, 4, 11, 0, 5, 10, 6, 2, 4, 5, 3, 3, 9][i]]; var kit = i < 10 ? HOME : STAFF, p = standing(i * 1.7 + 2, k[0].map(function (q) { return q.slice(); }), k[1]);
        if (i === 6 || i === 13) { p.hip[1] = 0.62; p.neck[1] = 1.17; p.hand.forEach(function (q) { q[1] -= 0.32; }); p.foot[0][2] = 0.18; p.foot[1][2] = -0.30; } if (i === 3) p.yaw += Math.PI; person((i % 16 - 7.5) * 1.55, 0, 0, 1, kit, p, i * 5 + 1);
      }
      T.folk = bake(2048, 256, 12.4, 1.55, 1.55, L, function (u) { lineUp(99); drawMen(P.men, u); }); clear();
    }
    function clear() { for (var k in M) M[k].count = 0; men.n = 0; }
    function send() { for (var k in M) if (M[k].count) { gl.bindBuffer(gl.ARRAY_BUFFER, M[k].ib); gl.bufferData(gl.ARRAY_BUFFER, M[k].data.subarray(0, M[k].count * N), gl.DYNAMIC_DRAW); } }
    function bindTex(p, k, t, n) { if (!p.u[k]) return; gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.u[k].at, n); }
    function drawParts(p, u, sent) {
      if (!sent) send(); gl.useProgram(p.p); for (var k in u) set(p, k, u[k]); bindTex(p, "uNum", T.num, 0); bindTex(p, "uSh", sh.t, 1); bindTex(p, "uArt", T.art, 2);
      for (k in M) if (M[k].count) { gl.bindVertexArray(M[k].vao); gl.drawElementsInstanced(gl.TRIANGLES, M[k].n, gl.UNSIGNED_SHORT, 0, M[k].count); }
    }

    // ---------- what flies: sparks, dust, embers and streaks of light; fire that cools into smoke; and solid pieces, popcorn, clods
    // of turf and bits of cart, that tumble, bounce and throw shadows
    var bits = [], marks = [], light = { x: 0, y: 0, z: 0, i: 0 }, SOLID = { conf: 1, turf: 1, chunk: 1 };
    V.bits = bits;
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function add(k, x, y, z, vx, vy, vz, m, sz, c, late) { if (bits.length < 900) bits.push({ k: k, x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, t: -(late || 0), m: m, s: sz, c: c, r: Math.random() * 6.28, a: rnd(-9, 9), h: Math.random() }); }
    V.spray = function (kind, x, y, z, n, vz, col) {
      n = Math.round(n * [1, 0.8, 0.6, 0.35][V.level]); vz = vz || 0;
      for (var i = 0; i < n; i++) {
        var a = Math.random() * 6.283, e = Math.random(), s, up;
        if (kind === "spark") { s = 5 + e * 17; up = rnd(-0.4, 1); add(kind, x, y, z, Math.cos(a) * s * 0.7, up * s, Math.sin(a) * s * 0.7 + vz, 0.22 + e * 0.45, 0.022 + e * 0.026, col); }
        else if (kind === "dust") { s = 1 + e * 4; add(kind, x + rnd(-0.4, 0.4), y, z + rnd(-0.4, 0.4), Math.cos(a) * s, 0.6 + e * 1.8, Math.sin(a) * s + vz * 0.35, 0.7 + e * 0.8, 0.5 + e * 0.7, col); }
        else if (kind === "turf") { s = 1.2 + e * 3.4; add(kind, x + rnd(-0.3, 0.3), y, z, Math.cos(a) * s, 2.5 + Math.random() * 6, Math.sin(a) * s + vz * 0.45, 1.0 + e, 0.018 + e * e * 0.055, i % 3 ? [0.020, 0.045, 0.012] : [0.035, 0.022, 0.012]); }
        else if (kind === "mud") { s = 1.5 + e * 5.5; add("turf", x + rnd(-0.6, 0.6), y, z + rnd(-0.6, 0.6), Math.cos(a) * s, 3 + Math.random() * 9, Math.sin(a) * s + vz * 0.6, 0.9 + e * 0.8, 0.03 + e * e * 0.12, i % 4 ? [0.050, 0.031, 0.016] : [0.085, 0.062, 0.040]); }
        else if (kind === "ember") { s = 0.6 + e * 2; add(kind, x, y, z, Math.cos(a) * s, rnd(0.5, 3), Math.sin(a) * s + vz, 0.35 + e * 0.7, 0.03 + e * 0.04, col); }
        else { s = 2 + e * 7; add("conf", x + rnd(-0.6, 0.6), y + rnd(0, 0.8), z + rnd(-0.6, 0.6), Math.cos(a) * s, 5 + Math.random() * 13, Math.sin(a) * s + vz, 2.2 + e * 1.4, 0.11 + e * 0.075, i % 5 ? [0.96, 0.92, 0.78] : [0.98, 0.72, 0.16]); }
      }
    };
    // A blast: a flash, a ball of fire that rolls up into smoke, a ring along the grass, and pieces.
    V.boom = function (x, y, z, k, vz, pieces) {
      var q = [1, 0.8, 0.6, 0.4][V.level], i, a, e; light = { x: x, y: y + 1, z: z, i: 1.9 * k };
      for (i = 0; i < 22 * k * q; i++) { a = Math.random() * 6.283; e = Math.random(); add("fire", x + Math.cos(a) * 0.5, y + e * 0.8, z + Math.sin(a) * 0.5, Math.cos(a) * (2 + 5 * e), 2 + Math.random() * 8 * k, Math.sin(a) * (2 + 5 * e) + (vz || 0) * 0.22, 0.26 + 0.55 * e, (0.8 + 0.9 * e) * k); }
      for (i = 0; i < 13 * k * q; i++) { a = Math.random() * 6.283; e = Math.random(); add("smoke", x + Math.cos(a) * 0.7, y + 0.6 + e, z + Math.sin(a) * 0.7, Math.cos(a) * (1 + 2 * e), 1.5 + 3 * e, Math.sin(a) * (1 + 2 * e) + (vz || 0) * 0.10, 1.4 + 1.2 * e, (1.1 + 1.1 * e) * k, null, 0.03 + 0.14 * e); }
      V.spray("spark", x, y + 0.6, z, 46 * k, (vz || 0) * 0.3); V.spray("ember", x, y + 1, z, 26 * k, (vz || 0) * 0.25);
      for (i = 0; i < 9; i++) { a = Math.random() * 6.283; e = 4 + Math.random() * 6; add("streak", x, y + 0.6, z, Math.cos(a) * e, 7 + Math.random() * 11, Math.sin(a) * e + (vz || 0) * 0.3, 0.9 + Math.random() * 0.5, 0.06); }
      if (pieces) for (i = 0; i < 16 * q; i++) { a = Math.random() * 6.283; e = 3 + Math.random() * 7; add("chunk", x + rnd(-0.7, 0.7), y + rnd(0.3, 2), z + rnd(-0.9, 0.9), Math.cos(a) * e, 6 + Math.random() * 11, Math.sin(a) * e + (vz || 0) * 0.35, 2.6, rnd(0.14, 0.42), i % 3 ? [0.03, 0.03, 0.034] : [1, 0.62, 0.05]); }
      add("ring", x, 0.08, z, 0, 0, 0, 0.55, 9 * k); V.mark(z, 2.3 * k, 0.75);
    };
    // A firework shell: a ball of stars that hang, droop and go out, lighting what is under them.
    V.burst = function (x, y, z, k, col, vz) {
      var n = Math.round(96 * k * [1, 0.8, 0.55, 0.35][V.level]), i, a, u, r, sp; light = { x: x, y: y, z: z, i: 2.2 * k };
      for (i = 0; i < n; i++) { a = Math.random() * 6.283; u = rnd(-1, 1); r = Math.sqrt(1 - u * u); sp = (i % 4 ? rnd(27, 31) : rnd(10, 24)) * k; add("star", x, y, z, Math.cos(a) * r * sp, u * sp + 2, Math.sin(a) * r * sp + (vz || 0) * 1.15, rnd(0.8, 1.7), 0.05 + 0.03 * Math.random(), i % 6 ? col : [1.3, 1.25, 1.15]); }
      add("pop", x, y, z, 0, 0, (vz || 0) * 0.5, 0.16, 3.4 * k, col);
      for (i = 0; i < 5; i++) { a = Math.random() * 6.283; add("smoke", x + Math.cos(a) * 0.6, y, z + Math.sin(a) * 0.6, Math.cos(a) * 2, 0.6, Math.sin(a) * 2 + (vz || 0) * 0.3, 1.2 + Math.random(), 1.0 * k, null, 0.05); }
    };
    V.puff = function (x, y, z, n, vz, s) { for (var i = 0; i < n; i++) { var a = Math.random() * 6.283; add("smoke", x + Math.cos(a) * 0.3, y, z + Math.sin(a) * 0.3, Math.cos(a) * 1.4, rnd(0.6, 2.2), Math.sin(a) * 1.4 + (vz || 0) * rnd(0.05, 0.3), 0.8 + Math.random() * 0.8, (s || 0.6) * rnd(0.7, 1.3), null, Math.random() * 0.05); } };
    V.hoop = function (x, y, z, r, m) { add("ring", x, y, z, 0, 0, 0, m || 0.4, r); };
    V.mark = function (z, r, a) { marks.push({ z: z, r: r, a: a }); if (marks.length > 24) marks.shift(); };      // a divot, or a scorch
    V.flare = function (x, y, z, i) { light = { x: x, y: y, z: z, i: i }; };
    V.tick = function (dt) {
      light.i *= Math.exp(-dt * 6);
      for (var i = bits.length - 1; i >= 0; i--) {
        var b = bits[i], k = b.k, d; b.t += dt; if (b.t > b.m) { bits[i] = bits[bits.length - 1]; bits.pop(); continue; } if (b.t < 0) continue;
        b.vy -= (k === "dust" ? 0.8 : k === "ember" ? -1.5 : k === "fire" ? -5 : k === "smoke" ? -1.2 : k === "conf" ? 15 : k === "star" ? 6.5 : k === "ring" || k === "pop" ? 0 : 20) * dt;
        d = Math.exp(-dt * (k === "fire" ? 3.6 : k === "smoke" ? 1.7 : k === "dust" ? 2.6 : k === "conf" ? 0.9 : k === "spark" ? 1.6 : k === "star" ? 3.4 : 0.3)); b.vx *= d; b.vz *= d; if (k === "fire" || k === "smoke" || k === "dust" || k === "star") b.vy *= d;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += b.a * dt;
        if (SOLID[k]) { var lo = b.s * (k === "chunk" ? 0.3 : 0.6); if (b.y < lo) { b.y = lo; b.vy *= k === "conf" ? -0.42 : -0.28; b.vx *= 0.6; b.vz *= 0.6; b.a *= 0.55; } } else if (k !== "ring" && b.y < 0.05) { b.y = 0.05; b.vy = Math.abs(b.vy) * 0.3; }
      }
    };
    function fx(x, y, z, s, kind, col, a, cover, axis, k, wide, heat) {
      if ((fxN + 1) * 16 > fxData.length) return; var d = fxData, o = fxN++ * 16;
      d[o] = x; d[o + 1] = y; d[o + 2] = z - oz; d[o + 3] = s; d[o + 4] = axis ? axis[0] : 0; d[o + 5] = axis ? axis[1] : 0; d[o + 6] = axis ? axis[2] : 0; d[o + 7] = kind; d[o + 8] = col[0]; d[o + 9] = col[1]; d[o + 10] = col[2]; d[o + 11] = cover || 0; d[o + 12] = k || 0; d[o + 13] = wide || 1; d[o + 14] = a; d[o + 15] = heat || 0;
    }
    function face(a, b, c, d, kind, u0, u1, v0, v1) {      // a, b along one edge, d, c along the other
      if ((bigN + 6) * 6 > bigData.length) return;
      [[a, u0, v0], [b, u1, v0], [c, u1, v1], [a, u0, v0], [c, u1, v1], [d, u0, v1]].forEach(function (q) { var o = bigN++ * 6; bigData[o] = q[0][0]; bigData[o + 1] = q[0][1]; bigData[o + 2] = q[0][2]; bigData[o + 3] = kind; bigData[o + 4] = q[1]; bigData[o + 5] = q[2]; });
    }
    var BOWL = [[31, 0, 1], [31, 1.35, 2], [53, 15, 3], [53, 19.4, 4], [50, 19.6, 2], [74, 37, 4], [74, 41, 4], [60, 43, 0]];

    var SC = {                                             // sunset, clear, rain, snow, dark: sky top, middle, low; key, fill, rim; fog, how thick
      sun: [[0.035, 0.05, 0.17], [0.30, 0.15, 0.24], [0.95, 0.34, 0.11], [1.22, 0.98, 0.76], [0.42, 0.36, 0.42], [1.5, 0.66, 0.26], [0.20, 0.115, 0.13], 0.0034],
      clear: [[0.004, 0.007, 0.020], [0.010, 0.018, 0.045], [0.035, 0.055, 0.105], [1.30, 1.26, 1.18], [0.50, 0.54, 0.62], [0.75, 0.85, 1.05], [0.030, 0.045, 0.080], 0.0038],
      rain: [[0.010, 0.014, 0.020], [0.030, 0.038, 0.050], [0.085, 0.100, 0.125], [1.02, 1.08, 1.16], [0.44, 0.49, 0.58], [0.8, 0.95, 1.15], [0.075, 0.090, 0.115], 0.0062],
      snow: [[0.022, 0.028, 0.045], [0.065, 0.080, 0.115], [0.16, 0.19, 0.25], [1.15, 1.18, 1.24], [0.52, 0.56, 0.64], [0.85, 0.95, 1.1], [0.14, 0.165, 0.215], 0.0066],
      dark: [[0.002, 0.002, 0.006], [0.005, 0.005, 0.014], [0.020, 0.014, 0.026], [0.50, 0.46, 0.44], [0.22, 0.20, 0.24], [1.4, 0.90, 0.25], [0.014, 0.012, 0.022], 0.0044]
    };
    function sceneMix(w) {
      var n = { sun: w.sun, clear: Math.max(0, 1 - w.sun - w.rain - w.snow - w.black), rain: w.rain, snow: w.snow, dark: w.black }, t = 0, o = [], k, i;
      for (k in n) t += n[k];
      for (i = 0; i < 8; i++) { o[i] = i === 7 ? 0 : [0, 0, 0]; for (k in n) { var q = n[k] / t; if (i === 7) o[i] += SC[k][i] * q; else for (var j = 0; j < 3; j++) o[i][j] += SC[k][i][j] * q; } }
      return o;
    }
    var cam = { x: 0, y: 3, z: -8 }, trail = [], lastTrail = 0, was = {}, LEFT = -46;      // LEFT: how far back up the field anything can still be in the picture
    V.cam = cam; V.cut = function (clean) { trail.length = 0; cam.cut = true; if (clean) { bits.length = 0; marks.length = 0; light.i = 0; } };
    V.kick = function (punch, roll) { cam.punch = Math.max(cam.punch || 0, punch); if (roll) cam.roll = (cam.roll || 0) + roll; };

    // ---------- one frame. s: the flight f, mode ("tee", "fly", "down"), and what is going on
    V.draw = function (s, dt, wdt) {
      if (!V.ok || !size || gl.isContextLost()) return false;
      var f = s.f, i, j, o, t = s.t, col = sceneMix(s), GOLD = [1, 0.62, 0.05], ease = cam.cut ? 1 : 1 - Math.exp(-dt * 9), asp = size.w / size.h;
      if (wdt === undefined) wdt = dt; if (wdt > 0) V.tick(wdt);
      // The camera stands on the near sideline and looks across the field and a little downfield, so the ball crosses the picture
      // from left to right and what it is coming to is ahead of it. Each shot is set by what is where in the frame: the spot on
      // the grass under the ball sits at (gx, gy), and it backs off (dd) until the ball fits as well.
      var fast = clamp((f.speed - 28) / 45, 0, 1), tall = asp < 1, q = {}, by0 = Math.max(0, f.y), snapTo = cam.cut || cam.dd === undefined, k0;
      q.sy = 0.47; q.pitch = -0.045; q.ay = 0;
      if (s.mode === "fly" && s.swing > 0) { q.yaw = 0.60; q.gx = tall ? -0.36 : -0.32; q.gy = tall ? -0.74 : -0.64; q.dd = 6.4; q.pitch = -0.015; q.sy = 0.42; }      // in close for the kick
      else if (s.mode === "fly") {
        q.yaw = 0.44; q.gx = tall ? -0.44 : -0.54; q.gy = lerp(-0.60, -0.84, clamp(by0 / 16, 0, 1));
        q.dd = Math.max(13.5 + fast * 8, (by0 + 2.2) / (q.sy * (tall ? 1.3 : 1) * (0.62 - q.gy)));
      } else if (s.mode === "down") { q.yaw = 0.36 + Math.min(0.34, s.age * 0.13); q.gx = tall ? 0 : 0.16; q.gy = -0.42; q.dd = 9.5; q.pitch = -0.09; }
      else { q.yaw = 0.60 + 0.012 * Math.sin(t * 0.3); q.gx = tall ? -0.40 : -0.36; q.gy = tall ? -0.80 : -0.66; q.dd = 7.4; q.pitch = -0.015; q.sy = 0.42; }
      for (k0 in V.peek || {}) q[k0] = V.peek[k0];
      var rate = { sy: 5, pitch: 3, ay: 6, yaw: 2.6, gx: 3, gy: 3.6, dd: s.mode === "fly" ? 3.6 : 4.5 };
      for (k0 in q) cam[k0] = snapTo ? q[k0] : lerp(cam[k0], q[k0], 1 - Math.exp(-dt * rate[k0]));
      if (snapTo) { cam.v = f.speed; cam.lag = 0; cam.roll = 0; cam.punch = 0; }
      cam.lag = clamp((cam.lag + (s.mode === "fly" ? f.speed - cam.v : 0) * dt) * Math.exp(-dt * 2.4), -5, 9); cam.v = lerp(cam.v, f.speed, 1 - Math.exp(-dt * 6));       // a boost throws the ball ahead of the camera for a moment
      cam.punch = (cam.punch || 0) * Math.exp(-dt * 5.5); cam.roll = (cam.roll || 0) * Math.exp(-dt * 4.5);
      var sy = cam.sy * (1 - 0.20 * cam.punch), sx = sy * asp; if (sx < 0.56) { sx = 0.56; sy = sx / asp; }
      var jig = (s.shake || 0) * 0.012, w1 = Math.sin(t * 61) * 0.6 + Math.sin(t * 97 + 1) * 0.4, w2 = Math.sin(t * 73 + 2) * 0.6 + Math.sin(t * 109) * 0.4, roll = cam.roll + jig * 0.045 * Math.sin(t * 53);
      var D = [-Math.cos(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.sin(cam.yaw) * Math.cos(cam.pitch)], R = unit(cross([0, 1, 0], D)), U = cross(D, R), az = f.z - cam.lag, ox0 = cam.gx * sx * cam.dd - w1 * jig, oy0 = cam.gy * sy * cam.dd - w2 * jig;
      cam.x = -D[0] * cam.dd - R[0] * ox0 - U[0] * oy0; cam.y = Math.max(0.55, cam.ay - D[1] * cam.dd - R[1] * ox0 - U[1] * oy0); cam.z = az - D[2] * cam.dd - R[2] * ox0 - U[2] * oy0;
      var cx = cam.x, cy = cam.y, cut = snapTo; cam.cut = false; oz = cam.z;
      var cr = Math.cos(roll), sr = Math.sin(roll), R2 = [R[0] * cr + U[0] * sr, R[1] * cr + U[1] * sr, R[2] * cr + U[2] * sr], U2 = [U[0] * cr - R[0] * sr, U[1] * cr - R[1] * sr, U[2] * cr - R[2] * sr];
      var eye = [cx, cy, 0], view = look(eye, R2, U2, D), vp = mul(persp(sx, sy, 0.25, 420), view); V.vp = vp; V.oz = oz;
      var move = cut || !was.t || dt <= 0 ? [0, 0, 0] : [cx - was.x, cy - was.y, oz - was.z]; was = { t: 1, x: cx, y: cy, z: oz };

      // ---- what is on the field
      clear(); fxN = 0; bigN = 0;
      var glow = s.hot > 1 ? 0.10 + 0.05 * s.hot : 0, tin = 0, RED = [1, 0.07, 0.04], PAD = [0.62, 0.36, 0.035], STEEL = [0.30, 0.30, 0.32];
      {
        for (i = -1; i < 2; i += 2) for (j = 0; j < BOWL.length - 1; j++) { if (i > 0 && cx > 29) continue; var a = BOWL[j], b = BOWL[j + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = a[2], off = i > 0 ? 7 : 0; face([i * a[0], a[1], -110], [i * a[0], a[1], 300], [i * b[0], b[1], 300], [i * b[0], b[1], -110], k, -i * (oz - 110 + off), -i * (oz + 300 + off), j === 4 ? 60 : 0, k === 2 ? len + (j === 4 ? 60 : 0) : 1); }
        face([-130, 1.4, 296], [130, 1.4, 296], [130, 46, 330], [-130, 46, 330], 2, -130, 130, 0, 56); face([-30, 46, 326], [30, 46, 326], [30, 67, 326], [-30, 67, 326], 6, 0, 1, 1, 0);
        for (var lz0 = Math.floor((oz - 100) / 44) * 44 + 22; lz0 < oz + 300; lz0 += 44) for (i = -1; i < 0; i += 2) {
          var bz = lz0 - oz, on = 1 - 0.93 * s.black; put(M.pole, [0.5, 0, 0], [0, 16, 0], [0, 0, 0.5], i * 73, 38, bz, [0.06, 0.06, 0.07], 5);
          put(M.box, [0, 0, 9], [i * -1.2, 5.4, 0], [1, 0, 0], i * 72, 54, bz, [0.05, 0.05, 0.06], 5);
          for (j = 0; j < 15; j++) put(M.pad, [0.3, 0, 0], [0, 0.62, 0], [0, 0, 0.62], i * (71.3 + (j / 5 | 0) * 0.3), 52.3 + (j / 5 | 0) * 1.7, bz + (j % 5 - 2) * 1.65, [1, 0.97, 0.9], 4, null, 7 * on);
          fx(i * 70, 54, lz0, 15, 1, [0.95, 0.97, 1], (0.62 - 0.2 * s.sun) * on, 0); fx(i * 66, 48, lz0, 34, 0, [0.6, 0.7, 0.9], (0.07 + 0.08 * (s.rain + s.snow)) * on, 0);
          for (j = 0; j < 3; j++) fx(i * 48, 31, lz0 + (j - 1) * 7, 6.5, 14, [0.75, 0.84, 1], (0.050 + 0.05 * (s.rain + s.snow)) * on, 0, [i * 46, 48, (j - 1) * -16]);
        }
        for (i = 0; i < 230; i++) {                        // the home sideline: the team, the coaches, and the people with cameras
          var id = Math.floor(oz / 1.15) + 230 - i - 46, pz = id * 1.15 + (hash(id) - 0.5) * 0.7, hs = hash(id * 1.37 + 0.2), crew = hash(Math.floor(pz / 34) * 1.7 + 0.3); if (hs > (crew < 0.70 ? 0.80 : 0.22) || pz - oz > 210) continue;
          var hk = hash(id * 2.3 + 0.7), wh = crew < 0.70 ? Math.floor(hk * 13) : 10 + Math.floor(hk * 6), br = 0.95 - 0.55 * s.black, hop = s.cheer * Math.abs(Math.sin(t * 7 + hk * 9)) * 0.35, sx9 = -28.9 - 1.5 * hash(id * 3.1);
          if (s.cheer > 0.3 && wh < 10 && hk * 7 % 1 < s.cheer) wh = hk * 3 % 1 < 0.5 ? 5 : 8; fx(sx9, 0.05, pz, 0.75, 12, [0, 0, 0], 0.5, 1); fx(sx9, 1.55 + hop, pz, 1.55, 6, [br, br, br], 1, 1, null, wh, 0.5);
        }
        for (i = Math.floor((oz - 40) / 17); i * 17 < oz + 190; i++) { if (hash(Math.floor(i * 17 / 34) * 1.7 + 0.3) > 0.70) continue; var kz = i * 17 + 6; box(-30.35, 0.55, kz, 0.42, 0.07, 5.2, [0.42, 0.43, 0.45], 5); box(-30.55, 0.95, kz, 0.06, 0.34, 5.2, [0.42, 0.43, 0.45], 5); [-2.2, 0, 2.2].forEach(function (g) { box(-30.35, 0.27, kz + g, 0.36, 0.52, 0.07, STEEL, 5); }); if (i % 2) { box(-30.2, 0.62, kz + 4.6, 0.55, 0.06, 1.5, [0.03, 0.03, 0.034], 5); box(-30.2, 0.32, kz + 4.6, 0.50, 0.60, 1.4, [0.03, 0.03, 0.034], 5); disc(-30.2, 0.92, kz + 4.3, 0.17, 0.30, [0.70, 0.30, 0.02], 5); disc(-30.2, 0.92, kz + 4.9, 0.17, 0.30, [0.70, 0.30, 0.02], 5); } }
      }
      face([-90, 0, -110], [90, 0, -110], [90, 0, 340], [-90, 0, 340], 0, 0, 1, 0, 1);

      // the soft shadows from the banks of lights that do not cast a sharp one
      function casts(x, z, len, wide, up) { if (tin || z - oz > 95) return; var a = 0.30 * (1 - 0.8 * s.black) * clamp(1.1 - (z - oz) / 95, 0, 1) / (1 + (up || 0) * 0.5); fx(x, 0.035, z, wide * 1.7, 12, [0, 0, 0], a * 1.25, 1); [[-0.85, 0.35], [0.8, 0.5], [0.25, -0.9]].forEach(function (q) { fx(x, 0.03, z, wide, 13, [0, 0, 0], a, 1, [q[0] * len, 0, q[1] * len]); }); }
      f.pairs.forEach(function (g) { if (g.z - oz < LEFT || g.z - oz > 170) return; person(g.x, 0, g.z, g.team === "home" ? 1 : -1, g.team === "home" ? HOME : AWAY, g.v > 2 ? (g.team === "home" ? running(g.ph) : backing(g.ph)) : ready(t, g.look * 9, 0, 0), Math.floor(g.look * 32)); casts(g.x, g.z, 2.6, 0.42); });
      function ring(o, r, c, a) { if (o.z - oz > 170) return; fx(0, 0.06, o.z, r, 15, c, a * 0.62, 0); fx(0, 0.05, o.z, r * 1.45, 12, c, 0.13 * a, 0); }
      function box(x, y, z, a, b, c, col, mat, c2, k) { put(M.box, [a, 0, 0], [0, b, 0], [0, 0, c], x, y, z - oz, col, mat, c2, k); }
      function disc(x, y, z, r, h, col, mat, c2, k) { put(M.pad, [r, 0, 0], [0, h, 0], [0, 0, r], x, y, z - oz, col, mat, c2, k); }
      function rod(x, y, z, x2, y2, z2, r, col) { var e = [x2 - x, y2 - y, z2 - z], a = unit(cross(e, Math.abs(e[1]) > 0.9 * Math.hypot(e[0], e[2]) ? [1, 0, 0] : [0, 1, 0])), b = unit(cross(a, e)); put(M.pole, a.map(function (q) { return q * r; }), e, b.map(function (q) { return q * r; }), x, y, z - oz, col, 5); }
      function post(x, y, z, r, h, col, mat) { put(M.pole, [r, 0, 0], [0, h, 0], [0, 0, r], x, y, z - oz, col, mat || 5); }
      marks.forEach(function (m) { if (m.z - oz > LEFT) { fx(0, 0.025, m.z, m.r, 12, [0.02, 0.012, 0.006], m.a, 1); fx(0, 0.028, m.z + 0.1, m.r * 0.5, 12, [0.01, 0.006, 0.004], m.a, 1); } });
      var pulse = 0.72 + 0.14 * Math.sin(t * 5), held = null;
      f.obs.forEach(function (o) {
        var d = o.z - oz, a, k, y, q; if (d < LEFT || d > 250 || o.gone) return;
        if (o.kind === "tramp") {                            // a round trampoline: padded rim, woven bed, steel legs; the bed gives as the ball lands
          k = o.done && o.t < 0.6 ? Math.sin(o.t * 24) * 0.62 * (1 - o.t / 0.6) : 0; if (!o.done) ring(o, 3.35, GOLD, pulse);
          put(M.rim, [2.86, 0, 0], [0, 0.20, 0], [0, 0, 2.86], 0, 0.98, d, PAD, 0); put(M.bed, [2.72, 0, 0], [0, 0.05 + Math.abs(k), 0], [0, 0, 2.72], 0, 1.0, d, [0.030, 0.030, 0.034], 10, PAD, 30); put(M.hoop, [2.80, 0, 0], [0, 2.0, 0], [0, 0, 2.80], 0, 0.88, d, STEEL, 5);
          for (q = 0; q < 6; q++) { a = q * Math.PI / 3 + 0.25; var a1 = a - 0.16, a2 = a + 0.16; [a1, a2].forEach(function (g) { rod(Math.cos(g) * 2.80, 0.88, o.z + Math.sin(g) * 2.80, Math.cos(g) * 2.92, 0.05, o.z + Math.sin(g) * 2.92, 0.050, STEEL); }); rod(Math.cos(a1) * 2.92, 0.05, o.z + Math.sin(a1) * 2.92, Math.cos(a2) * 2.92, 0.05, o.z + Math.sin(a2) * 2.92, 0.050, STEEL); } casts(0, o.z, 1.8, 2.5);
        } else if (o.kind === "punter") {                    // one of ours, waiting to kick it on
          if (!o.done) ring(o, 1.7, GOLD, pulse); person(-0.35, 0, o.z - 0.7, 1, HOME, o.done ? kicking(clamp(0.45 + o.t * 2.2, 0, 1)) : o.spare ? kicking(0.38 * (1 - (s.again || 0))) : ready(t, o.ph, 0.1, 0), 5 + Math.floor(o.look * 20)); casts(-0.35, o.z - 0.7, 2.6, 0.42);
        } else if (o.kind === "cart") {                      // the popcorn cart: hit it and the lot goes up
          if (o.done) return; ring(o, 2.7, GOLD, pulse); y = 0.62; casts(0, o.z, 3.0, 1.4);
          box(0, y + 0.50, o.z, 1.80, 0.92, 2.60, [0.026, 0.026, 0.030], 5); box(0, y + 0.99, o.z, 1.96, 0.09, 2.78, PAD, 5); box(0, y + 0.03, o.z, 1.90, 0.07, 2.70, PAD, 5);
          for (q = 0; q < 2; q++) { box(0.905 * (q ? 1 : -1), y + 0.50, o.z, 0.02, 0.62, 2.10, PAD, 5); box(0.915 * (q ? 1 : -1), y + 0.50, o.z, 0.02, 0.54, 2.02, [0.030, 0.030, 0.034], 5); }
          for (q = 0; q < 4; q++) post((q % 2 ? 1 : -1) * 0.84, y + 1.02, o.z + (q > 1 ? 1 : -1) * 1.22, 0.034, 1.42, STEEL);
          for (q = 0; q < 46; q++) { a = hash(q + 0.3); k = hash(q + 0.7); put(M.kern, [0.15, 0, 0], [0, 0.14, 0.05], [0, -0.05, 0.15], (a - 0.5) * 1.45, y + 1.12 + hash(q + 0.9) * 0.62 * (1 - 1.5 * Math.abs(k - 0.5)), d + (k - 0.5) * 2.2, q % 4 ? [0.72, 0.66, 0.50] : [0.80, 0.56, 0.14], 0); }
          post(0, y + 2.05, o.z, 0.20, 0.22, STEEL); disc(0, y + 2.02, o.z, 0.34, 0.06, [1, 0.80, 0.45], 4, null, 4);
          put(M.roof, [1.16, 0, 0], [0, 0.66, 0], [0, 0, 1.62], 0, y + 2.46, d, PAD, 12, [0.028, 0.028, 0.032], 5); disc(0, y + 3.15, o.z, 0.13, 0.13, PAD, 5); fx(0, y + 1.65, o.z, 2.2, 0, [1, 0.72, 0.34], 0.30, 0);
          [-1, 1].forEach(function (g) { put(M.hoop, [0, 0.62, 0], [g * 2.2, 0, 0], [0, 0, 0.62], g * 1.02, 0.64, d - 0.42, PAD, 5); put(M.spokes, [1, 0, 0], [0, 0.62, 0], [0, 0, 0.62], g * 1.02, 0.64, d - 0.42, PAD, 5); post(g * 0.78, 0, o.z + 1.10, 0.035, 0.66, STEEL); rod(g * 0.72, y + 0.86, o.z + 1.30, g * 0.72, y + 1.02, o.z + 1.86, 0.035, STEEL); }); rod(-0.76, y + 1.02, o.z + 1.86, 0.76, y + 1.02, o.z + 1.86, 0.045, [0.10, 0.055, 0.03]);
        } else if (o.kind === "machine") {                   // the passing machine: two wheels turning against each other, and the ball goes between them
          if (!o.done) ring(o, 2.1, GOLD, pulse); casts(0, o.z, 2.2, 0.9); var got = f.grip && f.grip.o === o, spin = got ? t * 60 : t * 17, kick2 = o.done && !got ? 0.22 * Math.exp(-o.t * 7) : 0, zb = o.z - kick2;
          [[2.72, 1], [1.00, -1]].forEach(function (w) {
            var sp = spin * w[1], c = Math.cos(sp), n = Math.sin(sp), r = 0.70; put(M.tire, [0.46, 0, 0], [0, c * r, n * r], [0, -n * r, c * r], 0, w[0], zb - oz, [0.020, 0.020, 0.022], 0); put(M.spokes, [1, 0, 0], [0, c * 0.46, n * 0.46], [0, -n * 0.46, c * 0.46], 0.10, w[0], zb - oz, GOLD, 5); put(M.spokes, [1, 0, 0], [0, c * 0.46, n * 0.46], [0, -n * 0.46, c * 0.46], -0.10, w[0], zb - oz, GOLD, 5);
            put(M.hoop, [0, 0.44, 0], [2.0, 0, 0], [0, 0, 0.44], 0.20, w[0], zb - oz, STEEL, 5); put(M.box, [0.47, 0, 0], [0, c * 0.10, n * 0.10], [0, -n * 0.05, c * 0.05], 0, w[0] + c * 0.655, zb - oz + n * 0.655, [0.85, 0.85, 0.82], 5);      // a white mark on the tire, to show it turning
            rod(-0.62, w[0], zb, 0.30, w[0], zb, 0.055, STEEL); disc(0.26, w[0], zb, 0.10, 0.10, STEEL, 5); box(-0.72, w[0], zb, 0.44, 0.50, 0.62, [0.030, 0.030, 0.034], 5); box(-0.72, w[0] + w[1] * 0.27, zb, 0.46, 0.05, 0.64, GOLD, 5); });
          box(-0.62, 1.86, zb, 0.15, 2.5, 0.20, STEEL, 5); box(-0.62, 0.62, zb - 0.15, 0.24, 0.24, 1.0, STEEL, 5);
          [[0.55, 1.05], [-1.55, 0.85], [-0.62, -1.75]].forEach(function (g) { rod(-0.62, 0.72, zb, g[0], 0.05, zb + g[1], 0.055, STEEL); disc(g[0], 0.05, zb + g[1], 0.13, 0.05, [0.03, 0.03, 0.03], 5); });
          [-1, 1].forEach(function (g) { rod(g * 0.17, 1.80, zb - 1.75, g * 0.17, 1.66, zb - 0.66, 0.030, STEEL); }); rod(-0.17, 1.80, zb - 1.75, 0.17, 1.80, zb - 1.75, 0.030, STEEL); rod(-0.17, 1.74, zb - 1.3, -0.62, 1.1, zb - 0.6, 0.03, STEEL);      // the chute it is fed by
          box(-0.62, 3.22, zb, 0.36, 0.26, 0.42, [0.030, 0.030, 0.034], 5); fx(-0.50, 3.24, zb + 0.24, 0.16, 0, got ? [1, 0.3, 0.1] : [0.3, 1, 0.4], 0.9, 0); if (got || (o.done && o.t < 0.5)) fx(0, 1.86, zb, 1.5, 0, [1, 0.55, 0.15], got ? 0.8 : 0.8 * (1 - o.t * 2), 0);
        } else if (o.kind === "drums") {                     // the drumline's big drums on a low stage, skins up
          casts(0, o.z, 1.6, 3.2); box(0, 0.16, o.z, 3.3, 0.32, 14.0, [0.022, 0.022, 0.026], 5); [-1, 1].forEach(function (g) { box(g * 1.655, 0.25, o.z, 0.03, 0.07, 14.0, GOLD, 4, null, o.done ? 2.8 * Math.exp(-o.t * 1.2) + 0.5 : 1.0 + 0.5 * pulse); }); fx(1.7, 0.12, o.z, 0.55, 13, GOLD, 0.0, 0, [0, 0, 1]);
          for (q = 0; q < K.DRUM.n; q++) {
            var hz = o.z + (q - (K.DRUM.n - 1) / 2) * K.DRUM.gap, ht = o.hit && o.hit[q] !== undefined ? o.hit[q] : 9, wob = ht < 0.9 ? Math.sin(ht * 44) * 0.16 * Math.exp(-ht * 5) : 0, dip = ht < 0.4 ? 0.10 * Math.exp(-ht * 12) : 0, sh = q % 2 ? [0.030, 0.030, 0.034] : PAD; if (!o.done) ring({ z: hz }, 1.62, GOLD, pulse * 0.8);
            post(0, 0.50 - dip, hz, 1.28, 0.86, sh); put(M.hoop, [1.30, 0, 0], [0, 1.9, 0], [0, 0, 1.30], 0, 1.37 - dip, hz - oz, STEEL, 5); put(M.hoop, [1.30, 0, 0], [0, 1.9, 0], [0, 0, 1.30], 0, 0.52 - dip, hz - oz, STEEL, 5);
            put(M.bed, [1.27, 0, 0], [0, 0.03 + Math.abs(wob), 0], [0, 0, 1.27], 0, 1.41 - dip, hz - oz, [0.60, 0.59, 0.55], 5); disc(0, 1.385 - dip - Math.abs(wob) * 0.8, hz, 0.42, 0.02, q % 2 ? PAD : [0.030, 0.030, 0.034], 5);
            for (k = 0; k < 10; k++) { a = k * 0.6283 + 0.3; rod(Math.cos(a) * 1.315, 0.56 - dip, hz + Math.sin(a) * 1.315, Math.cos(a) * 1.315, 1.36 - dip, hz + Math.sin(a) * 1.315, 0.022, STEEL); box(Math.cos(a) * 1.31, 0.94 - dip, hz + Math.sin(a) * 1.31, 0.07, 0.16, 0.07, STEEL, 5); }
            for (k = 0; k < 3; k++) { a = k * 2.094 + 0.6; rod(Math.cos(a) * 1.0, 0.30, hz + Math.sin(a) * 1.0, Math.cos(a) * 0.95, 0.56 - dip, hz + Math.sin(a) * 0.95, 0.05, STEEL); }
            if (ht < 0.35) fx(0, 1.5, hz, 2.6, 0, GOLD, 0.8 * (1 - ht / 0.35), 0);
          }
        } else if (o.kind === "runner") {                    // a teammate: he takes it, runs with it, and kicks it on
          var has = f.grip && f.grip.o === o, num2 = 1 + Math.floor(o.look * 28);
          if (!o.done) { ring(o, 1.8, GOLD, pulse); var rp = ready(t, o.ph, 0, 0.35); rp.yaw = Math.PI; person(0, 0, o.z, -1, HOME, rp, num2); casts(0, o.z, 2.6, 0.42); }
          else if (has) { var cp = carrying(o.ph, clamp(o.t / 0.25, 0, 1)); cp.yaw = Math.PI * (1 - clamp(o.t / 0.22, 0, 1)); person(-0.36, 0, o.z, 1, HOME, cp, num2); casts(-0.36, o.z, 2.6, 0.42); }
          else { person(-0.30, 0, o.z - 0.35 + Math.min(1.6, o.t * 4), 1, HOME, o.t < 0.55 ? kicking(clamp(0.45 + o.t * 1.5, 0, 1)) : ready(t, o.ph, 0, 0), num2); casts(-0.30, o.z, 2.6, 0.42); }
          o.foes.forEach(function (g, n) {
            if (g.z - oz < LEFT) return; var j2 = g.t ? clamp(g.t / 0.42, 0, 1) : 0, sg = g.x < 0 ? 1 : -1;
            if (!g.t) { person(g.x, 0, g.z, -1, STAR, ready(t, g.look * 9, has ? 0.8 : 0.1, 0), Math.floor(g.look * 32)); casts(g.x, g.z, 2.6, 0.42); }
            else { var gy2 = lerp(1.25, 0.34, j2 * j2) + 0.55 * Math.sin(j2 * Math.PI); person(g.x + sg * 0.62 * j2, gy2, g.z - 1.0 * j2, -1, STAR, laidOut(j2), Math.floor(g.look * 32), [-1.46 * Math.min(1, j2 * 1.7), sg * 0.30 * j2]); casts(g.x + sg * 0.62 * j2, g.z - 1.0 * j2, 2.2, 0.6); }
          });
        } else if (o.kind === "mortars") {                   // a rack of fireworks, loaded
          if (!o.done) ring(o, 2.4, GOLD, pulse); casts(0, o.z, 1.8, 1.5); k = o.done ? 0.10 * Math.exp(-o.t * 6) * Math.sin(o.t * 50) : 0;
          [-0.78, 0.78].forEach(function (g) { box(g, 0.14, o.z, 0.14, 0.16, 3.3, STEEL, 5); }); [-1.5, 0, 1.5].forEach(function (g) { box(0, 0.24, o.z + g, 1.70, 0.08, 0.14, STEEL, 5); }); box(0.86, 0.60, o.z, 0.05, 0.34, 3.2, GOLD, 5); put(M.box, [0.02, 0, 0], [0, 0.26, 0], [0, 0, 3.1], 0.89, 0.60, d, [0.03, 0.03, 0.034], 5);
          for (q = 0; q < 6; q++) box(0.905, 0.60, o.z - 1.28 + q * 0.51, 0.012, 0.25, 0.22, GOLD, 5);
          for (q = 0; q < 10; q++) { var tx = q % 2 ? 0.40 : -0.40, tz = o.z - 1.28 + (q >> 1) * 0.64, tn = (hash(q + 0.2) - 0.5) * 0.16, le = 1.75 + (q % 4 === 1 ? 0.18 : 0), ux = tx * 0.10 + tn * 0.5, uz = 0.20 + tn + k; rod(tx, 0.26, tz, tx + ux, 0.26 + le, tz + uz, 0.215, [0.028, 0.028, 0.032]); put(M.hoop, [0.215, 0, 0], [0, 1.2, 0], [0, 0, 0.215], tx + ux * 0.98, 0.24 + le, tz + uz * 0.98 - oz, GOLD, 5); put(M.hoop, [0.215, 0, 0], [0, 1.2, 0], [0, 0, 0.215], tx + ux * 0.62, 0.26 + le * 0.62, tz + uz * 0.62 - oz, GOLD, 5); disc(tx + ux, 0.20 + le, tz + uz, 0.19, 0.02, o.done ? [1, 0.35, 0.08] : [0.35, 0.03, 0.02], o.done ? 4 : 5, null, o.done ? 3.2 * Math.exp(-o.t * 1.4) : 0); }
          box(-1.25, 0.32, o.z - 1.1, 0.5, 0.44, 0.7, [0.03, 0.03, 0.034], 5); rod(-1.1, 0.2, o.z - 0.9, -0.6, 0.12, o.z - 0.3, 0.03, [0.03, 0.03, 0.03]); if (!o.done) fx(-1.1, 0.62, o.z - 1.1, 0.22, 0, [1, 0.12, 0.06], Math.sin(t * 7) > 0 ? 1 : 0.15, 0);
        } else if (o.kind === "blimp") {                     // an airship over the field: it gives as the ball comes down on it, and springs back
          var bt = o.done ? o.t : 9, give = bt < 1.6 ? Math.exp(-bt * 3.2) * Math.cos(bt * 15) : 0, bob = Math.sin(t * 0.7 + o.ph) * 0.22 - 1.1 * Math.exp(-bt * 2.2) * Math.sin(Math.min(1, bt * 5) * 1.57), by2 = o.y + bob, sw = 0.05 * Math.sin(t * 0.5 + o.ph) + (bt < 2 ? 0.10 * Math.exp(-bt * 2) * Math.sin(bt * 9) : 0), c5 = Math.cos(sw), s5 = Math.sin(sw), HX = -1.5, HR = 2.42, HL = 7.0;
          function on(ax, ay, az) { return [HX + ax, by2 + ay * c5 + az * s5, d - ay * s5 + az * c5]; }
          put(M.hull, [HR * (1 + 0.10 * give), 0, 0], [0, HR * (1 - 0.20 * give) * c5, -HR * (1 - 0.20 * give) * s5], [0, HL * s5, HL * c5], HX, by2, d, [0.026, 0.026, 0.031], 13, PAD);
          [[0, 1], [1, 0], [-1, 0], [0, -1]].forEach(function (g) { var w = on(g[0] * 1.02, g[1] * 1.02, -5.35), up = [g[0], g[1] * c5, -g[1] * s5], ac = unit(cross(up, [0, s5, c5])); put(M.fin, ac.map(function (q) { return q * 1.6; }), up.map(function (q) { return q * 2.0; }), [0, 2.5 * s5, 2.5 * c5], w[0], w[1], w[2], PAD, 5); });
          var gd = on(0, -2.62, 0.7), g0 = on(0, -2.36, 0.7); put(M.box, [0.95, 0, 0], [0, 0.72 * c5, -0.72 * s5], [0, 2.7 * s5, 2.7 * c5], gd[0], gd[1], gd[2], [0.030, 0.030, 0.034], 5); put(M.box, [0.97, 0, 0], [0, 0.26 * c5, -0.26 * s5], [0, 2.4 * s5, 2.4 * c5], gd[0], gd[1] + 0.06, gd[2], [1, 0.82, 0.52], 4, null, 1.1);
          for (q = 0; q < 6; q++) { var gw = on(0.49, -2.56, -0.4 + q * 0.44); put(M.box, [0.02, 0, 0], [0, 0.30, 0], [0, 0, 0.05], gw[0], gw[1], gw[2], [0.03, 0.03, 0.034], 5); }
          [-1, 1].forEach(function (g) { var e = on(g * 1.15, -2.45, -0.9); put(M.orb, [0.24, 0, 0], [0, 0.24, 0], [0, 0, 0.62], e[0], e[1], e[2], PAD, 5); fx(e[0], e[1], e[2] + oz - 0.72, 0.62, 5, [0.7, 0.7, 0.72], 0.10, 0.2); rod(e[0], e[1], e[2] + oz, HX + g * 0.4, gd[1] + 0.1, gd[2] + oz, 0.05, STEEL); });
          var nose = on(0, 0, 7.02), tail2 = on(0, 0, -7.0), keel = on(0, -2.5, -2.4); fx(nose[0], nose[1], nose[2] + oz, 0.7, 0, [1, 0.95, 0.85], 0.8, 0); fx(tail2[0], tail2[1], tail2[2] + oz, 0.5, 0, [1, 0.95, 0.85], Math.sin(t * 5) > 0.7 ? 1 : 0.1, 0); fx(keel[0], keel[1], keel[2] + oz, 0.55, 0, [1, 0.12, 0.06], Math.sin(t * 5 + 2) > 0.6 ? 1 : 0.12, 0); if (!o.done) fx(HX, by2, o.z, 8.2, 0, GOLD, 0.10 + 0.06 * pulse, 0);
          casts(HX, o.z, 0.8, 3.0, 6);
        } else if (o.kind === "camera") {                    // the camera that flies over the field on four wires
          var ct = o.done ? o.t : 9, sw2 = ct < 4 ? Math.exp(-ct * 0.9) : 0, cz3 = o.z + sw2 * Math.sin(ct * 6.5) * 1.5, cy3 = o.y + Math.sin(t * 1.1 + o.ph) * 0.10 + sw2 * 0.4 * Math.sin(ct * 11), tip = sw2 * Math.sin(ct * 6.5) * 0.6, cc3 = Math.cos(tip), cs3 = Math.sin(tip), dead = o.done && !(Math.sin(ct * 40) > 0.3 && ct < 0.6);
          function part2(m, a, b, c, x, y, z, col, mat, c2, k) { put(m, [a, 0, 0], [0, b * cc3, -b * cs3], [0, c * cs3, c * cc3], x, cy3 + y * cc3 + z * cs3, cz3 - oz - y * cs3 + z * cc3, col, mat, c2, k); }
          part2(M.box, 1.05, 0.16, 1.35, 0, 0.62, 0, STEEL, 5); [-1, 1].forEach(function (g) { part2(M.box, 0.12, 0.85, 0.30, g * 0.48, 0.22, 0, [0.03, 0.03, 0.034], 5); }); part2(M.box, 0.62, 0.62, 1.05, 0, 0.0, 0, [0.030, 0.030, 0.034], 5); part2(M.box, 0.66, 0.10, 1.10, 0, 0.32, 0, PAD, 5);
          part2(M.orb, 0.36, 0.36, 0.36, 0, -0.12, -0.52, [0.012, 0.012, 0.016], 5); part2(M.orb, 0.20, 0.20, 0.10, 0, -0.14, -0.86, [0.03, 0.05, 0.10], 5); part2(M.box, 0.40, 0.30, 0.34, 0, 0.84, 0, [0.03, 0.03, 0.034], 5);
          [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (g) { var x1 = g[0] * 0.5, z1 = cz3 + g[1] * 0.62, x2 = g[0] * 44, y2 = o.y + 27, z2 = o.z + g[1] * 40; for (var n = 0; n < 5; n++) { var u0 = n / 5, u1 = (n + 1) / 5, yy = function (u) { return lerp(cy3 + 0.66, y2, u) - 2.4 * u * (1 - u); }; fx(lerp(x1, x2, (u0 + u1) / 2), (yy(u0) + yy(u1)) / 2, lerp(z1, z2, (u0 + u1) / 2), 0.030, 3, [0.62, 0.64, 0.68], 0.60, 0.4, [(x2 - x1) / 5, yy(u1) - yy(u0), (z2 - z1) / 5]); } });
          if (!dead) { fx(0, cy3 + 0.05, cz3 - 0.7, 0.55, 0, [1, 0.10, 0.05], Math.sin(t * 6) > -0.2 ? 1 : 0.25, 0); } if (!o.done) { fx(0, cy3 + 0.1, cz3, 1.75, 7, RED, 0.38 + 0.2 * pulse, 0); fx(0, 0.05, o.z, 1.1, 15, RED, 0.22, 0); }
          casts(0, cz3, 0.6, 0.5, 5);
        } else if (o.kind === "returner") {
          if (o.done) return; if (o.caught) { held = o; person(0, 0, o.z, -1, STAR, cradling(s.age), Math.floor(o.look * 32)); casts(0, o.z, 2.6, 0.42); return; } ring(o, 1.8, f.vz > K.HOT && f.z < o.z ? GOLD : RED, pulse + 0.1); k = o.leap === undefined ? clamp((0.40 - f.toGrass()) / 0.3, 0, 1) * (Math.abs(o.z - f.z) < 16 ? 0.5 : 0) : o.leap < 0.7 ? Math.sin(Math.PI * o.leap / 0.7) : 0;
          var going = Math.abs(o.v || 0) > 1.2; person(0, k * 0.85, o.z, -1, STAR, k > 0.05 ? leaping(k) : going ? (o.v < 0 ? running(o.ph) : backing(o.ph)) : ready(t, o.ph, 0, clamp(1.6 - Math.abs(o.z - f.z) / 26, 0, 1)), Math.floor(o.look * 32)); casts(0, o.z, 2.6, 0.42, k);
        } else if (o.kind === "wall") {                      // three of them, shoulder to shoulder, and up they go
          if (o.done && !o.swat) return; if (!o.done) ring(o, 2.5, f.vz > K.HOT && f.z < o.z ? GOLD : RED, pulse + 0.1);
          for (q = -1; q < 2; q++) { var eta = (o.z + q * 1.15 - f.z) / Math.max(12, f.vz), jw = o.swat ? clamp(1 - o.t * 2.4 - q * 0.12, 0, 1) : o.leap !== undefined ? clamp(1 - o.leap * 2.2, 0, 1) : f.z < o.z && f.y < 12 ? clamp((0.46 - Math.abs(eta - 0.04 * q)) / 0.24, 0, 1) : 0; jw = jw * jw * (3 - 2 * jw); var wx2 = q * -0.8, wz2 = o.z + q * 1.15; person(wx2, jw * 1.45, wz2, -1, STAR, jw > 0.04 ? leaping(jw) : ready(t, o.ph + q * 2, 0.35, clamp(1.7 - Math.abs(o.z - f.z) / 30, 0, 1)), Math.floor((o.look + (q + 1) * 0.29) % 1 * 32)); casts(wx2, wz2, 2.6, 0.42, jw); }
        } else if (o.kind === "sled") {                      // the blocking sled: vinyl pads on a steel frame, which take the pace off anything
          if (!o.done) ring(o, 2.3, RED, pulse * 0.8); k = o.done ? Math.min(1, o.t * 3) * 0.9 : 0; casts(0, o.z, 1.6, 1.7); var lean3 = o.done ? 0.30 * Math.exp(-o.t * 3) : 0;
          for (q = -1; q < 2; q++) { put(M.dummy, [0.43, 0, 0], [0, 0.86, 0.20 + lean3], [0, -0.05, 0.36], q * 1.02, 1.32, d + k, [0.230, 0.012, 0.018], 11, [0.56, 0.56, 0.58]); rod(q * 1.02, 0.18, o.z + 1.25 + k, q * 1.02, 1.55, o.z + 0.34 + k + lean3, 0.055, STEEL); rod(q * 1.02, 0.95, o.z + 0.72 + k, q * 1.02, 0.95, o.z + 0.22 + k, 0.045, STEEL); }
          rod(-1.35, 0.95, o.z + 0.72 + k, 1.35, 0.95, o.z + 0.72 + k, 0.055, STEEL); rod(-1.35, 0.18, o.z + 1.25 + k, 1.35, 0.18, o.z + 1.25 + k, 0.055, STEEL);
          [-1.12, 1.12].forEach(function (g) { rod(g, 0.08, o.z - 0.9 + k, g, 0.08, o.z + 2.0 + k, 0.065, STEEL); rod(g, 0.08, o.z + 2.0 + k, g, 0.42, o.z + 2.4 + k, 0.065, STEEL); rod(g, 0.08, o.z - 0.9 + k, g, 0.26, o.z - 1.15 + k, 0.065, STEEL); rod(g, 0.08, o.z + 1.25 + k, g, 0.18, o.z + 1.25 + k, 0.05, STEEL); });
        }
      });
      // how far: a sign every fifty yards, and a gold line across the field at the best one yet
      function sign(z, n, x, best, rise) {
        var w = String(n).split(""), wide = 0.62 * w.length + 0.75, e = unit([cx - x, 0, cam.z - z]), r = [e[2], 0, -e[0]], big2 = rise !== undefined ? 1.1 : best ? 1.35 : 1, y = rise !== undefined ? 3.5 * rise - 0.6 : best ? 5.2 : 3.7, d = z - oz; if (d < LEFT || d > 240) return;
        if (r[0] * R2[0] + r[2] * R2[2] < 0) r = [-r[0], 0, -r[2]]; post(x, 0, z, 0.09, Math.max(0.05, y - 0.8), [0.3, 0.3, 0.32]); casts(x, z, 2.4, 0.4);
        put(M.box, r.map(function (q) { return q * (wide + 0.16) * big2; }), [0, 1.85 * big2, 0], e.map(function (q) { return q * 0.12; }), x, y, d, best ? [0.03, 0.03, 0.034] : GOLD, 5); put(M.box, r.map(function (q) { return q * wide * big2; }), [0, 1.69 * big2, 0], e.map(function (q) { return q * 0.16; }), x, y, d, best ? GOLD : [0.03, 0.03, 0.034], best ? 4 : 5, null, best ? 0.9 : 0);
        w.forEach(function (c, i) { var q = (i - (w.length - 1) / 2) * 0.62 * big2; fx(x + r[0] * q + e[0] * 0.2, y, z + r[2] * q + e[2] * 0.2, 0.46 * big2, 16, best ? [0, 0, 0] : [1.3, 1.25, 1.1], 1, 1, [0, 1.42 * big2, 0], +c); });
      }
      for (i = Math.max(1, Math.floor((oz + LEFT) / 50)); i * 50 < oz + 240; i++) sign(i * 50, i * 50, -27.9, false);
      if (s.best > 20 && s.best - oz > LEFT && s.best - oz < 245) { box(0, 0.05, s.best, 53, 0.04, 0.42, GOLD, 4, null, 1.5); fx(0, 0.06, s.best, 0.9, 13, GOLD, 0.0, 0, [26, 0, 0]); sign(s.best, s.best, -27.7, true); }
      if (s.mode === "down" && s.flag !== undefined) { var fk = clamp((s.age - 0.12) / 0.32, 0, 1), rise = fk < 1 ? 1 - Math.pow(1 - fk, 3) + 0.18 * Math.sin(fk * Math.PI) : 1; if (fk > 0) sign(f.z + (held ? 1.4 : 0.2), s.flag, held ? -3.3 : -1.9, true, rise); }
      f.bodies.forEach(function (b) { if (b.z - oz > LEFT) person(b.x, b.y, b.z, -1, STAR, limp(b.vy ? b.t : 1), Math.floor(b.look * 32), [b.rot, b.tilt]); });
      for (i = 0; i < f.corn.length; i++) {
        o = f.corn[i]; var cz = o.z - oz; if (cz < LEFT || cz > 190) continue;
        var cs = o.spin ? 0.85 : o.big ? 0.66 : 0.36, an = t * 2.6 + o.ph, ca = Math.cos(an) * cs, sa = Math.sin(an) * cs, cy2 = o.y + Math.sin(t * 2.4 + o.ph) * 0.08, lean = 0.32 * cs;
        put(M.ear, [ca, 0, sa], [lean, cs, 0], [-sa, 0, ca], o.x, cy2, cz, o.spin ? [1, 0.72, 0.18] : [1, 0.63, 0.07], 6, o.spin ? [1, 0.6, 0.05] : [0.12, 0.36, 0.06], o.spin ? 1.3 : o.big ? 0.5 : 0.12);
        if (o.big || o.spin) fx(o.x, cy2, o.z, cs * 2.6, 0, GOLD, o.spin ? 0.55 : 0.30, 0);
      }
      if (f.wave) { var wv = f.wave; for (i = 0; i < 3; i++) fx(wv.x, 0.12, wv.z, Math.max(1, wv.r - i * 2.4), 10, [0.8, 0.95, 0.55], 0.9 * (1 - wv.r / wv.max) * (1 - i * 0.3), 0); }
      if (s.mode === "tee" && s.angle !== undefined) {        // the angle, as the path the ball would start out on
        var ga = s.angle * Math.PI / 180, gv = (K.LEG.least + K.LEG.more * 0.86) * (1 + 0.24 * f.up.leg);
        for (i = 1; i < 30; i++) { var gt = i * 0.042, gy = 1.5 + Math.sin(ga) * gv * gt - K.G / 2 * gt * gt; if (gy > 0.1) fx(0, gy, f.z + 0.8 + Math.cos(ga) * gv * gt, 0.12 - i * 0.002, 0, [1.7, 1.05, 0.10], 0.95 - i / 34, 0); }
      }

      // ---- the ball: a spiral, nose along its path, and what follows it
      var skin = SKINS[s.ball] || SKINS.football, spd = Math.max(20, f.speed), dir = s.mode === "tee" || sp0 >= 0 ? unit([0.05, 0.35, 0.95]) : s.mode === "down" ? unit([Math.sin(s.spin || 0.6), 0.12, Math.cos(s.spin || 0.6)]) : (function (a) { return [0.001, Math.sin(a), Math.cos(a)]; })(Math.atan2(f.vy, spd) - (f.over || 0)), inArm = s.mode === "fly" && f.grip && f.grip.o.kind === "runner", sd = s.mode === "fly" ? [1, 0, 0] : unit(cross([0, 1, 0.01], dir)), uu = cross(dir, sd), rl = s.mode === "fly" && !inArm ? f.roll : 2.2, c1 = Math.cos(rl), s1 = Math.sin(rl), sp0 = s.mode === "fly" && s.swing > 0 ? 1 - s.swing : -1, bigger = s.mode === "tee" || sp0 >= 0 ? 0.70 : s.mode === "fly" ? lerp(0.70, 1.30 * Math.pow(Math.max(1, cam.dd / 15), 0.62), clamp(f.t / 0.7, 0, 1)) : 1.15, rad = 0.265 * bigger, lenb = 0.445 * bigger, sq = 1 - 0.22 * (s.squash || 0);
      var ax1 = [sd[0] * c1 + uu[0] * s1, sd[1] * c1 + uu[1] * s1, sd[2] * c1 + uu[2] * s1], ax2 = [uu[0] * c1 - sd[0] * s1, uu[1] * c1 - sd[1] * s1, uu[2] * c1 - sd[2] * s1], heat = s.fire ? 1.4 : glow, gc = s.fire ? [1, 0.36, 0.06] : heat ? GOLD : skin[1], bx = f.x, by = f.y, bzz = f.z;
      if (inArm) { var ik = clamp(f.grip.t / 0.25, 0, 1); bx = -0.02 * ik; by += 0.05 * Math.sin(f.grip.o.ph * 2); bzz += 0.16 * ik; bigger = lerp(bigger, 0.80, ik); rad = 0.265 * bigger; lenb = 0.445 * bigger; dir = unit([0.10, 0.30, 0.95]); sd = unit(cross([0, 1, 0.01], dir)); uu = cross(dir, sd); ax1 = sd; ax2 = uu; }
      if (held && s.mode === "down") { var hk = 1 - Math.exp(-s.age * 14), tk0 = clamp(s.age / 0.5, 0, 1); by = lerp(by, 1.62 - 0.10 * tk0, hk); bx = -0.18 * tk0; bzz = lerp(bzz, held.z - 0.50 + 0.10 * tk0, hk); bigger = lerp(1.15, 0.72, hk); rad = 0.265 * bigger; lenb = 0.445 * bigger; dir = unit([lerp(0.2, 0.75, tk0), 0.45, -0.5]); sd = unit(cross([0, 1, 0.01], dir)); uu = cross(dir, sd); ax1 = sd; ax2 = uu; }
      if (s.mode === "tee") { by = 1.50; bx = 0; bzz = f.z + 0.78; } else if (sp0 >= 0) { by = 1.50 - 0.62 * sp0 * sp0; bx = 0; bzz = f.z + 0.78 + 0.16 * sp0; } else if (s.mode === "fly" && f.t < 0.35 && f.z < 25) { by -= 0.22 * (1 - f.t / 0.35); bzz += 0.94 * (1 - f.t / 0.35); }      // it leaves from the foot, not from the spot he stood on
      if (!(s.safe > 0 && s.mode === "fly" && !s.fire && Math.sin(t * 28) > 0.55 && s.safe < 1.2)) put(M.ball, ax1.map(function (q) { return q * rad / sq; }), ax2.map(function (q) { return q * rad / sq; }), dir.map(function (q) { return q * lenb * sq; }), bx, by, bzz - oz, skin[0], 3, gc, heat + skin[2]);
      if (s.mode === "tee" || (s.mode === "fly" && f.t < 2.2)) { var kz = s.mode === "tee" ? f.z : 0; if (kz - oz > LEFT) { person(0, 0, kz, 1, HOME, kicking(s.mode === "tee" ? 0 : sp0 >= 0 ? 0.38 * sp0 : clamp(0.38 + f.t * 2.0, 0, 1)), 3); casts(0, kz, 2.6, 0.45); } }
      if (s.mode === "fly") {
        if (sp0 >= 0) trail.length = 0; else if (wdt > 0) { trail.push([f.x, f.y, f.z]); if (trail.length > 48) trail.shift(); }
        fx(0, f.y, f.z, 1.5 * bigger, 0, [0.7, 0.8, 1], 0.13, 0); if (f.y < 45) fx(0, 0.07, f.z, 0.62 + f.y * 0.03, 12, [0, 0, 0], 0.55, 1);
        var hotBall = s.fire || s.burn, tc = hotBall ? [1.5, 0.55, 0.10] : f.diving ? [1.2, 1.1, 0.9] : [0.62, 0.70, 0.85], tw = bigger * (hotBall ? 0.34 : f.diving ? 0.26 : 0.15 + 0.10 * fast), tA = hotBall ? 0.85 : f.diving ? 0.75 : 0.30 + 0.34 * fast;
        for (i = 2; i < trail.length; i++) { var p0 = trail[i - 2], p1 = trail[i], g = i / trail.length, ax0 = [p1[0] - p0[0], (p1[1] - p0[1]) * 1.1, (p1[2] - p0[2]) * 1.1], mx = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2];
          fx(mx[0], mx[1], mx[2], tw * (0.35 + 0.65 * g), 3, tc, tA * g * g * 0.62, 0, ax0); fx(mx[0], mx[1], mx[2], tw * 0.28 * g, 3, [1.3, 1.25, 1.1], tA * g * g * 0.5, 0, ax0); }
        if (s.fire || s.burn) { fx(f.x, f.y, f.z, 1.5 + 0.2 * Math.sin(t * 40), 0, [1, 0.38, 0.07], 0.8, 0); }
        else if (s.hot > 1) fx(f.x, f.y, f.z, 1.15, 0, GOLD, 0.10 + 0.05 * s.hot, 0);
        if (s.shield) fx(f.x, f.y, f.z, 0.72, 7, TINTS.H, 0.30, 0);
        if (s.vortex > 0) for (i = 0; i < 18; i++) { var va = t * 7 + i * 0.7, vr = 0.8 + i * 0.16; fx(f.x + Math.cos(va) * vr, f.y + Math.sin(va) * vr, f.z + i * 0.5 - 1, 0.05, 3, TINTS.P, 0.7, 0, [-Math.sin(va) * 0.9, Math.cos(va) * 0.9, 0.2]); }
      }
      if ((s.fire || s.burn) && wdt > 0) { for (i = 0; i < (s.calm ? 1 : 3); i++) add("fire", f.x + rnd(-0.15, 0.15), f.y + rnd(-0.15, 0.15), f.z - rnd(0, f.speed * wdt), rnd(-1, 1), rnd(-0.5, 1.5) + f.vy * 0.25, f.speed * 0.30, rnd(0.16, 0.36), rnd(0.35, 0.62) * bigger * 0.62); if (!s.calm) V.spray("ember", f.x, f.y, f.z, 1, f.speed * 0.6); }
      for (i = 0; i < bits.length; i++) {
        o = bits[i]; if (o.t < 0) continue; var fd2 = 1 - o.t / o.m, bzr = o.z - oz; if (bzr < LEFT || bzr > 190) continue;
        if (o.k === "spark") fx(o.x, o.y, o.z, o.s, 3, o.c || [2.4, 1.25, 0.35], fd2 * 1.5, 0, [o.vx * 0.045, o.vy * 0.045, o.vz * 0.045]);
        else if (o.k === "star") { var tw2 = fd2 < 0.4 ? 0.45 + 0.9 * Math.abs(Math.sin(o.t * 31 + o.h * 40)) : 1; fx(o.x, o.y, o.z, o.s, 3, o.c, Math.min(1, fd2 * 1.9, 0.10 + o.t * 5) * tw2 * 0.75, 0, [o.vx * 0.055, o.vy * 0.055, o.vz * 0.055]); if (o.t > 0.12) fx(o.x, o.y, o.z, o.s * 2.6, 0, o.c, Math.min(1, fd2 * 1.6) * tw2 * 0.22, 0); }
        else if (o.k === "pop") { fx(o.x, o.y, o.z, o.s * (1.3 - 0.3 * fd2), 0, o.c, fd2 * 0.7, 0); }
        else if (o.k === "streak") { fx(o.x, o.y, o.z, o.s, 3, [2.6, 1.2, 0.3], fd2 * 1.3, 0, [o.vx * 0.10, o.vy * 0.10, o.vz * 0.10]); }
        else if (o.k === "fire") fx(o.x, o.y, o.z, o.s * (0.55 + 1.5 * Math.sqrt(1 - fd2)), 17, [0.10, 0.09, 0.085], Math.min(1, fd2 * 2.2), 0.9, null, o.h, 1, clamp(fd2 * 1.45 - 0.25, 0, 1));
        else if (o.k === "smoke") fx(o.x, o.y, o.z, o.s * (0.8 + 1.5 * (1 - fd2)), 17, [0.17, 0.16, 0.155], Math.min(1, fd2 * 1.5) * Math.min(1, o.t * 6) * 0.62, 1, null, o.h, 1, 0);
        else if (o.k === "dust") fx(o.x, o.y + o.s * 0.3, o.z, o.s * (1.9 - fd2), 17, o.c || (s.snow > 0.5 ? [0.75, 0.80, 0.88] : [0.20, 0.19, 0.14]), fd2 * fd2 * 0.20, 1, null, o.h, 1, 0);
        else if (o.k === "ember") fx(o.x, o.y, o.z, o.s, 0, [3, 1.1, 0.2], fd2, 0);
        else if (o.k === "ring") { var rk = 1 - fd2 * fd2 * fd2; fx(o.x, Math.max(0.09, o.y), o.z, o.s * rk, 10, [1.5, 1.05, 0.55], fd2 * 0.8, 0); if (o.y < 0.3) fx(o.x, 0.07, o.z, o.s * rk * 1.1, 12, [0.30, 0.28, 0.22], fd2 * 0.35, 1); }
        else {
          var c2 = Math.cos(o.r), s2 = Math.sin(o.r), c3 = Math.cos(o.r * 0.7 + o.h * 6), s3 = Math.sin(o.r * 0.7 + o.h * 6), z0 = o.s * Math.min(1, fd2 * 6), A1 = [c2 * z0, s2 * z0, 0], A2 = [-s2 * c3 * z0, c2 * c3 * z0, s3 * z0], A3 = [s2 * s3 * z0, -c2 * s3 * z0, c3 * z0];
          if (o.k === "conf") put(M.kern, A1, A2, A3, o.x, o.y, bzr, o.c, 0); else if (o.k === "turf") put(M.kern, A1, A2.map(function (q) { return q * 0.45; }), A3, o.x, o.y, bzr, o.c, 0); else put(M.box, A1.map(function (q) { return q * 1.6; }), A2.map(function (q) { return q * 0.35; }), A3, o.x, o.y, bzr, o.c, 5);
        }
      }
      var wet = s.rain + s.snow, nd = Math.round((s.calm ? 100 : [620, 460, 300, 120][V.level]) * wet);
      if (!tin && nd) for (i = 0; i < nd; i++) {                // rain and snow, in a box carried along with the camera
        var h0 = hash(i + 0.1), h1b = hash(i + 0.5), h2 = hash(i + 0.9), snow = s.snow > s.rain, fall = snow ? 3.5 + h2 * 2 : 26 + h2 * 8, dx = -2 - h0 * 34 + (snow ? Math.sin(t + i) * 0.6 : 0), dy = cy + 13 - ((t * fall + h1b * 26 + cy) % 26), dz = ((h2 * 70 - oz) % 70 + 70) % 70 - 14; if (dy < 0) continue;
        if (snow) fx(cx + dx, dy, oz + dz, 0.035 + 0.03 * h0, 0, [1.4, 1.5, 1.6], 0.9, 0.3, s.mode === "fly" ? [0, 0.05, -f.speed * 0.010] : null); else fx(cx + dx, dy, oz + dz, 0.011, 3, [0.6, 0.7, 0.85], 0.42, 0, [0, 1.15, -f.speed * 0.012]);
      }

      // ---- shadows, from the near bank of lights
      var key = unit([0.46, 0.80, -0.34]), sR = unit(cross([0, 0, 1], key.map(function (q) { return -q; }))), sD = key.map(function (q) { return -q; }), sU = cross(sD, sR), far0 = clamp(cam.dd * 1.05, 19, 50), mid = [-3, 0, f.z - oz + far0 * 0.62], shOn = LV[V.level].sh && !tin ? (V.level < 2 ? 2 : 1) : 0;
      var shM = mul(ortho(far0 * 1.05, far0 * 1.2, 1, 170), look([mid[0] + key[0] * 60, key[1] * 60, mid[2] + key[2] * 60], sR, sU, sD));
      send(); lineUp([19, 15, 9, 0][V.level]); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      if (shOn) { gl.bindFramebuffer(gl.FRAMEBUFFER, sh.f); gl.viewport(0, 0, sh.s, sh.s); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); drawParts(P.depth, { uVP: shM }, true); drawMen(P.menDepth, { uVP: shM }, true); gl.disable(gl.POLYGON_OFFSET_FILL); }

      // ---- the picture
      var tk = tin ? 0.5 : 1, warm = tin ? [1.05, 0.72, 0.30] : null;
      var amb = 0.10 + 0.05 * (s.rain + s.snow) + 0.03 * s.sun, L = { uKey: key, uKeyC: warm || col[3].map(function (q) { return q * tk; }), uFillC: col[4], uRimC: col[5], uSkyA: [amb + col[1][0] * 0.6, amb + col[1][1] * 0.6, amb * 1.2 + col[1][2] * 0.6], uGndA: [0.05, 0.085, 0.045], uFog: tin ? [0.05, 0.03, 0.01] : col[6], uCam: eye, uFogD: tin ? 0.004 : col[7], uT: t % 3600, uRain: s.rain * (1 - tin), uSnow: s.snow * (1 - tin), uArtLogo: logoAt, uBlack: s.black, uHot: s.fire ? 2 : s.hot > 1 ? s.hot * 0.3 : 0, uShM: shM, uShOn: shOn, uVP: vp, uPt: light.i > 0.12 || !(s.fire || s.burn) ? [light.x, light.y, light.z - oz, light.i] : [f.x, f.y, f.z - oz, 1.1 + 0.3 * Math.sin(t * 31)], uPtC: [1.5, 0.78, 0.26] };
      gl.bindFramebuffer(gl.FRAMEBUFFER, size.main); gl.viewport(0, 0, size.w, size.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      drawParts(P.part, L, true); drawMen(P.men, L);
      var mu = new Float32Array(16), mn = 0; f.obs.forEach(function (o) { if (o.kind === "mud" && mn < 4 && o.z - oz > LEFT && o.z - oz < 160) { mu[mn * 4] = o.z - oz; mu[mn * 4 + 1] = K.THINGS.mud.half; mu[mn * 4 + 2] = o.look; mn += 1; } });
      var p = P.big; gl.useProgram(p.p); set(p, "uMud", mu); for (var u in L) set(p, u, L[u]); set(p, "uZ", oz % 6000); set(p, "uN0", oz - oz % 6000); set(p, "uCheer", s.cheer || 0); set(p, "uBall", [bx, by, bzz - oz]); set(p, "uArtLogo", logoAt); bindTex(p, "uArt", T.art, 0); bindTex(p, "uSh", sh.t, 1); bindTex(p, "uGrass", T.grass, 2); bindTex(p, "uFans", T.fans, 3);
      gl.bindVertexArray(bigVao); gl.bindBuffer(gl.ARRAY_BUFFER, bigBuf); gl.bufferData(gl.ARRAY_BUFFER, bigData.subarray(0, bigN * 6), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, bigN);
      p = P.sky; gl.useProgram(p.p); for (u in L) set(p, u, L[u]); set(p, "uR", R2.map(function (q) { return q * sx; })); set(p, "uU", U2.map(function (q) { return q * sy; })); set(p, "uD", D); set(p, "uTop", col[0]); set(p, "uMid", col[1]); set(p, "uLow", col[2]); set(p, "uSun", s.sun); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (fxN) { p = P.fx; gl.useProgram(p.p); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); set(p, "uVP", vp); set(p, "uCam", eye); set(p, "uRt", R2); set(p, "uUp", U2); set(p, "uFog", L.uFog); set(p, "uFogD", L.uFogD); set(p, "uT", t % 3600); bindTex(p, "uArt", T.art, 0); bindTex(p, "uFolk", T.folk, 1);
        gl.bindVertexArray(fxVao); gl.bindBuffer(gl.ARRAY_BUFFER, fxBuf); gl.bufferData(gl.ARRAY_BUFFER, fxData.subarray(0, fxN * 16), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, fxN); gl.disable(gl.BLEND); gl.depthMask(true); }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, size.main); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, size.out.f); gl.blitFramebuffer(0, 0, size.w, size.h, 0, 0, size.w, size.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);

      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(empty);
      function pass(p, to, from, un) { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : size.w, to ? to.h : size.h); gl.useProgram(p.p); bindTex(p, "uC", from.t, 0); for (var k in un) set(p, k, un[k]); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      var focus = [cam.dd + 75, cam.dd + 230];
      pass(P.far, size.f1, size.out, { uPx: [1 / size.w, 1 / size.h], uFocus: focus }); pass(P.blur, size.f2, size.f1, { uPx: [0.8 / size.f1.w, 0] }); pass(P.blur, size.f1, size.f2, { uPx: [0, 0.8 / size.f1.h] });
      gl.useProgram(P.lens.p); bindTex(P.lens, "uFar", size.f1.t, 1);
      pass(P.lens, size.lens, size.out, { uR: R2.map(function (q) { return q * sx; }), uU: U2.map(function (q) { return q * sy; }), uD: D, uEye: eye, uVP: vp, uMove: move.map(function (q) { return q * (s.calm ? 0 : 0.27); }), uFocus: focus, uT: t % 100, uN: [11, 9, 7, 0][V.level] });
      pass(P.bright, size.a1, size.lens, { uPx: [1 / size.w, 1 / size.h], uCut: hdr ? 0.85 : 0.75 });
      pass(P.blur, size.b1, size.a1, { uPx: [1 / size.a1.w, 0] }); pass(P.blur, size.a1, size.b1, { uPx: [0, 1 / size.a1.h] });
      pass(P.bright, size.a2, size.a1, { uPx: [1 / size.a1.w, 1 / size.a1.h], uCut: -1 }); pass(P.blur, size.b2, size.a2, { uPx: [1 / size.a2.w, 0] }); pass(P.blur, size.a2, size.b2, { uPx: [0, 1 / size.a2.h] });
      gl.useProgram(P.post.p); bindTex(P.post, "uB1", size.a1.t, 1); bindTex(P.post, "uB2", size.a2.t, 2);
      pass(P.post, null, size.lens, { uT: t % 100, uFlash: s.flash || 0, uRed: s.red || 0, uSlow: s.slow || 0, uSun: s.sun });
      gl.bindVertexArray(null);
      return true;
    };
    V.where = function (x, y, z) {                         // where a place on the field is in the picture, 0 to 1 each way, or null behind the camera
      var m = V.vp; if (!m) return null; z -= V.oz; var w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w < 0.1) return null;
      return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5, 0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5, w];
    };
    V.art = function () { if (V.ok) paintArt(); };
    V.stats = function () { return { level: V.level, w: size && size.w, h: size && size.h, hdr: hdr, fx: fxN, parts: Object.keys(M).reduce(function (a, k) { return a + M[k].count; }, 0) }; };
    build();
    var im = new Image(); im.onload = function () { logo = im; V.art(); }; im.src = opts.logo;
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(V.art);
    return V;
  }
  window.RCView = { make: function (o) { try { return make(o); } catch (e) { if (window.console) console.warn("3D view unavailable:", e.message); return null; } } };
})();
