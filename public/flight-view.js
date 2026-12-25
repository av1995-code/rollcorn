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
  // Where nobody sits in the stands, and what light gets there: for the steps (BIG_F) and for whatever draws the people. x: the place along the stand, r: the row from the front of its deck, h: this seat's own chance (0 to 1),
  // y: how high it is, e: where the stand ends (uEnd on the far side, 1e9 on the near one). sT must be set first: 0 the lower deck, 1 the upper
  var SEATS = [
    "float sT;vec2 aisle(float x,float e){float n=floor(x/13.4+.5),a=n*13.4+3.4*(h11(n*1.7+sT*31.+.3)-.5);return a>e-7.||x>e-3.5?vec2(e-.95,0.):vec2(a,1.-min(1.,abs(mod(n,2.)-sT)));}",      // the aisle nearest to x, and whether a way in opens on it. The last one before the open end runs along the wall
    // nobody is here: an aisle (with somebody on it every eighth step or so), a walk, the way in, or one of the runs of empty seats, a few places wide and two rows deep, which get longer toward the top.
    // a: how far the nearest aisle is, way: whether a way in opens on it, F: how full it is at that height
    "vec2 fullness(float y){return vec2(mix(.985,.93,smoothstep(2.,37.,y)),mix(.04,.60,smoothstep(3.,36.,y)));}",
    "bool vacant(float a,float way,float x,float r,float h,vec2 F){float s=(r+.5)*.95,b=s-mix(8.55,5.55,sT);if(way>.5&&a<2.3&&b>0.&&b<mix(5.407,4.904,sT))return b>.95||h>.10;if(b>0.&&b<1.9)return h>.11;if(a<.76)return h>.07;if(sT<.5&&r>.5&&r<1.5)return h>.16;",
    " float R=floor(r*.5+.1),X=x*.21+R*.618+sT*9.,f=fract(X)-.5;return h>F.x-F.y*step(h21(vec2(X-f,R)),.32)*smoothstep(.5,.22,abs(f));}",
    "bool gone(float x,float r,float h,float y,float e){vec2 w=aisle(x,e);return vacant(abs(x-w.x),w.y,x,r,h,fullness(y));}",
    // what light gets there. The banks are aimed at the grass: the front row has a third of it, the top of the lower deck less than half that again, and under the roof there is hardly more than what comes back off the field
    "vec3 spill(float z,float y,float e){float t=step(17.,y),k=.5+.5*cos((z-22.)*6.28318/44.);return uSkyA*mix(mix(1.55,1.10,smoothstep(1.,15.,y)),mix(.95,.50,smoothstep(19.,37.,y)),t)+(uKeyC*.62+uFillC*.34)*(.74+.34*k*k)*(1.+.45*uSnow)*mix(mix(1.12,.21,pow(clamp((y-1.35)/12.65,0.,1.),.62))*(1.+.45*exp(-max(y-1.35,0.)/5.2)),mix(.36,.13,smoothstep(19.5,37.,y)),t)+vec3(.026,.030,.038)*smoothstep(15.,1.,e-z);}"].join("\n");
  var LIGHT = [
    "uniform vec4 uPt;uniform vec3 uPtC;uniform vec3 uKey,uKeyC,uFillC,uRimC,uSkyA,uGndA,uFog,uCam;uniform float uFogD,uT,uRain,uSnow,uBlack,uHot;",
    "uniform highp sampler2DShadow uSh;uniform mat4 uShM;uniform float uShOn;",
    "float shade(vec3 p,vec3 n){if(uShOn<.5)return 1.;vec4 q=uShM*vec4(p+n*.025,1.);vec3 s=q.xyz*.5+.5;if(s.x<.01||s.y<.01||s.x>.99||s.y>.99||s.z>1.)return 1.;",
    " float a=0.;if(uShOn<1.5){for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)-.5,float(i>>1)-.5)*.0013;a+=texture(uSh,vec3(s.xy+o,s.z-.0007));}return a*.25;}",
    " for(int i=0;i<9;i++){vec2 o=vec2(float(i%3)-1.,float(i/3)-1.);a+=texture(uSh,vec3(s.xy+o*.00072,s.z-.0006))*(o.x*o.y==0.?(o.x==o.y?4.:2.):1.);}return a*.0625;}",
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
    "uniform vec4 uLid[4],uLidY;uniform int uLidN;uniform sampler2D uDk0;uniform mat4 uVP;uniform float uSink,uSinkZ;uniform vec4 uOcc[12],uOccL[12];uniform int uOccN;",      // the drums and tubes that stand here: middle, radius, top; how they lean, and where they begin
    "in vec3 vP,vN,vL,vU;flat in vec4 vC,vD;out vec4 o;uniform sampler2D uNum,uArt;uniform vec4 uArtLogo;",
    "uniform vec4 uSkin;uniform float uChar;",
    "void main(){vec3 n=normalize(vN),v=normalize(uCam-vP);int m=int(vC.a+.5);vec3 al=vC.rgb;float gl=18.,sp=.05;vec3 em=vec3(0);",
    " if(dot(n,v)<0.)n=-n;",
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
    // the ball. Round it and along it in yards (U, Z); px: how much of it one point of the picture covers, so that nothing on it is finer than that. uSkin: wet, muddy, snowed on, how far it turns while the picture is taken
    " else if(m==3){float A=atan(vL.y,vL.x),z=vL.z,az=abs(z),R=length(vL.xy),U=(A-1.5708)*R*.265,Z=z*.445,px=max(length(fwidth(vL.xy))*.265,fwidth(z)*.445)*.70+1e-5,sw=uSkin.w*R*.133,wt=uSkin.x*(1.-uChar);",
    "  vec3 q1=dFdx(vP),q2=dFdy(vP);vec2 t1=dFdx(vec2(U,Z)),t2=dFdy(vec2(U,Z));float dt=sign(t1.x*t2.y-t1.y*t2.x);vec3 TU=(q1*t2.y-q2*t1.y)*dt,TZ=(q2*t1.x-q1*t2.x)*dt;TU/=length(TU)+1e-7;TZ/=length(TZ)+1e-7;",
    "  float mo=vn(vL.xy*4.+vec2(z*6.,-z*3.))*.6+vn(vL.xy*11.+vec2(-z*9.,z*14.))*.4;al*=.88+.24*mo;al*=1.-.38*smoothstep(.72,.98,az);",
    "  float pf=1.-smoothstep(.0011,.0027,px);if(pf>0.){vec2 g=vec2(A*52.5,z*95.);float h0=vn(g),hu=vn(g+vec2(.4,0.)),hz=vn(g+vec2(0.,.4));n=normalize(n-(TU*(hu-h0)+TZ*(hz-h0))*.95*pf);al*=1.-.09*(1.-h0)*pf;}",
    // four panels; the two white stripes are only on the pair that carries the laces, so they flash by once a turn
    "  float sm=min(min(abs(A),3.14159-abs(A)),min(abs(A-1.5708),abs(A+1.5708)))*R*.265;al*=1.-.50*smoothstep(.0055+px,.0015,sm)*min(1.,.012/(px+.004));",
    "  float sb=abs(az-.62)*.445,up=smoothstep(-sw/max(R*.265,.02)-.02,sw/max(R*.265,.02)+.02+px*2.,sin(A)),st=smoothstep(.0235+px*.6,.0235-px*.6,sb)*up;al=mix(al,vD.rgb*(.90+.14*mo),st);al*=1.-.30*smoothstep(.004+px,.001,abs(sb-.0275))*up*min(1.,.008/px);",
    // eight cords across one long one, round, standing up from the leather, each end going down a hole
    "  if(vL.y>0.){float k8=clamp(floor(Z/.043+4.),0.,7.),cz=Z-(k8-3.5)*.043,dc=length(vec2(max(abs(U)-.046,0.),cz))-.0120,dl=length(vec2(U,max(abs(Z)-.166,0.)))-.0100,e=px*.8;",
    "   float cc=smoothstep(e+sw*.4,-e-sw*.1,dc),cl=smoothstep(e+sw,-e-sw,dl),lc=max(cc,cl),hole=smoothstep(e,-e,length(vec2(abs(U)-.060,cz))-.0075);al*=1.-.42*smoothstep(.022+e,.0,min(dc,dl))*(1.-lc);al*=1.-.75*hole*(1.-cc);",
    "   al=mix(al,vD.rgb*(.78+.22*smoothstep(.0,-.007,min(dc,dl))),lc);n=normalize(n+(TZ*cz/.0120*cc+TU*U/.0100*cl*(1.-cc))*.85);}",
    "  al=mix(al,al*.68,wt);al=mix(al,vec3(.100,.060,.035)*(.55+.8*mo),uSkin.y*smoothstep(.50,.60,vn(vL.xy*2.3+vec2(z*3.1,z*1.7))*.7+vn(vL.xy*8.+z*9.)*.3));al=mix(al,vec3(.62,.67,.74),uSkin.z*smoothstep(.865,.94,vn(vL.xy*17.+vec2(z*15.,-z*11.))*.75+vn(vL.xy*3.+z*2.)*.35)*min(1.,.012/px)*.9);",
    "  if(uChar>.01){float ck=vn(vL.xy*5.+z*7.)*.55+vn(vL.xy*13.+vec2(z*19.,-z*11.))*.45;al=mix(al,vec3(.016,.013,.012)*(.6+.9*mo),.80*uChar);em+=uChar*vec3(.95,.11,.009)*pow(smoothstep(.55,.80,ck-z*.10),2.)*(.6+.4*sin(uT*19.+ck*20.));em+=uChar*al*vec3(9.,3.0,.55)*smoothstep(.35,-1.,z)*(.8+.2*sin(uT*31.));}",
    // it shines the way leather does: broad and soft. The banks of lights lie along it as pale bars that stay where they are while it turns under them
    "  gl=mix(14.,150.,wt);sp=mix(.18,.62,wt);vec3 rr=reflect(-v,n);vec2 rx=normalize(rr.xy+1e-4);float nv=max(dot(n,v),0.),bw=mix(.90,.965,wt),ba=smoothstep(bw,.998,dot(rx,vec2(.79,.61)))+.75*smoothstep(bw,.998,dot(rx,vec2(-.74,.67)))+.30*smoothstep(.80,1.,rr.y);",
    "  em+=uKeyC*vec3(.92,.98,1.05)*ba*(.030+.11*wt+.10*pow(1.-nv,3.))*(1.-uChar*.8)*(.75+.5*mo);",
    // and along its upper edge the two nearest banks draw a hard bright line each, two or three points of the picture wide however big the ball is (eg: how many points in from the edge): that is what lifts it off the crowd
    "  {vec3 n0=normalize(vN),u3=normalize(vec3(0.,1.,0.)-v*v.y),r3=cross(u3,v);float c0=dot(n0,v),yl=length(cross(q1,v))*length(dFdx(vec3(vL.xy*.265,z*.445)))/(length(q1)+1e-9)+1e-6,eg=.265*max(R,.25)*(1.-sqrt(max(0.,1.-c0*c0)))/yl,ua=atan(dot(n0,r3),dot(n0,u3));",
    "   float rl=smoothstep(.15,.9,eg)*smoothstep(4.2,1.7,eg)*(smoothstep(.62,.20,abs(ua+.62))+.80*smoothstep(.50,.16,abs(ua-.58)));em+=uKeyC*vec3(.95,.98,1.04)*rl*.135*(1.-uChar*.85)*(1.-.6*uSkin.y);}",
    "  if(wt>.01&&px<.006){vec2 bg=vec2(A*4.297,z*13.+sin(floor(A*4.297)*2.4)*.5),bi=floor(bg);float h1=h21(bi+3.),br=.0022+.0052*h1*h1;vec2 bf=(fract(bg)-.5-(vec2(h21(bi),h21(bi+7.))-.5)*.6)*vec2(R*.0617,.0342);float bd=length(bf*vec2(1.,.72)),inb=smoothstep(br+px,br-px,bd)*step(.42,h21(bi+11.))*wt*(1.-smoothstep(.002,.006,px)),up2=dot(normalize(bf.x*TU+bf.y*TZ+1e-6),uKey)*bd/br;al*=1.+inb*(-.30-1.1*up2);em+=inb*uKeyC*.55*smoothstep(.45,.0,length(vec2(up2-.50,bd/br*.6-.35)));}",      // drops: dark on the side the light comes from, bright on the other, one small point of light in each
    // under it is a green field, but leather this dark does not turn green: most of that color is taken out again
    "  {vec3 g0=uGndA+uKeyC*vec3(.020,.042,.016),g1=dot(g0,vec3(.3,.6,.1))*vec3(1.75,1.40,1.22);em+=al*1.12*(1.-smoothstep(-.9,.9,n.y))*(g1-g0);}",
    "  {vec3 ge=uGndA*1.5+uKeyC*vec3(.022,.050,.018);em+=(dot(ge,vec3(.3,.6,.1))*vec3(1.,.95,.85)-ge)*.85*smoothstep(.15,-.15,rr.y)*(mix(.41,.67,wt)*pow(1.-nv,5.)+.03);}em+=(uKeyC*.018+uSkyA*.026)*vec3(1.,.97,1.)*smoothstep(-.25,.95,n.y)*(.70+1.1*pow(1.-nv,2.))*(.8+.4*mo)*(1.-uChar*.8);em+=vD.rgb*max(0.,vD.a)*(.25+.75*pow(1.-nv,2.));}",
    " else if(m==4){em=al*vD.a;al*=.1;}",
    // paint on the grass, for the lines across the field: the blades show through it and fray its edges
    " else if(m==29){vec2 u=vec2(vL.x*53.,vL.z*.22);float px=max(length(dFdx(u)),length(dFdy(u))),g=vn(u*vec2(19.,27.))*.6+vn(u*vec2(47.,61.)+7.)*.4,k=smoothstep(.05,.015,px);if(g<(.33+.22*smoothstep(.72,1.,abs(vL.z)))*k)discard;al*=vec3(.92,.80,.80)*mix(.92,.55+.75*g,k)*(.85+.3*vn(u*1.3));em=al*vD.a*mix(.20,1.,uBlack);gl=6.;sp=.02;}",
    " else if(m==5){gl=60.;sp=.45;al*=.9+.15*vn(vL.xy*9.);}",
    " else if(m==10){vec2 g=vec2(vL.x,vL.z)*vD.a;vec2 c=abs(fract(g)-.5);al=mix(al*.35,al*1.7,smoothstep(.30,.48,max(c.x,c.y))*(1.-smoothstep(.2,.9,length(fwidth(g)))));al=mix(al,vD.rgb,smoothstep(.012,.0,abs(length(vL.xz)-.28)));sp=.05;gl=8.;}",      // a trampoline's bed
    " else if(m==11){float f=vn(vL.xy*vec2(5.,3.)+vC.r*9.)+.5*vn(vL.xy*vec2(13.,9.));n=normalize(n+(f-.7)*vec3(.10,.16,.06));float seam=smoothstep(.030,.014,abs(abs(vL.x)-.70));al*=1.-.45*seam;al=mix(al,vD.rgb,smoothstep(.02,.0,abs(abs(vL.y)-.55)-.035));al*=.86+.2*f;gl=30.;sp=.34;}",      // a vinyl pad
    " else if(m==12){float k=step(.5,fract(vU.x*vD.a));al=mix(vC.rgb,vD.rgb,k);al*=.80+.3*vn(vL.xz*7.);sp=.04;gl=9.;}",      // striped canvas
    " else if(m==18){float an=asin(clamp(vL.z,-1.,1.));vec2 q=vec2(.5+an/1.75,.5-(vL.y-.04)/.40);if(vL.x>0.&&q.x>.02&&q.x<.98&&q.y>.05&&q.y<.95){float t=texture(uArt,vec2(q.x,.875+q.y*.125)).a;al=mix(al,vec3(.018),t);}al*=.86+.2*vn(vec2(an*9.,vL.y*3.));em=al*(.20*(1.-.7*uBlack))*smoothstep(.9,-.9,vL.y)*vec3(1.,.93,.80);gl=40.;sp=.3;}",      // the water tower's tank
    " else if(m==6){if(vU.z<.5){vec2 g=vec2(vU.x*12.,vU.y*15.);vec2 c=fract(g)-.5;float d=1.-smoothstep(.25,.62,length(c*vec2(1.,1.1)));al*=.52+.62*d;n=normalize(n+vec3(c.x,c.y*.8,c.x)*.5);gl=50.;sp=.55*d;em=al*(.38+vD.a);}else{al*=.6+.6*vU.y;sp=.08;em=al*.12;}}",
    " else if(m==13){float an=atan(vL.y,vL.x),pan=smoothstep(.012,.0,abs(fract(vL.z*4.5)-.5)*.22)+smoothstep(.02,.0,abs(fract(an*1.9099)-.5)*.42);float az=abs(vL.z);al=mix(al,vD.rgb,smoothstep(.79,.80,az)*smoothstep(.87,.86,az)+smoothstep(.625,.63,az)*smoothstep(.65,.645,az));al*=1.-.35*min(pan,1.);",      // the blimp: panels, gold bands, the mark on each side
    "  vec2 q=vec2(.5+vL.z*sign(vL.x)/1.02,.5-(vL.y-.02)/(1.02*uArtLogo.w*2.92));if(q.x>.01&&q.x<.99&&q.y>.02&&q.y<.98){vec4 L=texture(uArt,uArtLogo.xy+q*vec2(uArtLogo.z,uArtLogo.z*uArtLogo.w));al=mix(al,L.rgb*.85,L.a);em+=L.rgb*L.a*.34;}gl=46.;sp=.40;}",
    " else if(m==7){float s=step(.5,fract(atan(vL.x,vL.z)*2.55+.25));al=mix(vec3(.03),vec3(.92),s);if(vD.a>.5)al=vC.rgb;}",
    " else if(m==8){float f=pow(1.-abs(dot(n,v)),2.2);em=al*(f*3.2+.12);al*=.05;gl=120.;sp=.9;}",
    " else if(m==21){vec2 q=vU.xy;float f=fbm(q*3.4+vD.a*17.),g=fbm(q*11.+vD.a*5.),rim=vU.z>1.5?1.2:vU.z+(f-.5)*1.15,so=smoothstep(.42,.80,rim);al*=.72+.5*g;al=mix(al,vec3(.075,.040,.022)*(.6+.8*g),smoothstep(.20,.50,rim)*.75);al=mix(al,vec3(.014,.013,.012)*(.6+.9*g),so);if(vU.z>1.5)al=vec3(.030,.026,.023)*(.5+g);",      // what the cart was built of: painted panel, blackened by the fire from the broken edges inward
    "  vec2 sc=vec2(q.x*3.+q.y*22.,q.y*4.-q.x*2.);al=mix(al,vec3(.16,.155,.15),smoothstep(.80,.92,vn(sc))*(1.-so)*.6);n=normalize(n+vec3(vn(q*8.+vD.a*3.)-.5,0.,vn(q.yx*9.+7.)-.5)*.55);gl=24.;sp=.16*(1.-so);}",
    " else if(m==22){vec2 q=vU.xy;float sd=floor(vD.a),pr=vD.a-sd,f=fbm(q*vec2(5.,6.)+sd*3.7),bf=f*.62+q.y*.95+.22*smoothstep(.16,.0,min(q.x,1.-q.x))-.10,th=.22+.34*pr,ed=min(min(q.x,1.-q.x),1.-q.y)-.055*vn(vec2((q.x+q.y)*19.,sd));if(bf<th-.13||ed<0.)discard;",      // canvas torn in two and burning: gone at the tear, a bright thread where it is burning, black behind that, scorched beyond
    "  al=mix(vC.rgb,vD.rgb,step(.5,fract(q.x*4.+.25)));al*=.72+.42*vn(q*vec2(17.,9.));al=mix(al,vec3(.060,.030,.014),smoothstep(th+.24,th+.05,bf)*.85);al=mix(al,vec3(.012,.0105,.010),smoothstep(th+.07,th+.01,bf));if(dot(n,v)<0.)n=-n;n=normalize(n+vec3(vn(q*vec2(13.,8.))-.5,0.,vn(q.yx*vec2(9.,15.)+5.)-.5)*.7);",
    "  vec3 d9=uPt.xyz-vP;em=al*uPtC*uPt.w*1.1*max(dot(-n,normalize(d9)),0.)/(1.+dot(d9,d9)*.05)+vec3(2.6,.62,.060)*smoothstep(.045,.0,abs(bf-th+.10))*(.55+.45*vn(q*23.+uT*9.));sp=0.;gl=.3;}",
    " if(m>=20&&m<=22){vec3 g0=uGndA+uKeyC*vec3(.020,.042,.016),g1=dot(g0,vec3(.3,.6,.1))*vec3(1.08,1.,.88);em+=al*.80*(1.-smoothstep(-.9,.9,n.y))*(g1-g0);vec3 ge=uGndA*1.5+uKeyC*vec3(.022,.050,.018);em+=(dot(ge,vec3(.3,.6,.1))*vec3(1.05,.98,.86)-ge)*.85*smoothstep(.25,-.15,reflect(-v,n).y)*(.045+.30*pow(1.-max(dot(n,v),0.),5.));}",      // little of the grass's green comes back up at them
    " else if(m==24){al=vec3(.05,.06,.07);float up=dot(n,uKey);em=(uSkyA*.60+uKeyC*.036)*(.45+.75*smoothstep(.35,-.9,up))+uKeyC*.34*smoothstep(.78,.97,dot(n,normalize(uKey+v)));sp=0.;}",      // a bead of water: dark on the side the light comes from, bright on the other, one point of light
    " else if(m==20){float r=length(vL-vec3(-.02,.16,.12)),fold=1.-smoothstep(.40,.66,r);al=mix(al,vD.rgb,fold*.85)*(.84+.26*vn(vL.xy*7.+vD.a*9.));al=mix(al,vec3(.09,.030,.008),smoothstep(.17,.10,length(vL-vec3(.12,-.42,.12))));sp=0.;gl=1.;}",      // popcorn: cream lobes, tan where they meet, a fleck of hull
    " else if(m==9){float r=vL.y;float s=step(.5,fract(r*2.+atan(vL.x,vL.z)*.16));al=mix(al,vD.rgb,s);sp=.18;gl=30.;}",
    " if(m==13&&vD.a>0.)em+=(al+.030)*vec3(2.3,1.35,.50)*vD.a*smoothstep(.45,-1.,n.y)*(.55+.45*smoothstep(1.05,.25,abs(vL.z+.1)));",      // the airship still to be bounced on is lit from below, warm, by its own lamps
    " vec3 c=sure(vP,n,v,al,clamp(pow(2./(gl+2.),.27),.12,.95),.018+.06*sp,1.,0.,m==0?.3:0.);if(vP.x<-34.)c*=m==4?1.:max(m==14||m==18?.16:.09,exp((vP.x+34.)/26.));c+=em;if(uSnow>.01&&m!=3&&m!=4&&m!=8&&m!=6&&m!=29)c=mix(c,(uSkyA+uKeyC*.8*(vP.x<-34.?.25:1.))*.85,uSnow*smoothstep(.62,.9,n.y)*.55);",
    // what stands on the field: next to no light on its underside, but for what the grass sends back; less of it low down; and the blades stand in front of its foot
    " if(uOccN>0&&vP.x>-31.4&&vP.y<4.&&m!=3&&m!=4){float oc=1.;for(int i=0;i<uOccN;i++){vec2 d=uOcc[i].xy+uOccL[i].xy*(vP.y-uOccL[i].z)-vP.xz;float l=length(d),r=uOcc[i].z;if(l>r*4.)continue;if(l>r*1.04)oc*=1.-max(.68*pow(r/l,1.6),.95*exp(-(l-r)*(l-r)*14.)*step(.3,r))*clamp(dot(n.xz,d/max(l,.001))*1.3-.05,0.,1.)*smoothstep(uOcc[i].w+.12,uOcc[i].w-.20,vP.y);if(vP.y<uOccL[i].z)oc*=1.-.60*max(n.y,0.)*smoothstep(r*1.32,r*.80,l);}c*=oc;}",
    " for(int i=0;i<uLidN;i++){vec4 L=uLid[i];float h=uLidY[i]-vP.y;vec2 d=vP.xz-L.xy;if(h<0.||h>1.||abs(d.x)>L.z||abs(d.y)>L.w||abs(n.y)>.6)continue;vec2 e=(L.zw-sign(n.xz)*d)/max(abs(n.xz),vec2(.05));float w=min(e.x,e.y),f=w/sqrt(w*w+h*h+1e-5);c*=1.-.90*f*sqrt(f);}",      // close under a lid that sticks out: one even strip, black in the corner and gone a foot down
    " if(uSink>0.&&vP.x>-31.4&&vP.y<1.25&&m!=4){vec4 g=uVP*vec4(vP.x,0.,vP.z,1.);float c0=texture(uDk0,clamp(g.xy/g.w*.5+.5,0.,1.)).a,cl=c0*smoothstep(1.2,.0,vP.y);c*=(1.-.72*cl)*(uShOn<.5?1.-.5*c0:1.);c+=al*(uKeyC+uFillC)*mix(vec3(.020,.050,.012),vec3(.09),uSnow)*smoothstep(.36,.0,vP.y);}",      // what stands in shade is dark toward its foot, and the grass sends a little green up it
    " if(uSink>0.&&vP.x>-31.4&&m!=4){float un=smoothstep(-.10,-.80,normalize(vN).y)*smoothstep(4.,1.3,vP.y);c=mix(c,c*.20+al*uKeyC*vec3(.010,.022,.007),un);c*=mix(.46+.34*max(n.y,0.),1.,smoothstep(.0,.30,vP.y));",
    "  float ds=length(vP-uCam),pw=ds*.0014,bl=.008+.036*vn(vec2(vP.x*34.+(vP.z+uSinkZ)*25.,(vP.z+uSinkZ)*34.-vP.x*25.));c=mix(c,(uSkyA+uKeyC*.35)*mix(vec3(.010,.022,.004),vec3(.22),uSnow),smoothstep(bl+pw,bl-pw,vP.y)*smoothstep(22.,11.,ds)*(m==3?0.:.9));}",
    " if(m==3){float t9=max(c.r,c.b);c.g=min(c.g,t9);c.b=max(c.b,min(c.g,c.r)*.80*smoothstep(.15,.6,al.b));}",                                                // white on the ball takes a little of the green below, never enough to turn mint
    " o=vec4(fog(c,vP),m==3||m==24||m==20&&vD.a<0.?0.:clamp(length(vP-uCam)/300.,.004,1.));}"
  ].join("\n");
  // The shade one part throws on another. The map is read over a hand's width, as wide as a lamp blurs an edge a yard or two off, and with next to no slack, so that what lies close under an edge is not cut into scallops
  PART_F = PART_F.replace("vec3 sure(vec3 p", "float wide(vec3 p,vec3 n){if(uShOn<.5)return 1.;vec4 q=uShM*vec4(p+n*.035,1.);vec3 s=q.xyz*.5+.5;if(s.x<.01||s.y<.01||s.x>.99||s.y>.99||s.z>1.)return 1.;vec2 r=vec2(length(vec3(uShM[0].x,uShM[1].x,uShM[2].x)),length(vec3(uShM[0].y,uShM[1].y,uShM[2].y)))*.5;" +
    "float a=0.;if(uShOn<1.5){for(int i=0;i<4;i++)a+=texture(uSh,vec3(s.xy+(vec2(float(i&1),float(i>>1))-.5)*.06*r,s.z-.0003));return a*.25;}for(int i=0;i<16;i++)a+=texture(uSh,vec3(s.xy+(vec2(float(i&3),float(i>>2))-1.5)*.042*r,s.z-.00016));return a*.0625;}\n#define shade wide\nvec3 sure(vec3 p");
  // ---------- what stands and moves on the field: solid models out of town-gear.js, drawn here, under the stadium's lights and with
  // the same shadows as the players. A copy is three axes, a place, and four numbers of its own (i3; the last is 1 when it is a part
  // that turns, so that the light traced for it does not hold). uGlass: 0 the solid parts, 1 the clear ones and what lies on the grass.
  var GEAR_IN = "layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aT;layout(location=3) in vec4 aC;layout(location=4) in vec4 aQ;layout(location=5) in vec4 aL;layout(location=6) in vec4 i0;layout(location=7) in vec4 i1;layout(location=8) in vec4 i2;layout(location=9) in vec4 i3;uniform mat4 uVP;uniform float uRank;const vec4 OUT=vec4(2.,2.,2.,1.);" +
    // how far a trampoline's mat has gone down at q: a narrow dent under the ball (i3.y down the field from its middle) and a broad sag
    "float dent(vec2 q){float r=length(q)/2.53;vec2 b=q-vec2(i3.y,0.);return i3.x*((r<1.?.36-.26*r*r:.10*max(0.,1.-(r-1.)/.12))+.95*exp(-dot(b,b)/.35)*smoothstep(1.02,.55,r));}" +
    "vec3 shape(int k,out vec3 n){vec3 m=aP*.1;n=aN;if(k==46||k==43){float h=dent(m.xz);if(k==46&&abs(i3.x)>.001){float e=.02;n=normalize(vec3((dent(m.xz+vec2(e,0.))-h)/e,1.,(dent(m.xz+vec2(0.,e))-h)/e))*(aN.y<0.?-1.:1.);}m.y-=h;}if(k==45&&abs(i3.y)>.0005){float r=length(m.xz)/1.27,h=i3.y*max(0.,1.-r*r);n=normalize(vec3(aN.x-m.x*i3.y*1.24*sign(aN.y),aN.y,aN.z-m.z*i3.y*1.24*sign(aN.y)));m.y-=h;}return m*10.;}";
  var GEAR_V = HEAD + GEAR_IN + "out vec3 vP,vN,vM,vG;out vec2 vT;out vec4 vL;flat out vec4 vC,vQ,vI;void main(){int k=int(aQ.x+.5);vec3 n,m=shape(k,n);mat3 a=mat3(i0.xyz,i1.xyz,i2.xyz);vec3 s=vec3(dot(a[0],a[0]),dot(a[1],a[1]),dot(a[2],a[2]));vP=a*m+vec3(i0.w,i1.w,i2.w);vN=a*(n/s);vG=n;vM=m*.1;vT=aT;vL=vec4(aL.rgb*aL.rgb*2.5,aL.a);vC=vec4(aC.rgb*aC.rgb,aC.a*aC.a*12.);vQ=vec4(aQ.x,aQ.yzw/255.);vI=i3;gl_Position=k==99||(k==92&&uRank>1.5)?OUT:uVP*vec4(vP,1.);}";
  var GEAR_DEPTH_V = HEAD + GEAR_IN + "void main(){int k=int(aQ.x+.5);vec3 n,m=shape(k,n);gl_Position=k>=90||k==60||k==58||k==63?OUT:uVP*vec4(mat3(i0.xyz,i1.xyz,i2.xyz)*m+vec3(i0.w,i1.w,i2.w),1.);}";
  var GEAR_F = HEAD + LIGHT + [
    "in vec3 vP,vN,vM,vG;in vec2 vT;in vec4 vL;flat in vec4 vC,vQ,vI;out vec4 o;uniform sampler2D uArt;uniform vec4 uArtLogo;uniform float uZ,uGlass,uRank;uniform vec3 uLow,uMid;",
    // px: how much of a yard one point of the picture covers here. Whatever is finer than that fades out: kp(how many to a yard)
    "float px;float kp(float f){return 1.-smoothstep(.20,.55,px*f);}",
    // puffs lying against each other, 1 at the top of one and near 0 in the gaps between them
    "float puffs(vec2 q){q=mat2(.80,.60,-.60,.80)*q;q+=(vec2(vn(q*.9),vn(q*.9+7.))-.5)*1.3;vec2 i=floor(q),f=fract(q)-.5;float m=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 b=vec2(float(x),float(y)),j=f-b-(vec2(h21(i+b),h21(i+b+19.))-.5)*.9;float r=h21(i+b+31.);m=max(m,(1.-dot(j,j)*(2.6-1.3*r))*(.50+.50*r));}return m;}",
    "float nz(vec3 p){if(uRank>1.5)return .5;return (vn(p.xy+p.z*.37)+vn(p.yz+p.x*.41+17.)+vn(p.zx+p.y*.43+31.))*.33333;}",
    "vec3 bump(vec3 n,float h){vec3 a=dFdx(vP),b=dFdy(vP),r=cross(b,n),s=cross(n,a);float d=dot(a,r);return normalize(abs(d)*n-sign(d)*(dFdx(h)*r+dFdy(h)*s));}",
    "float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.14159*d*d);}",
    // what something polished shows of the stadium: the grass, the dark wall, the people in the stands, the banks of lamps over them, the sky
    "float gDeck,gIn,gCurv,gHy,gBend,gEven;vec3 gSide;int gHow;",      // gCurv: how much the surface turns from one point of the picture to the next; what it mirrors blurs with it
    "vec3 arena(vec3 r,float ro){float e=r.y,w=.010+ro*.42,az=atan(r.x,r.z),fine=(1.-smoothstep(.04,.30,ro))*(1.-smoothstep(.10,.50,gCurv*34.));vec3 g=uGndA*1.05+uKeyC*vec3(.026,.038,.019);g=mix(vec3(dot(g,vec3(.3,.6,.1))),g,.30)*mix(1.,.42,smoothstep(-.30,-.95,e));if(gDeck>.5&&e<-.01){vec2 h=vP.xz+r.xz*((vP.y-.32)/-e);g=mix(g,vec3(.150,.098,.048)*(uKeyC*.5+uFillC*.3+uSkyA*.6),smoothstep(1.75,1.60,abs(h.x)));}",
    " vec3 sk=mix(uLow*.55,uMid,smoothstep(.0,.55,e))+uSkyA*.12,st=vec3(.092,.074,.050)*(uKeyC*.55+.10)*(1.-.55*fine*smoothstep(.35,.65,vn(vec2(az*34.,e*52.))));",
    " vec3 c=mix(g,sk,smoothstep(-w,w,e));c=mix(c,st,smoothstep(.02-w,.05+w,e)*smoothstep(.47+w,.40-w,e));c=mix(c,vec3(.010)*uKeyC,smoothstep(-.02-w,.0,e)*smoothstep(.045+w,.025,e)*fine);",
    " float row=smoothstep(.062+w,.030-w*.3,abs(e-.60)),bk=mix(smoothstep(.165+w*.8,.135-w*.3,abs(fract(az*2.228+.12)-.5)),.30,smoothstep(.10,.36,gCurv*4.5));float va=.5+.5*sin(az*2.+.9)*sin(az*5.+2.1);c*=mix(1.,.28+1.75*smoothstep(.30,.86,va),(1.-smoothstep(.10,.32,ro))*smoothstep(.75,.35,abs(e)));c+=uKeyC*row*bk*7.*step(.22,abs(r.x))/(1.+ro*18.);if(gDeck>.5)c*=1.-.86*smoothstep(.52+w,.40-w,abs(r.x)/max(abs(r.z),.01))*smoothstep(1.46,1.38,vP.y+e*2.2/max(abs(r.z),.3))*step(abs(vI.y),50.);if(gIn>.5)c=mix(c*.8,mix(vec3(.46,.30,.11),vec3(.30,.215,.12),smoothstep(-.1,.4,e))*(.45+.45*uKeyC.g),mix(.72,.06,smoothstep(.46,.16,abs(e+.02))));return c;}",
    // The white banks in something upright and polished: long streaks, each where its bank, the surface and whoever looks at it line up. s1, s2: how wide the soft one and the sharp one in it are
    "float lamps(vec3 n,vec3 v,float bend,float s1,float s2){vec2 vh=normalize(v.xz+vec2(1e-4)),nh=normalize(n.xz+vec2(1e-5));float s=0.;for(int i=0;i<2;i++){vec2 h=normalize(vh+(i<1?normalize(uKey.xz):normalize(vec2(uKey.x*1.5,.80))));float a=atan(nh.x*h.y-nh.y*h.x,dot(nh,h))+bend;s+=(i<1?1.:.50)*(exp(-a*a/(s1*s1))*.34+exp(-a*a/(s2*s2)));}return s;}",
    "vec3 field(float s){vec3 c=uGndA*.8+uKeyC*vec3(.048,.090,.026);return mix(vec3(dot(c,vec3(.35,.5,.15))),c,s);}",      // the lit grass, as a mirror shows it; s: how green
    // Lacquer, clear over black or gold: a weak mirror head on, a strong one at its edge. gHy: how far up its wall a point is, 0 to 1: the wall is taken to bulge a little, so that the grass shows low down and the stands higher up. gSide: what stands next to it
    "vec3 coat(vec3 n,vec3 v,float ro){float nv=max(dot(n,v),.001),up=1.-smoothstep(.35,.90,abs(n.y)),F=.055+.58*pow(1.-nv,3.6);vec3 r=reflect(-v,n);float e=r.y+(gHy-.46)*.66*up;",
    " vec3 c=mix(field(.62)*mix(1.10,.30,smoothstep(-.05,-.95,e)),vec3(.054,.049,.043)*(uKeyC*.75+.08),smoothstep(-.15-ro*.5,.03+ro*.5,e));c=mix(c,uMid*.75+uLow*.10+uSkyA*.25,smoothstep(.36,.64,e));if(gDeck>.5)c=mix(c,gSide,smoothstep(.80,.97,abs(r.z)/max(length(r.xz),.01))*up*.6*(1.-.35*smoothstep(.7,1.,gHy)));",
    " float s=lamps(n,v,gBend,.17,.030)*smoothstep(-.12,.32,gHy)*smoothstep(1.30,.80,gHy)*up;return c*F*2.1+uKeyC*vec3(.98,1.,1.05)*s*(.24+.5*F)+arena(r,ro)*F*(1.-up)*.8;}",
    // Chrome: the same, but whole. Black beside white with hard edges, and grass in its lower half
    "vec3 chrome(vec3 n,vec3 v,float ro){vec3 r=reflect(-v,n);float e=r.y,w=max(fwidth(e)*.7,.010+ro*.3),up=1.-smoothstep(.30,.75,abs(n.y));vec3 K=uKeyC*.80+uFillC*.2;",
    " vec3 c=mix(field(.42)*mix(1.25,.40,smoothstep(-.1,-.9,e)),vec3(.012,.012,.014),smoothstep(-.07-w,-.07+w,e));c=mix(c,vec3(.120,.098,.070)*K,smoothstep(.09-w,.09+w,e));c=mix(c,vec3(.95)*K,smoothstep(.34-w,.34+w,e)*smoothstep(.66+w,.66-w,e));c=mix(c,uMid*.8+uSkyA*.4,smoothstep(.66-w,.66+w,e));",
    " if(up>0.){vec2 vh=normalize(v.xz+vec2(1e-4)),nh=normalize(n.xz+vec2(1e-5)),h=normalize(vh+normalize(uKey.xz));float a=atan(nh.x*h.y-nh.y*h.x,dot(nh,h)),q=max(fwidth(a)*.7,.012+ro*.3),dk=smoothstep(.62+q,.62-q,abs(a+.10)),wh=smoothstep(.20+q,.20-q,abs(a+.02))+smoothstep(.10+q,.10-q,abs(a-1.02))*.7;c=mix(c,mix(vec3(.016,.017,.019),vec3(.95)*K,min(wh,1.)),max(dk,min(wh,1.))*up*.92);}return c;}",
    // Under the four banks. e4: how much of each reaches this place (the last throws the sharp shadow); ao: how open it is; thru: how much light comes through from behind
    "vec3 under(vec3 n,vec3 nb,vec3 v,vec3 al,float ro,vec3 f0,float thru){vec3 L1=normalize(vec3(-uKey.x,uKey.y,uKey.z*.6)),L2=normalize(vec3(-uKey.x*1.7,.50,.42)),L3=normalize(vec3(uKey.x*1.5,.62,.80));",
    " float up=clamp(nb.y*.5+.5,0.,1.),ao=clamp(vL.a/max(up,.14),0.,1.),still=1.-min(vI.w,1.);if(nb.y<-.55)ao=max(ao,.45);ao=mix(max(ao,.35),ao,still);",
    " vec3 e=clamp((vL.rgb+.09)/(max(vec3(dot(nb,L1),dot(nb,L2),dot(nb,uKey)),0.)+.09),0.,1.);e=mix(vec3(.35+.65*ao),e,still);if(gEven>0.){e=mix(e,vec3(.90),gEven);ao=mix(ao,.92*mix(.72,1.,smoothstep(0.,.14,gHy)*smoothstep(1.,.88,gHy)),gEven);}",
    " vec3 sp=(uShM*vec4(vP+nb*.05,1.)).xyz*.5+.5;bool near=uShOn>.5&&sp.x>.012&&sp.y>.012&&sp.x<.988&&sp.y<.988&&sp.z<1.;float ke=near?min(shade(vP,nb),.30+e.z):e.z;",
    " vec4 e4=vec4(ke,e.x,e.y,.25+.75*ao);vec3 Ls[4];Ls[0]=uKey;Ls[1]=L1;Ls[2]=L2;Ls[3]=L3;vec3 Cs[4];Cs[0]=uKeyC*1.10;Cs[1]=uFillC*.66;Cs[2]=uRimC*.48;Cs[3]=uFillC*.40;",
    " vec3 c=vec3(0.);float nv=max(dot(n,v),.001),a=max(ro*ro,.012),k=(ro+1.)*(ro+1.)*.125,lobe=smoothstep(.10,.34,ro);",
    " for(int i=0;i<4;i++){vec3 l=Ls[i],hv=normalize(l+v);float nl=dot(n,l),d=max(nl,0.);c+=Cs[i]*e4[i]*al*(d+thru*max(-nl,0.));if(d>0.&&lobe>0.&&(i<1||uRank<1.5)){float g=1./((d*(1.-k)+k)*(nv*(1.-k)+k)*4.);vec3 F=f0+(1.-f0)*pow(1.-max(dot(hv,v),0.),5.);c+=Cs[i]*e4[i]*min(ggx(max(dot(n,hv),0.),a)*g,12.)*F*d*lobe;}}",
    // from below: what the grass throws back, which is pale by the time it gets here and gone a few feet up
    " vec3 gb=uGndA+uKeyC*vec3(.020,.042,.016);gb=mix(vec3(dot(gb,vec3(.3,.6,.1))),gb,.28)*(.34+.30*exp(-max(vP.y,0.)/1.5)+.62*smoothstep(3.5,9.,vP.y));vec3 am=mix(gb*(.45+.55*ao),uSkyA*ao,smoothstep(-.9,.9,n.y));c+=al*am*1.12;",
    " vec3 r=reflect(-v,n),F=f0+(max(vec3(1.-ro),f0)-f0)*pow(1.-nv,5.);if(gHow==1)c+=coat(n,v,ro)*mix(1.,ao,.55);else if(gHow==2)c+=chrome(n,v,ro)*F*mix(1.,ao,.55);else if(gHow==3){vec2 vh=normalize(v.xz),nh=normalize(n.xz+vec2(1e-5));float a=atan(nh.x*vh.y-nh.y*vh.x,dot(nh,vh))+.22,w=max(fwidth(a),.03),t=1.-step(.75,abs(n.y));vec3 m=mix(vec3(.46,.33,.18),vec3(.235,.215,.185),smoothstep(2.40,2.62,vP.y));if(n.y>.75)m=vec3(.40,.36,.29);m*=mix(1.,1.55,smoothstep(.8,1.4,abs(a)))*(.86+.28*vn(vec2(a*5.,vP.y*9.)));m=mix(m,vec3(.020,.016,.012),t*(smoothstep(.17+w,.17,abs(a-.78))+smoothstep(.11+w,.11,abs(a+.04))));m=mix(m,vec3(1.10,1.02,.88),t*smoothstep(.10+w,.10,abs(a-.30))*smoothstep(2.40,2.47,vP.y));c+=m*f0*(.50+.50*uKeyC)+vec3(2.6,1.7,.80)*pow(max(dot(r,normalize(vec3(.10,.62,.62))),0.),120.);}else c+=arena(r,ro)*F*mix(1.,ao,.75);",
    " vec3 q=uPt.xyz-vP;float r2=dot(q,q);c+=al*uPtC*uPt.w*(.35+.65*max(dot(n,q*inversesqrt(r2+.01)),0.))/(1.+r2*.035);return c;}",
    // Popcorn heaped up: puffs s wide, packed at random, and met as solid things: the line of sight passes 27 of them and stops at the first. So every slope shows the same round grain, and one puff hides part of the next. p, v, n0: the point, the way to the camera and the surface, in the model's own yards. w: from the puff's middle to where it is met; id: three numbers of its own. Gives how deep under the surface that is, in puffs
    "vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}",
    "float corn(vec3 p,vec3 v,vec3 n0,float s,out vec3 w,out vec3 id){vec3 q=p/s,o=floor(q-v*(.40/max(dot(v,n0),.42))-.5);float best=-9.;w=n0;id=vec3(.5);for(int k=0;k<8;k++){vec3 c=o+vec3(float(k&1),float((k>>1)&1),float(k>>2)),h=h33(c),e=c+.5+(h-.5)*.66-q;if(dot(e,n0)>-.08)continue;float r=.43+.19*h.y,b=dot(e,v),d2=dot(e,e)-b*b;if(d2<r*r){float t=b+sqrt(r*r-d2);if(t>best){best=t;w=(v*t-e)/r;id=h;}}e+=(h.zxy-.5)*.86;r=.30+.08*h.x;b=dot(e,v);d2=dot(e,e)-b*b;if(d2<r*r){float t=b+sqrt(r*r-d2);if(t>best){best=t;w=(v*t-e)/r;id=h;}}}return best<-8.?1.3:-best*dot(v,n0);}",
    // the grass itself, for blades that stand up against a rail and for what shows between
    "vec3 lawn(float hue){float my=smoothstep(-.02,.02,sin((vP.z+uZ)*3.14159/5.));return mix(vec3(.032,.070,.013),vec3(.056,.086,.020),hue)*(1.+.17*mix(-1.,1.,my));}",
    "void main(){gDeck=vI.z<-1.5?1.:0.;gSide=vec3(0.);gHow=0;gIn=gCurv=gBend=gEven=0.;gHy=.5;int k=int(vQ.x+.5);vec3 v=normalize(uCam-vP),g=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(g,v)<0.)g=-g;vec3 nb=normalize(vN);if(dot(nb,g)<0.)nb=-nb;vec3 n=nb;px=max(length(dFdx(vM)),length(dFdy(vM)));",
    " float A=vQ.y,B=vQ.z,C=vQ.w,ro=A,thru=0.,sheen=0.,dry=0.;vec3 al=vC.rgb,f0=vec3(.045),em=vec3(0.),ga=abs(vG);vec2 w=ga.y>max(ga.x,ga.z)?vM.xz:ga.x>ga.z?vM.zy:vM.xy;",
    // ---- on the grass
    " if(uGlass>.5){",
    "  if(k==90){vec2 hf=vec2(A,B)*12.75,q=vT*hf;float kind=floor(C*255.+.5);float edge=smoothstep(1.,.86,abs(vT.x))*smoothstep(1.,.86,abs(vT.y));vec3 e=clamp(vL.rgb/vec3(uKey.y,.50/length(vec3(uKey.x*1.7,.50,.42)),uKey.y),0.,1.);",
    "   vec3 sp=(uShM*vec4(vP,1.)).xyz*.5+.5;bool near=uShOn>.5&&sp.x>.012&&sp.y>.012&&sp.x<.988&&sp.y<.988&&sp.z<1.;float r=(1.-.36*(1.-e.x))*(1.-.30*(1.-e.y))*(1.-.80*smoothstep(.06,.92,1.-vL.a))*(near?1.:mix(.40,1.,e.z));if(near)r=mix(max(r,.34),r,shade(vP,vec3(0.,1.,0.)));r=mix(1.,r,edge*(1.-.45*uBlack));",
    "   float wn=fbm(vM.xz*1.7+kind*5.)*.7+vn(vM.xz*9.)*.3,wr=0.;if(kind==1.)wr=smoothstep(3.5,2.2,length(vM.xz)+(wn-.5)*2.2)*.62;else if(kind==2.)wr=smoothstep(.55,.05,max(abs(vM.x)-1.0,abs(vM.z)-.9)+(wn-.5)*1.3)*.45;",
    "   vec3 soil=mix(vec3(.050,.052,.020),vec3(.080,.060,.030),wn)*(uSkyA*.9+(uKeyC*(near?mix(.24,1.,shade(vP,vec3(0.,1.,0.))):1.)*.80+uFillC*.42));wr*=edge*(1.-uSnow);if(uSnow>.01){float bare=uSnow*smoothstep(.72,.30,vL.a+(wn-.5)*.35)*edge*.80;soil=mix(soil,lawn(wn)*.62*(uSkyA*.9+(uKeyC*(near?mix(.24,1.,shade(vP,vec3(0.,1.,0.))):1.)*.80+uFillC*.42)),uSnow);wr=max(wr,bare);}",
    "   o=vec4(fog(soil,vP)*wr*r,1.-(1.-wr)*r);return;}",
    "  if(k==91){float e=1.-smoothstep(.0,1.,length(vT));e=e*(.55+.45*e)*A*(.86+.28*vn(vM.xz*22.));if(B>.5)e=(1.-smoothstep(.15,1.,abs(vT.x)))*smoothstep(1.,.86,abs(vT.y))*A*(.75+.5*vn(vM.xz*22.));if(C>.5)e=A*smoothstep(1.,.30,length(vT)+(fbm(vM.xz*1.7)-.5)*1.1+(vn(vM.xz*13.)-.5)*.25)*smoothstep(1.,.9,max(abs(vT.x),abs(vT.y)));if(B>.5){float t=fbm(vM.xz*vec2(4.,13.)+vI.y)*.65+vn(vM.xz*37.+vI.y)*.35;e*=smoothstep(.22,.44,t);vec3 sp=(uShM*vec4(vP,1.)).xyz*.5+.5;bool near=uShOn>.5&&sp.x>.012&&sp.y>.012&&sp.x<.988&&sp.y<.988&&sp.z<1.;al*=(.7+.7*vn(vM.xz*31.))*(uSkyA*.9+uKeyC*(near?mix(.24,1.,shade(vP,vec3(0.,1.,0.))):1.)*.85+uFillC*.42);o=vec4(fog(al,vP)*e,e);return;}o=vec4(al*uSkyA*e,e);return;}",
    "  if(k==93){float r=length(vT);if(r>1.)discard;float an=atan(vT.y,vT.x)+vI.x,bl=pow(max(0.,1.-abs(sin(an))*1.9),2.),e=smoothstep(1.,.95,r)*smoothstep(.10,.17,r);float a=(.12+.30*bl)*e+.10*smoothstep(.045,.0,abs(r-.955));vec3 c=mix(vec3(.16)*(uSkyA*.6+uKeyC*.30),vec3(.030)*(uSkyA+uKeyC*.4),bl);o=vec4(fog(c,vP)*a,a);return;}",
    // a pane: what it mirrors, stronger toward its edges, two upright streaks, and salt and butter low down on the inside
    "  if(k==11){float nv=max(dot(nb,v),0.),fr=.045+.955*pow(1.-nv,5.);vec3 c=arena(reflect(-v,nb),.035)*fr;vec2 q=vT;float st=smoothstep(.13,.0,abs(q.x-.34-.10*q.y))*.050+smoothstep(.035,.0,abs(q.x-.60-.10*q.y))*.065,hz=(.015+.10*smoothstep(.40,.0,q.y)*(.5+.5*fbm(vM.xy*9.+vM.z*7.)))*(1.-uBlack*.5);c+=(uKeyC*.30+uFillC*.25)*(st+hz*.45);float a=hz+st*.4+fr*.35;",
    "   if(uRain>.01){vec2 cc=vec2(vM.x+vM.z,vM.y)*vec2(30.,22.),i=floor(cc),f=fract(cc)-.5;float d=smoothstep(.30,.12,length(f-(vec2(h21(i),h21(i+5.))-.5)*.5))*step(.55,h21(i+9.))*kp(30.)*uRain;c+=(uKeyC*.35+uSkyA)*d*.20*smoothstep(-.2,.3,f.y);a+=d*.10;}o=vec4(fog(c,vP),a);return;}",
    "  discard;}",
    " if(k==92){al=lawn(vT.x)*(.62+1.15*vT.y)*(.80+.45*vT.x);ro=.7;f0=vec3(.03);if(uSnow>.01)al=mix(al,vec3(.55,.60,.68),uSnow*.6*vT.y);n=nb=vec3(0.,1.,0.);dry=1.;}",
    // ---- what it is made of
    " else if(k==39){al*=.84+.32*nz(vM*7.);al=mix(al,vec3(.10,.085,.06),B*.30*smoothstep(.45,.8,nz(vM*3.+4.))*(.4+.6*max(nb.y,0.)));}",      // anything dull: rubber, plastic, tape
    " else if(k==40||k==64){if(C>.5){gHow=1;gHy=(vM.y-.66)/.89;gBend=(ga.x>ga.z?-1.06+.50*vM.z:.24*vM.x)+(gHy-.5)*.10;}float cv=clamp(length(fwidth(nb))/max(px,1e-4)*.011,0.,1.)*kp(30.),q=nz(vM*61.)*.55+nz(vM*163.)*.45,big=smoothstep(.52,.72,nz(vM*5.+3.)),ch=smoothstep(.66,.70,q+cv*B*.17+big*B*.055-.035*(1.-B))*kp(60.)*step(.01,B);al*=.86+.24*nz(vM*3.);al*=1.-.18*smoothstep(.55,.75,nz(vM*vec3(9.,2.5,9.)));vec3 bare=mix(vec3(.30,.29,.275),vec3(.13,.060,.026),step(.56,nz(vM*37.+5.)));al=mix(al,vec3(.05),ch);f0=mix(vec3(.05),bare,ch);ro=mix(A+.12*nz(vM*9.),.45,ch);if(k==64){float fw=max(fwidth(vT.y),.0004),t=abs(vT.y),c=clamp((min(t+fw*.5,vT.x)-max(t-fw*.5,-vT.x))/fw,0.,1.);if(c<.03)discard;al=mix(al,vec3(.50,.29,.040)*(.85+.3*nz(vM*9.)),c);ro=mix(ro,.35,c);}}",      // paint on steel, chipped to the metal where it has edges
    " else if(k==41){float q=nz(vM*15.),s=nz(vM*47.);al=vec3(.047,.051,.056)*(.7+.6*q);f0=vec3(.42,.47,.52)*(.62+.62*q)*(1.+.30*(s-.5)*kp(47.));ro=.27+.17*s;em=uKeyC*f0*lamps(n,v,0.,.50,.15)*.34*(1.-smoothstep(.35,.90,abs(nb.y)))*clamp(vL.a*1.6,.12,1.);float rs=min(1.,B*2.6)*smoothstep(.61,.73,nz(vM*29.+7.)*.72+nz(vM*71.)*.28+.13*smoothstep(.30,.02,vP.y));em*=1.-rs;al=mix(al,vec3(.19,.085,.030)*(.6+.8*s),rs);f0=mix(f0,vec3(.04),rs);ro=mix(ro,.88,rs);}",      // galvanized: dull patches, and rust round the joints
    " else if(k==42){gIn=vI.z>.5&&abs(vM.x)<1.18&&abs(vM.z)<.78&&vM.y>1.7&&vM.y<2.98?1.:0.;float q=nz(vM*13.);f0=al*(1.-.30*B*q);if(A<.17&&gIn<.5)gHow=2;float br=0.;if(C>.2&&C<.5){br=vn(vec2(vT.y*2.6,vT.x*118.))*.55*kp(148.)+vn(vec2(vT.y*1.7+5.,vT.x*37.))*.45*kp(46.);float sc=smoothstep(.70,.78,vn(vec2(vT.y*5.+vT.x*4.,vT.x*52.)))*kp(65.),s2=smoothstep(.74,.80,vn(vec2(vT.y*2.3-vT.x*2.+9.,vT.x*88.)))*kp(110.);f0*=.55+.85*br;al*=.45+.9*br;em=vec3(.92,.96,1.)*uKeyC*(lamps(n,v,0.,.60,.20)*.20*(.45+1.1*br)+.05*(sc+s2)*max(nb.y+.55,0.));ro=.26+.12*br;}al*=.05+.30*smoothstep(.16,.40,A);ro=A+.22*B*smoothstep(.4,.9,q);if(C>.5){gHow=3;gIn=0.;float a=atan(vM.z,vM.x-.10),run=smoothstep(.30+.12*vn(vec2(vM.y*31.,1.)),.08,abs(a-1.22+.16*sin(vM.y*17.)))*smoothstep(2.40,2.47,vM.y+.05*vn(vec2(a*19.,3.)));run=max(run,smoothstep(.09,.04,abs(a-.72+.05*sin(vM.y*29.)))*smoothstep(2.49,2.56,vM.y));run*=step(length(vM.xz-vec2(.10,0.)),.196)*step(.10,length(vM.xz-vec2(.10,0.)));f0=mix(vec3(.62,.61,.59),vec3(.070,.028,.009),run*.93);al=mix(vec3(.05),vec3(.10,.042,.012),run);}}",     // bare metal
    " else if(k==43){f0=al;al*=.34;if(C>.5){float s=fract(vT.y*78.),fd=kp(78.),t=abs(s-.5)*2.;vec3 ax=normalize(vec3(vM.z,0.,vM.x));n=normalize(n-ax*(s-.5)*1.5*fd);float dk=mix(.60,1.-.86*smoothstep(.55,1.,t),fd);f0*=dk;al*=dk;}}",      // a spring: bright turns, black between them
    " else if(k==46){float r=vT.y,top=step(0.,nb.y);vec2 u=vM.xz*118.,c=floor(u),f=fract(u);float w1=1.-smoothstep(.20,.48,px*118.),w2=1.-smoothstep(.22,.52,px*42.),on=step(mod(c.x-c.y,4.),1.5),t=on>.5?f.x:f.y,tw=.5+.5*sin((u.x-u.y)*1.5708+.8);",      // the mat: threads of black plastic, two over and two under, so that fine slanting lines run across it
    "  float th=mix(1.+.34*(tw-.5)*w2,mix(.70,1.26,on)*(.62+.56*(1.-(2.*t-1.)*(2.*t-1.))),w1);al=vec3(.0165,.0168,.0182)*th*(.88+.24*vn(vM.xz*1.3));n=normalize(n+(on>.5?vec3(0.,0.,1.):vec3(1.,0.,0.))*(t-.5)*.55*w1);",
    // it is wider than the cloth comes, so two widths of it are sewn together, and each takes the light in its own way; the springs pull it into fine ribs near its edge
    "  float sx=vM.x-.92,hm=smoothstep(2.484,2.488,r),pn=step(0.,sx),ld=smoothstep(.026,.020,abs(sx))*min(1.,.045/px);{float an=atan(vM.z,vM.x);vec2 ra=vM.xz/max(r,.01);n=normalize(n+vec3(-ra.y,0.,ra.x)*sin(an*72.)*.16*smoothstep(1.80,2.47,r)*kp(9.)*(nb.y<0.?-1.:1.));}al*=1.+.16*pn+.22*ld;n=bump(n,.0030*ld*kp(40.));",
    // what feet have left in the middle of it: a film of dust that thins outward, streaks where they slid, and three prints
    "  float d0=fbm(vM.xz*1.9+3.)*.6+fbm(vM.xz*7.)*.4,du=smoothstep(1.55,.15,r+(d0-.5)*1.6)*(.30+.70*smoothstep(.30,.75,d0))*top;for(int i=0;i<3;i++){vec4 e=i<1?vec4(-.62,.34,.62,.78):i<2?vec4(.52,-.46,.88,.47):vec4(.12,.86,.35,.94);vec2 q=vM.xz-e.xy;q=vec2(q.x*e.z+q.y*e.w,q.y*e.z-q.x*e.w);if(abs(q.x)<.2&&abs(q.y)<.08){float sole=max(smoothstep(1.16,.74,length((q-vec2(.055,0.))/vec2(.100,.056))),smoothstep(1.18,.70,length((q+vec2(.105,0.))/vec2(.050,.043))));du=mix(du,1.55*mix(.55,smoothstep(.25,.65,.5+.5*sin(q.x*230.+sin(q.y*60.)*1.2)),kp(37.)),sole*smoothstep(.28,.66,vn(q*vec2(17.,23.)+float(i)*9.+2.))*.75*top);}}du*=.62+.76*vn(vec2(vM.x*2.2+vM.z*5.,vM.z*4.-vM.x*17.));",
    "  al=mix(al,vec3(.140,.126,.096),du*.21);al=mix(al,vec3(.0150,.0150,.0160),hm);{float st=mix(.7,step(.30,fract(vM.z*23.)),kp(23.)),rw=max(smoothstep(.0042,.0020,abs(sx-.012)),smoothstep(.0042,.0020,abs(sx+.012)));al=mix(al,vec3(.34,.31,.25),rw*st*kp(110.)*(1.-hm)*.8);}float st=step(.28,fract(vT.x*76.)),row=max(smoothstep(.0040,.0022,abs(r-2.497)),smoothstep(.0040,.0022,abs(r-2.518)))*mix(.72,st,kp(30.))*kp(130.);al=mix(al,vec3(.40,.37,.30),row*.85);n=bump(n,.0030*smoothstep(.012,.0,abs(r-2.486))*kp(60.));ro=.72;sheen=.036*(1.-.5*hm)*(1.+.22*pn)*(.82+.36*vn(vM.xz*vec2(1.1,.7)+7.))*top;f0=vec3(.022);ro=.88;}",
    " else if(k==47){float c=vT.x,h=vn(vec2(c*13.,vT.y*3.))*.010+vn(vec2(c*31.+vT.y*9.,vT.y*7.))*.005;float f=nz(vM*2.3);al*=.82+.36*f;",      // vinyl over foam
    "  if(C<.1){float an=vT.x*.34483,pc=fract((an-.10)*1.27324)*4.,tie=abs(pc-floor(pc+.5)),v=vT.y/.42,wr=(vn(vec2(tie*26.+floor(pc+.5)*7.,v*2.2))-.5)*exp(-tie*5.)*smoothstep(.25,.95,v)*.016;n=bump(n,(h*.55+wr)*kp(16.));al=mix(al,vec3(dot(al,vec3(.4,.5,.1)))*vec3(1.22,1.14,.86),B*.34*smoothstep(.3,.95,nb.y)*f);float e=min(abs(vT.y-.034),abs(vT.y-.300));al*=1.-.42*smoothstep(.0040,.0018,e)*step(.30,fract(vT.x*44.))*kp(44.);float dt=smoothstep(.46,.74,nz(vM*vec3(3.1,9.,3.1))*.6+nz(vM*vec3(13.,23.,13.))*.4);al=mix(al,al*vec3(.62,.56,.50),dt*.34+.30*smoothstep(.80,1.02,v)*(.4+.6*dt));ro=.27+.16*dt;}",      // the trampoline's cover: creased where it is tied down, two seams, rubbed and a little dirty at its edge
    "  else{n=bump(n,h*kp(16.));al=mix(al,vec3(dot(al,vec3(.4,.5,.1)))*1.30,B*.50*smoothstep(.2,.9,nb.y)*f);float sc=smoothstep(.52,.78,nz(vM*vec3(4.3,11.,4.3))*.62+nz(vM*vec3(19.,31.,19.))*.38);al=mix(al,al*vec3(.46,.42,.42),sc*.40);ro=A+.14*(f-.5);}}",
    " else if(k==49){float en=step(15.,vT.x);vec2 u=en>.5?vT-vec2(20.,0.):vec2(vT.y,vT.x+floor(vC.a)),kn=vec2(floor(u.x*1.1),0.);vec2 c=vec2((kn.x+.25+.5*h21(kn+floor(vM.zy*3.)))/1.1,(h21(kn+3.)-.5)*.16);float kd=length((u-c)*vec2(1.,2.1)),kk=(1.-en)*(1.-C)*smoothstep(.085,.0,kd);",      // wood; raw pine has knots, and the grain runs round them
    "  float gl=u.y+vn(vec2(u.x*1.1,u.y*4.))*.070+vn(vec2(u.x*.45+9.,3.))*.09+kk*.05,pg=gl*17.+vn(vec2(gl*8.,7.))*1.7;if(en>.5)pg=length(u+vec2(.03,.19))*34.;float saw=fract(pg),late=smoothstep(.25,.93,saw)*smoothstep(1.,.95,saw),fd=kp(30.)*(1.-smoothstep(.22,.55,fwidth(pg))),fi=vn(vec2(u.x*9.,u.y*210.)),ff=kp(210.);",
    "  al*=mix(.93,1.03-.27*late*(1.-.6*C),fd)*(.92+.16*mix(.5,fi,ff))*(.84+.32*fbm(u*vec2(1.3,9.)));al=mix(al,al*vec3(.40,.31,.25),smoothstep(.030,.012,kd)*(1.-en)*(1.-C));al=mix(al,al*vec3(.74,.66,.58),en);al*=1.-.30*B*smoothstep(.42,.75,nz(vM*4.));al*=mix(vec3(1.),mix(vec3(.80,.80,.84),vec3(1.12,1.04,.92),vn(vec2(u.x*.13,1.))),(1.-C)*(1.-en));al*=1.-.42*B*smoothstep(.72,.78,vn(vec2(u.x*.55,u.y*31.)))*(1.-en)*(1.-C)*kp(40.)*(1.-smoothstep(.15,.4,fwidth(u.y)*31.));ro=mix(A,A+.12*nz(vM*11.),C);f0=vec3(mix(.030,.05,C));n=bump(n,fi*.0010*ff*(1.-C*.8));}",
    " else if(k==51){float s=step(.5,fract(vT.x*.5));if(C>.5)al=mix(vec3(.0165,.0165,.0185),al,s);al*=.80+.34*nz(vM*3.1);float e=abs(fract(vT.x)-.5);al*=1.-.35*smoothstep(.485,.497,e)*kp(20.)*C;vec2 u=w*150.;al*=1.+.22*sin(u.x*6.283)*sin(u.y*6.283)*kp(150.);al*=1.-.30*smoothstep(.3,1.9,vT.y)*smoothstep(.45,.7,fbm(vM.xz*3.));ro=A+.45;f0=vec3(.03);thru=.30;sheen=.02;}",      // canvas: the light comes through it
    " else if(k==52){vec3 lt=vec3(.80,.735,.575),bd=vec3(.76,.640,.375),bt=vec3(.76,.475,.085),mean=vec3(.62,.500,.270);",      // popcorn: broken puffs with dark gaps between them, some of them buttery, and a bit of brown hull on one in four
    "  if(B>.2){float rag=B>.9?vM.y*22.:9.;if(rag<mix(.5,.15+.85*h21(floor(vM.xz*30.)+5.),kp(30.)))discard;}",
    "  if(C>.5){float h=h21(floor(vM.xz*14.)+3.);al=mix(mix(lt,bd,h*.6),bt,smoothstep(.70,.95,h21(floor(vM.xz*14.)+9.))*.6)*(.84+.2*vn(vM.xz*90.));}",
    "  else{al=mean*(.80+.40*vn(vM.xz*7.+vM.y*5.));if(uRank<1.5){vec3 w,id,sn=nb,sc=vec3(0.);float tot=0.;for(int j=0;j<2;j++){float s=j<1?.037:.092,f=1.-smoothstep(.34,.80,px/s);if(j>0)f*=(1.-tot)*.62;if(f<=0.)continue;",
    "   float dp=corn(vM,v.zyx,nb.zyx,s,w,id);if(dp>1.2)dp=.42+corn(vM+vec3(3.41,1.23,7.57)*s,v.zyx,nb.zyx,s,w,id);float a1=id.x*6.283,a2=id.z*6.283,c1=cos(a1),s1=sin(a1),c2=cos(a2),s2=sin(a2);vec3 q=w;q.xy=mat2(c1,s1,-s1,c1)*q.xy;q.yz=mat2(c2,s2,-s2,c2)*q.yz;vec3 m=abs(q);float hi=max(m.x,max(m.y,m.z)),lo=min(m.x,min(m.y,m.z)),md=m.x+m.y+m.z-hi-lo;vec3 ax=step(vec3(hi),m)*sign(q);",      // six lobes to a puff
    "   float near=1.-smoothstep(.10,.26,px/s),crease=smoothstep(.0,.20,hi-md);vec3 qn=normalize(q+(q-ax*hi)*1.25*near);qn.yz=mat2(c2,-s2,s2,c2)*qn.yz;qn.xy=mat2(c1,-s1,s1,c1)*qn.xy;",
    "   vec3 pc=mix(mix(lt,bd,id.y*.9),bt,smoothstep(.66,.94,id.x)*.72);pc=mix(pc,bt*vec3(.86,.72,.60),(1.-crease)*near*.55);pc=mix(pc,vec3(.30,.105,.016),step(.75,fract(id.z*7.3))*smoothstep(.90,.95,dot(w,normalize(vec3(id.y-.5,.55,id.x-.5))))*(j<1?1.:0.));",
    "   pc*=mix(vec3(.25,.150,.066),vec3(1.),smoothstep(1.02,.10,dp));sn+=qn.zyx*f*1.5;sc+=pc*f;tot+=f;}al=mix(al,sc/max(tot,.001),min(tot,1.));n=normalize(sn);}" +
    // weak devices: two sheets of puffs, turned against each other, and no search
    "else{float d=9.,h=.5;for(int j=0;j<2;j++){vec2 c=j<1?w*17.:mat2(.80,.60,-.60,.80)*w*20.+4.,i=floor(c),q=fract(c)-.5-(vec2(h21(i),h21(i+5.))-.5)*.60;float e=length(q)*(j<1?1.:1.15)+.12*h21(i+9.);if(e<d){d=e;h=h21(i+13.);}}al*=mix(vec3(1.),mix(vec3(1.26,1.28,1.31),vec3(.42,.31,.20),smoothstep(.18,.60,d))*(.84+.30*h)*mix(vec3(1.),vec3(1.05,.90,.58),step(.80,h)),kp(14.));}}ro=.62;f0=vec3(.03);thru=.08;}",
    " else if(k==60){em=al*vC.a;al*=.2;ro=.3;}",
    " else if(k==44){bool gd=al.x>.1;float fl=h21(floor(w*240.)),fd=kp(240.),sm=smoothstep(.52,.80,nz(vM*vec3(3.,5.,3.)));gHow=1;gHy=(vM.y-.50)/.86;gSide=gd?vec3(.014,.014,.016):vec3(.36,.215,.016)*(uKeyC*.55+uFillC*.35);gEven=.85;if(gd)al*=mix(vec3(.44,.33,.22),vec3(1.05),smoothstep(.10,.96,dot(n,v)));al*=gd?.74*(1.+.42*(mix(.5,fl,fd)-.5)):1.15*(1.+.8*B*(mix(.5,fl,fd)-.5));if(gd)em=vec3(1.,.60,.055)*uKeyC*lamps(n,v,0.,.62,.24)*.115*smoothstep(-.3,.5,gHy);ro=.10+.12*sm;f0=vec3(.045);}",      // lacquer: clear over gold flake, or over black
    " else if(k==45){float r=length(vT);vec2 d=vT/max(r,.001);al*=.92+.12*fbm(vT*2.1);al=mix(al,vec3(.030),smoothstep(.022,.016,abs(r-1.212)));al*=mix(1.,.72,smoothstep(1.10,1.24,r));",      // a drum's head: white film with a black ring inside the hoop, greyer in the middle where the sticks land
    "  float zn=smoothstep(.74,.16,r+(fbm(vT*2.6+5.)-.5)*.42),cl=fbm(vT*3.7+1.),st=smoothstep(.54,.80,vn(vT*vec2(6.,21.)+3.)*.55+vn(vec2(vT.x+vT.y,vT.y-vT.x)*vec2(17.,5.))*.45)*kp(17.);al*=1.-zn*(.10+.13*cl+.16*st);al=mix(al,al*vec3(1.,.96,.88),zn*.5);ro=.25+.16*zn*cl;f0=vec3(.045);thru=.12;",
    "  if(vI.x<.7){float q=(sin(r*26.-vI.x*95.)+.6*sin(r*41.-vI.x*150.+1.))*exp(-vI.x*7.)*smoothstep(1.24,1.0,r);n=normalize(n+vec3(d.x,0.,d.y)*q*.42);}}",
    " else if(k==48){float rb=abs(fract(vT.x*13.)-.5)*2.;n=bump(n,.004*smoothstep(.3,.7,rb)*kp(60.));al*=.7+.5*rb;ro=A;}",
    " else if(k==50){float fi=vn(vec2(vT.x*4.,vT.y*85.)),fd=kp(85.),big=fbm(vec2(vT.x*.45,vT.y*1.4)+3.),wr=smoothstep(.30,.78,big+.20*(vn(vec2(vT.x*1.6,vT.y*12.))-.5)+.14*(fi-.5)*fd);vec3 coat=al*vec3(.34,.33,.34)*(.85+.3*fi*fd),pg=vec3(0.),bare=al*(.62+.34*mix(.5,fi,fd))*(.88+.24*vn(vT*vec2(1.2,6.)));float fg=(vT.y+vn(vec2(vT.x*.8,vT.y*1.6)+floor(vT.x*.5+.5)*7.)*.55)*13.;bare*=mix(1.,.80+.30*smoothstep(.0,.8,abs(fract(fg)-.5)*2.),kp(26.));al=mix(coat,bare,wr*B*1.25);float sc=smoothstep(.70,.80,vn(vec2(vT.x*2.1+vT.y*1.3,vT.y*19.-vT.x*6.)))*kp(19.),s2=smoothstep(.72,.82,vn(vec2(vT.x*17.+vT.y*5.,vT.y*2.3-vT.x*.6)))*kp(17.);al=mix(al,vec3(.030,.028,.026),max(sc,s2*.6)*.22);al*=1.-.25*smoothstep(.55,.8,fbm(vT*2.3+11.));ro=.50+.2*wr;n=bump(n,fi*.0010*fd);}",      // the deck: brown board under a rubbed dark coat, with heel marks
    " else if(k==53){vec2 u=vec2(vT.y,vT.x-(vT.x>1.5?3.:0.));if(vT.x<15.){float d=fract((u.x+u.y)*2.35),fw=fwidth((u.x+u.y)*2.35);float s=smoothstep(.0,fw+.004,d)*smoothstep(.5+fw+.004,.5,d);al=mix(vec3(.016),al,s);}float gr=vn(vec2(u.x*5.,u.y*120.)),ch=smoothstep(.62,.68,nz(vM*vec3(23.,57.,23.))*.55+gr*.34+.13*smoothstep(.080,.112,abs(u.y))+.05*vn(u*2.))*kp(40.);vec3 wd=vec3(.36,.24,.125)*(.7+.5*gr);al=mix(al*(.82+.3*nz(vM*3.)),wd,ch*.9);ro=mix(A,.8,ch);float bv=smoothstep(.010,.030,fwidth(vT.x));al=mix(al,vec3(.17,.115,.060),bv);ro=mix(ro,.8,bv);}",      // a plank painted in slanting stripes, scuffed to the wood
    " else if(k==54){float sg=B>.5?1.:-1.,bl=vI.y;if(C<.5){float a=mod(vT.x+sg*vI.x,6.28318),l=vT.y,m=abs(l-.3525),sd=smoothstep(.10,.15,m),bd=1.-smoothstep(.050,.105,m+(vn(vec2(vT.x*mix(7.,.5,bl)+sg*vI.x*(1.-bl)*7.,l*30.))-.5)*.050),fi=vn(vec2(a*mix(2.6,.3,bl),l*150.));",      // the machine's wheels: cream rubber with a flat face that leather has browned, a parting line on each shoulder, ribs on its sides
    "   al*=(.88+.20*nz(vec3(a*mix(2.4,.3,bl),l*9.,1.)))*mix(1.,.86+.28*fi,kp(150.)*(1.-sd)*.8);al=mix(al,vec3(.150,.073,.031)*(.75+.5*fi),bd*(.40+.14*vn(vec2(a*mix(5.,.4,bl),l*21.))));al*=1.-.34*smoothstep(.0045,.0015,abs(m-.118))*kp(90.);float rb=abs(fract(l*44.)-.5)*2.;al*=1.-.26*smoothstep(.55,.95,rb)*step(.200,m)*step(m,.300)*kp(44.);",
    "   float dg=smoothstep(.44,.72,vn(vec2(a*mix(3.1,.4,bl),l*13.))*.6+vn(vec2(a*mix(11.,.8,bl),l*41.))*.4);al=mix(al,al*vec3(.60,.52,.44),dg*(.20+.40*sd));al*=mix(1.,.45,smoothstep(.315,.350,m));float d=min(a,6.28318-a),sw0=.09+bl*.95;al=mix(al,vec3(.060,.038,.022),smoothstep(sw0,sw0*.25,d)*bd*(.60-.35*bl));ro=A+.12*dg;f0=vec3(.032);}",
    // the disc: white enamel, dished, dark where it goes in under the rubber. Rings of fine scratches, eight bolts, and rust run out from four of them. All of it smears as it turns
    "  else{float r=length(vT),a=atan(vT.y,vT.x)+sg*vI.x,b0=floor(a/.785398),q=(fract(a/.785398)-.5)*.785398*r,sm=bl*.13,q1=max(abs(q)-sm,0.)*sign(q),bz=length(vec2(q1,r-.300)),still=1.-.75*bl;float hs=fract(sin(mod(b0+8.,8.)*12.9898)*43758.5),b8=smoothstep(.0285+px*.5,.0285-px*.5,bz)*still,rusty=step(.5,hs);",
    "   vec2 tx=dFdx(vT),ty=dFdy(vT);float hx=dFdx(vP.y),hy=dFdy(vP.y);vec2 up=vec2(hx*ty.y-hy*tx.y,hy*tx.x-hx*ty.x)*sign(tx.x*ty.y-tx.y*ty.x);up/=max(length(up),1e-9);float ac=(b0+.5)*.785398-sg*vI.x;vec2 e=(vT-.300*vec2(cos(ac),sin(ac)))/.0285;",
    "   float fi=mix(.5,vn(vec2(a*mix(2.2,.3,bl)+3.,r*170.)),kp(170.)),sc=smoothstep(.66,.80,vn(vec2(a*mix(3.,.4,bl),r*61.)))*kp(61.)*smoothstep(.10,.22,r);al*=.74+.52*fi;al*=1.-.46*sc;al*=1.-.22*smoothstep(.34,.45,r);al=mix(al,vec3(.110,.088,.062),.62*smoothstep(.38,.475,r+.07*(vn(vec2(a*mix(5.,.5,bl),r*19.))-.5)));al*=mix(1.,.20,smoothstep(.452,.492,r))*mix(.55,1.,smoothstep(.118,.165,r));",
    "   float run=rusty*smoothstep(.032+px,.004,abs(q1+.010*sin(r*60.+hs*9.)))*smoothstep(.30,.33,r)*smoothstep(.455,.335,r)*still;al=mix(al,vec3(.175,.066,.020),run*.80);al*=1.-.62*smoothstep(2.0,.9,length(e+up*.45))*still*(1.-b8);if(b8>.02){float s1=dot(e,up);al=mix(al,mix(vec3(.090),vec3(.125,.052,.020),rusty*.8)*(1.+.85*s1),b8);f0=mix(vec3(.05),vec3(.20),b8);}ro=mix(A+.16*fi+.2*sc,.42,b8);}}",
    " else if(k==65){float e=min(vT.x,C-vT.x);vec2 u=vT*105.,f=abs(fract(u)-.5)*2.;float ck=mod(floor(u.x)+floor(u.y),2.),th=mix(f.y,f.x,ck),kf=kp(105.),k2=kp(58.),sl=(vn(vec2(vT.x*5.,vT.y*58.))+vn(vec2(vT.x*58.,vT.y*5.)))*.5;",      // burlap: coarse threads, some thicker than others, sand on it, a double seam near each end
    "  al*=mix(1.,1.32-.80*th*th,kf)*mix(1.,.36+1.28*sl,k2)*(.70+.60*nz(vM*4.))*(.86+.28*(vn(vT*vec2(31.,9.))*.6+vn(vT*vec2(9.,37.))*.4));al=mix(al,vec3(.170,.130,.080),.30*smoothstep(.45,.9,nb.y)*smoothstep(.42,.70,fbm(vM.xz*7.)));al=mix(al,vec3(.030,.022,.012),.60*smoothstep(.40,.66,fbm(vM.xz*5.+vM.y*9.+3.))*smoothstep(.16,.02,vM.y));",
    "  al*=1.-.30*smoothstep(.046,.040,e);al=mix(al,vec3(.42,.39,.32),.85*smoothstep(.0045,.0022,min(abs(e-.040),abs(e-.022)))*mix(.6,step(.36,fract(vT.y*34.)),kp(34.))*kp(120.));n=bump(n,(1.-th*th)*.0016*kf+sl*.0012*k2+.0045*vn(vT*vec2(23.,13.))*kp(23.));ro=.94;f0=vec3(.02);sheen=.014;}",
    " else if(k==66){al=mix(vec3(.180,.0085,.0125),al*(.80+.35*nz(vM*31.)),clamp((uRank>1.5?.0052:.0135)/px,0.,1.));ro=.44;f0=vec3(.04);}",      // the cord round a pad's edge: once it is thinner than a point of the picture it goes over into the red
    " else if(k==55){float cv=length(fwidth(nb)),nv=max(dot(nb,v),0.),fr=smoothstep(.0035,.012,px),ed=(1.-smoothstep(.65,1.25,nv/sqrt(3.4*cv+1e-4)))*step(.015,cv)*(.15+.85*max(nb.y,0.));al*=.86+.26*nz(vM*6.);if(C>.5){float a=vT.x*1.2732,fw=max(fwidth(a),.0001),g0=abs(fract(a)-.5);al*=1.-.50*smoothstep(.5-fw*1.1-.010,.5,g0)*min(1.,.05/fw);al=mix(al,vec3(.012),smoothstep(.150,.144,vT.y)*step(vM.y,.60));al*=.90+.18*fbm(vec2(a*2.3,vT.y*9.));ed*=.35;}else al=mix(al,vec3(.056,.057,.062),fr*.9);ro=mix(A,A+.10*nz(vM*17.),.5);f0=vec3(.05);em=(uKeyC*.17+uRimC*.12)*ed*(.16+.84*fr);}",      // the camera on wires: black enamel that lifts a little with distance, its edges lit by the banks, and a pale weather cover sewn out of eight pieces over its top
    " else if(k==56){float l=vT.y,R1=1.72+.17;al*=.8+.5*nz(vM*9.);float in1=smoothstep(R1+.014,R1+.030,l),sm=smoothstep(R1-.34,R1-.02,l+.10*(vn(vec2(vT.x*4.,l*5.))-.5))*(1.-in1);al=mix(al,vec3(.115,.112,.108),sm*.62*(.6+.6*nz(vM*21.)));ro=mix(A,.85,sm);if(in1>.5){al*=.35;float dp=clamp((l-R1)/.80,0.,1.);em=vec3(1.,.40,.10)*vI.x*(.05+.95*dp*dp);}}",      // a mortar: smoked grey round the lip, glowing down inside once it is fired
    " else if(k==57){f0=al;vec3 a1=vec3(vn(vM.xy*31.+vM.z*17.),vn(vM.yz*31.+vM.x*13.+5.),vn(vM.zx*31.+vM.y*19.+9.))-.5,a2=vec3(vn(vM.yx*74.+vM.z*31.),vn(vM.zy*74.+vM.x*37.+5.),vn(vM.xz*74.+vM.y*41.+9.))-.5;a1=sign(a1)*sqrt(abs(a1));n=normalize(n+a1*.85*kp(31.)+a2*.95*kp(74.));al*=.10;ro=A;float so=B*smoothstep(.30,.62,nz(vM*11.));f0=mix(f0,vec3(.05),so*.85);al=mix(al,vec3(.03),so);ro=mix(ro,.8,so);}",      // foil, crumpled
    " else if(k==58){if(C<.5){float u=vT.x,an=vT.y,q=vM.y-9.30;float gw=max(fwidth(an*3.8197),.0001),g0=abs(fract(an*3.8197)-.5),sw1=max(fwidth(u*.72),.0001),s1=abs(fract(u*.72)-.5);float seam=max(smoothstep(.5-gw*1.2-.006,.5,g0)*min(1.,.03/gw)*(1.-smoothstep(.10,.30,gw)),smoothstep(.5-sw1*1.2-.006,.5,s1)*min(1.,.02/sw1));",      // the airship's skin: long panels with a slight ripple, two gold bands, the site's mark on each side
    "   float bd=smoothstep(5.02,5.04,abs(u-.35))*smoothstep(5.62,5.60,abs(u-.35))+smoothstep(4.62,4.64,abs(u-.35))*smoothstep(4.80,4.78,abs(u-.35));vec3 gold=vec3(.46,.250,.018);al=mix(al,gold,clamp(bd,0.,1.));vec2 lq=vec2(.5+(u-.15)*sign(vM.z)/6.4,.5-q/(6.4*uArtLogo.w));vec2 lk=vec2(uArtLogo.z,uArtLogo.z*uArtLogo.w),lx=dFdx(lq)*lk,ly=dFdy(lq)*lk;if(lq.x>.01&&lq.x<.99&&lq.y>.02&&lq.y<.98){vec4 L=textureGrad(uArt,uArtLogo.xy+lq*lk,lx,ly);al=mix(al,L.rgb*.62,L.a);em+=L.rgb*L.a*.16;}",
    "   al*=1.-.42*seam;al*=.90+.2*fbm(vec2(u*1.1,an*3.));float rr=length(vec2(vM.y-9.30,vM.z)),wd=rr*.2618/max(px,1e-5),fd=smoothstep(3.,9.,wd)*smoothstep(.35,1.1,rr);n=normalize(n+vec3(cos(an),-sin(an),0.)*(.085*cos(an*24.+vn(vec2(u*1.5,an*4.))*3.)+.10*(vn(vec2(u*1.1,an*5.))-.5))*fd);ro=.30+.10*vn(vec2(u*3.,an*9.));f0=vec3(.055);}",
    "  else{if(al.x<.08){float dn=smoothstep(.35,-.60,nb.y);al=mix(vec3(.034,.034,.038),vec3(.175,.170,.185),dn);em=al*(uSkyA*.45+uKeyC*vec3(.105,.100,.095))*dn;}else if(al.x>.47&&al.z>.4)em=al*(uSkyA*.35+uKeyC*.10);al*=.88+.22*nz(vM*2.);al*=1.-.25*smoothstep(.55,.8,nz(vM*vec3(1.2,6.,6.)));ro=A;f0=vec3(.05);}}",      // its fins, dark but lit from the field below; its wires, and the cables of the camera
    " else if(k==59){float wr=smoothstep(.55,.72,vn(vT*vec2(7.,3.))*.6+vn(vT*vec2(31.,5.))*.4);al=mix(al,vec3(.14,.09,.045),wr*.8);em=vC.rgb*vI.x*2.6*(1.-wr*.6);ro=.45;}",
    " else if(k==61){bool red=B>.5||vI.z<-.5;float on=B>.5?vI.y:1.;vec3 h=red?vec3(1.,.045,.020):vec3(.10,1.,.22);al=h*.12;em=h*on*(2.2+3.2*pow(max(dot(nb,v),0.),2.));ro=.12;f0=vec3(.05);}",      // a signal light
    " else if(k==62){vec2 q=vT/.119;float r=length(q);al=vec3(.004);f0=vec3(.05,.045,.07);ro=.03;em=vec3(.10,.028,.20)*smoothstep(.42,.05,length(q-vec2(.26,-.30)))*(uKeyC*.35+.1)+vec3(.02,.07,.10)*smoothstep(.30,.0,length(q+vec2(.34,-.26)))*(uKeyC*.35+.1)+vec3(1.1)*smoothstep(.10,.04,length(q-vec2(-.30,-.42)))*uKeyC*.5;em+=vec3(.05)*smoothstep(.035,.0,abs(r-.62))*uKeyC*.35;al=mix(al,vec3(.01),smoothstep(.80,.86,r));}",      // coated glass
    " else if(k==63){float u=vM.x,h=clamp((6.97-vM.y)/.29,0.,1.),mu=abs(fract(u*2.2)-.5),fw=max(fwidth(u*2.2),.0001),bar=smoothstep(.46-fw,.46+fw,mu);em=vec3(1.,.79,.50)*mix(.95,.34,h)*(.90+.10*sin(u*2.3+1.));float e=max(px*.7,.004);for(int i=0;i<2;i++){vec2 q=vec2(u-(i<1?1.52:.55),(h-.80)*.29);float d=max(abs(q.x+q.y*.22)-.062,abs(q.y)-.105);em*=1.-.80*smoothstep(e,-e,d);}em*=1.-.55*smoothstep(e,-e,(.90-h)*.29);em=mix(em,vec3(0.),bar);al=mix(vec3(.01),vec3(.12),bar);f0=vec3(.05);ro=.06;}",      // the cabin's windows: one warm light fading downward, the backs of two seats, a sill
    // ---- what the fire has been at, the weather, and the dirt it stands in
    " if(vI.z>.1&&vI.z<.4){float bn=smoothstep(.38,.72,fbm(vM.xy*1.3+vM.z*1.1+4.)*.72+.28*nz(vM*9.))*(k==52?.55:.88);al*=1.-bn;f0=mix(f0,vec3(.02),bn);ro=mix(ro,.92,bn);if(bn>.5)gHow=0;}",
    " float low=smoothstep(.17,.0,vP.y)*(1.-dry);al=mix(al,vec3(.050,.042,.024),low*(.12+.46*nz(vM*13.))*(k==51&&C<.5?.45:1.));f0=mix(f0,vec3(.035),low*.5);ro=mix(ro,.85,low*.6);",
    " if(vI.z>.5&&abs(vM.x)<1.222&&abs(vM.z)<.822&&vM.y>1.64&&vM.y<3.03||(k==54&&uRain<.01))dry=1.;",
    " if(uRain>.01&&dry<.5){float op=smoothstep(.10,.5,vL.a+.2),up=smoothstep(.1,.8,nb.y),wt=uRain*op;vec2 c=w*56.,i=floor(c),q=fract(c)-.5-(vec2(h21(i),h21(i+7.))-.5)*.5;float rd=.09+.27*h21(i+3.)*h21(i+5.),dr=(1.-smoothstep(rd*.60,rd,length(q)))*step(.30,h21(i+11.))*kp(56.)*wt;al*=1.-.28*wt;ro=mix(ro,mix(.26,.12,up),wt*.8);f0=max(f0,vec3(.035));n=normalize(n+(ga.y>max(ga.x,ga.z)?vec3(q.y,0.,q.x):ga.x>ga.z?vec3(q.x,q.y,0.):vec3(0.,q.y,q.x))*dr*(gHow==1?.85:1.9));ro=mix(ro,.05,dr);}",
    " if(uSnow>.01&&dry<.5){float s0=nz(vM*5.)*.6+nz(vM*17.)*.4,sn=uSnow*smoothstep(.40,.56,nb.y*.78+(s0-.5)*.55)*smoothstep(.22,.55,vL.a);al=mix(al,vec3(.35,.385,.45)*(.84+.24*nz(vM*31.)),sn);f0=mix(f0,vec3(.02),sn);ro=mix(ro,.85,sn);n=normalize(mix(n,nb+(vec3(vn(w*19.),vn(w*19.+5.),vn(w*19.+9.))-.5)*.35,sn));sheen*=1.-sn;}",
    " vec3 dn=fwidth(nb);gCurv=length(dn);ro=sqrt(ro*ro+min(dot(dn,dn)*.55,.20));vec3 c=under(n,nb,v,al,clamp(ro,.04,.98),f0,thru);if(vI.z>.5){for(int i=0;i<2;i++){vec3 q=vec3(i<1?-.62:.66,2.80,0.)-vM;q=q.zyx;float d2=dot(q,q);c+=(al*(.30+.70*max(dot(n,q*inversesqrt(d2+.0004)),0.))+f0*.25*pow(max(dot(reflect(-v,n),normalize(q)),0.),mix(90.,6.,ro)))*(k==52?vec3(4.3,3.25,1.85):vec3(2.6,1.77,.88))*vI.z/(1.+8.*d2);}}if(sheen>0.)c+=(uKeyC*.8+uFillC*.5)*sheen*pow(1.-max(dot(n,v),0.),k==46?1.7:3.)*(.3+.7*vL.a);c+=em;",
    " o=vec4(fog(c,vP),.0004+min(length(vP-uCam)/300.,1.)*.0012);}"      // LENS_F reads this: a number this small means equipment
  ].join("\n");
  // The players: one body (athlete.js), bent at the joints here. Each man has a row in uMen: three rows of a matrix for every
  // bone, then his colors. The cloth, the leather and the shell are worked out from where a point is on the body.
  var MEN_IN = "layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aK;layout(location=3) in vec4 aB;layout(location=4) in vec4 aW;layout(location=5) in float iRow;uniform highp sampler2D uMen;uniform mat4 uVP;" +
    "void bent(out vec4 a,out vec4 b,out vec4 c){a=b=c=vec4(0.);int r=int(iRow+.5);for(int i=0;i<4;i++){float w=aW[i];if(w<.001)continue;int k=int(aB[i]+.5)*3;a+=w*texelFetch(uMen,ivec2(k,r),0);b+=w*texelFetch(uMen,ivec2(k+1,r),0);c+=w*texelFetch(uMen,ivec2(k+2,r),0);}}";
  // which pieces he has on: a helmet with its bars and straps, or his own hair; on some a visor, on some a towel. Each man's kit follows his 35 bones
  var MEN_KIT = "vec4 kit(int k){return texelFetch(uMen,ivec2(105+k,int(iRow+.5)),0);}bool worn(float k){int m=int(k+.5);if(kit(4).a>1.5)return m>6&&m<10;if(m<7||m==13)return true;bool bare=kit(4).a>.5;int g=int(kit(6).a+.5);return m==12?bare:m==11?(g&4)>0:m==10?!bare&&(g&2)>0:!bare;}";
  var MEN_V = HEAD + MEN_IN + "out vec3 vP,vN,vB;out float vA;flat out float vM,vR;flat out vec4 vC0,vC1,vC2,vC3,vC4,vC5,vC6,vC7,vC8,vE0,vE1;uniform sampler2D uCloth,uCloth2;uniform float uNear;uniform vec3 uCam;" + MEN_KIT +
    "void main(){vC0=kit(0);vC1=kit(1);vC2=kit(2);vC3=kit(3);vC4=kit(4);vC5=kit(5);vC6=kit(6);vC7=kit(7);vC8=kit(8);vE0=kit(9);vE1=kit(10);vR=iRow;vM=aK.y>11.5&&aK.y<12.5?7.:aK.y;vA=aK.x;vB=aP;float up=aK.y<.5||aK.y==2.?clamp(((aP.x<0.?vE1.x:vE1.y)-.55)*1.7,0.,1.)*smoothstep(.10,.17,abs(aP.x)):0.;vA=mix(vA,max(vA,.82),up);if(!worn(aK.y)){vP=vN=vec3(0.,1.,0.);gl_Position=vec4(2.,2.,2.,1.);return;}" +
    // close to, the folds stand out from him, so that they show along his edge as well (they are drawn on the chart in uCloth; see weave)
    "vec4 a,b,c;bent(a,b,c);vec4 p=vec4(aP,1.);if(uNear>.5&&aK.y<1.5){float ax=abs(aP.x),H=0.;if(aK.y<.5){float an=atan(aP.x,aP.z)*.159155+.5,v=.4375*clamp((aP.y-.98)*1.38889,.01,.99);H=((textureLod(uCloth,vec2(an,v),1.).a*vE1.y+textureLod(uCloth,vec2(1.-an,v),1.).a*vE1.x)*(.42+.58*smoothstep(1.47,1.33,aP.y))+textureLod(uCloth2,vec2(an,v),1.).a*vE1.z)*(1.-smoothstep(.20,.25,ax))*smoothstep(1.107,1.125,aP.y);}" +
    "else{float an=atan(ax-.108,aP.z+.002)*.159155+.5,v=.4375+.3125*clamp((aP.y-.40)*1.36986,.01,.99);vec4 e2=kit(11);H=textureLod(uCloth,vec2(an,v),1.).a*.8+textureLod(uCloth2,vec2(an,v),1.).a*(aP.y>.86?(aP.x<0.?e2.x:e2.y):(aP.x<0.?vE1.w:vE0.a));H*=1.-smoothstep(1.06,1.08,aP.y);}p.xyz+=aN*H*.020;}" +
    "float hem=max(vC2.a,.426);if(vM>.5&&vM<1.5&&p.y<hem){p.xz=mix(vec2(p.x<0.?-.1155:.1155,-.008),p.xz,.88);vB.y=p.y=hem;}vP=vec3(dot(a,p),dot(b,p),dot(c,p));vN=vec3(dot(a.xyz,aN),dot(b.xyz,aN),dot(c.xyz,aN));" +
    // the glowing rings float a hand above the grass and would cover his shoes: what is lower than they are counts as that much nearer, along the line of sight, so it moves nowhere
    // under a raised arm the cloth is pulled straight from his side to the cuff, and so it faces outward and not down
    "if(up>0.&&aK.y<.5){float k=up*smoothstep(.02,.07,(abs(aP.x)-.235)*.6198-(aP.y-1.535)*.7848)*smoothstep(0.,.75,aN.x*(aP.x<0.?.7848:-.7848)-aN.y*.6198);if(k>0.){int g=aP.x<0.?96:102,w=int(iRow+.5);vN=mix(vN,vec3(dot(texelFetch(uMen,ivec2(g,w),0).xyz,aN),dot(texelFetch(uMen,ivec2(g+1,w),0).xyz,aN),dot(texelFetch(uMen,ivec2(g+2,w),0).xyz,aN)),k);}}gl_Position=uVP*vec4(vP,1.);if(uNear>-.5&&vP.y<.10&&uCam.y>.35){vec4 g=uVP*vec4(mix(vP,uCam,(.10-vP.y)*.93/max(uCam.y-vP.y,.25)),1.);gl_Position.z=g.z/g.w*gl_Position.w;}}";
  var MEN_DEPTH_V = HEAD + MEN_IN + MEN_KIT + "void main(){if(!worn(aK.y)){gl_Position=vec4(2.,2.,2.,1.);return;}vec4 a,b,c;bent(a,b,c);vec4 p=vec4(aP,1.);gl_Position=uVP*vec4(dot(a,p),dot(b,p),dot(c,p),1.);}";
  var MEN_F = HEAD + LIGHT + SURE + [
    "in vec3 vP,vN,vB;in float vA;flat in float vM;flat in vec4 vC0,vC1,vC2,vC3,vC4,vC5,vC6,vC7,vC8;out vec4 o;uniform sampler2D uNum;",
    "uniform float uSink;",                                 // out on the grass, and not having his picture taken for the stands
    "flat in float vR;uniform highp sampler2D uMen;uniform sampler2D uCloth,uCloth2,uGrit;uniform float uMz,uNear;vec4 kit(int k){return texelFetch(uMen,ivec2(105+k,int(vR+.5)),0);}",
    "\n#define vC0 kit(0)\n#define vC1 kit(1)\n#define vC2 kit(2)\n#define vC3 kit(3)\n#define vC4 kit(4)\n#define vC5 kit(5)\n#define vC6 kit(6)\n#define vC7 kit(7)\n#define vC8 kit(8)\n#define vE0 kit(9)\n#define vE1 kit(10)\n#define vE2 kit(11)\n",      // each pixel fetches only what it needs of his kit: handing all of it down from every corner of every face was most of the work
    // hd: how much the height of the cloth changes to the next pixel across, and down. cav: how deep it lies (less than 0) or how far it stands out to what is round it
    "vec2 hd=vec2(0.);vec3 bx,by;float satin=0.,cav=0.;float flat2(vec2 p,vec2 c,vec2 h,float r){p=abs(p-c)-h;return length(max(p,0.))+min(max(p.x,p.y),0.)-r;}",
    "vec3 bump(vec3 n,vec3 p,float h){vec3 dx=dFdx(p),dy=dFdy(p),r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);return normalize(abs(d)*n-sign(d)*h*(hd.x*r1+hd.y*r2));}",
    "float band(float x,float a,float b){float w=fwidth(x)*.7+1e-5;return smoothstep(a-w,a+w,x)*smoothstep(b+w,b-w,x);}",
    // a rounded step or a stitched line in the cloth at x=0: how high, how wide; g is how x changes to the next pixel
    "void ridge(float x,vec2 g,float w,float h){float d=x/w;hd+=h*.564/w*exp(-d*d)*g;}float line(float x,float w,float px){w=max(w,px*.6);return exp(-x*x/(w*w))*min(1.,.0016/w*1.6);}",
    // the number: r the figures themselves, g with the border round them. Read everywhere, so no edge can show where it starts
    "vec2 digits(vec2 q,vec2 qx,vec2 qy,float k){vec2 c=vec2(.125,.25),u=clamp(q,.02,.98),e=step(abs(q-.5),vec2(.48));return textureGrad(uNum,(vec2(mod(k,8.),floor(k/8.)+1.)+vec2(u.x,-u.y))*c,vec2(qx.x,-qx.y)*c,vec2(qy.x,-qy.y)*c).rg*e.x*e.y;}",
    // how far round something a place is, and how that changes to the next pixel; and the cloth there, from the charts (weave, below)
    "vec3 turn(vec2 q,vec2 dx,vec2 dy){float r=max(dot(q,q),1e-5);return vec3(atan(q.x,q.y),(q.y*dx.x-q.x*dx.y)/r,(q.y*dy.x-q.x*dy.y)/r);}",
    "vec3 folds(sampler2D t,vec3 an,vec3 y,vec4 r){float k=r.w*r.y;return textureGrad(t,vec2(an.x*.159155+.5,r.z+r.w*clamp((y.x-r.x)*r.y,.01,.99)),vec2(an.y*.159155,y.y*k),vec2(an.z*.159155,y.z*k)).rgb*2.-1.;}",
    "void tilt(vec3 f,vec3 an,vec3 y,float R,float k){hd+=k*1.05*(f.x*R*an.yz+f.y*y.yz);cav+=k*f.z;}",
    "const vec4 TORSO=vec4(.98,1.38889,0.,.4375),LEG=vec4(.40,1.36986,.4375,.3125),ARM=vec4(-.05,1.53846,.75,.25);",
    // grass and earth rubbed into cloth: a patch round c, as big as r, ragged, drawn out along the smear
    "float rub(vec2 p,vec2 c,vec2 r,vec4 g){float d=length((p-c)/r);return smoothstep(1.15,.35,d+(g.r-.5)*2.1+(g.a-.5)*.45);}vec3 stained(vec3 al,float w){return mix(al,al*vec3(.36,.44,.15)+vec3(.018,.024,.006),w);}",
    // blades of grass stand in front of his shoe, and of whatever of him lies on the ground
    "float blades(vec2 w){float s=(w.x+w.y)*46.,f=abs(fract(s)-.5)*2.;return .003+(.013+.017*h11(floor(s)*.37))*(1.-.72*f);}",
    // what a hard shell shows: dark ground, the stands, the sky, and the banks of lamps as thin bright rows
    "vec3 hall(vec3 r,float ro){float e=r.y,w=.02+ro*.35;vec3 g=vec3(.040,.046,.037)+uKeyC*vec3(.018,.024,.015)+uSnow*.10,c=mix(g,uSkyA*.55,smoothstep(-w,w,e));float st=smoothstep(-.02-w*.3,.05+w*.3,e)*smoothstep(.50+w,.42-w*.3,e);c=mix(c,vec3(.105,.078,.034)*(uKeyC*.55+.12)*(.75+.5*sin(e*46.)*(1.-smoothstep(.1,.35,ro))),st*.85);",
    " float az=atan(r.x,r.z),sf=smoothstep(.12,.30,ro),bk=mix(pow(smoothstep(.46+w*.3,.02,abs(fract(az*2.228+.12)-.5)),mix(2.2,1.,sf)),.55,smoothstep(.25,.50,ro)),u=.009+w*.44,e1=(e-.575)/u,e2=(e-.640)/u;return c+uKeyC*bk*(exp(-e1*e1)+.75*exp(-e2*e2))*mix(38.,8.,sf)*(1.-.92*uBlack)*smoothstep(.22-w,.22+w,abs(r.x))/(1.+ro*14.);}",      // on cloth the lamps run together into one soft sheen
    // the same four banks of lights as everything else; but what comes up from below has next to no color, as over real grass at night. Rain darkens the cloth and makes it shine, snow lies on the shoulders
    "vec3 sureM(vec3 p,vec3 n,vec3 v,vec3 al,float ro,float f0,float ao,float skin,float sheen){int m=int(vM+.5);bool soft=m<2||m==4||m==11||m==3||(m==2&&skin<.5);",
    " if(uRain>.01){float up=smoothstep(-.35,.65,n.y),wp=soft?.30+.70*smoothstep(.28,.74,vn(vB.xy*vec2(11.,8.)+vB.z*7.+vC1.a*23.)):1.;al*=soft?1.-(.20+.10*up+.10*wp)*uRain:1.-.08*uRain;ro=mix(ro,soft?.47:skin>.5?.30:.12,uRain*(soft?(.20+.65*up)*wp:skin>.5?.35+.45*up:.8));f0=mix(f0,soft?.046:.075,uRain*up*wp);sheen*=1.-.6*uRain;satin*=1.-.4*uRain;}",
    " if(uSnow>.01&&vB.y>1.30){float cv=smoothstep(.22,.88,n.y)*clamp(1.9*vn(vB.xz*13.+vC1.a*31.)*(.5+vn(vB.xz*37.+vB.y*11.))-.22,0.,1.)*mix(1.,smoothstep(.50,.95,n.y)*.60,step(1.72,vB.y)),gr=vn((vB.xz+vB.y*vec2(.72,-.66))*230.)*.55+vn((vB.xz+vB.y*vec2(-.61,.74))*88.)*.45,fr=smoothstep(.006,.0018,fwidth(vB.x)+fwidth(vB.z)),sn=mix(cv*.8,smoothstep(.76-.52*cv-.09,.76-.52*cv+.09,gr)*smoothstep(0.,.12,cv),fr)*uSnow*(1.-skin);al=mix(al,vec3(.76,.78,.82),sn);ro=mix(ro,.9,sn);f0*=1.-sn;skin*=1.-sn;}",
    " float s=shade(p,n),nv=max(dot(n,v),.001),a=ro*ro;vec3 c=vec3(0.);",
    " vec3 Ls[4];Ls[0]=uKey;Ls[1]=normalize(vec3(-uKey.x,uKey.y,uKey.z*.6));Ls[2]=normalize(vec3(-uKey.x*1.7,.50,.42));Ls[3]=normalize(vec3(uKey.x*1.5,.62,.80));vec3 Cs[4];Cs[0]=uKeyC*1.10;Cs[1]=uFillC*.62;Cs[2]=uRimC*.46;Cs[3]=uFillC*.40;",
    " bool dull=ro>.72&&satin<.01;float sk=0.,e3=1.-nv;e3*=e3*e3;for(int i=0;i<4;i++){float nl=dot(n,Ls[i]),d=max(nl,0.),vis=i==0?s*mix(1.,ao,.35):mix(1.,ao,.75);vec3 w=Cs[i]*vis;c+=w*al*(mix(vec3(d),max((vec3(nl)+vec3(.090,.050,.038))/vec3(1.090,1.050,1.038),0.),skin)+sheen*e3*(.082+.468*max(nl+.2,0.)));",
    "  if(d>0.&&(i==0||!dull)){vec3 hv=normalize(Ls[i]+v);float nh=max(dot(n,hv),0.),k=(ro+1.)*(ro+1.)*.125,g=1./((d*(1.-k)+k)*(nv*(1.-k)+k)*4.),u=1.-max(dot(hv,v),0.),u2=u*u,F=f0+(1.-f0)*u2*u2*u,h2=nh*nh,h4=h2*h2;c+=w*d*(min(ggx(nh,max(a,.012))*g*F,9.)+al*satin*h4*h4*h4*h2);}}",
    " vec3 gnd=vec3(.054,.060,.054)+uKeyC*vec3(.026,.029,.024)+uSnow*vec3(.09,.095,.105),amb=mix(gnd,uSkyA,smoothstep(-.9,.9,n.y));c+=al*amb*ao*1.12;vec3 r=reflect(-v,n);float Fr=f0+(max(1.-ro,f0)-f0)*e3*(1.-nv)*(1.-nv);c+=(dull?amb*1.2:hall(r,ro)*(1.-.45*skin))*Fr*mix(1.,ao,.85);",
    " vec3 q=uPt.xyz-p;float r2=dot(q,q);c+=al*uPtC*uPt.w*(.35+.65*max(dot(n,q*inversesqrt(r2+.01)),0.))/(1.+r2*.035);return c;}",
    "#define sure sureM",
    "void main(){if(uNear>.5&&vP.y<.032&&vP.y<blades(vec2(vP.x,vP.z+uMz)))discard;",
    " vec3 n=normalize(vN),v=normalize(uCam-vP),b=vB,al=vec3(.6);int m=int(vM+.5);bool bare=vC4.a>.5&&vC4.a<1.5;bx=dFdx(b);by=dFdy(b);float fv=dot(n,v);if(fv<.02)n=fv<0.&&m>8&&m<12?-n:normalize(n+v*(.02-fv));float s=b.x<0.?-1.:1.,ax=abs(b.x),seed=vC1.a,num=vC0.a,ro=.82,f0=.035,skin=0.,sheen=0.,h=0.,px=length(abs(bx)+abs(by)),dirt=vC8.a;",
    // T down the arm, Q out from it, Y up him: each with how it changes to the next pixel
    " vec3 T=vec3((ax-.235)*.6198-(b.y-1.535)*.7848,s*bx.x*.6198-bx.y*.7848,s*by.x*.6198-by.y*.7848),Q=vec3((ax-.235)*.7848+(b.y-1.535)*.6198,s*bx.x*.7848+bx.y*.6198,s*by.x*.7848+by.y*.6198),Y=vec3(b.y,bx.y,by.y);",
    " float t=T.x,hem=max(vC2.a,.426);if(m==4&&b.y>hem&&b.y<.66)m=1;else if(m==0&&b.y<1.107)m=1;else if(m==1&&b.y>1.107)m=0;",
    " float hair=1.-smoothstep(.0015,.0045,px),fine=1.-smoothstep(.004,.013,px),mid=1.-smoothstep(.016,.060,px);int gear=int(vC6.a+.5),arm=int(vC5.a+.5);arm=s<0.?arm&7:arm>>3;",
    " vec4 g=fine>0.||dirt>.01?texture(uGrit,vec2(b.x*1.3+b.z*.9+seed*7.,b.y*1.5+seed*3.)):vec4(.5,.5,0.,.5);",      // dirt, sweat and the unevenness of skin all come out of this
    " if(m==0){",                                         // jersey: tight over the pads, folds from each armpit to the other hip and rolls over the belt; the edge of the pads, the seams, a hem on the sleeve; stripes, and the number sewn on
    "  al=vC0.rgb;float slv=smoothstep(.242,.262,ax);vec2 sz=b.z<0.?vec2(.345,.305):vec2(-.305,.265),q=vec2(b.x,b.y-(b.z<0.?1.385:1.352))/sz+.5,qx=bx.xy/sz,qy=by.xy/sz,d=vec2(0.);bool sewn=ax<.215&&max(abs(q.x-.5),abs(q.y-.5))<.52;if(sewn)d=digits(q,qx,qy,num)*step(ax,.21);",
    "  al=mix(al,vC1.rgb,slv*max(band(t,.098,.118),band(t,.134,.154)));al=mix(al,vC1.rgb,smoothstep(1.612,1.616,b.y+.10*b.z)*smoothstep(.122,.116,length(vec2(b.x,b.z+.006))));al=mix(al,vE0.rgb,d.g);al=mix(al,vC1.rgb,d.r);",
    "  float ins=max(smoothstep(.0690,.0672,length(vec2(Q.x,b.z)))*step(.172,t)*slv,smoothstep(.0915,.0897,length(vec2(b.x,b.z+.006)))*step(1.60,b.y));float cap=smoothstep(.10,.20,ax)*smoothstep(1.50,1.585,b.y)*(1.-ins)*(1.-smoothstep(.06,.10,t));",
    "  if(mid>0.){vec3 an=turn(b.xz,bx.xz,by.xz),na=vec3(-an.x,-an.y,-an.z);float k=(1.-slv)*(1.-.40*d.g),lo=.42+.58*smoothstep(1.47,1.33,b.y);tilt(folds(uCloth,an,Y,TORSO),an,Y,.165,vE1.y*k*lo);tilt(folds(uCloth,na,Y,TORSO),na,Y,.165,vE1.x*k*lo);tilt(folds(uCloth2,an,Y,TORSO),an,Y,.165,vE1.z*k);",
    "   float pe=b.y-(b.z>0.?1.366+.9*max(0.,ax-.09)*max(0.,ax-.09):1.346+.45*ax*ax),on=smoothstep(.235,.180,ax)*mix(1.,.45,d.g);ridge(pe,Y.yz,.0085,.0068*on);cav-=on*.55*exp(-(pe+.013)*(pe+.013)*9000.);cav+=on*.30*exp(-(pe-.010)*(pe-.010)*9000.);",      // where the pads end, under the cloth
    "   if(slv>0.){vec3 a2=turn(vec2(b.z,Q.x),vec2(bx.z,Q.y),vec2(by.z,Q.z));tilt(folds(uCloth,a2,T,ARM),a2,T,.075,slv*1.15);}",
    "   float aa=abs(an.x),sm=(1.-slv)*step(b.y,1.47);al*=1.-fine*sm*.30*(line((aa-1.44-.35*(1.30-b.y))*.165,.0016,px)+line((aa-1.96)*.165,.0016,px))*(1.-d.g);ridge((aa-1.44-.35*(1.30-b.y))*.165,.165*(an.x<0.?-1.:1.)*an.yz,.004,.0012*sm*fine);}",      // a seam before and behind each side
    "  if(fine>0.){if(sewn)hd+=fine*.0026*vec2(digits(q+qx,qx,qy,num).g-d.g,digits(q+qy,qx,qy,num).g-d.g)*step(ax,.21);al*=1.-.38*fine*slv*(line(t-.1625,.0011,px)+line(t-.1715,.0011,px));ridge(.1665-t,-T.yz,.003,.0020*slv*fine);al*=1.-.30*fine*line(length(vec2(ax-.03,b.z+.004))-.150,.0014,px)*step(1.50,b.y)*(1.-slv);}",
    "  al*=1.+(cav<0.?mix(.30,.84,smoothstep(.022,.006,px)):.40)*clamp(cav,-.70,1.);al+=.0085*max(cav,0.)+.0035*cap;",      // light does not get down into a crease; on black cloth that is most of what shows
    "  float ang=atan(b.x,b.z);al*=1.-.12*hair*smoothstep(.36,.18,length(fract(vec2(ang*46.,b.y*210.))-.5))*(1.-d.g);sheen=.30;ro=mix(mix(.84,.58,cap),.78,d.g);f0=mix(.034,.042,cap);",
    "  if(dirt>.01){vec2 e=seed>.5?vec2(b.x,b.y):vec2(-b.x,b.y);float w=max(rub(e,vec2(.235,1.545),vec2(.090,.080),g),rub(vec2(b.x*sign(b.z),b.y),vec2(.09*sign(seed-.6),1.215),vec2(.110,.090),g)*.8);al=stained(al,w*dirt*.62);al=mix(al,vec3(.052,.046,.030),w*dirt*.30);}al*=1.-.97*ins;h=1.;}",
    " else if(m==1){",                                    // pants: satin, tight; the pads under them, creases where he bends, a stripe down the side, a belt, and what the grass has left on them
    "  al=vC2.rgb;float lx=ax-mix(.108,.055,smoothstep(.93,1.08,b.y)),kn=s<0.?vE1.w:vE0.a,hb=s<0.?vE2.x:vE2.y,up=smoothstep(.84,.90,b.y),st=band(b.z+.004,-.0175,.0175)*smoothstep(.025,.045,lx);al=mix(al,vC0.rgb,st);",
    "  float belt=band(b.y,1.080,1.114);if(mid>0.){vec3 an=turn(vec2(ax-.108,b.z+.002),vec2(s*bx.x,bx.z),vec2(s*by.x,by.z));tilt(folds(uCloth,an,Y,LEG),an,Y,.085,(1.-belt)*.80);tilt(folds(uCloth2,an,Y,LEG),an,Y,.085,(1.-belt)*mix(kn,hb,up));",
    "   float pd=flat2(vec2(ax+.10*(b.y-.80),b.y),vec2(.112,.812),vec2(.034,.066),.022),fr=smoothstep(.02,.05,b.z)*(1.-vE2.z);cav-=fr*(.38*exp(-pd*pd*12000.));float kd=length(vec2(ax-.113,(b.y-.560)*.82))-.052;cav-=fr*.30*exp(-kd*kd*14000.);",      // the outline of the thigh pad and of the knee pad
    "   cav-=.45*exp(-(ax-.004)*(ax-.004)*2600.)*smoothstep(.985,1.02,b.y)*step(b.z,0.);}",
    "  al*=1.+(cav<0.?.80:.12)*clamp(cav,-.75,1.);al=mix(al,vec3(.016),belt);float lp=belt*step(.5,1.-smoothstep(.007,.009,abs(abs(b.x)-.075)));al=mix(al,vC2.rgb*.8,lp);if(b.z>0.)al=mix(al,vec3(.55,.55,.56),belt*band(b.x,-.022,.022)*(1.-band(b.x,-.014,.014)*band(b.y,1.089,1.105)));",
    "  if(dirt>.01){vec2 e=vec2(b.x*sign(seed-.5),b.y);float w=max(max(rub(vec2(b.x*sign(seed-.35),b.y),vec2(.115,.565),vec2(.062,.075),g)*step(-.03,b.z),rub(vec2(-b.x*sign(seed-.35),b.y),vec2(.112,.575),vec2(.050,.050),g)*step(-.03,b.z)*.7),max(rub(e,vec2(.125,.770),vec2(.060,.120),g)*step(.0,b.z)*.8,rub(vec2(b.z*1.2,b.y),vec2(-.060,1.000),vec2(.115,.085),g)*step(.03,e.x)));al=stained(al,w*dirt*.72*(1.-belt));satin-=w*dirt*.14;}",
    "  al*=(1.-.07*hair*step(.5,fract(b.y*330.)))*mix(.08,1.,smoothstep(hem,hem+max(.0012,px*.8),b.y))*(1.-.38*fine*line(b.y-hem-.0125,.0011,px));al*=1.-.30*fine*(1.-st)*(line(b.z-.0135,.0010,px)+line(b.z+.0215,.0010,px))*step(.03,lx);sheen=.26;satin+=.26*(1.-belt);ro=mix(.58,.38,belt);f0=.04;h=1.;}",
    " else if(m==2){",                                    // arm: skin; on some a sleeve to the wrist, a band at the elbow or the wrist
    "  float el=smoothstep(.055,.0,length(vec2(t-.325,b.z+.034)));al=vC8.rgb*(.88+.24*g.r)*(.94+.12*g.g)*mix(vec3(1.),vec3(.88,.79,.75),el);skin=1.;ro=mix(.52,.36,smoothstep(.54,.68,g.r));f0=.030;float w=arm==3?smoothstep(.617,.614,t):arm==1?band(t,.553,.600):arm==2?band(t,.236,.268):arm==4?band(t,.250,.420):0.;",
    "  vec3 c2=arm==1?vec3(.62):arm==2?mix(vec3(.62),vC1.rgb,step(.5,fract(seed*5.))):mix(vC0.rgb*.9+.008,vC7.rgb,step(.55,fract(seed*3.7)));if(dirt>.01)al=mix(al,al*vec3(.52,.50,.36)+.006,(1.-w)*dirt*.6*smoothstep(.40,.75,g.g*.5+g.a*.6)*step(.0,s*(seed-.5))*smoothstep(.20,.33,t));al=mix(al,c2,w);skin=1.-w;ro=mix(ro,arm>2?.60:.9,w);sheen=.35*w;",
    "  if(w>0.&&mid>0.){vec3 a2=turn(vec2(b.z,Q.x),vec2(bx.z,Q.y),vec2(by.z,Q.z));if(arm>2)tilt(folds(uCloth2,a2,T,ARM),a2,T,.045,w);al*=1.+.4*min(cav,0.);h=1.;}}",
    " else if(m==3){float u=t-.63,pm=smoothstep(.002,-.004,Q.x+.44*max(0.,u-.10)+.004);if(vC7.a>.5){al=mix(vC7.rgb,mix(vC7.rgb*.6+.22,vC1.rgb*.6,step(.7,fract(seed*9.1))),pm);al=mix(al,vC1.rgb,(1.-pm)*max(band(u,.040,.050),band(u,.058,.064))*step(.4,seed));al=mix(al,vC0.rgb*.7+.02,band(u,-.030,-.004));al*=1.-.35*fine*band(u,-.0045,-.0015);ro=mix(.62,.40,pm);f0=.045;sheen=.2;}",      // glove: matte on the back, a shiny palm, a strap; or his own hand
    "  else{al=mix(vC8.rgb,vC8.rgb*1.15+vec3(.03,.014,.010),pm*.6)*(1.-.12*smoothstep(.012,.004,abs(u-.100))*(1.-pm))*(.92+.16*g.g);skin=1.;ro=.44;}}",
    " else if(m==4){",                                    // leg: skin above, the sock below, high or low; and on some white tape round the ankle
    "  float top=vC3.a,k=smoothstep(top-.002,top+.002,b.y),two=step(.45,fract(seed*6.1))*step(top,.9)*(1.-k),kc=smoothstep(.062,.02,length(vec2(ax-.113,b.y-.556)))*smoothstep(0.,.03,b.z);al=mix(vC3.rgb,vC8.rgb*(.88+.24*g.r)*(.94+.12*g.g)*mix(vec3(1.),vec3(.88,.79,.75),kc),k);skin=k;ro=mix(.88,mix(.47,.34,smoothstep(.54,.68,g.r)),k);f0=.038;sheen=.35*(1.-k);",
    "  al=mix(al,vC1.rgb,two*max(band(b.y,top-.046,top-.032),band(b.y,top-.074,top-.060)));float tp=(gear&1)>0?band(b.y+.012*b.x*s,.092,.164):0.;al=mix(al,vec3(.60,.60,.585)*(1.-.20*fine*step(.86,fract((b.y+b.x*.4*s)*62.)))*(.80+.30*g.r),tp);skin*=1.-tp;ro=mix(ro,.8,tp);",
    "  float a1=atan(ax-.12,b.z),w=(1.-k)*(1.-tp)*smoothstep(.27,.10,b.y);hd+=w*.0024*74.*cos(b.y*74.+1.7*sin(a1+seed*6.)+2.*sin(a1*2.+seed*17.))*Y.yz;al*=1.-.13*hair*(1.-k)*step(.55,fract(a1*13.));al*=1.-(1.-k)*w*.22*(.5-.5*sin(b.y*74.+1.7*sin(a1+seed*6.)+2.*sin(a1*2.+seed*17.)-1.57));",
    "  if(dirt>.01)al=mix(al,al*vec3(.52,.50,.32)+vec3(.010,.011,.004),dirt*.7*clamp(max(rub(vec2(b.x*sign(seed-.35),b.y),vec2(.115,.548),vec2(.050,.055),g)*step(0.,b.z),smoothstep(.24,.08,b.y+(g.r-.5)*.20)*.8),0.,1.));h=1.;}",
    " else if(m==5||m==13){",                             // shoe: low cut; black, white or the team's color, a toe cap, a heel tab, a tongue, five bars of laces, a sole edge in another color; and what the grass has left on it
    "  float pk=fract(seed*7.3),cx=ax-.121-.03*max(0.,b.z),wh=step(pk,.27);vec3 ac=length(vC1.rgb)>1.?vC5.rgb:vC1.rgb,up=wh>.5?vec3(.52,.52,.515):pk<.80||ac.g>.3?vec3(.018,.018,.020):ac*.80,sl=wh>.5?mix(ac,vec3(.022),step(.55,fract(seed*4.4))):pk<.80?mix(vec3(.55),ac,step(.6,fract(seed*4.4))):ac.g>.3?ac*.9:vec3(.55);al=up;",
    "  float sd=abs(cx),toe=smoothstep(.118,.124,b.z+.35*(b.y-.04)),tab=smoothstep(-.058,-.063,b.z+.22*(b.y-.06));al=mix(al,mix(up*.55,vec3(.06),.3),toe*.8);al=mix(al,sl,tab*band(b.y,.058,.104)*.9);float wing=band(b.z*.55+b.y,.050,.066)*step(-.045,b.z)*step(b.z,.075)*step(.022,sd);al=mix(al,mix(sl,ac,.35),wing*fine*.85);",      // a slanting panel along the side
    "  float th=band(b.z,.012,.112)*smoothstep(.0215,.0190,sd)*step(.045,b.y),lz=fract((b.z-.018)*52.)-.5,lb=smoothstep(.17,.10,abs(lz+cx*9.*(fract((b.z-.018)*26.)<.5?1.:-1.)))*step(.018,b.z)*step(b.z,.110)*smoothstep(.0225,.0205,sd)*step(.045,b.y);al=mix(al,up*.40+.006,th);al=mix(al,wh>.5?vec3(.50):mix(vec3(.60),vec3(.05),step(.80,pk)),lb*fine);al=mix(al,vec3(.012),smoothstep(.0040,.0025,length(vec2(sd-.0245,abs(lz)*.019)))*step(.018,b.z)*step(b.z,.110)*fine);",
    "  float se=b.y-.0275-.05*max(0.,b.z-.17);al*=1.-.55*fine*line(se-.0015,.0018,px);al=mix(al,sl,smoothstep(.0012,-.0008,se));if(m==13)al=vec3(.050);ridge(se,Y.yz,.003,.002);",
    "  float gs=clamp(max(smoothstep(.10,.19,b.z)*.9,smoothstep(.055,.022,b.y)*.8)*(1.3*g.a+.7*g.r-.35),0.,1.)*(.35+.65*min(1.,dirt+.35));al=mix(al,al*vec3(.42,.46,.22)+vec3(.020,.027,.008),gs*.75);ro=mix(.42,.75,gs);f0=.045;h=1.;m=5;}",
    " else if(m==6){",                                    // face
    "  al=vC8.rgb*(.90+.20*g.r);skin=1.;ro=.40;vec2 e=vec2(ax-.034,b.y-1.840);al*=1.-.30*smoothstep(.030,.010,length(e*vec2(.8,1.2)))*step(.09,b.z);float ey=smoothstep(.0125,.0100,length(e*vec2(.72,1.55)))*step(.10,b.z);ey*=1.-smoothstep(.004,.010,px);al=mix(al,vec3(.30,.28,.27)*smoothstep(.0090,.0015,e.y),ey);al=mix(al,vec3(.02,.012,.01),ey*smoothstep(.0074,.0060,length(e)));al*=1.-.55*band(b.y+.18*(ax-.034),1.862,1.870)*step(.09,b.z)*smoothstep(.012,.018,ax)*smoothstep(.064,.056,ax);",
    "  float lip=band(b.y,1.758,1.778)*step(ax,.026)*step(.10,b.z);al=mix(al,al*vec3(.72,.42,.40),lip*.8);float bd=step(.45,fract(seed*3.7));al=mix(al,al*.36,bd*smoothstep(1.800,1.775,b.y+.30*max(0.,.06-b.z))*smoothstep(1.706,1.735,b.y)*smoothstep(.0,.05,b.z)*(.75+.25*vn(b.xy*160.))*(1.-lip));if(!bare)al*=mix(.80,.50,smoothstep(1.77,1.87,b.y))*step(1.70,b.y)+step(b.y,1.70);al=mix(al,vec3(.012),step(.5,fract(seed*8.9))*band(b.y,1.809,1.821)*band(ax,.020,.056)*step(.09,b.z));if(ey>.5)ro=.12;}",
    " else if(m==7&&bare){al=vC4.rgb*(.75+.5*g.g);ro=.80;sheen=.2;}",      // a cap, or hair
    " else if(m==7){float w1=1./max(px,.0011);",          // helmet: a hard gloss shell with two ridges, slots, a bumper over the brow, stripes, and padding inside
    "  float in1=smoothstep(.955,.925,min(length((b-vec3(0.,1.868,.024))/vec3(.136,.141,.166)),length((b-vec3(0.,1.798,.022))/vec3(.129,.110,.140))));al=vC4.rgb;al=mix(al,vC5.rgb,max(clamp(.5+(.0150-ax)*w1,0.,1.),clamp(.5+(.0040-abs(ax-.0254))*w1,0.,1.)*min(1.,.0080*w1))*step(b.z,.150)*step(1.76,b.y));",
    "  float rg=(ax-.0505)/.0095,g1=.0050*exp(-rg*rg)*smoothstep(.150,.110,b.z)*smoothstep(1.86,1.92,b.y+.25*max(0.,-b.z));hd+=(1.-in1)*g1*fine*-2.*rg/.0095*s*vec2(bx.x,by.x);h=1.;",      // every edge here is as wide as a pixel, so that nothing breaks up into dots far away or where edges are not smoothed
    "  float sl=clamp(.5+min(.006-abs(ax-.072),.022-abs(abs(b.z-.002)-.050))*w1,0.,1.)*(1.-smoothstep(.0045,.0080,px))*step(1.93,b.y),ear=length(vec2(b.y-1.812,(b.z-.004)*.8)),rim=1.742-.05*b.z+.030*smoothstep(-.02,-.12,b.z)+.6*pow(max(0.,.04-b.z),2.);sl=max(sl,clamp(.5+(.0138-ear)*w1,0.,1.)*step(.10,ax));",
    "  float o1=flat2(vec2(b.z,b.y+.40*b.x*b.x),vec2(.250,1.848),vec2(.128,.030),.028),o2=flat2(vec2(b.z,b.y),vec2(.280,1.745),vec2(.128,.080),.026),oh=max(.030-abs(o1-o2),0.),op=min(o1,o2)-oh*oh*8.333;",
    "  float bp=max(step(.150,b.z)*clamp(.5+min(.021-abs(b.y+.35*b.x*b.x-1.923),.062-ax)*w1,0.,1.),max(clamp(.5+(.0082-op)*w1,0.,1.),clamp(.5+(rim+.0095-b.y)*w1,0.,1.)));al=mix(al,vec3(.012),bp);al=mix(al,vec3(.003),sl);al=mix(al,mix(vec3(.022),vec3(.45),step(b.y,1.812)*step(.02,b.z)),in1);ro=mix(mix(.13,.5,bp),.9,max(in1,sl));f0=mix(.055,.02,max(in1,sl));",
    // what other men's helmets have left on it: half a dozen short streaks
    "  if(fine>0.&&in1<.5){float sc=0.;for(int i=0;i<6;i++){float j=float(i)+seed*37.,a=(h11(j)-.5)*5.2,y0=1.845+.13*h11(j+7.),l=.008+.017*h11(j+3.),d=h11(j+5.)*3.;vec2 r=vec2(atan(b.x,b.z)-a,b.y-y0);r.x-=r.x>3.1416?6.2832:r.x<-3.1416?-6.2832:0.;r.x*=.15;r=vec2(r.x*cos(d)+r.y*sin(d),r.y*cos(d)-r.x*sin(d));sc=max(sc,smoothstep(1.,.3,abs(r.x)/l)*smoothstep(1.6,.5,abs(r.y)/.0016)*(.35+.65*h11(j+9.)));}sc*=fine*(1.-bp);al=mix(al,al.r>.2?vec3(.16,.09,.085):vec3(.30,.30,.29),sc*.70);ro=mix(ro,.55,sc);}}",
    " else if(m==8){float k=smoothstep(.0022,.0075,px);al=vC6.rgb;ro=mix(.26,.75,k);f0=mix(.065,.035,k);}",          // the bars; thin as they are, far away they must not glitter
    " else if(m==9){al=mix(vec3(.62),vC5.rgb,step(.55,fract(seed*5.7)));ro=.55;}else if(m==10){al=vec3(.004,.005,.008);ro=mix(.055,.30,smoothstep(.003,.010,px));f0=.075;}",      // the chin cup and its straps; the visor
    " else if(m==11){al=vec3(.70,.70,.69)*(1.-.35*dirt*smoothstep(.45,.7,g.r));ro=.95;sheen=.5;float u=(b.x-.055)*90.+3.*b.y;hd+=.0035*vec2(cos(u))*vec2(bx.x,by.x)*90.;h=1.;}",      // the towel
    " if(uRain>.01&&m<6&&m!=3){vec4 g2=texture(uGrit,vec2(b.x*3.1+b.z*2.3+seed*5.,b.y*3.3+seed*2.));float low=smoothstep(.52,.0,b.y),md=smoothstep(.40,.62,low*.62+(g.r-.5)*.55+(g2.g-.5)*.60),sp=g2.b*smoothstep(1.15,.30,b.y)*smoothstep(.34,.66,g.r+(b.z<0.?.12:-.10));md=uRain*clamp(max(md*.80,sp*.75),0.,1.);al=mix(al,vec3(.062,.042,.025)*(.6+.8*g.g),md);skin*=1.-md;ro=mix(ro,.62,md);}",      // in the rain, mud in splashes up to the knee, thickest on the shoes, and drops of it above, most behind
    " if(m==5){al*=mix(.13,1.,smoothstep(.024,.040,b.y));}",      // under the sole there is no light
    " if(h!=0.&&mid>.01)n=bump(n,vP,h*1.32*mid);",
    " vec3 c=sure(vP,n,v,al,ro,f0,vA,skin,sheen);if(uSnow>.01)c=mix(c,(uSkyA+uKeyC*.8)*.85,uSnow*smoothstep(.70,.95,normalize(vN).y)*.40);",
    " if(uSink>0.){float pq=(ax-.235)*.7848+(b.y-1.535)*.6198,q=1.;if(!bare&&m!=7&&m!=8)q=mix(1.,.42,smoothstep(1.60,1.715,b.y)*smoothstep(.155,.100,length(b.xz)));else if(m==7&&!bare)q=mix(.62,1.,smoothstep(1.72,1.80,b.y));",
    "  if(m==1)q*=mix(.50,1.,smoothstep(.010,.085,ax)*.7+.3*smoothstep(1.02,.60,b.y));if((m==2||(m==0&&ax>.25))&&t<.36)q*=mix(.58,1.,smoothstep(-.062,.030,pq));if(m==0&&ax<.26)q*=1.-.42*smoothstep(.12,.19,ax)*smoothstep(1.14,1.32,b.y)*smoothstep(1.52,1.42,b.y);c*=q;}",
    " if(uSink>0.)c*=mix(.52,1.,smoothstep(.12,.62,vA))*mix(.48+.30*max(n.y,0.),1.,smoothstep(.0,.26,vP.y));",      // under the helmet, in the armpits, between the thighs, and low down in the grass
    " if(m==5&&uSink>0.&&vP.y<.06){float bl=.010+.040*vn(vec2(b.z*88.+b.x*31.,seed*9.+s));c=mix(c,(uSkyA+uKeyC*.35)*mix(vec3(.010,.022,.004),vec3(.22),uSnow),smoothstep(bl+px*.7,bl-px*.7,vP.y)*smoothstep(.030,.010,px)*.9);}",      // the blades stand in front of the sole
    " c*=mix(1.,.90+.10*vA,1.);o=vec4(fog(c,vP),uFogD>0.?0.:1.);}"      // the last number tells the lens how far off a thing is, to blur it by; 0 keeps him sharp, as a fast shutter does
  ].join("\n");

  // Someone in the stands, drawn once and used thousands of times: how bright the shirt, the skin and the hair are, so every seat can be dressed its own way.
  var FAN_F = HEAD + ["in vec3 vP,vN,vB;in float vA;flat in float vM;flat in vec4 vC0,vC1,vC2,vC3,vC4,vC5,vC6,vC7,vC8;out vec4 o;",
    "float hz(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hz(i),hz(i+vec2(1,0)),f.x),mix(hz(i+vec2(0,1)),hz(i+vec2(1,1)),f.x),f.y);}",
    "void main(){int m=int(vM+.5);if(m>7)discard;vec3 n=normalize(vN);float sd=vC1.a;if(m==0||m==2)n=normalize(n+(vn(vB.xy*vec2(13.,17.)+sd*40.)-.5)*.75);",
    " float l=.20+.62*max(dot(n,normalize(vec3(-.35,.72,-.60))),0.)+.26*max(dot(n,normalize(vec3(.75,.45,-.45))),0.)+.10*(n.y*.5+.5);l*=.45+.55*vA;",
    " vec3 c=vec3(0.);if(m==0||(m==2&&sd<.72))c.r=l;else if(m==2||m==3||m==6)c.g=l;else if(m==7)c.b=l;",
    " if(m==6){vec2 e=vec2(abs(vB.x)-.034,vB.y-1.840);c.g*=1.-.8*smoothstep(.020,.010,length(e*vec2(.8,1.4)));c.g*=1.-.45*smoothstep(.030,.024,abs(vB.x))*smoothstep(.012,.006,abs(vB.y-1.768));}",
    " o=vec4(c,1.);}"].join("\n");

  // The shade on the grass. Every part of a thing and every limb of a man is laid flat on the ground along the ray from each bank of lights near him, as a soft
  // shape worked out exactly: sharp where it touches, softer the higher the part that throws it, and none of it made of squares. All of them go into two pictures
  // half as fine as the screen, which is enough for anything so soft, and the grass then reads them (dim, below). First picture: r g b, how much of three banks across the field is hidden; a, how closed in the
  // ground is. Second: r g, two banks behind the camera; b, the dark line where something touches.
  // uBanks: the camera's own z, wound back every six banks; where the stadium ends; how far a bank reaches; how many shades each part has. A picture of a part
  // is worked out in the plane that faces the bank, where the lamp's blur is the same all round, and stretched onto the ground afterwards.
  var CAST_V = [
    "uniform mat4 uVP;uniform vec4 uBanks;uniform vec3 uEye;out vec2 q;flat out vec4 f0,f1,f2,f3;",
    "vec2 e0,eu;float ek,soft;",
    "vec2 flat2(vec3 v){vec2 g=v.xz+e0*v.y;return g-eu*dot(g,eu)*(1.-1./ek);}",       // something at or from a point, as the bank sees it
    // slot n of the shades around P: gives the channel it goes to (0 to 2 across the field, 3 and 4 behind the camera, 5 straight down), or -1 for none
    "int bank(int n,vec3 P){int N=int(uBanks.w);e0=vec2(0.);eu=vec2(1.,0.);ek=1.;soft=0.;if(n==N-1)return 5;float zz=P.z+uBanks.x,u=(zz-22.)/44.,k;bool back=n>2;if(back)k=floor(zz/44.)+float(n-3);else k=uBanks.z>50.?floor(u+.5)+float(n-1):floor(u)+float(n);",
    " float zk=(back?44.*k:22.+44.*k)-uBanks.x;if(abs(zk-P.z)>(back?43.5:uBanks.z-.5))return -1;bool town=zk>uBanks.y;vec3 d=vec3((town?33.6:72.)*(back?1.:-1.),town?26.:54.,zk)-P;d.y=max(d.y,9.);e0=-d.xz/d.y;float l=length(e0);eu=e0/max(l,1e-4);ek=sqrt(1.+l*l);soft=town?.13:.10;return back?3+int(mod(k,2.)):int(mod(k,3.));}",
    "void lay(vec2 mid,vec2 u,float a,float b){vec2 c=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:-1.,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5?1.:-1.);q=u*c.x*a+vec2(-u.y,u.x)*c.y*b;vec2 g=mid+q;g+=eu*dot(g,eu)*(ek-1.);gl_Position=uVP*vec4(g.x,0.,g.y,1.);}",
    "const vec4 NO=vec4(2.,2.,2.,1.);"
  ].join("\n");
  // one part, as put() keeps it. uKind: 0 a box, 1 a rod or a drum, 2 something round, 3 a ring, 4 a tire, 5 spokes
  var CASTPART_V = HEAD + CAST_V + [
    "layout(location=3) in vec4 i0;layout(location=4) in vec4 i1;layout(location=5) in vec4 i2;layout(location=6) in vec4 iC;uniform vec3 uMid,uHalf;uniform int uKind;",
    "void main(){gl_Position=NO;q=vec2(0.);f0=f1=f2=f3=vec4(0.);if(uKind==7){if(gl_InstanceID%int(uBanks.w)!=int(uBanks.w)-1)return;e0=vec2(0.);eu=vec2(1.,0.);ek=1.;vec2 a=vec2(i0.x,i2.x),b=vec2(i0.z,i2.z);f0=vec4(a/dot(a,a),b/dot(b,b));f1.x=iC.r;f3=vec4(5.,0.,0.,6.);lay(vec2(i0.w,i2.w),normalize(a),length(a)*1.5,length(b)*1.5);return;}",      // 7: nothing that stands there, only the soft dark patch below it; iC.r says how dark
    " vec3 A=i0.xyz*uHalf.x,B=i1.xyz*uHalf.y,C=i2.xyz*uHalf.z,P=vec3(i0.w,i1.w,i2.w)+i0.xyz*uMid.x+i1.xyz*uMid.y+i2.xyz*uMid.z;",
    " float far=length(P-uEye),big=max(length(A),max(length(B),length(C)));if((iC.a>3.5&&iC.a<4.5)||abs(P.x)>31.4||big<far*.0011||P.z>175.)return;",
    " int ch=bank(gl_InstanceID%int(uBanks.w),P);if(ch<0)return;float hy=abs(A.y)+abs(B.y)+abs(C.y);if(uKind>1)hy=length(vec3(A.y,B.y,C.y));if(ch==5&&P.y-hy>(big>.5?2.2:.6))return;",
    " vec2 m=flat2(P),a=flat2(A),b=flat2(B),c=flat2(C),u;float w=(soft*(P.y+hy)+.04)*.62+far*.003,la=dot(a,a),lb=dot(b,b),lc=dot(c,c);if(ch==5)w=big>.5&&P.y-hy>.15?1.3*(P.y-hy)+.3:.42;f3=vec4(float(ch),P.y,hy,float(uKind));",
    " u=la>lb&&la>lc?a:lb>lc?b:c;u=length(u)>1e-4?normalize(u):vec2(1.,0.);vec2 v=vec2(-u.y,u.x);vec2 up=ch==5?vec2(0.):eu/max(length(e0),1e-3)*ek;",
    " if(uKind==0){vec2 na=la>1e-6?vec2(-a.y,a.x)/sqrt(la):v,nb=lb>1e-6?vec2(-b.y,b.x)/sqrt(lb):v,nc=lc>1e-6?vec2(-c.y,c.x)/sqrt(lc):v;f0=vec4(na,nb);f1=vec4(nc,up);f2=vec4(abs(dot(a,na))+abs(dot(b,na))+abs(dot(c,na)),abs(dot(a,nb))+abs(dot(b,nb))+abs(dot(c,nb)),abs(dot(a,nc))+abs(dot(b,nc))+abs(dot(c,nc)),soft);lay(m,u,abs(dot(a,u))+abs(dot(b,u))+abs(dot(c,u))+w,abs(dot(a,v))+abs(dot(b,v))+abs(dot(c,v))+w);}",
    " else if(uKind==1){float r=.5*(length(A)+length(C));f0=vec4(b,r,r);f1=vec4(P.y-B.y,P.y+B.y,soft,0.);u=lb>1e-6?b/sqrt(lb):vec2(1.,0.);lay(m,u,sqrt(lb)+r+w,r+w);}",
    " else if(uKind==2||uKind==6){vec3 S=vec3(a.x*a.x+b.x*b.x+c.x*c.x,a.y*a.y+b.y*b.y+c.y*c.y,a.x*a.y+b.x*b.y+c.x*c.y);float up9=max(P.y-.3,0.);if(uKind==6&&ch<5){float g=.05*up9;S.xy+=vec2(g*g+2.*g*sqrt(sqrt(max(S.x*S.y-S.z*S.z,1e-6))));w=.05+.11*up9+far*.003;}float D=max(S.x*S.y-S.z*S.z,1e-7);f0=vec4(S.y/D,S.x/D,-S.z/D,soft);f1=vec4(up,sqrt(sqrt(D)),0.);f2=vec4(iC.a>9.5&&iC.a<10.5?.72:1.,uKind==6?.03+min(.11*up9,1.4*sqrt(sqrt(D))):0.,0.,0.);f3.w=2.;lay(m,vec2(1.,0.),sqrt(S.x)+w,sqrt(S.y)+w);}",
    " else{vec3 X=uKind==3&&uHalf.y<.5?A:B,Z=C;vec2 x=flat2(X),z=flat2(Z);vec3 T=uKind==3&&uHalf.y<.5?B:A;float tube=uKind==4?length(X)*.20+.5*length(flat2(T)):length(X)*.035;if(uKind==3&&uHalf.y<.5&&uHalf.x>1.04)tube=length(X)*.08;float D=x.x*z.y-x.y*z.x;",
    "  if(ch==5&&uKind==4){float R=length(X),h=max(P.y-R,0.);vec2 u=abs(X.y)>abs(Z.y)?Z.xz:X.xz;u=normalize(u+vec2(1e-5,0.));f0=vec4(u/(R*.95+.2*h),vec2(-u.y,u.x)/(.55+.2*h));f1=vec4(.62*max(1.-h/2.4,0.),0.,0.,0.);f3.w=6.;lay(P.xz,u,(R*.95+.2*h)*1.5,(.55+.2*h)*1.5);return;}if(ch==5&&abs(X.y)+abs(Z.y)>.3*length(X)){vec3 H=abs(X.y)>abs(Z.y)?Z:X;b=H.xz*.5;f0=vec4(b,length(X)*.03+.5*length(T.xz)*(uKind==4?1.:.1),length(X));f1=vec4(P.y,P.y,0.,1.);f3.w=1.;lay(P.xz,normalize(b+vec2(1e-5,0.)),length(b)+w,f0.z+w);}",      // a wheel seen from above is a line, near the ground only in the middle
    "  else{if(abs(D)<1e-5)return;f0=vec4(z.y,-z.x,-x.y,x.x)/D;f1=vec4(X.y,Z.y,tube,soft);f2=vec4(uKind==4?.80:uKind==3?1./uHalf.x:1.,0.,0.,0.);lay(m,vec2(1.,0.),length(vec2(x.x,z.x))+tube+w,length(vec2(x.y,z.y))+tube+w);}}}"
  ].join("\n");
  // One man: seventeen rounded limbs hung on his bones. Bone, where it starts and ends in the body as it was made, how thick at each end
  var LIMBS = [[2, 0, 1.878, 0.030, 0.142, 0, 1.838, 0.046, 0.138], [1, -0.235, 1.565, 0, 0.080, 0.235, 1.565, 0, 0.080], [0, -0.062, 1.060, 0, 0.116, 0.062, 1.060, 0, 0.116]];
  [-1, 1].forEach(function (s) {
    var b = s < 0 ? 3 : 9; LIMBS.push([1, 0.076 * s, 1.500, 0, 0.128, 0.066 * s, 1.180, 0.008, 0.112], [b + 3, 0.098 * s, 0.990, 0, 0.096, 0.113 * s, 0.560, 0, 0.060], [b + 4, 0.113 * s, 0.560, -0.006, 0.058, 0.120 * s, 0.100, -0.004, 0.036], [b + 5, 0.120 * s, 0.050, -0.045, 0.043, 0.125 * s, 0.040, 0.185, 0.040],
      [b, 0.235 * s, 1.535, 0, 0.078, 0.433 * s, 1.284, 0, 0.046], [b + 1, 0.433 * s, 1.284, 0, 0.047, 0.626 * s, 1.040, 0, 0.032], [b + 2, 0.626 * s, 1.040, 0, 0.034, 0.700 * s, 0.945, 0.004, 0.034]);
  });
  var CASTMAN_V = HEAD + CAST_V + "uniform highp sampler2D uMen;uniform int uLimbs;const vec4 LA[17]=vec4[17](" + LIMBS.map(function (q) { return "vec4(" + q.slice(1, 5).map(function (v) { return v.toFixed(4); }) + ")"; }) + "),LB[17]=vec4[17](" + LIMBS.map(function (q) { return "vec4(" + q.slice(5, 9).map(function (v) { return v.toFixed(4); }) + ")"; }) + ");const int LK[17]=int[17](" + LIMBS.map(function (q) { return q[0]; }) + ");" +
    "vec3 at(int b,int r,vec3 p){vec4 h=vec4(p,1.);return vec3(dot(texelFetch(uMen,ivec2(b*3,r),0),h),dot(texelFetch(uMen,ivec2(b*3+1,r),0),h),dot(texelFetch(uMen,ivec2(b*3+2,r),0),h));}" +
    // the last one is no limb but the soft patch straight below him, where he hides the sky and the stands: small and dark while he stands, wide and faint as he goes up, gone at five yards
    "void main(){gl_Position=NO;q=vec2(0.);f0=f1=f2=f3=vec4(0.);int N=int(uBanks.w),n=gl_InstanceID/N,k=n%uLimbs,r=n/uLimbs;if(k==uLimbs-1){if(gl_InstanceID%N!=N-1)return;vec3 L=at(8,r,vec3(-.12,.05,.05)),R=at(14,r,vec3(.12,.05,.05)),H=at(0,r,vec3(0.,1.06,0.));float h=max(min(min(L.y,R.y),H.y)-.07,0.),s=mix(.32,.50,smoothstep(0.,1.2,h))*max(1.-h/5.5,0.)*(1.+.10*h);if(s<.01||H.z>120.)return;" +
    "e0=vec2(0.);eu=vec2(1.,0.);ek=1.;soft=0.;vec2 d=(L.xz-R.xz)*.5;float l=length(d);vec2 u=l>1e-3?d/l:vec2(1.,0.);float a=l+.52+.10*h,b=.50+.10*h;f0=vec4(u/a,vec2(-u.y,u.x)/b);f1=vec4(s,0.,0.,0.);f3=vec4(5.,0.,0.,6.);lay((L.xz+R.xz)*.35+H.xz*.30,u,a*1.5,b*1.5);return;}" +
    "int b=LK[k]*3;vec4 a0=texelFetch(uMen,ivec2(b,r),0),a1=texelFetch(uMen,ivec2(b+1,r),0),a2=texelFetch(uMen,ivec2(b+2,r),0),p=vec4(LA[k].xyz,1.),s=vec4(LB[k].xyz,1.);" +
    "vec3 A=vec3(dot(a0,p),dot(a1,p),dot(a2,p)),B=vec3(dot(a0,s),dot(a1,s),dot(a2,s)),P=(A+B)*.5;float big=length(vec3(a0.x,a1.x,a2.x)),ra=LA[k].w*big,rb=LB[k].w*big,far=length(P-uEye);if(max(ra,rb)<far*.0009||P.z>175.)return;int ch=bank(gl_InstanceID%N,P);if(ch<0||(ch==5&&min(A.y-ra,B.y-rb)>.6))return;" +
    "vec2 g=flat2(A),h=flat2(B),b2=(h-g)*.5;float l=length(b2),t=max(A.y,B.y),w=(soft*t+.04)*.62+far*.003;if(ch==5)w=.42;f0=vec4(b2,ra,rb);f1=vec4(A.y,B.y,soft,0.);f3=vec4(float(ch),P.y,0.,1.);lay((g+h)*.5,l>1e-4?b2/l:vec2(1.,0.),l+max(ra,rb)+w,max(ra,rb)+w);}";
  // How much light is left at a point of the grass that is z down the field and at uv in the picture. Each bank takes away its own share of the light and no more.
  // uShare: is there any shade at all; what the banks across the field give together; the ones behind the camera; and how dark it gets close in under something
  var DIM = "uniform sampler2D uDk0,uDk1;uniform vec4 uBanks,uShare;float shaded(vec2 u,float z){vec4 a=texture(uDk0,u),b=texture(uDk1,u);if(a.r+a.g+a.b+a.a+b.r+b.g+b.b<.004)return 1.;z+=uBanks.x;" +
    "vec3 w=(mod(vec3(z-22.)-vec3(0.,44.,88.)+66.,132.)-66.)/uBanks.z;w=1.-max(1.-w*w,0.)*a.rgb*uShare.y;vec2 v=(mod(vec2(z)-vec2(0.,44.)+44.,88.)-44.)/44.;v=1.-(1.-v*v)*b.rg*uShare.z;float t=w.x*w.y*w.z*v.x*v.y*(1.-uShare.w*a.a);t=min(.5*(t+.31+sqrt((t-.31)*(t-.31)+.003)),1.);return t*(1.-.92*b.b);}";
  var CAST_F = HEAD + [
    "in vec2 q;flat in vec4 f0,f1,f2,f3;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;",
    "float sm(float x){x=clamp(x+.5,0.,1.);return x*x*(3.-2.*x);}",
    "float bar(float d,float r,float w){return sm((d+r)/w)-sm((d-r)/w);}",            // how much of a lamp that looks w wide is behind a bar 2r wide, d from its middle
    "float near(float d,float top){d=max(d,0.);return 1.-d/sqrt(d*d+top*top+1e-5);}",  // how much of the sky on that side a wall so high takes away
    "void main(){int ch=int(f3.x+.5),k=int(f3.w+.5);float cov=0.,core=0.,occ=0.;const float G=.022;",
    " if(k==6){vec2 p=vec2(dot(q,f0.xy),dot(q,f0.zw));occ=f1.x*exp(-2.2*dot(p,p));}",
    " else if(k==1){vec2 b=f0.xy;float t=clamp(dot(q,b)/max(dot(b,b),1e-6)*.5+.5,0.,1.),h=mix(f1.x,f1.y,t),r=mix(f0.z,f0.w,t);if(f1.w>.5){float s=length(b)*(t*2.-1.);h=f1.x-sqrt(max(f0.w*f0.w-s*s,0.));r=f0.z;h+=r;}float d=length(q-b*(t*2.-1.)),fw=fwidth(d);",
    "  if(ch<5)cov=bar(d,r,f1.z*max(h,0.)+G+fw);else{if(f1.w<.5)h=mix(f1.x,f1.y,clamp(t-sign(f1.y-f1.x)*(r+.02)/max(2.*length(b),1e-3),0.,1.));float up=max(h-r,0.),out1=d-r;core=(1.-smoothstep(-.02,.05+fw,out1))*max(1.-up/.05,0.);float o1=max(out1,0.)/(.15+.4*up+.16*smoothstep(1.,1.8,f1.y-f1.x));occ=exp(-o1*o1)*.50*max(1.-up/.6,0.)*min(1.,.45+7.*r);}}",
    " else if(k==0){vec3 d=vec3(dot(q,f0.xy),dot(q,f0.zw),dot(q,f1.xy)),r=f2.xyz;if(ch<5){float h=max(f3.y+clamp(dot(q,f1.zw),-f3.z,f3.z),0.),w=f2.w*h+G;vec3 ww=w+fwidth(d);cov=min(bar(d.x,r.x,ww.x),min(bar(d.y,r.y,ww.y),bar(d.z,r.z,ww.z)));}",
    "  else{vec3 e=abs(d)-r;float D=max(e.x,max(e.y,e.z)),up=max(f3.y-f3.z,0.),R=min(r.x,min(r.y,r.z)),fw=fwidth(D);core=(1.-smoothstep(-.02,.05+fw,D))*max(1.-up/.15,0.);occ=max(min(R*R/(R*R+.30*up*up),mix(1.,.45,smoothstep(.05,.40,up)))*sm(-D/(2.2*up+.06+fw)),.5*near(D,f3.y+f3.z)*max(1.-up/.3,0.));}}",
    " else if(k==2){float n=sqrt(max(f0.x*q.x*q.x+f0.y*q.y*q.y+2.*f0.z*q.x*q.y,1e-8)),l=length(q),R=l/n,d=l-R;if(ch<5){float h=max(f3.y+clamp(dot(q,f1.xy),-f3.z,f3.z)*.7,0.),w=f0.w*h+G+fwidth(d);cov=(1.-sm(d/w))*min(1.,2.1*f1.z/w)*f2.x/(1.+h*h*.043*step(f1.z,.7));if(f2.y>0.){cov=(1.-sm(d/(f2.y+fwidth(d))))/(1.+f3.y*f3.y*.0085);if(ch>2)occ=cov*.46;}}",
    "  else{float gap=max(f3.y-f3.z*sqrt(max(1.-n*n,0.)),0.);core=max(1.-gap/.13,0.)*step(n,1.);float y=max(f3.y,.05);occ=min(y*f1.z*f1.z/pow(l*l+y*y,1.5),1.)*.9;if(f3.z<.06*f1.z)occ=min(f1.z*f1.z/(f1.z*f1.z+y*y)*f2.x,mix(1.,.45,smoothstep(.05,.40,y)))*sm(-d/(2.2*y+.06));}}",
    " else{vec2 g=vec2(f0.x*q.x+f0.y*q.y,f0.z*q.x+f0.w*q.y);float n=max(length(g),1e-4);vec2 s=vec2(f0.x*g.x+f0.z*g.y,f0.y*g.x+f0.w*g.y)/n;float one=1./max(length(s),1e-4),h=max(f3.y+(f1.x*g.x+f1.y*g.y)/n*min(n,1.),0.),d=(n-f2.x)*one,w=f1.w*h+G+fwidth(d);",
    "  if(ch<5){cov=k==4?1.-sm((d-f1.z)/w):bar(d,f1.z,w);if(k==5){float a=atan(g.x,g.y)*1.9098593,da=(a-floor(a+.5))/1.9098593;cov=max(bar(n*sin(da)*one,.022*one,w)*step(n,1.),bar(n*one,.13*one,w));}}else if(k<5){float up=max(h-f1.z,0.);core=(1.-smoothstep(-.02,.05,abs(d)-f1.z))*max(1.-up/.15,0.);occ=near(abs(d)-f1.z,h+f1.z)*.4*max(1.-up/.5,0.);}}",
    " o0=vec4(ch==0?cov:0.,ch==1?cov:0.,ch==2?cov:0.,occ);o1=vec4(ch==3?cov:0.,ch==4?cov:0.,core,0.);}"
  ].join("\n");

  // The team along its own sideline: pictures of men (see bench), each turned to the camera, standing on a small soft shadow.
  // i0: where, and how tall. i1: which man, which two of his pictures, how much of the second. i2: how far he sways, 1 for a shadow, how bright
  var BENCH_V = HEAD + "layout(location=1) in vec4 i0;layout(location=2) in vec4 i1;layout(location=3) in vec4 i2;uniform mat4 uVP;uniform vec3 uCam,uRt;out vec2 q;flat out vec4 vA;flat out vec2 vK;out float vD;" +
    "void main(){q=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:0.,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5?1.:0.);vec3 p=i0.xyz;if(i2.y>.5)p+=vec3((q.x*2.-1.)*i0.w*.62,0.,(q.y*2.-1.)*i0.w);else{float c=cos(i2.x),s=sin(i2.x);vec2 w=vec2((q.x-.5)*2.08,q.y*3.12-.06)*i0.w;p+=uRt*(w.x*c-w.y*s)+vec3(0.,w.x*s+w.y*c,0.);}vA=i1;vK=i2.yz;vD=length(p-uCam);gl_Position=uVP*vec4(p,1.);}";
  var BENCH_F = HEAD + "in vec2 q;flat in vec4 vA;flat in vec2 vK;in float vD;out vec4 o;uniform sampler2D uBench;uniform vec3 uFog,uTint;uniform float uFogD;" +
    "void main(){float f=1.-exp(-vD*uFogD);f=f*f*.9+f*.1;if(vK.x>.5){float a=smoothstep(1.,.10,length(q*2.-1.))*vK.y*(1.-f);o=vec4(uFog*0.,a);return;}" +
    "vec2 u=clamp(q,vec2(.012,.008),vec2(.988,.992));vec4 t=texture(uBench,(vec2(vA.x,vA.y)+u)/vec2(16.,10.));if(vA.w>.001)t=mix(t,texture(uBench,(vec2(vA.x,vA.z)+u)/vec2(16.,10.)),vA.w);if(t.a<.02)discard;o=vec4(mix(t.rgb*uTint*vK.y,uFog*t.a,f),t.a);}";

  var DEPTH_V = HEAD + "layout(location=0) in vec3 aP;layout(location=3) in vec4 i0;layout(location=4) in vec4 i1;layout(location=5) in vec4 i2;uniform mat4 uVP;void main(){gl_Position=uVP*vec4(mat3(i0.xyz,i1.xyz,i2.xyz)*aP+vec3(i0.w,i1.w,i2.w),1.);}";
  var DEPTH_F = HEAD + "void main(){}";

  // ---- the crowd: a picture for each person, standing upright on the step where his seat is and turned to whoever looks, so that a head hides the chest behind it and the rows slide past one another
  // as the ball goes by. What people have on in the cold (h, t: dice; g: how many there are up for the game just here), on their heads, and their hair
  var WEAR = [
    "vec4 h4(vec2 p){ivec2 i=ivec2(floor(p));uvec4 v=uvec4(uint(i.x+20000),uint(i.y+900),uint(i.x*7+i.y*131+90000),uint(i.y*17+4000))*1664525u+1013904223u;v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;v^=v>>16u;v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;return vec4(v>>8u)/16777216.;}",
    "vec3 coatOf(float h,float t,float g){return h<.36-g*.3?vec3(.026,.024,.024)*(.6+1.5*t*t):h<.51?vec3(.074,.073,.076)*(.40+t):h<.64?vec3(.029,.033,.044)*(.6+t):h<.78?mix(vec3(.050,.048,.034),vec3(.125,.094,.062),t):h<.838+g*.20?vec3(.215,.140,.042)*(.36+.52*t):h<.915+g*.1?vec3(.25,.245,.24)*(.40+.60*t):h<.94?vec3(.100,.028,.026)*(.6+.6*t):h<.975?vec3(.056,.068,.088)*(.6+.8*t):vec3(.036,.046,.040)*(.6+t);}",
    "vec3 hatOf(float h,vec3 sh){return h<.46?vec3(.024,.023,.024):h<.55?vec3(.20,.128,.036):h<.70?vec3(.105,.104,.106):h<.79?vec3(.030,.038,.060):h<.86?vec3(.24,.225,.20):h<.90?vec3(.105,.028,.026):sh;}",
    "vec3 hairOn(float h,float her){return h<.36?vec3(.042,.026,.016):h<.60?vec3(.090,.054,.028):h<.60+.20*her+.08?vec3(.20,.130,.060):h<.90?vec3(.016,.013,.011):h<.93+.03*her?vec3(.115,.048,.022):her>.5?vec3(.115,.078,.044):vec3(.21,.205,.195);}",
    // what shows under an open coat, and what he has on his legs
    "vec3 underOf(float h,float t){return h<.44?vec3(.026,.025,.026)*(.6+t):h<.60?vec3(.090,.089,.090)*(.4+.8*t):h<.76?vec3(.034,.038,.048)*(.7+.7*t):h<.84?vec3(.170,.110,.034)*(.45+.55*t):h<.91?vec3(.200,.195,.182)*(.5+.6*t):h<.95?vec3(.090,.028,.026):vec3(.095,.074,.050)*(.6+.8*t);}",
    "vec3 fleshOf(float h){return h<.74?mix(vec3(.50,.285,.195),vec3(.36,.200,.130),h*1.35):h<.88?vec3(.20,.108,.066):vec3(.095,.052,.034);}"
  ].join("\n");
  // Which seats stay empty (x: how far along the stand, r: the row, h: this seat's own chance, y: how high it is, e: where the stand ends): nobody in the ways in, one seat in thirty is free, now and then a pair or
  // three of them. stairs: where the stairs on either side of x are, and how far they reach. If the stand itself says where its stairs, its walks and its ways in are (SEATS), that goes
  var ROOM = typeof SEATS === "string" ? SEATS + "\nbool nobody(float hi,float x,float r,float h,float y,float e){sT=hi;return gone(x,r,h,y,e);}" +
    "\nvec3 stairs(float hi,float x,float e){sT=hi;float a=aisle(x,e).x,b=aisle(x+(a>x?-13.4:13.4),e).x;return vec3(min(a,b),max(a,b),.74);}bool level(float hi,float r){float b=(r+.5)*.95-mix(8.55,5.55,hi);return b>0.&&b<1.9;}" :
    "\nbool nobody(float hi,float x,float r,float h,float y,float e){return h>.968||h21(vec2(floor(x*.75+r*.37),r+hi*50.))>.985||(hi<.5&&abs(r-12.5)<3.2&&abs(fract(x/30.+.5)-.5)*30.<2.);}" +
    "\nvec3 stairs(float hi,float x,float e){float a=floor(x/15.)*15.;return vec3(a,a+15.,.66);}bool level(float hi,float r){return false;}";
  // uBlock: which stand (-1 left, 1 right), its lower or upper deck (0, 1), the first seat, how many seats in a row. The last row is drawn first, so nothing needs sorting. uMood: how many are up, whose turn it is, the
  // cheer itself; uSince: how long ago it began; uWatch: the ball. The pictures (crowded()): 24 across, four rows who sit and two who stand, each person twice, side by side, doing something else; then 18 across, two rows on their
  // feet with their arms up. In every row the first face us and the rest turn farther and farther to our right
  var PITCH = 0.58, SEAT_V = HEAD + LIGHT + WEAR + ROOM + [
    "uniform mat4 uVP;uniform vec4 uBlock;uniform vec3 uMood,uWatch;uniform float uZ,uEnd,uSince;out vec3 vU;flat out vec4 vK,vF,vG;flat out vec3 cA,cB,cC,cD,cF,cS;",
    "void main(){gl_Position=vec4(2.,2.,2.,1.);vU=vec3(0.);vK=vF=vG=vec4(0.);cA=cB=cC=cD=cF=cS=vec3(0.);float sd=uBlock.x,hi=uBlock.y,n=uBlock.w,rows=hi<.5?27.:31.,id=float(gl_InstanceID),r=rows-1.-floor(id/n),c=uBlock.z+(sd<0.?n-1.-mod(id,n):mod(id,n)),x=(c+.5)*.58;",
    " vec2 A=hi<.5?vec2(31.,1.35):vec2(50.,19.6),S=hi<.5?vec2(.8073,.5009):vec2(.7692,.5577),me=vec2(c+(sd<0.?0.:199.),r+hi*61.);vec4 R=h4(me);float fy=A.y+S.y*(r+.5),e1=sd<0.?uEnd:1e9;",
    // the seats run from stair to stair: the first begins a hand's breadth from the steps, the last ends at the next ones, or at the wall where the stand ends. What is left over is somebody on the stairs, one step in twelve
    " vec3 st=stairs(hi,x,e1);float s0=max(st.x+st.z+.27,sd<0.?-1e9:-uEnd-6.2),s1=min(st.y-st.z-.27,e1-.80),m=max(1.,floor((s1-s0)/.58+.5)),j=floor((x-s0)/.58+.5),out1=0.;bool walk=false;",
    " if(j<0.||j>m||s1-s0<.5){if(j!=-1.||R.x>.075||r<1.||st.x>e1-.5||s0>st.x+st.z+.5)return;walk=true;x=st.x+(R.y-.5)*.62;}else{x=s0+j*(s1-s0)/m;bool in1=hi<.5&&abs(r-12.5)<3.2;if(nobody(hi,x,r,R.x,fy,e1)){if(!(in1&&r<10.5&&R.x<.24&&abs(fract(x/30.+.5)-.5)*30.<1.4))return;walk=true;}else walk=level(hi,r);out1=j<1.5||j>m-1.5?1.:0.;}",
    " float qx=x+(walk?0.:(R.z-.5)*.13),up=fy/40.;vec3 B=vec3(sd*(A.x+S.x*(r+.5+(walk?0.:(R.y-.5)*.14))),fy-1.84,sd<0.?qx-uZ:-qx-7.-uZ);vec2 d=normalize(uCam.xz-B.xz),w=normalize(uWatch.xz-B.xz);vec3 side=vec3(-d.y,0.,d.x);",
    // he faces the field and turns his shoulders toward the ball as far as is comfortable. turned: how much of his side that shows us
    " float seen=asin(clamp(sd*d.y,-1.,1.)),ball=asin(clamp(sd*w.y,-1.,1.)),turned=seen-clamp(ball*.62,-.62,.62)+(R.w-.5)*.22;",
    // most of them sit, in patches; when something happens each gets up at a moment of his own, later the farther off he is, and his arms go up when he is halfway
    " bool sit=!walk&&((R.y<.87+.30*sin(x*.12+2.*sin(r*.33+hi*4.))&&r>.5)||r>rows-3.);float far=length(uWatch-B),die=fract(R.z*31.7+uMood.y),e=walk?0.:clamp((uMood.x-.02-1.15*die)*4.5,0.,1.)*smoothstep(0.,.30,uSince-.5*fract(R.x*77.7+uMood.y)-min(far*.006,.9));",
    " bool loud=e>.5;float sc=(.905+.15*R.w)*(fract(R.y*91.)<.07?.80:1.),f=fract(R.x*61.3+R.y*7.),lift=(sit?1.215:0.)*(loud?e-1.:e)+(loud?.26*abs(sin(uT*(5.5+2.5*R.w)+R.y*40.)):0.);",
    " vec4 G=walk?vec4(2.74,-.02,6.13,0.):loud?vec4(2.9,3.3,4.35,0.):vec4(2.2,sit?1.95:3.3,3.0,0.);float top=B.y+(G.y+G.z+lift)*.42*sc,slope=(B.y+1.6-uCam.y)/max(abs(B.x-uCam.x),1.);",
    // what the row in front hides need not be drawn, unless the place in front is free or he sits beside the stairs
    " vec2 fr=vec2(floor(c-sd*d.y/max(abs(d.x),.2)*S.x/.58+.5),r-1.);if(walk||out1>.5||r<1.||nobody(hi,x,r-1.,h4(vec2(fr.x+(sd<0.?0.:199.),fr.y+hi*61.)).x,fy,e1))out1=1.;",
    " float low=max(B.y+(out1>.5?0.:max(0.,1.-S.y+S.x*slope)),uCam.y+(A.y-uCam.y)*abs(B.x-uCam.x)/max(abs(sd*A.x-uCam.x),1.));if(low>top-.05)return;",
    " vec2 k=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vec3 P=B+side*((k.x-.5)*G.x*.42*sc+(.018+.026*fract(R.y*9.))*k.y*sin(uT*(1.05+1.45*R.w)+R.z*40.));P.y=mix(low,top,k.y);bool flip=turned<0.;",
    // which picture: by how far he is turned, and the dice. Every few seconds he does the other thing, and the one picture melts into the other in a quarter of a second
    " float an=abs(turned)/1.05+(f-.5)*.24,per=3.6+5.5*R.w,ph=uT/per+R.y*17.,was=step(.5,h21(me+floor(ph)*1.7-1.7)),now=step(.5,h21(me+floor(ph)*1.7)),who;if(walk){who=floor(f*15.99);vK=vec4(who,0.,2.,0.);}else if(loud){who=floor(clamp(an+(R.x-.5)*.3,0.,.999)*36.);vK=vec4(mod(who,18.),floor(who/18.),1.,0.);}",
    " else{who=floor(clamp(an,0.,.999)*12.);vK=vec4(who*2.+now,(sit?0.:4.)+floor(fract(R.w*37.)*(sit?3.99:1.99)),0.,was==now?0.:1.-smoothstep(0.,.25,fract(ph)*per));who+=vK.y*12.;}vG=vec4(G.xyz,(sit&&!loud?1.:0.)+.45*fract(R.x*43.));vU=vec3(flip?1.-k.x:k.x,((P.y-B.y)/(.42*sc)-lift-G.y)/G.z,P.y-B.y);",
    // the sloping face the steps are painted on lies level with the heads of those who sit: whatever is under it takes its depth, so walls, roofs and players still hide what they should
    " vec2 N=normalize(vec2(-sd*S.y,S.x)),F=vec2(sd*A.x,A.y);float hc=dot(uCam.xy-F,N),hp=dot(P.xy-F,N);if(hc<.3)return;vec4 g=uVP*vec4(P,1.);if(hp<.06){vec4 q=uVP*vec4(mix(uCam,P,(hc-.06)/(hc-hp)),1.);g.z=q.z/q.w*g.w;}gl_Position=g;",
    // the light comes over the field: strong on the front rows, weaker with every row, weakest under the roof
    " float gold=(vn(vec2(qx*.045,r*.0665+up*40.))-.5)*.42+(vn(vec2(qx*.21,r*.285))-.5)*.16,fall=(hi<.5?mix(1.62,.20,pow(max(r,0.)/27.+1e-4,.62))*(1.+.45*exp(-max(r,0.)/11.)):mix(.40,.10,r/31.))*(1.+.45*uSnow);",
    " vec3 E=vec3(1.07,1.,.86)*1.12*(uSkyA*1.7*mix(.42,1.,min(fall,1.15))+(uKeyC*.66+uFillC*.34)*fall*(.38+.90*pow(max(.5+.5*cos((qx-22.)*6.28318/44.),1e-4),1.6)));vec4 C=h4(me+91.7);cA=coatOf(C.x,C.y,gold);cC=!walk&&mod(who,2.)<.5?hatOf(C.z,cA):hairOn(C.z,step(mod(who,4.),1.5));cB=fleshOf(C.w)*(.36+.62*fract(C.z*19.));cD=mix(underOf(fract(C.w*7.7),fract(C.x*23.)),cA*.7,smoothstep(.06,.16,cA.b));",
    // in the rain everything is darker, hats most of all, and one in eight has a poncho on with its hood up, wet and dull: clear, gold, blue or black
    " if(uRain>.01){float po=step(fract(R.w*29.),.13)*uRain*(1.-uSnow),pc=fract(C.y*13.);vec3 P1=pc<.45?cA*.6+vec3(.040,.043,.047):pc<.62?vec3(.115,.074,.018):pc<.80?vec3(.028,.040,.068):vec3(.022,.022,.025);cA=mix(cA*(1.-.32*uRain),P1,po);cC=mix(cC*(1.-.40*uRain),P1*.85,po);cD*=1.-.35*uRain;}cS=vec3(.50,.55,.62)*E;",
    " float dist=length(B-uCam),fo=1.-exp(-dist*uFogD);fo=fo*fo*.9+fo*.1;E*=1.-fo;cS*=1.-fo;cA*=E;cB=cB*E+vec3(.75,.85,1.)*step(.985,fract(C.x*7.3))*(.05+.6*uBlack);cC*=E;cD*=E;cF=vec3(.009,.008,.007)*E+uFog*fo;",
    // a flash now and then, and with the lights out a phone held up here and there
    " float tw=h21(me+floor(uT*7.+R.y*9.)*3.1),fl=step(.99980-.0010*uMood.z,tw)*(1.-uBlack);if(fl>.5)vF=vec4(.5,.62,.05,5.);else if(uBlack>.3&&C.y>.93)vF=vec4(.74+.03*sin(uT*1.3+R.w*20.),.78,.030,1.6*uBlack);}"].join("\n");
  var SEAT_F = HEAD + [
    "uniform sampler2D uFans,uFull;uniform float uSnow;in vec3 vU;flat in vec4 vK,vF,vG;flat in vec3 cA,cB,cC,cD,cF,cS;out vec4 o;",
    "void main(){vec2 fw=fwidth(vU.xy),u=clamp(vU.xy,min(fw,.4),1.-min(fw,.4)),at=vK.z<.5?vec2((vK.x+u.x)/24.,(vK.y+u.y)*.11328125):vK.z<1.5?vec2((vK.x+u.x)/18.,.6796875+(vK.y+u.y)*.16015625):vec2((vK.x+u.x)/16.,u.y*.5);",
    " vec4 t;if(vK.z>1.5)t=texture(uFull,at);else{t=texture(uFans,at,vU.y<0.?3.:0.);if(vK.w>.01)t=mix(t,texture(uFans,at+vec2((mod(vK.x,2.)<.5?1.:-1.)/24.,0.)),vK.w);}",
    // red is his coat, green skin, blue what is on his head; red and blue together what he has on under the coat, and his trousers
    " float m=min(t.r,t.b);vec3 c=cA*(t.r-m)+cB*t.g+cC*(t.b-m)+cD*m;",
    // the picture ends at the lap or the belt. Below it more of the coat (its last line, blurred, or it would hang down in stripes) down to a hem that sags a little, and from there two legs with shoes on
    " if(vU.y<.0&&vK.z<1.5){float X=(vU.x-.5)*vG.x,x=abs(X),y=vG.y+vU.y*vG.z,a=fw.x*vG.x+.01,sit=step(.7,vG.w),hem=mix(2.86,1.80,sit)-.10*cos(X*2.6),w=mix(mix(.17,.13,smoothstep(1.8,.3,y)),.19,step(y,.26)),l=smoothstep(a,-a,abs(x-mix(.27,.40,sit))-w)*step(-.02,y),h=smoothstep(-a,a,y-hem);",
    "  c=mix(mix(cD,vec3(.02)*cS,step(y,.26))*l*(.30+.45*smoothstep(.2,1.8,y))*smoothstep(0.,.14,hem+.02-y),c,h);t.a=mix(l,t.a,h);}",
    // snow lies where nothing of him is above it: the crown of a hat, the tops of the shoulders. A thin dusting that thins out downward, more on one than on the next, none on skin, and too little to see from far off
    " if(uSnow>.01&&vK.z<1.5){float d=(vK.z<.5?.11328125:.16015625)/vG.z,up=clamp(t.a-.5*texture(uFans,at+vec2(0.,d*.09)).a-.5*texture(uFans,at+vec2(0.,d*.30)).a,0.,1.);c=mix(c,cS*t.a,up*up*clamp(1.-t.g*3.,0.,1.)*(.10+1.1*mod(vG.w,1.))*uSnow*smoothstep(.055,.020,fw.y*vG.z*.25));}",
    " c=c*mix(.16,1.,smoothstep(.50,1.50,vU.z))+cF*t.a;",
    " if(vF.w>.01){vec2 q=(vU.xy-vF.xy)*vec2(.92,1.15);float w=max(vF.z,length(fw)*.6);c+=vec3(.92,.96,1.)*vF.w*smoothstep(w,w*.3,length(q))*min(1.,vF.z*vF.z/(w*w)*3.);}",
    " o=vec4(c,t.a);}"].join("\n");
  // The picture of each of the people a model stands in rows (town-people.js, "crowd"): first how far out everything is, then the light on it, with the shadow a brim or an arm throws and the dark
  // under a chin. uBox: how wide a cell is, where it starts, how high, all in feet; uRow: which row of them, pixels to a foot, and which sheet. It keeps no colors, only what is where: red what they wear, green skin, blue hat or hair (1, the windows: always hair), red and blue together trousers and what shows under an open coat
  var SNAP_V = HEAD + "layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=3) in vec4 aC;layout(location=4) in vec4 aQ;uniform vec3 uRow,uBox;uniform float uWide;out vec3 vP,vN;out vec4 vC;flat out vec3 vQ;void main(){float c=floor(aP.x/6.+uWide*.5),r=floor(aP.y/10.+.05);vP=vec3(aP.x-(c-uWide*.5+.5)*6.,aP.y-r*10.,aP.z);vN=aN;vC=aC;vQ=vec3(floor(aQ.x+.5)==19.?floor(aQ.y+.5):9.,mod(uWide>20.?floor(c*.5):c,2.),c+r*uWide);gl_Position=r==uRow.x?vec4((c+.5+vP.x/uBox.x)/uWide*2.-1.,(vP.y-uBox.y)/uBox.z*2.-1.,-vP.z*.12,1.):vec4(2.,2.,2.,1.);}";
  var SNAP_F = HEAD + LIGHT + WEAR + [
    "uniform highp sampler2D uDeep;uniform vec3 uRow,uBox;in vec3 vP,vN;in vec4 vC;flat in vec3 vQ;out vec4 o;float deep(vec2 f){return (1.-2.*texelFetch(uDeep,ivec2(gl_FragCoord.xy+f*uRow.y),0).r)/.12;}",
    "void main(){if(abs(vP.x)>uBox.x*.5)discard;vec3 n=normalize(vN),a=normalize(vec3(.40,.58,.71)),b=normalize(vec3(-.66,.42,.62));float oc=0.,s=1.;",
    " for(int i=0;i<24;i++){float g=float(i)*2.4,w=(.04+float(i)/24.)*.55;vec2 f=vec2(cos(g),sin(g))*w;float z=deep(f)-vP.z;oc+=max(dot(normalize(vec3(f,z)),n)-.10,0.)*smoothstep(1.6,.6,z);}oc=clamp(1.-oc/24.*2.3,0.,1.);",
    " for(int i=1;i<20;i++){vec3 q=n*.03+a*float(i)*.05;float z=deep(q.xy)-vP.z-q.z;s=min(s,1.-smoothstep(.01,.07,z)*step(z,1.1));}",
    " float l=(.13+.08*n.y+.80*max(dot(n,a),0.)*mix(.12,1.,s)+.30*max(dot(n,b),0.))*mix(.25,1.,oc)*(.74+.44*vC.r);int p=int(vQ.x+.5);vec3 c=vec3(0.);if(p==0||p==1)l*=.84+.32*vn(vP.xy*vec2(2.6,6.)+vQ.z*7.)*(.6+.8*vn(vP.xy*vec2(7.,2.2)+vQ.z*3.));",
    " if(p==0)c.r=l;else if(p==1)c=uRow.z>.5&&uRow.z<1.5?vec3(.07,.10,.50)*l:vec3(l,0.,l);else if(p==2)c.g=l;else if(p==3){if(vQ.y<.5&&uRow.z!=1.)c.g=l*.15;else c.b=l;}else if(p==4)c.b=l;else if(p==5)c=vec3(.40,.60,.40)*l;else c=(uRow.z>1.5?vec3(1.,.10,1.):vec3(1.))*dot(vC.rgb,vec3(.4))*l;o=vec4(c,1.);}"].join("\n");
  // The people on the sideline and at the fence, farther off (FX_F: cells 10 to 31 of T.folk): their pictures say only what is where, and this dyes it, to the dice of street.js (dye()), so that a picture of
  // somebody and the model of him that stands there from nearer by wear the same. The staff (10 to 15) are in black and gold jackets and khakis
  var DYED = "else if(k==6&&vM.x>9.5){vec2 u=q*.5+.5;vec4 t=texture(uFolk,vec2((vM.x+u.x)/32.,u.y));if(t.a<.02)discard;bool st=vM.x<15.5;float s0=vM.z+(vM.z>0.?0.:vM.x*3.7),m=min(t.r,t.b);vec3 D[5];" +
    "for(int j=0;j<5;j++){float sd=s0+float(j)*1.7,h=fract(sin((sd*31.7+1.3)*127.1)*43758.5453),g=fract(sin((sd*17.3+5.1)*127.1)*43758.5453);if(j==0)D[j]=(h<.10?vec3(.225,.146,.045):h<.38?vec3(.028,.027,.029):h<.51?vec3(.082,.082,.086):h<.64?vec3(.036,.047,.080):h<.73?vec3(.070,.068,.044):h<.83?vec3(.155,.106,.062):h<.89?vec3(.23,.23,.235):h<.92?vec3(.43,.41,.375):h<.945?vec3(.16,.034,.032):h<.975?vec3(.105,.145,.205):vec3(.050,.088,.064))*(.72+.56*g);else if(j==1)D[j]=h<.52?mix(vec3(.034,.047,.080),vec3(.085,.115,.175),g*g):h<.78?vec3(.026,.026,.029):h<.89?vec3(.19,.15,.10):vec3(.075,.077,.080);else if(j==2)D[j]=h<.70?mix(vec3(.52,.31,.215),vec3(.38,.215,.14),h*1.43):h<.86?vec3(.21,.115,.070):vec3(.10,.055,.036);else if(j==3){h=g;D[j]=h<.42?vec3(.020,.016,.014):h<.55?vec3(.21,.135,.062):h<.84?vec3(.060,.036,.020):h<.94?vec3(.115,.068,.034):vec3(.24,.23,.215);}else D[j]=h<.40?vec3(.026,.025,.028):h<.49?vec3(.245,.158,.044):h<.62?vec3(.042,.054,.090):h<.72?vec3(.16,.115,.072):h<.88?vec3(.11,.115,.12):h<.94?vec3(.17,.038,.035):vec3(.42,.40,.37);}" +
    "vec3 A=D[0],B=D[1],C=mod(vM.x,2.)<.5?D[4]:D[3];if(st){A=vM.x<11.5||vM.x>14.5?vec3(.026,.025,.028):vM.x<12.5?vec3(.26,.165,.046):vec3(.085,.084,.086);B=vM.x<12.5||vM.x>14.5?vec3(.19,.15,.10):vec3(.030,.034,.046);C=vM.x>11.5&&vM.x<12.5?vec3(.26,.165,.046):vec3(.024);}" +
    "vec3 w=(A*(t.r-m)+B*m+D[2]*t.g+C*(t.b-m))*mix(.50,1.,smoothstep(.06,.55,u.y))*(st?1.4:1.);float f=1.-exp(-vD*uFogD);o=vec4(mix(w*c,uFog*t.a,f*f*.9+f*.1),t.a)*min(vM.y,1.);return;}else if(k==46){a=smoothstep(1.,.96,abs(q.x));}";
  // the ground and the building: a few very large faces, everything on them worked out in the shader
  var BIG_V = HEAD + "layout(location=0) in vec3 aP;layout(location=1) in vec3 aK;uniform mat4 uVP;out vec3 vP,vK;void main(){vP=aP;vK=aK;gl_Position=uVP*vec4(aP,1.);}";
  var BIG_F = HEAD + LIGHT + [
    "in vec3 vP,vK;out vec4 o;uniform sampler2D uArt,uGrass,uFans;uniform float uZ,uN0,uCheer,uEnd;uniform vec4 uMud[4];uniform vec3 uBall;uniform vec4 uArtLogo;uniform float uPtK;",
    "float line(float d,float w){float a=fwidth(d)*.75+.0001;return (1.-smoothstep(w-a,w+a,abs(d)))*min(1.,w/(a*.7));}",
    "vec4 art(vec2 q,vec4 r){if(q.x<.02||q.y<.05||q.x>.98||q.y>.95)return vec4(0.);vec2 uv=r.xy+q*r.zw;return textureGrad(uArt,uv,dFdx(vP.xz).xy*0.+dFdx(uv),dFdy(uv));}",
    "#define shade(p,n) 1.\n#define uBall vec3(0.,9999.,0.)",      // the grass has its own shade: see CAST_V, and dim() below
    // one field, from the goal line he kicks from to as far as the ball goes: the numbers on it are the yards from the kick
    "float numeral(float n,vec2 q,float dc,vec2 gx,vec2 gy){if(q.x<=0.||q.x>=1.||q.y<.03||q.y>.97)return 0.;float g=q.x*dc,i=floor(g),d=floor(mod(floor(n/pow(10.,dc-1.-i)+.002),10.)+.5);vec2 k=vec2(dc*.066,.125);return textureGrad(uArt,vec2(d*.1+.017+fract(g)*.066,.75+q.y*.125),gx*k,gy*k).a;}",
    "uniform sampler2D uBlade,uFleck,uDrift;uniform vec2 uAimG;uniform float uFine,uBest;uniform int uMarks;uniform vec4 uMark[6];uniform vec3 uLowG,uMidG;",
    // how much of a pixel a painted stripe covers. d: from its middle, w: half its width, a: half the pixel. Far off it thins out, but it never breaks up. softG: the same for one edge
    "float stripG(float d,float w,float a){return clamp((min(d+a,w)-max(d-a,-w))/(2.*a),0.,1.);}float softG(float d,float a){return clamp(.5+d/(2.*a),0.,1.);}",
    "vec4 sheetG(vec2 q,vec4 r,vec2 gx,vec2 gy){if(q.x<.02||q.y<.05||q.x>.98||q.y>.95)return vec4(0.);return textureGrad(uArt,r.xy+q*r.zw,gx*r.zw,gy*r.zw);}",
    // Grass that stands. The line of sight comes down through rows of blades an inch apart, across the field and along it, and takes what it meets on the way, front to back.
    // H: how tall they are, lo: how deep they stand in snow. Out: how light, how olive, how glinting, how full; at: the foot of the blade in front, which is where the paint is looked up, so that paint is on the blades
    "vec4 standG(vec2 w,vec3 v,float px,float H,float lo,out vec2 at){const float D=.035;vec2 g=v.xz/max(v.y,.04);g+=vec2(g.x<0.?-1e-3:1e-3,g.y<0.?-1e-3:1e-3);vec2 s=sign(g),n=floor((w+g*H)/D*s+.30)*s,c=abs(v.xz)/length(v.xz),lod=max(vec2(0.),log2(px/(.00137*max(c,vec2(.30))))-.25);",
    " vec4 a=vec4(0.);at=w;for(int i=0;i<6;i++){vec2 j=fract(n*.61803),y=((n+(j-.5)*.6)*D-w)/g;bool k=y.x>y.y;float h=k?y.x:y.y;if(h<=lo||a.a>.97)break;vec2 e=w+g*h;float f=1.-a.a;vec4 t=h>H?vec4(0.):textureLod(uBlade,vec2((k?e.y:e.x)*.714+(k?j.x*7.31:j.y*9.17),h/H),k?lod.x:lod.y);if(a.a<.5&&a.a+f*t.a>=.5)at=e;a+=f*t;if(k)n.x-=s.x;else n.y-=s.y;}return a;}",
    // What standing water shows, looked at along r: the stands in front of it, tier by tier, the lit rooms and the ribbon of letters under them; past the stands, the town. Then the sky
    "vec3 seenG(vec3 p,vec3 r){float z=p.z+uZ,k=r.y/max(-r.x,.03),a=p.x+31.,dz=-r.z/min(r.x,-.03);float calm=smoothstep(13.,38.,length(p-uCam));vec3 sky=mix(uLowG,uMidG,smoothstep(.02,.50,r.y)),lt=uKeyC*.62+uFillC*.34+uSkyA*1.7;if(r.x>-.03)return sky;",
    " if(z+uN0+dz*(a+10.)>uEnd+4.){float t=z+dz*(a+13.),y=k*(a+13.),h=4.5+8.*h11(floor(t/11.)+3.);vec2 wn=vec2(t/1.6,y/2.1),f=abs(fract(wn)-.5);return mix(uSkyA*.10+vec3(.014,.012,.012)+vec3(.24,.185,.115)*step(.62,h21(floor(wn)))*smoothstep(.30,.20,max(f.x,f.y*.8)),sky,smoothstep(h-.3,h+.3,y));}",
    " if(k*a<1.35)return vec3(.022)*lt;float d=(.6205*a-1.35)/max(.6205-k,.001);if(k<.62&&d-a<22.)return vec3(.060,.061,.058)*lt*(.35+1.3*mix(vn(vec2((z+dz*d)*1.7,d*1.25)),.5,calm));",
    " float y=k*(a+22.);if(y<19.4){float t=z+dz*(a+22.),s=(y-15.)/4.4;return s<.36?vec3(.03,.024,.014)+vec3(1.0,.62,.05)*(smoothstep(.36,.38,fract(t/60.-uT*.045))*smoothstep(.64,.62,fract(t/60.-uT*.045))*.55+.30*smoothstep(.10,.0,abs(s-.34))):vec3(.50,.455,.385)*(.35+.85*h11(floor(t/3.6)))*(1.-.6*uBlack);}",
    " d=(.725*(a+19.)-19.6)/max(.725-k,.001);if(k<.72&&d-a<43.)return vec3(.050,.051,.049)*lt*(.35+1.3*mix(vn(vec2((z+dz*d)*1.7,d*1.25)),.5,calm));return k*(a+29.)>43.?sky:vec3(.030)*lt;}",
    // The banks of lights in a wet field: x in the blades, y in standing water. Each lays one streak, straight below itself and pointing at the eye. rip: how the water is tipped
    "vec2 banksG(vec3 p,vec3 v,vec2 rip){vec2 s=vec2(0.);float n=floor((uCam.z+uZ)/44.),k=(uCam.z+uZ)/44.-n;for(int i=0;i<5;i++){float z=(n+float(i))*44.+22.;bool t=z+uN0>uEnd+4.;vec3 h=normalize(normalize(vec3(t?-34.9:-72.,t?26.:54.,z-uZ)-p)+v);vec2 m=h.xz/h.y+rip,u=normalize(v.xz);float al=dot(m,u),cr=dot(m,vec2(-u.y,u.x));s+=(t?.55:1.)*(i==0?min((1.-k)*4.,1.):i==4?min(k*1.6,1.):1.)*vec2(exp(-al*al*12.-cr*cr*190.),exp(-al*al*34.-cr*cr*1300.));}return s*(1.-.96*uBlack);}",
    // rings where the drops fall
    "vec2 ringsG(vec2 w){vec2 o=vec2(0.);for(int i=0;i<2;i++){vec2 g=w*(i==0?2.3:3.4)+float(i)*7.3,c=floor(g);float h=h21(c),t=uT*1.6+h*7.,k=floor(t);t-=k;vec2 d=fract(g)-.5-(vec2(h21(c+k*3.1),h21(c-k*1.7+9.))-.5)*.5;float r=length(d),e=r-.04-.40*t;o+=d/max(r,.02)*sin(e*52.)*exp(-e*e*190.)*(1.-t);}return o;}",
    "vec3 waterG(vec3 p,vec3 v,vec2 w,vec3 bed,float px,float deep){float wv=texture(uFleck,vec2(w.x*.80,w.y*.21)+uT*vec2(.045,.03)).r-.5;vec2 rip=(texture(uFleck,w*.9+vec2(uT*.11,-uT*.07)).rg-.5)*.09;float fp=px/max(v.y,.04);if(uRain>.1&&fp<.040)rip+=ringsG(w)*.12*uRain*smoothstep(.040,.014,fp);vec3 r=reflect(-v,normalize(vec3(rip.x,1.,rip.y)));r.y=max(r.y,.01);float F=.02+.98*pow(1.-clamp(v.y,0.,1.),5.);vec3 sn=seenG(p,r);if(uRain>.1)sn=min(mix(sn,vec3(dot(sn,vec3(.33)))*vec3(.92,.98,1.10),.5),vec3(.24)),F=F*1.35+.03;float t=p.z+uZ+r.z/max(-r.x,.03)*(p.x+46.),t1=vn(vec2(t*.34,3.+rip.x*9.)),t2=vn(vec2(t*.92,9.+rip.x*14.));if(p.z+uZ+uN0<uEnd-10.)sn=mix(sn,(vec3(.060,.060,.057)*(uKeyC*.62+uFillC*.34+uSkyA*1.7)+vec3(.030,.028,.022)*(1.-uBlack))*mix(vec3(.38,.43,.53),vec3(1.30,1.26,1.12),t1*.6+t2*.4),.90*smoothstep(.03,.12,fp));else sn=mix(sn,mix(uSkyA*.16+vec3(.030,.028,.024)+vec3(.30,.19,.085)*(1.-uBlack)*smoothstep(.56,.86,t1*.45+t2*.55),mix(uLowG,uMidG,smoothstep(.02,.50,r.y)),smoothstep(.12,.36,r.y)),.90*smoothstep(.03,.09,fp));return mix(bed,sn*(1.+3.2*wv),F)+uKeyC*banksG(p,v,rip).y*(.30+2.4*F)*clamp(.42+8.*wv,.03,1.5)*deep;}",
    // Paint lies on the blades. It takes their light and shade; where they part, the green and the black between them show through it; and it has been walked on, so that no two feet of it are equally white
    "vec3 coatG(vec3 col,vec3 pc,float a,float lum,float old){return mix(col,pc*(1.04-.36*old)*mix(1.,clamp(lum,.30,1.7),.80),a*(1.-clamp(smoothstep(.72,.26,lum)*.80+.22*old*old,0.,.90)));}",
    // The shade of the ball. Four banks of lights each take their own small share away, a little to one side: near the grass it is one dark spot, and it goes soft and wide as the ball climbs
    "float underG(vec2 q){float h=max(uBall.y,0.),r=.27+.125*h,o=min(.135*h,3.4),k=.25/(1.+.035*h),s=1.;q-=uBall.xz;s/=1.-exp(-dot(q,q)*2.2/(1.+h*.25))*.55/(1.+h*.12);for(int i=0;i<4;i++){vec2 d=(q-vec2((i&1)==0?.85:-.85,(i&2)==0?.55:-.55)*o)*vec2(1.,.80)/r;s*=1.-k*exp(-dot(d,d));}return s;}",
    // What the crew has swept, 1 down to the grass: the yard lines, the border and the grass just inside it, a patch at each hash mark, and a box round each number. e: half a pixel, or how wide the ragged edge is
    "float sweptG(vec2 w,vec2 e){float Y=w.y+uN0,X=abs(w.x),k5=floor(w.y/5.+.5),c=0.;if(Y<-2.||X>29.)return 0.;c=stripG(w.y-k5*5.,.275+.055*sin(w.x*.83+k5*2.1)+.035*sin(w.x*2.1+k5*5.3),e.y)*softG(27.3-X,e.x);c=max(c,stripG(X-26.55,.70+.10*sin(w.y*.71+w.x),e.x));",
    " c=max(c,(.72+.20*sin(w.y*1.9+2.4*sin(w.y*.31)+w.x)+.13*sin(w.y*4.3+2.))*stripG(X-6.67-.10*sin(w.y*1.3),.40,e.x*1.7));",
    " float k=floor(w.y/10.+.5),n=k*10.+uN0,wd=(n<95.?2.:n<995.?3.:n<9995.?4.:5.)*2.15;if(n>5.){vec2 q=abs(vec2(X-17.,w.y-k*10.))-vec2(1.50,wd*.5-.35);c=max(c,1.12*softG(.64+.16*sin(w.y*1.9+k*3.)+.09*sin(w.x*2.6+k)+.07*sin(w.y*4.7+w.x*2.1)-length(max(q,0.)),(q.x>q.y?e.x:e.y)*1.4));}return c;}",
    "vec3 turf(vec3 p){float wz=p.z+uZ,x=p.x,ax=abs(x),dist=length(p-uCam);vec2 w=vec2(x,wz),GX=dFdx(p.xz),GY=dFdy(p.xz);vec3 v=(uCam-p)/dist;float cap=.012*dist*dist/max(uCam.y,1.),px=max(length(GX),1e-4),ex=min(.6*(abs(GX.x)+abs(GY.x)),cap)+1e-4,ez=min(.6*(abs(GX.y)+abs(GY.y)),cap)+1e-4;",
    // From farther off, the same grass as grain. A blade stands up along the line of sight, so the grain is read at three heights: the tip, light; halfway up; and the foot, which is dark. n2: the same, slower. ft: what feet leave, blue the prints, alpha the scrapes
    " vec2 up=v.xz/max(v.y,.10)*.078;vec4 n1,na,n2=texture(uFleck,w*.031+.37),ft=texture(uFleck,w*.0714+.11);if(uFine>.5&&dist<70.){na=textureGrad(uFleck,(w+up*.72)*.165,GX*.12,(GY-up*.40)*.165);n1=textureGrad(uFleck,(w+up*.18)*.165,GX*.12,(GY-up*.25)*.165);}else na=n1=textureGrad(uFleck,w*.165,GX*.165,GY*.165);float lump=textureGrad(uFleck,(w+up*.45)*.165,GX*1.1,(GY-up*.40)*.165).r-.5;",
    " float lum=max(1.+(uFine>.5?mix(.58,1.,smoothstep(.09,.33,v.y)):.60)*(6.0*(na.r-.5)+2.2*(n1.r-.5)-6.6*lump)+.9*smoothstep(.05,.30,v.y)*(n2.r-.5),.10),hue=.5+1.6*(na.g-.5)+1.*(n2.g-.5),rows=.035*v.y/px,near=uFine*smoothstep(.72,1.40,rows),glint=0.,crumb=smoothstep(.555,.625,n1.g);vec2 fray=(vec2(na.g,n1.r)-.5)*.24*smoothstep(34.,14.,dist),at=w+fray;",
    " float feet=smoothstep(.30,.72,vn(vec2(x*.21,wz*.09)+4.)*.6+n2.g*.4)*max(smoothstep(13.,4.,ax),.7*smoothstep(3.,1.,abs(ax-25.)))+.10,mk=0.,soot=0.;",
    // where the ball has come down: blades pressed flat and black rubber thrown up. Where something has burned: soot, in rays
    " for(int i=0;i<6;i++){if(i>=uMarks)break;vec4 M=uMark[i];vec2 d=vec2(x,p.z-M.x);float R=M.y,l=length(d);if(l>R*1.9)continue;if(R<1.7){float r=length(d*vec2(1.35,.72))/R+(n1.r-.5)*1.5+(n1.g-.5)*.9;mk=max(mk,M.z*1.5*smoothstep(1.05,.45,r));}else{vec2 u=d/max(l,.01);float r=l/R*(1.+.9*(vn(u*3.1+M.w*17.)-.5)+.5*(vn(u*9.+M.w*31.)-.5))+(n1.r-.5)*.8;soot=max(soot,M.z*1.2*smoothstep(1.1,.25,r));}}",
    // snow (uDrift, see DRIFT_F). The crew has pushed shovels along the lines and over the numbers, not to a clean edge, and thin streaks of it are left the way they pushed. Beside what they swept the snow stands an inch or two: that bank is dark on the side away from the lights and bright on the other. Between the hash marks it is all footprints
    " float cov=0.,sn=1.,lee=1.;if(uSnow>.01){float fz=smoothstep(.13,.04,ez);vec2 e=max(vec2(ex,ez),.095),way=ax>25.7?vec2(1.,.16):vec2(.16,1.),wr=w+((textureLod(uFleck,w*way*.165+.3,log2(px*84.5)+1.).rg-.5)*.60+(textureLod(uFleck,w*.075+.6,log2(px*38.4)+1.).rg-.5)*.34)*fz;float sw=sweptG(wr,e);if(uFine>.5&&fz>0.){float s2=(sweptG(wr+uKey.xz*.12,e)-sw)*1.3;lee=1.-.56*fz*clamp(-s2,0.,1.);sn=1.+.16*fz*clamp(s2,0.,1.);}",
    "  float walked=smoothstep(.36,.64,(.16+.80*smoothstep(13.5,5.,ax)+.36*smoothstep(4.,1.,abs(ax-24.5)))*(.45+1.1*n2.g)+.9*(n2.r-.5)+.4*(n1.g-.5));vec4 D=texture(uDrift,w*.125,.9);if(uFine>.5)D=mix(D,texture(uDrift,w*.1087+vec2(.37,.61),.9),smoothstep(.36,.64,vn(w*.21+5.)));",
    "  cov=mix(smoothstep(-.06,1.02,(1.-sw)*1.14+.08+(n1.r-.5)*.70+(n2.r-.5)*1.3+(textureLod(uFleck,w*way*.32+.2,log2(px*164.)+.4).r-.5)*1.9-1.6*mk-1.5*soot),clamp(1.-sw*.86,0.,1.),smoothstep(.07,.24,ez))*mix(D.g,D.a,walked)*uSnow;cov=max(cov,(.015+.15*smoothstep(.40,.70,n1.g*.55+n2.r*.45))*uSnow);float lt=1.+mix(1.32,1.95,smoothstep(.010,.026,px))*(mix(D.r,D.b,walked)*2.-1.);sn*=max(lt,.26+.42*lt)*(1.+.22*(vn(vec2(x*.09+wz*.03,wz*.16))-.5)+.50*(n2.r-.5))*(1.-.15*walked);}",
    // where a row of blades is thinner than a pixel or two, the rows wander, or together they would look woven
    " if(near>0.&&cov<.92){float H=.050*(.94+.8*(n2.g-.5))*(1.-.45*min(mk,1.));vec2 e,wob=(textureLod(uFleck,w*.11,1.).rg-.5)*mix(.15,.028,smoothstep(1.3,2.6,rows));vec4 b=standG(w+wob,v,px,H,0.,e);lum=mix(lum,(b.r*2.+(1.-b.a)*.10)*1.38*(.45+.55*lum),near);hue=mix(hue,b.g/max(b.a,.1)+.6*(n1.g-.5),near);glint=b.b*near;at=mix(at,e-wob+fray,near);}",
    " vec3 col=mix(vec3(.0338,.0588,.0262),vec3(.0530,.0752,.0300),clamp(hue,0.,1.))*max(lum,.05);",
    // five-yard panels, laid in lighter and darker, straight across the field; and very faintly, down it, the lanes the brush was pulled along
    " float far=smoothstep(12.,70.,dist),mow=(1.+(smoothstep(-.05,.05,sin(wz*.628319)+.25*(n1.r-.5))*2.-1.)*.138+.09*(vn(vec2(x*.47+3.,wz*.017))-.5))*(1.+.20*(vn(vec2(x*.043+7.,wz*.051))-.5));col*=mow;",
    // where feet have been, between the hashes and in front of the benches: scrapes a foot or two long, dark and thin. No clouds
    " float cut=min(ft.a*feet*1.5,1.);col=mix(col,vec3(dot(col,vec3(.30,.55,.15)))*vec3(1.02,1.02,.90),cut*.30+feet*.08)*(1.-.27*cut-.05*feet);",
    // and everywhere the crumbs of black rubber the blades stand in, a speck at a time, as long as a speck is as big as a point of the picture
    " col=mix(col,vec3(.0118,.0122,.0112),crumb*(.80-.45*near)*(1.-far)*(1.-.8*uSnow));",
    " col=mix(col,vec3(dot(col,vec3(.25,.65,.10)))*vec3(.98,1.03,.96),far*.34);",
    // paint. It takes the light and shade of the blades it is on, and lets a little green and black through where they part
    " float X=abs(at.x),Y=at.y+uN0,pa=0.,old=clamp(.36+2.6*(n2.g-.5)+1.5*(ft.g-.5)+.30*feet+.5*cut,0.,1.),thin2=mix(1.,.70,smoothstep(30.,95.,dist));vec3 wh=vec3(.560,.572,.550)*(1.+.12*uSnow),au=vec3(.56,.335,.036),pc=wh;",
    " if(X<29.&&Y>-12.){float in1=softG(26.67-X,ex)*softG(Y+10.,ez);",
    "  if(in1>0.){if(Y>-.3){float k=floor(at.y/10.+.5),n=k*10.+uN0,ly=at.y-k*10.,cen=0.,dc=n<95.?2.:n<995.?3.:n<9995.?4.:5.,wd=dc*2.15,cx=at.x<0.?at.x+17.:at.x-17.;bool num=n>5.&&abs(ly)<wd*.5+.3&&abs(cx)<1.95;",
    "    float m5=abs(mod(at.y+2.5,5.)-2.5),five=stripG(m5,.056,ez);if(cen>.5&&abs(ly)<1.)five=stripG(ly,.20,ez);if(num)five=0.;pa=five;",
    "    float m1=abs(mod(at.y+.5,1.)-.5);pa=max(pa,stripG(m1,.052,ez)*max(stripG(X-6.67,.34,ex),stripG(X-26.1,.32,ex)));",
    "    if(num)pa=max(pa,numeral(n,vec2(.5+ly/wd,.5+cx/3.5),dc,vec2(GX.y/wd,GX.x/3.5),vec2(GY.y/wd,GY.x/3.5)));if(cen>.5&&abs(ly)<wd*.5+.3)pc=au;",
    "    if(Y<80.){vec2 k2=vec2(1./24.,1./(24.*uArtLogo.w));vec4 L=sheetG(vec2(.5+(Y-50.)*k2.x,.5+at.x*k2.y),vec4(uArtLogo.xy,uArtLogo.z,uArtLogo.z*uArtLogo.w),GX.yx*k2,GY.yx*k2);vec3 lp=mix(au,wh,smoothstep(.30,.75,L.b/max(L.r,.05)))*clamp(max(L.r,L.g)*1.15,0.,1.);col=coatG(col,lp*mix(1.,mow,.7),L.a*.95,lum,old);}}",
    "   if(Y<.3){float bl=softG(-Y,ez),qy=.5-(Y+5.)/7.6;vec3 bk=mix(vec3(.0225,.0220,.0215)*mix(1.,lum,.8)*mow,col,.13);col=mix(col,bk,bl);float a=sheetG(vec2(.5+at.x/44.,qy),vec4(0.,.875,1.,.125),vec2(GX.x/44.,-GX.y/7.6),vec2(GY.x/44.,-GY.y/7.6)).a*step(.11,qy)*step(qy,.935)*bl;pa=max(pa,a);pc=mix(pc,au,step(.004,a));}",
    "   pa=max(pa,stripG(Y,.115,ez));}",
    "  col=coatG(col,pc*mix(1.,mow,.55),pa*in1*thin2,lum,old);",
    "  pa=(1.-in1)*softG(28.6-X,ex)*softG(Y+11.6,ez);}",
    " if(ax>28.){float o=softG(ax-28.6,ex);vec3 sd=mix(vec3(.046,.046,.049)*(.75+.5*n1.r),col*.70,smoothstep(uEnd-.5,uEnd+.5,Y));col=mix(col,sd,o);}",
    " col=coatG(col,wh*.90*mix(1.,mow,.4),pa*thin2,lum,old);",
    " col=mix(col,vec3(.017,.0165,.016)*(.6+.8*n1.r),min(mk,1.)*.62);col=mix(col,vec3(.0075),min(soot,1.)*.90);",
    // mud: churned, wet on top, with brown water standing in the low places and grass at the rim
    " float mud=0.,pool2=0.,hgt=0.;vec2 tip=vec2(0.);if(dist<150.)for(int i=0;i<4;i++){vec4 M=uMud[i];if(M.y<.5)continue;vec2 e=vec2((x+.4)/4.3,(p.z-M.x)/(M.y+.5));if(dot(e,e)>2.6)continue;",
    "  vec2 o=vec2(M.z*3.7,M.z*1.9),k1=vec2(.050,.030),k3=vec2(.21,.15);const vec2 E=vec2(.07,0.);vec4 a0=texture(uFleck,w*k1+o,4.8),a1=texture(uFleck,w*k3+o,3.4);hgt=(a0.r-.5)*2.4+(a1.r-.5)*.9-.12*ft.b-.10*ft.a;tip=vec2((texture(uFleck,(w+E.xy)*k1+o,4.8).r-a0.r)*2.4+(texture(uFleck,(w+E.xy)*k3+o,3.4).r-a1.r)*.55,(texture(uFleck,(w+E.yx)*k1+o,4.8).r-a0.r)*2.4+(texture(uFleck,(w+E.yx)*k3+o,3.4).r-a1.r)*.55)*2.6;",
    "  float r=length(e)+(vn(w*.40+M.z*9.)-.5)*.62+(vn(w*1.25+M.z*5.)-.5)*.24+(vn(w*3.7)-.5)*.09+(lum-1.)*.03;mud=max(mud,smoothstep(1.03,.95,r));pool2=max(pool2,smoothstep(.0,.03,-hgt-.045-.45*smoothstep(.45,1.,r)));}",
    " pool2*=mud;if(mud>0.){float a9=texture(uFleck,w*.41).g;vec3 md=mix(vec3(.030,.0185,.0100),vec3(.088,.058,.032),clamp(.40+hgt*1.5+.5*(n1.r-.5)+.5*(a9-.5),0.,1.));col=mix(col,md,mud*.97);cov*=1.-mud*(1.-.85*smoothstep(.54,.66,n1.g*.55+n2.r*.45));}",
    // snow on top of it all, grainy, with light and shade in the prints. What shows between is wet
    " if(uSnow>.01){col=mix(col,vec3(dot(col,vec3(.3,.6,.1))),.26*uSnow)*(1.-.16*uSnow);col=mix(col,vec3(.500,.505,.498)*mix(vec3(.93,.98,1.04),vec3(1.),smoothstep(.45,1.,sn))*sn,clamp(cov,0.,1.))*lee;glint*=1.-cov;}",
    " vec3 n=normalize(vec3(-tip.x*mud*(1.-pool2),1.,-tip.y*mud*(1.-pool2)));float s=shade(p,vec3(0,1,0)),late=clamp((uMidG.z-.05)*6.,0.,1.)*(1.-uRain)*(1.-uSnow),dim2=(1.-late)*(1.-uRain)*(1.-uSnow),pool=.84-.115*dim2+(.30+.12*dim2)*pow(.5+.5*cos((wz-22.)*6.28318/44.),2.)*smoothstep(30.,8.,abs(ax-14.))-.08*smoothstep(12.,0.,ax);",
    // the ball's own sharp shade, from the one bank whose shadows are drawn, is left out: underG lays all four, soft
    " {vec2 bs=p.xz-uBall.xz+uKey.xz/uKey.y*uBall.y*vec2(1.);s=mix(s,1.,smoothstep(1.3,2.2,uBall.y)*smoothstep(1.5,1.0,length(bs*vec2(1.,.8))));}",
    " vec3 c=col*(uSkyA*.9+uMidG*vec3(.75,1.02,.70)*late+(uKeyC*max(dot(n,uKey),0.)*1.05*mix(.24,1.,s)+uFillC*.42)*pool);",
    " float gz=pow(1.-max(v.y,0.),4.);c+=(uKeyC*.7+uFillC*.6)*(gz*(.012+.022*n1.g)*pool*(1.-cov)*(1.-.8*uRain)+glint*.10*(.4+.6*s));",
    // rain: the grass goes dark. A wet blade is a small mirror: under each bank of lights the few that lean the right way flash, and between them it stays dark; from far off they run together in a pale streak. Water stands in the low lanes by the hash marks and along the side
    " if(uRain>.01){c*=mix(vec3(1.),vec3(.60,.62,.55),uRain);float F=.02+.98*pow(1.-clamp(v.y,0.,1.),5.);float fl=mix(1.05,.45+3.7*smoothstep(1.02,1.80,lum)*(.25+1.5*n2.r),smoothstep(.055,.018,px));c+=uKeyC*uRain*banksG(p,v,(vec2(n1.r,n1.g)-.5)*.35).x*(.060+.25*F)*fl*mix(vec3(.70,1.,.64),vec3(1.),min(fl*.40,1.))*(.4+.6*s);",
    "  float lane=exp(-(ax-8.8)*(ax-8.8)*.45)+exp(-(ax-23.4)*(ax-23.4)*.40),lie=textureLod(uFleck,vec2(x*.0170,wz*.0098)+.63,2.3).g-.618+.085*lane+.05*mk+.040*(n2.g-.5)+.018*(ft.b-.5),wt=uRain*(1.-mud)*smoothstep(-.0025,.0025+px*.06,lie-(lum-.85)*.012)*smoothstep(.13,.27,v.y)*softG(wz+uN0-2.,.5);wt*=1.-.94*smoothstep(1.02+lie*14.,1.24+lie*14.,lum);c*=1.-.34*uRain*smoothstep(-.040,.004,lie)*smoothstep(.08,.20,v.y);if(wt>0.)c=mix(c,waterG(p,v,w,c*.62,px,smoothstep(.004,.030,lie)),wt);}",
    " if(mud>0.){c+=uKeyC*mud*(1.-pool2)*banksG(p,v,-.34*n.xz/n.y).x*(.026+.115*gz)*(.45+1.1*clamp(.5+hgt*1.6,0.,1.))*(.72+.56*uRain)*(.4+.6*s);if(pool2>0.)c=mix(c,waterG(p,v,w,c*.45,px,1.),pool2);}",
    " if(uBest>-90.){float b=stripG(p.z-uBest,.21,ez)*softG(28.6-ax,ex);c=mix(c,vec3(.80,.50,.020)*(.82+.18*min(lum,1.6)),b*.90);}",
    " col=min(col,vec3(.5))*.47;",
    " c*=underG(p.xz);if(uSnow>.01&&uAimG.y>0.){float g=(abs(length(p.xz-vec2(0.,uAimG.x))-uAimG.y*.9)-.13)/.085;c*=1.-.60*uSnow*exp(-g*g);}",
    " vec2 bd2=p.xz-uBall.xz;float bl=exp(-dot(bd2,bd2)*2.2/(1.+uBall.y*.25))*.55/(1.+uBall.y*.12);c*=1.-bl;{vec3 pq=uPt.xyz-p;float pr=dot(pq,pq);c+=min(col,vec3(.5))*uPtC*uPt.w*1.7/(1.+pr*uPtK);}c+=vec3(1.,.50,.14)*uHot*.05*exp(-dot(bd2,bd2)*.30)/(1.+uBall.y*.4);return c;}",
    // the shade on the grass lies on the tips of the blades and sinks between them, so that a sharp edge is ragged
    DIM,
    // The rings on the field (uRing: how far down it, how wide, how strong) are a line of paint on the blades, a hand wide: lit like the other paint and never brighter, ragged where the blades part, in the shade with the rest. Where two cross, the stronger one shows
    "uniform vec4 uRing[16];uniform vec3 uRingC[16];uniform int uRingN;vec3 ringed(vec3 c,vec3 p){if(uRingN<1||abs(p.x)>5.)return c;vec2 gx=dFdx(p.xz),gy=dFdy(p.xz);float wz=p.z+uZ,ds=length(p-uCam),near1=smoothstep(26.,9.,ds),g=texture(uGrass,vec2(p.x*.97-wz*.08,wz)*.31+.13).r,g0=texture(uGrass,vec2(p.x,wz)*.155).r,best=0.;vec3 bc=c;",
    " for(int i=0;i<uRingN;i++){vec4 R=uRing[i];vec2 d=vec2(p.x,p.z-R.x);float l=length(d),e=abs(l-R.y);if(e>.6)continue;vec2 n=d/max(l,.01);float a=.5*(abs(dot(n,gx))+abs(dot(n,gy)))+.004,w=max(.048,a*1.1);e+=(g-.42)*.075*near1;float k=smoothstep(w+a,w-a,e)*R.z;if(k>best){best=k;bc=uRingC[i];}}",
    " if(best<.004)return c;best*=mix(1.,smoothstep(.10,.44,g*.6+g0*.4),.75*near1);bc=mix(bc,vec3(.085,.105,.135),uSnow*step(.45,min(bc.r,bc.b)));return mix(c,bc*(uSkyA*.9+uKeyC*.80+uFillC*.42)*(.78+.5*g0)+bc*.07*uBlack,best);}",
    "uniform mat4 uVP;uniform vec4 uFire;uniform vec3 uHotAt;vec3 dim(vec3 c,vec3 p){c=ringed(c,p);if(uShare.x<.5)return c;vec2 hq=p.xz-uHotAt.xz;vec3 hot=vec3(1.,.62,.1)*uHot*.10*exp(-dot(hq,hq)*.12)/(1.+uHotAt.y*.4);vec2 fq=p.xz-uFire.xz;float fire=uFire.w*exp(-dot(fq,fq)*.075);c*=1.+vec3(1.35,.38,0.)*fire;float ds=length(p-uCam),wz=p.z+uZ;vec2 g=p.xz;if(ds<30.)g+=vec2(.070,.026)*(texture(uGrass,vec2(p.x*.97-wz*.08,wz)*.31+.13).r-.55)*smoothstep(30.,10.,ds)*(1.-.7*uSnow);",
    " vec4 h=uVP*vec4(g.x,0.,g.y,1.);float m=shaded(h.xy/h.w*.5+.5,p.z);if(m>.995)return c+hot;vec3 q=p-uPt.xyz;m=mix(m,1.,clamp(uPt.w*exp(-dot(q,q)*.05)+fire*1.5,0.,1.));",
    " float lu=dot(c,vec3(.3,.6,.1)),mean=dot(uSkyA*.9+uKeyC*.86+uFillC*.42,vec3(.3,.6,.1))*(.076+.030*pow(.5+.5*cos((wz-22.)*.142800),2.)*smoothstep(30.,8.,abs(abs(p.x)-14.)));c*=pow(clamp(mean/max(lu,1e-3),.5,2.),(1.-m)*.7*smoothstep(3.2,2.3,lu/mean));float x=FILM_X*max(dot(c,vec3(.3,.6,.1)),1e-4),y=m*x*(FILM_A*x+FILM_B)/(x*(FILM_C*x+FILM_D)+FILM_E),a2=FILM_A-FILM_C*y,b2=FILM_B-FILM_D*y;return c*((sqrt(b2*b2+4.*a2*FILM_E*y)-b2)/(2.*a2*x))*mix(vec3(1.),vec3(.88,1.01,1.20),1.-m)+hot;}",      // the film (POST_F) deepens a shade on dark grass and all but wipes it off white paint and snow. This is its curve turned round, so that the part of the light that is left above is what the picture shows, on any ground
    // the crowd: somebody in nearly every seat, each in front of the one behind. fan: one of the 32 people (r shirt, g skin, b hair)
    "vec4 fan(float k,vec2 u,vec2 gx,vec2 gy){if(u.x<.015||u.x>.985||u.y<.004||u.y>.99)return vec4(0.);vec2 c=vec2(.0625,.5);return textureGrad(uFans,(vec2(mod(k,16.),floor(k/16.))+u)*c,gx*c,gy*c);}",
    "vec3 shirtOf(float h,float t,float g){return h<.03+g?vec3(.40,.245,.042)*(.45+.55*t):h<.62?vec3(.022,.022,.026)*(.7+2.4*t*t):h<.84?vec3(.40,.41,.43)*(.45+.65*t):h<.90?vec3(.060,.075,.115)*(.6+t):h<.95?vec3(.105,.095,.085)*(.6+t):h<.98?vec3(.20,.045,.035):vec3(.50,.33,.22);}",
    "vec3 skinOf(float h){return h<.70?mix(vec3(.52,.31,.215),vec3(.38,.215,.14),h*1.43):h<.86?vec3(.21,.115,.070):vec3(.10,.055,.036);}",
    // the marks on the field are sprayed on the grass, not laid over it: matt gold round what would send the ball on, in four long strokes, matt red round what would stop it, in short ones,
    // where a dive would land, what a fire or a bounce in the snow leaves behind, and the ball's own shades, one from each bank of lights.
    // uSpot: how far up the field, half across, half along, how strong (above 0 good, below 0 bad, beyond 1 either way a dive would hit it now)
    "uniform vec4 uSpot[12],uScar[4],uAim,uWave,uBallAt,uGlow;uniform vec3 uLift;uniform vec2 uBallR;uniform int uSpots,uScars;uniform float uPlain;",
    "float mkBox(vec2 q,vec2 h){float r=min(h.x,h.y);vec2 e=abs(q)-h+r;return length(max(e,0.))+min(max(e.x,e.y),0.)-r;}",
    "float blades(vec2 w,vec2 gx,vec2 gy){return textureGrad(uGrass,vec2(w.x*.97-w.y*.08,w.y)*.31+.13,vec2(gx.x*.97-gx.y*.08,gx.y)*.31,vec2(gy.x*.97-gy.y*.08,gy.y)*.31).r;}",      // the same blades that turf() draws
    "vec3 marked(vec3 c,vec3 p){vec2 gx=dFdx(p.xz),gy=dFdy(p.xz),wp=vec2(p.x,p.z+uZ);vec3 W=uSkyA*.9+uKeyC*.86+uFillC*.42;float open=smoothstep(.030,.105,dot(c,vec3(.3,.6,.1))/dot(W,vec3(.3,.6,.1)));",
    " for(int i=0;i<uScars;i++){vec4 S=uScar[i];vec2 q=vec2(p.x,p.z-S.x);if(abs(q.y)>S.y*1.9||abs(q.x)>S.y*1.9)continue;float gr=blades(wp,gx,gy);vec3 wet=vec3(.020,.025,.012)*(.45+1.4*gr)*W;if(S.z<1.5){float e=length(q)/S.y+(vn(wp*1.5+S.x)-.5)*.62+(vn(wp*5.5)-.5)*.30;",
    "   c=mix(c,wet,uSnow*.9*smoothstep(1.55,1.15,e));c=mix(c,vec3(.013,.012,.011)*(.35+1.3*gr)*W,.93*smoothstep(1.06,.50,e));c+=vec3(1.5,.20,.014)*pow(vn(wp*7.+3.),7.)*2.2*S.w*smoothstep(1.,.4,e);}",
    "  else{float e=length(q/vec2(S.y*.40,S.y*1.15))+(vn(wp*3.1)-.5)*.9+(gr-.5)*.7;c=mix(c,c*vec3(.80,.84,.90),uSnow*S.w*smoothstep(1.5,.9,e));c=mix(c,vec3(.052,.080,.026)*(.4+1.3*gr)*W,uSnow*S.w*.72*smoothstep(1.0,.30,e));}}",
    " for(int i=0;i<uSpots;i++){vec4 S=uSpot[i];vec2 q=vec2(p.x,p.z-S.x);if(abs(q.y)>S.z+1.5||abs(q.x)>S.y+1.5)continue;float d=abs(mkBox(q,S.yz)-.62);vec2 u=normalize(q/S.yz/S.yz+1e-4);float fw=abs(dot(u,gx))+abs(dot(u,gy));if(d>.22+fw*2.)continue;",
    "  float k=min(abs(S.w),1.),on=clamp(abs(S.w)-1.,0.,1.),n=.5,gr=.5,w=max(.060+.014*on,fw*.75),t=fract(atan(q.y/S.z,q.x/S.y)*(S.w>0.?.63662:1.2732)),ga=S.w>0.?.085:.21,ge=fw*.12/max(S.y,1.)+.012;if(uPlain<.5){n=vn(wp*1.3)*.6+vn(wp*3.7)*.4;gr=blades(wp,gx,gy);}",
    "  float cut=smoothstep(ga-ge,ga+ge,.5-abs(t-.5)),b=smoothstep(w+fw*.5+.010,w-fw*.5-.010,d)*cut*min(1.,.090/w),h=smoothstep(w+.095+fw*.5,w+.020,d)*smoothstep(ga-.030-ge,ga-.012,.5-abs(t-.5))*min(1.,.16/w);if(uAim.w>0.){float o=smoothstep(uAim.y+.12,uAim.y+.40,length(vec2(p.x,p.z-uAim.x)));b*=o;h*=o;}",
    "  c*=1.-.27*h*k;b*=mix(.62+.38*smoothstep(.12,.44,gr+n*.55-.22),1.,on);c=mix(c,(S.w>0.?vec3(.60,.350,.040):vec3(.44,.040,.026))*W*(.62+.70*gr),b*k*.95);}",
    // where a dive would come down: the chevron of the scoreboard, sprayed on the grass with its point to the camera, so that nobody takes it for the ring where the ball lands by itself
    " if(uAim.w>0.){vec2 q=vec2(p.x,p.z-uAim.x);float R=uAim.y;if(length(q)<R*2.+.6){vec2 u=normalize(uCam.xz-vec2(0.,uAim.x)),ut=vec2(sin(uAim.z),cos(uAim.z));float k2=u.x*ut.y-u.y*ut.x,ac=abs(u.x*q.y-u.y*q.x)/abs(k2),al=(q.x*ut.y-q.y*ut.x)/k2,fa=abs(dot(u,gx))+abs(dot(u,gy)),fc=abs(dot(ut,gx))+abs(dot(ut,gy)),fw=fa+fc*1.6,d=abs(al-R*(.95-1.6*ac/R)),w=max(.27*R,fw*.9),",
    "   e=smoothstep(R*1.02+fc,R*1.02-fc,ac),b=smoothstep(w+fw*.5,w-fw*.5,d)*e,h=smoothstep(w+.16+fw,w+fw*.4,d)*smoothstep(R*1.10+fc,R*1.10-fc,ac),gr=blades(wp,gx,gy),sh=mix(.45,1.,open);",
    "   c*=1.-.34*h*(1.-uSnow)*uAim.w;c=mix(c,mix(vec3(.86,.88,.86)*W*sh*(.80+.34*gr),vec3(.020,.022,.028)*W,uSnow),b*uAim.w*.94);}}",
    " if(uWave.z>0.){float d=(length(vec2(p.x,p.z-uWave.x))-uWave.y)/uWave.w;c*=1.+uWave.z*exp(-d*d)*mix(-.13,.15,smoothstep(-.7,.7,d));}",
    " if(uBallAt.w>0.&&uBallAt.y<8.){vec2 q=p.xz-uBallAt.xz;float h=max(uBallAt.y,0.),R=uBallR.y;if(dot(q,q)<(2.*R+.95*h)*(2.*R+.95*h)){float k=1.,bl=.030+.085*h,fd=smoothstep(8.,5.,h);vec2 H=vec2(.66,1.1)*R;for(int i=0;i<3;i++){vec2 o=(i==0?vec2(-.50,.37):i==1?vec2(.36,.20):vec2(.06,-.36))*h;",
    "   k*=1.-(i==0?.52/(1.+.14*h):.21)*fd*smoothstep(1.,max(H.x-bl,0.)/(H.x+bl),length((q-o)/(H+bl)));}k*=1.-.42*smoothstep(.60,.05,h)*smoothstep(1.,.30,length(q/(R*vec2(.80,1.25)+.03)));k=mix(1.,k,uBallAt.w);c*=mix(vec3(k),pow(vec3(k),vec3(1.25,1.05,.70)),uSnow);}}",
    " if(uGlow.w>0.){vec3 d=uGlow.xyz-p;float r2=dot(d,d);vec3 al=min(c/W,vec3(.42));c=c*(1.-.46*min(uGlow.w*.30,1.)/(1.+r2*.0060)*mix(vec3(1.),vec3(1.05,1.25,1.75),uSnow))+al*mix(vec3(1.,.165,.010),vec3(.62,.27,.035),uSnow)*uGlow.w*(1./(1.+r2*.0085)+.55/(1.+r2*.10));}return c;}",
    "#define turf(p) marked(turf(p),p)",
    "vec3 hairOf(float h,vec3 sh){return h<.34?vec3(.020,.020,.024):h<.55?vec3(.58,.35,.04):h<.70?vec3(.040,.024,.014):h<.80?vec3(.17,.105,.045):h<.86?vec3(.32,.31,.30):h<.93?sh:vec3(.018,.013,.010);}",
    // what the crowd stands on (SEAT_V has the people): the steps, 1.84 yards under the face that is drawn, looked up along the line of sight, so they stay put as the ball goes by
    // lettering on a wall or a board: like art(), but the slopes are taken before anything is left out, or a thin box shows round every sign
    "vec4 signs(vec2 q,vec4 r){vec2 uv=r.xy+q*r.zw,ax=dFdx(uv),ay=dFdy(uv);if(q.x<.02||q.y<.05||q.x>.98||q.y>.95)return vec4(0.);return textureGrad(uArt,uv,ax,ay);}",
    SEATS,
    typeof SEAT_V === "string" ? "const float HEAD0=1.84;const bool CROWD=false;" : "const float HEAD0=0.;const bool CROWD=true;",
    // How a stand is built. All of it is worked out along the eye's own line, so what stands up does stand up. sD: that line (along the stand, up, into it). sC: the slope. sE: how far something a yard above the steps is shifted on them. sF: how much of a yard a point of the picture covers.
    // sT: 0 the lower stand, 1 the upper. sN, sA: the nearest aisle and where it runs. sW: the walk along the middle. sB: where the way in ends. HEAD0: how far under the drawn face the steps are; sG, sQ: a way in to be put here (wayIn), and how much of it shows past the people in front: main() does it last, when the crowd's own workings are off the table. hA and the rest: a lit passage to be seen here (hall), and how much of it is left uncovered: there is one place for that too, at the very end. Nested inside one another these made the whole program, grass and all, run at half speed. CROWD: whether the people are painted here or stand on the steps as bodies of their own (SEAT_V)
    "uniform sampler2D uFeed;uniform vec4 uFeedAt;uniform float uEase;float sG=0.,hA=0.,hN;vec4 sQ,hS;vec3 hR,hD,hK;vec3 sD;vec2 sC,sE,sF;float sN,sA,sW,sB;bool sI;float thin(float d,float w,float a){a=a*.75+.0001;return (1.-smoothstep(w-a,w+a,abs(d)))*min(1.,w/(a*.7));}",
    "vec2 stand(vec2 q){sT=step(59.,q.y);sC=sT<.5?vec2(.8497,.5272):vec2(.8096,.5870);sD=vP-uCam;sD=vP.x<0.?vec3(sD.z,sD.y,-sD.x):vec3(-sD.z,sD.y,sD.x);sD.z=max(sD.z,.02);sE=vec2(sD.x,sD.z*sC.x+sD.y*sC.y)*sC.x/max(sD.z*sC.y-sD.y*sC.x,.001)+vec2(0.,sC.y);",
    " sF=vec2(fwidth(q.x),fwidth(q.y)/sE.y);q+=sE*HEAD0;sN=floor(q.x/13.4+.5);vec2 a=aisle(q.x,vP.x<0.?uEnd:1e9);sA=a.x;sI=a.y>.5;sW=sT<.5?8.55:65.55;sB=sW+2.6/sC.y;return q;}",
    // what shows there: steps, their tops from above and their faces from below, a pale bench on every row, and two short steps to a row in an aisle
    "vec3 under(vec2 q){float ai=abs(q.x-sA),b=q.y-sW,n=ai<.70?2.:1.,k=.95/n,f=fract(q.y/k),fy=sF.y*sE.y;bool lev=false;if(b>0.&&b<1.9){lev=true;f=b/1.9;}else if(sT<.5&&q.y<1.9){lev=true;f=q.y/1.9;}if(lev)k=1.9;vec2 T=k*sC;float y=f*T.y+sD.y*(1.-f)*T.x/sD.z,tr=smoothstep(sF.y,-sF.y,y),tx=clamp(f+sD.z*f*T.y/max(-sD.y,.001)/T.x,0.,1.),ry=clamp(y/T.y,0.,1.),far=smoothstep(.20,.50,fy/k);",
    " vec3 c=lev?mix(vec3(.105,.103,.100)*(.45+.55*ry)*(.85+.15*step(.04,fract(q.x/3.35))),vec3(.058,.057,.056),tr):n>1.5?mix(vec3(.034,.034,.037)*(.55+.45*ry),vec3(.050,.049,.050),tr)+vec3(.090,.070,.028)*mix(smoothstep(.72,.90,ry),smoothstep(.20,.06,tx),tr):mix(vec3(.011,.011,.013)+vec3(.075,.077,.081)*smoothstep(.72,.80,ry),mix(vec3(.020,.020,.022),vec3(.120,.123,.129),smoothstep(.56,.64,tx)),tr);",
    " c=mix(c,lev?vec3(.080,.079,.077):n>1.5?vec3(.048,.046,.043):vec3(.042,.043,.045),far);c*=.66+.68*vn(q*vec2(2.3,5.));float up=max(tr,.35*far);if(uSnow>.01)c=mix(c,vec3(.40,.445,.51)*(.75+.35*vn(q*vec2(3.1,2.3))),uSnow*up*.80);return c*(1.-.42*uRain*(1.-uSnow))+uRain*up*uFillC*.030;}",
    // a pipe rail h0 yards high along the stand, on posts every two yards, seen over whatever is behind it
    "float pipe(vec2 q,float s0,float h0){float h=(q.y-s0)/sE.y;if(h<-.1||h>h0+.2)return 0.;return max(max(thin(h-h0,.028,sF.y),.7*thin(h-h0*.52,.018,sF.y)),.8*thin((fract((q.x-sE.x*h)/2.)-.5)*2.,.024,sF.x)*step(h,h0))*(1.-smoothstep(.5,1.5,sF.y));}",
    "vec3 ledge(vec3 c,float x,float y,float a){if(uRain+uSnow<.01)return c;float w=fwidth(y);c=c*(1.-.40*uRain*(1.-uSnow))+uRain*(1.-uSnow)*uFillC*.020*vn(vec2(x*5.,y*.7));return mix(c,vec3(.40,.445,.51)*spill(x,vP.y,vP.x<0.?uEnd:1e9),uSnow*.92*smoothstep(a-w,a+w,y+.05*vn(vec2(x*1.7,3.))));}",      // snow along the top of a wall, from the height a up; in the rain the wall is wet
    // the lamps shine out over the field, so the air in front of the upper stand and under the roof is darker than the air below: takes that much of the haze away again before fog() puts it on
    "vec3 thinair(vec3 c){float f=1.-exp(-length(vP-uCam)*uFogD);f=f*f*.9+f*.1;return c-uFog*.62*smoothstep(13.,36.,vP.y)*f/(1.-f);}",
    // The people in the stands are worked out, not looked up in a picture. Each row is an upright plane, and what the eye's line meets on it is found from the way a man is put together: so everybody stands straight in the picture however slanted the stand is seen.
    // box: how much of a point f wide is covered by something w to each side of a middle that is d away. The edges are as soft as the point is wide, so nothing crawls and a row of heads stays a row of heads far off
    "float box(float d,float w,float f){return clamp((min(d+f*.5,w)-max(d-f*.5,-w))/f,0.,1.);}",
    "vec4 h42(vec2 p){vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099));q+=dot(q,q.wzxy+33.33);return fract((q.xxyz+q.yzzw)*q.zywx);}",
    // what people have on. g: how much gold there is in this block: some new, more of it washed and faded. The rest black, greys, off-white, denim, brown and a little red
    "vec3 cloth(float h,float t,float g){if(h<g)return mix(vec3(.40,.245,.045),vec3(.43,.33,.155),t)*(.70+.40*fract(t*7.));h=(h-g)/(1.-g);",
    " return h<.42?vec3(.021,.0205,.022)*(.8+2.2*t*t):h<.57?vec3(.098,.095,.097)*(.45+t):h<.69?vec3(.44,.425,.385)*(.62+.45*t):h<.78?vec3(.040,.051,.080)*(.6+t):h<.88?vec3(.105,.080,.055)*(.5+t):h<.91?vec3(.17,.036,.032)*(.7+.5*t):h<.95?vec3(.070,.090,.062):vec3(.19,.20,.215);}",
    // Somebody. x: across from the middle of him, y: down from the top of his head, f: how much of a yard a point covers across and up, a, b: his own chances, arm: 0 both down, 1 one up, 2 both up. Comes back with how much of the point he covers
    "vec4 body(float x,float y,vec2 f,vec4 a,vec4 b,float g,float arm){",
    " float cold=max(uRain,uSnow),tn=(a.z-.5)*1.7,near=smoothstep(.085,.045,f.x),wd=(.90+.20*b.z)*mix(1.,.84,abs(tn)),d=y-.268,po=step(b.w,.27)*uRain*(1.-uSnow);bool hood=b.x<.03+.31*cold||po>.5,lng=!hood&&b.x>.78,cap=!hood&&b.x>.46&&b.x<.76;",
    " vec3 sh=cloth(a.x,a.w,g),sk=skinOf(b.y),hr=b.x<.40?vec3(.022,.017,.014):b.x<.60?vec3(.055,.032,.018):fract(b.x*29.)<.35?vec3(.20,.125,.055):fract(b.x*29.)<.55?vec3(.24,.235,.225):vec3(.040,.025,.016),kc=fract(b.x*41.)<.27?vec3(.40,.25,.05):fract(b.x*41.)<.43?vec3(.42,.42,.41):fract(b.x*41.)<.60?vec3(.10,.10,.105):vec3(.020,.020,.023);",
    " if(po>.5)sh=a.w<.50?mix(sh,vec3(.22,.225,.23),.55):a.w<.74?vec3(.30,.225,.075):a.w<.84?vec3(.060,.085,.130):vec3(.045,.045,.050);",
    " vec4 o=vec4(0.);x-=(a.z*7.-floor(a.z*7.)-.5)*.24*clamp(.85-y,-.4,.85);",
    // shoulders that slope from the neck, arms down, and the lap
    " float r0=clamp(d/.135,0.,1.),wt=(d<0.?.052:.055+.158*sqrt(r0)+.048*smoothstep(.10,.50,d)*(1.+.35*po))*wd*mix(1.,.74,smoothstep(.72,1.05,y)*(1.-po)),ct=box(x,wt,f.x)*smoothstep(.18-max(.01,f.y*.5),.18+max(.01,f.y*.5),y);",
    " if(ct>.003){float n=clamp(x/wt,-1.,1.),zz=sqrt(1.-n*n),li=.40+.40*zz+.16*n*sign(tn)*abs(tn)+.42*smoothstep(.15,.02,d)*smoothstep(-.02,.03,d);li*=1.-.46*exp(-x*x*150.)*smoothstep(.13,.0,d);",
    "  if(near>.0)li*=mix(1.,(1.-.44*smoothstep(.030,.0,abs(abs(x-.012*tn)-wt*.64))*smoothstep(.13,.30,d))*(1.+.20*sin(x*33.+y*15.+a.y*40.)*sin(y*24.-x*13.+a.w*30.)),near);",
    "  vec3 c=sh*li;c=mix(c,(b.z<.5?vec3(.036,.044,.066):b.z<.8?vec3(.022,.022,.025):vec3(.105,.088,.062))*(.40+.75*smoothstep(1.02,.86,y)*zz)*(1.-.75*near*smoothstep(.035,.015,abs(x))),smoothstep(.80,.88,y));",
    "  if(near>.0&&d>.2){float bs=step(cold,.3)*step(.62,fract(a.y*17.)),fd=step(.5,fract(a.y*9.))*smoothstep(.060,.035,abs(d-.33-.16*x*(a.w<.5?1.:-1.)))*step(abs(x),wt*.82),dn=bs*smoothstep(.20,.24,d)*step(d,.46)*step(wt*.66,abs(x));c=mix(c,mix(sh*(li+.14),sk*(.42+.42*zz),bs),near*.8*fd);c=mix(c,sk*(.45+.42*zz),near*.8*dn*(1.-fd));",
    // a number or a word across the front of a black shirt, here and there
    "   if(a.x>g&&a.x<g+.40*(1.-g)&&fract(a.w*13.)<.22&&po<.5)c=mix(c,vec3(.34,.22,.05)*li,near*.75*smoothstep(.075,.06,abs(x-.02*tn))*smoothstep(.115,.095,abs(d-.215))*step(.25,fract(d*13.+.2)));}",
    "  c=mix(c,vec3(.40,.445,.51)*1.1,uSnow*step(fract(a.w*23.),.62)*smoothstep(.060,.015,d-.10*r0*r0)*smoothstep(-.03,.0,d));o=vec4(c,1.)*ct;}",
    // the head: hair, a cap, a hood, and the face under it
    " float hx=x-(a.y-.5)*.045,ey=(y-.136)/.142,wh=(hood?.112:.088)*sqrt(max(0.,1.-ey*ey));if(lng)wh=max(wh,.100*sqrt(clamp(y/.10,0.,1.))*smoothstep(.40,.33,y));if(hood&&y>.13)wh=max(wh,.118*step(y,.30));",
    " float ch=box(hx,wh,f.x)*smoothstep(-f.y*.6,f.y*.6,y);if(ch>.003){float n=clamp(hx/max(wh,.02),-1.,1.),zz=sqrt(1.-n*n),hl=cap?.118:hood?.085:.074,top=.55+.75*smoothstep(.13,.01,y);vec3 c=(hood?sh:lng||!cap?hr:mix(kc,hr,smoothstep(hl,hl+.02,y)))*top*(.55+.45*zz);",
    "  float fc=box(hx-tn*.030,(hood?.054:.063)*sqrt(max(0.,1.-pow((y-.155)/.115,2.))),f.x)*smoothstep(hl-f.y*.5,hl+f.y*.5+.008,y);vec3 fa=sk*(.50+.42*zz)*(1.-.62*smoothstep(.225,.285,y));if(cap)fa*=1.-.55*smoothstep(.165,.125,y);if(near>.0)fa*=1.-near*.24*smoothstep(.016,.006,abs(y-.150));c=mix(c,fa,fc);",
    "  c=mix(c,vec3(.40,.445,.51)*1.15,uSnow*step(fract(a.w*23.),.62)*smoothstep(.060,.030,y));o=mix(o,vec4(c,1.),ch);}",
    " if(arm>.5&&y<.42){float sg=arm>1.5?sign(x+.0001):a.y<.5?1.:-1.,p=fract(a.y*(sg>0.?37.:53.)+a.z*7.),tp=-.38+.24*p,v=(.33-y)/(.33-tp),ca=box(x*sg-.160-(.03+.17*fract(p*7.))*v+.05*sin(v*3.1416)*(p-.6),mix(.060,.037,clamp(v,0.,1.)),f.x)*smoothstep(tp-f.y*.5,tp+f.y*.5+.012,y);",
    "  o=mix(o,vec4(mix(sh*(.55+.40*v),sk*(.52+.28*v),smoothstep(-.03,.03,v-(cold<.3&&a.w*9.-floor(a.w*9.)<.35?.30:.84))),1.),ca);}",
    " return o;}",
    // too far off to tell anybody apart, a crowd is still never one even colour. Specks fixed in the stand, each a little wider than a point of the picture and upright on it, fainter the more people one of them holds
    "vec3 speck(vec3 c,vec2 q,vec2 gx,vec2 gy){vec2 vx=vec2(gx.x,gy.x),vy=vec2(gx.y,gy.y);float ly=max(length(vy),.001),s=dot(vx,vy)/(ly*ly),fx=abs(gx.x*gy.y-gx.y*gy.x)/ly/.52,ky=exp2(max(0.,ceil(log2(ly/.95*1.5)))),lx=max(0.,log2(fx*1.7)),l0=floor(lx),R=q.y/(.95*ky)-.5,r0=floor(R),fy=smoothstep(.2,.8,R-r0);vec2 o=vec2(0.);",
    " for(int i=0;i<4;i++){float l=l0+float(i&1),r=r0+float(i>>1),k=exp2(l),X=(q.x-s*(q.y-(r+.5)*.95*ky))/(.52*k),x0=floor(X),fr=smoothstep(.20,.80,X-x0),a=h21(vec2(x0,r+l*37.+ky*11.)),b=h21(vec2(x0+1.,r+l*37.+ky*11.));o+=(mix(vec2(a,fract(a*57.31)),vec2(b,fract(b*57.31)),fr)-.5)*((i&1)==0?1.-(lx-l0):lx-l0)*(i<2?1.-fy:fy)/sqrt(k*ky);}",
    " c*=exp2(o.x*3.3+o.y*2.3-.12);float m=dot(c,vec3(.3,.6,.1));c=mix(c,m*vec3(1.30,.98,.48),clamp(o.x*3.,0.,.6));return mix(c,m*vec3(1.03,.99,.99),clamp(max(o.y,-o.x)*2.,0.,.65));}",
    // bare concrete: even in tone, with a fine grain, and thin streaks straight down where water has come over an edge, darkest where they start. x: along it, y: down from that edge, in yards
    "float conc(float x,float y){float w=fwidth(x),n=vn(vec2(x*3.1,y*.20+3.));return (.95+.07*vn(vec2(x*.23,y*.3+9.))+.06*(vn(vec2(x,y)*7.)-.5)*(1.-smoothstep(.05,.2,w)))*(1.-.24*smoothstep(.58,.92,n)*exp(-max(y,0.)*.60)*(1.-smoothstep(.25,.8,w)));}",
    // a lit passage behind an opening W to each side and H high, seen from r on its face along the line d: a ceiling of soft light, walls that darken toward the floor, the hall it comes out in, and people on their way. n: which one, f: what a point of the picture covers there
    "vec3 hall(vec3 r,vec3 d,float W,float H,float n,vec2 f){d.xy=mix(d.xy,vec2(1e-3),vec2(lessThan(abs(d.xy),vec2(1e-3))));float t2=((d.y>0.?H:0.)-r.y)/d.y,t3=((d.x>0.?W:-W)-r.x)/d.x,t4=6./d.z,t=min(t2,min(t3,t4));vec3 h=r+d*t,c;",
    " if(t==t4)c=mix(vec3(.44,.39,.31)*mix(.40,1.,h.y/H),vec3(1.10,1.,.82),smoothstep(H-.42,H-.20,h.y));",
    " else if(t==t3)c=vec3(.40,.375,.335)*(.34+.66*h.y/H)*(1.-.40*exp(-h.y*4.))*(1.-.30*exp(-(H-h.y)*5.));",
    " else if(d.y>0.)c=vec3(.42,.395,.345)+vec3(.95,.89,.76)*smoothstep(W*.95,W*.25,abs(h.x));",
    " else c=vec3(.135,.128,.115)+vec3(.16,.14,.11)*smoothstep(.55,.0,abs(h.x));",
    " float ck=d.z/max(length(d.xz),.001);for(int i=2;i>=0;i--){vec4 a=h42(vec2(n*3.7+float(i)*1.9,n+7.)),b=h42(vec2(n*2.3+float(i)*5.1,n+17.));if(a.y>.80)continue;float tz=(.8+float(i)*1.9)/d.z;if(tz>t+.05)continue;vec3 q=r+d*tz;vec4 s=body((q.x-(a.x-.5)*1.5*W)*ck,1.84+.10*b.x-q.y,f,a,b,.2,0.);c=mix(c,s.rgb/max(s.a,.01)*.34+.014,s.a);}return c;}",
    // the way in: a notch in the slope with a level floor, an opening at its back under a thin slab, a low concrete kerb down each side and a pipe rail on it. The lamp in the passage lights the notch: bright beside the opening, dark in the corners and out toward the seats
    // asks for a passage at this point of the picture: the walls round it are drawn with nothing in it, and main() adds it
    "void seen(vec3 r,vec3 d,float W,float H,float n,vec2 f,vec3 light,float a){hR=r;hD=d;hS=vec4(W,H,f);hN=n;hK=light;hA=a;}",
    "vec4 wayIn(vec2 q,vec2 f){const float W=1.75,H=2.42;vec2 u=vec2(q.x-sA,q.y-sW);float D1=2.6*sC.x/sC.y,fy=sF.y*sE.y,n=sN*2.+sT;vec4 o=vec4(0.);vec3 day=spill(q.x,vP.y,vP.x<0.?uEnd:1e9),con=vec3(.176,.175,.171),glo=vec3(1.,.90,.74)*(1.-.40*uBlack)*(.55+.40*h11(n*1.3));",
    " float m=smoothstep(W+sF.x,W-sF.x,abs(u.x))*smoothstep(-fy,fy,u.y)*smoothstep(fy,-fy,q.y-sB);if(m>.003){vec3 p=vec3(clamp(u.x,-W,W),max(u.y,0.)*sC.y,min(max(u.y,0.)*sC.x,D1-.01));float sx=abs(sD.x)<1e-4?1e-4:sD.x,tb=(D1-p.z)/sD.z,tf=sD.y<0.?-p.y/sD.y:1e9,ts=((sx>0.?W:-W)-p.x)/sx,t=min(tb,min(tf,ts));vec3 h=p+sD*t,c,L=vec3(0.,H-.2,D1+.7)-h;",
    "  float E=3.9/(1.+.55*dot(L,L)),cn=1.-.38*exp(-h.y*4.);",
    "  if(t==tb){if(h.y<H&&abs(h.x)<1.32){c=vec3(0.);seen(vec3(h.xy,0.),sD,1.45,H,n,f,glo*1.15,1.);}else c=con*(day*.8+glo*E*.42)*conc(h.x+n*5.,2.6-h.y)*(1.-.38*exp(-(W-abs(h.x))*4.))*cn*(1.-.5*smoothstep(.10,.0,abs(abs(h.x)-1.38)));}",
    "  else if(t==tf)c=vec3(.120,.119,.116)*(day*.7+glo*E*.62)*(1.-.38*exp(-(W-abs(h.x))*4.))*(.92+.16*vn(h.xz*5.));",
    "  else c=con*(day*.55+glo*E)*conc(h.z+n*3.,2.-h.y)*cn*(1.-.38*exp(-(D1-h.z)*4.));",
    // somebody coming up the steps, or standing at the rail
    "  float ck=sD.z/length(sD.xz);for(int i=0;i<2;i++){vec4 a=h42(vec2(n*1.7+float(i)*3.1,n+31.)),b=h42(vec2(n*2.9+float(i)*7.7,n+43.));if(a.y>(i==0?.55:.8))continue;float tt=((i==0?3.1:1.2)-p.z)/sD.z;if(tt<0.||tt>t+.01)continue;vec3 g=p+sD*tt;vec4 s=body((g.x-(a.x-.5)*2.4)*ck,1.84+.10*b.x-g.y,f,a,b,.2,0.);c=mix(c,s.rgb/max(s.a,.01)*(day*1.1+glo*(i==0?.45:.12)),s.a);hA*=1.-s.a;}",
    "  o=vec4(c,m);}",
    // the slab over the opening, a third of a yard thick, and the two kerbs: the top in the light, the side in the shade
    " float h=(q.y-sB)/sE.y,x=q.x-sE.x*h-sA,a=smoothstep(-sF.y,sF.y,h)*smoothstep(.34+sF.y,.34-sF.y,h)*smoothstep(W+.18+sF.x,W+.18-sF.x,abs(x));if(a>.003){o=mix(o,vec4(con*day*conc(x+n*3.,.34-h)*(.92+.45*smoothstep(.24,.34,h))+con*glo*.10*smoothstep(.10,.0,h),1.),a);hA*=1.-a;}",
    " float rl=0.,sh=sE.x*.30;for(int i=0;i<2;i++){float s=i==0?-1.:1.,e0=s*W,e1=s*(W+.17),lo=min(e0,e1),hi=max(e0,e1),in0=step(-.05,u.y-sE.y*.15)*step(u.y-sE.y*.15,sB-sW+.1);a=in0*smoothstep(min(lo,lo+sh)-sF.x,min(lo,lo+sh)+sF.x,u.x)*smoothstep(max(hi,hi+sh)+sF.x,max(hi,hi+sh)-sF.x,u.x);if(a>.003){o=mix(o,vec4(con*day*(.70+.50*smoothstep(lo+sh-sF.x,lo+sh+sF.x,u.x)*smoothstep(hi+sh+sF.x,hi+sh-sF.x,u.x)),1.),a);hA*=1.-a;}",
    "  float xr=s*(W+.085),y1=u.y-sE.y*1.08;rl=max(rl,max(thin(u.x-sE.x*1.08-xr,.030,sF.x),.6*thin(u.x-sE.x*.68-xr,.018,sF.x))*step(0.,y1)*step(y1,sB-sW));float hp=(u.x-xr)/(abs(sE.x)<.02?.02:sE.x),yp=u.y-sE.y*hp;if(hp>.28&&hp<1.08)rl=max(rl,.7*thin(yp-1.23*clamp(floor(yp/1.23+.5),0.,4.),.028,sF.y*sE.y)*step(.12,abs(sE.x)));}",
    " if(h>.3&&h<1.3&&abs(x)<W+.12)rl=max(rl,max(thin(h-1.12,.028,sF.y),max(.6*thin(h-.74,.018,sF.y),.7*thin((fract(x/1.17+.5)-.5)*1.17,.024,sF.x)*step(h,1.12))));rl*=1.-smoothstep(.4,1.2,sF.y);hA*=1.-rl;return mix(o,vec4(vec3(.31,.31,.325)*day,1.),rl);}",
    "vec3 crowd(vec3 p,vec2 q,float up){vec2 gx=dFdx(q),gy=dFdy(q);q=stand(q);",
    // T: one row, into the stand and up. m, k: how much the eye's line climbs, and how far it goes along the stand, for a yard into it. gs: how much of each row shows over the one in front of it. fx, fy: what a point of the picture covers on an upright row
    " vec2 T=.95*sC;float s=q.y-60.*sT,R=s/.95,m=sD.y/sD.z,k=sD.x/sD.z,gs=max(T.y-T.x*m,.05),ck=1./sqrt(1.+k*k),fx=max(abs(gx.x-gx.y*sC.x*k)+abs(gy.x-gy.y*sC.x*k),.002),fy=(abs(gx.y)+abs(gy.y))*gs/.95,ai=abs(q.x-sA),e=vP.x<0.?uEnd:1e9;",
    " float blk=sN-step(q.x,sA),hb=h21(vec2(blk,7.+sT*3.)),g=(hb>.83?.62:mix(.05,.36,hb*1.2))+(vn(vec2(q.x*.21,q.y*.30))-.5)*.12,mad=step(.02,uCheer);bool one=fx>.09||uEase>.5;",
    " vec3 col=vec3(0.);float al=0.,alw=0.;vec2 F=fullness(p.y);float far=max(smoothstep(.50,1.,fx/.52),smoothstep(.50,1.,fy/gs));",
    " if(CROWD&&far<.99){",
    // some blocks are on their feet, most sit, with somebody getting up here and there. The first row whose heads reach this high, then the ones behind it, until nothing shows between them
    "  float feet=step(h21(vec2(blk,3.+sT*5.)),mix(.30,.10,sT)),HM=2.03+.40*mad,pr=.55*T.x*m,r=max(ceil(R-(HM-pr)/gs),0.);",
    "  for(int i=0;i<7;i++){if(al>.985||r>R||r>mix(24.5,28.5,sT))break;if(r*.95+60.*sT<sW)alw=al;float h=(R-r)*gs+pr,X=q.x+(r+.55-R)*T.x*k,ph=h11(r*1.73+sT*9.+.5),c0=X/.52+ph,i0=floor(c0-.5);",
    "   for(int j=0;j<2;j++){if(j==1&&one)break;float n=one?floor(c0):(j==0)==(k>0.)?i0:i0+1.,x=(n+.5-ph)*.52;vec4 a=h42(vec2(n,r+61.*sT+3.));bool st=fract(a.z*57.)<.05||abs(x-sA)<.76;float lat=(X-x-(a.y-.5)*(uEase>.5?.07:.17))*ck,arm=a.w<.022+.40*uCheer?(a.w<.008+.27*uCheer?2.:1.):0.,rch=arm>.5?.42:0.;if(abs(lat)>.31+rch*.35+fx||h>(st||feet+mad>.5?1.96+mad*.12:1.46)+rch+fy)continue;",
    "    vec4 b=h42(vec2(n+177.,r+61.*sT+29.));float upp=st?1.:max(feet*step(.10,b.w),clamp((uCheer*1.3-b.z)*4.,0.,1.)),H=mix(1.36,1.84,upp)*(.90+.15*b.z)*(b.w>.94?.80:1.)+mad*uCheer*.10*abs(sin(uT*(5.5+2.5*a.z)+a.w*40.))+.010*sin(uT*(1.2+a.z)+a.w*30.),y=H-h;",
    "    if(y<-rch-fy||vacant(abs(x-sA),sI?1.:0.,x,r,fract(a.x*7.+b.y),F))continue;",
    "    if(b.w<.45)a.x=h21(vec2(floor(n/3.+ph*5.),floor(r*.5)+61.*sT+7.));vec4 t=body(lat,y,vec2(fx*ck,fy)*1.25,a,b,g,arm);t.rgb*=mix(.30,1.,smoothstep(.20,1.05,h))*(.92+.66*fract(b.w*7.));if(b.y>.985)t.rgb+=vec3(.75,.85,1.)*(.10+1.2*uBlack)*smoothstep(.06,.04,length(vec2(lat-.03,y-.40)))*t.a;col+=(1.-al)*t.rgb;al+=(1.-al)*t.a;}",
    "   r+=1.;}",
    "  if(al<.985)col+=(1.-al)*(r>R?under(q):vec3(.020,.019,.021));}",
    " else if(!CROWD)col=under(q);",
    " if(CROWD&&far>0.){vec3 mean=mix(vec3(.070,.066,.066),vec3(.150,.118,.070),clamp(.10+g*1.6,0.,1.));col=mix(col,speck(mean*(.80+.42*vn(vec2(q.x*.33,R*.3))),q,gx,gy),far);}",
    // colour drains out of a crowd with every row, as the light does
    " col=mix(vec3(dot(col,vec3(.3,.6,.1))),col,CROWD?mix(1.,.50,clamp(p.y/37.,0.,1.)):1.);",
    // from far off the aisles are only a thinning of the crowd. Near by each has a pipe rail up the middle, on posts, with a gap every few rows to cross by
    " float cov=smoothstep(.70+sF.x,.70-sF.x,ai)*min(1.,1.4/max(sF.x,.01));if(CROWD)col=mix(col,vec3(.040,.039,.040),cov*.62*far);",
    " float s1=q.y-sE.y*.98,s0=1.9*floor(q.y/1.9),hy=(q.y-s0)/sE.y;float rail=thin(q.x-sE.x*.98-sA,.030,sF.x)*step(.62,mod(s1,3.8))+.8*thin(q.x-sE.x*hy-sA,.026,sF.x)*step(hy,.98)*step(.62,mod(s0+.7,3.8));col*=1.-.45*thin(q.x-sA,.07,sF.x);rail*=1.-smoothstep(.5,1.6,sF.x);float wk=step(.8,ai);rail=max(rail,max(pipe(q,sW,1.)*wk,pipe(q,sW+1.9,.95)*(sI?step(2.0,ai):wk))*(1.-alw));rail=max(rail,sT<.5?pipe(q,0.,1.05):pipe(q,60.,1.35));col=mix(col,vec3(.30,.30,.32),clamp(rail,0.,1.));",
    " vec3 c2=col*spill(q.x,p.y,e)*(p.y<17.?mix(.98,.42,smoothstep(1.5,13.5,p.y)):mix(.55,.66,smoothstep(19.,30.,p.y)));if(sI&&ai<4.&&q.y>sW-.2&&q.y<sB+3.){sG=1.-al*step(q.y,sB);sQ=vec4(q,fx*ck,fy);}",
    " vec2 fi=vec2(floor(q.x/.64),floor(R));float tw=h21(fi+floor(uT*7.+h21(fi)*9.)*3.1);if(CROWD)c2+=vec3(1.,.97,.9)*step(.99980-.0010*uCheer,tw)*smoothstep(.45,.1,length(vec2(fract(q.x/.64)-.5,fract(R)-.5)))*5.*(1.-uBlack);",
    " if(CROWD)c2+=uBlack*vec3(.13,.15,.18)*far*.5;return thinair(c2);}",
    // a suite behind glass: a real room, with a ceiling of lights, a bar at the back and people at the window
    "vec3 suite(vec2 q){float H=4.4,hh=2.44,dp=4.6,bl=floor(q.x/14.4),bx=q.x-bl*14.4,hb=h11(bl*1.31+4.);vec3 cut=hb<.2?vec3(3.6,7.2,10.8):hb<.4?vec3(7.2,10.8,14.4):hb<.6?vec3(4.8,9.6,14.4):hb<.8?vec3(2.4,7.2,14.4):vec3(3.6,6.,10.8);float ir=step(cut.x,bx)+step(cut.y,bx)+step(cut.z,bx),lo=ir<.5?0.:ir<1.5?cut.x:ir<2.5?cut.y:cut.z,W=(ir<.5?cut.x:ir<1.5?cut.y:ir<2.5?cut.z:14.4)-lo;",
    " float u=bx-lo,y=(q.y-.385)*H,id=bl*4.+ir,h=h11(id+4.),h2=h11(id*1.7+9.),h3=h11(id*2.9+2.);vec3 d=normalize(vP-uCam);vec3 ro=vec3(clamp(u,.003,W-.003),clamp(y,.003,hh-.003),0.),rd=vec3(vP.x<0.?d.z:-d.z,d.y,max(abs(d.x),.02));",
    " float tx=((rd.x>0.?W:0.)-ro.x)/(abs(rd.x)<1e-4?(rd.x>0.?1e-4:-1e-4):rd.x),ty=((rd.y>0.?hh:0.)-ro.y)/(abs(rd.y)<1e-4?(rd.y>0.?1e-4:-1e-4):rd.y),tz=dp/rd.z,t=min(tx,min(ty,tz));vec3 a=ro+rd*t;",
    " float hw=h11(floor(id/3.)*2.3+6.);vec3 warm=hw<.45?vec3(1.,.80,.54):hw<.75?vec3(1.,.90,.73):hw<.9?vec3(.80,.91,1.):vec3(.62,.70,1.);float on=h<.25?.07:.50+.60*fract(h*7.);vec3 wal=mix(vec3(.30,.24,.18),vec3(.17,.18,.20),step(.55,h2))*(.7+.5*h3),c;",
    " if(t==ty){if(rd.y>0.){vec2 cell=h3<.4?vec2(1.2,1.5):h3<.7?vec2(1.8,1.8):vec2(2.4,9.);vec2 g=(fract(a.xz/cell)-.5)*cell;float lp=h3<.4?smoothstep(.16,.05,length(g)):h3<.7?smoothstep(.31,.27,max(abs(g.x),abs(g.y))):smoothstep(.09,.05,abs(g.x))*step(abs(a.z-2.3),1.7);c=vec3(.26)*warm+warm*(h3<.4?1.5:h3<.7?1.:1.2)*lp;}else c=vec3(.085,.062,.046);}",
    " else if(t==tz){c=wal*(.7+.4*vn(a.xy*3.));c=mix(c,vec3(.10,.055,.03),step(a.y,.95)*step(.3,h2));c+=warm*.30*smoothstep(.10,.0,abs(a.y-.98))*step(.3,h2);",
    "  float ns=floor(h11(id*3.1+1.)*2.7);for(float i=0.;i<ns;i+=1.){float sw=.5+.9*h11(id*5.3+i*3.),sx=W*(ns<1.5?.25+.5*h2:.27+.46*i);vec2 g=vec2(a.x-sx,a.y-1.72);if(abs(g.x)<sw*.5&&abs(g.y)<sw*.29){float sc=floor(uT/(2.5+3.*h11(id+i))+h*9.);vec3 tv=mix(mix(vec3(.105,.135,.075),vec3(.095,.090,.095),smoothstep(-.02,.06,g.y/sw-.04)),mix(vec3(.12,.15,.22),vec3(.27,.23,.18),h11(sc*1.7+id)),step(.45,h11(sc+id*3.)));c=tv*(.65+.95*vn(g*vec2(4.,5.)/sw+sc*5.+vec2(uT*.7,0.)))/max(on,.38);}}}else c=wal*1.1*(.8+.3*a.y/hh);",
    " c*=warm*(.40+.65*exp(-a.z*.24));vec2 gx=dFdx(q)*vec2(1.,H),gy=dFdy(q)*vec2(1.,H);",
    " vec2 pf=vec2(length(vec2(gx.x,gy.x)),length(vec2(gx.y,gy.y)));float ck=rd.z/length(rd.xz);for(int i=1;i>=0;i--){float dz=i==0?.35:1.9;vec3 b=ro+rd*(dz/rd.z);if(b.x<.10||b.x>W-.10)continue;float k=floor(b.x/.72),hp=h21(vec2(id*7.+k,float(i)+3.));if(hp>(i==0?.14+.40*h2:.30))continue;vec4 a1=h42(vec2(id*7.+k,float(i)+13.)),b1=h42(vec2(id*3.+k,float(i)+57.)),f=body((fract(b.x/.72)-.5-.25*(a1.y-.5))*.72*ck,1.66+.18*b1.z-b.y,pf,a1,b1,.30,0.);c=mix(c,f.rgb/max(f.a,.01)*warm*(i==0?1.2:1.6)+.004,f.a);}",
    " c*=on*.50*(1.-.60*uBlack);float gl=pow(1.-max(abs(d.x),0.),4.);vec3 day=spill(q.x,16.,vP.x<0.?uEnd:1e9);c=c*(1.-.5*gl)+uKeyC*(.012+.05*gl)+uFillC*.05*pow(max(0.,1.-abs(fract(q.x/44.)-.5)*2.6),6.);",
    // the posts between them, a thin bar every 1.2 yards, and in front of the glass a rail and a row of people in the seats outside
    " float wx=fwidth(q.x)+.01,wy=fwidth(y);c=mix(vec3(.085,.085,.092)*day,c,smoothstep(.09,.09+wx,min(u,W-u)));c=mix(c,vec3(.10,.10,.11)*day,thin((fract(u/1.2+.5)-.5)*1.2,.022,wx)*.7);",
    " {float k=floor(q.x/.70),hp=h21(vec2(k,3.7));if(hp<.62&&y<.95){vec4 a1=h42(vec2(k,9.)),b1=h42(vec2(k,83.)),f=body((fract(q.x/.70)-.5-.3*(a1.y-.5))*.70*ck,.78+.16*b1.z-y,pf,a1,b1,.30,0.);c=mix(c,f.rgb/max(f.a,.01)*day*1.25,f.a);}c=mix(c,vec3(.34,.34,.36)*day,max(thin(y-.60,.03,wy),.6*thin((fract(q.x/2.4)-.5)*2.4,.025,wx)*step(y,.60)));}",
    " return c;}",
    // the underside of the roof. e: how far something hanging a yard below the sheet is shifted on it. Beams from the back wall to the edge, lighter ribs across them, a lamp in every other bay; what light there is comes up off the field, so it dies away toward the back
    "vec3 canopy(vec2 q){float v=q.y*14.14;vec3 d=vP-uCam;d=vP.x<0.?vec3(d.z,d.y,-d.x):vec3(-d.z,d.y,d.x);vec2 e=vec2(d.x,-d.z)/max(d.y+.143*d.z,.04*d.z);float fx=fwidth(q.x),fv=fwidth(v),in0=1.-q.y;",
    " vec3 up=(uKeyC*vec3(.35,.38,.33)+uFillC*.16)*mix(1.,.085,smoothstep(-.05,.85,in0))+uSkyA*mix(.62,.12,in0);vec3 c=vec3(.225,.228,.238)*(.84+.24*vn(vec2(q.x*.31,v*.8))+.06*sin(q.x*21.)*(1.-smoothstep(.05,.16,fx)));",
    " float far=smoothstep(.25,.9,fv/1.77),hp=(ceil(v/1.77)*1.77-v)/max(-e.y,.05),hf=fv/max(-e.y,.05);c*=mix(mix(.62,1.18,smoothstep(.26+hf,.26-hf,hp))*(1.-.35*smoothstep(.05,.0,hp)),.80,far);",
    " float k=e.x>0.?floor(q.x/7.333):ceil(q.x/7.333),hr=(q.x-k*7.333)/(abs(e.x)<.02?(e.x<0.?-.02:.02):e.x),hx=fx/max(abs(e.x),.05),D=.70+.35*in0,on=smoothstep(D+hx,D-hx,hr);c=mix(c,vec3(.200,.203,.212)*(.62+.38*smoothstep(0.,.25,hr)),on);c=mix(c,vec3(.36,.365,.38),smoothstep(D-.17-hx,D-.17+hx,hr)*on*min(1.,.2/hx));c*=1.-.45*thin(q.x-k*7.333-e.x*D-.35*sign(e.x),.22,fx);",
    " vec2 lp=vec2((fract(q.x/14.667+.25)-.5)*14.667,v-9.)-e*.35;float r=length(lp/vec2(1.,.6)),lit=step(.25,h11(floor(q.x/14.667+.25)));c=c*(up+vec3(1.,.90,.72)*.30*exp(-dot(lp,lp)*.16)*lit*(1.-.6*uBlack));return c+vec3(1.,.93,.80)*.80*lit*exp(-r*r*5.)*(1.-.7*uBlack);}",
    "void main(){int k=int(vK.x+.5);vec3 c;vec2 q=vK.yz;",
    " if(k==0)c=turf(vP);",
    " else if(k==2)c=crowd(vP,q,vP.y/40.);",
    " else if(k==1){float sm=abs(fract(q.x/2.)-.5)*2.;c=vec3(.024,.023,.024)*(.45+uSkyA*3.+uKeyC*(.55+.55*smoothstep(0.,1.,q.y)))*(.72+.28*smoothstep(1.,.90,sm))*(.85+.3*vn(vec2(q.x*2.3,q.y*5.)));c+=uKeyC*.018*smoothstep(.12,.0,abs(q.y-.80))*smoothstep(1.,.8,sm);float u=fract((q.x-(vP.x<0.&&uEnd<1e8?uEnd:0.))/30.);vec4 t=signs(vec2((u-.32)/.36,1.-(q.y-.22)/.60),vec4(0.,.875,1.,.125));c=mix(c,vec3(.66,.40,.035)*(.45+uKeyC*.55),t.a);c+=vec3(.50,.30,.02)*smoothstep(.05,.02,abs(q.y-.96));c=ledge(c,q.x,q.y*1.35,1.27);}",
    " else if(k==3){if(q.y>.385&&q.y<.94)c=suite(q);else if(q.y>=.94){c=vec3(.10,.10,.108)*(uSkyA*1.4+uKeyC*.42)*(.85+.3*vn(vec2(q.x*1.7,q.y*40.)));}else{",
    "  c=vec3(.040,.040,.045)*(uSkyA+uKeyC*.5);float s=fract((q.x-(vP.x<0.&&uEnd<1e8?uEnd:0.))/40.),led=smoothstep(.335,.325,q.y)*smoothstep(.015,.025,q.y);float t=signs(vec2((s-.29)/.42,1.-q.y/.34),vec4(0.,.875,1.,.125)).a;float dot1=1.-.07*smoothstep(.46,.5,abs(fract(q.x*.9)-.5))*(1.-smoothstep(.12,.5,fwidth(q.x)));c=mix(c,(vec3(.016,.012,.010)+vec3(1.10,.67,.055)*t+vec3(.62,.37,.025)*smoothstep(.03,.0,abs(q.y-.035)))*dot1*(.86+.34*exp(-abs(fract(q.x/110.-uT*.11)-.5)*16.)),led);if(q.y>.345)c=ledge(c,q.x,q.y*4.4,1.55);}}",
    // the underside of the balcony
    " else if(k==4){c=vec3(.150,.150,.156)*conc(q.x,(1.-q.y)*3.)*(1.-.5*smoothstep(.06,.0,abs(fract(q.x/7.333)-.5)*7.333))*(uSkyA*.8+uKeyC*mix(.10,.20,q.y));vec2 g=vec2((fract(q.x/3.6)-.5)*3.6,(q.y-.38)*3.);c+=vec3(1.,.86,.62)*step(.22,h11(floor(q.x/3.6)))*(1.4*smoothstep(.16,.08,length(g))+.05*exp(-dot(g,g)*1.6))*(1.-.7*uBlack);}",
    " else if(k==10){c=thinair(canopy(q));k=4;}",
    " else if(k==11){c=vec3(.33,.335,.35)*(.94+.08*vn(vec2(q.x*.35,q.y*3.)))*(1.-.30*smoothstep(.05,.0,abs(fract(q.x/3.667)-.5)*3.667))*(1.-.45*smoothstep(.16,.06,q.y))*(uSkyA*1.1+(uKeyC*.34+uFillC*.20)*(.8+.2*cos((q.x-22.)*6.28318/44.)));c=mix(c,vec3(.40,.445,.51)*(uSkyA+uKeyC*.5),uSnow*smoothstep(.80,.86,q.y+.12*vn(vec2(q.x*1.3,2.))));k=4;}",
    " else if(k==13){c=vec3(.12,.122,.13)*(.92+.12*vn(q*vec2(.5,6.)))*(1.-.25*smoothstep(.06,.0,abs(fract(q.x/.9)-.5)*.9)*(1.-smoothstep(.15,.5,fwidth(q.x))));c=mix(c,vec3(.40,.445,.51)*(.8+.3*vn(q*vec2(.4,5.))),uSnow*.92)*(uSkyA*1.7+uKeyC*.10);c+=uRain*uSkyA*.10;k=4;}",
    // the wall behind the top row: joints, streaks of old rain, a pipe and a vent here and there, a doorway where one is needed, never quite evenly, with a lit passage behind it, and people standing along it
    " else if(k==12){stand(vec2(0.,60.));float y=q.y*4.,n=floor(q.x/13.),hh=h11(n*1.9+3.),x=q.x-n*13.-3.-7.*h11(n+3.),W=fract(hh*7.)<.3?1.45:.80,H=2.35,e=vP.x<0.?uEnd:1e9,wx=fwidth(q.x),wy=fwidth(y);vec3 li=spill(q.x,37.,e);c=vec3(.150,.150,.156)*conc(q.x,3.95-y)*(1.-.40*smoothstep(.05,.0,abs(fract(q.x/3.667)-.5)*3.667))*(1.-.30*smoothstep(3.30,3.95,y))*li*1.2;",
    "  c=mix(c,vec3(.085,.086,.090)*li,.8*thin(y-3.05,.055,wy));{vec2 v=vec2((fract(q.x/29.+.31)-.5)*29.,y-2.55);c=mix(c,vec3(.040,.041,.044)*li*(1.+.8*step(.5,fract(v.y*7.))*(1.-smoothstep(.03,.12,wy))),smoothstep(.62+wx,.62,abs(v.x))*smoothstep(.27+wy,.27,abs(v.y)));}",
    "  float open=hh<.86?1.:0.;if(uEnd<1e8&&vP.x<0.&&uEnd-q.x<8.)open=0.;float dl=h11(n*2.3+1.),dr=open*smoothstep(W+wx,W-wx,abs(x))*smoothstep(H+wy,H-wy,y);vec3 dc=mix(vec3(1.,.86,.66),vec3(.88,.94,1.),step(.72,dl))*(1.-.45*uBlack)*(dl<.18?.12:.30+.34*fract(dl*5.));float ck=sD.z/length(sD.xz);",
    "  if(open>.5&&abs(x)<W+.6){c=mix(c,vec3(.060,.060,.064)*li,smoothstep(W+.14+wx,W+.14,abs(x))*smoothstep(H+.14+wy,H+.14,y));if(dr>.003){c*=1.-dr;seen(vec3(clamp(x,-W+.01,W-.01),clamp(y,.01,H-.01),0.),sD,W,H,n*1.7+90.,vec2(wx*ck,wy),dc,dr);}}c+=open*dc*.030*exp(-x*x*.16-y*.30)*(1.-dr);",
    "  float kk=floor(q.x/.80);vec4 a=h42(vec2(kk,5.3)),b=h42(vec2(kk,71.));if(a.y<.17&&y<2.1){vec4 s=body((q.x-(kk+.3+.4*a.z)*.80)*ck,1.74+.17*b.z-y,vec2(wx*ck,wy),a,b,.25,0.);c=mix(c,s.rgb/max(s.a,.01)*li*1.9,s.a);hA*=1.-s.a;}c=thinair(c);k=4;}",
    // the front of the upper stand: a clean cast band with a drip edge, a joint every seven yards, small drains with a streak under each, and on one length in three a fan of black and gold cloth
    " else if(k==9){float y=q.y*1.8,e=vP.x<0.?uEnd:1e9,wx=fwidth(q.x),wy=fwidth(y),n=floor(q.x/7.333),x=q.x-n*7.333;vec3 li=spill(q.x,19.6,e)*1.25;c=vec3(.215,.213,.207)*conc(q.x,1.66-y)*(1.-.40*smoothstep(.05,.0,min(x,7.333-x)))*(.80+.20*smoothstep(.0,.35,y));c*=mix(1.,.62,smoothstep(.07,.03,abs(y-.36)));c*=1.-.55*smoothstep(1.52,1.66,y)*step(y,1.67);c=mix(c,vec3(.27,.268,.262),smoothstep(1.66-wy,1.66+wy,y));",
    "  float dx=abs(fract(q.x/6.+.21)-.5)*6.;c*=1.-.85*smoothstep(.075+wx*.5,.05,length(vec2(dx,y-.56)))*min(1.,.1/max(wx,.01));c*=1.-.22*smoothstep(.10,.02,dx)*smoothstep(.56,.50,y)*(1.-smoothstep(.1,.35,wx));",
    "  if(h11(n*3.1+.7)<.36&&(vP.x>0.||uEnd>1e8||(n+1.)*7.333<uEnd-1.)){float s=(x-3.667)/2.3,cx=clamp(floor(s+.5),-1.,1.);vec2 u=vec2((s-cx)*2.3/1.14,(1.60-y)/1.08);float r=length(u),an=atan(u.x,max(u.y,.001)),w=wy*1.2,sc=1.-.05*abs(sin(an*9.)),in0=smoothstep(sc+w,sc-w,r)*step(0.,u.y);vec3 cl=mix(vec3(.020,.020,.023),vec3(.37,.255,.080),smoothstep(.36-w,.36+w,r)*smoothstep(.70+w,.70-w,r));cl*=mix(.88,.62+.52*cos(an*27.+sin(r*3.)*.4),1.-smoothstep(.02,.08,wx))*(1.10-.35*r);c=mix(c,cl,in0);}",
    "  c=c*li+uSnow*vec3(.40,.445,.51)*.5*smoothstep(1.66,1.74,y)*li*.8;c=thinair(c);k=4;}",
    // the video board shows the game: last frame's picture close round the ball (uFeed; uFeedAt: where the ball was in it, and how much to show), as bright as lamps are, cooler than the field's own lights and never quite black, the mark in the corner, a black cabinet round it. It gives its own light, so the air in front of it hardly dims it
    " else if(k==17){vec2 u=vec2(q.x*31.,(1.-q.y)*16.),w=fwidth(u),n=(u-.7)/vec2(29.6,14.6),uv=uFeedAt.xy+(n-.5)*2.*uFeedAt.zw,g=vec2(length(vec2(dFdx(uv.x),dFdy(uv.x))),length(vec2(dFdx(uv.y),dFdy(uv.y))))*.27;c=vec3(0.);for(int i=0;i<4;i++)c+=min(texture(uFeed,uv+g*vec2(i<2?-1.:1.,(i&1)==0?-1.:1.)).rgb,vec3(1.2));c=pow(max(c*.25*1.7,vec3(0.))/.18,vec3(1.2))*.18;c=min(c,vec3(1.35))*vec3(.96,1.,1.07)+vec3(.0075,.0078,.0095);",
    "  vec2 lg=vec2((u.x-22.1)/7.4,(1.45+7.4*uArtLogo.w-u.y)/(7.4*uArtLogo.w));vec4 L=signs(lg,vec4(uArtLogo.xy,uArtLogo.z,uArtLogo.z*uArtLogo.w));c*=1.-(.45+.33*smoothstep(.15,.60,c.g))*smoothstep(1.5,-.6,length(max(abs(lg-.5)*vec2(7.4,7.4*uArtLogo.w)-vec2(3.2,1.3),0.)));c=mix(c,L.rgb*vec3(1.02,1.05,1.14),L.a);",
    "  vec2 s1=abs(fract(u)-.5);c*=1.-.04*max(smoothstep(.46,.5,s1.x)*(1.-smoothstep(.15,.6,w.x)),smoothstep(.46,.5,s1.y)*(1.-smoothstep(.15,.6,w.y)));c*=mix(1.-.45*uBlack,1.,step(uBlack,.01));vec2 ed=min(u,vec2(31.,16.)-u)-.7;c=mix(vec3(.010,.010,.012)*(uSkyA*3.+uKeyC*.8),c,smoothstep(-w.x,w.x,ed.x)*smoothstep(-w.y,w.y,ed.y));c=mix(c,fog(c,vP),.3);k=6;}",
    // its name over it: separate lit letters on a black strip
    " else if(k==14){vec2 u=vec2(q.x*31.,q.y*2.6);c=vec3(.014,.014,.016)*(uSkyA*3.+uKeyC*.8)*(.8+.3*vn(u*2.))*(1.-.5*smoothstep(.06,.0,abs(fract(u.x/3.1)-.5)*3.1));float t=signs(vec2(.5+(u.x-15.5)/15.2,.5-(u.y-1.3)/1.9),vec4(0.,.875,1.,.125)).a;c=mix(c,vec3(1.02,.96,.84)*(1.-.25*uBlack),t);c=mix(c,fog(c,vP),.7);k=6;}",
    // the open end of the stand: what holds the seats up, and the floors behind it, each a real space as deep as it looks
    " else if(k==15){float x=-vP.x,y=vP.y,w=fwidth(x)+fwidth(y),lo=1.35+(x-31.)*.6205,hi=19.6+(x-50.)*.725,dn=y<19.2&&x<53.?lo-y:max(hi,19.4)-y;vec3 d=vP-uCam,rd=vec3(-d.x,d.y,max(-d.z,.02));vec3 day=uSkyA*1.5+uKeyC*.045;",
    "  float bx=(x-38.3)/7.3,cx=floor(bx),u=(bx-cx)*7.3,fl=floor(y/4.6),v=y-fl*4.6;vec3 ro=vec3(clamp(u,.47,6.83),clamp(v,.47,4.58),0.);rd.xy=mix(rd.xy,vec2(1e-3),vec2(lessThan(abs(rd.xy),vec2(1e-3))));float tx=((rd.x>0.?6.85:.45)-ro.x)/rd.x,ty=((rd.y>0.?4.6:.45)-ro.y)/rd.y,tz=9./rd.z,t=min(tx,min(ty,tz));vec3 a=ro+rd*t;",
    "  float on=h21(vec2(cx,fl)+3.),wm=fl<.5||abs(fl-3.)<.5?1.:on<.55?.22:.05;vec3 lt=mix(vec3(1.,.78,.50),vec3(.85,.95,1.),step(.7,fract(on*7.)))*wm*(1.-.5*uBlack);c=t==tz?vec3(.34,.31,.27)*(.6+.6*vn(a.xy*1.3+on*9.))*(1.-.7*step(abs(a.x-2.-3.*on),.7)*step(a.y,2.3)):t==ty?(rd.y>0.?vec3(.16,.16,.165)+vec3(3.)*smoothstep(.22,.14,abs(fract(a.z/3.)-.5)*3.)*step(abs(a.x-3.65),1.):vec3(.15,.145,.135)):vec3(.22,.215,.20);",
    "  c=mix(c*(lt*(.20+.75*exp(-pow(a.z-4.,2.)*.06))+day*.30*exp(-a.z*.45)),vec3(.185,.181,.172)*day*(t==tx?.42:.60),smoothstep(1.,.85,a.z));for(int i=0;i<2;i++){vec3 b=ro+rd*((i==0?2.6:.9)/rd.z);float k2=floor(b.x/.85),hp=h21(vec2(k2+cx*11.,fl*3.+float(i)));if(wm<.5||hp>.34||b.x<0.||b.x>7.3)continue;vec4 f=fan(floor(hp*90.),vec2(fract(b.x/.85),(b.y-.45)/1.7),dFdx(vec2(x,y)/vec2(.85,1.7)),dFdy(vec2(x,y)/vec2(.85,1.7)));c=mix(c,(shirtOf(hp*2.9,.5,.05)*f.r+vec3(.34,.21,.14)*f.g+.02*f.b)*(lt*.40+day),f.a);}",
    "  if(x>67.5&&x<74.8){float e=abs(y-mod(fl,2.)*4.6-fl*0.-(fl*4.6-mod(fl,2.)*4.6)-(mod(fl,2.)<.5?u:7.3-u)*.63);c=mix(c,vec3(.17,.168,.16)*(lt*.30+day),smoothstep(.24+w,.24,e));c=mix(c,vec3(.30,.30,.32)*(lt*.25+day),smoothstep(.03+w,.03,abs(e-1.3))*step(fl*4.6,y));}",
    "  c=mix(c,vec3(.30,.30,.32)*day,max(thin(v-1.55,.03,w),.7*thin(v-1.05,.02,w))*step(.5,fl)*(1.-smoothstep(.1,.5,w)));vec3 con=vec3(.185,.181,.172)*(.75+.40*vn(vec2(x*.7,y*1.1)));c=mix(c,con*day*1.15,max(smoothstep(.22+w,.22,abs(v-.22)),smoothstep(.45+w,.45,min(u,7.3-u))));",
    "  float bm=smoothstep(1.75+w,1.75,dn);c=mix(c,vec3(.13,.132,.14)*day*(.55+.45*smoothstep(1.75,.6,dn)),bm);c=mix(c,con*day*1.1,smoothstep(.62+w,.62,dn+.30*abs(fract(x/.81)-.5)));if(y>37.&&x>74.)c=con*day;k=4;}",
    " else if(k==16){vec2 u=q,w=fwidth(u);vec2 b=abs(fract(u/vec2(3.1,2.4))-.5)*vec2(3.1,2.4);c=vec3(.040,.041,.045)*(.65+.6*h21(floor(u/vec2(3.1,2.4)+.5)));c=mix(c,vec3(.018),max(thin(1.55-b.x,.03,w.x),thin(1.2-b.y,.03,w.y)));c=mix(c,vec3(.085,.087,.093),max(thin(b.x,.11,w.x),thin((fract(u.y/4.8)-.12)*4.8,.09,w.y)));float dg=abs(abs(fract(u.x/6.2)-.5)*6.2-fract(u.y/4.8)*3.1)*.84;c=mix(c,vec3(.070,.072,.078),thin(dg,.07,w.x));vec2 l=(fract(u/vec2(9.3,4.8))-vec2(.5,.42))*vec2(9.3,4.8);c=c*(uSkyA*2.2+uKeyC*.06)+vec3(1.,.82,.55)*(.45*smoothstep(.26,.10,length(l))+.030*exp(-dot(l,l)*.6))*(1.-.6*uBlack);}",
    // the stairs at the end of the stand: an open concrete frame five yards wide with a landing every 4.6, each with a rail, a lamp, a lit way into the stand and somebody on it, and the flights between them. q.x: across the face, q.y: 0 the side toward the field, 1 and 2 the long ones
    " else if(k==18){vec3 d=vP-uCam;float W=q.y<.5?5.:14.,y=vP.y,fl=floor(y/4.6),v=y-fl*4.6,w=fwidth(y),wx=fwidth(q.x);d=q.y<.5?vec3(d.z,d.y,-d.x):vec3(-d.x,d.y,q.y<1.5?d.z:-d.z);d.z=max(d.z,.02);d.xy=mix(d.xy,vec2(1e-3),vec2(lessThan(abs(d.xy),vec2(1e-3))));",
    "  float hl=h11(fl*3.1+1.),ck=d.z/length(d.xz),D=q.y<.5?3.3:2.3;vec3 day=uSkyA*1.35+uKeyC*.055,lt=mix(vec3(1.,.82,.58),vec3(.95,.97,1.),step(.75,hl))*(.55+.45*fract(hl*7.))*(1.-.5*uBlack),con=vec3(.185,.183,.177);vec3 ro=vec3(clamp(q.x,.02,W-.02),clamp(v,.34,4.58),0.);",
    "  float tx=((d.x>0.?W:0.)-ro.x)/d.x,ty=((d.y>0.?4.6:.33)-ro.y)/d.y,tz=D/d.z,t=min(tx,min(ty,tz));vec3 h=ro+d*t,lp=vec3(q.y<.5?2.5:h.x<7.?1.7:12.3,4.3,1.5)-h;float E=.34+5./(1.+.75*dot(lp,lp));",
    "  if(t==ty&&d.y>0.)c=con*.8*lt*.45+lt*.62*exp(-dot(lp.xz,lp.xz)*1.1);else if(t==ty)c=con*.62*(lt*E*.40+day*.35);else c=con*(lt*E*.36+day*.30)*conc(h.x+fl*3.+q.y*9.,4.5-h.y);",
    // the way in from the landing
    "  float cx=q.y<.5?1.75:1.9;if(t==tz&&abs(h.x-cx)<1.05&&h.y<2.72){c=vec3(0.);seen(vec3(h.x-cx,h.y-.33,0.),d,1.05,2.39,fl*2.7+q.y*31.+200.,vec2(wx*ck,w),lt*1.5,1.);}",
    // the flights, seen from the side: a sloping slab with its steps, and a rail
    "  if(q.y>.5&&fl<8.){float up=mod(fl,2.)<.5?1.:-1.,s=clamp((up>0.?q.x-3.2:10.8-q.x)/7.6,0.,1.),ys=.33+s*4.6;if(q.x>3.2&&q.x<10.8){float m=smoothstep(.20+w,.20,abs(v-ys+.12-.09*abs(fract(s*13.)-.5)));c=mix(c,con*(lt*.30+day)*.95,m);hA*=1.-m;m=max(thin(v-ys-1.05,.03,w),.6*thin(v-ys-.62,.02,w));c=mix(c,vec3(.30,.30,.315)*(lt*.25+day),m);hA*=1.-m;}}",
    "  for(int i=0;i<2;i++){vec4 a=h42(vec2(fl*3.3+float(i)*1.7,q.y+211.)),b=h42(vec2(fl*5.1+float(i)*2.9,q.y+227.));if(a.y>.62)continue;float tt=(.5+1.2*float(i))/d.z;if(tt>t)continue;vec3 g=ro+d*tt;vec4 s=body((g.x-(q.y<.5?.9+3.2*a.x:.8+2.*a.x))*ck,2.17+.1*b.x-g.y,vec2(wx*ck,w),a,b,.25,0.);c=mix(c,s.rgb/max(s.a,.01)*(lt*.55+day),s.a);hA*=1.-s.a;}",
    "  float fr=max(smoothstep(.34+w,.34,v),smoothstep(.40+wx,.40,min(q.x,W-q.x)));float m=max(thin(v-1.42,.032,w),max(.6*thin(v-.90,.02,w),.5*thin((fract(q.x/1.05)-.5)*1.05,.02,wx)*step(v,1.42)))*(1.-smoothstep(.12,.4,w))*(q.y<.5?1.:step(abs(q.x-7.),7.)*step(3.8,abs(q.x-7.)));c=mix(c,vec3(.31,.31,.325)*day,m);hA*=(1.-m)*(1.-fr);",
    "  c=mix(c,con*day*1.2*conc(q.x+q.y*7.,v>.34?4.6-v:.34-v)*(1.+.35*smoothstep(.26,.33,v)*step(v,.34)),fr);if(y>38.6){c=con*day*1.15*conc(q.x,39.4-y);hA=0.;}k=4;}",
    // bare concrete at the end of a stand: q.y how much light it takes
    " else if(k==8){c=vec3(.185,.181,.172)*conc(q.x,vP.y<18.?14.-vP.y:37.-vP.y)*(1.-.35*smoothstep(.05,.0,abs(fract(q.x/3.65)-.5)*3.65));c*=spill(vP.z+uZ,vP.y,vP.x<0.?uEnd:1e9)*q.y;c=mix(c,vec3(.40,.445,.51)*spill(vP.z+uZ,vP.y,vP.x<0.?uEnd:1e9),uSnow*smoothstep(1.2,1.4,q.y)*.85);k=4;}",
    " else if(k==5){float z=vP.z+uZ;float r=abs(fract(z/9.)-.5)*9.;float panel=step(.06,fract(z/3.))*step(.04,fract(q.y*6.));c=vec3(.035,.034,.036)*(.6+.5*panel)*(.5+.5*vn(vec2(z*.8,q.y*30.)));float ring=smoothstep(.20,.12,r);c+=vec3(2.6,1.55,.10)*ring;c+=vec3(1.,.58,.05)*.16*exp(-r*.75);float run=exp(-abs(fract(z/60.-uT*1.6)-.5)*22.);c+=vec3(1.,.7,.2)*ring*run*3.;}",
    " else if(k==6){vec2 u=q;c=vec3(.010,.010,.012);vec4 L=art(vec2(.5+(u.x-.5)*1.5,.5+(u.y-.5)*(1.5*.36/uArtLogo.w)),vec4(uArtLogo.xy,uArtLogo.z,uArtLogo.z*uArtLogo.w));c=mix(vec3(.05,.036,.012),L.rgb*1.5,L.a);c*=.85+.15*step(.5,fract(u.y*90.));float e=min(min(u.x,1.-u.x)*2.8,min(u.y,1.-u.y));c+=vec3(1.6,1.,.06)*smoothstep(.03,.015,e);}",
    " if(k==0)c=dim(c,vP);",
    " if(sG>0.){vec4 w=wayIn(sQ.xy,sQ.zw);c=mix(c,thinair(w.rgb),w.a*sG);hA*=w.a*sG;}if(hA>.003)c+=hA*hK*hall(hR,hD,hS.x,hS.y,hN,hS.zw);",
    " if(k<5)c*=1.+uLift;if(uGlow.w>0.&&k>0&&k<5){vec3 d=uGlow.xyz-vP;float g=uGlow.w/(1.+dot(d,d)*.0016);c=c*(1.+g*vec3(.40,.05,-.10))+vec3(.028,.0056,.0004)*g;}",      // a fire on the field is seen on the wall and in the first rows
    " o=vec4(k==5||k==6?c:fog(c,vP),clamp(length(vP-uCam)*(k==2||k==3||k==4?1.45:1.)/300.,.004,1.));}"
  ].join("\n");
  // A camera at a game is open for a thousandth of a second, and in that time the grass goes by one or two pixels, not twelve. The last number of a pixel is how far off it is, which is what the lens blurs by: the grass is never nearer than this
  BIG_F = BIG_F.replace("clamp(length(vP-uCam)*", "clamp((k==0?max(1.,110./max(length(vP-uCam),.1)):1.)*length(vP-uCam)*");
  // Snow that has lain through a game, worked out once: a square of it eight yards on a side, which repeats without a seam. DRIFT1_F raises it: how high it stands where it has only settled (red, green) and where
  // it has been walked in (blue, alpha), in two numbers each, so that it is smooth. DRIFT_F puts it under the lights: red, the light on the settled snow; green, how much of the grass it hides; blue and alpha, the same for the trodden
  var DRIFT_H = HEAD + "in vec2 q;out vec4 o;uniform float uS;float H(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}float N(vec2 p,float P,float s){p*=P*.125;vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec2 a=mod(i,P)+s,b=mod(i+1.,P)+s;return mix(mix(H(a),H(vec2(b.x,a.y)),f.x),mix(H(vec2(a.x,b.y)),H(b),f.x),f.y);}float B(vec2 p,float P,float s){return abs(N(p,P,s)*2.-1.);}vec2 turn(vec2 d,float a){float C=cos(a),S=sin(a);return vec2(C*d.x-S*d.y,S*d.x+C*d.y);}";
  var DRIFT1_F = DRIFT_H + "vec2 pk(float h){h=clamp(h*8.,0.,1.)*255.;float i=floor(h);return vec2(i/255.,h-i);}" +
    "void main(){vec2 p=q*8.,w=p+.12*(vec2(N(p,32.,3.),N(p,32.,9.))-.5);float a=.050+.030*(N(p,12.,1.)-.5)+.040*(N(w,24.,4.)-.5)+.030*(B(w,40.,2.)-.4)+.016*(B(w,88.,5.)-.4)+.009*(B(w,176.,7.)-.4)+.005*(N(p,400.,11.)-.5),b=a*.5+.016+.040*(N(w,36.,12.)-.5)+.030*(N(w,64.,13.)-.5)+.017*(B(w,120.,15.)-.4)+.010*(N(p,280.,17.)-.5);" +
    // prints of shoes, heel and sole, with the snow pushed up round them; and where a foot slid, down to the grass
    " for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){for(int n=0;n<4;n++){vec2 c=floor(p*1.75)+vec2(i,j),m=mod(c,14.)+float(n)*31.;vec2 d=turn(p-(c+vec2(H(m+.3),H(m+.7)))/1.75,(H(m+1.1)-.5)*1.6+(H(m+2.3)>.8?1.5:0.));if(H(m+3.7)>.5)d.y=-d.y;float s=min(length((d-vec2(0.,.055))/vec2(.052,.090))-1.,length((d+vec2(0.,.105))/vec2(.040,.055))-1.)*.045,k=smoothstep(.010,-.010,s+.014*(N(p,176.,21.)-.5)),g=.45+.55*H(m+4.9);b=mix(b,.010+.022*(1.-g)+.013*(N(p,230.,23.)-.4),k*g*.9)+.012*g*exp(-(s-.020)*(s-.020)*3200.);}" +
    "  vec2 c=floor(p*.625)+vec2(i,j),m=mod(c,5.)+77.;if(H(m+.9)<.55){vec2 d=turn(p-(c+vec2(H(m+.3),H(m+.7)))/.625,(H(m+1.1)-.5)*1.3+(H(m+2.3)>.75?1.4:0.));float L=.15+.32*H(m+2.1),W=.030+.034*H(m+3.3),s=length(d/vec2(W,L))-1.+1.5*(N(p,150.,25.)-.5)+.6*(N(p,40.,26.)-.5);b*=1.-(.55+.40*H(m+6.1))*smoothstep(.35,-.45,s);d=(d-vec2(0.,L+.03))/vec2(W*1.7,.055);b+=.024*exp(-dot(d,d))*(.6+.8*N(p,176.,27.));}}" +
    " o=vec4(pk(a),pk(b));}";
  var DRIFT_F = DRIFT_H + "uniform sampler2D uC;uniform vec3 uKey;vec2 G(ivec2 t){vec4 c=texelFetch(uC,t&(int(uS)-1),0);return vec2(c.r+c.g/255.,c.b+c.a/255.)*.125;}" +
    "void main(){ivec2 t=ivec2(gl_FragCoord.xy);float e=8./uS,z=uS/1024.;vec2 h=G(t),gx=(G(t+ivec2(1,0))-G(t-ivec2(1,0)))/(2.*e),gz=(G(t+ivec2(0,1))-G(t-ivec2(0,1)))/(2.*e),lit=max(uKey.y-gx*uKey.x-gz*uKey.z,0.)/(sqrt(1.+gx*gx+gz*gz)*uKey.y),occ=vec2(0.),ao=vec2(0.),dir=normalize(uKey.xz);float rise=uKey.y/length(uKey.xz)*e;" +
    " for(int i=1;i<8;i++){float r=float(i)*1.4*z;occ=max(occ,smoothstep(vec2(0.),vec2(.006),G(t+ivec2(round(dir*r)))-h-rise*r));}for(int i=0;i<8;i++){vec2 u=vec2(cos(float(i)*.7854),sin(float(i)*.7854));ao+=max(G(t+ivec2(round(u*5.*z)))-h-.002,0.)+.7*max(G(t+ivec2(round(u*12.*z)))-h-.004,0.);}" +
    // the tips of blades that stick up through it, soft and short, thicker where it lies thin
    " vec2 sh=(.40+.60*lit*(1.-.75*occ))/(1.+ao*3.2),tip=vec2(0.),p=q*8.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 c=floor(p*36.)+vec2(i,j),m=mod(c,288.);vec2 d=turn(p-(c+vec2(H(m+.3),H(m+.7)))/36.,(H(m+1.1)-.5)*2.4)/vec2(.0068,.0165);float a=exp(-dot(d,d)),r=H(m+5.3);tip=max(tip,a*vec2(step(r,.05+.45*smoothstep(.046,.032,h.x)),step(r,.14+.55*smoothstep(.036,.012,h.y))));}" +
    " vec2 cv=vec2(1.,smoothstep(.003,.016,h.y))*(1.-.80*tip);o=vec4(sh.x*.5,cv.x,sh.y*.5,cv.y);}";

  // Dark blotches the size of a man's shade would be taken for it: the clouds and stains of the turf are held to a few parts in a hundred, and the grain of its picture is evened out over a foot
  BIG_F = BIG_F.replace("smoothstep(.42,.88,big)*.46)", "smoothstep(.42,.88,big)*.13)").replace("worn*.40)", "worn*.14)").replace("(.72+.56*tuft)*(.78+.44*g2.r)", "(.88+.24*tuft)*(.93+.14*g2.r)*1.17*pow(max(.12+4.6*pow(textureLod(uGrass,vec2(x,wz)*.155,4.6).r,2.),.2),-.85)");
  // A suite seen square on: a line of sight that runs a hair to the left was sent to the right-hand wall, a mile behind the camera, and a cosine a hair over 1 has no fourth root to it. The place hung in the window as a small black pill
  BIG_F = BIG_F.replace("(abs(rd.x)<1e-4?1e-4:rd.x)", "(abs(rd.x)<1e-4?(rd.x>0.?1e-4:-1e-4):rd.x)").replace("(abs(rd.y)<1e-4?1e-4:rd.y)", "(abs(rd.y)<1e-4?(rd.y>0.?1e-4:-1e-4):rd.y)").replace("pow(1.-max(abs(d.x),0.),4.)", "pow(max(0.,1.-abs(d.x)),4.)");
  var SKY_V = HEAD + "out vec2 q;void main(){q=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(q*2.-1.,.99999,1.);}";
  // The sky. Clouds are real volumes: a block of noise (PUFF) is carved into a layer of cloud with flat bases and lumpy tops, and a
  // ray is walked through it for every point of a wide map of the sky (HEAP), a strip of the map at a time. The map keeps, not colors, but how
  // much cloud, how much low sun gets to it and how much sky, so the same clouds serve at sunset, at dusk and at night. SKY then only looks things up.
  var PUFF_F = HEAD + [
    "in vec2 q;out vec4 o;uniform float uZ;uvec3 pc(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}",
    "vec3 h3(ivec3 i,int n){return vec3(pc(uvec3((i%n+n)%n)+uvec3(uint(n)*7u)))*(1./4294967295.);}",
    "float wor(vec3 p,int n){p*=float(n);vec3 f=fract(p);ivec3 i=ivec3(floor(p));float d=9.;for(int a=0;a<27;a++){ivec3 g=ivec3(a%3,(a/3)%3,a/9)-1;vec3 r=vec3(g)+h3(i+g,n)-f;d=min(d,dot(r,r));}return 1.-min(1.,sqrt(d));}",
    "float per(vec3 p,int n){p*=float(n);vec3 f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);ivec3 i=ivec3(floor(p));float s=0.;for(int a=0;a<8;a++){ivec3 g=ivec3(a&1,(a>>1)&1,a>>2);vec3 w=mix(1.-u,u,vec3(g));s+=w.x*w.y*w.z*dot(h3(i+g,n+64)*2.-1.,f-vec3(g));}return s;}",
    "void main(){vec3 p=vec3(q,uZ);float a=per(p,4)*.62+per(p,8)*.31+per(p,16)*.16+per(p,32)*.08,b=wor(p,4)*.58+wor(p,8)*.28+wor(p,16)*.14,c=wor(p,8)*.50+wor(p,16)*.32+wor(p,32)*.18,e=per(p+.37,6)*.55+per(p+.37,12)*.30+per(p+.37,24)*.15;",
    " o=vec4(clamp((b+a*.42-.47)*1.9+.5,0.,1.),clamp((c-.47)*1.5+.5,0.,1.),clamp(.5+a*.95,0.,1.),clamp(.5+e*1.1,0.,1.));}"
  ].join("\n");
  // uK0: how much cloud, how patchy, how big the patches, how thick the layer. uK1: how big a cloud, how drawn out, which way, how ragged. uK2: high thin cloud: how much, how big, which way; how dense the low cloud is.
  var ROUND = "const float RE=3200.;float reach(float s,float y){return 2.*y/(s+sqrt(s*s+2.*y*(1.-s*s)/RE));}";      // how far off a layer y up is met over the round earth; 1 is the height of the cloud bases
  var HEAP_F = HEAD + ROUND + [
    "in vec2 q;out vec4 o;uniform highp sampler3D uN3;uniform vec4 uTile,uAz,uK0,uK1,uK2,uK3;uniform vec2 uOff,uSeed;uniform float uSteps,uTex,uPix,uFine;uniform vec3 uLs;",
    "float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}",
    "vec2 turn(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c+p.y*s,p.y*c-p.x*s);}",
    "float cover(vec2 w){float b=vn(w*uK0.z)*.50+vn(w*uK0.z*2.3+17.)*.28+vn(w*uK0.z*.31+41.)*.42;return clamp(uK0.x+(b-.6)*uK0.y,0.,1.);}",
    // how far inside a cloud a place is: a flat base, a top that stands higher where there is more cloud, and lumps on lumps
    "vec3 at(vec2 w,float y){return vec3(w.x*uK1.y,y*uK0.w*1.15+dot(w,vec2(.23,.31)),w.y)*uK1.x;}",
    "float body(vec2 w,float y,float cv,float lod){float top=.30+.70*smoothstep(.10,.70,cv),k=cv*smoothstep(0.,.09,y)*(1.-smoothstep(top*.45,top,y));if(k<.02)return -1.;return textureLod(uN3,at(w,y),lod).r-1.+k;}",
    // the small lumps on the big ones, down to a few points of the picture across. They eat into a cloud and fray its edge, but none hangs in the air by itself
    "float lumps(vec3 z,float b,float cv,float fo){vec4 e=textureLod(uN3,z*2.9+.21,log2(max(1.,fo*2.9)));z+=(e.baa-.5)*uK3.z;float n=(e.g-.55)*.85+(textureLod(uN3,z*8.3+.53,log2(max(1.,fo*8.3))).g-.5)*.50+(textureLod(uN3,z*21.+.77,log2(max(1.,fo*21.))).g-.5)*.28;",
    " if(uFine>.5)n+=(textureLod(uN3,z*52.+.19,log2(max(1.,fo*52.))).g-.5)*.24;return clamp((b+n*uK1.w*(n>0.?smoothstep(-.10,.06,b):1.))*uK3.x*(.22+.78*smoothstep(.10,.42,cv)),0.,1.);}",
    // low down the layers are seen edge on, one behind another, and run together into a few long bars. p: round the sky, and up
    "float bar(vec2 p){p.y+=(vn(vec2(p.x*31.,p.y*1.3+uSeed.x))-.5)*.16+(vn(vec2(p.x*83.,p.y*2.+9.))-.5)*.10;return vn(p*vec2(2.4,.80)+uSeed)*.42+vn(p*vec2(6.3,2.0)+uSeed.yx+5.)*.29+vn(p*vec2(17.,4.2)+uSeed+11.)*.18+vn(p*vec2(47.,7.0)+uSeed.yx+23.)*.11;}",
    "void main(){vec2 uv=uTile.xy+q*uTile.zw;float az=uAz.x+uv.x*uAz.y,m=uv.y*(uAz.z+uAz.w*uv.y);vec3 d=normalize(vec3(-cos(az),m,sin(az)));float s=d.y,c2=1.-s*s,t0=reach(s,1.),t1=reach(s,1.+uK0.w),N=uSteps*(1.+.9*smoothstep(.34,.15,m)),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));",
    " float T=1.,S=0.,A=0.,ps=uPix;vec2 L=turn(uLs.xz,uK1.z),wm=(d.xz*reach(s,1.+uK0.w*.4)+uOff)*.10+uSeed.yx,bend=(vec2(vn(wm+3.),vn(wm+31.))-.5)*1.6;",
    // long steps through clear air; at the first cloud, one step back and on in short ones
    " float u=m<.066?1.:j/N,du=1./N,cv=0.,li=.6;for(float i=0.;i<N*2.;i+=1.){if(u>=1.)break;float v=sqrt(u),ds=(t1-t0)*1.5*v*du,t=t0+(t1-t0)*v*v*v,y=(t*s+t*t*c2/(2.*RE)-1.)/uK0.w,b=0.,lod=0.,fo=0.;vec2 w=turn(d.xz*t+uOff,uK1.z)+uSeed+bend;",
    "  if(y>0.&&y<1.){if(du*N>.9)cv=cover(w)-uK3.w*smoothstep(4.,18.,t)-.55*smoothstep(.150,.070,m);if(cv>.02){fo=max(ps*t*max(1.,.42/s),ds*.35)*uK1.x*uTex;lod=log2(max(1.,fo));b=body(w,y,cv,lod);b=b>-uK1.w*.5?lumps(at(w,y),b,cv,fo):0.;}}",
    "  if(b<.004){du=1./N;u+=du;continue;}if(du*N>.9){u-=du*.66;du*=.34;continue;}u+=du;",
    // how much cloud stands between here and the sunset. The nearest of it is felt lump by lump, the rest as a whole, so a cloud keeps its far side, and the next cloud, in the dark
    "  if(T>.08){float od=0.,l=.040;for(int k=0;k<4;k++){float y2=y+uLs.y*l/uK0.w;if(y2<0.||y2>1.)break;vec2 w2=w+L*l;float b2=body(w2,y2,cv,lod+.2+float(k)*.5);b2=k<2&&b2>-.3?lumps(at(w2,y2),b2,cv,fo):clamp(b2*uK3.x*.8,0.,1.);od+=b2*l*1.1;l*=2.9;}od*=uK2.w*uK3.y*(.30+.70*smoothstep(.10,.34,cv));li=exp(-od)*.80+exp(-od*.20)*.16+exp(-od*.03)*.04;}",
    "  float dt=exp(-b*uK2.w*ds),am=(.27+.25*smoothstep(0.,.26,y)+.48*smoothstep(0.,.9,y))*(1.22-.44*b);S+=T*(1.-dt)*li;A+=T*(1.-dt)*am;T*=dt;if(T<.02){T=0.;break;}}",
    // high thin cloud, seen through what is left
    " if(uK2.x>0.){vec2 w=turn(d.xz*reach(s,1.)+uOff,uK2.z)*uK2.y+uSeed.yx,wp=vec2(vn(w*.6+3.),vn(w*.6+31.))-.5;float fo=ps*reach(s,1.)*uK2.y*uTex,g=vn(w*.38+9.)*.62+vn(w*.95+5.)*.38;w+=wp*.5;",
    "  float f=textureLod(uN3,vec3(w.x*.06,w.y*.30,.13),log2(max(1.,fo*.30))).b*.45+textureLod(uN3,vec3(w.x*.17,w.y*1.05,.61),log2(max(1.,fo*1.05))).b*.33+textureLod(uN3,vec3(w.x*.45,w.y*3.3,.37),log2(max(1.,fo*3.3))).a*.22;",
    "  float a=clamp((f-.5)*3.+(g-.5)*2.2+uK2.x-.55,0.,1.);a=a*a*(1.6-.6*a)*.55*smoothstep(0.,.05,m);S+=T*a*(.30+.60*smoothstep(.42,.62,f));A+=T*a*.70;T*=1.-a;}",
    // the low ceiling of rain and snow: broad and nearly smooth
    // the bars: thick in some skies and thin in others, lit from below on the side of the sunset; under them, along part of the horizon, a clear strip
    " if(m<.20){float el=m*57.3,E=3.2*log(1.+el*.55),far=clamp((1.326-az)*2.,-1.,1.),cl=2.9*smoothstep(.36,.66,vn(vec2(az*1.7+uSeed.x*3.,7.)));vec2 p=vec2(az+uOff.y*.02,E+(vn(vec2(az*1.9+uSeed.y,3.))-.5)*.9);",
    "  float P=clamp(.33+.72*uK0.x-.85*uK3.w,.14,.84)-.45*(1.-smoothstep(cl-.4,cl+.9,el))*step(.05,cl),n=bar(p),a=smoothstep(0.,.11,n-1.+P)*smoothstep(.20,.115,m)*.94,l=clamp((n-bar(p+vec2(far*.012,-.15)))*5.-.05,0.,1.);S+=T*a*l;A+=T*a*(.30+.25*(1.-smoothstep(0.,.22,n-1.+P)));T*=1.-a;}",
    " vec2 r=(d.xz*reach(max(s,.03),1.)+uOff)*vec2(.50,.62);float ce=vn(r)*.50+vn(r*2.3+4.)*.30+vn(r*5.1+9.)*.20;",
    " o=clamp(vec4(1.-T,S,A,ce)+(h21(gl_FragCoord.xy+7.)-.5)/255.,0.,1.);}"
  ].join("\n");
  // Colors by height, near the sunset and a quarter turn from it, taken from photographs: warm, then a pale band with hardly any color, then blue. uSlip: how far the clouds have moved since their map was drawn.
  var SKY_F = HEAD + LIGHT + ROUND + [
    "in vec2 q;out vec4 o;uniform vec3 uR,uU,uD,uMoonD;uniform float uSun,uDusk,uGo;uniform highp sampler2D uMap,uMap0;uniform vec4 uAz;uniform vec2 uSlip,uSlip0,uMood;uniform float uFade;uniform vec4 uCity;",
    "vec4 heap(sampler2D t,vec2 P){float r=length(P),m=max(0.,1./r-r/(2.*RE));vec2 u=vec2((atan(P.y,-P.x)-uAz.x)/uAz.y,(sqrt(uAz.z*uAz.z+4.*uAz.w*m)-uAz.z)/(2.*uAz.w));return texture(t,u);}",
    "vec3 ramp(vec3 e,vec3 t,vec3 a,vec3 b,vec3 c){return max(t+a*e.x+b*e.y+c*e.z,0.);}",
    "void main(){vec2 p=q*2.-1.;vec3 d=normalize(uD+uR*p.x+uU*p.y);float h=max(d.y,0.),l=length(d.xz)+1e-5,m=h/l,px=length(dFdx(d));vec2 g=d.xz/l;float sd=clamp(dot(g,vec2(-.24,.97))*.5+.5,0.,1.),warm=pow(clamp((sd-.50)/.47,0.,1.),1.7)*uMood.y,town=max(-g.x,0.),glow=uCity.x*11.765/(1.-.55*uBlack),wet=clamp(uRain+uSnow,0.,1.),F=1.-wet,dk=uDusk*(1.4-.4*uDusk),day=clamp(dk+uSun,0.,1.),nite=max(0.,F-day);vec3 c=vec3(0.),hz=vec3(0.),K=vec3(4.2,12.,36.);",
    " float r=2./(m+sqrt(m*m+2./RE));vec4 k=heap(uMap,g*r+uSlip);if(uFade>0.)k=mix(k,heap(uMap0,g*r+uSlip0),uFade);",
    " if(F>0.){",
    "  if(uDusk>0.){vec3 e=exp(-h*(1.+.5*(1.-uDusk))*vec3(3.5,14.,40.));float bd=(h-.1)/.04;c+=dk*(mix(ramp(e,vec3(.010,.025,.069),vec3(.142,.190,.227),vec3(.094,-.108,-.277),vec3(-.107,.001,.091)),ramp(e,vec3(.012,.026,.074),vec3(.119,.227,.283),vec3(.661,-.089,-.449),vec3(-.446,-.040,.154))+vec3(-.010,.060,.034)*exp(-bd*bd),warm)+vec3(.20,.050,.004)*exp(-(1.-sd)*22.-h*13.));}",
    "  if(uSun>0.){vec3 e=exp(-h*K);c+=uSun*(mix(ramp(e,vec3(.016,.033,.077),vec3(.160,.215,.245),vec3(.198,-.098,-.294),vec3(-.221,-.050,.064)),ramp(e,vec3(.034,.035,.088),vec3(.033,.309,.353),vec3(1.407,-.061,-.517),vec3(-.453,-.135,.139)),warm)+vec3(1.,.42,.12)*exp(-(1.-sd)*16.-h*7.)*.55);}",
    "  if(nite>0.)c+=nite*(ramp(exp(-h*K),vec3(.006,.007,.013),vec3(.006,.012,.019),vec3(.058,.037,.011),vec3(-.012,-.013,-.007))*(.55+.45*town)*(.4+.6*glow)*(1.-.75*uBlack)+uBlack*vec3(.0265,.0220,.0190)*(.60+.40*exp(-h*3.)));",
    "  c/=F;hz=c;float a=k.r,thru=(1.-a)*(1.-a);",
    // stars: none while the lamps drown them; a pixel across at most, nearly all of them faint, and low down the air takes them
    "  float clr=(1.-smoothstep(.0,.55,uDusk))*(1.-uSun)*thru*smoothstep(.06,.34,h)*(.55+1.1*uBlack);",
    "  if(clr>.01){vec2 s0=vec2(atan(d.z,-d.x),asin(h)/max(sqrt(1.-h*h),.25))*23.,s=floor(s0),pt=(vec2(h21(s+5.),h21(s+7.))*.8+.1)-fract(s0);float pw=length(vec2(dFdx(s0.y),dFdy(s0.y)))+1e-5,u=length(pt)/pw,b=step(mix(.80,.45,uBlack),h21(s))*(.030+.60*pow(h21(s+3.),11.))*exp(-u*u*1.7);c+=b*mix(vec3(1.,.90,.80),vec3(.84,.91,1.),h21(s+13.))*clr;}",
    // the moon: half a degree across, lit from where the sun is, so a crescent near the sunset; the rest of it shows faintly by the light of the earth
    "  vec2 mq=vec2(dot(d,normalize(cross(uMoonD,vec3(0.,1.,0.)))),d.y-uMoonD.y)/.0047;float mr=dot(mq,mq);if(mr<2.&&uMoonD.y>0.&&uSun<1.){vec3 mx=normalize(cross(uMoonD,vec3(0.,1.,0.))),my=cross(mx,uMoonD),n=mx*mq.x+my*mq.y-uMoonD*sqrt(max(0.,1.-mr));float li=max(dot(n,normalize(vec3(-.24,-.05-.35*(1.-day),.97))),0.),ds=smoothstep(1.+px/.0047,1.-px/.0047,sqrt(mr));c+=(vec3(1.35,1.24,1.06)*smoothstep(0.,.20,li)*(.80+.3*vn(mq*2.6+4.))+vec3(.012,.015,.020))*ds*thru*(1.-uSun);}",
    // the sun itself, at the end of a clear afternoon
    "  if(uSun>0.){float sc=dot(d,normalize(vec3(-.2425,.055,.97)));c+=uSun*(vec3(9.,3.6,.9)*smoothstep(-px,px,.0048-acos(min(sc,1.)))+vec3(1.,.40,.10)*(pow(max(sc,0.),900.)*.9+pow(max(sc,0.),60.)*.35))*thru;}",
    // the clouds: grey-violet from the sky, pink to amber where the last sun still finds them, and at night the color of the town below
    "  if(a>.002){float f=exp(-r*.030),near=smoothstep(.30,.98,dot(d,vec3(-.24,.02,.97))),lit=min(1.,k.g/a),up=k.b/a,Y=dot(hz,vec3(.3,.59,.11)),st=(uSun+uDusk*uDusk*uDusk)*(1.-.75*uBlack)*uMood.x*(.86*smoothstep(.06,1.,lit)+(1.-a)*.25*lit)*mix(.22,1.,near)*(1.-.62*smoothstep(.12,.52,h));vec3 am=mix(Y*vec3(1.06,.96,1.11),hz,.16+.36*near)*(.42+.50*up+.16*lit)*smoothstep(0.,.25,day)*vec3(1.,1.-.10*near*lit,1.-.38*near*lit),lc=mix(mix(mix(vec3(.19,.135,.170),vec3(.44,.155,.120),near),mix(vec3(.27,.195,.240),vec3(.96,.305,.170),near),smoothstep(.20,1.,lit)),mix(vec3(.55,.24,.23),vec3(1.50,.42,.135),near),uSun),nt=((1.-day)*(1.-.85*uBlack)*glow*vec3(.066,.053,.046)*(.30+.70*town)*(.45+.55*exp(-h*5.))+uBlack*vec3(.034,.028,.0235)*(.55+.45*town))*(1.14-.50*lit);",
    "   vec3 cl=mix(am,lc,min(st,1.))*a+nt*max(a*1.3-k.b*.62,0.);c=c*(1.-a)+mix(c*a,cl,f);}",
    "  c*=F;}",
    // rain and snow: one low ceiling, nearly smooth, lit from under by the town and brighter low down over it
    " if(wet>0.){vec3 e=exp(-h*K),v=uRain*vec3(1.09,1.,.87)*ramp(e,vec3(.032,.031,.034),vec3(.049,.050,.051),vec3(.060,.031,.006),vec3(-.030,-.021,-.012))+uSnow*vec3(1.04,1.,.93)*ramp(e,vec3(.073,.070,.071),vec3(.087,.071,.057),vec3(.029,.006,-.003),vec3(-.039,-.026,-.019));v*=(.72+.28*town)*(.5+.5*glow);hz=mix(hz,v/wet,wet);c+=v*(1.+(k.a-.5)*2.*mix(.16,.34,uRain/wet)*(.35+.65*smoothstep(.02,.14,h)));}",
    // the country behind the last trees that are really there: fields, and three lines of woods, half a mile to three miles off, each fainter than the one in front; a farm, a steeple or a water tower here and there, and a few lights. Y: yards above the ground at that distance; pw: yards to a point of the picture; clr: how much of a thing the air lets through
    " float my=d.y/l;if(my<.045){float az=atan(d.z,-d.x),aa=clamp(az,-.87,.87),ca=cos(aa),tn=tan(aa)+(az-aa)/(ca*ca),H=max(uCam.y,1.),lm=day+.16*nite*glow+.5*wet,th=mix(.00023,.0045,wet);vec3 air=min(hz,vec3(.46,.30,.26)),near=mix(air,uFog,wet),wood=vec3(.0120,.0125,.0112)*lm,fld=mix(vec3(.044,.036,.026),vec3(.20,.19,.18),uSnow)*lm;",
    "  if(my<px){float G=H/max(-my,2e-4);vec2 P=vec2(G,G*ca*tn+uGo);float n=vn(P*vec2(.0031,.0042))*.6+vn(P*vec2(.011,.017)+7.)*.4;c=mix(c,mix(mix(near,air,smoothstep(300.,3000.,G)),fld*(.35+1.3*n),exp(-G*th)),smoothstep(px*.7,-px*.7,my));}",
    "  for(int i=0;i<3;i++){float D=i==0?5200.:i==1?2300.:1050.,Y=H+my*D/ca,pw=px*D/ca,s=tn*D+uGo+float(i)*977.,clr=exp(-D/ca*th);if(Y<-pw||Y>54.)continue;",
    "   if(i==2){float ce=floor(s/610.),ty=h21(vec2(ce,11.)),e=s-(ce+.5+(h21(vec2(ce,5.))-.5)*.7)*610.,u=abs(e),g=9.;if(ty<.22)g=min(max(u-3.1,Y-21.-sqrt(max(9.6-e*e,0.))),max(abs(e-15.)-8.,Y-13.+.55*abs(e-15.)));else if(ty<.38)g=min(max(u-max(2.4*(1.-max(Y-15.,0.)/23.),0.),Y-38.),max(abs(e-9.)-9.,Y-11.));else if(ty<.52)g=min(length(vec2(e,(Y-37.)*1.3))-6.,max(u-.7,Y-34.));else if(ty<.60)g=min(max(u-15.,Y-31.),max(abs(e+8.)-4.,Y-42.));c=mix(c,mix(air,wood*1.5,clr),smoothstep(.6,-.6,g/pw)*step(0.,Y));}",
    "   float w=smoothstep(.36,.56,vn(vec2(s*.0043,D))),top=(1.6+13.*w*(.40+.85*vn(vec2(s*.019,D+3.))))*(.66+.40*vn(vec2(s*.115,D+5.))+.26*vn(vec2(s*.33,D+9.)));c=mix(c,mix(air,wood,clr),smoothstep(-.7,.7,(top-Y)/pw)*smoothstep(-.7,.7,Y/pw));",
    "   if(i>0){float ce=floor(s/170.),b=h21(vec2(ce,D));if(b>.60){vec2 e=vec2(s-(ce+.2+.6*h21(vec2(ce,D+3.)))*170.,Y-3.4)/pw;b=(b-.60)*2.5;c+=mix(vec3(1.,.62,.28),vec3(.80,.92,1.),step(.62,h21(vec2(ce,D+7.))))*(.05+1.1*b*b*b*b)*clr*exp(-dot(e,e)*1.2)*(1.-.8*uSun);}}}}",
    " c+=(h21(gl_FragCoord.xy)-.5)*.0035;o=vec4(c,1.);}"
  ].join("\n");

  // Fire by how hot it is: soot, a dull red, orange, yellow, cream (what the film makes of each is in the photographs)
  var RAMP = "vec3 ramp(float h){vec3 c=mix(vec3(.012,.0085,.0070),vec3(.105,.0125,.0022),smoothstep(.04,.30,h));c=mix(c,vec3(.62,.050,.0060),smoothstep(.28,.48,h));c=mix(c,vec3(1.55,.200,.020),smoothstep(.46,.66,h));c=mix(c,vec3(2.10,.78,.085),smoothstep(.64,.84,h));return mix(c,vec3(1.95,1.42,.42),smoothstep(.84,1.10,h));}";
  // light, smoke, sparks, rings, signs and rain: faces turned to the camera. Alpha 0 adds light, alpha 1 covers.
  var FX_V = HEAD + "layout(location=1) in vec4 i0;layout(location=2) in vec4 i1;layout(location=3) in vec4 i2;layout(location=4) in vec4 i3;uniform mat4 uVP;uniform vec3 uCam,uRt,uUp;uniform float uPx;out vec2 q;flat out vec4 vC,vM;out float vD;out vec3 vN;" +
    "out float vG;" +      // how high over the grass, in sizes of the puff: smoke and fire thin out before they reach it
    "void main(){q=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:-1.,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5?1.:-1.);vec3 p;int k=int(i1.w+.5);float s=i0.w,th=1.;if(k==3||k==20||k==22||k==23||k==25||k==26){float m=uPx*length(i0.xyz-uCam)*(k==22?.75:k==20?.95:k==25?.92:k==26?.90:k==23?.84:.62);th=min(1.,s/m);if(k==22)th*=sqrt(th);if(k==25)th=pow(th,.65);if(k==20)th=1.;s=max(s,m);}if(k==13)p=i0.xyz+i1.xyz*(q.y*.5+.5)+vec3(i1.z,0.,-i1.x)/max(length(i1.xz),.01)*q.x*s;else if((k>=10&&k<13)||k==15)p=i0.xyz+vec3(q.x*s,0.,q.y*s*i3.y);else if(k!=17&&dot(i1.xyz,i1.xyz)>0.){vec3 a=i1.xyz,w=normalize(cross(a,uCam-i0.xyz));p=i0.xyz+a*(q.y*.5)+w*q.x*s;}else p=i0.xyz+(uRt*q.x*i3.y+uUp*q.y)*s;vN=i1.xyz+(uRt*q.x*i3.y+uUp*q.y)*s*(.40+i3.w);vC=i2;vM=vec4(i3.x,i3.z*th,i3.w,i1.w);vD=length(p-uCam);gl_Position=uVP*vec4(p,1.);" +
    // a big ball of fire or smoke is met at its near side, not cut in half along a line by what stands in the middle of it
    "vG=p.y/max(s,.05);if(k==17||k==22){vec4 e=uVP*vec4(p+normalize(uCam-p)*s*.95*smoothstep(.55,1.1,s)*(k==22?1.:smoothstep(0.,.25,i3.w)),1.);if(e.w>.3)gl_Position.z=e.z/e.w*gl_Position.w;}}";
  var FX_F = HEAD + "uniform vec3 uMat,uCam;precision highp sampler3D;in vec2 q;flat in vec4 vC,vM;in float vD,vG;in vec3 vN;out vec4 o;uniform sampler3D uBil;uniform vec3 uKeyC,uSkyA;" + RAMP + "uniform sampler2D uArt,uFolk;uniform vec3 uFog;uniform float uFogD,uT;float hz(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hz(i),hz(i+vec2(1,0)),f.x),mix(hz(i+vec2(0,1)),hz(i+vec2(1,1)),f.x),f.y);}float pf(vec2 p){return nz(p*2.1)*.52+nz(p*4.6+7.)*.28+nz(p*10.3+3.)*.13+nz(p*21.+9.)*.07;}void main(){float r=length(q);int k=int(vM.w+.5);float a=0.;vec3 c=vC.rgb;" +
    "if(k==0){a=pow(max(0.,1.-r),2.);}else if(k==1){float an=atan(q.y,q.x);a=pow(max(0.,1.-r),3.5)+.6*pow(max(0.,1.-r),1.4)*.25+.35*pow(max(0.,1.-abs(q.y)*14.),2.)*pow(max(0.,1.-abs(q.x)),2.);}" +
    DYED +                                                 // people at the fence and coaches; the players below keep their own colors
    "else if(k==3){a=(1.-abs(q.x))*(1.-q.y*q.y);}else if(k==4){vec2 u=q*.5+.5;vec4 t=texture(uArt,vec2((vM.x+u.x)/8.,.625+(1.-u.y)*.125));a=t.a;}" +
    "else if(k==16){vec2 u=q*.5+.5;float i=floor(vM.x+.5);a=texture(uArt,vec2(1536.+(mod(i,5.)+1.-u.x)*102.4,1280.+(floor(i/5.)+1.-u.y)*128.)/2048.).a;}else if(k==5){a=smoothstep(1.,.1,r)*.8;}else if(k==6){vec2 u=q*.5+.5;vec4 t=texture(uFolk,vec2((vM.x+u.x)/32.,u.y));if(t.a<.02)discard;float f=1.-exp(-vD*uFogD);o=vec4(mix(t.rgb*c,uFog*t.a,f*f*.9+f*.1),t.a)*min(vM.y,1.);return;}" +
    // smoke, dust, mist, powder. The lumps belong to the place, not to the puff, so puffs that lie over each other run together into one cloud
    // smoke under the lights: rolls of it lying over each other, pale where they face up, dark under them and in the creases between
    "else if(k==22){if(r>1.)discard;vec2 w=q*1.05+vM.x*vec2(37.,19.)+vec2(uT*.05,-uT*.16);float n0=pf(w),n1=pf(w+vec2(.05,.26)),d=smoothstep(.98,.28,r+(.50-n0)*1.25),li=clamp(.44+(n0-n1)*1.75+q.y*.38+(n0-.5)*.55,0.,1.);li=li*li*(3.-2.*li);vec3 sc=c*mix(.40,2.45,li);float A=d*vM.y*smoothstep(-.02,.45,vG);o=vec4(sc*A,A*vC.a);return;}" +
    "else if(k==17){if(r>1.)discard;vec3 u=vN+vec3(0.,-uT*.05,0.);vec4 w=textureLod(uBil,u*.37+.2,0.);u+=(w.bab-.5)*.22;vec4 n=textureLod(uBil,u,0.),n2=textureLod(uBil,u+vec3(.050,.062,.02),0.);float b=n.r*.40+n.g*.26+n.b*.34,b2=n2.r*.40+n2.g*.26+n2.b*.34,rr=length(q+(w.ab-.5)*.62),e=(1.-rr)*1.25-(.62-b)*1.05,dn=smoothstep(.0,.62,e)*smoothstep(1.,mix(.80,.15,vM.x),r);" +
    "float lam=clamp(.46+(b-b2)*1.7+q.y*.26+q.x*.10,0.,1.);vec3 sc=c*(uSkyA*1.25+uKeyC*(.12+.80*lam)*(.70+.40*b));float A=dn*vM.y*smoothstep(-.02,.45,vG);o=vec4(sc*A,A*vC.a);return;}" +
    // tongues of flame streaming away from what burns. q.y: 1 at the root, -1 at the tips
    "else if(k==21){float u=.5-.5*q.y;vec3 w=vec3(q.x*.21+vM.x*3.1,-u*.30+uT*1.9+vM.x*7.,vM.x*5.+uT*.21);vec4 n=textureLod(uBil,w,0.),m=textureLod(uBil,w*vec3(2.3,1.6,2.)+.3,0.);float b=clamp((n.r*.56+m.g*.44-.5)*1.7+.5,0.,1.),x=q.x+(n.a-.5)*(.35+1.7*u)+(m.a-.5)*.7*u,e=1.-abs(x)/mix(.70,.60,u)-u*u*.50-(1.-b)*(.42+1.15*u),A=smoothstep(.0,.16,e)*smoothstep(1.,.88,abs(q.x))*smoothstep(.0,.16,u)*vM.y,h=(.40+e*.95+(b-.5)*.30-u*.26)*vM.z*1.25;o=vec4(ramp(h)*1.1*A,A*vC.a);return;}" +

    // a column of smoke standing on what shot it: narrow and solid at the foot, wide, torn and gone at the top (vM.x: which one, vM.z: how long it has stood)
    "else if(k==24){float v=clamp(.5+.5*q.y,.001,.999),ag=vM.z;vec3 w=vec3(q.x*.36+vM.x*3.7,v*2.7-ag*.16-.9*(1.-exp(-ag*7.)),vM.x*2.1+ag*.05);vec4 n=textureLod(uBil,w,0.),m=textureLod(uBil,w+vec3(.045,.060,.02),0.);float b=n.r*.46+n.g*.28+n.b*.26,b2=m.r*.46+m.g*.28+m.b*.26,hw=mix(.20,.80,pow(v,.85)),x=(q.x+(n.a-.5)*.75*v)/hw,e=(1.-abs(x))*1.15-(.58-b)*mix(.45,1.7,v),A=smoothstep(.0,mix(.22,.80,v),e)*smoothstep(1.,.86,abs(q.x))*vM.y*(1.-pow(v,1.6))*mix(1.,smoothstep(-.10,.55,v),smoothstep(.25,1.5,ag));" +
    "float lam=clamp(.48+(b-b2)*1.9+x*.12,0.,1.);o=vec4(c*(uSkyA*1.25+uKeyC*(.12+.80*lam)*(.70+.40*b))*A,A*vC.a);return;}" +
    // a drop of water in the air: grey, half to be seen through, with one bright point
    "else if(k==26){float d=length(q-vec2(-.25,.40));a=smoothstep(1.,.62,r)*vM.y;o=vec4(c*a*(.55+.45*smoothstep(.3,-.9,q.y))+vC.rgb*2.4*smoothstep(.42,.10,d)*vM.y,a*vC.a);return;}" +
    "else if(k==22){a=smoothstep(1.,.45,r);}else if(k==23){a=(1.-q.x*q.x)*(1.-q.y*q.y*q.y*q.y);}else if(k==25){float v=.5+.5*q.y,m=floor(vM.x*.25),i=vM.x-m*4.;if(m>1.)v=(m-i+v)/m;a=(1.-abs(q.x))*(.06+.94*v*v*v)*(i>1.5?1.:smoothstep(1.,.90,q.y));}" +
    // the thin line down to where a dive would land: nothing at the ball, clearest at the lower end
    "else if(k==20){float v=.5-.5*q.y;a=(1.-q.x*q.x)*smoothstep(.06,.95,v)*smoothstep(1.,.985,v);}" +
    // the skin of air round a ball that will be given back: hardly there, only its rim and one long glint
    "else if(k==7){float g=smoothstep(.55,.98,dot(q/max(r,.01),vec2(-.42,.91)));a=pow(clamp(r/.93,0.,1.),7.)*smoothstep(1.,.93,r)*(.30+.90*g)+smoothstep(.06,.0,abs(r-.80))*g*g*.45;}" +
    // the matt ring where a dive lands, when that is on top of something (vM.x: 0 broken, 1 whole, 2 dead on)
    // and the rings that say when: one unbroken line with a dark edge, never thinner than the eye can follow (vM.x: 3 and half its width, vM.z: the edge), or a soft dark bed for them (9)
    "else if(k==15&&vM.x>2.5&&uMat.z>.5&&vPlace.y>.5&&length(vec2(vPlace.x,vPlace.z-uMat.x))>uMat.y)discard;else if(k==15&&vM.x>8.5){a=smoothstep(1.,.80,r)*vM.y;o=vec4(c*a,a);return;}" +
    "else if(k==15&&vM.x>6.5){vec2 u=normalize(uCam.xz-vPlace.xz),ut=vec2(sin(vM.z),cos(vM.z));float k2=u.x*ut.y-u.y*ut.x,ac=abs(u.x*q.y-u.y*q.x)/abs(k2),d=abs((q.x*ut.y-q.y*ut.x)/k2-(.42-.80*ac/.55)),fw=fwidth(d)+1e-4,w=max(.13,fw*.8),e=smoothstep(.56,.53,ac),b=smoothstep(w+fw*.5,w-fw*.5,d)*e*vM.y,h=smoothstep(w+.09+fw,w,d)*smoothstep(.63,.57,ac)*vM.y;o=vec4(c*b,max(b,h*.60));return;}" +
    "else if(k==15&&vM.x>2.5){float s0=floor(vM.x),fw=fwidth(r)+1e-4,w=max(vM.x-s0,fw*.75),d=abs(r-.70),g=1.,g2=1.;if(s0>4.5){float w2=max(w*.45,fw*.6);d=min(d,abs(r-.42)+w-w2);}else if(s0>3.5){float x=abs(abs(q.x)-abs(q.y))*.7071;g=smoothstep(.12-fw*.6,.12+fw*.6,x);g2=smoothstep(.12-vM.z-fw*.6,.12-vM.z+fw*.6,x);}" +      // 4: cut in four, for trouble; 5: with a second, finer line inside it, for what sends the ball on
    "float b=smoothstep(w+fw*.6,w-fw*.6,d)*g*vM.y,h=smoothstep(w+vM.z+fw*1.4,w+fw*.2,d)*g2*vM.y*step(.001,vM.z);o=vec4(c*b,max(b,h*.60));return;}" +
    "else if(k==15){float fw=fwidth(r)+1e-4,w=max(.030,fw*.8),d=abs(r-.86),on=vM.x>.5?1.:smoothstep(.31,.29,abs(fract(atan(q.y,q.x)*.63662)-.5)),b=smoothstep(w+fw*.5,w-fw*.5,d)*on,dr=max(vM.x>1.5?.20:.055,fw),dt=smoothstep(dr+fw*.5,dr-fw*.5,r),h=max(smoothstep(w+.04+fw,w+fw*.4,d)*on,smoothstep(dr+.04+fw,dr+fw*.4,r));b=max(b,dt)*vM.y;o=vec4(c*b,max(b,h*.40*vM.y));return;}" +
    "else if(k==19){float f=max(0.,1.-r),an=atan(q.y,q.x);a=f*f*(.052/(r*r+.011)+.10*pow(abs(cos(an*3.+vM.x)),26.)/(r+.16));}else if(k==18){a=1.-q.x*q.x;}else if(k==12){a=smoothstep(1.,.2,r);}else if(k==13){a=(1.-q.x*q.x)*(1.-q.x*q.x)*smoothstep(1.,-.9,q.y);}else if(k==14){a=pow(1.-abs(q.x),1.6)*smoothstep(-1.,1.,q.y)*smoothstep(1.,.86,q.y);}" +
    "if(k==15&&vM.x>.5){float w=fwidth(r);a=smoothstep(.0095+w,.003,abs(r-.94))+.16*pow(max(0.,1.-abs(r-.94)*8.),2.);}if(k==13)a*=smoothstep(-1.,-.55,q.y);" +
    "a=max(a,0.)*vM.y;o=vec4(c*a,a*vC.a);}";
  FX_V = FX_V.replace("out float vD;", "out float vD;out vec3 vPlace;").replace("vD=length(p-uCam);", "vPlace=p;vD=length(p-uCam);"); FX_F = FX_F.replace("void main(){", "in vec3 vPlace;uniform vec2 uDkS;" + DIM + "void main(){").replace("float A=dn*vM.y;", "float A=dn*vM.y*smoothstep(0.,.5,vPlace.y);");
  FX_F = FX_F.replace("a=max(a,0.)*vM.y;", "if(vPlace.y<.2&&vPlace.x>-31.4&&(k==15||(k>=10&&k<14))){if(k==12&&vC.a<.5)a*=.16*smoothstep(.25,.62,r);if(uShare.x>.5)a*=shaded(gl_FragCoord.xy*uDkS,vPlace.z);}else if(k<2||k==5)a*=smoothstep(0.,.6,vPlace.y);a=max(a,0.)*vM.y;");      // and it lies in the shade like the grass. A glow in the air thins out toward the ground

  // A wire or a streak of rain thinner than a pixel is drawn a pixel wide and fainter by as much, so that it stays a line and does not break up into dots. uThin: three quarters of a pixel, a yard away.
  (function () {
    var v = [["uniform vec3 uCam,uRt,uUp;", "uniform vec3 uCam,uRt,uUp;uniform float uThin;out float vW;"], ["vec3 p;int k=int(i1.w+.5);float s=i0.w;", "vec3 p;int k=int(i1.w+.5);float s=i0.w;vW=1.;"], ["p=i0.xyz+a*(q.y*.5)+w*q.x*s;", "p=i0.xyz+a*(q.y*.5);float ss=max(s,length(p-uCam)*uThin);vW=s/ss;p+=w*q.x*ss;"]], f = [["in float vD;", "in float vD,vW;"], ["a=max(a,0.)*vM.y;", "a=max(a,0.)*vM.y*vW;"]];
    if (v.every(function (r) { return FX_V.indexOf(r[0]) > 0; }) && f.every(function (r) { return FX_F.indexOf(r[0]) > 0; })) { v.forEach(function (r) { FX_V = FX_V.replace(r[0], r[1]); }); f.forEach(function (r) { FX_F = FX_F.replace(r[0], r[1]); }); }
  })();

  // On a clear evening a lamp burns out to white and its glow is gone a few lamps' breadth away; only rain and snow carry it farther. How thick the air is tells which; the bluish glare is the one halo round the whole bank.
  (function () { var a = "a=f*f*(.052/(r*r+.011)+.10*pow(abs(cos(an*3.+vM.x)),26.)/(r+.16));"; FX_F = FX_F.replace(a, "if(vM.z>0.){r=1.8*length(vec2(max(abs(q.x)-vM.z,0.)*1.7,q.y));f=max(0.,1.-r);}" + a + "a=mix(a,c.r<.8?f*f*f*.0085/(r*r+.016):f*f*f*(.040/(r*r+.0085)+.05*pow(abs(cos(an*3.+vM.x)),26.)/(r+.16)),smoothstep(.0040,.0020,uFogD));"); 
      // It is drawn three yards nearer the eye, the same size and in the same place on the picture: a glare lies in the lens, so it covers the whole bank and not only the lamps behind it. The poles along the street hang their lamps half a yard nearer the pole than their glare was put.
      FX_V = FX_V.replace("vC=i2;vM=vec4(", "if(k==19){if(abs(i0.x+34.)<20.)p.x-=i2.r<.8?.9:.5;p=uCam+(p-uCam)*(1.-3./max(length(i0.xyz-uCam),9.));}vC=i2;vM=vec4(");
      // Far off, one glare stands for a whole row of six lamps: it is as long as the row looks from here, and no wider than the glare of one lamp.
      FX_V = FX_V.replace("vM=vec4(i3.x,i3.z,i3.w,i1.w);", "vM=vec4(i3.x,i3.z,i3.w,i1.w);if(k==19){vM.z=0.;if(i3.y>1.5){vM.z=2.9*abs(normalize(i0.xyz-uCam).x)/(s*i3.y);vM.y*=.55;}}"); })();

  // Fire. A blast is one body of burning gas, not a heap of glows: a ray goes through it a step at a time and takes the light and the soot it meets.
  // First what its skin is made of: round lumps packed against each other with dark creases between, in a small block that repeats every way.
  // red: big lumps, green: small ones, blue and alpha: soft unevenness for the heat
  var BILLOW_F = HEAD + "in vec2 q;out vec4 o;uniform float uS;" +
    "vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}" +
    "float lump(vec3 p,float n){p*=n;vec3 i=floor(p),f=p-i;float d=9.;for(int a=0;a<27;a++){vec3 g=vec3(float(a%3),float((a/3)%3),float(a/9))-1.,c=g+h3(mod(i+g,n)+n*7.)-f;d=min(d,dot(c,c));}return clamp(1.-d,0.,1.);}" +
    "float soft(vec3 p,float n){p*=n;vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);float s=0.;for(int a=0;a<8;a++){vec3 g=vec3(float(a&1),float((a>>1)&1),float(a>>2)),w=mix(1.-f,f,g);s+=w.x*w.y*w.z*h3(mod(i+g,n)+n*3.).x;}return s;}" +
    "void main(){vec3 p=vec3(q,uS);o=vec4(lump(p,4.),lump(p,8.)*.62+lump(p,16.)*.38,clamp((soft(p,4.)*.5+soft(p,8.)*.3+soft(p,16.)*.2-.5)*1.7+.5,0.,1.),clamp((soft(p,3.)*.6+soft(p,7.)*.4-.5)*1.7+.5,0.,1.));}";
  // The body: a head that rises, a stem under it and a foot on the grass, run together, with the lumps standing out of them. uBox: its middle and half across,
  // half high; uHead: how high its middle is, how big across and up, how thick the stem; uFoot: across, up, how far the lumps stand out, how many to a yard;
  // uRoll: how far they have rolled up, which blast this is, how hot, and whether lumps (above 0) or creases (below) are the hot part; uSoot: how thick, how
  // pale, how much of the fire lights the smoke, how many steps.
  var BLAST_V = HEAD + "uniform mat4 uVP;uniform vec3 uCam,uRt,uUp;uniform vec4 uBox;uniform float uTall;out vec3 vW;void main(){vec2 q=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:-1.,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5?1.:-1.);vec3 d=uCam-uBox.xyz;vW=uBox.xyz+vec3(0.,.12,0.)+normalize(vec3(d.x,0.,d.z))*uBox.w+uRt*q.x*uBox.w*1.15+uUp*q.y*(uTall*1.15+.40);gl_Position=uVP*vec4(vW,1.);}";
  var BLAST_F = HEAD + "precision highp sampler3D;in vec3 vW;out vec4 o;uniform sampler3D uBil;uniform vec3 uCam,uKey,uKeyC,uFillC,uSkyA,uFog;uniform float uFogD,uTall,uCool,uLean,uFine;uniform vec4 uBox,uHead,uFoot,uRoll,uSoot;" + RAMP + [
    "float meld(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}",
    // the lumps in the middle climb faster than those outside, so the head turns over as it goes up; the neck is smoother than the rest; uFine: how much of the small lumps a coarse look at it can still show
    "float body(vec3 p,out vec4 n){p.xz+=(textureLod(uBil,p*.045+uRoll.y*.7,0.).ab-.5)*uLean*p.y;vec3 h=p-vec3(0.,uHead.x,0.);float rr=length(p.xz),a=(length(h/uHead.yzy)-1.)*uHead.z,s=max(rr-uHead.w*(.86+.55*smoothstep(.45,1.,p.y/uHead.x)),p.y-uHead.x),b=(length(p/uFoot.xyx)-1.)*min(uFoot.x,uFoot.y);",
    " n=textureLod(uBil,vec3(p.x,p.y-uRoll.x*(1.10-.20*min(rr/uHead.y,1.5)),p.z)*uFoot.w+uRoll.y,0.);n.g=mix(.34,n.g,uFine);return meld(meld(a,s,.50),b,.50)-uFoot.z*(1.-.50*smoothstep(.0,.8,min(a,b)-s))*(n.r*.86+n.g*.54-.43);}",
    "void main(){vec3 ro=uCam-vec3(uBox.x,0.,uBox.z),rd=normalize(vW-uCam),iv=1./rd,a=(vec3(-uBox.w,.02,-uBox.w)-ro)*iv,b=(vec3(uBox.w,uTall*2.,uBox.w)-ro)*iv,lo=min(a,b),hi=max(a,b);float t=max(max(lo.x,lo.y),max(lo.z,0.)),t1=min(hi.x,min(hi.y,hi.z)),T=1.,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(t>=t1)discard;",
    " vec3 L=vec3(0.);int N=int(uSoot.w);float q0=40./uSoot.w,pt=t,pd=0.;t+=j*.12*q0;float top=uHead.x+uHead.z;",
    " for(int i=0;i<N;i++){if(t>t1||T<.03)break;vec3 p=ro+rd*t;vec4 n,m;float d=body(p,n);if(d>0.){pd=d;pt=t;t+=max(d*(.52+.08*q0),.045*q0);continue;}if(pd>0.){t=mix(pt,t,pd/(pd-d))+.028*q0;pd=0.;continue;}",      // first back to the surface: how far a step had overshot it drew rings round every lump
    "  float st=(.085+.05*float(i)/float(N)*4.)*q0,k=1.-exp(-clamp(-d*mix(7.,2.4,uSoot.y),0.,1.)*uSoot.x*smoothstep(1.,.86,length(p.xz)/uBox.w)*smoothstep(2.,1.86,p.y/uTall)*mix(1.,.05+.95*smoothstep(.1,1.7,p.y),clamp(-uRoll.w*1.05,0.,1.))*st),lump=n.r*.62+n.g*.38,up=clamp(p.y/top,0.,1.);",
    "  float h=uRoll.z+(n.b-.5)*.80+(n.a-.5)*.45+(lump-(uRoll.w>0.?.64:.50))*uRoll.w-uCool*up*up+(clamp(-d,0.,.5)-.20)*.70;",
    "  vec3 c=ramp(h);",
    "  if(T>.12){float lam=uFine>.1?clamp(.42+(body(p+uKey*.30,m)-d)*1.7,0.,1.):.30+.55*up;float al=mix(.034,.27,uSoot.y)*(.42+1.25*smoothstep(.34,.74,lump));c+=vec3(al,al*.97,al*.95+.03*uSoot.y)*(uSkyA*1.3+uKeyC*(.05+.95*lam*lam)*(.35+.65*up)+uFillC*.30*(1.-lam))+uSoot.z*vec3(.50,.052,.004)*(1.-.7*lam)*(1.-.75*up)*pow(1.-lump,2.);}",
    "  L+=T*k*c;T*=1.-k;t+=st*(.93+.14*j);}T=clamp((T-.045)*1.0471,0.,1.);",
    " float f=1.-exp(-length(vW-uCam)*uFogD);o=vec4(mix(L,uFog*(1.-T),f*f*.9+f*.1),1.-T);if(o.a<.004)discard;}"
  ].join("\n");

  // What lies on the grass: soft shadows, and the light that marks where the ball will come down. It goes down with the grass, before
  // anything that stands there, so none of it can lie over a tire or a shoe. uFeet: where the equipment touches the ground (x, z, half
  // as long, half as wide; less than 0 long: round; less than 0 wide: not a foot but the shade under the whole thing).
  var FLAT_V = HEAD + "layout(location=1) in vec4 i0;layout(location=2) in vec4 i1;layout(location=3) in vec4 i2;layout(location=4) in vec4 i3;uniform mat4 uVP;uniform float uEnd;out vec2 q;out vec3 vP;flat out vec4 vC,vM;void main(){q=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:-1.,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5?1.:-1.);int k=int(i1.w+.5);float s=i0.w;" +
    "if(k!=13&&i2.w<.5)q*=1.32;vec3 p=k==13?i0.xyz+i1.xyz*(q.y*.5+.5)+vec3(i1.z,0.,-i1.x)/max(length(i1.xz),.01)*q.x*s:k==21?i0.xyz+vec3(q.x*(i1.x+i1.z),0.,q.y*(i1.y+i1.z)):i0.xyz+vec3(q.x*s,0.,q.y*s);if(abs(i0.x)<32.&&i0.z<uEnd)p.y=.007;vP=p;vC=i2;vM=vec4(i3.x,i1.x,i3.z,i1.w);if(k==21)vC.rgb=i1.xyz;gl_Position=uVP*vec4(p,1.);}";
  var FLAT_F = HEAD + LIGHT + "in vec2 q;in vec3 vP;flat in vec4 vC,vM;out vec4 o;uniform sampler2D uGrass;uniform float uZ,uFeetN;uniform vec4 uFeet[20];void main(){float r=length(q);int k=int(vM.w+.5);float a=0.;" +
    // shadows: a round one, one that runs away from its foot, and (21) a long soft one with straight sides: vC.xyz how wide, how long, how far its edge fades
    "if(vC.a>.5){vec3 c=vC.rgb;if(k==13)a=(1.-q.x*q.x)*(1.-q.x*q.x)*smoothstep(1.,-.9,q.y)*smoothstep(-1.,-.55,q.y);else if(k==21){c=vec3(0.);vec2 e=vec2(q.x*(vC.x+vC.z),q.y*(vC.y+vC.z)),h=vC.xy;float d=(length(e/h)-1.)*length(e)/max(length(e/h),.001);a=smoothstep(vC.z,-vC.z,d);}else a=smoothstep(1.,.2,r);a=max(a,0.)*vM.z;o=vec4(c*a,a*vC.a);return;}" +
    // light on the grass: thin lines, and a wash round them that is gone before its sheet ends. The blades catch it, and it keeps off wherever something stands
    "float w=fwidth(r),wash=0.;if(k==15&&vM.x>.5){a=smoothstep(.0095+w,.003,abs(r-.94));wash=.05*pow(max(0.,1.-abs(r-.94)*3.2),2.);}else if(k==15){a=smoothstep(.026+w,.006,abs(r-.90))*.95;wash=.10*pow(max(0.,1.-abs(r-.90)*2.6),2.);}else if(k==10){a=smoothstep(.05+w,.0,abs(r-.9));wash=.28*smoothstep(.40,.92,r)*smoothstep(1.02,.90,r);}else wash=.36*pow(max(0.,1.-r),1.5);if(max(a,wash)<.0015){o=vec4(0.);return;}" +
    "vec2 g=vec2(vP.x,vP.z+uZ);float b=mix(texture(uGrass,g*.155).r,texture(uGrass,vec2(g.x*.97-g.y*.08,g.y)*.31+.13).r,smoothstep(26.,5.,length(vP-uCam))),f=1.;for(int i=0;i<20;i++){if(float(i)>=uFeetN)break;vec4 e=uFeet[i];float d=e.z<0.?max(0.,length(vP.xz-e.xy)-abs(e.w)):length(max(abs(vP.xz-e.xy)-vec2(abs(e.w),e.z),0.));f*=e.w<0.?mix(.34,1.,smoothstep(.0,.85,d)):mix(.12,1.,smoothstep(.02,.34,d));}" +
    "f*=mix(.62,1.,shade(vP,vec3(0.,1.,0.)));o=vec4(vC.rgb*vM.z*(a*mix(1.,.45+2.3*b*b,.55)*f+wash*(.20+3.4*b*b)*f*f),0.);}";

  // The lens. Each point of the picture is blurred along the way it really moved since the last frame (its distance is kept in
  // the alpha; the ball, which the camera follows, has none and stays sharp), and the far stands go softly out of focus.
  // uSoft: the ball is up in front of the stands, and the camera is focused on it: the rows behind it (told by where they are) lose their edge and a little light.
  var LENS_F = HEAD + "in vec2 q;out vec4 o;uniform sampler2D uC,uFar;uniform vec3 uR,uU,uD,uMove,uEye;uniform mat4 uVP;uniform vec2 uFocus,uGo;uniform vec4 uBlob;uniform float uT,uN;uniform float uSoft,uStand;" +
    "void main(){vec4 c0=texture(uC,q);float z=c0.a*300.,st=0.,cv=0.;vec2 v=vec2(0.),sz=vec2(textureSize(uC,0)),e0=(q-uBlob.xy)*vec2(uBlob.w,1.);if(c0.a>.002){if(dot(e0,e0)<uBlob.z*uBlob.z){vec2 i=1.5/sz;float m=300.*max(max(texture(uC,q+vec2(i.x,0.)).a,texture(uC,q-vec2(i.x,0.)).a),max(texture(uC,q+vec2(0.,i.y)).a,texture(uC,q-vec2(0.,i.y)).a));if(m>z*1.15){cv=1.-z/m;z=m;}}vec2 p=q*2.-1.;vec3 d=normalize(uD+uR*p.x+uU*p.y);if(uSoft>.01){vec3 P=uEye+d*z/1.45;float a=-P.x-31.;if(a>-.3&&a<52.&&P.z<uStand&&P.y>.6&&min(abs(P.y-1.35-.6205*a),min(abs(P.y-5.825-.725*a),abs(a-22.)))<1.3)st=uSoft;}vec4 h=uVP*vec4(uEye+d*z+uMove,1.);v=q-(h.xy/max(h.w,.05)*.5+.5);float l=length(v);v*=min(1.,.024/max(l,1e-5));}" +
    // the equipment on the field (its distance is kept in a number under .002, see GEAR_F) is caught with a fast shutter: a smear of a few points at most, made out of nothing but itself
    "if(c0.a>.0003&&c0.a<.0019){float d0=(c0.a-.0004)*250000.;vec3 s=c0.rgb;float n=1.;if(uN>1.){vec2 p=q*2.-1.;vec4 h=uVP*vec4(uEye+normalize(uD+uR*p.x+uU*p.y)*d0+uMove,1.);vec2 u=q-(h.xy/max(h.w,.05)*.5+.5);u*=min(1.,.0033/max(length(u),1e-5));float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),m=uN>8.?12.:8.;for(float i=0.;i<m;i+=1.){vec4 t=texture(uC,q+u*((i+j)/m-.5));float k=step(.0003,t.a)*step(t.a,.0019)*step(abs(t.a-c0.a),.000012+c0.a*.02);s+=min(t.rgb,vec3(9.))*k;n+=k;}}o=vec4(s/n,1.);return;}" +
    "vec3 c=c0.rgb;float w=1.,lp=length(v*sz);if((lp>.5||st>0.)&&uN>1.){float wa=floor(lp*.85+1.5),n=clamp(wa,st>0.?uN*.9:3.,uN*2.4),j=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*step(n+.5,wa);for(float i=0.;i<n;i+=1.){vec2 u=q+v*((i+.5+j*.9)/n-.5);if(st>0.){float a=i*2.39996;u+=vec2(cos(a),sin(a))*sqrt((i+.5)/n)*2.5*st*sz.y/864./sz;}vec4 t=texture(uC,u);float k=step(.002,t.a)*step(z*.55,t.a*300.);c+=min(t.rgb,vec3(9.))*k;w+=k;}}c*=(1.-.24*st)/w;c=mix(c,c0.rgb,cv);" +
    "vec4 f=texture(uFar,q);float b=smoothstep(uFocus.x,uFocus.y,z)*step(.02,f.a);c=mix(c,f.rgb/max(f.a,.02),b*.40);" +
    // the ball itself is smeared a little along its path (uGo), over whatever is behind it; uBlob: where it is, and how big
    "vec2 e=(q-uBlob.xy)*vec2(uBlob.w,1.);if(uN>1.&&dot(e,e)<uBlob.z*uBlob.z){vec3 bs=vec3(0.),gs=vec3(0.);float bn=0.,gn=0.;for(int i=0;i<11;i++){vec4 t=texture(uC,q+uGo*(float(i)*.1-.5));if(t.a<.002){bs+=min(t.rgb,vec3(9.));bn+=1.;}else{gs+=min(t.rgb,vec3(9.));gn+=1.;}}if(bn>0.)c=mix(c0.a<.002?(gn>0.?gs/gn:bs/bn):c,bs/bn,bn/11.);}o=vec4(c,1.);}";
  var FAR_F = HEAD + "in vec2 q;out vec4 o;uniform sampler2D uC;uniform vec2 uPx,uFocus;void main(){vec4 c=vec4(0);for(int i=0;i<4;i++){vec4 t=texture(uC,q+(vec2(float(i&1),float(i>>1))-.5)*2.*uPx);float w=smoothstep(uFocus.x*.8,uFocus.x*1.15,t.a*300.);c+=vec4(min(t.rgb,vec3(12.))*w,w);}o=c*.25;}";
  // The film. First the edges: a slanting one is drawn by the pixel, in steps; each step is found and laid back along the line it came from (a point the line runs right through takes half from either side). Then the lens, which
  // spreads every point over a pixel or two and gives the corners less light. Then the film itself: the colors of a bright thing leak into one another, so that
  // a red tube burns to white in the middle; darks keep their depth, and nothing but a lamp is ever quite white. (uDull: a machine that can only hold light up to 1, where a lamp must be made bright again.) The grain lies in soft clumps, thinner in the light.
  var POST_F = HEAD + "in vec2 q;out vec4 o;uniform sampler2D uC,uB1,uB2,uB3;uniform float uT,uFlash,uRed,uSlow,uFine,uDull,uGain,uVeil;" +
    "vec3 film(vec3 x){return pow(clamp((x*(3.531*x+.0011))/(x*(3.451*x+.836)+.124),0.,1.),vec3(1./2.2));}float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}" +
    "void main(){vec2 u=q,m=q-.5,px=1./vec2(textureSize(uC,0)),X=vec2(px.x,0.),Y=vec2(0.,px.y);vec4 C=texture(uC,q),N=texture(uC,q+Y),S=texture(uC,q-Y),E=texture(uC,q+X),W=texture(uC,q-X);" +
    "if(uFine>.5){float hi=max(C.a,max(max(N.a,S.a),max(E.a,W.a))),lo=min(C.a,min(min(N.a,S.a),min(E.a,W.a)));if(hi-lo>max(.07,hi*.16)){bool hz=abs(N.a+S.a-2.*C.a)>=abs(E.a+W.a-2.*C.a);float a=hz?N.a:E.a,b=hz?S.a:W.a,sg=abs(a-C.a)>=abs(b-C.a)?1.:-1.,ot=sg>0.?a:b,ob=sg>0.?b:a,g=abs(ot-C.a)*.25,md=(ot+C.a)*.5;" +
    "if((C.a-ot)*(ob-C.a)<g*abs(ot-C.a)){vec2 st=(hz?Y:X)*sg,al=hz?X:Y,e=q+st*.5;float d1=0.,d2=0.,l1=0.,l2=0.;bool f1=false,f2=false;for(float i=0.;i<uFine;i+=1.){float k=i<1.?1.:i<2.?1.5:i<6.?2.:i<7.?4.:8.;if(!f1){d1+=k;l1=texture(uC,e-al*d1).a-md;f1=abs(l1)>=g;}if(!f2){d2+=k;l2=texture(uC,e+al*d2).a-md;f2=abs(l2)>=g;}if(f1&&f2)break;}" +
    "if((d1<d2?l1<0.:l2<0.)!=(C.a<md)){u=q+st*(.5-min(d1,d2)/(d1+d2));C=texture(uC,u);}}else C=mix(C,(hz?N+S:E+W)*.5,.6);}}" +
    "C.rgb=clamp(C.rgb,min(min(N.rgb,S.rgb),min(E.rgb,W.rgb))*.75,max(max(N.rgb,S.rgb),max(E.rgb,W.rgb))*1.35+.02);" +
    "vec3 c=vec3(0.);float w=0.;for(int i=0;i<5;i++){vec3 t=clamp((i==0?C:i==1?N:i==2?S:i==3?E:W).rgb,vec3(0.),vec3(12.));float k=(i==0?1.:.10)/(1.+1.6*max(t.r,max(t.g,t.b)));c+=t*k;w+=k;}c/=w;c*=1.+uDull*2.5*smoothstep(.60,1.,min(c.r,min(c.g,c.b)));" +
    "c+=texture(uB1,q).rgb*vec3(.052,.041,.034)+(texture(uB2,q).rgb*.104+texture(uB3,q).rgb*.31)*uVeil;c*=uGain*(1.-.16*smoothstep(.15,.75,dot(m,m)*1.25));{float y=dot(c,vec3(.3,.6,.1));c*=y/(y+.012);}c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*vec3(.75,.95,1.35),uSlow*.55);" +
    "float pk=max(c.r,max(c.g,c.b));c=mix(c,vec3(pk),.25*smoothstep(1.5,8.,pk));c=mat3(.9449,.0148,.0148,.0274,.9575,.0274,.0277,.0277,.9577)*c;c=film(c);c=mat3(1.0593,-.0159,-.0160,-.0295,1.0457,-.0295,-.0298,-.0298,1.0455)*c;c=clamp(c,0.,1.);" +
    "float gr=smoothstep(.42,.60,c.r/(c.g+.001))*smoothstep(.985,.90,c.r/(c.g+.001))*smoothstep(1.,.80,c.b/(c.g+.001)),l=dot(c,vec3(.3,.59,.11));if(gr>0.){vec3 k=c;k.r=mix(k.r,.93*k.g,.62);k=mix(vec3(dot(k,vec3(.3,.59,.11))),k,.88);k*=l/max(dot(k,vec3(.3,.59,.11)),.001);c=mix(c,k,gr);}c=.012+.988*c;c+=vec3(.012,.004,-.010)*l+vec3(-.002,0.,.005)*(1.-l);c+=uFlash*vec3(1.,.93,.78)*.30;c=mix(c,vec3(.5,.02,.0)*l*1.6,uRed);" +
    "vec2 g=floor(gl_FragCoord.xy+fract(uT)*61.);float n=(h(g)+h(g+vec2(1.,0.))+h(g+vec2(0.,1.))-1.5)*.5;c+=n*.012*(1.-.55*l);o=vec4(c,1.);}";
  // The film's own numbers, read out of the stage above, for dim(): whatever film is in there, a shade comes out of it as deep as it was meant
  (function () {
    var f = /\(x\*\(([\d.]+)\*x\+([\d.]+)\)\)\/\(x\*\(([\d.]+)\*x\+([\d.]+)\)\+([\d.]+)\)/.exec(POST_F) || [0, "2.51", ".03", "2.43", ".59", ".14"], x = /c\*=(\d*\.\d+);c=mix\(c,vec3\(dot/.exec(POST_F);
    ["A", "B", "C", "D", "E"].forEach(function (n, i) { BIG_F = BIG_F.split("FILM_" + n).join(f[i + 1]); }); BIG_F = BIG_F.split("FILM_X").join(x ? x[1] : "1.");
  })();
  var BRIGHT_F = HEAD + "in vec2 q;out vec4 o;uniform sampler2D uC;uniform vec2 uPx;uniform float uCut;void main(){vec3 c=vec3(0);if(uCut<-1.5){float k=-2.-uCut,W=0.;int n=int(1.5/sqrt(k)+.5);for(int i=-n;i<=n;i++)for(int j=-n;j<=n;j++){vec2 s=vec2(i,j);float w=exp(-k*dot(s,s));c+=texture(uC,q+s*3.*uPx).rgb*w;W+=w;}o=vec4(c/W,1.);return;}for(int i=0;i<4;i++){vec2 s=vec2(float(i&1)-.5,float(i>>1)-.5)*2.;c+=min(texture(uC,q+s*uPx).rgb,vec3(24.));}c*=.25;float l=max(c.r,max(c.g,c.b));o=vec4(c*smoothstep(uCut,uCut+.6*(1.+step(0.,uCut)),l+.0001)*smoothstep(0.,.1,q.x),1.);}";
  // On a clear night the far side of town is as sharp as the near one: only the wet air of rain and snow (uAir) softens it. The lens hands on, beside the color, how bright the
  // eye will find each point, for the film to find its edges by. And a point that is no color at all (some sum gone wrong) takes that of its neighbor, before the blur can spread it.
  LENS_F = LENS_F.replace("uniform float uT,uN;", "uniform float uT,uN,uAir;bool bad(vec3 c){return any(greaterThanEqual(floatBitsToUint(c)&0x7fffffffu,uvec3(0x7f800000u)));}")
    .replace("void main(){vec4 c0=texture(uC,q);", "void main(){vec4 c0=texture(uC,q);if(bad(c0.rgb)){vec2 px=2./vec2(textureSize(uC,0));for(int i=0;i<4;i++){vec4 t=texture(uC,q+px*(i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*2.-5.)));if(!bad(t.rgb)){c0=t;break;}}if(bad(c0.rgb))c0.rgb=vec3(0.);}")
    .replace("vec4 t=texture(uC,u);float k=", "vec4 t=texture(uC,u);if(bad(t.rgb))continue;float k=").replace("vec4 f=texture(uFar,q);", "if(uAir>.01){vec4 f=texture(uFar,q);").replace("b*.40);", "b*.40*uAir);}")
    .replace("o=vec4(c,1.);}", "if(!(c.r+c.g+c.b>=0.))c=vec3(0.);float y=dot(c,vec3(.3,.6,.1));o=vec4(c,sqrt(y/(y+.18)));}");
  FAR_F = FAR_F.replace("*2.*uPx);", "*2.*uPx);if(any(greaterThanEqual(floatBitsToUint(t.rgb)&0x7fffffffu,uvec3(0x7f800000u))))t=vec4(0.);");
  // A room behind glass seen square on: the cosine may come out a hair over 1, and the fourth power of less than nothing is no color at all. It hung there as a small white or black brick.
  BIG_F = BIG_F.replace("pow(1.-max(abs(d.x),0.),4.)", "pow(max(0.,1.-abs(d.x)),4.)").replace("(abs(rd.x)<1e-4?1e-4:rd.x)", "(abs(rd.x)<1e-4?(rd.x>0.?1e-4:-1e-4):rd.x)").replace("(abs(rd.y)<1e-4?1e-4:rd.y)", "(abs(rd.y)<1e-4?(rd.y>0.?1e-4:-1e-4):rd.y)")
  // A yard line far off is thinner than a pixel: then each pixel takes just as much paint as lies in it, and the line grows faint and does not break into dashes.
    .replace("vec4 art(vec2 q,vec4 r){", "float part(float d,float w,float f){f=max(f,1e-4)*1.25;return clamp((min(d+f*.5,w)-max(d-f*.5,-w))/f,0.,1.);}vec4 art(vec2 q,vec4 r){").replace("five=line(m5,.07);", "fz=length(vec2(dFdx(wz),dFdy(wz))),five=mix(line(m5,.07),part(m5,.07,fz),smoothstep(.05,.11,fz));").replace("line(m1,.055)*hs", "mix(line(m1,.055),part(m1,.055,fz),smoothstep(.04,.09,fz))*hs");
  // A wire, a streak of rain or a flake thinner than a pixel and a half is drawn that wide and fainter by as much, so that it stays a line and does not break up into dots. uThin: three quarters of a pixel, a yard away.
  if (FX_V.indexOf("uThin") < 0 && FX_V.indexOf("uPx") < 0) {
    FX_V = FX_V.replace("uniform vec3 uCam,uRt,uUp;", "uniform vec3 uCam,uRt,uUp;uniform float uThin;out float vW;").replace("float s=i0.w;", "float s=i0.w;vW=1.;").replace("p=i0.xyz+a*(q.y*.5)+w*q.x*s;", "p=i0.xyz+a*(q.y*.5);float ss=max(s,length(p-uCam)*uThin);vW=s/ss;p+=w*q.x*ss;")
      .replace("}else p=i0.xyz+(uRt*q.x*i3.y+uUp*q.y)*s;", "}else{float ss=k==0?max(s,length(i0.xyz-uCam)*uThin*1.3):s;vW=s*s/(ss*ss);s=ss;p=i0.xyz+(uRt*q.x*i3.y+uUp*q.y)*s;}");
    FX_F = FX_F.replace("in float vD;", "in float vD,vW;").replace("a=max(a,0.)*vM.y;", "a=max(a,0.)*vM.y*vW;");
  }
  // Lamps as a lens sees them. A floodlight is thousands of times too bright for any film: each lamp of a bank burns a white spot, wide if it is aimed at you and small if it is
  // turned away, and the spots run together into one uneven shape, with a tight glare round it and one short upright streak (40; the wide faint veil is the lens's own, in finish).
  // In rain and snow the air below the lamps lights up, and only there, and what falls through it catches the light, brightest close to the lamps (41). A street lamp's glare is
  // the same thing, small (42), and a headlight's is smaller still, and only for whoever it points at (43); on the road before it lies a soft patch of its light (44).
  FX_V = FX_V.replace("gl_Position=uVP*vec4(p,1.);}", "if(k==40||k==41){vec3 D=cross(uRt,uUp),e=i0.xyz-uCam;float z=dot(e,D),l=length(e);if(z<.3*l){gl_Position=vec4(2.,2.,2.,1.);return;}" +
    "vec2 t=vec2(uRt.z,uUp.z)-vec2(dot(e,uRt),dot(e,uUp))/z*D.z;vC=vec4(s,k==40?i2.y+clamp(D.z/z,-.1,.1):i2.y,k==40?i2.z:i2.z*t.x,atan(-e.z,abs(e.x)));vM=k==40?vec4(t.x,i3.z,t.y,i1.w):vec4(i3.x,i3.z,length(t),i1.w);p=uCam+(p-uCam)*mix(.93,.80,i2.y);}if(k==44)p=i0.xyz+i1.xyz*(q.y*.5+.5)+vec3(i1.z,0.,-i1.x)/max(length(i1.xz),.01)*q.x*s;gl_Position=uVP*vec4(p,1.);}");
  FX_F = FX_F.replace("void main(){",
    // one size of flake: one to a cell, somewhere in it, drawn out along its path g; never narrower than a pixel and a half, but fainter by as much
    "float fl(vec2 p,float c,float r,float w,vec2 g,float few){vec2 i=floor(p/c);float h=hz(i+7.3);if(h<few)return 0.;float R=max(r,.85*w),A=R*2.4;vec2 d=p-(i+.5)*c-(vec2(hz(i+3.1),hz(i+19.7))-.5)*max(c-2.*A,0.),e=vec2(dot(d,g)/A,(d.x*g.y-d.y*g.x)/R);h=(h-few)/(1.-few);return exp(-1.7*dot(e,e))*(.2+.8*h*h)*min(1.,r*r/(R*R));}void main(){").replace("a=max(a,0.)*vM.y",
    "if(k==40){vec2 p=q*vC.x,t=vM.xz;bool big=vC.y>.5;float r2=dot(p,p),w=fwidth(p.y),R=big?2.3:1.6,o=max(0.,1.-r2/(vC.x*vC.x)),g=0.,e=.20+w*w*.5,rr=big?.37:.185;int n=big?15:12;if(o>0.)for(int i=0;i<n;i++){float u=big?(float(i%5)-2.)*1.65:(float(i%6)-2.5)*1.2227,h=fract(vC.z*7.3+float(i*i)*.371+float(i)*.618),m=vC.w*.6-u*.16-(h-.5)*1.3,l=.22+1.15*exp(-2.2*m*m);" +
    "vec2 d=p-(t*u+vec2(0.,big?float(i/5)*1.7-1.7:i<6?1.03:-1.03))/(1.+u*(vC.y-(big?1.:0.)));float z=dot(d,d);g+=l*(.0454/(z+e)+6.*exp(-z/(rr*(.35+.65*l)+w*w*.4)));}float y=abs(p.y)/R,x=p.x/(.10*R+.02*abs(p.y)+w);y=max(0.,1.-y/2.6);a=(g+.15*exp(-x*x)*y*y)*o*o;c=mix(vec3(1.,.965,.86),vec3(.98,.985,1.),clamp((sqrt(r2)/R-1.)*.5,0.,1.));}" +
    "else if(k==41){float s=vC.x,y=(1.-q.y)*s,x=q.x*s*1.25,L=vM.z*(vC.y>.5?3.3:3.06),R=vC.y>.5?2.3:1.6,u=max(abs(x)-L*.7,0.)/(y*.75+.8),w=fwidth(x);a=R/(y+.79*R)*exp(-1.5*u*u)*smoothstep(0.,.9,y)*(1.-smoothstep(.55,1.95,y/s))*(1.-q.x*q.x);" +
    "if(vM.x>.5){vec2 g=normalize(vec2(vC.z,1.)),P=vec2(x+uT*.35+.18*sin(uT*.8+y*.7),y-uT*1.5);float n=nz(vec2(x*.30+uT*.25,y*.22-uT*.45)),f=0.,few=.25+.6*smoothstep(.1,1.3,y/s);for(int i=0;i<5;i++){float J=float(i),r=i<3?.045:i<4?.075:.115;mat2 m=mat2(cos(J*1.3),sin(J*1.3),-sin(J*1.3),cos(J*1.3));f+=fl(m*(P+vec2(uT*(J*.23-.4)+J*3.7,uT*J*.31)),.60+.19*J,r,w,m*g,i<3?few:mix(.55,1.,few*.5))*(i<3?1.:i<4?1.5:2.2);}a*=mix(1.,.55+.55*n+5.5*f*min(1.,a*2.4),smoothstep(.17,.07,w));}" +
    "else{float X=x-vC.z*y,b=nz(vec2(X*.55+uT*.6,y*.16-uT*2.6)),n=nz(vec2(X*10.5,y*.62-uT*9.)),m=nz(vec2(X*19.+5.,y*1.05-uT*16.));a*=(.74+.52*b)*(1.+smoothstep(.085,.036,w)*(1.1*smoothstep(.58,.97,n)-.19)+smoothstep(.052,.021,w)*(1.9*smoothstep(.62,.97,m)-.27));}c=vec3(1.,.975,.94);}" +
    "else if(k==42){float f=max(0.,1.-r*r);a=f*f*.030/(r+.02);}else if(k==43){float f=max(0.,1.-r);a=f*f*.0075/(r*r+.008);}else if(k==44){float y=q.y*.5+.5,x=q.x/(.30+.70*y),e=max(0.,1.-x*x);a=e*e*smoothstep(0.,.30,y)*(1.-y)*sqrt(1.-y)*2.;}a=max(a,0.)*vM.y");
  // The evening sky was brighter than the lit street under it, which no camera ever sees: at the blue hour a lit brick wall is six times as bright as the sky. (Only for the sky as it was drawn before; a new one brings its own light.)
  if (SKY_F.indexOf("uTop,uMid,uLow,uMoon") > 0) SKY_F = SKY_F.replace("disk*(1.-.75*w)*min(1.,mv)", "disk*(1.-.75*w)*min(1.,mv)*(1.-uRain)*(1.-uSnow)").replace("c+=uMoon*(1.9*exp(-md*34.)+.55*exp(-md*8.))*(1.-.5*w);", "c+=uMoon*(1.9*exp(-md*34.)+.55*exp(-md*8.))*(1.-.5*w)*(1.-uRain)*(1.-uSnow);").replace("o=vec4(c,1.);}", "c=mix(c,mix(vec3(dot(c,vec3(.3,.6,.1)))*vec3(.62,.92,1.55),c,.45)*.33,uDusk);c*=mix(1.,.50,uSun)*mix(1.,.35,uRain)*mix(1.,.26,uSnow)*mix(1.,.45,(1.-uSun)*(1.-uDusk)*(1.-uRain)*(1.-uSnow));o=vec4(c,1.);}");
  var BLUR_F = HEAD + "in vec2 q;out vec4 o;uniform sampler2D uC;uniform vec2 uPx;void main(){vec4 c=texture(uC,q)*.227;c+=(texture(uC,q+uPx*1.385)+texture(uC,q-uPx*1.385))*.316;c+=(texture(uC,q+uPx*3.23)+texture(uC,q-uPx*3.23))*.0703;o=c;}";

  // the edges of the picture do not split white into red and blue, as a cheap lens does, but for the very corners
  POST_F = POST_F.replace("dot(q-.5,q-.5)*.0045", "max(dot(q-.5,q-.5)-.32,0.)*.0060");
  // a streak of rain thinner than a point of the picture is drawn as wide as one and fainter by as much, or it breaks into dots
  (function (a, b) { if (FX_V.indexOf(a) > 0 && FX_V.indexOf(b) > 0) FX_V = FX_V.replace(a, "vec3 p;int k=int(i1.w+.5);float s=i0.w,fine=1.;if(k==3){float m=length(i0.xyz-uCam)*.0019;if(s<m){fine=s/m;s=m;}}if(k==13)").replace(b, "vM=vec4(i3.x,i3.z*fine,"); })("vec3 p;int k=int(i1.w+.5);float s=i0.w;if(k==13)", "vM=vec4(i3.x,i3.z,");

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
    m = shape(); [[0, 0, 0, 0.62], [0.42, 0.22, 0.10, 0.46], [-0.36, 0.26, -0.18, 0.44], [0.04, -0.10, 0.44, 0.42], [-0.08, 0.40, 0.24, 0.40]].forEach(function (c) { var at = m.v.length; lathe(m, ballProf(3, 0.5).map(function (p) { return [p[0] * c[3], p[1] * c[3]]; }), 5); for (var q = at; q < m.v.length; q += 9) { m.v[q] += c[0]; m.v[q + 1] += c[1]; m.v[q + 2] += c[2]; } });
    s.pop = m;                                             // the same popped kernel for when there are hundreds of them
    function sheet(hgt, x, z) { var h = 0.01, y = hgt(x, z); return [y, unit([(y - hgt(x + h, z)) / h, 1, (y - hgt(x, z + h)) / h])]; }
    m = shape(); (function () {                            // a torn panel, one yard across, two inches thick, bent by the blast, a corner curled over. The third number: how near the edge (2: the broken edge itself)
      var e = [[-0.50, -0.46], [-0.20, -0.50], [0.05, -0.44], [0.16, -0.49], [0.50, -0.42], [0.47, -0.08], [0.50, 0.20], [0.36, 0.27], [0.40, 0.46], [0.12, 0.38], [-0.06, 0.50], [-0.28, 0.43], [-0.50, 0.49], [-0.44, 0.12]], n = e.length, R = [0.40, 0.75, 1], T = 0.028;
      function hgt(x, z) { return 0.34 * x * x + 0.9 * Math.pow(Math.max(0, x + z - 0.38), 2) - 0.8 * Math.pow(Math.max(0, -x + 0.6 * z - 0.36), 2) + 0.018 * Math.sin(9 * x + 5 * z); }
      [1, -1].forEach(function (g) {
        var q = sheet(hgt, 0, 0), k = [[vert(m, 0, q[0] + g * T, 0, q[1][0] * g, q[1][1] * g, q[1][2] * g, 0.5, 0.5, 0)]];
        R.forEach(function (r) { k.push(e.map(function (c) { var x = c[0] * r, z = c[1] * r, q = sheet(hgt, x, z); return vert(m, x, q[0] + g * T, z, q[1][0] * g, q[1][1] * g, q[1][2] * g, x + 0.5, z + 0.5, r); })); });
        for (i = 0; i < n; i++) { var i2 = (i + 1) % n; m.i.push(k[0][0], k[1][i], k[1][i2]); for (j = 1; j < R.length; j++) m.i.push(k[j][i], k[j + 1][i], k[j + 1][i2], k[j][i], k[j + 1][i2], k[j][i2]); }
      });
      for (i = 0; i < n; i++) { var a = e[i], b = e[(i + 1) % n], nn = unit([b[1] - a[1], 0, a[0] - b[0]]), v = [[a, 1], [b, 1], [b, -1], [a, -1]].map(function (c) { return vert(m, c[0][0], hgt(c[0][0], c[0][1]) + c[1] * T, c[0][1], nn[0], 0, nn[2], c[0][0] + 0.5, c[0][1] + 0.5, 2); }); m.i.push(v[0], v[1], v[2], v[0], v[2], v[3]); }
    })(); s.plate = m;
    m = shape(); (function () {                            // half an awning torn loose: canvas folded over itself and creased, one across. u runs along it, v away from the tear
      var nx = 20, nz = 16; function hgt(x, z) { return 0.30 - 1.15 * Math.pow(Math.abs(x + 0.10 * Math.sin(z * 5)), 1.35) + 0.10 * Math.sin(7 * x + 5 * z + 1) * (0.4 + z + 0.5) + 0.055 * Math.sin(13 * z - 6 * x) + 0.030 * Math.sin(23 * x + 9 * z); }
      for (j = 0; j <= nz; j++) for (i = 0; i <= nx; i++) { var x = i / nx - 0.5, z = j / nz - 0.5, q = sheet(hgt, x, z); vert(m, x, q[0], z + 0.06 * Math.sin(x * 9), q[1][0], q[1][1], q[1][2], i / nx, j / nz); if (j < nz && i < nx) { var p = j * (nx + 1) + i; m.i.push(p, p + 1, p + nx + 2, p, p + nx + 2, p + nx + 1); } }
    })(); s.cloth = m;
    return s;
  }
  function turn(v) { for (var i = 0; i < v.length; i += 9) { var y = v[i + 1], z = v[i + 2]; v[i + 1] = -z; v[i + 2] = y; y = v[i + 4]; z = v[i + 5]; v[i + 4] = -z; v[i + 5] = y; } return v; }

  // ---------- matrices (column major)
  function mul(a, b) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
  function persp(sx, sy, n, f) { return new Float32Array([1 / sx, 0, 0, 0, 0, 1 / sy, 0, 0, 0, 0, (f + n) / (f - n), 1, 0, 0, -2 * f * n / (f - n), 0]); }
  function ortho(w, h, n, f) { return new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, 2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); }
  function look(p, r, u, d) { return new Float32Array([r[0], u[0], d[0], 0, r[1], u[1], d[1], 0, r[2], u[2], d[2], 0, -(r[0] * p[0] + r[1] * p[1] + r[2] * p[2]), -(u[0] * p[0] + u[1] * p[1] + u[2] * p[2]), -(d[0] * p[0] + d[1] * p[1] + d[2] * p[2]), 1]); }

  var SKINS = {                                          // leather, stripes and laces, glow
    football: [[0.150, 0.061, 0.040], [0.72, 0.70, 0.64], 0], popcorn: [[0.80, 0.79, 0.74], [0.95, 0.62, 0.03], 0], cob: [[0.03, 0.03, 0.032], [0.95, 0.62, 0.03], 0],
    gold: [[0.95, 0.58, 0.05], [0.98, 0.95, 0.8], 0.12], pig: [[0.035, 0.035, 0.04], [0.16, 0.16, 0.18], 0], dog: [[0.10, 0.30, 0.55], [0.35, 0.85, 1], 0.9]
  };
  // edge: the border sewn round the number
  var AWAY = { shirt: [0.74, 0.75, 0.77], num: [0.20, 0.010, 0.016], pants: [0.17, 0.010, 0.015], sock: [0.70, 0.71, 0.73], hat: [0.20, 0.008, 0.014], stripe: [0.78, 0.78, 0.80], cage: [0.62, 0.62, 0.64], glove: [0.72, 0.72, 0.74], edge: [0.020, 0.018, 0.020] };
  var HOME = { shirt: [0.020, 0.020, 0.023], num: [0.86, 0.50, 0.035], pants: [0.52, 0.285, 0.030], sock: [0.020, 0.020, 0.023], hat: [0.012, 0.012, 0.015], stripe: [0.90, 0.52, 0.03], cage: [0.03, 0.03, 0.03], glove: [0.024, 0.024, 0.027], edge: [0.70, 0.70, 0.71] };
  var STAR = { shirt: [0.185, 0.010, 0.016], num: [0.74, 0.74, 0.76], pants: [0.585, 0.595, 0.615], sock: [0.17, 0.010, 0.015], hat: [0.62, 0.63, 0.66], stripe: [0.30, 0.012, 0.02], cage: [0.20, 0.01, 0.016], glove: [0.17, 0.01, 0.015], edge: [0.022, 0.018, 0.020] };
  var TINTS = { T: [0.35, 0.75, 1], B: [1, 0.42, 0.12], U: [0.3, 1, 0.62], S: [1, 0.78, 0.15], P: [0.75, 0.45, 1], H: [1, 0.35, 0.45] };
  var CODES = "TSBUPH";

  // Whoever is near smears over what lies behind him, and what lies behind does not shine into his head and arms: if anything much nearer comes past a point while the shutter is open, the point is blurred as far as that
  // moved, and what is far off only as far as itself. (zn: how near that is, vo: how far the point itself moved.) Not on a slower machine.
  LENS_F = LENS_F.replace("void main(){vec4 c0=texture(uC,q);", "float zn;vec2 vo;void main(){vec4 c0=texture(uC,q);").replace(/v\*=min\(1\.,(\.0\d+)\/max\(l,1e-5\)\);\}/, "v*=min(1.,$1/max(l,1e-5));zn=z;vo=v;if(uN>8.){vec4 g=uVP*vec4(uEye+d*min(z,24.)+uMove,1.);vec2 r=q-(g.xy/max(g.w,.05)*.5+.5);r*=min(1.,$1/max(length(r),1e-5));" +
    "if(dot(r,r)>2e-6){for(int i=0;i<4;i++){float a=texture(uC,q+r*(i<2?float(i)*.22-.46:float(i)*.22-.20)).a*300.;if(a>.6&&a<zn*.72)zn=a;}if(zn<z*.72){g=uVP*vec4(uEye+d*zn+uMove,1.);v=q-(g.xy/max(g.w,.05)*.5+.5);v*=min(1.,$1/max(length(v),1e-5));}}}}")
    .replace("float k=step(.002,t.a)*step(z*.55,t.a*300.);", "float k=uN>8.?1.:step(z*.55,t.a*300.);if(zn<z*.72&&t.a*300.>zn*1.4)t=texture(uC,q+vo*dot(u-q,v)/max(dot(v,v),1e-9));k*=step(.002,t.a);");

  function make(opts) {
    var canvas = document.createElement("canvas"), gl;
    try { gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: false }); } catch (e) { gl = null; }
    if (!gl) return null;
    var V = { canvas: canvas, ok: true, level: 0 }, P = {}, M = {}, T = {}, W = 0, H = 0, size = null, hdr = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");
    var aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    var EXTRAS = ["EXT_texture_filter_anisotropic", "KHR_parallel_shader_compile", "OES_sample_variables"];      // a context that comes back has forgotten what it was asked for
    canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); V.ok = false; V.lost = true; });
    canvas.addEventListener("webglcontextrestored", function () { size = null; EXTRAS.forEach(function (n) { gl.getExtension(n); }); hdr = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float"); try { build(); V.ok = true; if (W) V.resize(W, H); } catch (e) { V.ok = false; } });

    // All the programs go to the graphics chip at once and none is waited for: it works on them side by side while the page goes on. V.up() says when they are ready;
    // until then nothing is drawn, and the game shows a still of the stadium. A program made later on is waited for there and then
    var par = gl.getExtension("KHR_parallel_shader_compile"), waiting = [], first = [];
    function prog(v, f) {
      var q = { p: gl.createProgram(), u: {}, s: [] };
      [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) { var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o); gl.attachShader(q.p, o); q.s.push(o); });
      gl.linkProgram(q.p); if (V.live) check(q); else waiting.push(q); return q;
    }
    function check(q) {
      var p = q.p; if (!gl.isProgram(p) && !gl.isContextLost()) { if (window.console) console.warn("3D: could not build a picture, its program was thrown away before it was ready"); return; }
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error("shader: " + q.s.map(function (o) { return gl.getShaderInfoLog(o) || ""; }).join(" ") + " link: " + gl.getProgramInfoLog(p));
      for (var i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { var a = gl.getActiveUniform(p, i), k = a.name.replace("[0]", ""); q.u[k] = { at: gl.getUniformLocation(p, a.name), type: a.type }; }
      q.s.forEach(function (o) { gl.deleteShader(o); }); q.s = null;
    }
    V.lacks = function () { return !street ? 0 : street.ready && (street.shot & 7) === 7 ? street.lack || 0 : 1; };      // how much of the last picture was not there yet: the people in the stands, and the things of the town (counted only while V.hush)
    V.up = function (now) {
      if (V.live) return true; if (gl.isContextLost()) return false;
      if (par && !now) for (var i = 0; i < waiting.length; i++) if (!gl.getProgramParameter(waiting[i].p, par.COMPLETION_STATUS_KHR)) return false;
      try { waiting.splice(0).forEach(check); V.live = true; first.splice(0).forEach(function (f) { f(); }); } catch (e) { V.ok = V.live = false; if (window.console) console.warn("3D view unavailable:", e.message); return false; }
      return true;
    };
    // Leaves, wires and rails against the sky. At the edge of a leaf only as many of a pixel's samples are filled as the leaf covers, so a tree a hundred yards off has a soft outline and does not glitter.
    // A wire or a rod thinner than a pixel is drawn a pixel wide with only some of the samples filled, so that it stays one faint line and does not break up into dashes; aR is how thick it is (town.js marks them). A flat strip (aR below 0) fades out instead.
    // Where the browser cannot fill single samples, everything is drawn as before.
    var fine = !!gl.getExtension("OES_sample_variables");
    prog = (function (make) {
      var cut = "if(t.a*(1.+max(lod,0.)*.34)<.5)discard;", main = "void main(){int id=int(vQ.x+.5);", gone = "if(fract(vI.w)>.004&&1.-fract(vI.w)*2.5<=sift(gl_FragCoord.xy+vI.x*7.))discard;", pos = " if(uFlip>.5){vP.y=-vP.y;";
      return function (v, f) {
        // light and color are taken where a thing really covers the pixel, or a ledge thinner than a pixel, far off, comes out as a black or a white speck
        var io = "out vec3 vP,vN,vL;out vec2 vT;out vec4 vC;", mid = "out vec3 vP;centroid out vec3 vN,vL;out vec2 vT;centroid out vec4 vC;", inn = function (t) { return t.replace(/out /g, "in "); };
        if (v.indexOf(io) > 0 && v.indexOf("out float vS;") > 0 && f.indexOf(inn(io)) > 0 && f.indexOf("in float vS;") > 0) { v = v.replace(io, mid).replace("out float vS;", "centroid out float vS;"); f = f.replace(inn(io), inn(mid)).replace("in float vS;", "centroid in float vS;"); }
        if (!fine || f.indexOf(cut) < 0 || f.indexOf(main + gone) < 0 || v.indexOf(pos) < 0 || v.indexOf("out float vS;") < 0) return make(v, f);
        var v2 = v.replace("out float vS;", "out float vS,vR;layout(location=10) in float aR;uniform float uPix;").replace(pos, " vR=1.;{float r=abs(aR)*.00125*i0.w,w=length(vP-uCam)*uPix*.55;if(aR>.5&&r<w){vP+=vN*(w-r);vR=r/w;}if(aR<-.5)vR=smoothstep(.25,.75,r/w);}" + pos),
          f2 = f.replace("#version 300 es\n", "#version 300 es\n#extension GL_OES_sample_variables : require\n").replace("in float vS;", "in float vS,vR;")
            .replace(main + gone, "int here=-1;void some(float a,float k){int N=max(gl_NumSamples,1),n=int(a*float(N)+.5),s=int(k*float(N))%N,m;if(n<1)discard;m=(1<<n)-1;gl_SampleMask[0]=(n>=N?-1:((m<<s)|(m>>(N-s)))&((1<<N)-1))&here;}" + main + "if(fract(vI.w)>.004){int N=max(gl_NumSamples,1),n=int((1.-fract(vI.w)*2.5)*float(N)+sift(gl_FragCoord.xy+vI.x*7.)),s=int(fract(vI.x*3.7)*float(N))%N,m=(1<<n)-1;if(n<1)discard;if(n<N)here=((m<<s)|(m>>(N-s)))&((1<<N)-1);}gl_SampleMask[0]=here;if(vR<.98){if(vR<(gl_NumSamples>2?.10:gl_NumSamples>1?.22:.42))discard;some(max(vR,1.01/float(max(gl_NumSamples,1))),.0);}")
            .replace(cut, "{float la=t.a*(1.+max(lod,0.)*.34);some(clamp((la-.5)/max(fwidth(la),.05)+.5,0.,1.)*smoothstep(9.1,7.7,lod),h11(vI.x*13.+floor(vQ.z)+tl));}").replace("float nv=max(dot(n,v),0.);vec3 F0=", "float nv=min(max(dot(n,v),0.),1.);vec3 F0=").replace("n=normalize(vN);if(dot(n,v)<0.", "n=normalize(vN+vec3(0.,1e-3,0.));if(dot(n,v)<0.");
        if (f2.indexOf("in float vS,vR;") < 0) return make(v, f);
        try { return make(v2, f2); } catch (e) { if (window.console) console.warn("plain leaves:", e.message); return make(v, f); }
      };
    })(prog);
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

    // The turf from the side: a strip a yard and a half long of blades standing in tufts, dark at the root and light at the tip, each its own green. The field's
    // shader looks through rows of these. red: how light, green: how olive, blue: how it glints, alpha: how much is filled; the first three already times alpha.
    function turfBlades() {
      var S = 1024, R = 32, d = new Float32Array(S * R * 4), out = new Uint8Array(S * R * 4), i, k, y, o, tufts = 112;
      for (i = 0; i < 760; i++) {
        var u = Math.floor(hash(i + 0.11) * tufts), big = hash(u * 1.7 + 0.3), x0 = (u + 0.5 + (hash(i + 0.23) - 0.5) * 0.7) * S / tufts, lean = (hash(i + 0.31) - 0.5) * 15 + (hash(u * 2.3 + 0.7) - 0.5) * 8, tall = R * (0.36 + 0.34 * big + 0.29 * hash(i + 0.47)), w = 0.85 + 0.75 * hash(i + 0.53);
        var tone = (0.42 + 1.05 * hash(i + 0.61)) * (0.66 + 0.68 * hash(u * 3.1 + 0.9)), olive = clamp(hash(i + 0.71) * 0.7 + hash(u * 4.7 + 0.2) * 0.4, 0, 1), shine = hash(i + 0.83) < 0.10 ? 1 : 0;
        for (y = 0; y < tall; y++) {
          var t = y / tall, h = y / R, x = x0 + lean * t * t, hw = w * (1.05 - 0.75 * t * t), lit = tone * (0.10 + 0.90 * Math.pow(h, 0.8) * 1.25), gl2 = shine * Math.max(0, 1 - Math.abs(t - 0.72) * 4);
          for (k = Math.floor(x - hw - 1); k <= x + hw + 1; k++) { var a = clamp(hw + 0.5 - Math.abs(k + 0.5 - x), 0, 1); if (!a) continue; o = (y * S + (k % S + S) % S) * 4; d[o] += (lit - d[o]) * a; d[o + 1] += (olive - d[o + 1]) * a; d[o + 2] += (gl2 - d[o + 2]) * a; d[o + 3] += (1 - d[o + 3]) * a; }
        }
      }
      for (i = 0; i < S * R; i++) { var q = d[i * 4 + 3]; out[i * 4] = Math.min(255, d[i * 4] * 127); out[i * 4 + 1] = d[i * 4 + 1] * 255; out[i * 4 + 2] = d[i * 4 + 2] * 255; out[i * 4 + 3] = q * 255; }
      gl.bindTexture(gl.TEXTURE_2D, T.turfBlade); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, S, R, 0, gl.RGBA, gl.UNSIGNED_BYTE, out); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    // And the turf from above, for what is too far off to show a blade, and for wear. red, green: grain of every size at once; blue: footprints; alpha: the scrapes that cleats leave
    function turfFlecks() {
      var S = 512, out = new Uint8Array(S * S * 4), c = document.createElement("canvas"), x, i, j, k, q, dice = 20261; c.width = c.height = S; x = c.getContext("2d", { willReadFrequently: true });
      for (q = 0; q < 2; q++) {
        var sum = new Float32Array(S * S), amp = 0.165;
        for (var n = S; n >= 8; n >>= 1, amp *= 0.64) {      // each size: random heights on a lattice, spread sideways first and then down, which is quick
          var st = S / n, ease = [], wide = new Float32Array(n * S), lat = new Float32Array(n * n); for (i = 0; i < n * n; i++) { dice = dice * 16807 % 2147483647; lat[i] = (dice / 2147483647 - 0.5) * 2 * amp; }
          for (i = 0; i < st; i++) ease[i] = i / st * (i / st) * (3 - 2 * i / st);
          for (j = 0, k = 0; j < n * n; j++) { var h0 = lat[j], h1 = lat[j % n === n - 1 ? j + 1 - n : j + 1] - h0; for (i = 0; i < st; i++) wide[k++] = h0 + h1 * ease[i]; }
          for (j = 0, k = 0; j < S; j++) { var up = Math.floor(j / st), dn = (up + 1) % n * S, e = ease[j % st]; up *= S; for (i = 0; i < S; i++, k++) sum[k] += wide[up + i] + (wide[dn + i] - wide[up + i]) * e; }
        }
        for (i = 0; i < S * S; i++) out[i * 4 + q] = clamp(0.5 + sum[i], 0, 1) * 255;
      }
      function wrap(px, py, draw) { [-S, 0, S].forEach(function (dx) { [-S, 0, S].forEach(function (dy) { if (px + dx < -60 || px + dx > S + 60 || py + dy < -60 || py + dy > S + 60) return; x.save(); x.translate(px + dx, py + dy); draw(); x.restore(); }); }); }
      x.fillStyle = "#000"; x.fillRect(0, 0, S, S); x.globalCompositeOperation = "lighter"; x.lineCap = "round";
      for (i = 0; i < 1150; i++) wrap(hash(i + 0.15) * S, hash(i + 0.45) * S, function () { var g = 60 + hash(i + 0.65) * 195 | 0; x.rotate(hash(i + 0.85) * 6.283); x.fillStyle = "rgb(0,0," + g + ")"; x.beginPath(); x.ellipse(0, 0, 5.6 + hash(i + 0.25) * 2, 2.5, 0, 0, 6.3); x.ellipse(-7.5, 0, 2.6, 2.1, 0, 0, 6.3); x.fill(); });
      for (i = 0; i < 560; i++) { var home = Math.floor(hash(i + 0.35) * 30), lone = hash(i + 0.21) < 0.3, g1 = hash(i + 0.31) + hash(i + 0.41) - 1, g2 = hash(i + 0.51) + hash(i + 0.61) - 1;      // scrapes come in crowds, where plays ended, and mostly run the way the play did
        wrap(((lone ? hash(i + 0.35) : hash(home + 0.13)) * S + g1 * 60 + S) % S, ((lone ? hash(i + 0.75) : hash(home + 0.77)) * S + g2 * 105 + S) % S, function () { var l = 8 + 32 * Math.pow(hash(i + 0.55), 1.6), w = 1.2 + 2.6 * hash(i + 0.05), g = 45 + 210 * Math.pow(hash(i + 0.95), 1.5) | 0, bend = (hash(i + 0.2) - 0.5) * l * 0.16; x.rotate(1.571 + (hash(i + 0.6) - 0.5) * (hash(i + 0.7) < 0.7 ? 1.0 : 3.0)); x.fillStyle = "rgb(" + g + ",0,0)"; for (k = 0; k < 2; k++) { x.beginPath(); x.moveTo(-l / 2, k * w * 1.5 - w * 0.5); x.quadraticCurveTo(0, k * w * 1.5 - w * 0.55 + bend, l / 2, k * w * 1.5 - w * 0.08); x.quadraticCurveTo(0, k * w * 1.5 + w * 0.55 + bend, -l / 2, k * w * 1.5 + w * 0.5); x.fill(); if (hash(i + 0.8) < 0.82) break; } }); }
      var px = x.getImageData(0, 0, S, S).data; for (i = 0; i < S * S; i++) { out[i * 4 + 2] = px[i * 4 + 2]; out[i * 4 + 3] = px[i * 4]; }
      gl.bindTexture(gl.TEXTURE_2D, T.turfFleck); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, out); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }
    var street = null, ticks = 0, bigVao, bigBuf, bigN = 0, bigData = new Float32Array(6 * 6 * 80), fxVao, fxBuf, fxN = 0, fxData = new Float32Array(16 * 4000), empty, sh = {};
    function build() {
      P.seat = prog(SEAT_V, SEAT_F); P.deep = prog(SNAP_V, HEAD + "uniform vec3 uBox;in vec3 vP;void main(){if(abs(vP.x)>uBox.x*.5)discard;}"); P.snap = prog(SNAP_V, SNAP_F);
      P.part = prog(PART_V, PART_F); P.depth = prog(DEPTH_V, DEPTH_F); P.men = prog(MEN_V, MEN_F); P.menDepth = prog(MEN_DEPTH_V, DEPTH_F); P.fan = prog(MEN_V, FAN_F); P.big = prog(BIG_V, BIG_F); P.sky = prog(SKY_V, SKY_F); P.fx = prog(FX_V, FX_F); P.post = prog(SKY_V, POST_F); P.lens = prog(SKY_V, LENS_F); P.far = prog(SKY_V, FAR_F); P.bright = prog(SKY_V, BRIGHT_F); P.blur = prog(SKY_V, BLUR_F);
      P.puff = prog(SKY_V, PUFF_F); P.heap = prog(SKY_V, HEAP_F);
      P.blast = prog(BLAST_V, BLAST_F); P.billow = prog(SKY_V, BILLOW_F); if (V.live) billows(); else first.push(billows);
      P.gear = prog(GEAR_V, GEAR_F); P.gearDepth = prog(GEAR_DEPTH_V, DEPTH_F); P.flat = prog(FLAT_V, FLAT_F); gearOn.length = 0;
      var s = shapes(); for (var k in s) M[k] = mesh(s[k]);
      P.cast = prog(CASTPART_V, CAST_F); P.castMan = prog(CASTMAN_V, CAST_F); dk = null; for (k in s) castOf(M[k], s[k], CASTS[k]); ghost = mesh(s.pole); castOf(ghost, s.pole, CASTS.pole); patch = mesh(s.pole); castOf(patch, s.pole, 7);
      ["art", "num", "grass"].forEach(function (n) { T[n] = gl.createTexture(); });
      grass(); paintArt(); squad();
      T.turfBlade = gl.createTexture(); T.turfFleck = gl.createTexture(); turfBlades(); turfFlecks();
      empty = gl.createVertexArray();
      if (V.live) puffs(); else first.push(puffs);
      bigVao = gl.createVertexArray(); bigBuf = gl.createBuffer(); gl.bindVertexArray(bigVao); gl.bindBuffer(gl.ARRAY_BUFFER, bigBuf);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      fxVao = gl.createVertexArray(); fxBuf = gl.createBuffer(); gl.bindVertexArray(fxVao); gl.bindBuffer(gl.ARRAY_BUFFER, fxBuf);
      for (var i = 0; i < 4; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(1 + i, 1); }
      gl.bindVertexArray(null);
      sh.s = 2048; sh.t = tex(sh.s, sh.s, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.DEPTH_COMPONENT24, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      sh.f = fbo(sh.t, true); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      if (V.live) folk(); else first.push(folk);
      P.drift1 = prog(SKY_V, DRIFT1_F); P.drift2 = prog(SKY_V, DRIFT_F); if (V.live) drifts(); else first.push(drifts);
      P.bench = prog(BENCH_V, BENCH_F); if (V.live) bench(); else first.push(bench);
      if (street) street.stop(); street = V.street = window.RCStreet ? window.RCStreet.make({ gl: gl, prog: prog, set: set, bindTex: bindTex, upload: upload, head: HEAD, light: LIGHT, hdr: hdr, small: opts.small, work: opts.town }) : null;
      if (street) street.add = (function (add) {              // the far woods: trees of every height, and here and there a gap down to the field. And the first time a model is put down, its thin parts are pointed out to the card
        return function (n, x, z, q) {
          var far = n.charCodeAt(0) === 116 && n.lastIndexOf("trees-far-", 0) === 0, m, o, g; if (far && hash(Math.floor(z / 31) * 1.7 + 0.3) < 0.15) return null;
          m = add(n, x, z, q); if (!m) return m; if (fine && !m.thin) { m.thin = true; gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.enableVertexAttribArray(10); gl.vertexAttribPointer(10, 1, gl.BYTE, false, 40, 15); gl.bindVertexArray(null); }
          if (far) { g = 0.62 + 0.55 * hash(Math.floor(z / 74) * 3.1 + 0.7) + 0.26 * hash(z * 0.77 + x); o = (m.count - 1) * 16; m.data[o + 2] += (1 - g) * m.w * 0.5 * m.data[o + 3]; m.data[o + 3] *= g; } return m;
        };
      })(street.add);
      if (street) street.gear = GEAR;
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
      size.a3 = target(Math.max(2, a >> 6), Math.max(2, b >> 6));      // for the faint veil that a bright lamp throws over the whole picture
    };
    V.quality = function (n) { n = clamp(n, 0, LV.length - 1); if (n === V.level) return; V.level = n; if (W) V.resize(W, H); };

    // ---------- people: one body in three finenesses (athlete.js), and a table of where every man's bones are
    var oz = 0, big = 1.32, A = window.RCAthlete, KIT = A.BONES * 3, MW = KIT + 12, MOST = 72, men = { n: 0, data: new Float32Array(MW * 4 * MOST), x: [], z: [], lod: [] }, BIND = [];
    function squad() {
      // The simplest body at once. The two finer ones take a second or more to work out, so a thread of their own does it (athlete.js again), and each takes its place when it comes
      var plain = A.build(2), own = null, left = 2;
      function fill(m, b) { gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, b.v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, b.i, gl.STATIC_DRAW); gl.bindVertexArray(null); m.n = b.n; }
      function finer(k, b) { fill(men.lod[k], b); left -= 1; V.bodies = 2 - left; if (!left && own) own.terminate(); }
      function here(k, wait) { setTimeout(function () { if (men.lod[k].n === plain.n) finer(k, A.build(k)); }, wait); }      // no threads to be had: one at a time, once the page stands
      men.lod = [0, 1, 2].map(function (k) {
        var b = plain, m = { n: b.n, vao: gl.createVertexArray(), vb: gl.createBuffer(), eb: gl.createBuffer(), ib: gl.createBuffer(), rows: new Float32Array(MOST), count: 0 }, vb = m.vb, eb = m.eb, at = 0;
        gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, b.v, gl.STATIC_DRAW);
        [3, 3, 2, 4, 4].forEach(function (c, i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, gl.FLOAT, false, 64, at); at += c * 4; });
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, b.i, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 1, gl.FLOAT, false, 4, 0); gl.vertexAttribDivisor(5, 1); gl.bindVertexArray(null); return m;
      });
      V.bodies = 0; if (A.eager) [1, 0].forEach(function (k) { finer(k, A.build(k)); });
      else {
        try { own = A.from && typeof Worker === "function" ? new Worker(A.from) : null; } catch (e) { own = null; }
        if (own) { own.onmessage = function (e) { finer(e.data.k, e.data); }; own.onerror = function () { own.terminate(); own = null; here(1, 1200); here(0, 3000); }; own.postMessage(1); own.postMessage(0); } else { here(1, 1200); here(0, 3000); }
      }
      T.men = tex(MW, MOST, gl.RGBA, gl.FLOAT, gl.RGBA32F, gl.NEAREST);
      T.shirt = gl.createTexture(); figures(); T.cloth = gl.createTexture(); T.cloth2 = gl.createTexture(); T.grit = gl.createTexture(); weave();
    }
    // The numbers, in the blocky lettering shirts really have: straight strokes with the corners cut. Red is the figure, green the figure with its border.
    function figures() {
      var n = document.createElement("canvas"), c, a = 0.95, b = 5.05, u = 0.95, d = 8.05, m = 4.5, q = 1.15; n.width = 1024; n.height = 512; c = n.getContext("2d"); c.fillStyle = "#000"; c.fillRect(0, 0, 1024, 512); c.lineJoin = "miter"; c.miterLimit = 3; c.lineCap = "butt";
      var up = [[a, 2.75], [a, u + q], [a + q, u], [b - q, u], [b, u + q]], down = [[b, d - q], [b - q, d], [a + q, d], [a, d - q]], six = [[b, 2.9], [b, u + q], [b - q, u], [a + q, u], [a, u + q], [a, d - q], [a + q, d], [b - q, d], [b, d - q], [b, m + 0.75], [b - q, m - 0.35], [a, m - 0.35]];
      var D = [[[[a + q, u], [b - q, u], [b, u + q], [b, d - q], [b - q, d], [a + q, d], [a, d - q], [a, u + q], [a + q, u], [b - q, u]]], [[[1.0, 2.45], [2.2, 2.45], [3.25, 1.2], [3.25, d]], [[1.1, d], [5.4, d]], [[3.25, 0], [3.25, 3]]], [up.concat([[b, 3.5], [a, 6.3], [a, d], [b + 0.95, d]])], [up.concat([[b, m - 0.95], [b - 0.95, m], [2.2, m]]), [[b - 0.95, m], [b, m + 0.95]].concat(down, [[a, 6.0]])], [[[4.15, 9], [4.15, 0.6], [3.7, 0.6], [a - 0.2, 5.7], [a - 0.2, 6.05], [6, 6.05]]], [[[b + 0.6, u], [a, u], [a, 4.05], [b - q, 4.05], [b, 4.05 + q]].concat(down, [[a, 6.1]])],
        [six], [[[0, u], [b, u], [b, 2.5], [2.75, 9]]], [[[a + q, u], [b - q, u], [b, u + q], [b, m - 0.95], [b - 0.95, m], [b, m + 0.95], [b, d - q], [b - q, d], [a + q, d], [a, d - q], [a, m + 0.95], [a + 0.95, m], [a, m - 0.95], [a, u + q], [a + q, u], [b - q, u]], [[a + 0.95, m], [b - 0.95, m]]], [six.map(function (p) { return [6 - p[0], 9 - p[1]]; })]];
      [7, 22, 54, 3, 88, 41, 12, 90, 5, 33, 71, 24, 9, 56, 18, 44, 2, 63, 37, 81, 14, 29, 50, 6, 77, 10, 95, 21, 48, 8, 36, 60].forEach(function (v, k) {
        var s = String(v), w = s.length; [["#0f0", 3.0], ["#ff0", 1.75]].forEach(function (ink) { for (var i = 0; i < w; i++) { c.save(); c.beginPath(); c.rect(k % 8 * 128 + 3, (k >> 3) * 128 + 3, 122, 122); c.clip(); c.translate(k % 8 * 128 + 64 + (i - w / 2) * 59 + 6.6, (k >> 3) * 128 + 13); c.scale(7.6, 11.35); c.strokeStyle = ink[0]; c.lineWidth = ink[1]; D[+s.charAt(i)].forEach(function (l) { c.beginPath(); l.forEach(function (p, j) { if (j) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.stroke(); }); c.restore(); } });
      });
      upload(T.shirt, n, false);
    }
    // The folds in the cloth, drawn once on a chart of him laid flat (round him, and up him). Three charts in one picture: the body, a leg, an arm. Two pictures: the first has what a pull does
    // (the fan from his right armpit to his left hip; a leg as he stands; a short sleeve), the second what a bend does (the rolls over the belt, and how the cloth hangs from the pads; a bent leg; a long sleeve).
    // Red and green say how steep the cloth is round him and up him, blue how a place lies to what is round it (a crease or a crest), alpha how far it stands out. And grit: four kinds of dirt that repeat without a seam.
    function weave() {
      var W1 = 384, H1 = 768, h = [new Float32Array(W1 * H1), new Float32Array(W1 * H1)], P0 = [[0.98, 0.72, 0, 336, 0.165], [0.40, 0.73, 336, 240, 0.085], [-0.05, 0.65, 576, 192, 0.060]], i, k, j, sd = 3;
      function r(a, b) { sd += 1; return a + (b - a) * hash(sd * 1.618); }
      // one fold: chart, set, from (round, up) to (round, up) in yards, how far it sags, how wide it is at the start and at the end, how high, and where along it it is strongest. Its sides are round and its foot runs out slowly
      function fold(p, set1, x0, y0, x1, y1, bow, w0, w1, a, top) {
        var c = P0[p], px = W1 / (6.28318 * c[4]), py = c[3] / c[1], H = h[set1], flat = Math.abs(x1 - x0) > Math.abs(y1 - y0), n = Math.ceil(Math.abs(flat ? (x1 - x0) * px : (y1 - y0) * py)), j, l; top = top === undefined ? 0.5 : top;
        for (j = 0; j <= n; j++) {
          var u = j / n, X = x0 + (x1 - x0) * u, Y1 = y0 + (y1 - y0) * u, bw = bow * 4 * u * (1 - u), e = u < top ? step2(0, 1, u / top) : step2(0, 1, (1 - u) / (1 - top)), g = flat ? (y1 - y0 + bow * 4 * (1 - 2 * u)) / (x1 - x0) : (x1 - x0 + bow * 4 * (1 - 2 * u)) / (y1 - y0), sl = 1 / Math.sqrt(1 + g * g), ww = (w0 + (w1 - w0) * u) * (0.7 + 0.3 * e), R0 = ww * 2.6 / sl, s1 = flat ? py : px;
          if (flat) Y1 += bw; else X += bw;
          var mid1 = flat ? (Y1 - c[0]) * py : (X + 3.14159 * c[4]) * px, q0 = Math.ceil(mid1 - R0 * s1), q1 = Math.floor(mid1 + R0 * s1);
          for (l = q0; l <= q1; l++) { var dd = (l - mid1) / s1 * sl / ww, v = a * e * Math.exp(-dd * dd), cx, cy; if (flat) { cx = Math.round((X + 3.14159 * c[4]) * px); cy = l; } else { cx = l; cy = Math.round((Y1 - c[0]) * py); } if (cy < 0 || cy >= c[3]) continue; cx = (cx % W1 + W1) % W1; H[(cy + c[2]) * W1 + cx] += v; }
        }
      }
      // the body, pulled: long folds that leave the armpit close together and spread to the other hip, longer and flatter the higher they start; between them shorter ones
      for (k = 0; k < 2; k++) {
        var o = k ? 0.518 : 0, sg = k ? -1 : 1;
        [[-0.120, 1.420, 0.0062], [-0.200, 1.305, 0.0128], [-0.225, 1.190, 0.0158], [-0.120, 1.120, 0.0150], [-0.005, 1.100, 0.0126], [0.105, 1.095, 0.0104]].forEach(function (f, n) { fold(0, 0, o + sg * (0.232 - 0.010 * n), 1.500 - 0.040 * n, o + sg * (f[0] + r(-0.015, 0.015)), f[1] + r(-0.010, 0.010), r(-0.034, -0.018) * (n < 4 ? 1 : 0.4), r(0.0125, 0.0150), r(0.026, 0.034), f[2], r(0.34, 0.52)); });
        [[0.222, 1.430, 0.020, 1.500, 0.0066], [0.226, 1.462, 0.055, 1.560, 0.0072], [0.228, 1.500, 0.090, 1.610, 0.0056]].forEach(function (f) { fold(0, 0, o + sg * f[0], f[1], o + sg * f[2], f[3], -0.016, 0.012, 0.022, f[4], 0.3); });
        [[0.095, 1.385, -0.110, 1.215], [0.050, 1.245, -0.070, 1.130]].forEach(function (f) { fold(0, 0, o + sg * f[0], f[1], o + sg * f[2], f[3], -0.010, 0.013, 0.018, r(0.0056, 0.0078), 0.45); });
      }
      // the body, squeezed: rolls that go part of the way round him and overlap, highest just over the belt
      for (i = 0; i < 20; i++) { var row = i % 3, y = [1.136, 1.182, 1.236][row] + r(-0.010, 0.010), x = -0.52 + i * 0.0525 + r(-0.03, 0.03); fold(0, 1, x, y, x + r(0.19, 0.36), y + r(-0.030, 0.030), r(-0.020, 0.004), r(0.0130, 0.0160), r(0.0150, 0.0200), [0.0135, 0.0112, 0.0070][row] * r(0.75, 1.1), r(0.35, 0.65)); }
      // and hung: from the edge of the pads down, in the small of the back a pair that run together, across the shoulder blades a shallow sag
      [[-0.165, 1.350, -0.120, 1.200], [-0.075, 1.352, -0.058, 1.215], [0.030, 1.350, 0.022, 1.225], [0.120, 1.352, 0.085, 1.205], [0.190, 1.390, 0.175, 1.180], [-0.215, 1.385, -0.200, 1.170], [0.262, 1.420, 0.262, 1.160], [-0.262, 1.420, -0.262, 1.160], [0.395, 1.345, 0.470, 1.170], [0.645, 1.345, 0.566, 1.170], [0.345, 1.400, 0.372, 1.190], [0.690, 1.400, 0.664, 1.190], [0.518, 1.340, 0.520, 1.215]].forEach(function (f) { fold(0, 1, f[0] + r(-0.01, 0.01), f[1], f[2] + r(-0.01, 0.01), f[3], r(-0.012, 0.012), r(0.013, 0.017), r(0.020, 0.030), r(0.0062, 0.0098), 0.35); });
      fold(0, 1, 0.350, 1.420, 0.686, 1.420, -0.052, 0.018, 0.018, 0.0062); fold(0, 1, 0.380, 1.300, 0.660, 1.290, -0.036, 0.016, 0.016, 0.0066);
      // a leg as he stands: soft puckers that run out from the corners of the thigh pad and the knee pad, from the crotch, under the seat, and behind the knee
      [[-0.105, 0.985, 0.045, 1.045, 0.0030], [-0.110, 0.962, 0.080, 0.985, 0.0038], [-0.112, 0.935, 0.070, 0.915, 0.0030]].forEach(function (f) { fold(1, 0, f[0], f[1], f[2], f[3], 0.008, 0.009, 0.014, f[4], 0.3); });
      [-1, 1].forEach(function (q) { fold(1, 0, q * 0.050, 0.730, q * 0.135, 0.660, 0.004, 0.009, 0.013, 0.0030, 0.3); fold(1, 0, q * 0.034, 0.716, q * 0.066, 0.632, 0.004, 0.009, 0.011, 0.0026, 0.4); fold(1, 0, q * 0.052, 0.606, q * 0.165, 0.640, 0.004, 0.008, 0.012, 0.0036, 0.3); fold(1, 0, q * 0.054, 0.545, q * 0.160, 0.545, -0.004, 0.008, 0.012, 0.0032, 0.3); fold(1, 0, q * 0.046, 0.492, q * 0.150, 0.462, -0.003, 0.008, 0.011, 0.0032, 0.3); });
      fold(1, 0, 0.135, 0.936, 0.385, 0.910, -0.024, 0.013, 0.015, 0.0082); fold(1, 0, 0.170, 0.900, 0.350, 0.862, -0.012, 0.013, 0.015, 0.0050); fold(1, 0, 0.225, 0.860, 0.300, 0.700, 0, 0.016, 0.018, 0.0030);
      [0.628, 0.590, 0.550, 0.508].forEach(function (y, i) { fold(1, 0, 0.160 + 0.018 * (i % 2), y, 0.360, y + r(-0.016, 0.016), -0.008, 0.0105, 0.0110, 0.0056); fold(1, 1, 0.130 + 0.02 * (i % 2), y + 0.004, 0.390, y + r(-0.018, 0.018), -0.012, 0.0115, 0.0120, 0.0106); });
      // bent: three across the top of the thigh, and the cloth drawn tight over the knee
      [[0.992, 1.026, 0.0118], [0.948, 0.978, 0.0100], [0.905, 0.922, 0.0062]].forEach(function (f) { fold(1, 1, -0.130, f[0], 0.135, f[1], -0.012, 0.013, 0.016, f[2], 0.4); });
      [[-0.010, 0.660, 0.060, 0.850], [-0.036, 0.660, -0.085, 0.830], [0.046, 0.650, 0.130, 0.790], [-0.066, 0.640, -0.150, 0.760]].forEach(function (f) { fold(1, 1, f[0], f[1], f[2], f[3], 0.006, 0.011, 0.020, 0.0058, 0.35); });
      // an arm: round it is out 0, front +, under it at either end. The short sleeve is drawn from the armpit to the outside of the hem; the long one gathers at the elbow
      [[0.172, 0.030, 0.020, 0.108, 0.0058], [0.180, 0.074, 0.040, 0.150, 0.0056], [-0.172, 0.036, -0.022, 0.112, 0.0058], [-0.180, 0.086, -0.046, 0.158, 0.0054], [0.100, 0.020, -0.060, 0.044, 0.0036]].forEach(function (f) { fold(2, 0, f[0], f[1], f[2], f[3], 0.006, 0.0110, 0.0140, f[4] * 1.35, 0.35); });
      for (i = 0; i < 20; i++) { y = i < 12 ? r(0.262, 0.390) : r(0.42, 0.60); x = i < 12 ? r(-0.02, 0.10) : r(-0.18, 0.15); fold(2, 1, x, y, x + r(0.07, 0.17), y + r(-0.020, 0.020), r(-0.006, 0.006), 0.0080, 0.0095, i < 12 ? 0.0044 : 0.0022); }
      [T.cloth, T.cloth2].forEach(function (t, q) {
        var H = h[q], out = new Uint8Array(W1 * H1 * 4), low = new Float32Array(W1 * H1), tmp = new Float32Array(W1 * H1), p = 0;
        P0.forEach(function (C) {                          // what a place lies in: the mean of what is round it
          var rx = Math.round(0.042 * W1 / (6.28318 * C[4])), ry = Math.round(0.042 * C[3] / C[1]), a, b, s, y;
          for (a = C[2]; a < C[2] + C[3]; a++) { for (s = 0, b = -rx; b <= rx; b++) s += H[a * W1 + (b + W1) % W1]; for (b = 0; b < W1; b++) { tmp[a * W1 + b] = s / (2 * rx + 1); s += H[a * W1 + (b + rx + 1) % W1] - H[a * W1 + (b - rx + W1) % W1]; } }
          for (b = 0; b < W1; b++) { for (s = 0, y = -ry; y <= ry; y++) s += tmp[clamp(C[2] + y, C[2], C[2] + C[3] - 1) * W1 + b]; for (a = C[2]; a < C[2] + C[3]; a++) { low[a * W1 + b] = s / (2 * ry + 1); s += tmp[Math.min(C[2] + C[3] - 1, a + ry + 1) * W1 + b] - tmp[Math.max(C[2], a - ry) * W1 + b]; } }
        });
        for (j = 0; j < H1; j++) {
          var C = P0[j < 336 ? 0 : j < 576 ? 1 : 2], kx = W1 / (6.28318 * C[4]) * 0.5 / 0.6 * 127.5, ky = C[3] / C[1] * 0.5 / 0.6 * 127.5, up1 = Math.min(C[2] + C[3] - 1, j + 1) * W1, dn = Math.max(C[2], j - 1) * W1, at = j * W1;
          for (i = 0; i < W1; i++, p += 4) { var a = i ? i - 1 : W1 - 1, b = i < W1 - 1 ? i + 1 : 0; out[p] = clamp(127.5 + (H[at + b] - H[at + a]) * kx, 0, 255); out[p + 1] = clamp(127.5 + (H[up1 + i] - H[dn + i]) * ky, 0, 255); out[p + 2] = clamp(127.5 + (H[at + i] - low[at + i]) / 0.0062 * 127.5, 0, 255); out[p + 3] = clamp(H[at + i] / 0.020 * 255, 0, 255); }
        }
        gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W1, H1, 0, gl.RGBA, gl.UNSIGNED_BYTE, out); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 2);
      });
      // grit: red, soft clouds; green, finer ones; blue, specks and drops of mud; alpha, smears that all run one way
      var S = 128, g = new Uint8Array(S * S * 4), D = new Float32Array(S * S);
      function cloud(x, y, nx, ny, s) { var u = x * nx / S, v = y * ny / S, a = Math.floor(u), b = Math.floor(v), f = u - a, e = v - b; f = f * f * (3 - 2 * f); e = e * e * (3 - 2 * e); function q(m, n) { return hash((m % nx) * 3.17 + (n % ny) * 57.31 + s); } return lerp(lerp(q(a, b), q(a + 1, b), f), lerp(q(a, b + 1), q(a + 1, b + 1), f), e); }
      for (i = 0; i < 150; i++) { var X = hash(i + 0.21) * S, Y2 = hash(i + 0.43) * S, R2 = 0.7 + 3.0 * Math.pow(hash(i + 0.77), 4); for (j = Math.floor(Y2 - R2 - 1); j <= Y2 + R2 + 1; j++) for (k = Math.floor(X - R2 - 1); k <= X + R2 + 1; k++) { var at2 = (j + S) % S * S + (k + S) % S; D[at2] = Math.max(D[at2], clamp(R2 + 0.5 - Math.hypot(k - X, j - Y2), 0, 1)); } }
      for (j = 0; j < S; j++) for (i = 0; i < S; i++) { k = (j * S + i) * 4; g[k] = 255 * (0.62 * cloud(i, j, 5, 5, 0.1) + 0.38 * cloud(i, j, 11, 11, 0.7)); g[k + 1] = 255 * (0.55 * cloud(i, j, 21, 21, 0.3) + 0.45 * cloud(i, j, 47, 47, 0.9)); g[k + 2] = 255 * D[j * S + i]; g[k + 3] = 255 * (0.6 * cloud(i, j, 6, 40, 0.5) + 0.4 * cloud(i, j, 11, 64, 0.2)); }
      gl.bindTexture(gl.TEXTURE_2D, T.grit); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, g); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    }
    function frame(Y, z) { var X = unit(cross(Y, z)); return [X, Y, cross(X, Y)]; }
    (function () {                                         // how each bone lies in the body as it was made: its three axes and where it starts
      var F0 = [0, 0, 1], UP = [0, 1, 0], J = A.J, to = function (a, b) { return unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); };
      function bone(k, Y, p, s) { BIND[k] = frame(Y, F0)[0].concat(Y, cross(frame(Y, F0)[0], Y), [p[0] * (s || 1), p[1], p[2]]); }
      bone(0, UP, J.hip); bone(1, UP, J.neck); bone(2, UP, J.neck); bone(A.WAIST, UP, J.waist); bone(A.TOWEL, UP, J.towel);
      [-1, 1].forEach(function (s, i) {
        var d = [A.AD[0] * s, A.AD[1], 0], k = 3 + i * 6, m = 17 + i * 7, th = to(J.thigh, J.knee), sh1 = to(J.knee, J.ankle), kn = unit([th[0] + sh1[0], th[1] + sh1[1], th[2] + sh1[2]]); [th, sh1, kn].forEach(function (q) { q[0] *= s; });
        bone(k, d, J.shoulder, s); bone(k + 1, d, J.elbow, s); bone(k + 2, d, J.wrist, s); bone(k + 3, th, J.thigh, s); bone(k + 4, sh1, J.knee, s); bone(k + 5, UP, J.ankle, s);
        bone(m, UP, J.pad, s); bone(m + 1, d, J.elbow, s); bone(m + 2, kn, J.knee, s); bone(m + 3, UP, J.ball, s); bone(m + 4, d, J.knuckle, s); bone(m + 5, d, J.tip, s); bone(m + 6, d, J.thumb, s); bone(A.CUFF + i * 2, d, J.shoulder, s); bone(A.CUFF + i * 2 + 1, d, J.shoulder, s);
      });
    })();
    // What sets one man apart, all from his number: how tall and how thick, what he wears on his arms and legs, and how dirty he is
    var DRESS = {};
    function gearOf(n) {
      if (DRESS[n]) return DRESS[n]; function r(k) { return hash(n * 1.37 + k * 7.13 + 0.5); }
      var a = r(1), arms = a < 0.26 ? [0, 0] : a < 0.44 ? [3, 3] : a < 0.58 ? [3, 0] : a < 0.70 ? [0, 4] : a < 0.84 ? [2, 1] : [1, 1], tights = r(5) < 0.16; if (r(2) < 0.5) arms.reverse();
      return DRESS[n] = { tall: 0.95 + 0.085 * r(3), bulk: r(4), hem: tights ? 0.52 : [0, 0.45, 0.50, 0.52][r(6) * 4 | 0], sock: tights ? 1 : [0.215, 0.30, 0.30, 0.42][r(7) * 4 | 0], arms: arms[0] + 8 * arms[1], bits: (r(8) < 0.34 ? 1 : 0) + (r(9) < 0.25 ? 2 : 0) + (r(10) < 0.34 ? 4 : 0), gloves: r(11) < 0.68 ? 1 : 0, dirt: r(12) < 0.72 ? 0.50 + 0.50 * r(13) : 0 };
    }
    function mix3(p, X, i, Y, j, Z, k) { return [p[0] + X[0] * i + Y[0] * j + Z[0] * k, p[1] + X[1] * i + Y[1] * j + Z[1] * k, p[2] + X[2] * i + Y[2] * j + Z[2] * k]; }
    function dir(a, b) { return unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); }
    function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    // An elbow or a knee between a and b, pushed out toward h. If b is out of reach it is brought back to where the arm or the leg ends.
    function bend(a, b, l1, l2, h) { var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]), L = clamp(l, 0.16, l1 + l2 - 0.004), t = (l1 * l1 - l2 * l2 + L * L) / (2 * L), o = Math.sqrt(Math.max(0, l1 * l1 - t * t)); d = unit(d); if (l !== L) { b[0] = a[0] + d[0] * L; b[1] = a[1] + d[1] * L; b[2] = a[2] + d[2] * L; } var dot = d[0] * h[0] + d[1] * h[1] + d[2] * h[2]; h = unit([h[0] - d[0] * dot, h[1] - d[1] * dot, h[2] - d[2] * dot]); return [a[0] + d[0] * t + h[0] * o, a[1] + d[1] * t + h[1] * o, a[2] + d[2] * t + h[2] * o]; }
    // Put a man on the field: where, which way he faces, his kit, the pose (hips, neck, hands and feet), his number, and how he tumbles.
    // A pose may also say: axes (his own three, for a man off his feet), hinge (how much of the lean comes from the hips), turn and hipTurn, pitch (each foot's, toes down),
    // point (how far each foot is stretched), palm (where each palm looks), grip (each hand, 0 open to 1 a fist), wrist (bent back), pole (where each elbow goes), tall, bulk, sway (the towel).
    var beat = 0, tread = null;                                      // set while the field is drawn: the small dark place under whatever stands on the grass
    function person(x, y, z, face, kit, pose, num, turnBy) {
      if (men.n >= MOST) return;
      var R = [face, 0, 0], U = [0, 1, 0], F = [0, 0, face], row = men.n++, D = men.data, base = row * MW * 4; z -= oz; men.x[row] = x; men.z[row] = z; if (!kit.slim) y -= 0.030;      // he stands in the grass, not on it
      if (y < 1) y -= 0.036 * (1 - y);                        // a man's shoes sink into the grass
      if (pose.yaw !== undefined) { R = [Math.cos(pose.yaw), 0, -Math.sin(pose.yaw)]; F = [Math.sin(pose.yaw), 0, Math.cos(pose.yaw)]; }
      if (turnBy) { var a = turnBy[0], b = turnBy[1], ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); U = [sb, ca * cb, sa * cb]; F = unit([0, -sa * face, ca * face]); R = unit(cross(U, F)); F = cross(R, U); }
      if (pose.axes) { R = pose.axes[0]; U = pose.axes[1]; F = pose.axes[2]; }
      var S = big * (pose.tall || 1), W0 = [R, U, F], AT = [x, y, z];
      function lay(k, fr, o, wx, wy, wz) {                 // a bone's matrix: undo how it was made, stretch it, then lay it where it is now
        var B = BIND[k], X = fr[0], Y = fr[1], Z = fr[2], q = base + k * 12, r, a, b, c, i, m0, m1, m2;
        for (r = 0; r < 3; r++) {
          a = R[r] * S; b = U[r] * S; c = F[r] * S; var xr = (a * X[0] + b * X[1] + c * X[2]) * wx, yr = (a * Y[0] + b * Y[1] + c * Y[2]) * wy, zr = (a * Z[0] + b * Z[1] + c * Z[2]) * wz; i = q + r * 4;
          D[i] = m0 = xr * B[0] + yr * B[3] + zr * B[6]; D[i + 1] = m1 = xr * B[1] + yr * B[4] + zr * B[7]; D[i + 2] = m2 = xr * B[2] + yr * B[5] + zr * B[8]; D[i + 3] = AT[r] + a * o[0] + b * o[1] + c * o[2] - m0 * B[9] - m1 * B[10] - m2 * B[11];
        }
      }
      // The back is a curve: it leaves the hips the way they lean and comes to the neck the way the shoulders lean. The hips turn with the legs and the shoulders against them, as they do in a stride
      var hip = pose.hip, nk = pose.neck, H = pose.hand, G = pose.foot, up = [nk[0] - hip[0], nk[1] - hip[1], nk[2] - hip[2]], ch = unit(up), LB = Math.sqrt(dot3(up, up)), hg = pose.hinge === undefined ? 0.45 : pose.hinge, i, s, k, m,
        py = pose.hipTurn === undefined ? clamp((G[1][2] - G[0][2]) * 0.30, -0.35, 0.35) : pose.hipTurn, ty = pose.turn === undefined ? clamp((H[1][2] - H[0][2]) * 0.45, -0.5, 0.5) : pose.turn,
        pu = unit([ch[0] * hg, ch[1] * hg + 1 - hg, ch[2] * hg]), cu = unit([ch[0] * 1.5 - pu[0] * 0.5, ch[1] * 1.5 - pu[1] * 0.5, ch[2] * 1.5 - pu[2] * 0.5]), fp = frame(pu, [-Math.sin(py), 0, Math.cos(py)]), fc = frame(cu, [-Math.sin(ty), 0, Math.cos(ty)]);
      var wu = unit([up[0] * 0.985 + LB * (pu[0] * 0.301 - cu[0] * 0.285), up[1] * 0.985 + LB * (pu[1] * 0.301 - cu[1] * 0.285), up[2] * 0.985 + LB * (pu[2] * 0.301 - cu[2] * 0.285)]), wo = mix3([hip[0] * 0.8892 + nk[0] * 0.1108, hip[1] * 0.8892 + nk[1] * 0.1108, hip[2] * 0.8892 + nk[2] * 0.1108], pu, 0.1302 * LB, cu, -0.0340 * LB, cu, 0), wy = py + (ty - py) * 0.3, br = pose.breath || 0;
      var bk = pose.bulk === undefined ? (kit.slim ? 0 : 0.75) : pose.bulk, gr = kit.slim ? null : gearOf(num), wd = 1 + 0.095 * bk, aw = 1 + 0.14 * bk, lw = 1 + 0.10 * bk;
      lay(0, fp, hip, 1 + 0.06 * bk, 1, 1 + 0.09 * bk); lay(A.WAIST, frame(wu, [-Math.sin(wy), 0, Math.cos(wy)]), wo, 1 + 0.15 * bk, 1, 1 + 0.20 * bk); lay(1, fc, nk, wd + br * 0.3, 1, 1 + 0.07 * bk + br);
      // the head: where he looks, up to a point the neck allows
      var lk = pose.look || [0, 0], cl = Math.cos(lk[1]), fz = [-Math.sin(lk[0]) * cl, Math.sin(lk[1]), Math.cos(lk[0]) * cl], hu = pose.crown || unit([ch[0] * 0.30, ch[1] * 0.30 + 0.70, ch[2] * 0.30]), hx = unit(cross(hu, fz)), hd0 = mix3(nk, cu, -0.040, fc[2], 0.012 + 0.030 * clamp(lk[1], -0.6, 0.6), fc[0], 0);
      lay(2, [hx, cross(fz, hx), fz], hd0, 1, 1, 1);
      var kne = [0, 0], hpb = [0, 0], lift = [0, 0], y3r = null;
      for (i = 0; i < 2; i++) {
        s = i ? 1 : -1; k = 3 + i * 6; m = 17 + i * 7;
        // an arm, from the pad to the fingertips
        var hd = H[i].slice(), rel = [hd[0] - nk[0], hd[1] - nk[1], hd[2] - nk[2]], up1 = clamp((dot3(rel, cu) + 0.1) / 0.6, 0, 1), fw = clamp(dot3(rel, fc[2]) / 0.6, -1, 1); lift[i] = up1;
        var sh = mix3(nk, fc[0], s * (0.235 - 0.030 * up1) * wd, cu, -0.125 + 0.055 * up1, fc[2], 0.030 * fw), po0 = pose.pole ? pose.pole[i] : pose.elbow ? [pose.elbow[0] * s, pose.elbow[1], pose.elbow[2]] : [s * 0.8, -0.6, -0.4], el = bend(sh, hd, A.UPPER, A.FORE, po0), y1 = dir(sh, el), y2 = dir(el, hd), f1 = frame(y1, [y2[0], y2[1] + 0.05, y2[2] + 0.12]), hc = Math.max(0.62, Math.sqrt(Math.max(0, (1 + dot3(y1, y2)) / 2)));
        var pl = pose.palm && pose.palm[i], X2 = cross(f1[0], y2), f2 = frame(y2, X2), fh = f2;
        if (pl) { var dp = dot3(pl, y2), hx2 = unit([(pl[0] - y2[0] * dp) * s, (pl[1] - y2[1] * dp) * s, (pl[2] - y2[2] * dp) * s]); fh = [hx2, y2, cross(hx2, y2)]; var fx1 = unit([f2[0][0] * 0.4 + hx2[0] * 0.75, f2[0][1] * 0.4 + hx2[1] * 0.75, f2[0][2] * 0.4 + hx2[2] * 0.75]), dq = dot3(fx1, y2); fx1 = unit([fx1[0] - y2[0] * dq, fx1[1] - y2[1] * dq, fx1[2] - y2[2] * dq]); f2 = [fx1, y2, cross(fx1, y2)]; }
        var we = pose.wrist ? pose.wrist[i] : 0; if (we) { var cw = Math.cos(we), sw = Math.sin(we) * s; fh = [[fh[0][0] * cw + fh[1][0] * sw, fh[0][1] * cw + fh[1][1] * sw, fh[0][2] * cw + fh[1][2] * sw], [fh[1][0] * cw - fh[0][0] * sw, fh[1][1] * cw - fh[0][1] * sw, fh[1][2] * cw - fh[0][2] * sw], fh[2]]; }
        lay(k, f1, sh, aw, 1, aw); lay(k + 1, f2, el, aw * 0.97, 1, aw * 0.97); lay(k + 2, fh, hd, 1.04, 1.04, 1.04);
        lay(m + 1, frame(unit([y1[0] + y2[0], y1[1] + y2[1], y1[2] + y2[2]]), [f1[2][0] + f2[2][0], f1[2][1] + f2[2][1], f1[2][2] + f2[2][2]]), el, aw, 1, aw / hc);
        var la = 0.66 * up1 - 0.02 - (kit.slim ? 0.24 : 0), c0 = Math.cos(la), s0 = Math.sin(la) * s, fa = 0.30 * fw * s, px1 = [fc[0][0] * c0 + cu[0] * s0, fc[0][1] * c0 + cu[1] * s0, fc[0][2] * c0 + cu[2] * s0], pu1 = [cu[0] * c0 - fc[0][0] * s0, cu[1] * c0 - fc[0][1] * s0, cu[2] * c0 - fc[0][2] * s0], px2 = unit([px1[0] + fc[2][0] * fa, px1[1] + fc[2][1] * fa, px1[2] + fc[2][2] * fa]);
        lay(m, [px2, pu1, cross(px2, pu1)], mix3(nk, fc[0], s * 0.075 * wd, cu, -0.060, cu, 0), wd, 1, 1 + 0.07 * bk);
        // the sleeve: from where it would hang with the pad to where the arm points, half the way for the cap of the shoulder, all the way for the cuff, which slides back a little on a raised arm
        var h0 = mix3([0, 0, 0], px2, A.AD[0] * s, pu1, A.AD[1], pu1, 0), z0 = cross(px2, pu1), hm = unit([h0[0] + y1[0], h0[1] + y1[1], h0[2] + y1[2]]);
        [hm, y1].forEach(function (Y, n) {
          var w = -dot3(z0, Y) / (1 + dot3(h0, Y)), Z = mix3(z0, h0, w, Y, w, f1[2], n * 0.35), fr = frame(Y, Z), wr = n ? aw : (aw + wd) / 2; lay(A.CUFF + i * 2 + n, fr, mix3(sh, Y, n * -0.028 * up1, Y, 0, Y, 0), wr, 1, wr);
        });
        var gp = pose.grip ? pose.grip[i] : 0.42, a0 = gp * 1.25 - 0.10, a1 = a0 + gp * 1.45, P1 = [fh[0][0] * s, fh[0][1] * s, fh[0][2] * s], Yh = fh[1], ko = mix3(hd, Yh, 0.100, P1, 0, P1, 0);
        function curl(a) { var c = Math.cos(a), n = Math.sin(a); return [[(P1[0] * c - Yh[0] * n) * s, (P1[1] * c - Yh[1] * n) * s, (P1[2] * c - Yh[2] * n) * s], [Yh[0] * c + P1[0] * n, Yh[1] * c + P1[1] * n, Yh[2] * c + P1[2] * n], fh[2]]; }
        var fk = curl(a0), th = 0.15 + gp * 0.95, ct = Math.cos(th), st = Math.sin(th) * s, tx = [fh[0][0] * ct - fh[2][0] * st, fh[0][1] * ct - fh[2][1] * st, fh[0][2] * ct - fh[2][2] * st];
        lay(m + 4, fk, ko, 1.04, 1.04, 1.04); lay(m + 5, curl(a1), mix3(ko, fk[1], 0.0437, fk[0], 0.0083 * s, Yh, 0), 1.04, 1.04, 1.04); lay(m + 6, [tx, Yh, cross(tx, Yh)], mix3(hd, Yh, 0.023, P1, 0.006, fh[2], 0.031), 1.04, 1.04, 1.04);
        // a leg. The knee goes to the front of the leg, wherever the leg points
        var hp = mix3(hip, fp[0], s * 0.100, pu, -0.050, fp[2], 0), ft = G[i].slice(), q3 = dir(hp, ft), pk = pose.knee ? pose.knee[i] : [s * 0.16 - Math.sin(py) * 0.6, q3[2], -q3[1]], kn = bend(hp, ft, A.THIGH, A.SHIN, pk), y3 = dir(hp, kn), y4 = dir(kn, ft), f3 = frame(y3, [pk[0] * 0.17 - y4[0], pk[1] * 0.17 - y4[1], pk[2] * 0.17 - y4[2]]), f4 = frame(y4, cross(f3[0], y4)), hk = Math.max(0.64, Math.sqrt(Math.max(0, (1 + dot3(y3, y4)) / 2)));
        kne[i] = clamp((1 - dot3(y3, y4)) * 0.75, 0, 1); hpb[i] = clamp(dot3(y3, fp[2]) * 1.15, 0, 1); if (i) y3r = y3; lay(k + 3, f3, hp, lw, 1, lw); lay(k + 4, f4, kn, 1 + 0.07 * bk, 1, 1 + 0.07 * bk); lay(m + 2, frame(unit([y3[0] + y4[0], y3[1] + y4[1], y3[2] + y4[2]]), [f3[2][0] + f4[2][0], f3[2][1] + f4[2][1], f3[2][2] + f4[2][2]]), kn, lw * 0.98, 1, Math.min(1.22, lw / hk * 0.97));
        var out1 = s * 0.16 - Math.sin(py) * 0.5, sd0, aim, bt = 0.12;
        if (pose.pitch) { var pi1 = pose.pitch[i], fl = unit([out1, 0, 1]), pt = pose.point ? pose.point[i] : 0; aim = [fl[0] * Math.cos(pi1), -Math.sin(pi1), fl[2] * Math.cos(pi1)]; if (pt) { var ha = unit([f4[2][0] + y4[0] * 1.5, f4[2][1] + y4[1] * 1.5, f4[2][2] + y4[2] * 1.5]); aim = unit([lerp(aim[0], ha[0], pt), lerp(aim[1], ha[1], pt), lerp(aim[2], ha[2], pt)]); } sd0 = unit([fl[2] * (1 - pt) + f4[0][0] * pt, f4[0][1] * pt, -fl[0] * (1 - pt) + f4[0][2] * pt]); var da = dot3(sd0, aim); sd0 = unit([sd0[0] - aim[0] * da, sd0[1] - aim[1] * da, sd0[2] - aim[2] * da]); bt = pt > 0.5 ? -0.12 : clamp(pi1, 0.05, 0.95) * clamp(1.6 - (ft[1] - 0.05 * Math.cos(pi1) - 0.123 * Math.sin(pi1)) / 0.10, 0.2, 1); }
        else { var off = clamp((ft[1] - 0.10) / 0.16, 0, 1), toe = pose.toe && pose.toe[i] || 0, flat = unit([out1, 0, 1]), hang = unit([f4[2][0] + y4[0] * 0.55, f4[2][1] + y4[1] * 0.55, f4[2][2] + y4[2] * 0.55]); aim = unit([flat[0] * (1 - off) + hang[0] * off, hang[1] * off - toe, flat[2] * (1 - off) + hang[2] * off]); sd0 = unit(cross([0, 1, 0.001], aim)); }
        var fu = cross(aim, sd0), cb1 = Math.cos(bt), sb1 = Math.sin(bt), ty1 = [fu[0] * cb1 - aim[0] * sb1, fu[1] * cb1 - aim[1] * sb1, fu[2] * cb1 - aim[2] * sb1];
        if (men.feet) men.feet(AT, W0, S, ft, aim, fu); lay(k + 5, [sd0, fu, aim], ft, 1, 1, 1); lay(m + 3, [sd0, ty1, cross(sd0, ty1)], mix3(ft, sd0, 0.004 * s, fu, -0.050, aim, 0.123), 1, 1, 1);
        if (tread) { var fa = [0, 1, 2].map(function (r) { return R[r] * (ft[0] + aim[0] * 0.075) + U[r] * ft[1] + F[r] * (ft[2] + aim[2] * 0.075); }), fh2 = y + fa[1] * big - 0.115; if (fh2 < 0.34) tread(x + fa[0] * big, z + oz + fa[2] * big, 0.115, 0.215, 0.62 * (1 - Math.max(0, fh2) / 0.34)); }
      }
      // the towel hangs straight down, or lies on the thigh when that comes up
      var sw1 = pose.sway || [0, 0], down = pose.axes ? [-R[1], -U[1], -F[1]] : [sw1[0], -1, sw1[1]], front = clamp(y3r[2] / Math.max(0.2, -y3r[1]), -0.1, 1.6); if (!pose.axes) down[2] = Math.max(down[2] + 0.03, front * 0.95 + 0.05); down = unit(down);
      lay(A.TOWEL, frame([-down[0], -down[1], -down[2]], fp[2]), mix3(hip, fp[0], 0.055 * (1 + 0.06 * bk), pu, 0.010, fp[2], 0.122 * (1 + 0.09 * bk)), 1, 1, 1);
      var sd = hash(num + 0.37), tone = num % 3 ? (num % 5 ? num % 4 === 1 ? [0.205, 0.120, 0.076] : [0.128, 0.072, 0.046] : [0.275, 0.166, 0.106]) : num % 2 ? [0.440, 0.288, 0.205] : [0.390, 0.246, 0.166], tw = (ty - py) * 0.9, roll = clamp((1 - dot3(pu, cu)) * 2.2, 0, 0.9), both = 0.62 * Math.min(lift[0], lift[1]), one = sd > 0.5 ? 0 : 1;
      // colors, then what he has on; then the border of his number and how far his right knee is bent; how hard each fan of folds is pulled (his left, his right), the rolls at the belt, his left knee
      [[kit.shirt, num % 32], [kit.num, sd], [kit.pants, gr ? gr.hem : 0], [kit.sock, gr ? gr.sock : kit.long || 0.301], [kit.hat, kit.bare || 0], [kit.stripe, gr ? gr.arms : 3 * 9], [kit.cage, gr ? pose.bits === undefined ? gr.bits : pose.bits : 0], [kit.glove, gr ? gr.gloves : 0], [tone, gr ? gr.dirt : 0], [kit.edge || kit.num, kne[1]], [[clamp((0.36 + 0.72 * lift[0] - tw * 1.3) * (one ? 1 : 1 - both), 0.12, 1.2), clamp((0.36 + 0.72 * lift[1] + tw * 1.3) * (one ? 1 - both : 1), 0.12, 1.2), 0.64 + roll * 0.75 - 0.24 * Math.max(lift[0], lift[1])], kne[0]], [[hpb[0], hpb[1], kit.slim ? 1 : 0], 0]].forEach(function (q, n) { var at = base + (KIT + n) * 4; D[at] = q[0][0]; D[at + 1] = q[0][1]; D[at + 2] = q[0][2]; D[at + 3] = q[1]; });
    }
    function lineUp(near, mid) {                           // who is close enough to draw finely; near: how far that reaches; mid: and from where on the coarsest will do
      var i, d, q, L = men.lod; L.forEach(function (m) { m.count = 0; }); if (!men.n) return;
      for (i = 0; i < men.n; i++) { d = Math.hypot(men.x[i] - cam.x, men.z[i]); q = d < near ? 0 : d < (mid || near * 2.6) ? 1 : 2; L[q].rows[L[q].count++] = i; }
      gl.bindTexture(gl.TEXTURE_2D, T.men); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MW, men.n, gl.RGBA, gl.FLOAT, men.data.subarray(0, MW * 4 * men.n));
    }
    function drawMen(p, u, shadow) {
      if (!men.n) return; var M9 = u.uVP; gl.enable(gl.CULL_FACE); gl.frontFace(M9[0] * (M9[5] * M9[10] - M9[9] * M9[6]) - M9[4] * (M9[1] * M9[10] - M9[9] * M9[2]) + M9[8] * (M9[1] * M9[6] - M9[5] * M9[2]) < 0 ? gl.CCW : gl.CW); gl.useProgram(p.p); for (var k in u) set(p, k, u[k]); bindTex(p, "uNum", T.shirt, 0); bindTex(p, "uSh", sh.t, 1); bindTex(p, "uMen", T.men, 2); bindTex(p, "uCloth", T.cloth, 3); bindTex(p, "uCloth2", T.cloth2, 4); bindTex(p, "uGrit", T.grit, 5); set(p, "uMz", oz % 1000);
      men.lod.forEach(function (m, q) {
        var rows = m.rows, n = m.count; if (shadow) { if (q !== 2) return; rows = new Float32Array(men.n); for (n = 0; n < men.n; n++) rows[n] = n; } if (!n) return;
        set(p, "uNear", q || V.level > 1 ? 0 : 1); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); gl.bufferData(gl.ARRAY_BUFFER, shadow ? rows : rows.subarray(0, n), gl.DYNAMIC_DRAW); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, n);
      });
      gl.bindVertexArray(null); gl.disable(gl.CULL_FACE); gl.frontFace(gl.CCW);
    }
    // ---------- how they move. A pose is in the man's own yards: his hips, neck, hands (the wrists) and feet (the ankles); a table is a time and what goes with it
    function step2(a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
    function tab(K, t) { var i = 0; if (t <= K[0][0]) return K[0][1]; while (i < K.length - 1 && K[i + 1][0] <= t) i++; if (i >= K.length - 1) return K[i][1]; var u = (t - K[i][0]) / (K[i + 1][0] - K[i][0]); return lerp(K[i][1], K[i + 1][1], u * u * (3 - 2 * u)); }
    // an ankle, for a foot whose ball is on the grass z ahead and whose heel is up by the pitch p; with the toes up it stands on its heel
    function plant(x, z, p) { var c = Math.cos(p), n = Math.sin(p); return p >= 0 ? [x, 0.030 + 0.050 * c + 0.123 * n, z - 0.123 * c + 0.050 * n] : [x, 0.080 * c - 0.075 * n, z - 0.198 + 0.075 * c + 0.080 * n]; }
    // low and square, weight on the toes. c crouches; arms: 0 loose in front, 1 reaching. ph is the man: each has a stance of his own, and shifts his weight in his own time
    function ready(t, ph, c, arms) {
      var k = Math.floor(hash(ph * 3.71 + 0.2) * 4), r = hash(ph * 1.93), s = Math.sin(t * (0.9 + 0.5 * r) + ph * 5) * 0.030 + Math.sin(t * 2.3 + ph) * 0.008, br = Math.sin(t * (1.7 + r) + ph * 3) * 0.006, sg = r > 0.5 ? 1 : -1, tall = k === 3 && c < 0.3 ? 1 - arms : 0, knees = k === 1 && c < 0.3 ? 1 - arms : 0;
      var h = lerp(1.022 - 0.15 * c - 0.05 * knees, 1.062, tall) + br - Math.abs(s) * 0.25, la = lerp(0.30 + 0.34 * c + 0.42 * knees, 0.05, tall) * (1 - 0.75 * arms), wd = lerp(0.235, 0.175, tall) + 0.03 * r, st = (k === 2 ? 0.17 : 0.07) * sg, hz = -0.13 * (1 - tall) - 0.08 * c - 0.06 * knees, ny = h + 0.578 * Math.cos(la), nz = hz + 0.578 * Math.sin(la);
      function hand(q) {
        var a = [q * 0.31, h - 0.02 - 0.05 * c, nz + 0.13 + 0.05 * r]; if (knees) a = mix3([a[0] * (1 - knees), a[1] * (1 - knees), a[2] * (1 - knees)], [q * 0.215, h - 0.315, 0.165 + st * q * -0.8], knees, a, 0, a, 0); if (tall) a = r < 0.5 ? mix3([0, 0, 0], a, 1 - tall, [q * 0.215, h + 0.045, 0.045], tall, a, 0) : mix3([0, 0, 0], a, 1 - tall, [q * 0.275, h - 0.165, 0.055], tall, a, 0);
        return [lerp(a[0], q * 0.24, arms), lerp(a[1], ny + 0.40, arms), lerp(a[2], nz + 0.34, arms)];
      }
      return { hip: [s, h, hz], neck: [s * 1.35, ny, nz], hinge: 0.72 - 0.4 * tall, foot: [[-wd, 0.08, st - 0.03], [wd, 0.08, -st - 0.03]], pitch: [0, 0], hand: [hand(-1), hand(1)], grip: [lerp(0.42, 0.06, arms), lerp(0.36, 0.06, arms)], turn: s * 1.5, hipTurn: 0, breath: br * 1.5,
        palm: [[lerp(0.9, 0.15, arms), lerp(-0.25, 0.25, arms), lerp(0.1 - 0.9 * knees, 0.95, arms)], [lerp(-0.9, -0.15, arms), lerp(-0.25, 0.25, arms), lerp(0.1 - 0.9 * knees, 0.95, arms)]], pole: [-1, 1].map(function (q) { return [q * lerp(0.75, 0.9, tall), -0.45, lerp(-0.7, 0.2, arms)]; }) };
    }
    // Waiting for it: how, 0 up on his toes and bouncing; 1 stepping from side to side, hands low; 2 his weight on one leg, hands on his hips. t: his own clock
    function idling(t, how) {
      var a = Math.sin(t * 9.4), q = t * 0.62 - Math.floor(t * 0.62), go = (step2(0.02, 0.26, q) - step2(0.52, 0.76, q)) * 2 - 1, l1 = Math.sin(Math.PI * clamp((q - 0.02) / 0.20, 0, 1)) + Math.sin(Math.PI * clamp((q - 0.58) / 0.20, 0, 1)), r1 = Math.sin(Math.PI * clamp((q - 0.08) / 0.20, 0, 1)) + Math.sin(Math.PI * clamp((q - 0.52) / 0.20, 0, 1)), br = Math.sin(t * 2.0) * 0.007, s = Math.sin(t * 0.8) * 0.018, p1;
      if (how === 0) { p1 = 0.30 + 0.14 * a; return { hip: [0.012 * Math.sin(t * 4.7), 1.052 + 0.020 * a, -0.05], neck: [0.008 * Math.sin(t * 4.7), 1.618 + 0.018 * a, 0.06], hinge: 0.5, foot: [plant(-0.165, 0.150, p1), plant(0.170, 0.075, p1 * 0.9)], pitch: [p1, p1 * 0.9], hand: [[-0.265, 1.215 + 0.020 * Math.sin(t * 9.4 - 0.9), 0.255], [0.275, 1.185 + 0.024 * Math.sin(t * 9.4 - 0.7), 0.235]], grip: [0.60, 0.55], palm: [[0.95, -0.1, 0.1], [-0.95, -0.1, 0.1]], pole: [[-0.55, -0.6, -0.7], [0.55, -0.6, -0.7]], turn: 0.05 * Math.sin(t * 4.7), hipTurn: 0.04, breath: br }; }
      if (how === 1) return { hip: [0.115 * go, 1.012 - 0.012 * (l1 + r1), -0.07], neck: [0.135 * go, 1.565 - 0.010 * (l1 + r1), 0.09], hinge: 0.55, foot: [[-0.215 + 0.115 * (go > 0 ? go : go), 0.08 + 0.055 * l1, 0.03], [0.225 + 0.115 * go, 0.08 + 0.055 * r1, -0.03]], pitch: [0.10 * l1, 0.10 * r1], hand: [[-0.325 + 0.09 * go, 1.045, 0.215], [0.335 + 0.09 * go, 1.075, 0.235]], grip: [0.32, 0.38], palm: [[0.9, -0.2, 0.3], [-0.9, -0.2, 0.3]], pole: [[-0.75, -0.5, -0.6], [0.75, -0.5, -0.6]], turn: -0.10 * go, hipTurn: 0, breath: br };
      return { hip: [0.055 + s, 1.068 + br * 0.5, 0.000], neck: [0.030 + s * 0.6, 1.644 + br, 0.010], hinge: 0.25, foot: [[-0.165, plant(0, 0, 0.10)[1], 0.145], [0.115, 0.08, -0.030]], pitch: [0.10, 0], hand: [[-0.218, 1.118, 0.052], [0.262, 1.112, 0.030]], grip: [0.62, 0.62], palm: [[0.55, -0.7, -0.4], [-0.55, -0.7, -0.4]], wrist: [0.3, 0.3], pole: [[-1, -0.1, -0.35], [1, -0.1, -0.35]], turn: 0.10, hipTurn: -0.06, breath: br * 2 };
    }
    // Movement set down as a film editor would: a pose at each moment that matters, and a smooth path through them.
    // A row is a time, then the hips, the neck, the left and right feet, the left and right hands, and how far up he looks.
    function keyed(K, t, loop) {
      var n = K.length, i = 0, o = [], q, T = loop || 0; if (T) t = (t % T + T) % T;
      function at(m) { return T ? K[(m + n) % n] : K[clamp(m, 0, n - 1)]; } function when(m) { return at(m)[0] + (T ? Math.floor(m / n) * T : 0); }
      if (!T && t <= K[0][0]) return K[0]; if (!T && t >= K[n - 1][0]) return K[n - 1]; while (i < n - 1 && K[i + 1][0] <= t) i++;
      var t0 = when(i), t1 = when(i + 1), d = t1 - t0, u = (t - t0) / d, a = at(i - 1), b = at(i), c = at(i + 1), e = at(i + 2), ta = Math.max(1e-4, t1 - when(i - 1)), tb = Math.max(1e-4, when(i + 2) - t0), u2 = u * u, u3 = u2 * u;
      for (q = 1; q < b.length; q++) o[q] = (2 * u3 - 3 * u2 + 1) * b[q] + (u3 - 2 * u2 + u) * d * (c[q] - a[q]) / ta + (3 * u2 - 2 * u3) * c[q] + (u3 - u2) * d * (e[q] - b[q]) / tb; return o;
    }
    function posed(v) { return { hip: v.slice(1, 4), neck: v.slice(4, 7), foot: [v.slice(7, 10), v.slice(10, 13)], hand: [v.slice(13, 16), v.slice(16, 19)], elbow: [0.6, -0.5, -0.5], look: [0, v[19]] }; }
    // One leg through a whole stride, for a man going v of his own yards a second: C, how far one stride takes him; b, for how much of it the foot is down. While it is down the ball
    // of the foot goes back exactly as fast as he goes forward, so on the grass it does not move; then the heel comes up behind, the knee drives through, and the shin reaches out.
    // Up to his best he takes quicker steps and longer ones; beyond it only longer ones: nobody takes more than 2.3 strides, which is 4.6 steps, a second.
    // A row is how far through he is, how far ahead of the hips the ankle is, how high, and how the foot is pitched. back: the same for a man who goes backward.
    var STRIDES = {};
    function strideOf(v, back) {
      v = Math.round(clamp(v, 0.2, 17) * 20) / 20; var key = v + (back ? "b" : ""), T = STRIDES[key], i, q; if (T) return T; T = STRIDES[key] = { v: v };
      var walk = 1 - step2(1.25, 2.0, v), e = T.e = clamp((v - 1.8) / 5.0, 0, 1), n = v < 1.8 ? lerp(0.62, 1.12, v / 1.8) : v < 6.8 ? lerp(1.12, 1.95, e) : 2.3 - 0.35 * Math.exp((6.8 - v) * 0.31); if (back) n = lerp(0.7, 2.05, clamp(v / 3.8, 0, 1));
      T.walk = walk; T.C = v / n; T.b = back ? Math.min(0.46, 0.70 / T.C) : Math.min(lerp(lerp(0.42, 0.24, e), 0.60, walk), 0.84 / T.C); var len = T.C * T.b, a = T.a = back ? -0.44 : lerp(lerp(0.20, 0.325, e), len * 0.5 + 0.03, walk), K = T.K = [];
      function down(q) { var z = back ? a + len * q : a - len * q, p = back ? lerp(0.55, 0, step2(0, 0.45, q)) - 0.14 * step2(0.7, 1, q) : lerp(lerp(-0.05, -0.22, walk) * (1 - step2(0, 0.25, q)), lerp(0.95, 0.80, walk), step2(lerp(0.32, 0.55, walk), 1.04, q)), f = plant(0, z, p); return [T.b * q, f[2], f[1], p]; }
      T.down = down; for (i = 0; i < 3; i++) K.push(down(i / 2));
      (back ? [[0.22, 0.20, 0.135, 0.10], [0.45, -0.08, 0.200, 0.45], [0.68, -0.40, 0.235, 0.80], [0.87, -0.59, 0.180, 0.80]]
        : [[0.13, lerp(-0.42, -0.55, e), lerp(0.26, 0.37, e), 1.40], [0.29, lerp(-0.24, -0.33, e), lerp(0.33, 0.595, e), lerp(1.30, 1.85, e)], [0.45, lerp(0.02, 0.02, e), lerp(0.30, 0.610, e), lerp(0.95, 1.42, e)], [0.61, lerp(0.24, 0.40, e), lerp(0.25, 0.545, e), lerp(0.42, 0.68, e)], [0.78, lerp(0.33, 0.575, e), lerp(0.19, 0.360, e), 0.08], [0.92, lerp(0.24, 0.44, e), lerp(0.115, 0.155, e), -0.10]])
        .forEach(function (r) { if (walk > 0 && !back) r = [r[0], lerp(r[1], [-0.30, -0.10, 0.10, 0.26, 0.40, 0.42][K.length - 3] * T.C / 1.6 - 0.04, walk), lerp(r[2], [0.20, 0.17, 0.135, 0.12, 0.125, 0.12][K.length - 3], walk), lerp(r[3], [0.95, 0.65, 0.30, 0.0, -0.18, -0.24][K.length - 3], walk)]; K.push([T.b + (1 - T.b) * r[0], r[1], r[2], r[3]]); });
      return T;
    }
    function legOf(T, u) { u -= Math.floor(u); return u < T.b ? T.down(u / T.b) : keyed(T.K, u, 1); }
    // Running: u is how many strides he has taken, his right foot coming down at every whole one. Shoulders turn against the hips, elbows stay near a right angle, the fist comes up to the chin in front
    function running(u, v) {
      var T = strideOf(v), e = T.e, w = T.walk, r = legOf(T, u), l = legOf(T, u + 0.5), tau = 6.28318, bob = -lerp(0.018, 0.029, e) * (1 - 0.4 * w) * Math.cos((u - T.b * 0.5) * tau * 2), c = Math.cos((u + 0.06) * tau), hy = lerp(lerp(0.985, 0.992, e), 1.035, w) + bob, la = lerp(lerp(0.13, 0.20, e), 0.05, w), sway = Math.sin(u * tau) * -0.016, ny = hy + 0.578 * Math.cos(la), nz = 0.578 * Math.sin(la), ty = -lerp(0.12, 0.34, e) * c;
      var hands = [], poles = [], q = [-1, 1], A0 = lerp(lerp(0.42, 0.88, e), 0.34, w), m0 = lerp(lerp(-0.12, -0.14, e), -0.02, w); q.forEach(function (s, i) {
        var th = m0 - s * A0 * c, f = clamp((th - m0 + A0) / (2 * A0), 0, 1), fl = lerp(lerp(1.42, 1.98, f), 0.30 + 0.25 * f, w), sx = [s * 0.225 * Math.cos(ty), ny - 0.125, nz + s * 0.225 * Math.sin(ty)], el = mix3(sx, unit([s * lerp(0.30, 0.16, f), -Math.cos(th), Math.sin(th)]), A.UPPER, sx, 0, sx, 0), ps = th + fl;
        hands[i] = mix3(el, unit([-s * lerp(0.06, 0.40, f) * (1 - w), -Math.cos(ps), Math.sin(ps)]), A.FORE, el, 0, el, 0); poles[i] = [el[0] - (sx[0] + hands[i][0]) / 2, el[1] - (sx[1] + hands[i][1]) / 2, el[2] - (sx[2] + hands[i][2]) / 2];
      });
      function foot(f, s) { return [s * lerp(0.075, 0.095, w) + s * 0.02 * Math.max(0, f[2] - 0.2), f[2], f[1]]; }
      return { hip: [sway, hy, 0], neck: [sway * 0.4, ny, nz], hinge: 0.55, foot: [foot(l, -1), foot(r, 1)], pitch: [l[3], r[3]], hand: hands, pole: poles, turn: ty, hipTurn: clamp((r[1] - l[1]) * 0.24, -0.3, 0.3), grip: [lerp(0.66, 0.45, w), lerp(0.66, 0.45, w)], palm: [[1, -0.1, 0.05], [-1, -0.1, 0.05]], look: [0, 0.03], sway: [0.10 * Math.sin(u * tau + 0.6), -0.10 - 0.55 * e + 0.12 * Math.sin(u * tau * 2)] };
    }
    function backing(u, v) {                               // the backpedal: hips low, chest over the toes, quick short steps, and arms that pump at the sides
      var T = strideOf(v, true), r = legOf(T, u), l = legOf(T, u + 0.5), tau = 6.28318, c = Math.cos((u - 0.1) * tau), hy = 0.930 - 0.014 * Math.cos((u - T.b * 0.5) * tau * 2), la = 0.44, ny = hy + 0.578 * Math.cos(la), nz = -0.10 + 0.578 * Math.sin(la);
      function foot(f, s) { return [s * 0.155, f[2], f[1]]; } function hand(s) { var g = c * s; return [s * 0.30, ny - 0.36 + 0.05 * g, nz + 0.05 + 0.20 * g]; }
      return { hip: [Math.sin(u * tau) * -0.02, hy, -0.10], neck: [Math.sin(u * tau) * -0.012, ny, nz], hinge: 0.72, foot: [foot(l, -1), foot(r, 1)], pitch: [l[3], r[3]], hand: [hand(-1), hand(1)], pole: [[-0.6, -0.4, -0.9], [0.6, -0.4, -0.9]], turn: 0.16 * c, hipTurn: clamp((r[1] - l[1]) * 0.2, -0.2, 0.2), grip: [0.55, 0.55], palm: [[1, -0.1, 0.1], [-1, -0.1, 0.1]], look: [0, 0.10], sway: [0, 0.14] };
    }
    // Up for a ball. e: seconds from the top of the jump, before it less than 0. In the air from -AIR1 to AIR1. how: 0 both arms high, 1 one arm and a twist, 2 still pushing, forearms up
    var AIR1 = 0.36, UPS = [0, 1, 2].map(function (how) {
      var H = [[[-0.17, 2.20, 0.24], [0.19, 2.22, 0.24], [-0.15, 2.255, 0.17], [0.21, 2.265, 0.16]], [[-0.30, 1.42, 0.40], [0.20, 2.24, 0.24], [-0.36, 1.22, 0.26], [0.17, 2.305, 0.12]], [[-0.22, 1.72, 0.46], [0.23, 1.70, 0.48], [-0.20, 1.92, 0.42], [0.24, 1.90, 0.44]]][how],
        // his legs, left and right, going up, at the top and coming down: one drives a knee up, one trails a heel, one draws both up a little
        G = [[[-0.16, 0.44, 0.02, 0.17, 0.12, -0.18], [-0.16, 0.56, 0.07, 0.15, 0.10, -0.25], [-0.18, 0.27, 0.06, 0.18, 0.13, -0.13]], [[-0.17, 0.13, 0.05, 0.17, 0.27, -0.36], [-0.15, 0.15, 0.17, 0.16, 0.47, -0.47], [-0.18, 0.13, 0.11, 0.18, 0.23, -0.26]], [[-0.21, 0.20, -0.04, 0.20, 0.16, -0.22], [-0.22, 0.30, 0.03, 0.21, 0.21, -0.32], [-0.20, 0.18, 0.03, 0.20, 0.15, -0.14]]][how], x = [0, 0.075, 0][how], z = [0, 0.02, 0.13][how];
      return [[-0.66, 0, 0.925, -0.15, 0, 1.435, 0.12, -0.24, 0.08, 0.10, 0.24, 0.08, -0.12, -0.33, 1.02, 0.36, 0.33, 1.04, 0.38, 0.3], [-0.46, 0, 0.775, -0.22, 0, 1.285, 0.05, -0.24, 0.08, 0.10, 0.24, 0.09, -0.12, -0.42, 0.74, -0.22, 0.42, 0.76, -0.20, 0.5], [-0.36, x * 0.4, 1.02, 0, x * 0.6, 1.59, 0.08 + z * 0.5, -0.22, 0.175, 0.03, 0.22, 0.175, -0.10, -0.30, 1.62, 0.44, 0.30, 1.60, 0.44, 0.6],
        [-0.20, x * 0.5, 1.06, 0, x, 1.635, 0.05 + z].concat(G[0], H[0], H[1], 0.7), [0, x * 0.5, 1.06, 0, x * 1.1, 1.640, 0.02 + z].concat(G[1], H[2], H[3], 0.6), [0.20, x * 0.4, 1.045, -0.01, x * 0.7, 1.615, 0.05 + z * 0.7].concat(G[2], [-0.28, 1.86, 0.36, 0.30, 1.88, 0.34, 0.1]),
        [0.36, 0, 1.00, -0.03, 0, 1.56, 0.07, -0.20, 0.13, 0.05, 0.21, 0.13, -0.03, -0.38, 1.40, 0.32, 0.38, 1.42, 0.32, -0.1], [0.47, 0, 0.855, -0.16, 0, 1.375, 0.10, -0.21, 0.08, 0.08, 0.22, 0.08, -0.01, -0.42, 1.04, 0.22, 0.42, 1.05, 0.22, -0.1], [0.80, 0, 1.03, -0.03, 0, 1.60, 0.04, -0.21, 0.08, 0.08, 0.22, 0.08, -0.01, -0.29, 0.93, 0.10, 0.29, 0.93, 0.10, 0.1]];
    });
    function leaping(e, how) {
      var p = posed(keyed(UPS[how], e)), a = step2(-0.40, -0.22, e) * (1 - step2(0.16, 0.36, e)), tw = [0, 0.42, 0.10][how]; p.pitch = [tab([[-0.46, 0], [-0.36, 0.85], [0, 1.15], [0.24, 0.75], [0.36, 0.45], [0.42, 0]], e), tab([[-0.46, 0.1], [-0.36, 0.85], [0, 1.30], [0.24, 0.80], [0.36, 0.45], [0.42, 0]], e)];
      p.hinge = 0.55; p.turn = tw * a; p.hipTurn = -tw * 0.35 * a; p.grip = how === 1 ? [0.40, lerp(0.4, 0.02, a)] : [lerp(0.4, 0.02, a), lerp(0.4, 0.02, a)]; p.palm = [[lerp(0.9, 0.1, a), 0.1, lerp(0.1, 1, a)], [lerp(-0.9, -0.1, a), 0.1, lerp(0.1, 1, a)]]; p.wrist = [0.25 * a, 0.25 * a]; p.pole = [-1, 1].map(function (q) { return [q * lerp(0.7, 0.9, a), -0.4, lerp(-0.7, 0.35, a)]; }); return p;
    }
    // Between two poses: k, 0 the first, 1 the second
    function between(p, q, k) {
      if (k <= 0) return p; if (k >= 1) return q; var o = {}; function v(a, b) { return a.map(function (x, i) { return typeof x === "number" ? lerp(x, b[i], k) : v(x, b[i]); }); }
      ["hip", "neck", "foot", "hand", "palm", "pole", "pitch", "grip", "wrist", "point", "look"].forEach(function (n) { var z = n === "pitch" || n === "wrist" || n === "point" || n === "look" ? [0, 0] : [0.42, 0.42], a = p[n], b = q[n]; if (a || b) o[n] = v(a || (n === "pole" || n === "palm" ? b : z), b || (n === "pole" || n === "palm" ? a : z)); });
      ["turn", "hipTurn", "breath"].forEach(function (n) { o[n] = lerp(p[n] || 0, q[n] || 0, k); }); o.hinge = lerp(p.hinge === undefined ? 0.45 : p.hinge, q.hinge === undefined ? 0.45 : q.hinge, k); return o;
    }
    // Under a ball that is coming down to him. k: 0 he stands tall, one foot ahead, chin up, hands at his belt, and drifts from foot to foot; 1 the knees have given and the hands are up in front of his eyes to take it
    function under(k, ph) {
      var g = 0.026 * Math.sin(ph * 1.1), b = 0.007 * Math.sin(ph * 2.3), j = step2(0.25, 1, k), h = lerp(1.050, 0.985, j) - Math.abs(g) * 0.4, la = lerp(0.19, 0.25, j) - 0.02 * Math.sin(ph * 0.7);
      return { hip: [g, h, -0.03 - 0.03 * j], neck: [g * 1.2, h + 0.578 * Math.cos(la), -0.03 - 0.03 * j + 0.578 * Math.sin(la)], hinge: 0.5, foot: [[-0.135, 0.08, 0.215], [0.155, plant(0, 0, lerp(0.16 + 6 * Math.max(0, -g), 0.42, k))[1], -0.225]], pitch: [0, lerp(0.16 + 6 * Math.max(0, -g), 0.42, k)],
        hand: [[lerp(-0.215, -0.118, k), lerp(1.135 + b, 1.350, k), lerp(0.235, 0.400, k)], [lerp(0.235, 0.128, k), lerp(1.085 + b, 1.318, k), lerp(0.215, 0.410, k)]], grip: [lerp(0.38, 0.10, k), lerp(0.42, 0.13, k)], palm: [[lerp(0.80, 0.42, k), lerp(0.35, 0.72, k), lerp(-0.45, 0.42, k)], [lerp(-0.80, -0.42, k), lerp(0.35, 0.72, k), lerp(-0.45, 0.42, k)]],
        wrist: [lerp(0.1, 0.42, k), lerp(0.1, 0.42, k)], pole: [[lerp(-0.7, -0.52, k), -1, lerp(-0.6, -0.10, k)], [lerp(0.7, 0.52, k), -1, lerp(-0.6, -0.10, k)]], turn: lerp(0.10, -0.06, k), hipTurn: 0.12, breath: b, look: [0, 0.5] };
    }
    // he has it: the knees give, the elbows close on it. Then he stands up out of it, gathers his feet, tucks it under his left arm, lets the other one drop, and looks about him, breathing hard, his
    // weight on one leg and then on the other. d: how far he has turned since; his left foot stays where it was
    function cradling(t, d) {
      var g = Math.exp(-t * 6) * Math.sin(Math.min(1, t * 7) * Math.PI) * 0.15 + 0.05 * Math.exp(-t * 3), e = step2(0.05, 0.50, t), up = step2(0.45, 1.30, t), one = step2(0.80, 1.45, t), st = clamp((t - 0.95) / 0.42, 0, 1), sz = step2(0, 1, st), li = Math.sin(st * Math.PI);
      var c = t % 6.4, go = step2(1.5, 2.2, c) - step2(4.4, 5.2, c), c2 = t > 2.6 ? (t - 2.6) % 8.8 : 0, hp = step2(0.05, 0.75, c2) - step2(4.6, 5.3, c2), br = Math.sin(t * 3.3) * 0.0065 * (1 + Math.exp(-t * 0.4)), n0 = Math.cos(d), n1 = Math.sin(d), look = tab([[0, 0.05], [0.6, 0.10], [1.15, 0.62], [2.7, 0.55], [3.2, -0.30], [5.0, -0.22], [5.6, 0.40], [7.6, 0.48], [8.2, 0.62]], t < 8.2 ? t : 1.15 + (t - 8.2) % 7.05);
      function to(a, b, k) { return mix3([0, 0, 0], a, 1 - k, b, k, a, 0); }
      var h = lerp(0.985, 1.046, up) - g + br * 0.4, ny = lerp(1.545, 1.620, up) - g * 1.2 + br, nz = 0.09 + g * 0.6 - 0.075 * up, rest = to([0.345, 0.955 + br, 0.085 + 0.012 * Math.sin(t * 0.9)], [0.266, 1.108, 0.030], hp);
      return { hip: [0.045 * sz + 0.075 * go, h - 0.012 * Math.abs(go), -0.05 + 0.03 * up], neck: [0.055 * sz + 0.030 * go, ny - 0.008 * Math.abs(go), nz], hinge: lerp(0.5, 0.3, up), foot: [[-0.17 * n0 + 0.17 * n1, 0.08, 0.17 * n1 + 0.17 * n0], [lerp(0.19, 0.262, sz), 0.08 + 0.075 * li, lerp(-0.17, 0.045, sz)]], pitch: [0, 0.08 * (1 - sz) + 0.55 * li],
        hand: [to(to([-0.120, 1.18 - g * 0.8, 0.305], [-0.265, 1.055 - g * 0.8, 0.205], e), [-0.222, ny - 0.405, nz + 0.262], one), to(to([0.105, 1.20 - g * 0.8, 0.300], [-0.010, 1.255 - g * 0.8, 0.315], e), rest, one)], grip: [0.50, lerp(0.45, lerp(0.40, 0.62, hp), one)], wrist: [0.15, lerp(0.25, 0.30 * hp, one)],
        palm: [to([0.75, 0.60, -0.1 + 0.1 * e], [0.55, 0.15, -0.85], one), to([-lerp(0.75, 0.55, e), lerp(0.6, -0.30, e), lerp(-0.1, -0.75, e)], to([-0.95, 0, 0.1], [-0.55, -0.7, -0.4], hp), one)], pole: [to([-0.6, -0.8, -0.45], [-0.55, -0.75, -0.75], one), to([0.6, -0.8, -0.35], to([0.8, -0.3, -0.6], [1, -0.1, -0.35], hp), one)],
        turn: 0.10 * e * (1 - one) + 0.05 * go, hipTurn: 0.04 * go, breath: br * 1.6, look: [look, lerp(-0.42, 0.03 + 0.05 * Math.sin(t * 0.7), step2(0.55, 1.05, t))], one: one };
    }
    function carrying(u, v, k, jolt, side) {                     // flat out, the ball high and tight against his right ribs, its nose in his palm. k: how far he has got it there; jolt: somebody has just been on him
      var p = running(u, v), b = Math.sin(u * 12.566) * 0.010; k = k === undefined ? 1 : k; p.neck[2] += 0.05 + 0.13 * (jolt || 0); p.neck[0] += 0.13 * (jolt || 0) * (side || 1); p.neck[1] -= 0.05 * (jolt || 0); p.hip[1] -= 0.06 * (jolt || 0); p.hip[0] += 0.05 * (jolt || 0) * (side || 1);
      p.hand[1] = mix3([0, 0, 0], p.hand[1], 1 - k, [0.205, p.neck[1] - 0.335 + b, p.neck[2] + 0.255], k, p.neck, 0); p.pole[1] = mix3([0, 0, 0], p.pole[1], 1 - k, [0.55, -0.75, -0.75], k, p.neck, 0); p.palm[1] = [lerp(-1, -0.55, k), 0.15 * k, -0.85 * k]; p.grip[1] = lerp(0.66, 0.50, k); p.wrist = [0, 0.15 * k]; p.turn = p.turn * 0.75 - 0.34 * (jolt || 0) * (side || 1); if (jolt) p.hand[0] = mix3([0, 0, 0], p.hand[0], 1 - 0.8 * jolt, [-0.52, 1.20, 0.10], 0.8 * jolt, p.neck, 0); return p;
    }
    // The punt, in seconds from the moment his foot meets the ball: a long step into it, the drop, the swing, up on his toe with the leg high, down, a step, and he stands and watches it.
    // A row: when; the hips; how far he leans back, in degrees, and to the side; the left foot; the right foot, while it is on the grass; while it is not, how far that thigh has come up from straight
    // down and how far the knee is bent, in degrees; the left hand, the right hand; how far up he looks
    var PUNT = [
      [-0.34, 0, 1.020, -1.020, -12, 0, -0.12, 0.130, -1.34, 0.12, 0.080, -0.96, -4, 20, -0.12, 1.16, -0.56, 0.12, 1.14, -0.54, -0.10], [-0.265, 0, 0.985, -0.800, -10, 0, -0.12, 0.220, -0.72, 0.12, 0.100, -0.98, -14, 28, -0.20, 1.20, -0.34, 0.14, 1.08, -0.26, -0.18],
      [-0.197, 0, 0.965, -0.540, -5, -0.01, -0.11, 0.140, -0.02, 0.12, 0.300, -1.10, -29, 52, -0.44, 1.36, -0.22, 0.17, 1.02, 0.02, -0.26], [-0.150, 0, 0.958, -0.350, -4, -0.02, -0.10, 0.085, 0.14, 0.12, 0.400, -0.90, -26, 80, -0.64, 1.46, -0.14, 0.30, 1.06, 0.06, -0.30],
      [-0.115, 0, 0.965, -0.270, -5, -0.03, -0.10, 0.080, 0.14, 0.12, 0.500, -0.80, -12, 100, -0.74, 1.52, -0.06, 0.46, 1.14, 0.00, -0.32], [-0.075, 0.005, 0.985, -0.185, 2, -0.035, -0.10, 0.080, 0.14, 0.12, 0.400, -0.40, 12, 102, -0.76, 1.55, 0.02, 0.62, 1.26, -0.08, -0.32],
      [-0.040, 0.01, 1.005, -0.115, 8, -0.05, -0.10, 0.080, 0.14, 0.10, 0.340, 0.20, 38, 72, -0.72, 1.54, 0.10, 0.72, 1.36, -0.12, -0.30], [0, 0.02, 1.025, -0.050, 14, -0.07, -0.10, 0.080, 0.14, 0.10, 0.320, 0.60, 57, 24, -0.64, 1.53, 0.20, 0.78, 1.43, -0.14, -0.27],
      [0.040, 0.02, 1.052, 0.000, 18, -0.07, -0.10, 0.090, 0.14, 0.10, 0.900, 0.90, 83, 8, -0.54, 1.54, 0.30, 0.79, 1.47, -0.13, -0.16], [0.080, 0.02, 1.082, 0.042, 21, -0.07, -0.10, 0.120, 0.14, 0.10, 1.400, 0.90, 110, 5, -0.42, 1.57, 0.40, 0.79, 1.50, -0.10, -0.02],
      [0.130, 0.02, 1.112, 0.088, 23, -0.06, -0.10, 0.160, 0.15, 0.10, 1.700, 0.80, 133, 4, -0.30, 1.62, 0.50, 0.77, 1.52, -0.05, 0.12], [0.190, 0.02, 1.128, 0.135, 23, -0.05, -0.10, 0.175, 0.17, 0.10, 1.850, 0.70, 145, 5, -0.22, 1.63, 0.56, 0.74, 1.50, 0.01, 0.21],
      [0.250, 0.02, 1.118, 0.185, 18, -0.04, -0.10, 0.165, 0.19, 0.10, 1.800, 0.80, 141, 6, -0.24, 1.56, 0.60, 0.69, 1.44, 0.08, 0.26], [0.320, 0.015, 1.078, 0.260, 9, -0.03, -0.10, 0.130, 0.20, 0.10, 1.450, 1.00, 116, 10, -0.31, 1.42, 0.63, 0.62, 1.34, 0.15, 0.27],
      [0.400, 0.005, 1.028, 0.350, 0, -0.01, -0.10, 0.095, 0.21, 0.10, 0.900, 1.15, 76, 22, -0.38, 1.24, 0.62, 0.53, 1.20, 0.25, 0.26], [0.480, 0, 0.988, 0.445, -6, 0, -0.11, 0.090, 0.22, 0.11, 0.400, 1.08, 44, 28, -0.41, 1.11, 0.62, 0.45, 1.10, 0.38, 0.25],
      [0.540, 0, 0.972, 0.525, -8, 0, -0.12, 0.110, 0.23, 0.12, 0.140, 0.99, 29, 16, -0.40, 1.07, 0.64, 0.42, 1.06, 0.48, 0.24], [0.600, 0, 0.972, 0.600, -8, 0, -0.12, 0.150, 0.26, 0.12, 0.085, 0.965, 24, 10, -0.37, 1.05, 0.69, 0.39, 1.04, 0.57, 0.25],
      [0.740, 0, 0.985, 0.770, -8, 0, -0.13, 0.300, 0.64, 0.12, 0.085, 0.96, 14, 8, -0.33, 1.03, 0.80, 0.35, 1.02, 0.74, 0.29], [0.920, 0, 1.002, 0.980, -6, 0, -0.14, 0.095, 1.26, 0.13, 0.120, 0.92, 0, 8, -0.29, 1.03, 1.04, 0.31, 1.01, 1.00, 0.34],
      [1.060, 0, 1.022, 1.080, -4, 0, -0.15, 0.080, 1.27, 0.15, 0.160, 1.00, 0, 8, -0.28, 1.03, 1.14, 0.29, 1.02, 1.11, 0.36], [1.300, 0, 1.050, 1.140, -1, 0, -0.16, 0.080, 1.27, 0.17, 0.080, 1.05, 0, 8, -0.27, 1.03, 1.18, 0.28, 1.03, 1.16, 0.38]];
    function punted(t) {
      var v = keyed(PUNT, t), L = v[4] * 0.0174533, hip = v.slice(1, 4), py = tab([[-0.34, 0.05], [-0.197, -0.30], [-0.115, -0.34], [0, 0.26], [0.10, 0.36], [0.30, 0.22], [0.56, 0.05], [0.90, -0.10], [1.3, 0]], t), air = step2(-0.215, -0.150, t) * (1 - step2(0.53, 0.60, t)), foot = v.slice(9, 12);
      if (air > 0) { var a = v[12] * 0.0174533, b = (v[12] - v[13]) * 0.0174533; foot = mix3([0, 0, 0], foot, 1 - air, [hip[0] + 0.10 * Math.cos(py) - 0.045 * Math.sin(Math.max(0, a)), hip[1] - 0.05 - A.THIGH * Math.cos(a) - A.SHIN * Math.cos(b), hip[2] + 0.10 * Math.sin(py) + A.THIGH * Math.sin(a) + A.SHIN * Math.sin(b)], air, foot, 0); }
      var o = { hip: hip, neck: [hip[0] + v[5], hip[1] + 0.578 * Math.cos(L), hip[2] - 0.578 * Math.sin(L)], hinge: 0.55, foot: [v.slice(6, 9), foot], hand: [v.slice(14, 17), v.slice(17, 20)], look: [0, v[20]], hipTurn: py, turn: tab([[-0.34, 0], [-0.197, 0.12], [-0.115, 0.32], [0, -0.16], [0.10, -0.42], [0.30, -0.26], [0.60, 0], [1.3, 0]], t) };
      var pl = tab([[-0.34, 0.42], [-0.265, 0.62], [-0.197, -0.28], [-0.156, -0.06], [-0.13, 0], [0, 0.06], [0.03, 0.16], [0.09, 0.62], [0.20, 0.98], [0.27, 0.92], [0.37, 0.42], [0.46, 0.05], [0.50, 0.10], [0.57, 0.75], [0.66, 0.95], [0.78, 0.35], [0.88, -0.22], [0.98, 0]], t), pr = tab([[-0.34, 0], [-0.265, 0.16], [-0.197, 1.25], [-0.150, 1.75], [-0.115, 1.70], [-0.05, 1.0], [0, 0], [0.36, -0.4], [0.47, -0.30], [0.56, -0.05], [0.62, 0.02], [0.80, 0.02], [0.94, 0.28], [1.08, 0.45], [1.30, 0]], t);
      o.pitch = [pl, pr]; o.point = [0, step2(-0.136, -0.060, t) * (1 - step2(0.30, 0.47, t))];
      if (t <= -0.140) { var st = step2(-0.335, -0.140, t), p0 = plant(-0.12, -1.255, 0.42), p1 = plant(-0.10, 0.263, 0); o.foot[0] = [lerp(p0[0], p1[0], st), lerp(p0[1], p1[1], st) + 0.17 * Math.sin(Math.PI * Math.pow(st, 0.8)), lerp(p0[2], p1[2], st)]; } else if (t < 0.52) o.foot[0] = plant(-0.10, 0.263, pl); else if (t > 0.98) o.foot[0] = plant(-0.15, 1.393, 0); if (t > 0.59 && t < 0.86) o.foot[1] = plant(0.12, 1.083, 0.02); o.when = t; return o;
    }
    function kicking(p, t) {                               // p: from the tap, 0, to the foot, 1. t: at the tee, where he waits with it, he breathes, shifts his weight and turns the ball in his hands
      var o = punted((p - 1) * 0.34), hold = 1 - step2(0.36, 0.50, p); if (t !== undefined) { o.hip[1] += 0.046; o.neck[1] += 0.050; o.hand[0][1] += 0.035; o.hand[1][1] += 0.035;      // waiting he stands up straighter; he sinks when he goes
        var sx = 0.022 * Math.sin(t * 0.83) + 0.008 * Math.sin(t * 2.1), br = 0.006 * Math.sin(t * 1.571); o.hip[0] += sx; o.neck[0] += sx * 0.8; o.neck[1] += br; o.hip[1] -= Math.abs(sx) * 0.3; o.breath = br * 2; o.neck[2] += 0.010 * Math.sin(t * 0.61); o.sway = [sx, 0.02 * Math.sin(t * 1.3)]; }
      o.palm = [[lerp(0.10, 0.92, hold), lerp(-0.9, 0.30, hold), 0.35 * (1 - hold)], [lerp(-0.35, -0.92, hold), lerp(0.10, 0.38, hold), lerp(0.75, 0, hold)]]; o.grip = [lerp(0.24, 0.46, hold), lerp(0.10, 0.46, hold)]; o.wrist = [0.50 * hold, 0.50 * hold]; o.pole = [[lerp(-0.35, -0.55, hold), -0.8, -0.55], [0.55, -0.8, -0.5]]; return o;
    }
    function follow(sec) { var o = punted(sec), k = step2(0.25, 0.55, sec); o.palm = [[0.35, -0.9, 0.1], [lerp(-0.2, -0.8, k), lerp(-0.6, -0.3, k), lerp(0.7, 0.2, k)]]; o.grip = [0.24, lerp(0.14, 0.34, k)]; o.pole = [[-0.4, -0.8, -0.5], [0.45, -0.8, -0.6]]; return o; }
    // where the ball lies on his instep, for a foot that is swinging
    function instep(p) {
      var h = [p.hip[0] + 0.10 * Math.cos(p.hipTurn), p.hip[1] - 0.05, p.hip[2] + 0.10 * Math.sin(p.hipTurn)], f = p.foot[1], q = dir(h, f), k = bend(h.slice(), f.slice(), A.THIGH, A.SHIN, [0, q[2], -q[1]]), y = dir(k, f), z = unit([0, y[2], -y[1]]), a = unit([0, z[1] + 1.5 * y[1], z[2] + 1.5 * y[2]]), n = [0, a[2], -a[1]]; return [f[0] - 0.01, f[1] + a[1] * 0.105 + n[1] * 0.125, f[2] + a[2] * 0.105 + n[2] * 0.125];
    }
    // ---------- what each man is doing, and how one thing grows out of another. WHO keeps, for everyone on the field, what he did last, how far along his stride he is, which way he faces and looks
    var PUNTER = { was: "" }, WHO = new WeakMap(), LAST = {}, play = { t: 0, dt: 0, x: 0, y: 0, z: 0, vy: 0, vz: 0 };
    function manOf(o, n) { var l = WHO.get(o), m; if (!l) WHO.set(o, l = []); n = n || 0; m = l[n]; return m || (l[n] = { act: "", age: 0, v: null, off: null, eye: null, u: 0, yaw: undefined }); }
    function flatPose(p) {
      var v = [], w = p.wrist || [0, 0], q = p.point || [0, 0], g = p.grip || [0.42, 0.42], h = p.pitch || [0, 0]; [p.hip, p.neck, p.hand[0], p.hand[1], p.foot[0], p.foot[1], p.palm[0], p.palm[1], p.pole[0], p.pole[1]].forEach(function (a) { v.push(a[0], a[1], a[2]); });
      v.push(h[0], h[1], q[0], q[1], g[0], g[1], w[0], w[1], p.turn || 0, p.hipTurn || 0, p.hinge === undefined ? 0.45 : p.hinge); return v;
    }
    // one pose gives way to the next: what is left of the old one dies away, so nothing ever jumps. w: how quickly
    function settle(m, what, p, w) {
      var v = flatPose(p), i, k, a = [];
      if (m.act !== what) { if (m.v) { var on = m.act === "swing" && what === "after"; m.off = m.v.map(function (q, j) { var flat = j < 18 && j % 3 !== 1; return on && (j < 18 || j > 29 && j < 34 || j > 37) || flat && j > 11 ? 0 : q - v[j] - (flat ? m.v[j % 3] - v[j % 3] : 0); }); m.age = 0; m.fresh = !on; } m.act = what; }      // on: the kick is one movement. Only his hands ease over; his leg is at the ball when the ball goes
      if (m.off) { m.age += play.dt; k = (1 + w * m.age) * Math.exp(-w * m.age); if (k < 0.008) m.off = null; else for (i = 0; i < v.length; i++) v[i] += m.off[i] * k; }
      m.v = v; for (i = 0; i < 30; i += 3) a.push([v[i], v[i + 1], v[i + 2]]);
      p.hip = a[0]; p.neck = a[1]; p.hand = [a[2].slice(), a[3].slice()]; p.foot = [a[4].slice(), a[5].slice()]; p.palm = [a[6], a[7]]; p.pole = [a[8], a[9]]; p.pitch = [v[30], v[31]]; p.point = [v[32], v[33]]; p.grip = [v[34], v[35]]; p.wrist = [v[36], v[37]]; p.turn = v[38]; p.hipTurn = v[39]; p.hinge = v[40]; return p;
    }
    // A foot that is down stays where it came down, whatever goes on above it: he may speed up, slow, turn, or go over into another pose, and the shoe holds its place on the grass. While it is up it is brought back to
    // where his stride has it. FEET: 1 he is on the move; 2 he stands. When it gets too far from where it ought to be he takes a small step with it (one foot at a time if he stands). 3: a kick, only the foot he stands on. For leaps and falls the pose alone says
    var FEET = { run: 1, back: 1, away: 1, step: 1, come: 1, carry: 1, has: 1, wait: 2, under: 2, set: 2 };
    function rooted(m, how, p, x, y, z, S) {
      var c = Math.cos(m.yaw), n = Math.sin(m.yaw), dt = play.dt, F = m.ft || (m.ft = [{ x: 0, z: 0, s: 0 }, { x: 0, z: 0, s: 0 }]), i, f, q, a, k, l, X, Z;
      for (i = 0; i < 2; i++) {
        f = F[i]; q = p.foot[i]; a = plant(0, 0, p.pitch[i]); k = q[2] - a[2]; X = x + (q[0] * c + k * n) * S; Z = z + (k * c - q[0] * n) * S;      // where the pose has the ball of his foot, on the field
        if (f.at && (m.fresh || Math.abs(f.at[0] - X) + Math.abs(f.at[1] - Z) > 3)) { l = m.fresh && Math.hypot(f.at[0] - X, f.at[1] - Z) < 2; f.x = l ? f.at[0] - X : 0; f.z = l ? f.at[1] - Z : 0; f.on = false; f.s = 0; }      // a new pose: the shoe is where it was a moment ago
        if (f.s && (f.s += dt / 0.20) >= 1) { f.s = f.x = f.z = 0; f.on = false; }
        if (f.s) { k = 1 - step2(0, 1, f.s); f.x = f.x0 * k; f.z = f.z0 * k; k = Math.sin(Math.PI * f.s); q[1] += 0.075 * k; p.pitch[i] += 0.35 * k; }
        else if (how && !(how > 2 && i && !(p.when < -0.20)) && y < 0.02 && q[1] - a[1] < 0.02) {
          if (!f.on) { f.on = true; f.w = [X + f.x, Z + f.z]; } f.x = f.w[0] - X; f.z = f.w[1] - Z; l = Math.hypot(f.x, f.z) / S;
          if (l > [0, 0.24, 0.11, 0.50][how] && !(how === 2 && F[1 - i].s && F[1 - i].s < 0.6)) { f.s = 1e-3; f.x0 = f.x; f.z0 = f.z; }
        } else { f.up = f.on ? 0 : Math.min(1, (f.up || 0) + dt * 20); f.on = false; k = Math.exp(-dt * 16 * f.up); f.x *= k; f.z *= k; }
        f.at = [X + f.x, Z + f.z]; q[0] += (f.x * c - f.z * n) / S; q[2] += (f.x * n + f.z * c) / S;
      }
      m.fresh = false;
    }
    // The rules move a man in steps of their own, and a picture falls between two of them; and they change their mind at once, which nobody with legs can. So he goes after the place they give him: exactly with it while it
    // goes evenly, a moment behind when it turns or jumps. z, v: where and how fast the rules have him; w: how closely he keeps to it; most: he goes no faster. m.gz, m.gv: where he is and how fast; m.went: how far since the last picture
    function glide(m, z, v, w, most) {
      var dt = play.dt, was = m.gz, a, r, c, e; if (was === undefined || Math.abs(z - was) > 5) { m.gz = z; m.gv = v; m.went = 0; return z; } m.went = 0; if (!(dt > 0)) return was;
      a = was - z + v * dt; r = m.gv - v; c = r + w * a; e = Math.exp(-w * dt); m.gz = z + (a + c * dt) * e; m.gv = v + (r - w * c * dt) * e; if (most && Math.abs(m.gz - was) > most * dt) { m.gv = most * (m.gz < was ? -1 : 1); m.gz = was + m.gv * dt; } m.went = m.gz - was; return m.gz;
    }
    // The same for one whose way is his own: he goes to a place so as to be there in so many seconds
    function gets(m, to, secs, most) {
      var dt = play.dt, d; if (m.gz === undefined || Math.abs(to - m.gz) > 6) { m.gz = to; m.gv = 0; } m.went = 0; if (!(dt > 0)) return m.gz; d = to - m.gz;
      m.gv = lerp(m.gv, Math.abs(d) < 0.02 ? 0 : clamp(d / Math.max(secs, 0.10), -0.5 * most, most), 1 - Math.exp(-dt * 14)); d = m.gv * dt; m.gz += d; m.went = d; return m.gz;
    }
    // And for one who is to be there on the run, t seconds from now: he waits, sets off only just in time, and then goes harder or easier as need be. Gives back whether he is on his way (m.go)
    function comes(m, to, t) {
      var dt = play.dt, d = to - m.gz, a; t = Math.max(t, 0.04); a = 2 * (d - m.gv * t) / (t * t); m.went = 0; if (!m.go && (a < 12 || d <= 0)) return false; m.go = true;
      m.gv = clamp(m.gv + clamp(a, -20, 26) * dt, d > 0 ? 1.5 : 0, 10); m.went = m.gv * dt; m.gz += m.went; return true;
    }
    // Into the kick. A punt begins a long step (STEP) behind where it is kicked from: he goes into it from where he is and at the pace he has, and is there as he meets the ball. to: where he kicks from; u: seconds from the moment he meets it
    var STEP = 1.346;
    function into(m, to, u) {
      if (m.z0 === undefined) { m.z0 = m.gz + STEP; m.u0 = u; m.w0 = Math.max(0, m.gv - 3.9); }
      var T = Math.max(0.10, -0.05 - m.u0), a = clamp((u - m.u0) / T, 0, 1), b = 1 - a; m.gv = 0; return m.z0 * (1 + 2 * a) * b * b + m.w0 * T * a * b * b + to * a * a * (3 - 2 * a);
    }
    // A thing is so once it has been so for a moment: a man does not change what he is doing twice in a blink
    function settled(m, now, secs) { if (m.now === undefined || now === m.now) { m.now = now; m.then = 0; } else if ((m.then += play.dt) > secs) { m.now = now; m.then = 0; } return m.now; }
    // The dark line where a shoe meets the grass: tight under the heel and under the ball of the foot, soft round them, and gone as the foot comes up
    function treads(AT, W, S, ft, aim, up) {
      if (AT[2] > 42) return; [[-0.040, 0.185], [0.135, 0.205]].forEach(function (q) {
        var p = [0, 1, 2].map(function (i) { return AT[i] + S * (W[0][i] * (ft[0] + aim[0] * q[0] - up[0] * 0.05) + W[1][i] * (ft[1] + aim[1] * q[0] - up[1] * 0.05) + W[2][i] * (ft[2] + aim[2] * q[0] - up[2] * 0.05)); }), k = 1 - clamp((p[1] - 0.01) / 0.30, 0, 1); if (k <= 0.02) return;
        fx(p[0], 0.010, p[2] + oz, q[1] * (1.35 - 0.35 * k), 12, [0, 0, 0], 0.80 * k * k, 1); fx(p[0], 0.012, p[2] + oz, q[1] * 2.3, 12, [0, 0, 0], 0.30 * k, 1);
      });
    }
    // Put him there: what he is up to, his pose, the place, the way he faces, his kit and number. o: tall, bulk, w (above), spin (how fast he turns round), eyes (0 he looks where he goes, 1 at the ball), keep (his head stays as the pose has it)
    function play1(m, what, p, x, y, z, yaw, kit, num, o) {
      o = o || {}; var g = gearOf(num), dt = play.dt, k, S, dx, dy, dz, c, n, a, b, e = o.eyes === undefined ? 1 : o.eyes;
      if (m.yaw === undefined) m.yaw = yaw; else { k = yaw - m.yaw; m.yaw += clamp(k * (1 - Math.exp(-dt * (o.spin || 9))), -dt * 9, dt * 9); }
      if (o.go !== undefined) { k = clamp(o.go - m.yaw, -1.6, 1.6); c = Math.cos(k); n = Math.sin(k); p.foot = p.foot.map(function (q) { return [q[0] * c + q[2] * n, q[1], q[2] * c - q[0] * n]; }); p.hipTurn = (p.hipTurn || 0) - 0.5 * k; }      // go: the way his legs take him
      p = settle(m, what, p, o.w || 20); p.tall = o.tall || g.tall; p.bulk = o.bulk === undefined ? 0.15 + 0.6 * g.bulk : o.bulk; p.yaw = m.yaw; S = big * p.tall;
      // Whatever comes next his hips go on from where they were, and as fast, and he turns about them, not about the place his pose is counted from. a, b: where on the field they are to be; H, V: where they are, how fast
      c = Math.cos(yaw); n = Math.sin(yaw); a = x + (p.hip[0] * c + p.hip[2] * n) * S; b = z + (p.hip[2] * c - p.hip[0] * n) * S; if (m.fresh || Math.abs(yaw - m.to) > 0.3) { m.hx = m.H[0] + m.V[0] * dt - a; m.hz = m.H[1] + m.V[1] * dt - b; m.ha = Math.hypot(m.hx, m.hz) > 2.5 ? 9 : 0; } m.to = yaw;
      if (m.ha < 1) { m.ha += dt; k = (1 + 15 * m.ha) * Math.exp(-15 * m.ha); a += m.hx * k; b += m.hz * k; } if (dt > 0 || !m.V) m.V = dt > 0 && m.H ? [(a - m.H[0]) / dt, (b - m.H[1]) / dt] : [0, 0]; m.H = [a, b]; c = Math.cos(m.yaw); n = Math.sin(m.yaw); x = a - (p.hip[0] * c + p.hip[2] * n) * S; z = b - (p.hip[2] * c - p.hip[0] * n) * S;
      if (o.keep) { a = p.look[0]; b = p.look[1]; } else {
        dx = play.x - x - p.neck[0] * S; dy = play.y - y - (p.neck[1] + 0.18) * S; dz = play.z - z - p.neck[2] * S; c = Math.cos(m.yaw); n = Math.sin(m.yaw); k = dx * c - dz * n; dz = dx * n + dz * c; a = Math.atan2(-k, dz); b = Math.atan2(dy, Math.hypot(k, dz));
        if (Math.abs(a) > 2.0) { if (!o.watch) e *= Math.sin(play.t * 1.3 + num * 1.7) > 0.25 ? 1 : 0; else if (m.eye && a * m.eye[0] < 0 && Math.abs(m.eye[0]) > 0.12) a = -a; }              // it is behind him: he looks back over his shoulder now and then
        a = clamp(a, -1.15, 1.15) * e; b = clamp(b, -0.5, 0.95) * e + (p.look ? p.look[1] : 0) * (1 - e);
      }
      if (!m.eye) m.eye = [a, b]; k = 1 - Math.exp(-dt * 8); m.eye = [lerp(m.eye[0], a, k), lerp(m.eye[1], b, k)]; p.look = m.eye; if (!o.keep) { p.turn += m.eye[0] * 0.16 * Math.abs(e); }
      k = o.feet === undefined ? FEET[what] : o.feet; rooted(m, k, p, x, y, z, S); if (k !== 1) m.sv = m.n = 0;
      m.x = x; m.y = y; m.z = z; m.S = S; m.bulk = p.bulk; m.p = p; if (kit === STAR) LAST[num] = m; person(x, y, z, 1, kit, p, num);
    }
    // His legs. d: how far he has gone over the grass since the last picture. That is what takes him through his stride, and how fast it was settles how long the stride is (m.sv, his own yards a second), so that the two never
    // come apart. m.n: how many he takes in a second; it comes and goes within a step or so, never at once, and whatever happens it is never more than 2.35. While the world stands still so do his legs
    function strideBy(m, d, S, back) {
      var dt = play.dt, v; if (!(dt > 0)) return m.u; v = Math.abs(d) / dt / S; if (m.sv === undefined) { m.sv = v; m.n = v / strideOf(v, back).C; } m.sv = lerp(m.sv, v, 1 - Math.exp(-dt * 30));
      m.n += clamp(Math.min(v / strideOf(m.sv, back).C, 2.35) - m.n, -dt * 11, dt * 11); m.u += m.n * dt; return m.u;
    }
    // They go the way he goes, whichever way the rest of him still faces (go, for play1): forward, or, for as long as he has his back to it, backward. So a man can turn right round on the run and no foot slides
    function going(m, S) { var up = m.gv >= 0, on = Math.cos(m.yaw || 0) * (up ? 1 : -1) >= 0; m.go = up === on ? 0 : Math.PI; m.leg = on ? "run" : "back"; strideBy(m, m.went, S, !on); return on ? running(m.u, m.sv) : backing(m.u, m.sv); }
    // The coverage men and those who block them, far across the field. Until the ball comes they stand squared up, or about; then the two of them run downfield side by side
    function covers(g) {
      var m = manOf(g), n = Math.floor(g.look * 32), S = big * gearOf(n).tall, home = g.team === "home", r = hash(g.look * 57.3), sq = r < 0.62, v, back, p, yaw, what, ox = 0, z1 = 0, z;
      if (m.k === undefined) { m.u = g.ph / 6.2832; m.k = g.v > 1 ? 1 : 0; } m.k += ((g.v > 0.8 && !m.now ? 1 : 0) - m.k) * (1 - Math.exp(-play.dt * 0.25 * g.v));      // they close up as they run, and never so quickly that it spoils a stride
      if (!home) { ox = lerp(1.10, 0.75, m.k); z1 = lerp(sq ? 2.45 : 1.6, 1.45, m.k); }
      z = glide(m, g.z + z1, g.v, 10); v = Math.abs(m.gv); back = settled(m, !home && v > 0.3 && v < (m.now ? 5.6 : 4.8) && play.vz * 0.6 < (m.now ? 6 : 5), 0.4);
      if (v < 0.35) { what = "wait"; p = ready(play.t, g.look * 9, sq ? 0.22 : 0, sq && !home ? 0.45 : 0); yaw = home ? sq ? 0.25 : 1.2 + 1.6 * r : sq ? Math.PI - 0.25 : 2.2 + r; if (g.v > 0.1 || g.z - play.z < 70 + play.vz * 0.5 && g.z < g.end && play.vz > 9) yaw *= 0.3; }      // the ball is nearly there: they turn to go
      else { p = going(m, S); what = m.leg; yaw = back ? Math.PI - 0.15 : 0; }
      play1(m, what, p, g.x + ox, 0, z, yaw, home ? HOME : AWAY, n, { eyes: v > 0.35 ? 0.85 : 1, w: 14, spin: 8, go: v < 0.35 ? undefined : m.go }); return m;
    }
    // Where the ball will be by the time it is at z: how long until then, and how high
    // It falls as the rules have it fall (flight.js: G, and DV while it is being driven down). pulls: how hard, 0 for a ball that goes straight to something it is locked on to; high: how high it will be in t seconds; downTo: how long until it is down at h
    function pulls(f) { return f.diving ? f.diving.by ? K.G + K.DV.pull : 0 : K.G; }
    function high(f, t) { var a = pulls(f), q = f.diving && a ? clamp((K.DV.most + f.vy) / a, 0, t) : t; return f.rolling ? 0.4 : f.y + f.vy * q - a * q * q / 2 - (t - q) * K.DV.most; }
    function downTo(f, h) { var a = pulls(f), d = f.y - h, q, e; if (f.rolling || d <= 0 && f.vy <= 0) return 0; if (!a) return d / Math.max(1, -f.vy); q = f.vy * f.vy + 2 * a * d; if (q < 0) return -1; q = (f.vy + Math.sqrt(q)) / a; if (f.diving) { e = Math.max(0, (K.DV.most + f.vy) / a); if (q > e) q = e + (high(f, e) - h) / K.DV.most; } return q; }
    function due(z, f) { var e = (z - f.z) / Math.max(6, f.vz); return [e, high(f, Math.max(0, e))]; }
    // The returner: he drifts under it, hands up at the last moment, or goes up for one that is over his head
    function catcher(o, f, caught, age) {
      var m = manOf(o), n = Math.floor(o.look * 32), S = big * gearOf(n).tall, z = glide(m, o.z, caught || o.done ? 0 : o.v || 0, 9), v = Math.abs(m.gv), q = due(o.z - 0.5, f), e = q[0], y = q[1], far = o.z - f.z, p, what, yaw = Math.PI, d, k, w = 18, y0 = 0; if (m.act === "") m.u = o.ph / 6.2832;
      if (caught) { what = "has"; p = cradling(age, m.yaw === undefined ? 0 : clamp(Math.PI - m.yaw, 0, 0.6)); yaw -= 0.42 * step2(0.90, 1.35, age); m.one = p.one; w = 26; m.e = undefined; }
      else {
        if (m.e === undefined && (o.leap !== undefined || (e < 0.62 && e > -0.1 && y > 2.9 && y < 6.6 && far < 24))) m.e = o.leap !== undefined ? o.leap : -e; else if (m.e !== undefined) { m.e += play.dt; if (m.e > 0.85) m.e = o.leap === undefined ? undefined : 9; }
        if (m.e < 0.8) { what = "up"; k = clamp(m.e / AIR1, -1, 1); y0 = 0.62 * (1 - k * k); p = leaping(m.e, 0); w = 24; }
        else {
          k = far > 0 && far < 40 ? step2(0.46, 0.12, e) : 0; m.kk = k = clamp(k, (m.kk || 0) - play.dt * 7, (m.kk || 0) + play.dt * 7); m.yy = y = m.yy === undefined ? y : clamp(y, m.yy - play.dt * 14, m.yy + play.dt * 14);      // his hands go up and come down no faster than hands do
          d = settled(m, v < (m.now === "stand" ? 0.7 : 0.45) ? "stand" : m.gv < 0 ? "run" : m.gv > (m.now === "away" ? 3.4 : 5) ? "away" : "back", m.now === "stand" && v > 1 ? 0 : 0.12); m.away = d === "away"; m.go = undefined;
          if (d !== "stand") { p = going(m, S); what = m.leg; if (m.away) yaw = 0.30; if (k > 0 && !m.away) { d = under(k, o.ph); [0, 1].forEach(function (i) { var c = p.neck[1] - d.neck[1]; p.hand[i] = mix3([0, 0, 0], p.hand[i], 1 - k, [d.hand[i][0], d.hand[i][1] + c, d.hand[i][2]], k, p.neck, 0); p.palm[i] = d.palm[i]; p.pole[i] = mix3([0, 0, 0], p.pole[i], 1 - k, d.pole[i], k, p.neck, 0); p.grip[i] = lerp(p.grip[i], d.grip[i], k); }); p.wrist = d.wrist; } }
          else if (far > 34 || far < -1.5) { what = "wait"; p = ready(play.t, o.look * 9, 0, 0); if (far < -1.5) yaw = 0.4; } else { what = "under"; p = under(k, o.ph + play.t); }
        }
      }
      if (!caught && k > 0 && what !== "up" && what !== "wait") level(p, k, y / S); play1(m, what, p, 0, y0, z, yaw, STAR, n, { w: w, bulk: 0.3, spin: 11, keep: caught, watch: 1, go: what === m.leg ? m.go : undefined });      // one that gets by him he follows over his shoulder
    }
    // his hands go to the height it will come at, and for a low one he goes down with them
    function level(p, k, y) { var d = clamp(y - 1.42, -0.80, 0.42) * k, lo = Math.max(0, -d); [0, 1].forEach(function (i) { p.hand[i][1] += d; p.hand[i][2] += 0.10 * lo; if (lo > 0.3) p.palm[i][1] += lo; }); p.hip[1] -= 0.26 * lo; p.neck[1] -= 0.44 * lo; p.neck[2] += 0.26 * lo; p.hip[2] -= 0.08 * lo; }
    var MEET;
    // Where the ball is while somebody has it: a place, and the way its nose points, as he has them; and the same on the field
    function inHis(m, p, free) { var c = Math.cos(m.yaw), n = Math.sin(m.yaw), x = p[0] * c + p[2] * n, z = p[2] * c - p[0] * n; return free ? [x, p[1], z] : [m.x + x * m.S, m.y + p[1] * m.S, m.z + z * m.S]; }
    function dropped(k, m) { var h = m.p.hand, w = step2(0.12, 0.42, k), q = (k - 0.42) / 0.58, e = q > 0 ? MEET || (MEET = instep(punted(0))) : 0; return q > 0 ? [lerp(0.10, e[0], q), lerp(1.04, e[1], 0.62 * q + 0.38 * q * q), lerp(0.15, e[2], q)] : [lerp((h[0][0] + h[1][0]) / 2, h[1][0] - 0.07, w), lerp((h[0][1] + h[1][1]) / 2 - 0.014, h[1][1] + 0.02, w), lerp((h[0][2] + h[1][2]) / 2 + 0.12, h[1][2] + 0.13, w)]; }
    // Three of them go up for it, each in his own time, his own way and to his own height; the one in front gets his hands on it, and it comes down between the other two
    var RUSH = [[0, 1, 2], [1, 2, 0], [0, 2, 1], [1, 0, 2]];
    function blocker(o, f, i) {
      var m = manOf(o, i), n = Math.floor((o.look + i * 0.29) % 1 * 32), how = RUSH[Math.floor(o.look * 4) % 4][i], late = [0, o.look * 7 % 1 < 0.5 ? 0.10 : 0.17, o.look * 7 % 1 < 0.5 ? 0.17 : 0.10][i], x = [-0.50, -1.24, -0.84][i], z = o.z + [-1.50, 0.02, 1.52][i], q = due(z - 0.5, f), far = z - f.z, p, what, k, y = 0, w = 16, yaw = Math.PI + [0.05, -0.16, 0.24][i], c;
      if (!i && o.done) { c = step2(0, 0.30, o.t); x -= 0.30 * c; z += 0.22 * c; yaw -= 0.42 * c * (1 - step2(0.5, 0.9, o.t)); }      // the one who gets a hand to it is knocked back and round, out of its way
      if (m.e === undefined && f.z < o.z + 3 && q[0] - late < 0.60 && q[1] > 1.9 && q[1] < 9) m.e = Math.max(-0.60, late * 0.5 - q[0] - 0.03); else if (m.e !== undefined && m.e < 9) m.e += play.dt;
      if (m.e < 0.85) { what = "up" + how; k = clamp(m.e / AIR1, -1, 1); y = [0.95, 0.72, 0.50][how] * (1 - k * k); p = leaping(m.e, how); w = 26;
        c = step2(-0.36, -0.14, m.e) * (1 - step2(0.14, 0.34, m.e)); k = [0.20, 0.26, 0.10][i] * c; p.neck[0] -= 0.30 * k; p.hand[1][0] -= k; if (how !== 1) p.hand[0][0] -= k * 0.8;      // they reach across, to where it is going by
        if (o.done && o.t < 1.2) {                         // it has hit them: hands and arms give with it, the one it hit is rocked back, the others flinch from it
          c = i ? step2(0.02, 0.08, o.t) * Math.exp(-Math.max(0, o.t - 0.08) * 6) * 0.45 : o.t < 0.08 ? step2(0, 0.08, o.t) : Math.exp(-(o.t - 0.08) * 6.5); k = step2(0, 0.16, o.t) * (1 - step2(0.34, 0.75, o.t)) * (i ? 0.35 : 1);
          [0, 1].forEach(function (j) { p.hand[j][2] -= 0.130 * c; p.hand[j][1] -= 0.060 * c; }); p.wrist = [0.25 + 0.7 * c, 0.25 + 0.7 * c]; p.neck[2] -= 0.175 * k; p.neck[1] -= 0.020 * k; p.hip[2] += 0.035 * k; p.neck[0] += (i === 2 ? 0.05 : 0.02) * k;
        } }
      else {
        c = far > 0 ? step2(0.92, 0.58, q[0]) : 0; m.c = c = m.c === undefined ? c : clamp(c, m.c - play.dt * 5, m.c + play.dt * 5); what = far > 0 ? "set" : "after"; p = between(idling(play.t * [1, 0.93, 1.06][i] + o.ph * 3 + i * 0.17, (i + Math.floor(o.look * 5)) % 3), ready(play.t, o.ph + i * 2.3, [0.16, 0.05, 0.26][i], [0.42, 0.20, 0.55][i]), c); if (far <= 0) yaw += [-2.2, 2.4, -1.9][i];      // it is past them: they turn round to see where it went
        k = far > 0 && q[0] < 0.5 && q[1] <= 1.9 ? step2(0.5, 0.1, q[0]) : 0; m.low = k = clamp(k, (m.low || 0) - play.dt * 5, (m.low || 0) + play.dt * 5);
        if (k > 0) { p.hip[1] -= 0.16 * k; p.neck[1] -= 0.30 * k; p.neck[2] += 0.14 * k; p.hand = p.hand.map(function (h, j) { return [lerp(h[0], j ? 0.34 : -0.34, k), lerp(h[1], 0.42, k), lerp(h[2], 0.42, k)]; }); }      // a low one: they go down to it
      }
      play1(m, what, p, x, y, z, yaw, STAR, n, { w: w, bulk: 0.95, spin: 5, watch: 1, feet: what === "set" || what === "after" ? 2 : 0 }); return [x, z, y];
    }
    // One of ours who waits to kick it on. When the swing is over he stands and watches
    function kicker(m, what, k, x, z, num, t, o) { var p = what === "tee" ? kicking(0, t) : what === "swing" ? kicking(k) : follow(k); play1(m, what === "tee" ? "swing" : what, p, x, 0, z, 0, HOME, num, o); }
    // when and where he meets it: seconds from now, how far up the field, how high; nothing if it is not coming down on him. The rules know whether it is (s.light), but they count in steps, and from one picture to the next their
    // answer to where jumps by half a yard: so that is worked out here, smoothly, the way they do it (flight.js: near, past, reach)
    function meets(o, f, s) {
      var v = Math.max(5, f.vz), L = s.light, e, u; if (L ? L.o !== o : !f.rolling || f.z > o.z + f.past(o)) return null; if (f.touch) return [L.t, L.z, L.y];
      e = Math.max(0, (o.z - f.near(o) - f.z) / v, downTo(f, K.THINGS[o.kind].high)); u = f.reach(o, Math.min(f.z + v * e, o.z + f.past(o)), high(f, e), v); return [e + u.T, u.z, u.y];
    }
    // He waits one long step short of where he will meet it, watching it all the way; turns side on as it gets near, steps into it, and catches it with his foot. Once his leg is swinging it goes through, ball or no ball
    var FOOT, FAR1; function reachOf() { FOOT = []; FAR1 = []; for (var i = 0; i < 15; i++) { var q = instep(punted(i * 0.01)); if (i && q[1] <= FOOT[i - 1][0]) break; FOOT.push([q[1], i * 0.01]); FAR1.push([i * 0.01, q[2]]); } }
    function along2(K, t) { var i = 0, n = K.length - 1; if (t <= K[0][0]) return K[0][1]; if (t >= K[n][0]) return K[n][1]; while (K[i + 1][0] <= t) i++; return lerp(K[i][1], K[i + 1][1], (t - K[i][0]) / (K[i + 1][0] - K[i][0])); }
    function helper(o, f, s) {
      var m = manOf(o), n = 5 + Math.floor(o.look * 20), G1 = { tall: 1, bulk: 0.2, w: 22, spin: 14, eyes: 0.7 }, A1 = K.TOUCH.punter, q, u, p, yf, tc, w, z, x = -0.45, k, low = 0, d;
      function at(up) { return [m.x, m.z + (m.p ? m.p.hip[2] : 0) * big, up]; }      // where he is, for his shadow
      if (o.spare) { kicker(m, o.done ? "after" : "swing", o.done ? o.t : 1 - (s.again || 0), -0.10, o.z - 2.07, n, 0, G1); return at(0); }
      if (!FOOT) reachOf(); w = o.z + A1.at - along2(FAR1, along2(FOOT, A1.y / big)) * big - STEP;
      if (o.done) { if (m.tc === undefined) { m.tc = 0; m.at1 = [-0.10, 0, w + STEP]; } u = m.tc + o.t; if (m.u1 !== undefined && m.u1 < u) u = m.u1 = Math.min(u, m.u1 + 3 * play.dt); play.over = (m.over || 0) * (1 - step2(0, 0.22, o.t)); p = follow(u); play1(m, "swing", p, m.at1[0], m.at1[1] * Math.max(0, 1 - o.t * o.t * 9), m.at1[2], 0, HOME, n, G1); return at(m.y); }
      q = meets(o, f, s); u = -9; if (q && q[0] < 1.2) {
        yf = q[2] / big; d = yf - FOOT[FOOT.length - 1][0]; m.lift = clamp(d, 0, 0.19) * big; m.over = Math.max(0, d * big - m.lift); low = clamp(FOOT[0][0] - yf, 0, 0.24); m.tc = tc = along2(FOOT, yf); z = q[1] - along2(FAR1, tc) * big; m.zk = m.u1 === undefined ? z : clamp(z, m.zk - 10 * play.dt, m.zk + 10 * play.dt); u = tc - q[0];
      }
      // his swing keeps its own time: it starts at the start, however late he sees the ball coming, and hurries until it is where it should be
      if (m.u1 === undefined && u > -0.34) m.u1 = Math.max(-0.34, u - 0.14); else if (m.u1 !== undefined) m.u1 = u < -0.6 ? m.u1 + play.dt : clamp(u, m.u1 + 0.5 * play.dt, m.u1 + 2.2 * play.dt); if (m.u1 > 1.1 && u < -0.34) { m.gz = m.H[1]; m.gv = 0; m.u1 = m.z0 = undefined; }
      if (m.u1 !== undefined) {
        u = m.u1; z = into(m, m.zk, u); x = lerp(-0.45, -0.10, step2(m.u0, -0.05, u)); m.at1 = [x, m.lift, z]; m.k = z - m.z0;
        p = u < 0 ? kicking(1 + (u > -0.10 ? u : -0.10 + (u + 0.10) * 0.55) / 0.34) : follow(u); play.over = (m.over || 0) * step2(-0.16, 0, u); if (low) { p.foot[1][1] -= low * step2(-0.10, 0, u); p.hip[1] -= low * 0.22; p.neck[1] -= low * 0.22; } G1.feet = 3; play1(m, "swing", p, x, m.lift * step2(-0.26, 0, u), z, 0, HOME, n, G1);
      } else {
        z = gets(m, u > -9 && Math.abs(m.zk - STEP - w) > 0.3 ? m.zk - STEP : w, u > -9 ? -u - 0.30 : 0.6, 8); k = o.z - f.z < Math.max(30, f.vz * 0.9) || u > -9;
        if (Math.abs(m.gv) > 0.6) { p = going(m, big); G1.go = m.go; play1(m, "step", p, x, 0, z, 0, HOME, n, G1); }
        else { p = ready(play.t, o.ph, 0, 0); play1(m, "wait", p, x, 0, z, f.z > o.z ? 0.2 : k ? 0.75 : Math.PI + 0.35 * Math.sin(o.ph), HOME, n, { tall: 1, bulk: 0.2, w: 9, spin: 10 }); }
      }
      return at(m.y);
    }
    // A teammate takes it, turns, runs with it, and kicks it on: two men try to stop him
    function taker(o, f, s) {                              // gives back where he is
      var m = manOf(o), n = 1 + Math.floor(o.look * 28), S = big * gearOf(n).tall, has = f.grip && f.grip.o === o, p, k, d, left, G1 = { bulk: 0.35, eyes: 0.15 };
      if (!o.done) {
        // He waits a step or two short of his spot, and sets off just in time to take it on the run. If it is not coming down on him he only moves up a little when it would if it were driven down now.
        // It is in his hands when it gets to his spot, or where it comes down if that is further on
        var q = meets(o, f, s), near = q && o.z - f.z < 46; d = q ? [q[0], q[2]] : due(o.z - 2.5, f); k = near ? step2(0.42, 0.10, d[0]) : 0;
        m.kh = k = clamp(k, (m.kh || 0) - play.dt * 6, (m.kh || 0) + play.dt * 9); m.yh = lerp(m.yh === undefined ? 1.2 : m.yh, clamp(d[1] / S, 0.75, 1.92), 1 - Math.exp(-play.dt * 14)); var y = m.yh;
        if (m.gz === undefined) gets(m, o.z - 1.7, 1, 3); if (!near || !comes(m, Math.max(o.z, q[1] - 0.25), q[0] + Math.max(0, o.z + 0.25 - q[1]) / 9.5)) { m.go = false; gets(m, o.z - (s.aim && s.aim.o === o ? 1.2 : 1.7), 0.5, 2.6); }
        var zr = m.z1 = m.gz, go = m.gv > (m.act === "come" ? 0.4 : 0.7); m.v1 = m.gv;
        if (go) { p = going(m, S); p.turn = lerp(p.turn, -0.80, 0.8); p.neck[2] -= 0.03; } else { p = idling(play.t + o.ph * 3, 1 + n % 2); }
        if (k > 0) { var h2 = inOwn(m.yaw === undefined ? 0.95 : m.yaw, S, 0.48, 0, -0.10); [0, 1].forEach(function (i) { p.hand[i] = mix3([0, 0, 0], p.hand[i], 1 - k, [h2[0] + (i ? 0.115 : -0.105), y - (y > 1.35 ? 0.10 : 0.06) + (i ? -0.02 : 0.02), h2[1] + (i ? -0.05 : 0.05)], k, p.neck, 0); p.palm[i] = mix3([0, 0, 0], p.palm[i], 1 - k, [i ? -0.10 : 0.55, y > 1.35 ? 0.55 : 0.95, i ? -0.75 : -0.55], k, p.neck, 0); p.grip[i] = lerp(p.grip[i], 0.10, k); }); if (!p.wrist) p.wrist = [0, 0]; p.wrist = [0.45 * k, 0.45 * k]; p.pole[0] = mix3([0, 0, 0], p.pole[0], 1 - k, [-0.3, -1, 0.2], k, p.neck, 0); p.pole[1] = mix3([0, 0, 0], p.pole[1], 1 - k, [0.6, -1, -0.2], k, p.neck, 0); if (y < 1.1) { p.hip[1] -= 0.22 * (1.1 - y) * k; p.neck[1] -= 0.45 * (1.1 - y) * k; p.neck[2] += 0.2 * (1.1 - y) * k; } }
        play1(m, go ? "come" : "wait", p, -0.48, 0, zr, go ? 0.40 : near ? 0.95 : 1.45, HOME, n, { bulk: 0.35, w: 10, spin: 6, watch: 1, go: go ? 0 : undefined }); m.held = k > 0.5 ? [p.hand[0].slice(), p.hand[1].slice(), p.palm[0], p.palm[1]] : null; return m;
      }
      if (has) {
        var g = f.grip, zd = f.z - 0.25; if (g.left < 0.34) zd = m.z1; else if (!g.got && zd < o.z - 0.02) { m.go = true; comes(m, o.z, (o.z - zd) / g.v); zd = m.gz; } else zd = glide(m, zd, g.v, 10, 13.2); d = m.went; m.z1 = zd; m.v1 = m.gv; if (m.jolt) m.jolt = Math.max(0, m.jolt - play.dt / 0.42);
        if (g.left < 0.34) {                               // he has slowed for it: a long step, and he kicks it from where that foot comes down
          m.zk = g.from + K.CARRY - 1.15; d = into(m, m.zk, -g.left); m.drop = Math.max(m.drop || 0, 1 - g.left / 0.34); p = kicking(m.drop); G1.feet = 3; play1(m, "swing", p, lerp(-0.36, -0.08, m.drop), 0, d, 0, HOME, n, G1); m.z1 = m.H[1]; }
        else { var jt = m.jolt ? Math.sin(Math.pow(m.jolt, 0.7) * Math.PI) : 0; strideBy(m, d, S); p = carrying(m.u, m.sv, clamp(o.t / 0.22, 0, 1), jt, m.side || 1); m.kk = m.held ? 1 - step2(0.13, 0.38, f.grip.t) : 0; if (m.kk > 0) { d = m.kk; [0, 1].forEach(function (i) { p.hand[i] = mix3([0, 0, 0], p.hand[i], 1 - d, m.held[i], d, p.neck, 0); p.palm[i] = mix3([0, 0, 0], p.palm[i], 1 - d, m.held[i + 2], d, p.neck, 0); p.pole[i] = mix3([0, 0, 0], p.pole[i], 1 - d, [i ? 0.5 : -0.4, -1, 0], d, p.neck, 0); p.grip[i] = lerp(p.grip[i], 0.15, d); }); p.turn = lerp(p.turn, -0.40, d); }
          play1(m, "carry", p, lerp(-0.48, -0.36, clamp(f.grip.t / 0.4, 0, 1)) + 0.20 * jt * (m.side || 1), 0, zd, 0, HOME, n, { bulk: 0.35, eyes: 0, w: 15, spin: 11 }); } m.gone = 0;
      } else {
        m.gone = (m.gone || 0) + play.dt; if (m.zk === undefined) m.zk = o.z - 0.9; play1(m, "after", follow(m.gone), -0.08, 0, m.zk, 0, HOME, n, { bulk: 0.35, w: 9 });      // his leg goes through and he comes down off it and stands, as after any punt
      }
    }
    // The one who comes running for the last kick. b: what the rules say of him: when he gets there (T, and t so far), where he kicks from (z), who has the ball if a returner has it (o), and whether the button was pressed in time
    // (hit) or not (miss). He runs in at ten yards a second, slows into one long step, plants his foot and kicks. Too early or too late, or if he is to hit the man who has it, he runs on through, slows, and stands
    function lastman(b, f, s) {
      var m = manOf(b), left = b.T - b.t, dt = play.dt, c = 0.82, e = 0.57, G1 = { tall: 1, bulk: 0.75, w: 20, spin: 12, eyes: 0 }, p, D, u, v; if (m.gz === undefined) { v = 7.8 / big; u = Math.min(v / strideOf(v).C, 2.35); m.gz = -(b.o ? 7.8 * left : 2.05 + (left - 0.34 + dt) * 7.8); m.gv = 7.8; m.yaw = 0.963; m.u = 0.10 - u * (Math.max(0, left - 0.34) + dt); }      // m.gz: how far along his way he is; 0 is there
      if (b.o || b.miss) {
        if (m.z0 !== undefined) { m.gz = (m.H[1] - b.z) / e; u = clamp(((m.u1 === undefined ? -0.34 : m.u1) + 0.34) / 0.22, 0, 1); m.gv = lerp(7, 3.4, u); m.u = 0.75 + 0.75 * u; m.sv = undefined; m.soft = true; m.z0 = undefined; } v = left > 0 && !m.soft ? b.o ? 7.8 : Math.max(m.gv, 7) : Math.max(0, m.gv - (m.soft ? 4.5 : 11) * dt); m.gv = v; m.went = v * dt; m.gz += m.went; D = m.gz;
        if (v > 0.5) { p = running(strideBy(m, m.went, big), m.sv); p.neck[2] += 0.10; play1(m, "run", p, -0.35 + c * D, 0, b.z + e * D, 0.963, HOME, b.num, G1); } else play1(m, "wait", ready(play.t, b.num, 0, 0), -0.35 + c * D, 0, b.z + e * D, 0.963, HOME, b.num, G1);
      } else if (left > 0.34 && m.z0 === undefined) { D = -(2.05 + (left - 0.34) * 7.8); m.went = Math.max(0, D - m.gz); m.gz = D; m.gv = 7.8; play1(m, "run", running(strideBy(m, m.went, big), m.sv), -0.35 + c * D, 0, b.z + e * D, 0.963, HOME, b.num, G1); }
      else {                                               // not pressed yet: his leg stays back, and goes through the moment it is
        u = b.hit || !f.last ? -left : Math.min(-left, -0.10); m.u1 = m.u1 === undefined ? -0.34 : Math.min(u, m.u1 + 3 * dt); D = into(m, 0, Math.max(-0.34, Math.min(-left, 0))); v = 0.963 * (1 - step2(-0.34, -0.12, -left)); G1.feet = 3;
        play1(m, "swing", m.u1 < 0 ? kicking(1 + m.u1 / 0.34) : follow(m.u1), -0.35 + c * D, 0, b.z + e * D, v, HOME, b.num, G1);
      }
      return m;
    }
    function tackler(g, i, o, f) {
      var m = manOf(g), n = Math.floor(g.look * 32), S = big * gearOf(n).tall, s = g.x < 0 ? 1 : -1, has = f.grip && f.grip.o === o, p, k, x, y, z, t = g.t || 0, v = f.grip ? f.grip.v || 10 : 10, reach = 2.7 / Math.max(8, v), hold = 0.17, who = WHO.get(o), W = who && who[0], c, d;
      if (m.fall) { m.fall.step(play.dt); m.fall.draw(STAR, n); return [m.fall.at[0], m.fall.at[2]]; }
      if (!g.t) { k = has ? clamp(1.4 - Math.abs(g.z - f.z) / 14, 0, 1) : 0; k = m.low = (m.low || 0) + clamp(k - (m.low || 0), -6 * play.dt, 6 * play.dt); p = between(idling(play.t * (1 + 0.1 * i) + g.look * 9, (n + i) % 3), ready(play.t, g.look * 9, 0.10 + 0.5 * k, 0.25 + 0.4 * k), step2(0, 0.6, k)); play1(m, "wait", p, g.x, 0, g.z, Math.PI - s * 0.35 * k, STAR, n, { bulk: 0.7 }); return [g.x, g.z]; }
      // he drives off one leg, low, arms out at the runner's waist; gets hold of him for a moment; and is thrown off
      if (m.t0 === undefined) { m.t0 = t; m.x0 = g.x; m.z0 = g.z; } k = clamp(t / reach, 0, 1); var e = k * k * (3 - 2 * k), xr = W && W.x !== undefined ? W.x : -0.36, zr = (W && W.z1 !== undefined ? W.z1 : o.z), x1 = xr - s * 0.98, z1 = zr - 0.02; x = lerp(m.x0, x1, e); z = t < reach ? lerp(m.z0, z1 + 0.2, e * k) : z1 + 0.2 * (1 - (t - reach) / hold); y = 0.08 * Math.sin(Math.PI * Math.min(1, k)) - 0.10 * e; c = lerp(Math.PI - s * 0.35, Math.PI - s * 1.02, e);
      p = lunging(k, t < reach ? 0 : clamp((t - reach) / 0.05, 0, 1)); d = step2(0.62, 1, k);
      if (d > 0) [[xr + s * 0.02, 1.20, zr + 0.30], [xr + s * 0.26, 1.42, zr - 0.24]].forEach(function (q, j) { j = s > 0 ? j : 1 - j; var h = inOwn(c, S, q[0] - x, 0, q[2] - z); p.hand[j] = mix3([0, 0, 0], p.hand[j], 1 - d, [h[0], (q[1] - y) / S, h[1]], d, p.neck, 0); p.pole[j] = [j ? 0.7 : -0.7, 0.35, -0.2]; });      // one hand to the front of his hip, the other round behind him
      play1(m, "dive", p, x, y, z, c, STAR, n, { bulk: 0.7, w: 30, spin: 20, eyes: 0 });
      if (t > reach && W && !m.hit1) { m.hit1 = true; W.jolt = 1; W.side = s; } if (t > reach + hold) { m.fall = Fall(m, [-s * 1.6, 0.9, Math.min(6, v * 0.55)], -0.9); } return [x, z];
    }
    // a place in the field's own yards, x to the side and z up the field from him, as a man sees it who faces yaw: [to his right, ahead], in his own yards
    function inOwn(yaw, S, x, y, z) { var c = Math.cos(yaw), n = Math.sin(yaw); return [(x * c - z * n) / S, (x * n + z * c) / S]; }
    function lunging(k, on) {                              // off one leg: back leg straight behind him, front knee through, arms out level, head up and to one side; on: his arms close round the runner
      var a = step2(0, 0.55, k), h = lerp(0.88, 0.97, a), la = lerp(0.55, 0.98, a), ny = h + 0.578 * Math.cos(la), nz = -0.1 + 0.15 * a + 0.578 * Math.sin(la);
      return { hip: [0, h, -0.10 + 0.15 * a], neck: [0, ny, nz], hinge: 0.55, foot: [[-0.17, lerp(0.08, 0.30, a), lerp(0.10, 0.34, a)], [0.18, lerp(0.10, 0.36, a), lerp(-0.22, -0.72, a)]], pitch: [0.5 * a, lerp(0.4, 1.3, a)], point: [0.4 * a, 0.7 * a], hand: [[lerp(-0.34, -0.26, a) + 0.20 * on, ny - lerp(0.30, 0.10, a), nz + lerp(0.30, 0.50, a) - 0.05 * on], [lerp(0.34, 0.27, a) - 0.18 * on, ny - lerp(0.30, 0.20, a), nz + lerp(0.30, 0.48, a) - 0.04 * on]],
        grip: [lerp(0.1, 0.5, on), lerp(0.1, 0.5, on)], palm: [[0.95, -0.1, 0.3 - 0.9 * on], [-0.95, -0.1, 0.3 - 0.9 * on]], pole: [[-0.9, 0.1, 0.1], [0.9, 0.1, 0.1]], turn: 0.25 * a, hipTurn: -0.1 * a, look: [0.25, 0.75] };
    }
    // ---------- a man knocked off his feet: nine weights tied together (his hips, his shoulders, his head, his hands, his feet), and just enough muscle to fold up round the hit, throw his arms out,
    // roll, and come to rest as a man does. m: how he was drawn last; v: how fast he goes; w: how fast he goes over, his head the way he is thrown
    var TIES = [[0, 1, 0.24], [2, 3, 0.40], [0, 2, 0.584], [1, 3, 0.584], [0, 3, 0.660], [1, 2, 0.660], [4, 2, 0.328], [4, 3, 0.328]], GO = [0.17, 0.17, 0.165, 0.165, 0.150, 0.045, 0.045, 0.075, 0.075];
    function Fall(m, v, w, T) {
      var S = m.S, a = m.v, c = Math.cos(m.yaw), n = Math.sin(m.yaw), P = [], Q = [], i, j, t = 0, down = -1, acc = 0, sd = hash(m.x * 3.1 + m.z * 1.7 + 0.3), F = { at: [m.x, 1, m.z], bulk: m.bulk, S: S }, h = 1 / 120, g = 11.5, ax;
      function wd(x, y, z) { return [m.x + (x * c + z * n) * S, m.y + y * S, m.z + (z * c - x * n) * S]; }
      var hy = a[39] || 0, sy = a[38] || 0, hc = Math.cos(hy) * 0.12, hs = Math.sin(hy) * 0.12, sc = Math.cos(sy) * 0.20, ss = Math.sin(sy) * 0.20, up = unit([a[3] - a[0], a[4] - a[1], a[5] - a[2]]);
      P.push(wd(a[0] - hc, a[1], a[2] - hs), wd(a[0] + hc, a[1], a[2] + hs), wd(a[3] - sc, a[4], a[5] - ss), wd(a[3] + sc, a[4], a[5] + ss), wd(a[3] + up[0] * 0.26, a[4] + up[1] * 0.26, a[5] + up[2] * 0.26), wd(a[6], a[7], a[8]), wd(a[9], a[10], a[11]), wd(a[12], a[13], a[14]), wd(a[15], a[16], a[17]));
      // the hit takes his middle first; head, arms and feet are left behind for a moment and then come after. He goes over the way he is thrown, turning a little as he does
      var share = [1.10, 1.10, 1.06, 1.06, 0.84, 0.60, 0.60, 0.74, 0.74], sum = 1.016, vh = Math.hypot(v[0], v[2]) || 1, vx = v[0] / vh, vz = v[2] / vh, C = [(P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2, (P[0][2] + P[1][2]) / 2], yw = (sd - 0.5) * 3.2, roll1 = (hash(sd * 91.7) - 0.5) * 11, lean0 = Math.atan2((up[0] * c + up[2] * n) * vx + (up[2] * c - up[0] * n) * vz, up[1]), away = n * vx + c * vz < 0; if (Math.abs(roll1) < 2.2) roll1 = 0;
      if (T) w = Math.max(0.6, 1.25 + 0.4 * sd - lean0) / T;
      for (i = 0; i < 9; i++) { var sp = share[i] / sum, rx = P[i][0] - C[0], ry = P[i][1] - C[1], rz = P[i][2] - C[2], q = w * ry; Q.push([P[i][0] - (v[0] * sp + q * vx + yw * rz) * h, P[i][1] - (v[1] * (i > 6 ? 1.2 : 1) - w * (rx * vx + rz * vz)) * h, P[i][2] - (v[2] * sp + q * vz - yw * rx) * h]); }
      function axes() { var H = [(P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2, (P[0][2] + P[1][2]) / 2], N = [(P[2][0] + P[3][0]) / 2, (P[2][1] + P[3][1]) / 2, (P[2][2] + P[3][2]) / 2], U = dir(H, N), X = [P[1][0] - P[0][0] + P[3][0] - P[2][0], P[1][1] - P[0][1] + P[3][1] - P[2][1], P[1][2] - P[0][2] + P[3][2] - P[2][2]], k = dot3(X, U), R; R = unit([X[0] - U[0] * k, X[1] - U[1] * k, X[2] - U[2] * k]); return { H: H, N: N, U: U, R: R, F: cross(R, U) }; }
      // where he wants his hands and feet, seen from his own hips: folded round the hit; thrown open; and at rest, on his back or on his front
      var FOLD = [[-0.26, 0.34, 0.52], [0.28, 0.40, 0.50], [-0.15, -0.60, 0.50], [0.17, -0.66, 0.40]], OPEN = [[-0.52, 0.62, 0.20], [0.50, 0.48, 0.30], [-0.22, -0.78, 0.26], [0.24, -0.70, -0.12]], BACK1 = [[-0.50, 0.30, -0.06], [0.06, 0.34, 0.20], [-0.20, -0.88, -0.05], [0.17, -0.50, -0.02]], FRONT = [[-0.36, 0.70, 0.08], [0.42, 0.42, 0.10], [-0.16, -0.90, 0.02], [0.24, -0.78, 0.05]], SIDE = sd > 0.5;
      if (SIDE) { BACK1 = BACK1.map(function (q, k) { q = BACK1[k ^ 1]; return [-q[0], q[1], q[2]]; }); }
      function pull(i, at, k) { var e = i > 6 && ax.S || ax, d = [0, 1, 2].map(function (q) { return ax.H[q] + (e.R[q] * at[0] + e.U[q] * at[1] + e.F[q] * at[2]) * S - P[i][q]; }); k *= h * h; for (j = 0; j < 3; j++) P[i][j] += d[j] * k; }
      function tie(i, j, lo, hi, wi) { var d = [P[j][0] - P[i][0], P[j][1] - P[i][1], P[j][2] - P[i][2]], l = Math.sqrt(dot3(d, d)) || 1e-4, q = clamp(l, lo * S, hi * S); if (q === l) return; q = (l - q) / l; for (var k = 0; k < 3; k++) { P[i][k] += d[k] * q * (1 - wi); P[j][k] -= d[k] * q * wi; } }
      function one() {
        var i, k, p, q, x, dmp, lay, U, e, on = false; t += h; ax = axes(); U = ax.U;
        for (i = 0; i < 9; i++) { p = P[i]; q = Q[i]; dmp = down >= 0 ? 0.985 : 0.9995; for (k = 0; k < 3; k++) { x = p[k]; p[k] = x + (x - q[k]) * dmp - (k === 1 ? g * h * h : 0); q[k] = x; } }
        if (T && down < 0) {                                  // however he stood, by the time he lands his back is to the grass; and till then his legs come after him, in front of his hips, not under them
          x = Math.atan2(U[0] * vx + U[2] * vz, U[1]); q = clamp(lean0 + (1.30 + 0.12 * sd - lean0) * (1 - Math.pow(1 - clamp(t / T, 0, 1), 1.5)) - x, -0.7, 0.7) * 0.075; e = [Math.cos(x) * vx, -Math.sin(x), Math.cos(x) * vz];
          for (i = 0; i < 5; i++) for (k = 0; k < 3; k++) { p = e[k] * q * S * (i < 2 ? -0.20 : i < 4 ? 0.40 : 0.62); P[i][k] += p; Q[i][k] += p; }
          if (away && x < 0.15) { p = unit([ax.R[0], 0, ax.R[2]]); ax.S = { R: p, U: [0, 1, 0], F: cross(p, [0, 1, 0]) }; }
        }
        lay = down < 0 ? 0 : clamp((t - down) / 0.45, 0, 1); e = down < 0 ? 1 - step2(0.10, 0.30, t) : 0; var F1 = ax.F[1] > 0 ? BACK1 : FRONT;
        for (i = 0; i < 4; i++) { q = lay ? F1[i] : [0, 1, 2].map(function (z) { return lerp(OPEN[i][z], FOLD[i][z], e); }); pull(5 + i, q, (lay ? 30 + 60 * lay : lerp(45, 130, e)) * (i > 1 && down < 0 && P[5 + i][1] < 0.095 * S ? 0.06 : 1)); }      // heels that still touch the grass dig in: he goes over them, they are not towed along under him
        if (lay >= 1 && t - down > 1.1 && ax.F[1] > 0.3) { x = step2(1.1, 2.0, t - down); [2, 3, 4].forEach(function (i, z) { var hi1 = (z > 1 ? 0.60 : (z === 1) === SIDE ? 0.30 : 0.46) * S * x; if (P[i][1] < hi1) { P[i][1] += (hi1 - P[i][1]) * 0.05; } }); }      // after a while he pushes himself up on an elbow
        for (k = 0; k < 5; k++) {
          TIES.forEach(function (T) { tie(T[0], T[1], T[2], T[2], 0.5); });
          tie(4, 0, 0.62, 2, 0.4); tie(4, 1, 0.62, 2, 0.4); tie(2, 5, 0.22, 0.60, 0.88); tie(3, 6, 0.22, 0.60, 0.88); tie(0, 7, 0.34, 0.92, 0.72); tie(1, 8, 0.34, 0.92, 0.72); tie(7, 8, 0.20, 2, 0.5); tie(2, 7, 0.62, 3, 0.6); tie(3, 8, 0.62, 3, 0.6); tie(5, 1, 0.24, 3, 0.1); tie(6, 0, 0.24, 3, 0.1);
          for (i = 0; i < 9; i++) if (P[i][1] < GO[i] * S) { P[i][1] = GO[i] * S; if (i < 5) on = true; if (k === 4) { q = i < 5 ? 0.055 : i > 6 && down < 0 ? 0.24 : 0.075; Q[i][0] += (P[i][0] - Q[i][0]) * q; Q[i][2] += (P[i][2] - Q[i][2]) * q; Q[i][1] = P[i][1] + (P[i][1] - Q[i][1]) * -0.10; } }
        }
        if (on && down < 0) { down = t; for (i = 0; i < 9; i++) { var e1 = [P[i][0] - ax.H[0], P[i][1] - ax.H[1], P[i][2] - ax.H[2]], tn = cross(ax.U, e1); for (k = 0; k < 3; k++) Q[i][k] += (k === 1 ? 0 : (P[i][k] - Q[i][k]) * 0.30) - tn[k] * roll1 * h; } }
        // knees and elbows do not bend the wrong way
        ax = axes(); [7, 8, 5, 6].forEach(function (i, z) { var d = dot3([P[i][0] - ax.H[0], P[i][1] - ax.H[1], P[i][2] - ax.H[2]], ax.F) / S, lo = z < 2 ? -0.34 : -0.30; if (d < lo) { d = (lo - d) * S * 0.2; for (k = 0; k < 3; k++) P[i][k] += ax.F[k] * d; } });
      }
      F.step = function (dt) {
        var k = 0, i, x, z; acc = Math.min(acc + dt, 0.06); while (acc >= h && k++ < 8) { acc -= h; one(); } ax = axes();
        F.at = ax.H; F.down = down < 0 ? 0 : t - down;
      };
      F.draw = function (kit, num) {
        var A1 = ax || (ax = axes()), own = function (p) { var d = [p[0] - A1.H[0], p[1] - A1.H[1], p[2] - A1.H[2]]; return [dot3(d, A1.R) / S, dot3(d, A1.U) / S, dot3(d, A1.F) / S]; }, q = P.map(own), hx = [q[1][0] - q[0][0], q[1][2] - q[0][2]], sx = [q[3][0] - q[2][0], q[3][2] - q[2][2]], nk = own(A1.N), lie = clamp((t - Math.max(0, down)) * 2, 0, 1) * (down < 0 ? 0 : 1);
        person(A1.H[0], A1.H[1], A1.H[2], 1, kit, { axes: [A1.R, A1.U, A1.F], hip: [0, 0, 0], neck: nk, hinge: 0.8, hand: [q[5], q[6]], foot: [q[7], q[8]], pitch: [0, 0], point: [1, 1], ankle: 0.55, hipTurn: Math.atan2(hx[1], hx[0]), turn: Math.atan2(sx[1], sx[0]), crown: dir(nk, q[4]), look: [lerp(0, SIDE ? 0.55 : -0.55, lie), -0.05], grip: [0.35, 0.35], pole: [[-0.9, -0.5, 0.15], [0.9, -0.5, 0.15]], tall: S / big, bulk: F.bulk }, num);
      };
      F.step(0); return F;
    }
    // the men the ball has flattened: each goes down from the pose he was in
    function floored(b) {
      var m = manOf(b), n = Math.floor(b.look * 32), l; if (!m.fall) { l = LAST[n]; if (!l || !l.v || Math.abs(l.z - b.z) > 9) { l = { v: flatPose(ready(play.t, b.look * 9, 0.2, 0.5)), x: b.x, y: 0, z: b.z, yaw: Math.PI, S: big * gearOf(n).tall, bulk: 0.7 }; }
        // three men in a row do not land in a heap: the first goes down near where he stood, the last is carried furthest
        var T = 0.44 + 0.12 * hash(b.look * 9.7 + b.vy), vf = Math.min(0.34, (b.x > 0.4 ? 2.9 : b.x < -0.4 ? 6.2 : 4.7) / Math.max(1, Math.hypot(b.vx, b.vz))); m.fall = Fall(l, [b.vx * vf, clamp((0.24 - (l.y || 0) - l.v[1] * l.S + 5.75 * T * T) / T, -1.2, 2.1), b.vz * vf], 0, T); }
      m.fall.step(play.dt); m.fall.draw(STAR, n); return m.fall.at;
    }
    // the people along the sidelines are pictures of these same players, taken once
    var folkF, FOLK = 8;
    // How many of the crowd are on their feet. A cheer builds over half a second and they sit down again in their own time; it never jumps, however often something happens
    var mood = 0, whose = 0, moodT = 0, roseT = -9, watched = [0, 0, 0];
    function stirs(t, cheer) { var d = clamp(t - moodT, 0, 0.1), want = cheer > 0.02 ? 0.85 * Math.min(1, cheer * 2.2) : 0; moodT = t; if (mood <= 0 && want > 0) { whose = (whose + 0.381966) % 1; roseT = t; } mood = want > mood ? Math.min(want, mood + d * 1.5) : Math.max(want, mood - d * 0.55); }
    // Everybody in the stands (SEAT_V): for each deck the sections that are in the picture, fifteen yards to a section
    function tiers(L, END, t, cheer) {
      var p = P.seat, m = L.uVP, u; stirs(t, cheer); gl.useProgram(p.p); for (u in L) set(p, u, L[u]); set(p, "uMood", [mood, whose, cheer]); set(p, "uZ", oz); set(p, "uEnd", END); bindTex(p, "uFans", T.seats, 3);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.bindVertexArray(empty);
      set(p, "uSince", t - roseT); set(p, "uWatch", watched); bindTex(p, "uFull", T.fans, 4);
      function seen(x0, x1, y0, y1, z0, z1) { var out = [0, 0, 0, 0, 0]; for (var i = 0; i < 8; i++) { var x = i & 1 ? x1 : x0, y = i & 2 ? y1 : y0, z = i & 4 ? z1 : z0, a = m[0] * x + m[4] * y + m[8] * z + m[12], b = m[1] * x + m[5] * y + m[9] * z + m[13], w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (a < -w) out[0]++; if (a > w) out[1]++; if (b < -w) out[2]++; if (b > w) out[3]++; if (w < 0.3) out[4]++; } return out.indexOf(8) < 0; }
      [[31, 53, 1.3, 18, 27], [50, 74, 19, 40, 31]].forEach(function (d, hi) { [-1, 1].forEach(function (i) {
        if (i > 0 && L.uCam[0] > 29) return; var lo = Math.floor((i < 0 ? oz - 110 : -END - 7) / 15), top = Math.ceil((i < 0 ? END : 110 - oz - 7) / 15), a = 1e9, b = -1e9, k, z; if (i < 0) lo = Math.max(lo, Math.floor((oz - 110) / 15)); if (top - lo > 60) { if (i < 0) top = lo + 60; else lo = top - 60; }
        for (k = lo; k < top; k++) { z = i < 0 ? k * 15 - oz : -k * 15 - 22 - oz; if (z > -112 && z < 300 && seen(i * d[0], i * d[1], d[2], d[3], z, z + 15)) { a = Math.min(a, k * 15); b = Math.max(b, k * 15 + 15); } }
        if (i < 0) b = Math.min(b, END); else a = Math.max(a, -END - 7); a = Math.floor(a / PITCH); b = Math.ceil(b / PITCH); if (b <= a) return; set(p, "uBlock", [i, hi, a, b - a]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, (b - a) * d[4]);
      }); });
      gl.disable(gl.BLEND); gl.depthMask(true);
    }
    // The people have been built (town-people.js): take a picture of each, and the stands are filled with those. rows: [the line it starts on, lines, which row of them, how wide a cell is, where it starts, how high, how many across]
    function snap(m, w, h, rows, kind) {
      var t = gl.createTexture(), deep = gl.createTexture(), f0 = gl.createFramebuffer(), f = gl.createFramebuffer(), f2, c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), ms = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
      function shoot(p) { gl.useProgram(p.p); gl.bindVertexArray(m.vao); bindTex(p, "uDeep", deep, 0); rows.forEach(function (r) { gl.viewport(0, r[0], w, r[1]); set(p, "uRow", [r[2], r[1] / r[5], kind || 0]); set(p, "uBox", [r[3], r[4], r[5]]); set(p, "uWide", r[6] || 16); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, 1); }); }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, deep); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); });
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, deep, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.clear(gl.DEPTH_BUFFER_BIT); shoot(P.deep);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
      gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); shoot(P.snap); gl.bindVertexArray(null);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); f2 = fbo(t); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f2); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); }); gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 5);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); [f0, f, f2].forEach(function (q) { gl.deleteFramebuffer(q); }); gl.deleteTexture(deep); gl.deleteRenderbuffer(c); gl.deleteRenderbuffer(d); return t;
    }
    // Whatever has arrived since: the stands first, then the people behind the windows (and in the suites and the ways in), then those at the fence, a sheet at a time
    function crowded() {
      var old, f; if (!(folkF & 1) && street.has("crowd")) { folkF |= 1; old = T.seats; T.seats = snap(street.get("crowd"), 2048, 1024, [0, 1, 2, 3, 4, 5, 6, 7].map(function (r) { return r < 6 ? [r * 116, 116, r, 2.2, r < 4 ? 1.95 : 3.3, 3.0, 24] : [696 + (r - 6) * 164, 164, r, 2.9, 3.3, 4.35, 18]; })); gl.deleteTexture(old); }
      else if (!(folkF & 2) && street.has("indoors")) { folkF |= 2; gl.deleteTexture(T.fans); gl.deleteTexture(T.pats); T.fans = T.pats = snap(street.get("indoors"), 2048, 640, [[0, 320, 0, 2.74, -0.02, 6.13], [320, 320, 1, 2.74, -0.02, 6.13]], 1); }
      else if (!(folkF & 4) && street.has("neighbors")) { folkF |= 4; old = snap(street.get("neighbors"), 2048, 512, [[0, 256, 0, 3.65, -0.1, 7.3], [256, 256, 1, 4.1, -0.1, 8.2]], 2); f = fbo(old); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.folk); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 2048, 0, 0, 0, 2048, 256); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 1280, 0, 1280, 256, 768, 256); gl.generateMipmap(gl.TEXTURE_2D); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(old); }
      street.shot = folkF;                                 // route.js need not ask for those again
    }
    var STAFF = { slim: 1, bare: 1, shirt: [0.022, 0.022, 0.026], num: [0.60, 0.36, 0.04], pants: [0.30, 0.25, 0.17], sock: [0.02, 0.02, 0.02], hat: [0.022, 0.022, 0.026], stripe: [0, 0, 0], cage: [0, 0, 0], glove: [0.42, 0.26, 0.18] };
    function standing(k, hands, el) { var a = Math.sin(k * 2.7), p = { hip: [a * 0.03, 0.925, -0.02], neck: [a * 0.05, 1.49, 0.03 + 0.03 * Math.sin(k * 1.9)], foot: [[-0.16, 0.08, 0.05 * a], [0.16, 0.08, -0.05 * a]], hand: hands, elbow: el || [0.8, -0.5, -0.5], turn: a * 0.12, look: [Math.sin(k * 4.1) * 0.35, 0.05 * Math.sin(k * 3.3)] }; p.yaw = Math.PI + Math.sin(k * 1.37) * 0.45; return p; }
    var HANDS = [                                          // what people do with their hands: ten quiet things, then six when something happens
      [[[-0.25, 0.94, 0.10], [0.25, 0.94, 0.08]]], [[[-0.05, 1.32, 0.36], [0.05, 1.34, 0.37]]], [[[0.13, 1.20, 0.26], [-0.13, 1.25, 0.29]], [1, -0.6, 0.1]], [[[-0.07, 1.62, 0.36], [0.07, 1.62, 0.36]], [0.8, -0.8, 0.1]], [[[-0.24, 1.02, 0.16], [0.06, 1.50, 0.30]]],
      [[[-0.27, 1.04, -0.06], [0.27, 1.04, -0.06]], [1, 0, -0.6]], [[[-0.10, 1.16, 0.34], [0.12, 1.12, 0.34]]], [[[-0.23, 0.98, 0.14], [0.16, 1.56, 0.22]], [0.8, -0.7, 0]], [[[-0.14, 1.72, 0.12], [0.14, 1.72, 0.12]], [1, 0, 0]], [[[-0.03, 1.46, 0.30], [0.03, 1.44, 0.32]], [0.9, -0.6, 0]],
      [[[-0.36, 2.04, 0.08], [0.36, 2.04, 0.08]], [1, 0, -0.2]], [[[-0.25, 1.05, 0.10], [0.26, 2.08, 0.10]], [1, 0, -0.2]], [[[-0.10, 1.98, 0.16], [0.10, 1.98, 0.16]], [1, 0, 0]], [[[-0.33, 1.74, 0.22], [0.33, 1.74, 0.22]], [0.8, -0.6, 0]], [[[-0.30, 2.02, 0.06], [0.12, 1.50, 0.30]], [1, -0.2, 0]], [[[-0.22, 2.06, 0.12], [0.30, 1.96, 0.10]], [1, 0, 0]]
    ];
    function bake(w, h, half, high, y, light, how, strips) {      // a strip of people into a picture, with smooth edges
      var t = gl.createTexture(), f = gl.createFramebuffer(), f2, c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), ms = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
      gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      (strips || [[0, h, half, high, y, how]]).forEach(function (q) { gl.viewport(0, q[0], w, q[1]); light.uVP = mul(ortho(q[2], q[3], 0.1, 40), look([0, q[4], -20], [-1, 0, 0], [0, 1, 0], [0, 0, 1])); q[5](light); });      // strips: rows of their own, each clipped to its place, so nobody's boots hang into the row below
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); f2 = fbo(t);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f2); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 5); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteFramebuffer(f2); gl.deleteRenderbuffer(c); gl.deleteRenderbuffer(d); return t;
    }
    // the square of snow (DRIFT1_F and DRIFT_F), worked out on the card once
    function drifts() {
      var S = opts.small ? 512 : 1024, a = tex(S, S, gl.RGBA, gl.UNSIGNED_BYTE, gl.RGBA8, gl.NEAREST), b = tex(S, S, gl.RGBA, gl.UNSIGNED_BYTE, gl.RGBA8, gl.LINEAR), f1 = fbo(a), f2 = fbo(b), p1 = P.drift1 || prog(SKY_V, DRIFT1_F), p2 = P.drift2 || prog(SKY_V, DRIFT_F);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.viewport(0, 0, S, S); gl.bindVertexArray(empty); gl.bindFramebuffer(gl.FRAMEBUFFER, f1); gl.useProgram(p1.p); set(p1, "uS", S); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f2); gl.useProgram(p2.p); set(p2, "uS", S); set(p2, "uKey", unit([0.46, 0.80, -0.34])); bindTex(p2, "uC", a, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null);
      gl.bindTexture(gl.TEXTURE_2D, b); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      gl.deleteFramebuffer(f1); gl.deleteFramebuffer(f2); gl.deleteTexture(a); gl.deleteProgram(p1.p); gl.deleteProgram(p2.p); P.drift1 = P.drift2 = null; T.drift = b;
    }
    function folk() {
      var i, k, L = { uKey: unit([-0.4, 0.8, -0.5]), uKeyC: [1.15, 1.10, 1.02], uFillC: [0.45, 0.47, 0.52], uRimC: [0.6, 0.65, 0.75], uSkyA: [0.12, 0.13, 0.16], uGndA: [0.05, 0.08, 0.03], uFog: [0, 0, 0], uCam: [0, 1.4, -20], uFogD: 0, uT: 0, uRain: 0, uSnow: 0, uBlack: 0, uHot: 0, uShOn: 0, uPt: [0, 0, 0, 0], uPtC: [0, 0, 0] };
      oz = 0; clear(); big = 1;                            // the stands: 32 people, sixteen across, the quiet ones first
      for (i = 0; i < 32; i++) { k = i < 20 ? HANDS[i % 10] : HANDS[10 + (i - 20) % 6]; person((i % 16 - 7.5) * 0.85, i < 16 ? 0 : 1.7, 0, 1, STAFF, standing(i + 1, k[0].map(function (q) { return q.slice(); }), k[1]), i * 7 + 3); }
      T.fans = bake(2048, 512, 6.8, 1.7, 0.55 + 1.7, L, function (u) { lineUp(99); gl.enable(gl.SCISSOR_TEST); [0, 1].forEach(function (r) { var m = men.lod[0]; m.count = 16; for (i = 0; i < 16; i++) m.rows[i] = r * 16 + i; gl.scissor(0, r * 256, 2048, 256); drawMen(P.fan, u); }); gl.disable(gl.SCISSOR_TEST); });      // a row at a time, or the boots of the upper one hang over the heads of the lower
      clear(); big = 1;                                    // and the people in the bars and shops, for the windows in town: standing, sitting at a table, on a stool, talking
      var AT = [[[-0.24, 0.96, 0.08], [0.10, 1.30, 0.30]], [[-0.26, 0.98, 0.02], [0.26, 0.98, 0.02]], [[0.13, 1.20, 0.26], [-0.13, 1.25, 0.29]], [[-0.30, 1.18, 0.34], [0.20, 1.06, 0.24]], [[-0.05, 1.30, 0.30], [0.05, 1.32, 0.31]], [[-0.25, 0.96, 0.06], [0.05, 1.56, 0.22]], [[-0.22, 1.16, 0.42], [0.26, 1.16, 0.42]], [[-0.27, 1.04, -0.06], [0.16, 1.28, 0.32]]],
        TURNED = [0, 0.5, -0.6, 1.2, -1.3, 3.1, 2.6, -0.2, 0.9, -1.0, 3.6, 0.2, -0.4, 1.57, -1.57, 2.9, 0.3, 1.45, -1.45, -0.3, 1.2, 2.2, 3.14, 2.8, 3.4, 3.14, 0.7, -0.8, 1.9, -2.0, 0.1, 2.4];
      for (i = 0; i < 32; i++) {
        var sat = i > 15 && i < 22, stool = i > 21 && i < 26, pp; k = AT[(i * 3 + (i >> 3)) % 8].map(function (q) { return q.slice(); }); if (sat) k = [[-0.14, 0.86, 0.40], [0.16, i & 1 ? 1.12 : 0.86, i & 1 ? 0.26 : 0.40]]; if (stool) k = [[-0.24, 1.14, 0.42], [0.24, 1.14, 0.42]];
        pp = standing(i * 1.9 + 3, k, i % 8 === 1 ? [1, 0, -0.6] : [0.9, -0.6, -0.1]); pp.yaw = Math.PI + TURNED[i]; if (sat) { pp.hip = [0, 0.52, -0.05]; pp.neck = [0, 1.07, 0.06]; pp.foot = [[-0.13, 0.08, 0.40], [0.15, 0.08, 0.34]]; } if (stool) { pp.hip = [0, 0.86, -0.02]; pp.neck = [0, 1.40, 0.13]; pp.foot = [[-0.14, 0.36, 0.26], [0.14, 0.36, 0.26]]; }
        person((i % 16 - 7.5) * 0.85, i < 16 ? 0 : 1.9, 0, 1, STAFF, pp, i * 11 + 5);
      }
      T.pats = bake(2048, 640, 6.8, 1.9, 1.9, L, function (u) { lineUp(99); drawMen(P.fan, u); });
      // the stands: six rows of twenty-four from the waist up, then two rows with their arms in the air. This is the crowd until the real one has been built (crowded())
      var CALM = [0, 1, 2, 5, 6, 0, 5, 1, 2, 6, 5, 0, 4, 1, 5, 2], sheet0 = [0, 1, 2, 3, 4, 5, 6, 7].map(function (r) { var up = r > 5, w = up ? 0.948 : 0.719, wide = up ? 18 : 24; return [up ? 696 + (r - 6) * 164 : r * 116, up ? 164 : 116, w * wide / 2, up ? 0.711 : 0.490, up ? 1.790 : 1.569, function (u) { clear(); big = 1; for (var j = 0; j < wide; j++) { var n = r * 16 + j, q = up ? HANDS[10 + (n * 5) % 6] : HANDS[CALM[(n * 7 + r * 3) % 16]]; person((wide / 2 - 0.5 - j) * w, 0, 0, 1, STAFF, standing(n * 1.3 + 1, q[0].map(function (g) { return g.slice(); }), q[1]), n * 7 + 3); } lineUp(99); drawMen(P.fan, u); }]; });
      folkF = 0; T.seats = bake(2048, 1024, 1, 1, 1, L, null, sheet0);
      clear(); big = 1.32;                                 // the sideline: ten of the home team. The coaches, the cameras and whoever has come down to the fence are taken from the models of the town (crowded())
      for (i = 0; i < 10; i++) {
        k = HANDS[[0, 2, 5, 1, 4, 11, 0, 5, 10, 6, 2, 4, 5, 3, 3, 9][i]]; var kit = i < 10 ? HOME : STAFF, p = standing(i * 1.7 + 2, k[0].map(function (q) { return q.slice(); }), k[1]);
        if (i === 6 || i === 13) { p.hip[1] = 0.62; p.neck[1] = 1.17; p.hand.forEach(function (q) { q[1] -= 0.32; }); p.foot[0][2] = 0.18; p.foot[1][2] = -0.30; } if (i === 3) p.yaw += Math.PI; person((15.5 - i) * 1.55, 0, 0, 1, kit, p, i * 5 + 1);
      }
      T.folk = bake(4096, 256, 24.8, 1.55, 1.55, L, function (u) { lineUp(99); drawMen(P.men, u); }); clear();
    }
    // The team on its sideline. Sixteen men, and each is himself: his number, his skin, his build, his helmet on, or off and in his hand. Each is drawn eight times into one picture:
    // two ways he stands, both with his head to the left, ahead and to the right, and twice when something happens. The last two sit, on the benches. Drawn once, at the start.
    var ARMS = {                                           // where the hands are, and which way the elbows go, his left first
      hips: [[[-0.222, 1.118, 0.050], [0.240, 1.112, 0.034]], [[-1, -0.1, -0.35], [1, -0.1, -0.35]], [0.6, 0.6]], hang: [[[-0.262, 0.930, 0.060], [0.270, 0.925, 0.085]], [[-0.5, 0, -1], [0.5, 0, -1]], [0.45, 0.45]], fold: [[[0.120, 1.285, 0.245], [-0.125, 1.335, 0.275]], [[-0.8, -0.8, 0.15], [0.8, -0.8, 0.15]], [0.3, 0.3]],
      collar: [[[-0.085, 1.475, 0.215], [0.088, 1.470, 0.218]], [[-1, -0.55, 0.1], [1, -0.55, 0.1]], [0.75, 0.75]], onehip: [[[-0.222, 1.118, 0.050], [0.272, 0.930, 0.070]], [[-1, -0.1, -0.35], [0.5, 0, -1]], [0.6, 0.45]], mouth: [[[-0.262, 0.935, 0.075], [0.052, 1.655, 0.225]], [[-0.5, 0, -1], [0.85, -0.75, 0.1]], [0.45, 0.7]],
      chin: [[[0.115, 1.270, 0.245], [0.030, 1.640, 0.215]], [[-0.8, -0.8, 0.1], [0.55, -1, 0.1]], [0.4, 0.6]], point: [[[-0.222, 1.118, 0.050], [0.470, 1.560, 0.330]], [[-1, -0.1, -0.35], [0.5, -0.9, -0.3]], [0.6, 0.5]], clap: [[[-0.034, 1.350, 0.345], [0.030, 1.365, 0.350]], [[-0.8, -0.7, -0.1], [0.8, -0.7, -0.1]], [0.05, 0.05]], open: [[[-0.150, 1.330, 0.330], [0.165, 1.370, 0.325]], [[-0.8, -0.7, -0.2], [0.8, -0.7, -0.2]], [0.05, 0.05]],
      head: [[[-0.105, 2.000, 0.045], [0.110, 1.995, 0.040]], [[-1, 0.1, 0.1], [1, 0.1, 0.1]], [0.15, 0.15]], knees: [[[-0.175, 0.690, 0.225], [0.180, 0.690, 0.225]], [[-1, 0.1, -0.2], [1, 0.1, -0.2]], [0.35, 0.35]], hold: [[[-0.262, 0.935, 0.070], [0.300, 0.945, 0.075]], [[-0.5, 0, -1], [0.6, 0, -1]], [0.45, 0.95]], under: [[[-0.222, 1.118, 0.050], [0.262, 1.075, 0.215]], [[-1, -0.1, -0.35], [0.9, -0.2, -0.8]], [0.6, 0.6]],
      lap: [[[-0.120, 0.655, 0.330], [0.125, 0.655, 0.330]], [[-0.9, 0.1, -0.3], [0.9, 0.1, -0.3]], [0.4, 0.4]], clasp: [[[-0.030, 0.720, 0.430], [0.030, 0.735, 0.430]], [[-0.8, -0.4, 0], [0.8, -0.4, 0]], [0.5, 0.5]], knee: [[[-0.120, 0.740, 0.290], [0.245, 0.640, 0.080]], [[-0.9, 0, -0.3], [0.7, 0, -1]], [0.35, 0.6]],
      lens: [[[-0.075, 1.330, 0.300], [0.105, 1.375, 0.260]], [[-0.7, -1, 0], [0.8, -1, 0]], [0.6, 0.7]],
      up: [[[-0.300, 2.060, 0.080], [0.310, 2.080, 0.060]], [[-1, 0, -0.2], [1, 0, -0.2]], [0.85, 0.85]], fist: [[[-0.262, 1.080, 0.200], [0.240, 2.110, 0.090]], [[-0.8, -0.3, -0.7], [1, 0, -0.2]], [0.7, 1]], wide: [[[-0.420, 1.780, 0.160], [0.430, 1.800, 0.150]], [[-0.8, -0.8, 0], [0.8, -0.8, 0]], [0.1, 0.1]], over: [[[-0.045, 2.060, 0.110], [0.045, 2.065, 0.110]], [[-1, 0, 0.1], [1, 0, 0.1]], [0.05, 0.05]] },
      // his number (which of the 32), bare-headed, his body: stands, kneels, sits, leans; how far he is turned; his arms in each of the two pictures, where his weight is; where a helmet is; what he does when something happens
      MATES = [[0, 0, "stand", 0.05, "hips", "hips", 1, 0, "up", "clap"], [23, 1, "stand", -0.30, "fold", "fold", -1, 0, "clap", "wide"], [28, 1, "stand", 0.30, "hold", "hold", 1, 1, "fist", "up"], [2, 0, "stand", -0.45, "onehip", "point", -1, 0, "wide", "up"], [9, 1, "stand", 0.12, "collar", "collar", 1, 0, "over", "clap"], [16, 0, "kneel", 0.10, "knee", "knee", 0, 0, "fist", "up"], [13, 1, "stand", -0.10, "under", "under", -1, 2, "fist", "wide"],
        [4, 0, "stand", 0.55, "open", "clap", 1, 0, "up", "over"], [30, 1, "stand", -0.62, "mouth", "onehip", 1, 0, "up", "wide"], [21, 0, "lean", 0.0, "knees", "knees", 0, 0, "up", "fist"], [7, 1, "stand", 0.42, "head", "hips", -1, 0, "over", "up"], [15, 0, "stand", 2.75, "onehip", "hips", 1, 0, "up", "fist"], [18, 1, "stand", 0.0, "chin", "fold", 1, 0, "wide", "clap"], [26, 1, "stand", -0.20, "hold", "hold", -1, 1, "fist", "over"], [11, 0, "sit", 0.0, "lap", "clasp", 0, 0, "up", "clap"], [5, 1, "sit", 0.10, "clasp", "lap", 0, 3, "clap", "up"]];
    // the staff: a number to be told apart by, jacket, trousers, cap, then as above
    var CREW = [[3, [0.018, 0.018, 0.021], [0.26, 0.205, 0.125], [0.016, 0.016, 0.018], "stand", -0.10, "fold", "chin", 1], [10, [0.40, 0.235, 0.030], [0.020, 0.020, 0.024], [0.40, 0.235, 0.03], "stand", 0.30, "onehip", "point", -1], [5, [0.40, 0.40, 0.41], [0.022, 0.022, 0.026], [0.05, 0.03, 0.018], "stand", -0.35, "hips", "hang", 1], [25, [0.060, 0.066, 0.076], [0.040, 0.046, 0.060], [0.018, 0.018, 0.020], "kneel", 0.05, "lens", "lens", 0], [14, [0.115, 0.118, 0.125], [0.022, 0.022, 0.026], [0.09, 0.055, 0.03], "stand", 0.15, "hang", "fold", -1]];
    function mateAt(q, k, w) {                             // one of them. k: 0 or 1 how he stands, 2 or 3 when something happens; w: where he looks, how far to the right as we see him
      var jump = k > 1, A2 = ARMS[jump ? q[8 + k - 2] : q[4 + k]], v = (q[6] || 0) * (k & 1 ? -1 : 1), p = { hand: A2[0].map(function (h) { return h.slice(); }), pole: A2[1], grip: A2[2].slice(), pitch: [0, 0], breath: k & 1 ? 0.006 : 0, hinge: 0.35 }, how = q[2], tn = k & 1 ? 0.10 : -0.04, yaw = 0.47 + q[3], d;
      if (how === "stand" || jump) { p.hip = [0.052 * v, 1.064, 0]; p.neck = [0.026 * v, 1.640, 0.016]; p.foot = [[-0.150, v > 0 ? 0.088 : 0.08, v > 0 ? 0.125 : -0.03], [0.150, v < 0 ? 0.088 : 0.08, v < 0 ? 0.125 : -0.03]]; p.pitch = [v > 0 ? 0.08 : 0, v < 0 ? 0.08 : 0]; if (how === "stand" && q[4] === "head" && k === 0) p.neck[2] -= 0.03; }
      if (how === "lean" && !jump) { p.hip = [0.02 * (k & 1 ? 1 : -1), 0.935, -0.150]; p.neck = [0.02 * (k & 1 ? 1 : -1), 1.395, 0.170]; p.hinge = 0.75; p.foot = [[-0.200, 0.08, 0.02], [0.205, 0.08, -0.02]]; }
      if (how === "kneel" && !jump) { p.hip = [0.01, 0.560, -0.020]; p.neck = [0.01, 1.128, 0.070 + 0.02 * (k & 1)]; p.foot = [[-0.140, 0.08, 0.300], [0.130, 0.115, -0.440]]; p.pitch = [0, 1.25]; p.knee = [[-0.2, 0.6, 1], [0.1, -1, 0.35]]; }
      if (how === "sit" && !jump) { d = A2 === ARMS.clasp ? 1 : 0; p.hip = [0, 0.535, -0.060]; p.neck = [0, 1.085 - 0.06 * d, 0.060 + 0.165 * d]; p.hinge = 0.7; p.foot = [[-0.150, 0.08, 0.385], [0.160, 0.08, 0.345 + 0.04 * (k & 1)]]; p.knee = [[-0.15, 1, 0.5], [0.15, 1, 0.5]]; }
      if (jump) { p.hip[1] = k === 2 ? 1.070 : 0.985; p.neck[1] = p.hip[1] + 0.572; p.neck[2] = k === 2 ? -0.02 : 0.07; p.foot[0][1] = p.foot[1][1] = k === 2 ? 0.150 : 0.08; p.pitch = k === 2 ? [0.75, 0.62] : [0, 0]; if (k === 2) { p.foot[0][2] = -0.06; p.foot[1][2] = 0.02; } }
      p.palm = p.hand.map(function (h, i) { return [i ? -0.8 : 0.8, -0.2, 0.3]; }); if (A2 === ARMS.over || A2 === ARMS.clap) p.palm = [[1, 0, 0], [-1, 0, 0]]; if (A2 === ARMS.wide || A2 === ARMS.up) p.palm = [[0.3, 0, 1], [-0.3, 0, 1]];
      p.turn = tn; p.hipTurn = -tn * 0.5; p.yaw = Math.PI - yaw; d = Math.abs(yaw) > 1.7 ? clamp(w * 0.4, -0.5, 0.5) : clamp(w - yaw - tn, -1.15, 1.15); p.look = [d, k === 2 ? 0.30 : how === "sit" ? 0.02 : 0.09]; p.bulk = undefined; return p;
    }
    function bench() {
      var C = opts.small ? 64 : 128, w = C * 16, h = C * 15, hb = C * 3, ms = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), t = gl.createTexture(), t2 = gl.createTexture(), f = gl.createFramebuffer(), f2, c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), s0 = { t: 10, sun: 0, rain: 0, snow: 0, black: 0, dusk: 0 }, L = lightOf(s0, sceneMix(s0), [0, 1.5, -400], null, {}), b, i, k, r, cx0 = cam.x, HEADS = [-0.62, 0.08, 0.98], num0;
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 5, gl.SRGB8_ALPHA8, w, h); gl.bindTexture(gl.TEXTURE_2D, t2); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.SRGB8_ALPHA8, w, hb); f2 = fbo(t2);      // kept as a screen keeps color, or the black shirts would come out in bands
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.SRGB8_ALPHA8, w, hb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, w, hb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      L.uKey = unit([-0.42, 0.80, -0.46]); L.uFogD = 0; L.uShOn = 0; L.uVP = mul(ortho(16.64, 3.12, 0.1, 80), look([0, 3.06, -40], [1, 0, 0], [0, 1, 0], [0, 0, 1])); L.uCam = [0, 1.5, -400]; men.feet = null; big = 1.32; oz = 0; cam.x = opts.small ? -400 : -60;      // seen the right way round: the camera's right is their left
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
      for (b = 0; b < 5; b++) {                            // two rows of pictures at a time
        men.n = 0; if (b === 4) for (r = 0; r < 2; r++) for (i = 0; i < 15; i++) {      // the staff: five of them, each with his head three ways
          var q5 = CREW[i / 3 | 0], p5 = mateAt([0, 1, q5[4], q5[5], q5[6], q5[7], q5[8], 0, "up", "up"], r, HEADS[i % 3]), K5 = {}; for (k in STAFF) K5[k] = STAFF[k]; K5.shirt = K5.num = K5.edge = K5.glove = q5[1]; K5.pants = K5.sock = q5[2]; K5.hat = q5[3]; K5.long = 0.47; p5.bulk = 0; p5.tall = 0.93 + 0.03 * (i / 3 | 0) % 0.08; person((i - 7.5) * 2.08, r * 3.12, 0, 1, K5, p5, q5[0]);
        }
        else for (r = 0; r < 2; r++) for (i = 0; i < 16; i++) {
          var q = MATES[i], row = b * 2 + r, two = row < 6 ? row / 3 | 0 : row - 4, look1 = row < 6 ? HEADS[row % 3] : 0.45, p = mateAt(q, two, look1), g = gearOf(q[0]), x = (i - 7.5) * 2.08, y = r * 3.12, K1 = HOME, hm = q[7];
          if (q[1]) { K1 = {}; for (k in HOME) K1[k] = HOME[k]; K1.bare = 1; K1.hat = [[0.016, 0.012, 0.010], [0.050, 0.028, 0.014], [0.018, 0.014, 0.012], [0.120, 0.075, 0.032]][i * 7 % 4]; }
          p.tall = g.tall; person(x, y, 0, 1, K1, p, q[0]);
          if (hm) {                                         // his helmet: by its bars at his thigh, under his arm, or on the grass by his foot
            var up2 = two > 1 && MATES[i][8 + two - 2] === "fist", H1 = {}, at = up2 ? [0.250, 2.30, 0.10] : two > 1 ? null : hm === 1 ? [0.330, 0.800, 0.110] : hm === 2 ? [0.335, 1.150, 0.115] : [0.40, 0.125, 0.30]; if (!at) continue; for (k in HOME) H1[k] = HOME[k]; H1.bare = 2;
            var yw = p.yaw, cc = Math.cos(yw), nn = Math.sin(yw), S = big * p.tall, wx = x + (at[0] * cc + at[2] * nn) * S, wz = (at[2] * cc - at[0] * nn) * S, tilt = hm === 3 ? 0 : hm === 1 ? 1.15 : up2 ? -0.4 : 0.25, a = yw + (hm === 1 ? -0.5 : 0.35), F9 = [Math.sin(a) * Math.cos(tilt), Math.sin(tilt), Math.cos(a) * Math.cos(tilt)], U9 = [-Math.sin(a) * Math.sin(tilt), Math.cos(tilt), -Math.cos(a) * Math.sin(tilt)], R9 = cross(U9, F9);
            person(wx - U9[0] * 0.30 * S, y + at[1] * S - U9[1] * 0.30 * S, wz - U9[2] * 0.30 * S, 1, H1, { axes: [R9, U9, F9], tall: p.tall, hip: [0, -0.578, 0], neck: [0, 0, 0], foot: [[-0.1, -1.5, 0], [0.1, -1.5, 0]], hand: [[-0.3, -0.5, 0], [0.3, -0.5, 0]], look: [0, 0] }, q[0]);
          }
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, hb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); lineUp(opts.small ? 1 : 40); drawMen(P.men, L);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f2); gl.blitFramebuffer(0, 0, w, hb, 0, 0, w, hb, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, f2); gl.bindTexture(gl.TEXTURE_2D, t); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, b * hb, 0, 0, w, hb);
      }
      gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (z) { gl.texParameteri(gl.TEXTURE_2D, z[0], z[1]); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteFramebuffer(f2); gl.deleteTexture(t2); gl.deleteRenderbuffer(c); gl.deleteRenderbuffer(d); cam.x = cx0; clear(); T.bench = t; men.tone = glare(L);
      men.vao = gl.createVertexArray(); men.vb = gl.createBuffer(); men.seats = new Float32Array(12 * 460); gl.bindVertexArray(men.vao); gl.bindBuffer(gl.ARRAY_BUFFER, men.vb); for (i = 0; i < 3; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(1 + i, 1); } gl.bindVertexArray(null);
    }
    function glare(L) { return [0, 1, 2].map(function (i) { return L.uKeyC[i] * 0.62 + L.uFillC[i] * 0.42 + L.uRimC[i] * 0.10 + L.uSkyA[i] * 0.9; }); }      // how much light there is to stand in, and of what color
    var seats = [], seatN = 0;
    // Put man c on the sideline at x, z. hk: a number of his own; he shifts his weight every few seconds, sways a little, turns his head after the ball, and jumps when the crowd does
    function benched(c, x, z, hk, s, f, t) {
      if (seatN >= 220) return; var e = seats[seatN] || (seats[seatN] = []), d = z - f.z + (hk * 17 % 1 - 0.5) * 9, T1 = 1.6 + 2.3 * (hk * 5 % 1), ck = t / T1 + hk * 19, n = Math.floor(ck), a = n & 1, w = step2(0, 0.24, (ck - n) * T1), h1 = step2(5, 11, d), h2 = step2(40, 48, d), y = 0, r1, r2, k = w; seatN++;
      if (s.cheer > 0.3 && hk * 7 % 1 < s.cheer * 1.1) { var j = Math.sin(t * 7.2 + hk * 40); y = Math.max(0, j) * 0.34 * s.cheer; r1 = 7; r2 = 6; k = step2(-0.25, 0.35, j); }
      else { var hd = h2 > 0 ? 1 - h2 : h1 < 1 ? 2 - h1 : 1, lo = Math.floor(hd), fr = hd - lo; if (fr > 0.001) { r1 = a * 3 + lo; r2 = a * 3 + lo + 1; k = fr; } else { r1 = (1 - a) * 3 + lo; r2 = a * 3 + lo; } }
      if (c > 15) { y = 0; c = (c - 16) * 3 + (d > 44 ? 0 : d > 8 ? 1 : 2); r1 = 9 - a; r2 = 8 + a; k = w; }
      e[0] = x; e[1] = y; e[2] = z; e[3] = 0.965 + 0.07 * (hk * 11 % 1); e[4] = c; e[5] = r1; e[6] = r2; e[7] = k; e[8] = 0.020 * Math.sin(t * (0.55 + 0.35 * (hk * 3 % 1)) + hk * 50); e[9] = (0.93 + 0.12 * (hk * 23 % 1)); e[10] = 0;
    }
    function benchPass(L, vp, eye, D, s) {
      if (!seatN) return; var B = men.seats, p = P.bench, now = glare(L), i, j, o = 0, R1 = unit([D[2], 0, -D[0]]), Q = men.row || (men.row = []), up = D[2] * (seats[Math.min(seatN - 1, 9)][2] - seats[0][2]) > 0, e, q, dark = 0.80 - 0.35 * s.snow, wet = 1 - 0.16 * s.rain;
      for (i = 0; i < seatN; i++) { e = seats[up ? seatN - 1 - i : i]; q = e[10] = D[0] * e[0] + D[2] * (e[2] - oz); for (j = i; j > 0 && Q[j - 1][10] < q; j--) Q[j] = Q[j - 1]; Q[j] = e; }      // the farthest first; they come nearly in order
      for (i = 0; i < seatN; i++, o += 12) { e = Q[i]; B[o] = e[0] + 0.05; B[o + 1] = 0.035; B[o + 2] = e[2] - oz; B[o + 3] = 0.60 + e[1]; B[o + 4] = B[o + 5] = B[o + 6] = B[o + 7] = B[o + 8] = B[o + 11] = 0; B[o + 9] = 1; B[o + 10] = dark * (1 - e[1]); }
      for (i = 0; i < seatN; i++, o += 12) { e = Q[i]; B[o] = e[0]; B[o + 1] = e[1] - 0.039; B[o + 2] = e[2] - oz; for (j = 3; j < 9; j++) B[o + j] = e[j]; B[o + 9] = B[o + 11] = 0; B[o + 10] = e[9] * wet; }
      gl.useProgram(p.p); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); set(p, "uVP", vp); set(p, "uCam", eye); set(p, "uRt", R1); set(p, "uFog", L.uFog); set(p, "uFogD", L.uFogD); set(p, "uTint", now.map(function (v, i) { return v / men.tone[i]; })); bindTex(p, "uBench", T.bench, 0);
      gl.bindVertexArray(men.vao); gl.bindBuffer(gl.ARRAY_BUFFER, men.vb); gl.bufferData(gl.ARRAY_BUFFER, B.subarray(0, o), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, o / 12); gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true);
    }
    function clear() { for (var k in M) M[k].count = 0; men.n = 0; seatN = 0; }
    function send() { for (var k in M) if (M[k].count) { gl.bindBuffer(gl.ARRAY_BUFFER, M[k].ib); gl.bufferData(gl.ARRAY_BUFFER, M[k].data.subarray(0, M[k].count * N), gl.DYNAMIC_DRAW); } }
    function bindTex(p, k, t, n) { if (!p.u[k]) return; gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.u[k].at, n); }
    function drawParts(p, u, sent) {
      if (!sent) send(); gl.useProgram(p.p); for (var k in u) set(p, k, u[k]); bindTex(p, "uNum", T.num, 0); bindTex(p, "uSh", sh.t, 1); bindTex(p, "uArt", T.art, 2);
      for (k in M) if (M[k].count) { gl.bindVertexArray(M[k].vao); gl.drawElementsInstanced(gl.TRIANGLES, M[k].n, gl.UNSIGNED_SHORT, 0, M[k].count); }
    }
    // ---------- the shade on the grass (see CAST_V): drawn before the picture itself, from the very parts and men that will be in it
    var dk = null, ghost = null, patch = null, CASTS = { pole: 1, dummy: 1, ball: 6, orb: 2, pad: 2, hull: 2, ear: 2, kern: 2, bed: 2, hoop: 3, rim: 3, tire: 4, spokes: 5 };      // the shape each mesh throws; any other throws a box of its size
    function castOf(m, s, kind) {                          // ghost: parts that throw a shade and are not seen, for the people who are only pictures; patch: only a dark place on the ground
      var lo = [9, 9, 9], hi = [-9, -9, -9], i, k; for (i = 0; i < s.v.length; i += 9) for (k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], s.v[i + k]); hi[k] = Math.max(hi[k], s.v[i + k]); }
      m.mid = lo.map(function (a, k) { return (a + hi[k]) / 2; }); m.half = lo.map(function (a, k) { return (hi[k] - a) / 2; }); m.cast = kind || 0; m.slots = 0; m.cv = gl.createVertexArray();
      gl.bindVertexArray(m.cv); gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); for (i = 0; i < 4; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, N * 4, i * 16); } gl.bindVertexArray(null);
    }
    function figure(x, z) {                                // somebody on the sideline
      z -= oz; if (Math.abs(x) > 31.3 || z < LEFT || z > 150) return; var h = hash(x * 7.3 + z + oz), w = 0.10 + 0.06 * h;
      put(patch, [0.46, 0, 0], [0, 1, 0], [0, 0, 0.72], x + (x < 0 ? 0.22 : 0), 0, z, [0.80, 0, 0], 0);
      put(ghost, [0.24, 0, 0], [0.05 * (h - 0.5), 1.25, 0], [0, 0, 0.24], x, 0.98, z, GREY, 0); if (z > 95) { put(ghost, [0.12, 0, 0], [0, 1, 0], [0, 0, 0.12], x, 0.10, z, GREY, 0); return; }
      put(ghost, [0.085, 0, 0], [0, 1.05, w * 0.5], [0, 0, 0.085], x, 0.07, z - w - 0.05, GREY, 0); put(ghost, [0.085, 0, 0], [0, 1.05, -w * 0.5], [0, 0, 0.085], x, 0.07, z + w + 0.05, GREY, 0); put(ghost, [0.15, 0, 0], [0, 0.10, 0], [0, 0, 0.15], x, 2.28, z, GREY, 0);
    }
    var GREY = [0, 0, 0], NODARK = { share: [0, 0, 0, 0], banks: [0, 0, 1, 1], fire: [0, 0, 0, 0], ball: [0, 9999, 0], sink: 0, occ: new Float32Array(48), lean: new Float32Array(48), n: 0 }, dark = NODARK;      // what goes to the shaders with the light (lightOf)
    function shadeGrass(vp, eye, banks) {
      var i, k, few = Math.min(1, Math.sqrt((V.level < 2 ? 3.6e5 : 2.4e5) / (size.w * size.h))), w = Math.round(size.w * few), h = Math.round(size.h * few), slots = banks[3], u = { uVP: vp, uEye: eye, uBanks: banks }, p = P.cast;
      if (!dk || dk.w !== w || dk.h !== h) {
        if (dk) { dk.t.forEach(function (t) { gl.deleteTexture(t); }); gl.deleteFramebuffer(dk.f); } dk = { w: w, h: h, t: [0, 1].map(function () { return tex(w, h, gl.RGBA, gl.UNSIGNED_BYTE, gl.RGBA8, gl.LINEAR); }), f: gl.createFramebuffer() };
        gl.bindFramebuffer(gl.FRAMEBUFFER, dk.f); dk.t.forEach(function (t, i) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); }); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, dk.f); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
      function one(m) {
        if (!m.count) return; var c = m.cast === 6 ? 6 : slots; gl.bindVertexArray(m.cv); if (m.slots !== c) { for (i = 3; i < 7; i++) gl.vertexAttribDivisor(i, c); m.slots = c; } if (c !== slots) gl.uniform4f(p.u.uBanks.at, banks[0], banks[1], banks[2], c);      // the ball has all its spots at every quality
        gl.uniform3fv(p.u.uMid.at, m.mid); gl.uniform3fv(p.u.uHalf.at, m.half); gl.uniform1i(p.u.uKind.at, m.cast); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, m.count * c); if (c !== slots) gl.uniform4f(p.u.uBanks.at, banks[0], banks[1], banks[2], slots);
      }
      gl.useProgram(p.p); for (k in u) set(p, k, u[k]); for (k in M) one(M[k]);
      [ghost, patch].forEach(function (g) { if (!g.count) return; gl.bindBuffer(gl.ARRAY_BUFFER, g.ib); gl.bufferData(gl.ARRAY_BUFFER, g.data.subarray(0, g.count * N), gl.DYNAMIC_DRAW); one(g); g.count = 0; });
      if (men.n) { p = P.castMan; gl.useProgram(p.p); for (k in u) set(p, k, u[k]); var limbs = V.level < 3 ? 18 : 12; set(p, "uLimbs", limbs); bindTex(p, "uMen", T.men, 2); gl.bindVertexArray(empty); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, men.n * limbs * slots); }
      gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.enable(gl.DEPTH_TEST);
    }

    // ---------- what flies: sparks thin as a hair, crumbs of rubber, single blades, drops, grains of snow, embers, smoke; and solid pieces, popcorn, clods
    // of mud and what is left of the cart, that tumble, bounce and throw shadows. Nothing here is thrown in as applause: each thing answers the way it would.
    var bits = [], marks = [], light = { x: 0, y: 0, z: 0, i: 0 }, SOLID = { conf: 1, turf: 1, part: 1, brand: 1 }, sky = { rain: 0, snow: 0 }, soil = 0;      // soil: how much of the mud is still on the ball
    var FALLS = { dust: 0.8, ember: -1.2, smoke: -0.9, conf: 15, powder: 1.3, crumb: 15, blade: 9, drop: 17, grain: 5, spark: 17, part: 18, brand: 18, flash: 0, glob: 17, mist: 5 }, DRAG = { mist: 3.0, glob: 0.5, smoke: 1.7, dust: 2.6, conf: 4.6, powder: 3.2, crumb: 1.4, blade: 3.4, grain: 3.0, spark: 2.4, ember: 1.6, part: 0.2 }, AIRY = { smoke: 1, dust: 1, powder: 1, grain: 1, spark: 1, blade: 1 };
    V.bits = bits; FALLS.plume = 0; DRAG.plume = 0; FALLS.bead = 12; DRAG.bead = 0.1;
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function add(k, x, y, z, vx, vy, vz, m, sz, c, late) { var b = { k: k, x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, t: -(late || 0), m: m, s: sz, c: c, r: Math.random() * 6.28, a: rnd(-9, 9), h: Math.random() }; if (bits.length < 1700) bits.push(b); return b; }
    // What comes up where something hits the ground. Dry, black crumbs out of the turf and a few blades; wet, a crown of clear drops; under snow, powder that hangs.
    V.spray = function (kind, x, y, z, n, vz, col) {
      n = Math.round(n * [1, 0.8, 0.6, 0.35][V.level]); vz = vz || 0; var i, a, e, s, b, k, wet = sky.rain > 0.4, white = sky.snow > 0.4;
      if (kind === "turf") {
        z -= 0.35;      // where it was hit, not where the ball has got to
        if (wet) {
          strings("drop", x, z, n * 1.5, 8, 0.8, 4.4, 1.8, 6.4, vz * 0.15, 0.7, 0.0085, null);
          for (i = 0; i < n * 2.5; i++) { a = Math.random() * 6.283; s = 3 + Math.random() * 6; add("drop", x, 0.04, z, Math.cos(a) * s, 0.4 + Math.random() * 2.0, Math.sin(a) * s + vz * 0.20, 0.35, rnd(0.003, 0.007)); }
          for (i = 0; i < Math.min(6, n * 0.4); i++) { a = Math.random() * 6.283; add("mist", x + Math.cos(a) * 0.18, 0.07, z + Math.sin(a) * 0.18, Math.cos(a) * 1.8, 0.9, Math.sin(a) * 1.8 + vz * 0.12, 0.34, 0.14 + 0.008 * n, [0.40, 0.45, 0.50]); }
        } else if (white) {
          if (n > 3) { scars.push({ z: z + 0.25, r: 0.5 + n * 0.018, k: 2 }); if (scars.length > 4) scars.shift(); }      // the grass laid bare where it struck
          for (i = 0; i < 3 + n * 0.60; i++) { a = Math.random() * 6.283; e = Math.random(); s = 0.8 + e * 2.8; add("powder", x + rnd(-0.2, 0.2), 0.10 + e * 0.12, z + rnd(-0.2, 0.2), Math.cos(a) * s, 0.9 + e * 2.6, Math.sin(a) * s + vz * 0.17, 0.75 + e * 0.45, 0.30 + e * 0.32).e = 0.62; }
          strings("grain", x, z, n * 0.9, 6, 1.2, 6.0, 2.4, 6.4, vz * 0.20, 0.8, 0.013, [0.86, 0.90, 0.97]);
        } else {
          for (i = 0; i < n * 7; i++) { a = Math.random() * 6.283; e = Math.random(); s = 0.8 + e * 3.6; k = 0.06 + 0.34 * Math.random(); add("crumb", x + Math.cos(a) * k, 0.02, z + Math.sin(a) * k * 1.3, Math.cos(a) * s, 1.0 + Math.pow(Math.random(), 1.6) * 6.8, Math.sin(a) * s + vz * rnd(0.04, 0.50), 0.6 + e * 0.5, 0.0065 + Math.pow(Math.random(), 3) * 0.0125, i % 5 ? [0.014, 0.014, 0.015] : [0.075, 0.066, 0.046], 0.05 * Math.random()); }      // black rubber and a little sand
          var hit9 = col || 0; for (i = 0; i < n * (hit9 ? 1.7 : 0.9); i++) { a = Math.random() * 6.283; e = Math.random(); s = 1.2 + e * (3.6 + 1.4 * hit9); add("turf", x + Math.cos(a) * 0.34, 0.06 + 0.10 * Math.random(), z + 0.2 + Math.sin(a) * 0.38, Math.cos(a) * s, 2.2 + Math.random() * (5.0 + 1.6 * hit9), Math.sin(a) * s + vz * rnd(0.08, 0.50), 0.7 + e * 0.6, 0.042 + e * e * (0.070 + 0.030 * hit9), i % 3 ? [0.040, 0.038, 0.030] : [0.082, 0.112, 0.042]); }
          if (hit9) for (i = 0; i < 3 + 2 * hit9; i++) { a = Math.random() * 6.283; e = Math.random(); add("mist", x + Math.cos(a) * 0.3, 0.12, z + 0.1 + Math.sin(a) * 0.3, Math.cos(a) * (2 + 3 * e), 0.7 + e, Math.sin(a) * (2 + 3 * e) + vz * 0.12, 0.40 + 0.35 * e, 0.24 + 0.20 * e, [0.26, 0.25, 0.18]).e = 0.30; }      // and small torn pieces of the turf itself, more and bigger the better it was struck
          for (i = 0; i < n * 0.55; i++) { a = Math.random() * 6.283; e = Math.random(); s = 0.8 + e * 2; add("blade", x + rnd(-0.1, 0.1), 0.04, z + rnd(-0.1, 0.1), Math.cos(a) * s, 2.0 + Math.random() * 3.6, Math.sin(a) * s + vz * 0.16, 0.45 + e * 0.35, 0.03 + e * 0.05, i % 3 ? [0.050, 0.085, 0.022] : [0.13, 0.125, 0.045]); }
        }
      } else if (kind === "dust") {                        // hardly anything: clean air over a good field
        if (!wet) for (i = 0; i < Math.min(3, n * 0.25); i++) { a = Math.random() * 6.283; e = Math.random(); add(white ? "powder" : "dust", x + rnd(-0.3, 0.3), y, z + rnd(-0.3, 0.3), Math.cos(a) * (0.5 + e), 0.4 + e, Math.sin(a) * (0.5 + e) + vz * 0.10, 0.5 + e * 0.4, 0.22 + e * 0.22, col); }
      } else if (kind === "mud") {                         // a sheet of it torn into fingers, flecks that fly far, and heavy lumps that do not
        soil = 1; strings("glob", x, z, 7 + n * 0.20, 15, 0.8, 4.2, 4.6, 10.0, vz * 0.15, 1.2, 0.066, [0.056, 0.037, 0.022]); strings("glob", x, z, 5 + n * 0.12, 10, 2.0, 7.5, 2.0, 5.6, vz * 0.22, 1.0, 0.038, [0.066, 0.045, 0.028]);
        for (i = 0; i < n * 1.1; i++) { a = Math.random() * 6.283; e = Math.random(); s = 2 + e * 7.5; add("glob", x + rnd(-0.2, 0.2), 0.06, z + rnd(-0.2, 0.2), Math.cos(a) * s, 2.2 + Math.random() * 7, Math.sin(a) * s + vz * 0.24, 0.9 + e * 0.6, 0.006 + Math.pow(Math.random(), 3) * 0.022, i % 3 ? [0.050, 0.033, 0.020] : [0.080, 0.056, 0.036]); }
        for (i = 0; i < Math.min(5, n * 0.12); i++) { a = Math.random() * 6.283; add("mist", x + Math.cos(a) * 0.25, 0.12, z + Math.sin(a) * 0.25, Math.cos(a) * 1.6, 1.8, Math.sin(a) * 1.6 + vz * 0.10, 0.40, 0.30, [0.13, 0.090, 0.060]).d = 1; }
      } else if (kind === "mat") {                         // what lies on a trampoline or a drum when it is hit from above: rain or snow jumps off it. Dry, a drum head that has been out on the grass gives up its chalk, in a low crown round where it was struck
        var skin = col || 2.3, drum = col < 2, many = n * (drum ? wet ? 10 : 15 : wet ? 5 : 6);
        if (drum || wet || white) {
          for (i = 0; i < many; i++) { a = Math.random() * 6.283; e = Math.sqrt(Math.random()); s = skin * e; add(wet ? "drop" : "grain", x + Math.cos(a) * s, y + 0.02, z + Math.sin(a) * s, Math.cos(a) * rnd(0.1, 2.2), (1.25 - 0.70 * e) * rnd(0.8, drum ? 5.4 : 4.6), Math.sin(a) * rnd(0.1, 2.2), rnd(0.35, 0.75), wet ? rnd(0.007, 0.016) : rnd(0.007, 0.017), wet ? null : white ? [0.86, 0.90, 0.97] : [0.90, 0.87, 0.80]); }
          s = Math.max(5, n * 0.9); for (i = 0; i < s; i++) { a = i * 2.4; e = Math.sqrt((i + 0.5) / s) * skin * 0.80; add(wet ? "mist" : "powder", x + Math.cos(a) * e, y + 0.20, z + Math.sin(a) * e, Math.cos(a) * 1.3, rnd(0.7, 2.0), Math.sin(a) * 1.3, rnd(0.35, 0.65), rnd(0.34, 0.52) * (drum ? 1 : 1.7), wet ? [0.40, 0.45, 0.50] : white ? null : [0.62, 0.60, 0.55]).e = drum ? 0.24 : 0.12; }      // and what is too fine to be seen singly, a thin veil over all of it
        }
      } else if (kind === "spark") { sparks(x, y, z, n, 3, 15, vz, 0.05);
      } else if (kind === "ember") { for (i = 0; i < n; i++) { a = Math.random() * 6.283; e = Math.random(); s = 0.6 + e * 2; add(kind, x, y, z, Math.cos(a) * s, rnd(0.2, 2.2), Math.sin(a) * s + vz, 0.3 + e * 0.6, 0.014 + e * 0.020, col); }
      } else if (kind === "conf") {                        // popcorn: the kettle throws it up in a cone for the best part of half a second, it opens out, hangs, and rains down round the place, where it stays
        // Nearly half goes with the ball and comes down over the next thirty yards of grass; and a few come this way, past the lens
        var cp = Math.cos(cam.pitch), Dv = [-Math.cos(cam.yaw) * cp, Math.sin(cam.pitch), Math.sin(cam.yaw) * cp], Rv = unit(cross([0, 1, 0], Dv)), Uv = cross(Dv, Rv), T, dl;
        for (i = 0; i < n * 3.2; i++) {
          a = Math.random() * 6.283; e = rnd(17, 46); s = e * (0.05 + 0.40 * Math.sqrt(Math.random())); k = Math.random();
          b = add("conf", x + rnd(-0.4, 0.4), y + rnd(0.6, 1.8), z + rnd(-0.6, 0.6), Math.cos(a) * s + 1.5, e, Math.sin(a) * s + vz * 0.35, 7, rnd(0.038, 0.056), i % 8 ? [0.88, 0.83, 0.68] : [0.80, 0.62, 0.30], 0.02 + 0.40 * Math.pow(Math.random(), 1.3)); b.q = 1;
          if (i % 9 > 4) { b.d = 0.45; b.vx = rnd(-6.5, 8.5) * (0.4 + k); b.vy = rnd(7, 19); b.vz = vz / 0.32 * (0.30 + 0.75 * k) + rnd(-2, 2); b.t *= 0.5; }
          else if (i % 18 === 4 && cam.dd !== undefined) {      // kept in step with the camera (V.draw), so where they are going can be aimed at
            T = rnd(0.42, 0.95); dl = rnd(2.6, 6); e = rnd(-0.80, 0.80) * dl * 0.85; s = rnd(-0.30, 0.42) * dl * 0.75; b.near = 1; b.d = 0.01; b.t *= 0.25; b.m = T + 0.45;
            b.vx = (cam.x + Dv[0] * dl + Rv[0] * e + Uv[0] * s - b.x) / T; b.vy = (cam.y + Dv[1] * dl + Uv[1] * s - b.y) / T + 7.5 * T; b.vz = (cam.z + Dv[2] * dl + Rv[2] * e + Uv[2] * s - b.z) / T;
          }
        }
      }
    };
    // Water and mud do not leave the ground as a cloud but as strings: everything in one string goes the same way, the tip fastest, so it draws out along an arc and breaks into drops
    function strings(kind, x, z, n, per, out0, out1, up0, up1, vz, life, size, col) {
      n = Math.round(n); per = Math.max(3, Math.round(per * [1, 0.85, 0.7, 0.5][V.level]));
      for (var i = 0; i < n; i++) {
        var a = (i + rnd(-0.4, 0.4)) / n * 6.283, e = Math.random(), so = lerp(out0, out1, e), su = lerp(up1, up0, e * 0.7 + Math.random() * 0.3), j;
        for (j = 0; j < per; j++) { var f1 = (j + 1) / per, sp = 0.30 + 0.70 * f1, w = a + rnd(-0.05, 0.05); add(kind, x + Math.cos(a) * 0.10, 0.03, z + Math.sin(a) * 0.12, Math.cos(w) * so * sp, su * sp * rnd(0.96, 1.04), Math.sin(w) * so * sp + vz * sp, life * rnd(0.8, 1.1), size * (1.25 - 0.85 * f1) * rnd(0.6, 1.25), col); }
      }
    }
    function warm(o, c) {                                  // what floats beside a fire is lit by it
      if (!light.b || light.i < 0.04) return c; var dx = o.x - light.x, dy = o.y - light.y, dz = o.z - light.z, g = light.i * 6 / (1 + (dx * dx + dy * dy + dz * dz) * 0.22); return [c[0] * (1 + g), c[1] * (1 + g * 0.42), c[2] * (1 + g * 0.08)];
    }
    function sparks(x, y, z, n, slow, fast, vz, up) {       // burning metal: thin as a hair, white, then orange, then a dull red, all of them slowing and falling
      n = Math.round(n * [1, 0.7, 0.45, 0.25][V.level]);
      for (var i = 0; i < n; i++) { var a = Math.random() * 6.283, u = rnd(up === undefined ? -0.25 : up, 1), r = Math.sqrt(Math.max(0, 1 - u * u)), s = lerp(slow, fast, Math.pow(Math.random(), 1.6)); add("spark", x, y, z, Math.cos(a) * r * s, u * s, Math.sin(a) * r * s + vz, rnd(0.18, 0.62), rnd(0.006, 0.012)); }
    }
    function shower(b, n, vz) {                            // the same thrown off a fire: from anywhere on its skin, none at first, then many, then stragglers, no two at one speed
      n = Math.round(n * [1, 0.75, 0.45, 0.24][V.level]);
      for (var i = 0; i < n; i++) {
        var a = Math.random() * 6.283, u = Math.pow(Math.random(), 1.4), late = 0.05 + 0.42 * Math.pow(Math.random(), 1.7), R = lerp(1.9 + 1.2 * Math.min(1, late * 6), 1.3, u) * b.k, s = 8 + 27 * Math.pow(Math.random(), 1.8), d = unit([Math.cos(a) * (1.15 - 0.6 * u) + rnd(-0.45, 0.45), 0.12 + 1.0 * u + rnd(-0.2, 0.45), Math.sin(a) * (1.15 - 0.6 * u) + rnd(-0.45, 0.45)]);
        add("spark", b.x + Math.cos(a) * R, 0.35 + u * (2.4 + 7 * late) * b.k, b.z + Math.sin(a) * R, d[0] * s, d[1] * s, d[2] * s + vz, rnd(0.30, 0.85), rnd(0.0045, 0.0085), null, late).q = 1;
      }
    }
    // What the cart is made of, where each piece of it stood: [mesh, its three axes, middle, color, material, second color, number]
    var BLK = [0.026, 0.026, 0.030], YEL = [0.62, 0.36, 0.035], IRON = [0.30, 0.30, 0.32], WRECK = [
      [0.90, 1.12, 0.6, [["plate", 1.0, 1, 1.3, BLK, 21]]], [0.90, 1.12, -0.7, [["plate", 0.8, 1.1, 1.0, YEL, 21]]], [-0.90, 1.12, 0, [["plate", 0.9, 1, 1.5, YEL, 21]]], [0, 1.12, 1.27, [["plate", 1.2, 1, 0.7, BLK, 21]]], [0, 1.12, -1.27, [["plate", 1.0, 1.2, 0.8, YEL, 21]]],
      [0.2, 1.61, 0.5, [["plate", 1.4, 1, 0.9, YEL, 21]]], [0.30, 3.10, 0.85, [["cloth", 2.30, 1.25, 1.75, YEL, 22, 1]]], [-0.20, 3.16, -0.85, [["cloth", 2.10, 1.15, -1.70, YEL, 22, 2]]], [1.02, 0.64, -0.42, [["hoop", 0.62, 2.2, 0.62, YEL, 5], ["spokes", 1, 0.62, 0.62, YEL, 5]]], [-1.02, 0.64, -0.42, [["hoop", 0.62, 2.2, 0.62, YEL, 5], ["spokes", 1, 0.62, 0.62, YEL, 5]]],
      [0.84, 2.35, 1.22, [["pole", 0.034, 0.71, 0.034, IRON, 5, 0, 1]]], [0.84, 2.35, -1.22, [["pole", 0.034, 0.71, 0.034, IRON, 5, 0, 1]]], [-0.84, 2.35, 1.22, [["pole", 0.034, 0.71, 0.034, IRON, 5, 0, 1]]], [0, 2.78, 0, [["pad", 0.27, 0.22, 0.27, [0.16, 0.11, 0.075], 5]]], [0, 1.64, 1.86, [["box", 1.52, 0.06, 0.06, IRON, 5]]]];
    // A blast: two frames of white, a fire that rolls up into black smoke (blasts, below), sparks, a skirt of dust and crumbs along the grass, and the cart itself in pieces.
    V.boom = function (x, y, z, k, vz, pieces) {
      var q = [1, 0.8, 0.6, 0.4][V.level], s = 0.80 * k, i, a, e, b, j0 = bits.length; vz = vz || 0;
      b = { x: x, z: z, t: 0, rt: 0, k: s, s: Math.random() * 9 }; blasts.push(b); if (blasts.length > 2) blasts.shift(); light = { x: x + 0.6, y: 1.3, z: z, i: 2, k: 1.75 * k, c: [1, 0.17, 0.018], b: b }; scars.push({ z: z, r: 1.42 * s, k: 1, b: b }); if (scars.length > 4) scars.shift();
      shower(b, 330 * k, vz * 0.10);
      for (i = 0; i < 46 * q; i++) { a = i / (46 * q) * 6.283 + rnd(-0.1, 0.1); e = Math.random(); add("crumb", x + Math.cos(a) * 1.1, 0.05, z + Math.sin(a) * 1.1, Math.cos(a) * (9 + e * 16), 0.4 + Math.random() * 3.4, Math.sin(a) * (9 + e * 16), 0.8, 0.007 + e * 0.009, [0.015, 0.015, 0.017]); }
      for (i = 0; i < 10 * q; i++) { a = i / (10 * q) * 6.283 + rnd(-0.3, 0.3); e = Math.random(); add("dust", x + Math.cos(a) * 1.6, 0.16, z + Math.sin(a) * 1.6, Math.cos(a) * (12 + e * 6), 0.3, Math.sin(a) * (12 + e * 6), 0.7 + e * 0.5, 0.34 + e * 0.2, [0.20, 0.17, 0.13]).d = 3; }
      // the snow is blown off the grass, the rain knocked out of it, both from the rim of the fire outward
      var rim = 3.35 * s; if (sky.snow > 0.4) {
        for (i = 0; i < 24 * q; i++) { a = i * 2.4; e = Math.random(); b = add("powder", x + Math.cos(a) * (rim + e * 0.8), 0.02, z + Math.sin(a) * (rim + e * 0.8), Math.cos(a) * (4 + e * 9), 0.3 + 0.7 * Math.random(), Math.sin(a) * (4 + e * 9), 0.9 + e * 0.8, 0.26 + e * 0.22, null, 0.03 + 0.05 * Math.random()); b.d = 2.8; b.w = 2.6; b.e = 0.26; }
        for (i = 0; i < 90 * q; i++) { a = i * 2.4; e = Math.random(); add("grain", x + Math.cos(a) * rim, 0.06, z + Math.sin(a) * rim, Math.cos(a) * (6 + e * 13), 0.8 + 4.2 * Math.random() * (1 - 0.5 * e), Math.sin(a) * (6 + e * 13), 0.9, 0.010 + 0.012 * Math.random(), [0.74, 0.78, 0.84], 0.03 + 0.04 * Math.random()); }
      } else if (sky.rain > 0.4) {
        for (i = 0; i < 44 * q; i++) { a = i / (44 * q) * 6.283 + rnd(-0.06, 0.06); e = Math.random(); b = add("mist", x + Math.cos(a) * rim * 0.9, 0.12, z + Math.sin(a) * rim * 0.9, Math.cos(a) * (19 + 5 * e), 0.35, Math.sin(a) * (19 + 5 * e), 0.62 + 0.30 * e, 0.36 + 0.10 * e, [0.36, 0.40, 0.45], 0.03); b.d = 5.2; b.w = 2.3; b.e = 0.27; }      // the water in the grass goes out as one low, soft ring of mist
      }
      for (i = 0; i < 13 * q; i++) { a = Math.random() * 6.283; e = Math.random(); b = add("brand", x + rnd(-0.6, 0.6), rnd(0.8, 2.6), z + rnd(-0.8, 0.8), Math.cos(a) * (2 + e * 5.5), 3 + Math.random() * 9, Math.sin(a) * (2 + e * 5.5) + vz * 0.10, 1.9 + e * 1.1, rnd(0.035, 0.085), [0.016, 0.013, 0.012]); }
      if (pieces) WRECK.forEach(function (w, n) {
        if (n % 3 === 2 && V.level > 2 && w[3][0][0] !== "cloth") return; var rag = w[3][0][0] === "cloth", d = unit([w[0] + 0.02, (w[1] - 0.7) * 0.8 + 0.2, w[2]]), sp = rnd(12, 21), g = add("part", x + w[0], w[1], z + w[2], d[0] * sp + (w[0] > 0.5 ? 4 : 0), d[1] * sp * 0.6 + rnd(4, 9), d[2] * sp + vz * 0.12, 4.2, 1, null); g.q = 1;
        g.r = 0; g.a = rnd(3, 8) * (n % 2 ? 1 : -1); g.ax = unit([rnd(-1, 1), rnd(-0.4, 0.4), rnd(-1, 1)]); g.g = w[3]; g.lo = w[3][0][0] === "hoop" ? 0.34 : 0.12;
        if (rag) { g.vx = rnd(1, 4); g.vy = rnd(12.5, 15); g.vz = (w[2] > 0 ? 1 : -1) * rnd(7, 10) + vz * 0.12; g.r = 0.32; g.a = rnd(7, 10) * (w[2] > 0 ? 1 : -1); g.ax = unit([1, rnd(0.1, 0.35), rnd(-0.45, 0.45)]); g.d = 0.9; g.rag = 1; g.lo = 0.30; }      // the two halves of the awning: tipped over at once, one flung each way, slowing in the air as cloth does
      });
      for (i = j0; i < bits.length; i++) bits[i].q = 1;
    };
    // The rack goes off: an orange flash at the mouths of the tubes, one after the other, and from each a narrow column of white smoke, solid at the foot and frayed out at the top, that leans with the air and stays a while
    V.rack = function (z) {
      var n = [6, 5, 4, 3][V.level], i, e, x, z1, late, j = bits.length, m; light = { x: 0.8, y: 2.6, z: z, i: 1.5, c: [1, 0.42, 0.12], d: 9, p: 0.06 };
      for (i = 0; i < n; i++) {
        x = i % 2 ? 0.44 : -0.44; z1 = z - 1.08 + (i * 2 % n) * 2.6 / n + 0.2; late = 0.05 * i + 0.02 * Math.random();
        e = add("plume", x, 1.86, z1, 0.7 + rnd(-0.3, 0.3) + x * 0.5, 9.0 + rnd(-1.6, 1.4), 1.7 + rnd(-0.5, 0.5), 2.4 + rnd(0, 0.7), 1.12, [0.80, 0.81, 0.84], late); add("flash", x, 2.12, z1, 0, 0, 0, 0.12, 0.66, [2.2, 0.95, 0.25], late);
        for (m = 0; m < [20, 14, 9, 5][V.level]; m++) { var a = Math.random() * 6.283, o = 0.14 * Math.sqrt(Math.random()), u = 10 + 24 * Math.pow(Math.random(), 1.5); add("spark", x, 2.15, z1, Math.cos(a) * o * u, u, (Math.sin(a) * o + 0.12) * u, rnd(0.16, 0.50), rnd(0.0045, 0.0085), null, late + 0.03 * Math.random()); }      // the burning powder that leaves each tube with the shell
      }
      for (i = 0; i < 3; i++) launch(-0.40 - 0.36 * i, i);
      for (; j < bits.length; j++) bits[j].q = 1;
    };
    // The firework shells: far off, behind the town, high in the open sky. Three leave with the rack; each climbs on a thin tail and opens as its blow lifts the ball. Under the ball there is nothing to be seen of them.
    var shells = [], lift = { c: [1, 1, 1], t: 9 };       // lift: the blink of a shell on the grass and on the crowd
    function launch(t, i) { shells.push({ x: -58, y: 90, z: 1e9, t: t, wait: 1, r: 27 + 7 * Math.random(), c: [2.4, 1.35, 0.22], h: Math.random() * 99, n: Math.round([112, 92, 66, 40][V.level]), u: [0.87, 0.60, 0.78][i] + 0.22 * Math.random() - 0.13, w: [0.62, 0.72, 0.60][i] + 0.16 * Math.random() - 0.08 }); if (shells.length > 6) shells.shift(); }
    V.burst = function (x, y, z, k, col, vz) {
      var S = null; shells.forEach(function (o) { if (o.wait && !S) S = o; }); if (!S) { launch(-0.16, 1); S = shells[shells.length - 1]; } S.wait = 0; S.c = col; S.t = Math.max(S.t, S.z > 1e8 ? -0.05 : 0);
    };
    V.puff = function (x, y, z, n, vz, s, col) { for (var i = 0; i < n; i++) { var a = Math.random() * 6.283; add("smoke", x + Math.cos(a) * 0.3, y, z + Math.sin(a) * 0.3, Math.cos(a) * 1.4, rnd(0.6, 2.2), Math.sin(a) * 1.4 + (vz || 0) * rnd(0.05, 0.3), 0.8 + Math.random() * 0.8, (s || 0.6) * rnd(0.7, 1.3), col || null).e = (s || 0.6) < 0.5 ? 0.17 : 0.60; } };
    V.hoop = function () {};                               // nothing on a field sends out a hoop of light
    V.mark = function (z, r, a) { marks.push({ z: z, r: r, a: a }); if (marks.length > 24) marks.shift(); };      // a divot, or a scorch
    V.flare = function (x, y, z, i) { light = { x: x, y: y, z: z, i: i * 0.55, c: [1, 0.62, 0.30], d: 14, p: 0.16 }; };
    V.tick = function (dt, real) {                         // real: the time that has really gone by. What a blast throws out keeps nearly to that, as the fire does, when the rest of the world is slowed for the hit
      var slow = dt; light.i *= Math.exp(-dt * (light.d || 6)); lift.t += dt;
      for (var i = shells.length - 1; i >= 0; i--) { var sh2 = shells[i], t0 = sh2.t; sh2.t += dt; if (t0 <= 0 && sh2.t > 0) { sh2.wait = 0; lift = { c: sh2.c, t: 0 }; if (!(light.b && light.i > 0.3)) light = { x: -16, y: 22, z: oz + 40, i: 0.95, c: sh2.c.map(function (q) { return q * 0.55; }), d: 9 }; } if (sh2.t > 2.9) shells.splice(i, 1); }
      for (i = bits.length - 1; i >= 0; i--) {
        var b = bits[i], k = b.k, d, lo; dt = b.q ? Math.max(slow, 0.85 * (real || 0)) : slow; b.t += dt; if (b.t > b.m) { bits[i] = bits[bits.length - 1]; bits.pop(); continue; } if (b.t < 0) continue;
        b.vy -= (FALLS[k] === undefined ? 20 : FALLS[k]) * dt; d = Math.exp(-dt * (b.d || (DRAG[k] === undefined ? 0.3 : DRAG[k]))); b.vx *= d; b.vz *= d; if (AIRY[k]) b.vy *= d;
        if (k === "plume") continue; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += b.a * dt;
        if (b.rag && V.level < 3 && b.t < 2.4 && (b.puff = (b.puff || 0) + dt) > 0.035) { b.puff = 0; d = add("smoke", b.x + rnd(-0.2, 0.2), b.y + rnd(-0.1, 0.2), b.z + rnd(-0.2, 0.2), b.vx * 0.12, 0.8, b.vz * 0.12, rnd(0.7, 1.2), rnd(0.20, 0.30), [0.045, 0.042, 0.042]); d.q = 1; d.e = 0.42; }
        if (SOLID[k]) { lo = b.lo || b.s * 0.6; if (b.y < lo) { if (k === "brand" && !b.down) { b.down = 1; b.m = b.t + rnd(1.3, 2.1); } b.y = lo; b.near = 0; b.vy *= k === "conf" ? -0.42 : -0.28; b.vx *= 0.6; b.vz *= 0.6; b.a *= 0.5; } }
        else if (b.y < 0.012) {
          if (k === "drop" || k === "bead") b.m = b.t; else if (k === "spark") { if (!b.down) b.m = Math.min(b.m, b.t + 0.09); b.down = 1; b.y = 0.012; b.vx *= 0.3; b.vy = 0; b.vz *= 0.3; }
          else if (k === "crumb" || k === "grain" || k === "blade" || k === "glob") { b.y = 0.012; b.vx = b.vy = b.vz = b.a = 0; } else { b.y = 0.012; b.vy = Math.abs(b.vy) * 0.3; }
        }
      }
    };
    var rings = [];                                        // the rings on the grass in this frame, which the grass paints itself (ringed, in BIG_F), and no glow round them
    // ---------- fire. A blast is one body of burning gas (see BLAST_F): flat on the grass at first, then a head rolling up on a stem, black over the top almost at once
    var blasts = [], fxCut = 0;
    function ss(a, b, t) { t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
    function billows() {                                   // the lumps it is made of, drawn by the card itself, once, a slice at a time
      var S = 64, p = P.billow || prog(SKY_V, BILLOW_F), f = gl.createFramebuffer(), v = gl.createVertexArray(), i; T.bil = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, T.bil); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, S, S, S);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_3D, q[0], q[1]); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, S, S); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(p.p); gl.bindVertexArray(v);
      for (i = 0; i < S; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T.bil, 0, i); set(p, "uS", (i + 0.5) / S); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteVertexArray(v); gl.deleteProgram(p.p); P.billow = null;
    }
    function lumps(p, n) { if (!p.u.uBil) return; gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_3D, T.bil); gl.uniform1i(p.u.uBil.at, n); }
    function hotness(b) { return 0.93 - 0.38 * ss(0, 0.055, b.t) - 0.20 * ss(0.03, 0.32, b.t) - 0.62 * ss(0.36, 1.7, b.t); }
    function burnOn(dt, wdt) {                             // while the world stands still for the hit, the fire goes on
      for (var i = blasts.length - 1; i >= 0; i--) { var b = blasts[i]; b.rt += dt; b.t += Math.max(wdt, b.rt < 1.4 ? dt * 0.92 : 0); if (b.t > 5) blasts.splice(i, 1); }
      if (light.b) { light.i = light.k * Math.max(0, hotness(light.b) - 0.10) * (0.92 + 0.12 * Math.sin(light.b.rt * 71) + 0.08 * Math.sin(light.b.rt * 113 + 1)); light.y = 1.3 + 2.4 * ss(0.03, 0.4, light.b.t); light.g = 4.2 * light.b.k * Math.exp(-light.b.t / 0.55) * (1 - ss(0.8, 1.6, light.b.t)) * (0.93 + 0.10 * Math.sin(light.b.rt * 71) + 0.07 * Math.sin(light.b.rt * 113 + 1)); if (light.b.t > 1.6) light = { x: 0, y: 0, z: 0, i: 0 }; }
    }
    function blastPass(L, vp, eye, R2, U2) {
      var p = P.blast; gl.useProgram(p.p); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); set(p, "uVP", vp); set(p, "uRt", R2); set(p, "uUp", U2); ["uCam", "uKey", "uKeyC", "uFillC", "uSkyA", "uFog", "uFogD"].forEach(function (k) { set(p, k, L[k]); }); lumps(p, 6); gl.bindVertexArray(empty);
      blasts.forEach(function (b) {
        var t = b.t, k = b.k, z = b.z - oz, e = 1 - Math.exp(-(t + 0.012) / 0.030), hot = hotness(b), old = ss(0.7, 3.8, t), fade = 1 - ss(2.9, 5, t); if (z < LEFT || z > 190 || t < 0.004) return;
        // it opens flat on the grass, twice as wide as high; within a quarter of a second the head has torn itself off and stands three yards up on a neck, and the foot has sunk to a ring of flames
        var hy = (0.9 + 2.75 * (1 - Math.exp(-t / 0.13)) + 2.1 * t - 0.22 * t * t) * k, hr = (1.42 * (1 - Math.exp(-t / 0.042)) + 0.50 * (1 - Math.exp(-t / 0.30)) + 0.42 * t - 0.04 * t * t) * k, hv = hr * lerp(0.88, 0.74, ss(0.05, 0.28, t)), sr = lerp(1.15, 0.56, ss(0.05, 0.22, t)) * e * k + 0.40 * old * k, fr = 2.8 * e * (1 - 0.30 * ss(0.09, 0.32, t) - 0.20 * ss(0.5, 1.7, t)) * k, fv = 2.1 * Math.pow(e, 1.2) * (1 - 0.78 * ss(0.05, 0.24, t)) * k, amp = (0.22 + 0.60 * e + 0.32 * old) * k;
        var bow = 0.08 + 0.20 * ss(0.2, 3, t), w = Math.max(fr, hr + 0.5 * bow * (hy + hv)) + amp * 0.97 + 0.15, tall = (hy + hv + amp * 0.97 + 0.15) / 2;
        set(p, "uBox", [b.x, tall, z, w]); set(p, "uTall", tall); set(p, "uHead", [hy, hr, hv, sr]); set(p, "uFoot", [fr, fv, amp, 0.30 / (k * (0.75 + 0.35 * e + 0.30 * old))]);
        set(p, "uRoll", [hy * 0.80, b.s, hot, lerp(1.45, -0.95, ss(0.16, 0.85, t))]); set(p, "uCool", lerp(0.26, 0.80, ss(0.04, 0.75, t))); set(p, "uFine", [1, 0.8, 0.45, 0][V.level]); set(p, "uLean", bow); set(p, "uSoot", [lerp(8.5, 1.1, ss(1.0, 3.8, t)) * fade, ss(1.0, 3.9, t), 1.0 * (1 - ss(0.3, 1.5, t)), [40, 34, 26, 20][V.level]]);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      });
      gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(null);
    }
    function wisp(s) { return clamp(1.0 - s * 2.0, 0, 0.8); }      // a puff smaller than one lump has no edge of its own: it has to fade away
    function seat(x, y, z, k) { k = k || 0.40; return [x * k + 0.013, y * k, (z % 160) * k]; }      // where in the block of lumps a piece of smoke is: the same for all its neighbors
    // What lies on the grass is kept apart from the rest while a frame of the game is put together (flats.on): FLAT_F draws it with the grass
    var flats = { on: false, n: 0, data: new Float32Array(16 * 1200), feet: new Float32Array(4 * 20), nf: 0 };
    function flat(x, y, z, s, kind, col, a, cover, axis, k) {
      if ((flats.n + 1) * 16 > flats.data.length) return; var d = flats.data, o = flats.n++ * 16;
      d[o] = x; d[o + 1] = y; d[o + 2] = z - oz; d[o + 3] = s; d[o + 4] = axis ? axis[0] : 0; d[o + 5] = axis ? axis[1] : 0; d[o + 6] = axis ? axis[2] : 0; d[o + 7] = kind; d[o + 8] = col[0]; d[o + 9] = col[1]; d[o + 10] = col[2]; d[o + 11] = cover || 0; d[o + 12] = k || 0; d[o + 13] = 1; d[o + 14] = a; d[o + 15] = 0;
    }
    function flatPass(L, vp, end) {
      flats.on = false; if (!flats.n) return; var p = P.flat, i, u; gl.useProgram(p.p); for (u in L) set(p, u, L[u]); set(p, "uVP", vp); set(p, "uEnd", end); set(p, "uZ", oz % 6000); set(p, "uFeet", flats.feet); set(p, "uFeetN", flats.nf); bindTex(p, "uGrass", T.grass, 0); bindTex(p, "uSh", sh.t, 1);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -1);
      gl.bindVertexArray(fxVao); gl.bindBuffer(gl.ARRAY_BUFFER, fxBuf); gl.bufferData(gl.ARRAY_BUFFER, flats.data.subarray(0, flats.n * 16), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, flats.n); gl.bindVertexArray(null); gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND);
    }
    function feet(d, list) { if (d > -14 && d < 60) list.forEach(function (e) { if (flats.nf < 20) { var o = flats.nf++ * 4; flats.feet[o] = e[0]; flats.feet[o + 1] = d + e[1]; flats.feet[o + 2] = e[2]; flats.feet[o + 3] = e[3]; } }); }
    function fx(x, y, z, s, kind, col, a, cover, axis, k, wide, heat) {
      if (!cover && y < 0.2 && x === 0 && (kind === 15 || kind === 12)) { if (kind === 15 && rings.length < 16) { var rm = 0.70 / Math.max(col[0], col[1], col[2], 0.01); rings.push([z - oz, s * 0.90, Math.min(0.92, a * 1.7), 0, col[0] * rm, col[1] * rm, col[2] * rm]); } return; }
      if (cover === 1 && (kind === 12 || kind === 13) && Math.abs(x) < 31.4 && col[0] + col[1] + col[2] < 0.04) { if (kind === 12 && y === 0.05 && Math.abs(x) > 20) figure(x, z); return; }      // a black disc on the grass: what stands there throws a shade of its own now, and under a fire the grass is lit, not black
      if (flats.on && y < 0.17 && !(k >= 3 && kind === 15) && (kind === 10 || kind === 12 || kind === 13 || kind === 15)) return flat(x, y, z, s, kind, col, a, cover, axis, k);
      if ((fxN + 1) * 16 > fxData.length) return; var d = fxData, o = fxN++ * 16;
      if (x === 0 && ((kind === 0 && a === 0.13) || (kind === 12 && a === 0.55 && y === 0.07))) { fxN--; return; }      // a ball gives off no light, and its shade lies on the grass itself (underG): the halo round it and the black disc under it are left out
      d[o] = x; d[o + 1] = y; d[o + 2] = z - oz; d[o + 3] = s; d[o + 4] = axis ? axis[0] : 0; d[o + 5] = axis ? axis[1] : 0; d[o + 6] = axis ? axis[2] : 0; d[o + 7] = kind; d[o + 8] = col[0]; d[o + 9] = col[1]; d[o + 10] = col[2]; d[o + 11] = cover || 0; d[o + 12] = k || 0; d[o + 13] = wide || 1; d[o + 14] = a; d[o + 15] = heat || 0;
    }
    function face(a, b, c, d, kind, u0, u1, v0, v1) {      // a, b along one edge, d, c along the other
      if ((bigN + 6) * 6 > bigData.length) return;
      [[a, u0, v0], [b, u1, v0], [c, u1, v1], [a, u0, v0], [c, u1, v1], [d, u0, v1]].forEach(function (q) { var o = bigN++ * 6; bigData[o] = q[0][0]; bigData[o + 1] = q[0][1]; bigData[o + 2] = q[0][2]; bigData[o + 3] = kind; bigData[o + 4] = q[1]; bigData[o + 5] = q[2]; });
    }
    var BOWL = [[31, 0, 1], [31, 1.35, 2], [53, 15, 3], [53, 19.4, 4], [49.45, 18.8, 9], [49.45, 20.6, 0], [50, 19.6, 2, 60], [74, 37, 12], [74, 41, 10], [60, 42.9, 11], [60, 44.2, 13], [78, 42.2, 0]];      // the stand from the side: how far out, how high, what the face from there to the next one is made of (0: nothing)

    var SC = {                                             // sunset, dusk, clear, rain, snow, dark: sky top, middle, low; key, fill, rim; fog, how thick
      dusk: [[0.016, 0.036, 0.112], [0.066, 0.108, 0.225], [0.52, 0.285, 0.215], [1.28, 1.20, 1.10], [0.50, 0.53, 0.64], [0.88, 0.80, 0.92], [0.098, 0.092, 0.132], 0.0031],
      sun: [[0.035, 0.05, 0.17], [0.30, 0.15, 0.24], [0.95, 0.34, 0.11], [1.22, 0.98, 0.76], [0.42, 0.36, 0.42], [1.5, 0.66, 0.26], [0.20, 0.115, 0.13], 0.0034],
      clear: [[0.004, 0.007, 0.020], [0.010, 0.018, 0.045], [0.035, 0.055, 0.105], [1.30, 1.26, 1.18], [0.50, 0.54, 0.62], [0.75, 0.85, 1.05], [0.030, 0.045, 0.080], 0.0038],
      rain: [[0.010, 0.014, 0.020], [0.030, 0.038, 0.050], [0.085, 0.100, 0.125], [1.02, 1.08, 1.16], [0.44, 0.49, 0.58], [0.8, 0.95, 1.15], [0.075, 0.090, 0.115], 0.0062],
      snow: [[0.022, 0.028, 0.045], [0.065, 0.080, 0.115], [0.16, 0.19, 0.25], [1.15, 1.18, 1.24], [0.52, 0.56, 0.64], [0.85, 0.95, 1.1], [0.14, 0.165, 0.215], 0.0066],
      dark: [[0.002, 0.002, 0.006], [0.005, 0.005, 0.014], [0.020, 0.014, 0.026], [0.50, 0.46, 0.44], [0.22, 0.20, 0.24], [1.4, 0.90, 0.25], [0.014, 0.012, 0.022], 0.0044]
    };
    // Clear evening air takes almost nothing off a thing a few hundred yards away, and what it adds is the color of the low sky, not violet. In rain and snow a far tower sinks into the ceiling. (Here: the fog's color and how thick it is.)
    [["dusk", [0.120, 0.106, 0.104], 0.0013], ["sun", [0.230, 0.150, 0.110], 0.0015], ["clear", [0.040, 0.034, 0.032], 0.0016], ["dark", [0.016, 0.014, 0.014], 0.0016], ["rain", [0.088, 0.078, 0.072], 0.0046], ["snow", [0.128, 0.113, 0.104], 0.0052]].forEach(function (a) { SC[a[0]][6] = a[1]; SC[a[0]][7] = a[2]; });
    // The light that falls on the town is this sky's own average, clouds and all: nearly grey with some blue in it at dusk, a little warm at sunset, never magenta. As bright as before.
    SC.dusk.splice(0, 2, [0.024, 0.039, 0.068], [0.086, 0.107, 0.177]); SC.sun.splice(0, 3, [0.030, 0.040, 0.073], [0.228, 0.181, 0.228], [0.56, 0.42, 0.28]);
    // Under rain and snow the light on the town comes from a ceiling lit by the town itself: warm grey, no blue in it. As bright as before.
    SC.rain.splice(0, 3, [0.0150, 0.0138, 0.0132], [0.0410, 0.0370, 0.0345], [0.108, 0.098, 0.090]); SC.snow.splice(0, 3, [0.0310, 0.0285, 0.0270], [0.0880, 0.0790, 0.0730], [0.205, 0.187, 0.176]);
    function sceneMix(w) {
      var fair = Math.max(0, 1 - w.sun - w.rain - w.snow - w.black), late = w.dusk || 0, n = { sun: w.sun, dusk: fair * late, clear: fair * (1 - late), rain: w.rain, snow: w.snow, dark: w.black }, t = 0, o = [], k, i;
      for (k in n) t += n[k];
      for (i = 0; i < 8; i++) { o[i] = i === 7 ? 0 : [0, 0, 0]; for (k in n) { var q = n[k] / t; if (i === 7) o[i] += SC[k][i] * q; else for (var j = 0; j < 3; j++) o[i][j] += SC[k][i][j] * q; } }
      return o;
    }
    // Clear air takes almost nothing off a thing a few hundred yards away, and what it adds has hardly any color and is never lighter than the sky behind. (The fog's color and how thick it is; only where nobody has set them since.)
    if (SC.dusk[7] > 0.003) [["dusk", [0.052, 0.053, 0.060], 0.0013], ["sun", [0.138, 0.098, 0.082], 0.0029], ["clear", [0.020, 0.021, 0.024], 0.0016], ["dark", [0.010, 0.009, 0.010], 0.0016], ["rain", [0.040, 0.040, 0.041], 0.0046], ["snow", [0.062, 0.064, 0.069], 0.0088]].forEach(function (a) { SC[a[0]][6] = a[1]; SC[a[0]][7] = a[2]; });
    var cam = { x: 0, y: 3, z: -8 }, trail = [], mark = { on: 0, left: -1 }, PACE = K.ST && K.ST.clean || 0.11, NEARER = { punter: 0.9, runner: 0.9, machine: 1.6, cart: 2.1, mortars: 2.6 }, lastTrail = 0, was = {}, knock = [0, 0], real = 0, boot = null, LEFT = -46;      // LEFT: how far back up the field anything can still be in the picture
    // The camera while the ball is up. base, fast: how far off it stands, and how much farther behind a fast ball; tall: the same on a phone held upright, where it also looks more down the field, or what is coming would be seen too late;
    // up, low: where on the screen the ball may be at its highest, and the grass under it at its lowest; out, in, dive: how fast it draws back, comes in again, and leans in with a dive (to lean times as far); keep: how soon it forgets a high hop; ahead: how far ahead of the ball it looks, in seconds
    var AIR = V.air = { base: 12, fast: 4.4, yaw: 0.60, gx: -0.56, tall: { base: 13, fast: 5.6, yaw: 0.94, gx: -0.62 }, up: 0.64, low: -1.15, out: 2.2, in: 0.7, dive: 2.2, lean: 0.84, keep: 0.7, ahead: 0.22 };
    // From one step to the next the path can find a thing and lose it again. The mark believes a change of mind only when it has lasted, or it would flicker between gold and white; and where it wavers between a thing and the grass, it is the thing
    function steady(a, step) {
      var o = mark.a; if (!a || !o || (a.o || 0) === (o.o || 0)) { mark.a = a; mark.doubt = a && o && !o.o ? Math.max(0, (mark.doubt || 0) - step / 2) : 0; return a; }
      mark.doubt = (mark.doubt || 0) + step; if (mark.doubt >= (a.o ? 0.035 : 0.065)) { mark.a = a; mark.doubt = 0; return a; } return { o: o.o, z: o.o ? o.z : a.z, y: a.y, t: a.t };
    }
    V.cam = cam; V.cut = function (clean) { trail.length = 0; cam.cut = true; if (clean) { bits.length = 0; marks.length = 0; light.i = 0; } };
    V.knock = function (ny, nz, k) { if (k > Math.hypot(knock[0], knock[1])) knock = [nz * k, ny * k]; };      // the picture is shoved the way the ball was hit: k is a share of its height
    var scars = [], cutTo = V.cut; V.cut = function (clean) { cutTo(clean); if (clean) { blasts.length = shells.length = scars.length = 0; light = { x: 0, y: 0, z: 0, i: 0 }; } };
    V.kick = function (punch, roll, lead) { if (lead) cam.lead = Math.max(cam.lead || 0, lead); cam.punch = Math.max(cam.punch || 0, punch); if (roll) cam.roll = (cam.roll || 0) + roll; };

    // What windows, water and wet road mirror: the sky as it is painted by SKY, low down and then higher up. (The first three colors in SC are only the light that falls on things.)
    var MIRROR = { dusk: [0.26, 0.155, 0.12, 0.050, 0.078, 0.135], sun: [0.55, 0.26, 0.13, 0.090, 0.110, 0.150], clear: [0.048, 0.038, 0.034, 0.009, 0.011, 0.018], rain: [0.106, 0.089, 0.079, 0.052, 0.050, 0.052], snow: [0.155, 0.128, 0.112, 0.104, 0.095, 0.090], dark: [0.020, 0.0165, 0.015, 0.0125, 0.0105, 0.0100] }, mirrored = [0, 0, 0, 0, 0, 0];
    function lightOf(s, col, eye, vp, more) {
      var amb = 0.10 + 0.05 * (s.rain + s.snow) + 0.03 * s.sun, dk = 1 - 0.55 * s.black, late = fair(s) * (s.dusk || 0), aS = Math.max(0, Math.min(1, (s.sun - 0.15) / 0.35)), aL = Math.max(0, Math.min(1, (late - 0.25) / 0.25)), k, L = { uKey: unit([0.46, 0.80, -0.34]), uKeyC: col[3], uFillC: col[4], uRimC: col[5], uSkyA: [amb + col[1][0] * 0.6, amb + col[1][1] * 0.6, amb * 1.2 + col[1][2] * 0.6], uGndA: [0.05, 0.085, 0.045], uFog: col[6], uCam: eye, uFogD: col[7], uT: s.t % 3600, uRain: s.rain, uSnow: s.snow, uArtLogo: logoAt, uBlack: s.black, uHot: 0, uShOn: 0, uVP: vp, uPt: [0, -99, 0, 0], uPtC: [1.5, 0.78, 0.26],
        // out in the streets there are no banks of lights: the sky, a low sun or the moon, and what spills over from the field
        uShare: dark.share, uBanks: dark.banks, uFire: dark.fire, uHotAt: dark.ball, uDk0: 14, uDk1: 15, uSink: dark.sink, uSinkZ: oz % 64, uOcc: dark.occ, uOccL: dark.lean, uOccN: dark.n,
        uAmb: [0, 1, 2].map(function (i) { return (col[1][i] * 0.85 + col[0][i] * 0.35 + 0.012 + 0.034 * s.snow + 0.022 * s.rain) * (1 + 0.75 * late + 0.25 * s.sun); }), uGrd: [0, 1, 2].map(function (i) { return col[2][i] * 0.10 + 0.006; }), uLow: col[2], uMid: col[1], uSunD: unit([0, 1, 2].map(function (i) { return lerp(lerp([-0.80, 0.42, 0.56][i], [-0.24, 0.30, 0.97][i], aL), [-0.25, 0.20, 1][i], aS); })), uSunC: [0, 1, 2].map(function (i) { return lerp(lerp([0.052, 0.066, 0.105][i] * (1 - s.rain) * (1 - 0.4 * s.snow), [0.17, 0.095, 0.075][i] * late, aL), [1.25, 0.50, 0.17][i] * s.sun, aS); }), uSpill: dk * (1 - 0.35 * s.sun), shadow: sh.t, pats: T.pats, grass: T.grass, uCity: [0.085 * dk * V.city, 0.050 * dk * V.city, 0.030 * dk * V.city, 1] };
      for (k in MIRROR) for (var mi = 0, mw = { dusk: late, clear: fair(s) - late, sun: s.sun, rain: s.rain, snow: s.snow, dark: s.black }[k]; mi < 6; mi++) mirrored[mi] = (k === "dusk" ? 0 : mirrored[mi]) + MIRROR[k][mi] * mw; L.uLow = mirrored.slice(0, 3); L.uMid = mirrored.slice(3);
      if (s.snow > 0) L.uSunC = L.uSunC.map(function (q, i) { return lerp(q, [0.044, 0.040, 0.037][i], s.snow); });      // no moon through falling snow
      for (k in more) L[k] = more[k]; return L;
    }
    V.city = 1;      // how much light the town throws up on the sky, 0 to 1
    // How the picture is exposed. V.gain: how much light the film gets (over snow a photographer stops down, or the field burns out). V.dazzle: how much the lamps glare; against a sky that is still light they hardly do.
    // V.town: how bright the town's own lamps and windows are beside the floodlit field: at the blue hour a lit wall is six times as bright as the sky, a window eleven times. V.wet: is the air wet? All of it is set when the colors of the scene are mixed.
    function expose(s) {
      var late = fair(s) * (s.dusk || 0); V.gain = 1 - 0.45 * s.snow; V.dazzle = 1 - 0.65 * s.sun - 0.30 * late + 0.6 * s.snow; V.town = 1.9 + 0.35 * late - 0.3 * s.sun + 1.5 * s.snow - 0.7 * s.black; V.wet = s.rain + s.snow;
      if (street && !street.townlit) { street.townlit = true; (function (add, lamp) { street.add = function (n, x, z, q) { q = q || {}; var d = q.dim, m; q.dim = (d === undefined ? 1 : d) * V.town; m = add(n, x, z, q); q.dim = d; return m; }; street.lamp = function (x, y, z, c, down) { lamp(x, y, z, [c[0] * V.town, c[1] * V.town, c[2] * V.town], down); }; })(street.add, street.lamp); }
    }
    V.gain = V.dazzle = V.town = 1; V.wet = 0; sceneMix = (function (mix) { return function (s) { expose(s); return mix(s); }; })(sceneMix);
    // From the finished 3D picture to what is shown: haze and blur with distance, glow round the lights, and the film's own look.
    function finish(o) {
      var sx = o.sx, sy = o.sy, p;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, size.main); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, size.out.f); gl.blitFramebuffer(0, 0, size.w, size.h, 0, 0, size.w, size.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(empty);
      function pass(p, to, from, un) { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : size.w, to ? to.h : size.h); gl.useProgram(p.p); bindTex(p, "uC", from.t, 0); for (var k in un) set(p, k, un[k]); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      if (V.wet > 0.01) { pass(P.far, size.f1, size.out, { uPx: [1 / size.w, 1 / size.h], uFocus: o.focus }); pass(P.blur, size.f2, size.f1, { uPx: [0.8 / size.f1.w, 0] }); pass(P.blur, size.f1, size.f2, { uPx: [0, 0.8 / size.f1.h] }); }
      gl.useProgram(P.lens.p); bindTex(P.lens, "uFar", size.f1.t, 1);
      pass(P.lens, size.lens, size.out, { uR: o.R.map(function (q) { return q * sx; }), uU: o.U.map(function (q) { return q * sy; }), uD: o.D, uEye: o.eye, uVP: o.vp, uMove: o.move, uFocus: o.focus, uT: o.t % 100, uN: [11, 9, 7, 0][V.level], uAir: V.wet });
      pass(P.bright, size.a1, size.lens, { uPx: [1 / size.w, 1 / size.h], uCut: hdr ? 1.1 : 0.75 });
      pass(P.blur, size.b1, size.a1, { uPx: [1 / size.a1.w, 0] }); pass(P.blur, size.a1, size.b1, { uPx: [0, 1 / size.a1.h] });
      pass(P.bright, size.a2, size.a1, { uPx: [1 / size.a1.w, 1 / size.a1.h], uCut: -2.105 }); pass(P.bright, size.a3, size.a2, { uPx: [1 / size.a2.w, 1 / size.a2.h], uCut: -2.0293 });      // the wide glow and the veil: small pictures, each blurred in one go
      p = P.post; gl.useProgram(p.p); bindTex(p, "uB1", size.a1.t, 1); bindTex(p, "uB2", size.a2.t, 2); bindTex(p, "uB3", size.a3.t, 3);
      pass(p, null, size.lens, { uT: o.t % 100, uFlash: o.flash || 0, uRed: o.red || 0, uSlow: o.slow || 0, uFine: [8, 8, 6, 5][V.level], uDull: hdr ? 0 : 1, uGain: V.gain, uVeil: V.dazzle }); gl.useProgram(P.fx.p); set(P.fx, "uThin", 1.5 * sy / size.h); gl.bindVertexArray(null);
    }
    function skyPass(L, col, s, R2, U2, D, sx, sy, moonC, moonD) {
      gl.useProgram(P.fx.p); set(P.fx, "uThin", 1.5 * sy / size.h);
      var p = P.sky, k, i; gl.useProgram(p.p); for (var u in L) set(p, u, L[u]); set(p, "uR", R2.map(function (q) { return q * sx; })); set(p, "uU", U2.map(function (q) { return q * sy; })); set(p, "uD", D); set(p, "uSun", s.sun); set(p, "uDusk", fair(s) * (s.dusk || 0)); k = SKIES[V.sky]; set(p, "uMoonD", [-Math.cos(k[12] / 57.3) * Math.cos(k[13] / 57.3), Math.sin(k[13] / 57.3), Math.sin(k[12] / 57.3) * Math.cos(k[13] / 57.3)]); set(p, "uMood", [k[14], k[15]]); set(p, "uGo", oz);
      var g = heap.maps[heap.front], g0 = heap.maps[heap.old]; i = 1 + 0.45 * k[3]; set(p, "uAz", heap.az || [0, 1, 1, 0]); set(p, "uFade", g0 ? heap.fade : 0);
      if (g) { set(p, "uSlip", [(heap.at[0] - g.at[0]) / i, (heap.at[1] - g.at[1]) / i]); set(p, "uSlip0", [(heap.at[0] - g0.at[0]) / i, (heap.at[1] - g0.at[1]) / i]); bindTex(p, "uMap", g.t, 0); bindTex(p, "uMap0", g0.t, 1); } gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // Evenings, no two alike. Low cloud: how much, how patchy, how big the patches, how thick, how small a cloud, how drawn out, which way they lie, how ragged. High thin cloud: how much, how big, which way. Then a seed;
    // where the moon is (degrees round from straight across the field, and up; 0 up for none); how much color the last sun puts on the clouds; how far round the sky the warm band reaches; and whether it clears (more than 0) or closes (less) toward the horizon.
    var SKIES = [
      [0.4, 0.75, 0.35, 0.34, 0.17, 0.8, 0.4, 0.6, 0, 0.5, 0.9, 26, 0, 0, 1, 1, 0],
      [0.36, 1, 0.28, 0.18, 0.46, 0.7, 1.1, 0.55, 0.2, 0.5, 0.4, 63, 35, 12.4, 1, 1, 0],
      [0.52, 0.8, 0.3, 0.26, 0.24, 0.6, 0.55, 0.6, 0, 0.5, 0.9, 41, 0, 0, 1, 1, 0.45],
      [0.18, 0.9, 0.26, 0.24, 0.26, 0.6, 0.9, 0.55, 0.4, 0.6, 0.5, 14, 12, 17, 1, 1, -0.2],
      [0, 0, 0.3, 0.3, 0.2, 0.7, 0.3, 0.6, 0.62, 0.5, 0.35, 74, 35, 12.4, 0.9, 1, 0],
      [0.3, 1.1, 0.2, 0.36, 0.15, 0.7, 2.4, 0.62, 0.1, 0.5, 0.9, 33, 0, 0, 1, 1, -0.15],
      [0.6, 0.7, 0.24, 0.3, 0.2, 0.6, 0.7, 0.55, 0, 0.5, 0.9, 52, 0, 0, 0.8, 1, 0.3],
      [0.24, 0.9, 0.45, 0.16, 0.62, 0.6, 0.8, 0.5, 0.35, 0.6, 0.7, 173, -3, 18.5, 1, 1, 0.1],
      [0.1, 0.7, 0.4, 0.24, 0.3, 0.5, 0.2, 0.65, 0.6, 0.45, 2.1, 96, 35, 12.4, 1, 1, -0.15],
      [0.44, 1.2, 0.24, 0.42, 0.13, 0.8, 1.8, 0.66, 0, 0.5, 0.9, 107, 0, 0, 1, 1, -0.1],
      [0.34, 0.8, 0.14, 0.28, 0.3, 0.4, 0.55, 0.6, 0.15, 0.5, 0.9, 129, 20, 15, 1, 1, 0],
      [0.05, 0.8, 0.3, 0.2, 0.28, 0.5, 0.7, 0.6, 0, 0.5, 0.9, 9, 35, 12.4, 1, 1, -0.35],
      [0.46, 1.3, 0.22, 0.3, 0.19, 0.6, 2.8, 0.62, 0, 0.5, 0.9, 140, 0, 0, 1, 1, 0.2],
      [0.22, 1.2, 0.55, 0.36, 0.16, 0.8, 0.4, 0.68, 0.34, 0.42, 0.55, 211, 0, 0, 1, 1, -0.1],
      [0.54, 0.7, 0.4, 0.18, 0.52, 0.5, 1.25, 0.5, 0, 0.5, 0.9, 162, -8, 20, 0.9, 1, 0.25],
      [0.32, 1, 0.22, 0.46, 0.12, 0.7, 0.8, 0.6, 0.2, 0.5, 1, 184, 0, 0, 1, 1, -0.05]
    ], heap = { maps: [], front: 0, old: 1, fade: 0, at: [0, 0], row: -1, sky: -1 }, skyBag = [];
    function nextSky() { if (!skyBag.length) skyBag = SKIES.map(function (k, i) { return i; }).filter(function (i) { return i !== V.sky; }); V.sky = skyBag.splice(Math.floor(Math.random() * skyBag.length), 1)[0]; }
    V.sky = 12; V.cut = (function (cut) { return function (clean) { cut(clean); if (clean) nextSky(); }; })(V.cut);      // a new evening, a new sky
    // The clouds' map. It is drawn whole when a new evening begins and after that in 32 strips, one every third frame, whenever the clouds have moved on far enough: with the wind, and with the miles.
    function puffs() {                                     // the block of noise the clouds are carved from; it repeats on every side
      var n = opts.small ? 64 : 96, t = T.puff = gl.createTexture(), f = gl.createFramebuffer(), p = P.puff, i; heap.maps = []; heap.sky = -1; heap.tex = n;
      gl.bindTexture(gl.TEXTURE_3D, t); gl.texStorage3D(gl.TEXTURE_3D, 5, gl.RGBA8, n, n, n); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R].forEach(function (w) { gl.texParameteri(gl.TEXTURE_3D, w, gl.REPEAT); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, n, n); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(p.p); gl.bindVertexArray(empty);
      for (i = 0; i < n; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, i); set(p, "uZ", (i + 0.5) / n); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.bindVertexArray(null); gl.bindTexture(gl.TEXTURE_3D, t); gl.generateMipmap(gl.TEXTURE_3D);
    }
    function skyMap(s, go, up) {                           // up: how high the camera sees. The map covers what it can see from the kick to the landing and no more, as fine as the picture needs
      var N = 32, k, M = heap.maps, g, i, y0, y1, whole, moved, asp = size.w / size.h, half = Math.atan(Math.max(0.56, 0.47 * asp)), high = Math.tan(Math.min(up, 0.95)) * 1.1 + 0.03, den = Math.min([1, 0.85, 0.85, 0.85][V.level] * size.h, [900, 520, 380, 256][V.level]), top, w, h, p = P.heap;
      if (heap.asp !== asp) { heap.asp = asp; heap.top = 0; } top = Math.max(heap.top, high > 1.25 ? 1.65 : high > 0.8 ? 1.25 : high > 0.5 ? 0.8 : 0.5); w = Math.round(den * (0.5 + 2 * half) / 16) * 16; h = Math.round(den * Math.atan(top) * 1.15 / 8) * 8;
      if (!M.length || heap.w !== w || heap.h !== h) { M.forEach(function (m) { gl.deleteTexture(m.t); gl.deleteFramebuffer(m.f); }); M = heap.maps = [0, 1, 2].map(function () { var t = tex(w, h, gl.RGBA, gl.UNSIGNED_BYTE, gl.RGBA8, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); return { t: t, f: fbo(t), at: [0, 0] }; }); heap.w = w; heap.h = h; heap.top = top; heap.az = [0.28 - half, 0.5 + 2 * half, 0.11 + 0.38 * top, 0.62 * top - 0.11]; heap.sky = -1; }
      if (s.rain + s.snow > 0.98) { if (!heap.wet) { heap.wet = true; nextSky(); if (heap.sky >= 0) heap.sky = V.sky; } } else heap.wet = false;      // behind the rain the weather changes: another sky comes out from it
      heap.at = [s.t % 3600 * 0.0016, go * 0.0006]; g = M[heap.front]; moved = Math.hypot(heap.at[0] - g.at[0], heap.at[1] - g.at[1]); whole = heap.sky !== V.sky || moved > 0.4; heap.fade = Math.max(0, heap.fade - 1 / 32);
      if (whole) { heap.sky = V.sky; heap.row = -1; heap.fade = 0; } else { if (heap.row < 0) { if (moved < 0.02) return; heap.row = heap.wait = 0; } if (heap.wait-- > 0) return; heap.wait = 2; g = M[3 - heap.front - heap.old]; }      // three maps: the one shown, the one before it, still fading out, and the one being drawn
      if (heap.row <= 0) g.at = heap.at.slice(); k = SKIES[V.sky];
      gl.useProgram(p.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, T.puff); set(p, "uN3", 0); set(p, "uAz", heap.az); set(p, "uOff", g.at); set(p, "uSeed", [k[11] * 1.37, k[11] * 0.71]); set(p, "uTex", heap.tex); set(p, "uSteps", [36, 32, 26, 22][V.level]); set(p, "uFine", V.level ? 0 : 1); set(p, "uPix", heap.az[1] / w); set(p, "uLs", unit([-0.24, -0.03, 0.97]));
      set(p, "uK0", k.slice(0, 4)); set(p, "uK1", k.slice(4, 8)); set(p, "uK2", [k[8], k[9], k[10], 34]); set(p, "uK3", [5, 2.5, 0.022, k[16]]);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(empty); gl.bindFramebuffer(gl.FRAMEBUFFER, g.f); y0 = whole ? 0 : Math.floor(heap.row * h / N); y1 = whole ? h : Math.floor((heap.row + 1) * h / N); gl.viewport(0, y0, w, y1 - y0); set(p, "uTile", [0, y0 / h, 1, (y1 - y0) / h]); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!whole && ++heap.row >= N) { i = heap.front; heap.front = M.indexOf(g); heap.old = i; heap.row = -1; heap.fade = 1; }
      gl.bindVertexArray(null); gl.bindTexture(gl.TEXTURE_3D, null);
    }
    function fxPass(L, vp, eye, R2, U2, t) { if (!fxN) return; var p = P.fx; gl.useProgram(p.p); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); set(p, "uVP", vp); set(p, "uCam", eye); set(p, "uRt", R2); set(p, "uUp", U2); set(p, "uFog", L.uFog); set(p, "uFogD", L.uFogD); set(p, "uT", t % 3600); set(p, "uMat", V.mat || [0, 0, 0]); bindTex(p, "uArt", T.art, 0); bindTex(p, "uFolk", T.folk, 1); set(p, "uKeyC", L.uKeyC); set(p, "uSkyA", L.uSkyA); set(p, "uPx", 2 / (size.h * Math.hypot(vp[1], vp[5], vp[9]))); lumps(p, 6);
      function some(a, b) { if (b <= a) return; gl.useProgram(p.p); gl.enable(gl.BLEND); gl.depthMask(false); gl.bindVertexArray(fxVao); gl.bindBuffer(gl.ARRAY_BUFFER, fxBuf); gl.bufferData(gl.ARRAY_BUFFER, fxData.subarray(a * 16, b * 16), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, b - a); }
      if (blasts.length) { some(0, fxCut); blastPass(L, vp, eye, R2, U2); some(fxCut, fxN); } else some(0, fxN); gl.disable(gl.BLEND); gl.depthMask(true); }
    function moonOf(s) { return [0.052, 0.062, 0.092].map(function (q) { return q * (1 - s.rain) * (1 - 0.6 * s.snow) * (1 - 0.7 * s.sun); }); }
    function fair(s) { return Math.max(0, 1 - s.sun - s.rain - s.snow - s.black); }      // how much of this is a clear evening; s.dusk says how late: 1 just after sunset, 0 night
    var MOOND = unit([-0.80, 0.215, 0.56]);

    // Look at the street by itself: whatever lay(street, fx) puts down, seen from eye toward at. For building it, not for playing.
    V.look = function (o) {
      if (!V.ok || !size || !street) return false; var s = { t: o.t || 10, sun: o.sun || 0, rain: o.rain || 0, snow: o.snow || 0, black: o.black || 0, dusk: o.dusk || 0 }, col = sceneMix(s), D = unit([o.at[0] - o.eye[0], o.at[1] - o.eye[1], o.at[2] - o.eye[2]]), R = unit(cross([0, 1, 0], D)), U = cross(D, R), sy = o.sy || 0.47, sx = sy * size.w / size.h, eye = [o.eye[0], o.eye[1], 0], vp; oz = o.eye[2]; vp = mul(persp(sx, sy, 0.25, 900), look(eye, R, U, D));
      clear(); fxN = 0; street.clear(); o.lay(street, fx, s); var L = lightOf(s, col, eye, vp, { uPix: 2 * sy / size.h }), dd = Math.hypot(o.at[0] - o.eye[0], o.at[1] - o.eye[1], o.at[2] - o.eye[2]);
      skyMap(s, oz, Math.asin(D[1]) + Math.atan(sy));
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); street.begin(L, oz); if (V.level < 2 && s.snow < 0.5) street.mirror(L, size.w >> 1, size.h >> 1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, size.main); gl.viewport(0, 0, size.w, size.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); street.draw(L, oz, size.w, size.h); skyPass(L, col, s, R, U, D, sx, sy, moonOf(s), MOOND); fxPass(L, vp, eye, R, U, s.t); street.end();
      finish({ sx: sx, sy: sy, R: R, U: U, D: D, eye: eye, vp: vp, move: [0, 0, 0], focus: [dd + 120, dd + 280], t: s.t, sun: s.sun }); return true;
    };

    // ---------- what stands on the field, out of town-gear.js. Each thing says here where its parts are this moment.
    var GEAR = ["gear-tramp", "gear-tramp-g", "gear-cart", "gear-cart-g", "gear-awning", "gear-wheel", "gear-wreck", "gear-machine", "gear-machine-g", "gear-drum-a", "gear-drum-b", "gear-stage", "gear-stage-g", "gear-sled", "gear-pad", "gear-sled-g", "gear-scrape", "gear-rack", "gear-rack-a", "gear-rack-b", "gear-rack-g", "gear-cam", "gear-lamp", "gear-wire", "gear-blimp", "gear-prop", "gear-spill", "gear-corn", "gear-pot", "gear-shard", "gear-clod", "gear-crumb"], gearOn = [], came = {}, gearUp = { "gear-pad": 10, "gear-wheel": 6.2, "gear-awning": 32.5, "gear-cam": 60, "gear-lamp": 60, "gear-wire": 60, "gear-blimp": 90, "gear-prop": 70, "gear-corn": 10, "gear-pot": 10, "gear-shard": 10, "gear-clod": 10, "gear-crumb": 10 };      // gearUp: how high over the ground town-gear.js builds the ones that hang or fly
    function gearHas() { if (!street) return false; for (var i = 0; i < arguments.length; i++) if (!street.items[arguments[i]]) return false; return true; }
    // Put down one copy of a model. k: four numbers of its own. a, b, c: where its three axes go (down the field, up, to the near side), a tenth of a yard to the unit
    function gear(name, x, y, z, k, a, b, c) {
      var m = street.items[name]; if (!m) return; if (!m.gd) { m.gd = new Float32Array(64); m.gn = 0; m.few = m.n; m.spots.forEach(function (s) { if (s.what === "small from here") m.few = s.q.kind || m.n; }); } if (!m.gn) gearOn.push(m); if ((m.gn + 1) * 16 > m.gd.length) { var e = new Float32Array(m.gd.length * 2); e.set(m.gd); m.gd = e; }
      var d = m.gd, o = m.gn++ * 16, up = gearUp[name] || 0; a = a || [0, 0, 0.1]; b = b || [0, 0.1, 0]; c = c || [0.1, 0, 0]; x -= b[0] * up; y -= b[1] * up; z -= b[2] * up; d[o] = a[0]; d[o + 1] = a[1]; d[o + 2] = a[2]; d[o + 3] = x; d[o + 4] = b[0]; d[o + 5] = b[1]; d[o + 6] = b[2]; d[o + 7] = y; d[o + 8] = c[0]; d[o + 9] = c[1]; d[o + 10] = c[2]; d[o + 11] = z; for (e = 0; e < 4; e++) d[o + 12 + e] = k && k[e] || 0;
    }
    function gearClear() { gearOn.forEach(function (m) { m.gn = 0; }); gearOn.length = 0; }
    // The small parts of a model come last in its list (bolts, hooks, blades of grass, loose popcorn). Once they are about a point of the picture, and on slow computers, the list is cut short of them
    function gearSend(cx, cy, sy) {
      gearOn.forEach(function (m) {
        var d = m.gd, up = gearUp[m.name] || 0, near = 1e9, i, o; for (i = 0; i < m.gn; i++) { o = i * 16; near = Math.min(near, Math.hypot(d[o + 3] + d[o + 4] * up - cx, d[o + 7] + d[o + 5] * up - cy, d[o + 11] + d[o + 6] * up)); }
        m.cut = V.level > 1 || near * 2 * sy / Math.max(300, size.h) > 0.0205; gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, m.gn * 16), gl.DYNAMIC_DRAW);
      });
    }
    function gearDraw(p, L, what) {                        // what: 0 the solid parts, 1 the clear ones and what lies on the grass, 2 into the shadow map
      if (!gearOn.length) return; gl.useProgram(p.p); for (var u in L) set(p, u, L[u]); set(p, "uRank", V.level); set(p, "uZ", oz % 6000); set(p, "uGlass", what === 1 ? 1 : 0); if (what < 2) { bindTex(p, "uArt", T.art, 0); bindTex(p, "uSh", sh.t, 1); }
      if (what === 1) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2); }
      for (var pass = 0; pass < (what === 1 ? 2 : 1); pass++) gearOn.forEach(function (m) { var under = /-g$/.test(m.name); if (what === 1 ? !m.nb || under !== !pass : under || !m.n) return; gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES, what === 1 ? m.nb : what || m.cut ? m.few : m.n, gl.UNSIGNED_INT, what === 1 ? m.n * 4 : 0, m.gn); });
      if (what === 1) { gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND); } gl.bindVertexArray(null);
    }
    // Something thrown up from height y0 at speed vy that bounces twice on the grass at height lie and stays there. bounce: how much of its speed it keeps
    function hop(e, y0, vy, lie, bounce) {
      var g = 11, v = vy, y = y0, left = e, went = 0, i, T; for (i = 0; i < 3; i++) { T = (v + Math.sqrt(Math.max(0, v * v + 2 * g * (y - lie)))) / g; if (left <= T) return { y: y + v * left - g * left * left / 2, t: went + left, on: true, rest: 0, end: 9 }; left -= T; went += T; v = Math.abs(v - g * T) * bounce; y = lie; } return { y: lie, t: went, on: true, rest: 1, end: went };
    }
    // One copy turned: a round the line across the field, b about the upright, then laid flat by c (0 to 1)
    function turned(name, x, y, z, a, b, flat, k) {
      var ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cf = Math.cos(flat * 1.45), sf = Math.sin(flat * 1.45);
      function R(o, h, u) { var u2 = u * ca - h * sa, h2 = u * sa + h * ca, o3 = o * cf - h2 * sf, h3 = o * sf + h2 * cf; return [(o3 * cb + u2 * sb) * 0.1, h3 * 0.1, (u2 * cb - o3 * sb) * 0.1]; }
      gear(name, x, y, z, k || [0, 0, 0, 1], R(0, 0, 1), R(0, 1, 0), R(1, 0, 0));
    }
    // Where each thing touches the grass, for feet(): x, z, half as long, half as wide (less than 0 long: round; less than 0 wide: the shade under it)
    var UNDER = {
      tramp: [[0, 0, -1, -2.55]].concat([0, 1, 2, 3, 4, 5].map(function (i) { var a = i * Math.PI / 3 + 0.25; return [Math.sin(a) * 2.98, Math.cos(a) * 2.98, -1, 0.42]; })),
      cart: [[0, 0.1, 1.15, -0.72], [1.02, -0.42, 0.13, 0.04], [-1.02, -0.42, 0.13, 0.04], [0.86, 0.98, 0.10, 0.04], [-0.86, 0.98, 0.10, 0.04]],
      machine: [[-0.2, 0, 0.5, -0.4], [-0.296, -1.30, 0.03, 0.03], [0.62, 0.88, 0.03, 0.03], [-1.21, 0.88, 0.03, 0.03], [-0.18, -1.17, 0.07, 0.04]],
      drums: [[0, 0, 7, 1.66]], sled: [[0, 0.7, 0.8, -1.0], [1.12, 0.55, 1.55, 0.05], [-1.12, 0.55, 1.55, 0.05]], mortars: [[0, 0, 1.8, -0.3], [0, -1.9, 0.12, 0.98], [0, 1.9, 0.12, 0.98], [-1.25, -1.10, 0.37, 0.25]]
    };
    // h: { f: the flight, t, pulse, ring, GOLD, RED }. Each gives false while its models are still on their way: then the plain shapes further down stand in.
    var gearAt = {
      tramp: function (o, d, h) {                          // the mat goes down with the ball, throws it back up, and shivers
        if (!gearHas("gear-tramp", "gear-tramp-g")) return false; if (!o.done) h.ring(o, 3.35, h.GOLD, h.pulse); feet(d, UNDER.tramp);
        // the ball is counted as landed when it is down at the grass, .42 up: so the mat has to be under it all the way there (1.36: the mat, and half a ball on it)
        var f = h.f, u = f.z - o.z, e = o.t, k = Math.abs(u) < 2.4 && !f.rolling ? clamp(1.36 - f.y, 0, 0.90) / 1.31 : 0, v; if (o.done && came.z !== o.z) { v = u - f.vz * e; came = { z: o.z, at: clamp(v, -1.9, 1.9), hard: Math.abs(v) < 2.5 ? 1 : 0.3 }; }
        if (o.done) k = e < 0.045 ? Math.max(k, 0.66 * came.hard * Math.cos(e / 0.045 * 1.571)) : e < 1.1 ? -0.28 * came.hard * Math.sin((e - 0.045) * 24) * Math.exp(-(e - 0.045) * 4.6) : 0;
        gear("gear-tramp-g", 0, 0, d); gear("gear-tramp", 0, 0, d, [k, o.done ? came.at : clamp(u, -1.9, 1.9), 0, 0]); return true;
      },
      cart: function (o, d, h) {                           // popcorn, and a kettle over it. Hit, it goes up: the awning and two wheels fly off, a tipped box is left
        if (!gearHas("gear-cart", "gear-cart-g", "gear-awning", "gear-wheel", "gear-wreck", "gear-spill", "gear-corn", "gear-pot")) return false; gear("gear-cart-g", 0, 0, d); feet(d, UNDER.cart);
        if (!o.done) { h.ring(o, 2.7, h.GOLD, h.pulse); gear("gear-cart", 0, 0, d, [0, 0, 1, 0]); return true; }
        var e = o.t, a, p; gear("gear-wreck", 0, 0, d, [0, 0, 0.25, 0]);
        p = hop(e, 3.6, 7.5, 0.10, 0.25); a = Math.min(e, p.end) * 5.2; if (p.on) turned("gear-awning", -1.4 * p.t, p.y, d + 4.6 * p.t, a, 0.9, 0);
        [[1, 0.6, 1.6, 6.8, -2.6, 9], [-1, 0.6, -2.4, 5.2, 3.4, -12]].forEach(function (w) { p = hop(e, w[1], w[3], 0.60, 0.42); turned("gear-wheel", w[0] * 1.05 + w[2] * p.t, p.y, d - 0.42 + w[4] * p.t, w[5] * p.t, w[0] * 0.4 * p.t, p.rest); });
        // the kettle comes down in front of it and lies there; popcorn pours out of the case, and what was thrown up comes down all round, kernel by kernel
        p = hop(e, 2.2, 4.4, 0.17, 0.30); a = Math.min(1, p.t / 1.15); turned("gear-pot", 0.2 + 1.35 * a, p.y, d + 0.2 + 1.10 * a, -1.36 + 7.6 * (1 - a), 0.6, 0);
        a = clamp((e - 0.05) / 0.60, 0, 1); a = a * (2 - a); if (a > 0) gear("gear-spill", 0, 0, d, null, [0, 0, 0.1 * (0.40 + 0.60 * a)], [0, 0.1 * a, 0], [0.1 * (0.60 + 0.40 * a), 0, 0]);
        for (var q = 0, n = [90, 64, 30, 0][V.level]; q < n; q++) {
          var h1 = hash(q * 1.31 + 0.2), h2 = hash(q * 1.73 + 0.6), h3 = hash(q * 2.11 + 0.9), h4 = hash(q * 2.57 + 0.4), e1 = e - 0.05 * h4; if (e1 <= 0) continue; p = hop(e1, 1.7 + 0.6 * h4, 1.6 + 5.2 * h3, 0.032, 0.26); var far = (1 - Math.exp(-1.5 * p.t)) / 1.5, v = 0.9 + 4.2 * h2, a1 = h1 * 6.2832;
          turned("gear-corn", (h4 - 0.5) * 1.3 + Math.cos(a1) * v * far, p.y, d + (h3 - 0.5) * 1.8 + (Math.sin(a1) * v + 1.5) * far, h2 * 6.28 + (h1 - 0.5) * 26 * p.t, h3 * 6.28, 0, [0, 0, 0, p.rest ? 0 : 1]);
        }
        return true;
      },
      machine: function (o, d, h) {                        // two wheels turning against each other, and the ball goes between them. It kicks back as one leaves
        if (!gearHas("gear-machine", "gear-machine-g")) return false; if (!o.done) h.ring(o, 2.1, h.GOLD, h.pulse); feet(d, UNDER.machine);
        var got = h.f.grip && h.f.grip.o === o, back = o.done && !got ? 0.22 * Math.exp(-o.t * 7) : 0; gear("gear-machine-g", 0, 0, d); gear("gear-machine", 0, 0, d - back, [(got ? h.t * 60 : h.t * 6) % 6.28318, got ? 1 : 0.06, got ? -1 : 0, 0]);
        fx(0.13, 1.078, o.z - back - 0.562, 0.075, 0, got ? [1, 0.2, 0.08] : [0.25, 1, 0.35], 0.35, 0); if (got || (o.done && o.t < 0.5)) fx(0, 1.86, o.z - back, 1.4, 0, [1, 0.55, 0.15], got ? 0.45 : 0.6 * (1 - o.t * 2), 0); return true;
      },
      drums: function (o, d, h) {                          // four of them on a low stage. One that is struck drops, jumps, and its head shivers
        if (!gearHas("gear-drum-a", "gear-drum-b", "gear-stage", "gear-stage-g")) return false; var lit = 0, q, D = K.DRUM; gear("gear-stage-g", 0, 0, d); feet(d, UNDER.drums);
        for (q = 0; q < D.n; q++) {
          var z = (q - (D.n - 1) / 2) * D.gap, e = o.hit && o.hit[q] !== undefined ? o.hit[q] : 9, wob = e < 0.9 ? Math.sin(e * 44) * 0.13 * Math.exp(-e * 5) : 0, y = e < 0.8 ? 0.11 * Math.max(0, Math.sin((e - 0.05) * 8)) * Math.exp(-e * 3) - 0.04 * Math.exp(-e * 24) : 0; if (e < 3) lit = Math.max(lit, Math.exp(-e * 2.2));
          if (!q && !o.done) h.ring(o, 2.7, h.GOLD, h.pulse); gear(q % 2 ? "gear-drum-a" : "gear-drum-b", 0, y, d + z, [e, wob, -2, 0]); if (e < 0.35) fx(0, 1.5, o.z + z, 2.2, 0, h.GOLD, 0.45 * (1 - e / 0.35), 0);
        }
        gear("gear-stage", 0, 0, d, [lit, 0, 0, 0]); return true;
      },
      sled: function (o, d, h) {                           // shoved along on its runners. Its shields give one after another, and it leaves two torn tracks
        if (!gearHas("gear-sled", "gear-pad", "gear-sled-g", "gear-scrape", "gear-clod", "gear-crumb")) return false; if (!o.done) h.ring(o, 2.3, h.RED, h.pulse * 0.8);
        for (var i = 0, n = o.done ? [40, 30, 12, 0][V.level] : 0; i < n; i++) {
          var h1 = hash(i * 1.37 + 0.3), h2 = hash(i * 1.91 + 0.7), h3 = hash(i * 2.33 + 0.1), h4 = hash(i * 2.87 + 0.8), at = 0.012 + 0.20 * h1 * h1, p = o.t - at; if (p <= 0) continue; p = hop(p, 0.02, 1.7 + 3.7 * h3, 0.020, 0.22); var w = (i % 2 ? 1 : -1) * 1.12, z0 = d + (i % 3 ? -1.1 + 0.9 * h2 : 1.2 + 0.9 * h2) + 0.9 * at * 2.4, lump = i % 5 < 2, big = lump ? 0.06 + 0.07 * h4 * h4 : 0.085 + 0.05 * h4, a = h2 * 6.28 + (h1 - 0.5) * 30 * p.t, b = h4 * 6.28, ca = Math.cos(a) * big, sa = Math.sin(a) * big, cb = Math.cos(b), sb = Math.sin(b);
          gear(lump ? "gear-clod" : "gear-crumb", w + (h4 - 0.5) * 2.6 * p.t, p.y, z0 + (0.4 + 2.8 * h2) * p.t, [0, 0, 0, p.rest ? 0 : 1], [ca * sb, -sa, ca * cb], [sa * sb, ca, sa * cb], [cb * big, 0, -sb * big]);
        }
        var u = o.done ? Math.min(1, o.t * 2.4) : 0, k = 0.9 * (1 - (1 - u) * (1 - u)), up = o.done ? 0.055 * Math.abs(Math.sin(o.t * 15)) * Math.exp(-o.t * 5) : 0, nod = o.done ? 0.03 * Math.sin(o.t * 15) * Math.exp(-o.t * 5) : 0; gear("gear-sled-g", 0, 0, d + k); feet(d + k, UNDER.sled);
        if (k > 0.02) gear("gear-scrape", 0, 0, d - 1.22, [0, o.look * 9, 0, 0], [0, 0, 0.1 * (k + 0.17)]); gear("gear-sled", 0, up, d + k, null, [0, -nod * 0.1, 0.1], [0, 0.1, nod * 0.1]);
        for (var q = -1; q < 2; q++) { var e = o.done ? o.t - Math.abs(q) * 0.05 - (q > 0 ? 0.05 : 0) : -1, a = e > 0 ? 0.58 * Math.sin(Math.min(1.571, e * 20)) * Math.exp(-e * 2.7) * (0.72 + 0.28 * Math.cos(e * 15)) : 0, c = Math.cos(a) * 0.1, s = Math.sin(a) * 0.1; gear("gear-pad", q * 1.02, 1.0 + up, d + k + 0.27, [0, 0, 0, Math.min(1, a * 1.5)], [0, -s, c], [0, c, s]); } return true;
      },
      mortars: function (o, d, h) {                        // ten tubes in a fan. Foil over them till they go, then rags, smoke and a glow down inside
        if (!gearHas("gear-rack", "gear-rack-a", "gear-rack-b", "gear-rack-g")) return false; if (!o.done) h.ring(o, 2.4, h.GOLD, h.pulse); var k = o.done ? 0.030 * Math.exp(-o.t * 5) * Math.sin(o.t * 46) : 0, fired = o.done && o.t > 0.02, i = [o.done ? 3.0 * Math.exp(-o.t * 1.4) : 0, !o.done && Math.sin(h.t * 7) > 0 ? 1 : 0.04, 0, 0], a = [0, k * 0.1, 0.1], b = [0, 0.1, -k * 0.1];
        gear("gear-rack-g", 0, 0, d); feet(d, UNDER.mortars); gear("gear-rack", 0, 0, d, i, a, b); gear(fired ? "gear-rack-b" : "gear-rack-a", 0, 0, d, i, a, b); if (!o.done) fx(-1.15, 0.50, o.z - 1.35, 0.16, 0, [1, 0.12, 0.06], i[1] * 0.8, 0);
        if (fired && o.t < 4 && V.level < 3) for (var q = 0; q < 20; q++) { var g = q >> 1, an = (g - 4.5) / 4.5 * 0.349, u = (o.t * 0.8 + (q & 1) * 0.5 + hash(g + 0.3)) % 1, c = 0.150 - 0.10 * h.black; if (o.t < 0.5 && u > o.t * 0.8 + 0.12) continue; fx(-0.10 * u + 0.05 * Math.sin(u * 5 + g), 0.22 + Math.cos(an) * 1.72 + u * 1.05, o.z + (g - 4.5) * 0.355 + Math.sin(an) * 1.72 + 0.10 * Math.sin(u * 4 + g * 2) + 0.22 * u, 0.09 + 0.26 * u, 22, [c, c, c], 0.75 * (1 - u) * Math.min(1, u * 7) * Math.exp(-o.t * 0.5), 1, null, hash(q + 0.7), 1, 0); }
        return true;
      },
      blimp: function (o, d, h) {                          // it gives as the ball comes down on it, and springs back; its nose goes slowly up and down
        if (!gearHas("gear-blimp", "gear-prop")) return false; var t = h.t, e = o.done ? o.t : 9, give = e < 1.6 ? Math.exp(-e * 3.2) * Math.cos(e * 15) : 0, y = o.y + Math.sin(t * 0.7 + o.ph) * 0.22 - 1.1 * Math.exp(-e * 2.2) * Math.sin(Math.min(1, e * 5) * 1.57), w = 0.05 * Math.sin(t * 0.5 + o.ph) + (e < 2 ? 0.10 * Math.exp(-e * 2) * Math.sin(e * 9) : 0), c = Math.cos(w), s = Math.sin(w), X = -1.5, q = 1 - 0.20 * give;
        function on(x, up, z) { return [X + x, y + up * c * q + z * s, d - up * s * q + z * c]; }
        gear("gear-blimp", X, y, d, null, [0, s * 0.1, c * 0.1], [0, c * 0.1 * q, -s * 0.1 * q], [0.1 * (1 + 0.10 * give), 0, 0]); [-1, 1].forEach(function (g) { var p = on(g * 1.18, -2.00, -1.68); gear("gear-prop", p[0], p[1], p[2], [t * g * 7.3 % 6.28318, 0, 0, 0], [0, s * 0.1, c * 0.1], [0, c * 0.1, -s * 0.1]); });
        var n = on(0, 0.30, 7.2), l = on(0, 0.30, -7.08), b = on(0, -1.86, -2.2), near = clamp(1.4 - d / 90, 0.35, 1), k1 = Math.sin(t * 5) > 0.7 ? 1 : 0.08, k2 = Math.sin(t * 5 + 2) > 0.6 ? 1 : 0.10; [[n, [1, 0.95, 0.85], 0.7], [l, [1, 0.95, 0.85], k1], [b, [1, 0.12, 0.06], k2]].forEach(function (g) { fx(g[0][0], g[0][1], g[0][2] + oz, 0.30, 0, g[1], g[2], 0); fx(g[0][0], g[0][1], g[0][2] + oz, 0.07, 0, g[1], g[2] * 3, 0); });
        if (!o.done) fx(X - 3.4, y + 0.3, o.z, 8.6, 0, h.GOLD, (0.07 + 0.05 * h.pulse) * near, 0); var up = o.y + 2; flat(X, 0.007, o.z, 1, 21, [0, 0, 0], 0.35 * (1 - 0.6 * h.black), 1, [1.95, 6.4, 1.15]); flat(X - up * 0.575, 0.007, o.z + up * 0.425, 1, 21, [0, 0, 0], 0.20 * (1 - 0.8 * h.black), 1, [1.7, 6.0, 1.7]); return true;      // its shadow: a broad one straight under it, and a weaker one thrown aside by the near bank
      },
      camera: function (o, d, h) {                         // it swings on its wires when it is struck, and stays level until then
        if (!gearHas("gear-cam", "gear-lamp", "gear-wire")) return false; var t = h.t, e = o.done ? o.t : 9, sw = e < 4 ? Math.exp(-e * 0.9) : 0, z = d + sw * Math.sin(e * 6.5) * 1.5, y = o.y + Math.sin(t * 1.1 + o.ph) * 0.10 + sw * 0.4 * Math.sin(e * 11), a = sw * Math.sin(e * 6.5) * 0.6, c = Math.cos(a), s = Math.sin(a), dead = o.done && !(Math.sin(e * 40) > 0.3 && e < 0.6), on = dead ? 0 : Math.sin(t * 6) > -0.2 ? 1 : 0.25;
        gear("gear-cam", 0, y, z, [0, on, 0, 0], [0, -s * 0.1, c * 0.1], [0, c * 0.1, s * 0.1]);
        function dot(x, yy, zz) { return Math.hypot(x - h.cx, yy - h.cy, zz) * 2 * h.sy / Math.max(300, size.h); }      // how much of a yard a point of the picture covers out there
        var lx = 0.115, ly = y - 0.215 * c - 0.02 * s, lz = z - 0.02 * c * 1 + -0.215 * s, k = Math.max(1, 2.7 * dot(lx, ly, lz) / 0.044) * 0.1; gear("gear-lamp", lx, ly, lz, [0, on, 0, 0], [0, 0, k], [0, k, 0], [k, 0, 0]);
        // the wires: from each pulley up to a corner of the stadium, pulled out of one straight piece each, and never thinner than a point of the picture
        [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (g) {
          var x1 = g[0] * 1.02, z1 = z + g[1] * c * 1.02 + 0.65 * s, y1 = y + 0.65 * c - g[1] * s, x2 = g[0] * 44, y2 = o.y + 27, z2 = d + g[1] * 40, n, N = 14; function at(u) { u = u * u * (0.4 + 0.6 * u); return [lerp(x1, x2, u), lerp(y1, y2, u) - 4 * u * (1 - u), lerp(z1, z2, u)]; }
          for (n = 0; n < N; n++) { var p = at(n / N), q = at((n + 1) / N), v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], r = Math.max(0.010, 0.70 * dot((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2)) * 0.1, wl = 0.20 - 0.12 * h.black; fx((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2 + oz, 0.009, 23, [wl, wl, wl * 1.03], 0.85 * Math.pow(1 - (n + 0.5) / N, 0.6), 1, [v[0] * 1.3, v[1] * 1.3, v[2] * 1.3]); }
        });
        if (on) fx(lx + 0.05, ly + 0.02, lz + oz, 0.16, 0, [1, 0.10, 0.05], on * 0.40, 0); if (!o.done) fx(0, 0.05, o.z, 1.1, 15, h.RED, 0.26 + 0.08 * h.pulse, 0, null, 1); flat(0, 0.007, z + oz, 1, 21, [0, 0, 0], 0.50 * (1 - 0.6 * h.black), 1, [0.30, 0.30, 0.42]); return true;
      }
    };

    // ---------- one frame. s: the flight f, mode ("tee", "fly", "down"), and what is going on
    V.draw = function (s, dt, wdt) {
      if (!V.up()) return false;
      if (!V.ok || !size || gl.isContextLost()) return false;
      var f = s.f, i, j, o, t = s.t, col = sceneMix(s), GOLD = [1, 0.62, 0.05], ease = cam.cut ? 1 : 1 - Math.exp(-dt * 9), asp = size.w / size.h;
      if (wdt === undefined) wdt = dt; V.tick(wdt > 0 ? wdt : s.stop ? dt * 0.35 : 0, blasts.length && blasts[blasts.length - 1].rt < 1.4 ? dt : 0);
      burnOn(dt, wdt); sky.rain = s.rain; sky.snow = s.snow;
      // The camera stands on the near sideline and looks across the field and a little downfield, so the ball crosses the picture
      // from left to right and what it is coming to is ahead of it. Each shot is set by what is where in the frame: the spot on
      // the grass under the ball sits at (gx, gy), and it backs off (dd) until the ball fits as well.
      var fast = clamp((f.speed - 18) / 28, 0, 1), tall = asp < 1, q = {}, by0 = Math.max(0, f.y), snapTo = cam.cut || cam.dd === undefined, k0;
      q.sy = 0.47; q.pitch = -0.045; q.ay = 0;
      // Where he stands at the tee. The still picture that waits there while all this loads (hang-time.js, SHOTS) is cut to the window out of its middle. So the camera keeps to one place for every window of a kind, upright,
      // nearly square or wide: a wider one shows more to the sides, a taller one more above and below, and nothing moves when the real picture takes over. gx and gy are shares of the picture: that is why they go by its shape.
      var teeCam = asp < 0.91 ? [-0.40, -0.80 * Math.max(1, asp / 0.87)] : asp < 4 / 3 ? [-0.36, -0.63 * asp] : [-0.864 / asp, -0.66];
      if (s.mode === "fly" && s.swing > 0) { q.yaw = 0.60; q.gx = teeCam[0] * 0.9; q.gy = teeCam[1] * 0.95; q.dd = 6.4; q.pitch = -0.015; q.sy = 0.42; }      // in close for the kick
      else if (s.mode === "fly") {
        // Turned to look on down the field, more so on a narrow screen, so that the place it is coming down is in the picture nearly a second before it does.
        // How far off it stands is settled once for each hop, by how high the ball will go, which is known the moment it is sent up: it draws back in one easy move, and comes in again slowly, so that it does not go in and out with every hop.
        // What the ball does in between it follows by rising and sinking with it (gy: where the grass under the ball is), and it looks a little ahead, by as much as it takes to get there. In a dive it leans in.
        var cdt0 = wdt === 0 ? 0 : dt, lens9 = tall ? AIR.tall : AIR, halfY = Math.max(q.sy, 0.56 / asp), upTo = f.vy > 0 && !f.grip && !f.rolling ? f.vy * f.vy / (2 * K.G) : 0, next0 = Math.max(0, by0 + f.vy * AIR.ahead - (f.diving ? 3 : 1) * K.G / 2 * AIR.ahead * AIR.ahead);
        cam.top = Math.max(snapTo || f.t < 0.1 ? 0 : by0 + ((cam.top || 0) - by0) * Math.exp(-cdt0 * AIR.keep), by0 + upTo);
        q.yaw = lens9.yaw + 0.10 * fast; q.pitch = tall ? -0.080 : -0.055; q.gx = lens9.gx;
        q.dd = Math.max(f.last ? tall ? 12 : 10.6 : lens9.base + fast * lens9.fast, (cam.top + 1.2) / (halfY * (AIR.up - AIR.low))) * (f.diving && !f.last ? AIR.lean : 1);
        q.gy = Math.max(AIR.low, Math.min(-0.60, AIR.up - (next0 + 0.4) / (halfY * (cam.dd || q.dd))));
        if (f.last) { q.gx = tall ? 0.06 : -0.10; q.gy = tall ? -0.36 : -0.40; }      // the ball near the middle and a step farther off, so that he and the whole of the ring are in the picture while he runs in
      } else if (s.mode === "down") { q.yaw = 0.36 + Math.min(0.34, s.age * 0.13); q.gx = tall ? -0.08 : asp < 1.8 ? 0 : 0.16; q.gy = tall ? -0.66 : -0.42; q.dd = tall ? 10.6 : 9.5; q.pitch = -0.09; }
      else { q.yaw = 0.60 + 0.012 * Math.sin(t * 0.3); q.gx = s.slots && asp > 1.2 ? -0.76 : teeCam[0]; q.gy = teeCam[1]; q.dd = 7.4; q.pitch = -0.015; q.sy = 0.42; }
      for (k0 in V.peek || {}) q[k0] = V.peek[k0];
      var swings = s.mode === "fly" && s.swing > 0, rate = { sy: 5, pitch: 3, ay: 6, yaw: 2.6, gx: f.last ? 4.5 : 3, gy: f.last ? 5 : 6, dd: s.mode !== "fly" || swings ? 4.5 : f.last ? 4.5 : q.dd > cam.dd ? AIR.out : f.diving ? AIR.dive : AIR.in }, cdt = wdt === 0 && s.mode !== "tee" ? 0 : dt, going = swings ? 0 : f.speed;      // in a stop the camera stops too
      // While the ball is up each of them hangs on a spring that does not swing past, so that every move sets off gently and arrives gently
      var go9 = cam.go || (cam.go = {}); for (k0 in q) {
        var x9 = cam[k0] - q[k0], w8 = 2 * rate[k0], e9 = Math.exp(-w8 * cdt), n8 = (go9[k0] || 0) + w8 * x9, c8 = cam[k0];
        if (snapTo) { cam[k0] = q[k0]; go9[k0] = 0; }
        else if (s.mode !== "fly" || swings) { cam[k0] = lerp(c8, q[k0], 1 - Math.exp(-cdt * rate[k0])); if (cdt > 0) go9[k0] = (cam[k0] - c8) / cdt; }
        else { cam[k0] = q[k0] + (x9 + n8 * cdt) * e9; go9[k0] = (n8 - w8 * (x9 + n8 * cdt)) * e9; }
      }
      if (snapTo) { cam.v = f.speed; cam.lag = 0; cam.lead = 0; cam.roll = 0; cam.punch = 0; knock = [0, 0]; }
      if (s.mode === "fly" && !swings) cam.dd = Math.max(cam.dd, (by0 + 1.2) / ((asp < 1.19 ? 0.56 / asp : cam.sy) * (0.80 - cam.gy)));      // the ball never goes out at the top, whatever happens to it
      var leap = (cam.lead || 0) * (1 - Math.exp(-cdt * 15)); cam.lead = (cam.lead || 0) - leap;      // struck, the ball is let go: it leaps ahead, and the camera has to catch up
      cam.lag = clamp((cam.lag + leap + (s.mode === "fly" ? going - cam.v : 0) * cdt) * Math.exp(-cdt * (s.calm ? 2.4 : 1.9)), -6, 9); cam.v = lerp(cam.v, going, 1 - Math.exp(-cdt * (going < cam.v ? 10 : 6)));       // a boost throws the ball ahead of the camera for a moment; and when the ball is stopped the camera runs on a little and settles, and is not jerked to a halt
      cam.punch = (cam.punch || 0) * Math.exp(-dt * 5.5); cam.push = snapTo ? 0 : lerp(cam.push || 0, cam.punch, 1 - Math.exp(-dt * 30)); cam.roll = (cam.roll || 0) * Math.exp(-dt * 4.5);
      real += dt; knock = knock.map(function (k) { return k * Math.exp(-dt * 13); });
      var sy = cam.sy, sx = sy * asp; if (sx < 0.56) { sx = 0.56; sy = sx / asp; }
      // How big the ball is drawn in flight. Farther off it is drawn bigger, so that it can be followed, but by less than the distance takes away; and low down, where there are men to measure it by, by still less: it is a ball there, not a balloon
      var high8 = clamp((by0 - 3) / 8, 0, 1), ballK = 0.60 * (tall ? lerp(1.10, 1.30, high8) : lerp(1, 1.08, high8)) * Math.pow(Math.max(1, cam.dd / 10.5), lerp(0.45, 0.80, high8));
      var near = cam.dd * (1 - 0.10 * cam.push), jig = (s.shake || 0) * 0.0020 * sy * near, w1 = Math.sin(real * 61) * 0.6 + Math.sin(real * 97 + 1) * 0.4, w2 = Math.sin(real * 73 + 2) * 0.6 + Math.sin(real * 109) * 0.4, roll = cam.roll + (s.shake || 0) * 0.0006 * Math.sin(real * 53);      // a push in, not a zoom, so it works on a narrow screen; and the shake is a share of the picture, near or far
      var D = [-Math.cos(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.sin(cam.yaw) * Math.cos(cam.pitch)], R = unit(cross([0, 1, 0], D)), U = cross(D, R), az = f.z - (cam.lag < 0 ? 2.5 * (Math.exp(cam.lag / 2.5) - 1) : cam.lag), ox0 = cam.gx * sx * near - w1 * jig + knock[0] * 2 * sy * near, oy0 = cam.gy * sy * near - w2 * jig + knock[1] * 2 * sy * near;
      cam.x = -D[0] * near - R[0] * ox0 - U[0] * oy0; cam.y = Math.max(0.55, cam.ay - D[1] * near - R[1] * ox0 - U[1] * oy0); cam.z = az - D[2] * near - R[2] * ox0 - U[2] * oy0;
      var cx = cam.x, cy = cam.y, cut = snapTo; cam.cut = false; oz = cam.z;
      var cr = Math.cos(roll), sr = Math.sin(roll), R2 = [R[0] * cr + U[0] * sr, R[1] * cr + U[1] * sr, R[2] * cr + U[2] * sr], U2 = [U[0] * cr - R[0] * sr, U[1] * cr - R[1] * sr, U[2] * cr - R[2] * sr];
      var eye = [cx, cy, 0], view = look(eye, R2, U2, D), vp = mul(persp(sx, sy, 0.25, 1300), view); V.vp = vp; V.oz = oz;
      var move = cut || !was.t || dt <= 0 ? [0, 0, 0] : [cx - was.x, cy - was.y, oz - was.z]; was = { t: 1, x: cx, y: cy, z: oz };
      bits.forEach(function (b) { if (b.near && b.t >= 0) { b.x += move[0]; b.y += move[1]; b.z += move[2]; } });      // popcorn that comes past the lens

      // ---- what is on the field
      clear(); fxN = 0; bigN = 0;
      gearClear(); flats.on = true; flats.n = flats.nf = 0;
      var glow = s.hot > 1 ? 0.10 + 0.05 * s.hot : 0, tin = 0, RED = [1, 0.07, 0.04], PAD = [0.62, 0.36, 0.035], STEEL = [0.30, 0.30, 0.32];
      var END = f.road && f.road.length ? f.road[0].b : 1e9, zE = Math.min(300, END - oz);
      if (zE > -60) {
        for (i = -1; i < 2; i += 2) for (j = 0; j < BOWL.length - 1; j++) { if (i > 0 && cx > 29) continue; var a = BOWL[j], b = BOWL[j + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = a[2], off = i > 0 ? 7 : 0; if (k) face([i * a[0], a[1], -110], [i * a[0], a[1], zE], [i * b[0], b[1], zE], [i * b[0], b[1], -110], k, -i * (oz - 110 + off), -i * (oz + zE + off), a[3] || 0, k === 2 ? len + (a[3] || 0) : 1); }
        if (END - oz < 380) {                              // the open end: the stands stop, and a board stands over the way out
          // a wall a yard high up the edge of each stand, its top, and the end of the roof
          [[31, 1.35, 53, 15], [50, 19.6, 74, 37]].forEach(function (e, n) { var x0 = -e[0], y0 = e[1], x1 = -e[2], y1 = e[3], z1 = zE + 0.34, h = 1.12, l = Math.hypot(x1 - x0, y1 - y0); face([x0, y0 - 0.2, zE], [x1, y1 - 0.2, zE], [x1, y1 + h, zE], [x0, y0 + h, zE], 8, 0, l, 0.95, 0.95); face([x0, y0 + h, zE], [x1, y1 + h, zE], [x1, y1 + h, z1], [x0, y0 + h, z1], 8, 0, l, 1.5, 1.5); face([x0, n ? 18.8 : 0, zE], [x0, n ? 18.8 : 0, z1], [x0, y0 + h, z1], [x0, y0 + h, zE], 8, 0, 0.3, 1.25, 1.25); });
          face([-60, 42.9, zE], [-78, 41, zE], [-78, 42.2, zE], [-60, 44.2, zE], 11, zE + oz, zE + oz + 18, 0, 1);
          for (j = 0; j < 9; j++) if (BOWL[j][2]) face([-BOWL[j][0], BOWL[j][1], zE + 0.33], [-BOWL[j + 1][0], BOWL[j + 1][1], zE + 0.33], [-78, BOWL[j + 1][1], zE + 0.33], [-78, BOWL[j][1], zE + 0.33], 15, 0, 1, 0, 1);
          // a pipe rail on top of each sloping wall. Far off a pipe is thinner than a point of the picture: there it is drawn a little wider and darker, so that it stays a line and does not crawl
          var pw = clamp(Math.hypot(50, zE) * [0.0008, 0.00095, 0.0012, 0.0016][V.level], 0.05, 0.22), pc = 0.30 - 0.10 * clamp((pw - 0.05) / 0.12, 0, 1), PIPE = [pc, pc, pc * 1.06];
          // the stairs: a tower under the end of the roof, open on the three sides that can be seen
          var ts = zE + 0.36, te = zE + 5.36; face([-60, 0, ts], [-60, 0, te], [-60, 39.4, te], [-60, 39.4, ts], 18, 0, 5, 0, 0); face([-60, 0, ts], [-74, 0, ts], [-74, 39.4, ts], [-60, 39.4, ts], 18, 0, 14, 1, 1); face([-60, 0, te], [-74, 0, te], [-74, 39.4, te], [-60, 39.4, te], 18, 0, 14, 2, 2);
          // the video board: the screen, its name over it, the cabinet, three columns, and a walk along the bottom with a rail
          var ve = END - oz + 11, DK = [0.05, 0.05, 0.055], GR = [0.11, 0.11, 0.12]; face([-68, 15, ve], [-37, 15, ve], [-37, 31, ve], [-68, 31, ve], 17, 0, 1, 1, 0); face([-68, 31.3, ve + 0.2], [-37, 31.3, ve + 0.2], [-37, 33.9, ve + 0.2], [-68, 33.9, ve + 0.2], 14, 0, 1, 0, 1);
          face([-36.9, 14.8, ve + 1.97], [-68.1, 14.8, ve + 1.97], [-68.1, 33.95, ve + 1.97], [-36.9, 33.95, ve + 1.97], 16, 0, 31.2, 0, 19.15); face([-68.1, 14.08, ve - 0.27], [-36.9, 14.08, ve - 0.27], [-36.9, 14.08, ve + 1.98], [-68.1, 14.08, ve + 1.98], 8, 0, 31, 0.32, 0.32); face([-68.1, 14.83, ve - 0.02], [-36.9, 14.83, ve - 0.02], [-36.9, 14.83, ve + 1.96], [-68.1, 14.83, ve + 1.96], 8, 0, 31, 0.22, 0.22); put(M.box, [31.2, 0, 0], [0, 19.1, 0], [0, 0, 1.7], -52.5, 24.4, ve + 1.1, [0.03, 0.03, 0.034], 5); [-64, -55, -46.4].forEach(function (g) { put(M.box, [1.1, 0, 0], [0, 15.2, 0], [0, 0, 1.1], g, 7.5, ve + 1.2, GR, 5); });
          put(M.box, [31, 0, 0], [0, 0.18, 0], [0, 0, 1.5], -52.5, 14.2, ve + 0.5, GR, 5); [15.2, 14.75].forEach(function (g) { put(M.box, [31, 0, 0], [0, pw, 0], [0, 0, 0.05], -52.5, g, ve - 0.22, PIPE, 5); }); for (j = 0; j < 14; j += V.level > 1 ? 2 : 1) put(M.box, [pw, 0, 0], [0, 1, 0], [0, 0, 0.05], -68 + j * 2.38, 14.7, ve - 0.22, PIPE, 5);
          [[-64, -55], [-55, -46.4]].forEach(function (g) { [[3, 12.5], [12.5, 3]].forEach(function (h) { var dx = g[1] - g[0], dy = h[1] - h[0], l = Math.hypot(dx, dy); put(M.box, [dx, dy, 0], [-dy / l * 0.22, dx / l * 0.22, 0], [0, 0, 0.22], (g[0] + g[1]) / 2, 7.75, ve + 1.2, DK, 5); }); });
        }
        for (var lz0 = Math.floor((oz - 100) / 44) * 44 + 22; lz0 < Math.min(oz + 300, END - 4); lz0 += 44) for (i = -1; i < 0; i += 2) {
          var bz = lz0 - oz, on = 1 - 0.93 * s.black, ahead = (cx + 72) * Math.cos(cam.yaw) + bz * Math.sin(cam.yaw), seen = ahead > 0 && Math.abs(bz * Math.cos(cam.yaw) - (cx + 72) * Math.sin(cam.yaw)) < ahead * sx * 1.15 + 26;      // a bank that is out of the picture is not built
          if (seen) put(M.pole, [0.5, 0, 0], [0, 12.7, 0], [0, 0, 0.5], i * 73, 41.3, bz, [0.06, 0.06, 0.07], 5);
          if (seen) [-2, 2].forEach(function (g) { put(M.box, [0, 0, 0.22], [i * -1.2, 5.2, 0], [0.22, 0, 0], i * 72.35, 53.9, bz + g, [0.06, 0.06, 0.07], 5); }); for (j = 0; seen && j < 3; j++) put(M.box, [0, 0, 8.6], [0, 0.26, 0], [0.26, 0, 0], i * (72.2 - j * 0.378), 52.3 + j * 1.7, bz, [0.06, 0.06, 0.07], 5);      // three arms on two uprights
          for (j = 0; seen && j < 15; j++) put(M.pad, [0.3, 0, 0], [0, 0.70, 0], [0, 0, 0.74], i * (71.78 - (j / 5 | 0) * 0.378), 52.3 + (j / 5 | 0) * 1.7, bz + (j % 5 - 2) * 1.65, [0.22 + 0.78 * on, 0.22 + 0.75 * on, 0.22 + 0.68 * on], 4, null, 7 * on);
          fx(i * 71.45, 54, lz0, 16, 40, [0, 1, hash(lz0 * 0.37)], V.dazzle * on * on, 0); if (s.rain + s.snow > 0.05) fx(i * 70.9, 54 - 19, lz0, 19, 41, [0, 1, f.speed * (s.snow > s.rain ? 0.2 : 0.0104)], 1.1 * (s.rain + s.snow) * on * on, 0, null, s.snow > s.rain ? 1 : 0, 1.25);
        }
        watched = [f.x, f.y, f.z - oz];                    // where the people in the stands look
        for (i = 0; i < 230; i++) {                        // the home sideline: the team, the coaches, and the people with cameras
          var id = Math.floor(oz / 1.15) + 230 - i - 46, pz = id * 1.15 + (hash(id) - 0.5) * 0.7, hs = hash(id * 1.37 + 0.2), crew = hash(Math.floor(pz / 34) * 1.7 + 0.3); if (hs > (crew < 0.70 ? 0.80 : 0.22) || pz - oz > 210 || pz > END - 6) continue;
          var hk = hash(id * 2.3 + 0.7), wh = crew < 0.70 ? Math.floor(hk * 13) : 10 + Math.floor(hk * 6), br = 0.95 - 0.55 * s.black, hop = s.cheer * Math.abs(Math.sin(t * 7 + hk * 9)) * 0.35, sx9 = -28.9 - 1.5 * hash(id * 3.1);
          if (wh < 10) { var b14 = Math.floor(id / 14); benched(((id * 5 + b14 * 10) % 14 + 14) % 14, sx9 + 0.35, pz, hk, s, f, t); continue; } benched(16 + (crew < 0.70 ? wh - 10 : [3, 4, 3, 2, 3, 1][wh - 10]), sx9 + 0.35, pz, hk, s, f, t); continue;      // the team: no man twice within twelve yards; coaches among them, photographers where they are not
          if (s.cheer > 0.3 && wh < 10 && hk * 7 % 1 < s.cheer) wh = hk * 3 % 1 < 0.5 ? 5 : 8; fx(sx9, 0.05, pz, 0.75, 12, [0, 0, 0], 0.5, 1); fx(sx9, 1.55 + hop, pz, 1.55, 6, [br, br, br], 1, 1, null, wh, 0.5, 1 + hk * 40);
        }
        for (i = Math.floor((oz - 40) / 17); i * 17 < oz + 190; i++) if (hash(Math.floor(i * 17 / 34) * 1.7 + 0.3) <= 0.70 && i * 17 <= END - 18) for (j = 0; j < 2; j++) if (hash(i * 3.3 + j) < 0.75) benched(14 + j, -29.88, i * 17 + 6 + (j ? 0.55 : -2.0) + 1.45 * hash(i * 1.9 + j * 5), hash(i * 5.1 + j * 2.3), s, f, t);      // and two on every bench
        for (i = Math.floor((oz - 40) / 17); i * 17 < oz + 190; i++) { if (hash(Math.floor(i * 17 / 34) * 1.7 + 0.3) > 0.70 || i * 17 > END - 18) continue; var kz = i * 17 + 6; box(-30.35, 0.55, kz, 0.42, 0.07, 5.2, [0.42, 0.43, 0.45], 5); box(-30.55, 0.95, kz, 0.06, 0.34, 5.2, [0.42, 0.43, 0.45], 5); [-2.2, 0, 2.2].forEach(function (g) { box(-30.35, 0.27, kz + g, 0.36, 0.52, 0.07, STEEL, 5); }); if (i % 2) { box(-30.2, 0.62, kz + 4.6, 0.55, 0.06, 1.5, [0.03, 0.03, 0.034], 5); box(-30.2, 0.32, kz + 4.6, 0.50, 0.60, 1.4, [0.03, 0.03, 0.034], 5); disc(-30.2, 0.92, kz + 4.3, 0.17, 0.30, [0.70, 0.30, 0.02], 5); disc(-30.2, 0.92, kz + 4.9, 0.17, 0.30, [0.70, 0.30, 0.02], 5); } }
      }
      face([-34, 0, -110], [90, 0, -110], [90, 0, 400], [-34, 0, 400], 0, 0, 1, 0, 1);
      // the coverage men, each with a mind of his own (covers, above). The old line that drew them, a little further on, finds nobody left to draw
      men.feet = V.level < 3 ? treads : null; play.over = 0; play.t = t; play.dt = wdt > 0 ? Math.min(wdt, 0.1) : 0; play.x = f.x; play.y = f.y; play.z = f.z; play.vz = f.vz; var cover = f.pairs; f.pairs = []; cover.forEach(function (g) { if (g.z - oz < LEFT || g.z - oz > 170) return; var at = covers(g); casts(at.x, at.z, 2.6, 0.42); });

      // everything that stands here throws its own shade now, worked out from what it is made of: see CAST_V
      function casts() {}
      tread = V.level > 2 || tin ? null : function (x, z, wide, long, a) { if (z - oz < 58 && z - oz > LEFT) fx(x, 0.024, z, wide, 12, [0.05 * s.snow, 0.07 * s.snow, 0.11 * s.snow], a * (1 - 0.6 * s.black) * clamp((58 - z + oz) / 18, 0, 1), 1, null, 0, long / wide); };
      function stand(z, list) { if (tread && typeof UNDER === "undefined") list.forEach(function (q) { tread(q[0], z + q[1], q[2], q[3], 0.58); }); }      // the same under the legs and wheels of a thing: x, z, half across, half along
      f.pairs.forEach(function (g) { if (g.z - oz < LEFT || g.z - oz > 170) return; person(g.x, 0, g.z, g.team === "home" ? 1 : -1, g.team === "home" ? HOME : AWAY, g.v > 1.2 ? (g.team === "home" ? running(g.ph, clamp(g.v / 9, 0.35, 0.9)) : backing(g.ph)) : ready(t, g.look * 9, 0, 0), Math.floor(g.look * 32)); casts(g.x, g.z, 2.6, 0.42); });
      // Rings painted flat, on the grass, or on the bed of a trampoline or the head of a drum: never in the air over a man. There are two uses for them: the mark (below), and the last kick, where a white one closes on a gold one and lies on it as his foot arrives.
      var snowy = s.snow > 0.5, WHITE = [1.05, 1.06, 1.08], GILD = [1.12, 0.60, 0.030], ROT = snowy ? [0.55, 0.012, 0.010] : [0.95, 0.055, 0.030];
      function hoop(y, z, R, w, col, a, edge, cut) {       // R: how far out the line runs, w: how wide it is, edge: how wide the dark on either side of it, in yards; cut: 0 whole, 1 cut in four, 2 with a finer one inside it
        var S1 = R / 0.70; fx(0, y, z, S1, 15, col, a, 1, null, 3 + (cut || 0) + Math.min(0.30, Math.max(w / 2, cam.dd * 0.0018) / S1), 1, edge / S1);
      }
      // on snow the white one is ink and the gold one ocher, on the grass and on the beds of things, which are white then too
      function when(b) { return snowy && b.y < 0.5 ? [0.010, 0.012, 0.018] : WHITE; }
      function gild(b) { return snowy ? [0.62, 0.27, 0.004] : GILD; }
      // What the rings lie on: { y, z, g, k }. On a trampoline or a drum there is less room than on the grass, so there they are drawn smaller (g: the gold one, k: the way the white one has to go), in the same time
      function bedOf(l) {
        var o1 = l.o, c1, d1; if (!o1) return { y: 0.07, z: l.z, g: 1, k: 1 };
        if (o1.kind === "tramp") return { y: 1.06, z: o1.z + clamp(l.z - o1.z, -2.0, 2.0), g: 0.68, k: 0.42, mat: o1.z, to: 2.62 };
        if (o1.kind === "drums") { c1 = (K.DRUM.n - 1) / 2; d1 = o1.z + (clamp(Math.round((l.z - o1.z) / K.DRUM.gap + c1), 0, K.DRUM.n - 1) - c1) * K.DRUM.gap; return { y: 1.52, z: d1, g: 0.54, k: 0.17, mat: d1, to: 1.48 }; }      // the nearest drum
        return { y: 0.07, z: l.z, g: 1, k: 1 };      // under the airship they lie on the grass, in its shadow
      }
      function on1(b, r) { return Math.max(0.35, s.R0 * b.g + (r - s.R0) * b.k); }      // a ring that would be r wide on the grass, on this bed
      function gilt(b, half, a) {                          // the gold ring, and round it, fainter, the time in which a tap is dead on. On a thing with a gold rim of its own it lies on a dark bed
        var R = on1(b, s.R0); if (b.mat) V.mat = [b.mat - oz, b.to, 1]; if (b.y > 0.5) fx(0, b.y - 0.012, b.z, R * 1.75, 15, [0.010, 0.010, 0.012], 0.80 * a, 1, null, 9);
        hoop(b.y, b.z, R, 2 * clamp(half * b.k, 0.15, 0.40 * R), gild(b), (snowy ? 0.26 : 0.13) * a, 0.07); return R;
      }
      function line1(b, a) { hoop(b.y + 0.012, b.z, on1(b, s.R0), snowy ? 0.20 : 0.16, gild(b), a, snowy ? 0.04 : 0); }      // and its line, on top of the white one, so that it is still gold when they meet
      V.mat = [0, 0, 0];
      // what a thing on the field would do to the ball, told by the paint round it on the grass: four long strokes of matt gold round what sends it on, short
      // red ones round what stops it, whole and a little wider while a dive would hit it now. They are drawn by the grass itself (marked, in BIG_F)
      var spots = [], aimed = steady(s.aim, wdt), helps = aimed && aimed.o ? (K.THINGS[aimed.o.kind].boost || K.THINGS[aimed.o.kind].men === 1 || f.hot ? 1 : -1) : 0, glad = [1.02, 0.62, 0.13];
      var lamp = [0, 1, 2].map(function (i) { return 0.10 + col[1][i] * 0.6 + col[3][i] * 0.85 + col[4][i] * 0.25; });      // what a pale thing in the open air shows here
      function under(c, k) { return [c[0] * lamp[0] * k, c[1] * lamp[1] * k, c[2] * lamp[2] * k]; }
      function tone(o) {                                   // a man's ring: red if he would stop the ball when they meet, none at all if it will be going too fast for him, gold only when it is on fire. In the last six tenths it no longer changes
        if (f.hot && f.z < o.z) return GOLD; var eta = (o.z - f.z) / Math.max(5, f.vz), pv;
        if (o.easy === undefined || eta > 0.6) { pv = f.vz * Math.exp(-f.dragNow() * Math.max(0, eta)); if (s.light && !s.light.o && s.light.z < o.z - 2) pv *= 0.74; o.easy = f.z < o.z && pv > K.HOT + 1.3; }
        return o.easy ? null : RED;
      }
      function ring(o, r, c) {
        var d = o.z - oz, hz = K.THINGS[o.kind].half, hx = o.kind === "tramp" ? hz : Math.min(hz, Math.max(1.1, r * 0.62)), on = !!aimed && aimed.o === o, good = c === GOLD || on && helps > 0, k = clamp((185 - d) / 30, 0, 1); if (k <= 0 || o.kind === "camera") return;      // nothing is painted under what hangs in the air: it has its own shadow there
        if (on && helps > 0) return; if (!c) return;      // the mark is round it now, in place of these: one ring, not two
        if (spots.length < 12) spots.push([d, hx, hz, (on ? 2 : k) * (good ? 1 : -1)]);
      }
      function box(x, y, z, a, b, c, col, mat, c2, k) { put(M.box, [a, 0, 0], [0, b, 0], [0, 0, c], x, y, z - oz, col, mat, c2, k); }
      function disc(x, y, z, r, h, col, mat, c2, k) { put(M.pad, [r, 0, 0], [0, h, 0], [0, 0, r], x, y, z - oz, col, mat, c2, k); }
      f.pairs = cover;
      function rod(x, y, z, x2, y2, z2, r, col) { var e = [x2 - x, y2 - y, z2 - z], a = unit(cross(e, Math.abs(e[1]) > 0.9 * Math.hypot(e[0], e[2]) ? [1, 0, 0] : [0, 1, 0])), b = unit(cross(a, e)); put(M.pole, a.map(function (q) { return q * r; }), e, b.map(function (q) { return q * r; }), x, y, z - oz, col, 5); }
      function post(x, y, z, r, h, col, mat) { put(M.pole, [r, 0, 0], [0, h, 0], [0, 0, r], x, y, z - oz, col, mat || 5); }

      if (street) { street.hush = !!V.hush; V.took = performance.now(); street.work(f.flying ? (V.level < 2 ? 3 : 2) : dt < 0.021 ? 7 : 4); V.took = performance.now() - V.took; street.clear(); }      // take in what the workshop has finished, a little each frame
      if (street && folkF < 7) crowded();
      var see = (function (E, x0, wide) { var slant = Math.sqrt(1 + wide * wide); return function (x, z, r, far) {      // the side of the picture runs aslant: a circle has only left it that much farther out
        var dx = x0 - x, dz = z - oz, on = dx * Math.cos(E) + dz * Math.sin(E), off = dz * Math.cos(E) - dx * Math.sin(E); return on > -r && on < (far || 600) + r && Math.abs(off) < Math.max(0, on) * wide + r * slant; }; })(cam.yaw, cx, sx * 1.04);
      V.soft = cut || V.soft === undefined ? V.level : V.soft + clamp(V.level - V.soft, -dt / 1.6, dt / 1.6);      // a step in the quality of the picture takes things of the town away, or brings them back, little by little
      if (street && window.RCRoute && street.ready) window.RCRoute.draw({ see: see, soft: V.soft, cx: cx, tall: tall, small: opts.small, side: function (x) { return (cx - x) * Math.tan(Math.min(1.46, cam.yaw + Math.atan(sx * 1.04))); }, left: function (x) { return (cx - x) * Math.tan(cam.yaw - Math.atan(sx * 1.04)); }, tick: ticks += 1, street: street, f: f, s: s, t: t, oz: oz, M: M, put: put, fx: fx, box: function (x, y, z, a, b, c, col, mat, dims, k) { put(M.box, [a, 0, 0], [0, b, 0], [0, 0, c], x, y, z - oz, col, mat, dims, k); }, rod: rod, post: post, disc: disc, level: V.level });
      var pulse = 0.72 + 0.14 * Math.sin(t * 5), held = null;
      // The mark: where the ball would come down if it were sent down now, gold with a finer line inside it over what sends it on, red and cut in four over trouble. It runs along the grass as the ball flies. Once the button is held it stays
      // and draws in, always at the same pace: it is twice as wide as the ball when letting go begins to count as clean, and as small as the ball at the instant the ball hits. So the same size always means the same time.
      var target = [0, 0, 0, 0], markR = 0; if (!aimed) { mark.on = 0; mark.o = 0; mark.left = -1; mark.r = 0; mark.full = 0; }
      if (aimed) {
        var mb = bedOf(aimed), mt = aimed.o && K.THINGS[aimed.o.kind], gold = helps > 0, endR = 0.445 * ballK / 0.86, wide1 = gold ? mb.mat ? 1.45 * mb.g : Math.max(1.5, Math.min(2.5, mt.half + 0.45)) : 1.20, mr;
        // The time left runs down with the clock of the picture. The path is worked out anew at every step, in steps of a hundredth of a second, and only sets it right little by little, or the ring would close in jerks
        if (!(mark.left >= 0)) mark.left = aimed.t; else { if (f.diving) mark.left = Math.max(0, mark.left - wdt); mark.left += (aimed.t - mark.left) * (1 - Math.exp(-wdt * 14)); }
        var far9 = mark.left / PACE; mr = endR * (1 + (far9 > 4.2 ? 4.2 + (far9 - 4.2) * 0.25 : far9));      // more than half a second off it waits, nearly still
        if (f.diving) {
          if (!mark.full) { mark.full = Math.max(0.001, mark.left); mark.off = mark.r ? mark.r - mr : 0; mark.age = 0; } else mark.age += wdt;
          mr += mark.off * Math.exp(-mark.age * 26) * clamp(mark.left / mark.full, 0, 1);
        } else { mark.full = 0; mr = Math.max(wide1, mr); }      // while the ball is free it is as wide as it would be if the button were pressed now
        if (mb.mat) mr = Math.min(mr, mb.to - 0.25); if (mark.o !== (aimed.o || 1)) mark.on = Math.min(mark.on, 0.35); mark.o = aimed.o || 1; mark.r = mr;
        // round the whole of a thing, and drawing in to a place just in front of it, on the side the ball comes from, where nothing of it stands in the way; on a bed it is always whole. Over something else now: it takes hold of it
        var mz = gold && !mb.mat ? lerp(Math.min(mb.z, aimed.o.z - (NEARER[aimed.o.kind] || -9)), aimed.o.z, clamp((mr - endR) / (Math.max(wide1, endR * (1 + mark.full / PACE)) - endR), 0, 1)) : mb.mat ? mb.mat + clamp(mb.z - mb.mat, mr + 0.2 - mb.to, mb.to - 0.2 - mr) : mb.z; markR = mr *= 1.16 - 0.16 * mark.on;
        mark.on = Math.min(1, mark.on + dt * 9);
        var mc = gold ? gild(mb) : helps < 0 ? ROT : when(mb), ma = mark.on * (gold || f.diving || snowy ? 1 : 0.80);
        if (mb.mat) { V.mat = [mb.mat - oz, mb.to, 1]; fx(0, mb.y - 0.012, mz, mr * 1.6, 15, [0.010, 0.010, 0.012], 0.55 * ma, 1, null, 9); }
        else if (gold) fx(0, mb.y - 0.01, mz, mr * 1.35, 15, gild(mb), 0.12 * ma, 1, null, 9);
        hoop(mb.y, mz, mr, Math.min((gold ? 0.30 : snowy && !helps ? 0.34 : 0.24) * (mb.mat ? 0.8 : 1), 0.28 * mr), mc, ma, Math.min(0.12, 0.22 * mr), gold ? 2 : helps < 0 ? 1 : 0);
      }
      f.obs.forEach(function (o) {
        var d = o.z - oz, a, k, y, q; if (d < LEFT || d > 250 || o.gone) return;
        if (gearAt[o.kind] && gearAt[o.kind](o, d, { f: f, t: t, pulse: pulse, ring: ring, GOLD: GOLD, RED: RED, cx: cx, cy: cy, sy: sy, black: s.black || 0 })) return;
        if (o.kind === "tramp") {                            // a round trampoline: padded rim, woven bed, steel legs; the bed gives as the ball lands. tw: as wide as it has been built
          var tw = 1 + 0.69 * f.up.hop;
          k = o.done && s.sink && o.t < 0.02 ? s.sink : o.done && o.t < 0.6 ? Math.cos(o.t * 24) * 0.75 * Math.pow(1 - o.t / 0.6, 2) : 0; if (!o.done) ring(o, 3.35 * tw, GOLD, pulse);
          put(M.rim, [2.86 * tw, 0, 0], [0, 0.20, 0], [0, 0, 2.86 * tw], 0, 0.98, d, PAD, 0); put(M.bed, [2.72 * tw, 0, 0], [0, 0.05 + Math.abs(k), 0], [0, 0, 2.72 * tw], 0, 1.0, d, [0.030, 0.030, 0.034], 10, PAD, 30); put(M.hoop, [2.80 * tw, 0, 0], [0, 2.0, 0], [0, 0, 2.80 * tw], 0, 0.88, d, STEEL, 5);
          for (q = 0; q < 6; q++) { a = q * Math.PI / 3 + 0.25; var a1 = a - 0.16, a2 = a + 0.16; [a1, a2].forEach(function (g) { rod(Math.cos(g) * 2.80 * tw, 0.88, o.z + Math.sin(g) * 2.80 * tw, Math.cos(g) * 2.92 * tw, 0.05, o.z + Math.sin(g) * 2.92 * tw, 0.050, STEEL); }); rod(Math.cos(a1) * 2.92 * tw, 0.05, o.z + Math.sin(a1) * 2.92 * tw, Math.cos(a2) * 2.92 * tw, 0.05, o.z + Math.sin(a2) * 2.92 * tw, 0.050, STEEL); } casts(0, o.z, 1.8 * tw, 2.5 * tw);
          stand(o.z, [0, 1, 2, 3, 4, 5].map(function (q) { var a = q * Math.PI / 3 + 0.25; return [Math.cos(a) * 2.90, Math.sin(a) * 2.90, 0.16 + 0.34 * Math.abs(Math.sin(a)), 0.16 + 0.34 * Math.abs(Math.cos(a))]; }));
        } else if (o.kind === "punter") {                    // one of ours, waiting to kick it on
          if (!o.done) ring(o, 1.7, GOLD, pulse); var at1 = helper(o, f, s); casts(at1[0], at1[1], 2.6, 0.42, at1[2]);
        } else if (o.kind === "cart") {                      // the popcorn cart: hit it and the lot goes up
          if (o.done) return; ring(o, 2.7, GOLD, pulse); y = 0.62; casts(0, o.z, 3.0, 1.4); stand(o.z, [[1.02, -0.42, 0.11, 0.30], [-1.02, -0.42, 0.11, 0.30], [0.78, 1.10, 0.11, 0.12], [-0.78, 1.10, 0.11, 0.12]]);
          box(0, y + 0.50, o.z, 1.80, 0.92, 2.60, [0.026, 0.026, 0.030], 5); box(0, y + 0.99, o.z, 1.96, 0.09, 2.78, PAD, 5); box(0, y + 0.03, o.z, 1.90, 0.07, 2.70, PAD, 5);
          for (q = 0; q < 2; q++) { box(0.905 * (q ? 1 : -1), y + 0.50, o.z, 0.02, 0.62, 2.10, PAD, 5); box(0.915 * (q ? 1 : -1), y + 0.50, o.z, 0.02, 0.54, 2.02, [0.030, 0.030, 0.034], 5); }
          for (q = 0; q < 4; q++) post((q % 2 ? 1 : -1) * 0.84, y + 1.02, o.z + (q > 1 ? 1 : -1) * 1.22, 0.034, 1.42, STEEL);
          for (q = 0; q < Math.round(46 * (1 + f.up.cart)); q++) { a = hash(q + 0.3); k = hash(q + 0.7); put(M.kern, [0.15, 0, 0], [0, 0.14, 0.05], [0, -0.05, 0.15], (a - 0.5) * 1.45, y + 1.12 + hash(q + 0.9) * 0.62 * (1 + 0.9 * f.up.cart) * (1 - 1.5 * Math.abs(k - 0.5)), d + (k - 0.5) * 2.2, q % 4 ? [0.72, 0.66, 0.50] : [0.80, 0.56, 0.14], 0); }
          post(0, y + 2.05, o.z, 0.20, 0.22, STEEL); disc(0, y + 2.02, o.z, 0.34, 0.06, [1, 0.80, 0.45], 4, null, 4);
          put(M.roof, [1.16, 0, 0], [0, 0.66, 0], [0, 0, 1.62], 0, y + 2.46, d, PAD, 12, [0.028, 0.028, 0.032], 5); disc(0, y + 3.15, o.z, 0.13, 0.13, PAD, 5); fx(0, y + 1.65, o.z, 2.2, 0, [1, 0.72, 0.34], 0.30, 0);
          [-1, 1].forEach(function (g) { put(M.hoop, [0, 0.62, 0], [g * 2.2, 0, 0], [0, 0, 0.62], g * 1.02, 0.64, d - 0.42, PAD, 5); put(M.spokes, [1, 0, 0], [0, 0.62, 0], [0, 0, 0.62], g * 1.02, 0.64, d - 0.42, PAD, 5); post(g * 0.78, 0, o.z + 1.10, 0.035, 0.66, STEEL); rod(g * 0.72, y + 0.86, o.z + 1.30, g * 0.72, y + 1.02, o.z + 1.86, 0.035, STEEL); }); rod(-0.76, y + 1.02, o.z + 1.86, 0.76, y + 1.02, o.z + 1.86, 0.045, [0.10, 0.055, 0.03]);
        } else if (o.kind === "machine") {                   // the passing machine: two wheels turning against each other, and the ball goes between them
          if (!o.done) ring(o, 2.1, GOLD, pulse); casts(0, o.z, 2.2, 0.9); stand(o.z, [[0.55, 1.05, 0.21, 0.21], [-1.55, 0.85, 0.21, 0.21], [-0.62, -1.75, 0.21, 0.21]]); var got = f.grip && f.grip.o === o, spin = got ? t * 60 : t * 17, kick2 = o.done && !got ? 0.22 * Math.exp(-o.t * 7) : 0, zb = o.z - kick2;
          [[2.72, 1], [1.00, -1]].forEach(function (w) {
            var sp = spin * w[1], c = Math.cos(sp), n = Math.sin(sp), r = 0.70; put(M.tire, [0.46, 0, 0], [0, c * r, n * r], [0, -n * r, c * r], 0, w[0], zb - oz, [0.020, 0.020, 0.022], 0); put(M.spokes, [1, 0, 0], [0, c * 0.46, n * 0.46], [0, -n * 0.46, c * 0.46], 0.10, w[0], zb - oz, GOLD, 5); put(M.spokes, [1, 0, 0], [0, c * 0.46, n * 0.46], [0, -n * 0.46, c * 0.46], -0.10, w[0], zb - oz, GOLD, 5);
            put(M.hoop, [0, 0.44, 0], [2.0, 0, 0], [0, 0, 0.44], 0.20, w[0], zb - oz, STEEL, 5); put(M.box, [0.47, 0, 0], [0, c * 0.10, n * 0.10], [0, -n * 0.05, c * 0.05], 0, w[0] + c * 0.655, zb - oz + n * 0.655, [0.85, 0.85, 0.82], 5);      // a white mark on the tire, to show it turning
            rod(-0.62, w[0], zb, 0.30, w[0], zb, 0.055, STEEL); disc(0.26, w[0], zb, 0.10, 0.10, STEEL, 5); box(-0.72, w[0], zb, 0.44, 0.50, 0.62, [0.030, 0.030, 0.034], 5); box(-0.72, w[0] + w[1] * 0.27, zb, 0.46, 0.05, 0.64, GOLD, 5); });
          box(-0.62, 1.86, zb, 0.15, 2.5, 0.20, STEEL, 5); box(-0.62, 0.62, zb - 0.15, 0.24, 0.24, 1.0, STEEL, 5);
          [[0.55, 1.05], [-1.55, 0.85], [-0.62, -1.75]].forEach(function (g) { rod(-0.62, 0.72, zb, g[0], 0.05, zb + g[1], 0.055, STEEL); disc(g[0], 0.05, zb + g[1], 0.13, 0.05, [0.03, 0.03, 0.03], 5); });
          [-1, 1].forEach(function (g) { rod(g * 0.17, 1.80, zb - 1.75, g * 0.17, 1.66, zb - 0.66, 0.030, STEEL); }); rod(-0.17, 1.80, zb - 1.75, 0.17, 1.80, zb - 1.75, 0.030, STEEL); rod(-0.17, 1.74, zb - 1.3, -0.62, 1.1, zb - 0.6, 0.03, STEEL);      // the chute it is fed by
          box(-0.62, 3.22, zb, 0.36, 0.26, 0.42, [0.030, 0.030, 0.034], 5); fx(-0.50, 3.24, zb + 0.24, 0.16, 0, got ? [1, 0.3, 0.1] : [0.3, 1, 0.4], 0.9, 0);
        } else if (o.kind === "drums") {                     // the drumline's big drums on a low stage, skins up
          casts(0, o.z, 1.6, 3.2); box(0, 0.16, o.z, 3.3, 0.32, 14.0, [0.022, 0.022, 0.026], 5); [-1, 1].forEach(function (g) { box(g * 1.655, 0.25, o.z, 0.03, 0.07, 14.0, GOLD, 4, null, o.done ? 2.8 * Math.exp(-o.t * 1.2) + 0.5 : 1.0 + 0.5 * pulse); }); fx(1.7, 0.12, o.z, 0.55, 13, GOLD, 0.0, 0, [0, 0, 1]);
          for (q = 0; q < K.DRUM.n; q++) {
            var hz = o.z + (q - (K.DRUM.n - 1) / 2) * K.DRUM.gap, ht = o.hit && o.hit[q] !== undefined ? o.hit[q] : 9, wob = ht < 0.9 ? Math.sin(ht * 44) * 0.16 * Math.exp(-ht * 5) : 0, dip = ht < 0.4 ? 0.10 * Math.exp(-ht * 12) : 0, sh = q % 2 ? [0.030, 0.030, 0.034] : PAD; if (!q && !o.done) ring(o, 2.7, GOLD);
            post(0, 0.50 - dip, hz, 1.28, 0.86, sh); put(M.hoop, [1.30, 0, 0], [0, 1.9, 0], [0, 0, 1.30], 0, 1.37 - dip, hz - oz, STEEL, 5); put(M.hoop, [1.30, 0, 0], [0, 1.9, 0], [0, 0, 1.30], 0, 0.52 - dip, hz - oz, STEEL, 5);
            put(M.bed, [1.27, 0, 0], [0, 0.03 + Math.abs(wob), 0], [0, 0, 1.27], 0, 1.41 - dip, hz - oz, [0.60, 0.59, 0.55], 5); disc(0, 1.385 - dip - Math.abs(wob) * 0.8, hz, 0.42, 0.02, q % 2 ? PAD : [0.030, 0.030, 0.034], 5);
            for (k = 0; k < 10; k++) { a = k * 0.6283 + 0.3; rod(Math.cos(a) * 1.315, 0.56 - dip, hz + Math.sin(a) * 1.315, Math.cos(a) * 1.315, 1.36 - dip, hz + Math.sin(a) * 1.315, 0.022, STEEL); box(Math.cos(a) * 1.31, 0.94 - dip, hz + Math.sin(a) * 1.31, 0.07, 0.16, 0.07, STEEL, 5); }
            for (k = 0; k < 3; k++) { a = k * 2.094 + 0.6; rod(Math.cos(a) * 1.0, 0.30, hz + Math.sin(a) * 1.0, Math.cos(a) * 0.95, 0.56 - dip, hz + Math.sin(a) * 0.95, 0.05, STEEL); }

          }
        } else if (o.kind === "runner") {                    // a teammate: he takes it, runs with it, and kicks it on
          if (!o.done) ring(o, 1.8, GOLD, pulse); taker(o, f, s); var at7 = manOf(o); casts(at7.x || 0, at7.z || o.z, 2.6, 0.42);
          (o.foes || []).forEach(function (g, n) { if (g.z - oz < LEFT) return; var at = tackler(g, n, o, f); casts(at[0], at[1], 2.6, 0.42); });
        } else if (o.kind === "mortars") {                   // a rack of fireworks, loaded
          if (!o.done) ring(o, 2.4, GOLD, pulse); casts(0, o.z, 1.8, 1.5); stand(o.z, [-1.25, 0, 1.25].concat([-1.25, 0, 1.25]).map(function (g, q) { return [q < 3 ? 0.78 : -0.78, g, 0.19, 0.85]; })); k = o.done ? 0.10 * Math.exp(-o.t * 6) * Math.sin(o.t * 50) : 0;
          [-0.78, 0.78].forEach(function (g) { box(g, 0.14, o.z, 0.14, 0.16, 3.3, STEEL, 5); }); [-1.5, 0, 1.5].forEach(function (g) { box(0, 0.24, o.z + g, 1.70, 0.08, 0.14, STEEL, 5); }); box(0.86, 0.60, o.z, 0.05, 0.34, 3.2, GOLD, 5); put(M.box, [0.02, 0, 0], [0, 0.26, 0], [0, 0, 3.1], 0.89, 0.60, d, [0.03, 0.03, 0.034], 5);
          for (q = 0; q < 6; q++) box(0.905, 0.60, o.z - 1.28 + q * 0.51, 0.012, 0.25, 0.22, GOLD, 5);
          for (q = 0; q < 10; q++) { var tx = q % 2 ? 0.40 : -0.40, tz = o.z - 1.28 + (q >> 1) * 0.64, tn = (hash(q + 0.2) - 0.5) * 0.16, le = 1.75 + (q % 4 === 1 ? 0.18 : 0), ux = tx * 0.10 + tn * 0.5, uz = 0.20 + tn + k; rod(tx, 0.26, tz, tx + ux, 0.26 + le, tz + uz, 0.215, [0.028, 0.028, 0.032]); put(M.hoop, [0.215, 0, 0], [0, 1.2, 0], [0, 0, 0.215], tx + ux * 0.98, 0.24 + le, tz + uz * 0.98 - oz, GOLD, 5); put(M.hoop, [0.215, 0, 0], [0, 1.2, 0], [0, 0, 0.215], tx + ux * 0.62, 0.26 + le * 0.62, tz + uz * 0.62 - oz, GOLD, 5); disc(tx + ux, 0.20 + le, tz + uz, 0.19, 0.02, o.done ? [1, 0.35, 0.08] : [0.35, 0.03, 0.02], o.done ? 4 : 5, null, o.done ? 3.2 * Math.exp(-o.t * 1.4) : 0); }
          box(-1.25, 0.32, o.z - 1.1, 0.5, 0.44, 0.7, [0.03, 0.03, 0.034], 5); rod(-1.1, 0.2, o.z - 0.9, -0.6, 0.12, o.z - 0.3, 0.03, [0.03, 0.03, 0.03]); if (!o.done) fx(-1.1, 0.62, o.z - 1.1, 0.22, 0, [1, 0.12, 0.06], Math.sin(t * 7) > 0 ? 1 : 0.15, 0);
        } else if (o.kind === "blimp") {                     // an airship over the field: it gives as the ball comes down on it, and springs back
          var bt = o.done ? o.t : 9, give = bt < 1.6 ? Math.exp(-bt * 3.2) * Math.cos(bt * 15) : 0, bob = Math.sin(t * 0.7 + o.ph) * 0.22 - 1.1 * Math.exp(-bt * 2.2) * Math.sin(Math.min(1, bt * 5) * 1.57), by2 = o.y + bob, sw = 0.05 * Math.sin(t * 0.5 + o.ph) + (bt < 2 ? 0.10 * Math.exp(-bt * 2) * Math.sin(bt * 9) : 0), c5 = Math.cos(sw), s5 = Math.sin(sw), HX = -1.5, HR = 2.42, HL = 7.0;
          function on(ax, ay, az) { return [HX + ax, by2 + ay * c5 + az * s5, d - ay * s5 + az * c5]; }
          put(M.hull, [HR * (1 + 0.10 * give), 0, 0], [0, HR * (1 - 0.20 * give) * c5, -HR * (1 - 0.20 * give) * s5], [0, HL * s5, HL * c5], HX, by2, d, [0.026, 0.026, 0.031], 13, PAD, o.done ? 0 : 1.6 + 0.1 * pulse);
          [[0, 1], [1, 0], [-1, 0], [0, -1]].forEach(function (g) { var w = on(g[0] * 1.02, g[1] * 1.02, -5.35), up = [g[0], g[1] * c5, -g[1] * s5], ac = unit(cross(up, [0, s5, c5])); put(M.fin, ac.map(function (q) { return q * 1.6; }), up.map(function (q) { return q * 2.0; }), [0, 2.5 * s5, 2.5 * c5], w[0], w[1], w[2], PAD, 5); });
          var gd = on(0, -2.62, 0.7), g0 = on(0, -2.36, 0.7); put(M.box, [0.95, 0, 0], [0, 0.72 * c5, -0.72 * s5], [0, 2.7 * s5, 2.7 * c5], gd[0], gd[1], gd[2], [0.030, 0.030, 0.034], 5); put(M.box, [0.97, 0, 0], [0, 0.26 * c5, -0.26 * s5], [0, 2.4 * s5, 2.4 * c5], gd[0], gd[1] + 0.06, gd[2], [1, 0.82, 0.52], 4, null, 1.1);
          for (q = 0; q < 6; q++) { var gw = on(0.49, -2.56, -0.4 + q * 0.44); put(M.box, [0.02, 0, 0], [0, 0.30, 0], [0, 0, 0.05], gw[0], gw[1], gw[2], [0.03, 0.03, 0.034], 5); }
          [-1, 1].forEach(function (g) { var e = on(g * 1.15, -2.45, -0.9); put(M.orb, [0.24, 0, 0], [0, 0.24, 0], [0, 0, 0.62], e[0], e[1], e[2], PAD, 5); fx(e[0], e[1], e[2] + oz - 0.72, 0.62, 5, [0.7, 0.7, 0.72], 0.10, 0.2); rod(e[0], e[1], e[2] + oz, HX + g * 0.4, gd[1] + 0.1, gd[2] + oz, 0.05, STEEL); });
          var nose = on(0, 0, 7.02), tail2 = on(0, 0, -7.0), keel = on(0, -2.5, -2.4); fx(nose[0], nose[1], nose[2] + oz, 0.7, 0, [1, 0.95, 0.85], 0.8, 0); fx(tail2[0], tail2[1], tail2[2] + oz, 0.5, 0, [1, 0.95, 0.85], Math.sin(t * 5) > 0.7 ? 1 : 0.1, 0); fx(keel[0], keel[1], keel[2] + oz, 0.55, 0, [1, 0.12, 0.06], Math.sin(t * 5 + 2) > 0.6 ? 1 : 0.12, 0);
          casts(HX, o.z, 0.8, 3.0, 6);
        } else if (o.kind === "camera") {                    // the camera that flies over the field on four wires
          var ct = o.done ? o.t : 9, sw2 = ct < 4 ? Math.exp(-ct * 0.9) : 0, cz3 = o.z + sw2 * Math.sin(ct * 6.5) * 1.5, cy3 = o.y + Math.sin(t * 1.1 + o.ph) * 0.10 + sw2 * 0.4 * Math.sin(ct * 11), tip = sw2 * Math.sin(ct * 6.5) * 0.6, cc3 = Math.cos(tip), cs3 = Math.sin(tip), dead = o.done && !(Math.sin(ct * 40) > 0.3 && ct < 0.6);
          function part2(m, a, b, c, x, y, z, col, mat, c2, k) { put(m, [a, 0, 0], [0, b * cc3, -b * cs3], [0, c * cs3, c * cc3], x, cy3 + y * cc3 + z * cs3, cz3 - oz - y * cs3 + z * cc3, col, mat, c2, k); }
          part2(M.box, 1.05, 0.16, 1.35, 0, 0.62, 0, STEEL, 5); [-1, 1].forEach(function (g) { part2(M.box, 0.12, 0.85, 0.30, g * 0.48, 0.22, 0, [0.03, 0.03, 0.034], 5); }); part2(M.box, 0.62, 0.62, 1.05, 0, 0.0, 0, [0.030, 0.030, 0.034], 5); part2(M.box, 0.66, 0.10, 1.10, 0, 0.32, 0, PAD, 5);
          part2(M.orb, 0.36, 0.36, 0.36, 0, -0.12, -0.52, [0.012, 0.012, 0.016], 5); part2(M.orb, 0.20, 0.20, 0.10, 0, -0.14, -0.86, [0.03, 0.05, 0.10], 5); part2(M.box, 0.40, 0.30, 0.34, 0, 0.84, 0, [0.03, 0.03, 0.034], 5);
          [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (g) { var x1 = g[0] * 0.5, z1 = cz3 + g[1] * 0.62, x2 = g[0] * 44, y2 = o.y + 27, z2 = o.z + g[1] * 40; var in3 = V.where(0, cy3, cz3), seen3 = in3 ? clamp((0.52 - Math.abs(in3[0] - 0.5)) * 25, 0, 1) : 0; if (seen3 > 0) for (var n = 0; n < 5; n++) { var u0 = n / 5, u1 = (n + 1) / 5, yy = function (u) { return lerp(cy3 + 0.66, y2, u) - 2.4 * u * (1 - u); }, wx3 = lerp(x1, x2, (u0 + u1) / 2), wy3 = (yy(u0) + yy(u1)) / 2, wz3 = lerp(z1, z2, (u0 + u1) / 2); fx(wx3, wy3, wz3, 0.020, 18, [0.045, 0.047, 0.052], seen3 * clamp((Math.hypot(wx3 - cx, wy3 - cy, wz3 - oz) - 9) / 15, 0, 1), 1, [(x2 - x1) / 5, yy(u1) - yy(u0), (z2 - z1) / 5]); } });
          if (!dead) { fx(0, cy3 + 0.05, cz3 - 0.7, 0.55, 0, [1, 0.10, 0.05], Math.sin(t * 6) > -0.2 ? 1 : 0.25, 0); } if (!o.done) ring(o, 1.9, RED);
          casts(0, cz3, 0.6, 0.5, 5);
        } else if (o.kind === "returner") {
          if (o.done && !o.caught) return; if (o.caught) held = o; else ring(o, 1.8, tone(o), pulse + 0.1); catcher(o, f, o.caught, f.last ? f.last.t : s.age); casts(0, o.z, 2.6, 0.42);
        } else if (o.kind === "wall") {                      // three of them, shoulder to shoulder, and up they go
          if (o.done && !o.swat) return; if (!o.done) ring(o, 2.5, tone(o), pulse + 0.1);
          for (q = 0; q < 3; q++) { var at3 = blocker(o, f, q); casts(at3[0], at3[1], 2.6, 0.42, at3[2]); }
        } else if (o.kind === "sled") {                      // the blocking sled: vinyl pads on a steel frame, which take the pace off anything
          if (!o.done) ring(o, 2.3, RED, pulse * 0.8); k = o.done ? Math.min(1, o.t * 3) * 0.9 : 0; casts(0, o.z, 1.6, 1.7); stand(o.z + k, [[-1.02, 1.22, 0.30, 0.16], [0, 1.22, 0.30, 0.16], [1.02, 1.22, 0.30, 0.16]]); var lean3 = o.done ? 0.30 * Math.exp(-o.t * 3) : 0;
          for (q = -1; q < 2; q++) { put(M.dummy, [0.43, 0, 0], [0, 0.86, 0.20 + lean3], [0, -0.05, 0.36], q * 1.02, 1.32, d + k, [0.230, 0.012, 0.018], 11, [0.56, 0.56, 0.58]); rod(q * 1.02, 0.18, o.z + 1.25 + k, q * 1.02, 1.55, o.z + 0.34 + k + lean3, 0.055, STEEL); rod(q * 1.02, 0.95, o.z + 0.72 + k, q * 1.02, 0.95, o.z + 0.22 + k, 0.045, STEEL); }
          rod(-1.35, 0.95, o.z + 0.72 + k, 1.35, 0.95, o.z + 0.72 + k, 0.055, STEEL); rod(-1.35, 0.18, o.z + 1.25 + k, 1.35, 0.18, o.z + 1.25 + k, 0.055, STEEL);
          [-1.12, 1.12].forEach(function (g) { rod(g, 0.08, o.z - 0.9 + k, g, 0.08, o.z + 2.0 + k, 0.065, STEEL); rod(g, 0.08, o.z + 2.0 + k, g, 0.42, o.z + 2.4 + k, 0.065, STEEL); rod(g, 0.08, o.z - 0.9 + k, g, 0.26, o.z - 1.15 + k, 0.065, STEEL); rod(g, 0.08, o.z + 1.25 + k, g, 0.18, o.z + 1.25 + k, 0.05, STEEL); });
        }
      });
      // how far: a sign every fifty yards, and a gold line across the field at the best one yet
      function sign(z, n, x, best, rise) {
        var w = String(n).split(""), wide = 0.62 * w.length + 0.75, e = unit([cx - x, 0, cam.z - z]), r = [e[2], 0, -e[0]], big2 = rise !== undefined ? 1.1 : best ? 1.35 : 1, y = rise !== undefined ? (asp < 1 ? 2.3 : 3.5) * rise - 0.6 : best ? 5.2 : 3.7, d = z - oz; if (d < LEFT || d > 240) return;
        if (r[0] * R2[0] + r[2] * R2[2] < 0) r = [-r[0], 0, -r[2]]; post(x, 0, z, 0.09, Math.max(0.05, y - 0.8), [0.3, 0.3, 0.32]); casts(x, z, 2.4, 0.4);
        put(M.box, r.map(function (q) { return q * (wide + 0.16) * big2; }), [0, 1.85 * big2, 0], e.map(function (q) { return q * 0.12; }), x, y, d, best ? [0.03, 0.03, 0.034] : GOLD, 5); put(M.box, r.map(function (q) { return q * wide * big2; }), [0, 1.69 * big2, 0], e.map(function (q) { return q * 0.16; }), x, y, d, best ? GOLD : [0.03, 0.03, 0.034], best ? 4 : 5, null, best ? 0.9 : 0);
        w.forEach(function (c, i) { var q = (i - (w.length - 1) / 2) * 0.62 * big2; fx(x + r[0] * q + e[0] * 0.2, y, z + r[2] * q + e[2] * 0.2, 0.46 * big2, 16, best ? [0, 0, 0] : [1.3, 1.25, 1.1], 1, 1, [0, 1.42 * big2, 0], +c); });
      }
      for (i = Math.max(1, Math.floor((oz + LEFT) / 50)); i * 50 < oz + 240; i++) sign(i * 50, i * 50, -27.9, false);
      function across(z, col, wide, lit) { if (z - oz > LEFT && z - oz < 245) box(0, 0.045, z, 53, 0.03, wide, col, 29, null, lit); }      // a line lit across the field, on the grass and never over it
      var YELLOW = [1, 0.80, 0.05], ORANGE = [1, 0.25, 0.02], gone0 = Math.exp(-(s.lineAt || 9) * 4), n0, nz0;
      function gainAt(n) { return f.lineAt ? f.lineAt(n) : n * f.every; }      // how far out the n-th line to gain is
      if (s.mode !== "down" || s.age < 9) for (n0 = f.lineAt ? 1 : Math.max(1, Math.floor((oz + LEFT) / f.every)); gainAt(n0) < oz + 245; n0++) {
        nz0 = gainAt(n0); if (nz0 - oz < LEFT) continue; var gold0 = n0 % 3 === 0, past0 = n0 <= f.gains;
        if (!past0) box(0, 0.030, nz0, 53, 0.03, 0.34, [0.012, 0.022, 0.010], 5); across(nz0, gold0 ? GOLD : YELLOW, past0 ? 0.13 : 0.24, past0 ? (n0 === f.gains ? 0.35 + 3 * gone0 : 0.20) : 0.95 + 0.2 * pulse);      // wide, on a dark bed, until it is passed
        if (Math.abs(nz0 - s.best) > 6) { post(-27.6, 0, nz0, 0.05, 2.3, [0.85, 0.85, 0.85]); box(-27.6, 2.55, nz0, 0.12, 0.62, 0.62, past0 ? [0.05, 0.05, 0.055] : gold0 ? GOLD : ORANGE, past0 ? 5 : 4, null, 0.8); casts(-27.6, nz0, 1.6, 0.3); }
      }
      function runs(z9, n9, age, c9, w9, i9) { for (var k9 = 1; k9 <= n9; k9++) { var u9 = age - 0.04 * k9; if (u9 > 0 && u9 < 0.7) across(z9 + 5 * k9, c9, w9, i9 * Math.exp(-u9 * 6)); } }      // past a line the light runs on ahead of the ball over the grass, one five-yard line after the other
      if (s.lineAt < 1.6 && f.gains) { var big9 = f.gains % 3 === 0; runs(Math.ceil((f.lineAt ? f.lineAt(f.gains) : f.gains * f.every) / 5) * 5, big9 ? 5 : 2, s.lineAt, big9 ? GOLD : YELLOW, big9 ? 0.17 : 0.13, big9 ? 2.6 : 2.0); }
      if (s.topAt < 1.6 && s.best > 20) runs(Math.ceil(s.best / 5) * 5, 5, s.topAt, GOLD, 0.17, 2.6);
      if (s.lastAt > 20 && Math.abs(s.lastAt - s.best) > 3) across(s.lastAt, [0.10, 0.30, 0.80], 0.11, 0.8);
      if (s.best > 20 && s.best - oz > LEFT && s.best - oz < 245) { across(s.best, [1, 1, 1], 0.30, 1.4); sign(s.best, s.best, -27.7, true); }
      if (s.friend > 20 && s.friend - oz > LEFT && s.friend - oz < 245 && Math.abs(s.friend - s.best) > 6) { across(s.friend, [0.42, 0.72, 1], 0.26, 1.3); sign(s.friend, s.friend, -27.7, true); }      // what a friend punted, if a link brought it
      if (s.mode === "down" && s.flag !== undefined) { var fk = clamp((s.age - 0.12) / 0.32, 0, 1), rise = fk < 1 ? 1 - Math.pow(1 - fk, 3) + 0.18 * Math.sin(fk * Math.PI) : 1; if (fk > 0) sign(f.z + (held ? 1.4 : boot ? 2.4 : 0.2), s.flag, held ? -3.3 : -1.9, true, rise); }
      if (f.last) { if (!boot || boot.n !== f.lasts || f.last.t < boot.t - 0.05) boot = { n: f.lasts, num: 11 + (f.lasts * 13) % 60, back: 0 }; boot.o = f.last.o; var z9 = f.last.o ? f.last.o.z - 0.9 : f.z - 0.78; if (boot.o !== boot.o9) { boot.off = boot.z === undefined ? 0 : boot.z - z9; boot.o9 = boot.o; } boot.off = (boot.off || 0) * Math.exp(-wdt * 9); boot.z = z9 + boot.off; boot.t = f.last.t; boot.T = f.last.T; boot.hit = f.last.tap !== undefined && Math.abs(f.last.tap - f.last.T) <= f.last.near; boot.miss = f.last.tap !== undefined && !boot.hit; }
      else if (boot) { if (f.gone) boot.miss = true; boot.t += s.mode === "down" ? dt : wdt; if (s.mode === "tee" || boot.t > boot.T + 1.4) boot = null; }
      if (boot) {
        var left = boot.T - boot.t, runs = lastman(boot, f, s); casts(runs.x, runs.z, 2.6, 0.42);
        if (f.last && f.last.tap === undefined && left < s.soon && left > -f.last.near) { var bz1 = boot.o ? boot.o.z - 0.4 : f.z, bv = (s.ring1 - s.R0) / s.soon, bi = clamp((s.soon - left) / 0.08, 0, 1); var bb = { y: 0.07, z: bz1, g: 1, k: 1 }; gilt(bb, bv * f.last.near * K.LAST.dead, bi); hoop(0.078, bz1, Math.max(0.40, s.R0 + bv * left), 0.21, when(bb), bi, 0.10); line1(bb, bi); }      // the same two rings: they meet as his foot gets there (bv: how fast the white one closes)
      }
      f.bodies.forEach(function (b) { if (b.z - oz > LEFT) floored(b); });
      for (i = 0; i < f.corn.length; i++) {
        o = f.corn[i]; var cz = o.z - oz; if (cz < LEFT || cz > 190) continue;
        var cs = o.spin ? 0.85 : o.big ? 0.66 : 0.36, an = t * 2.6 + o.ph, ca = Math.cos(an) * cs, sa = Math.sin(an) * cs, cy2 = o.y + Math.sin(t * 2.4 + o.ph) * 0.08, lean = 0.32 * cs;
        put(M.ear, [ca, 0, sa], [lean, cs, 0], [-sa, 0, ca], o.x, cy2, cz, o.spin ? [1, 0.72, 0.18] : [1, 0.63, 0.07], 6, o.spin ? [1, 0.6, 0.05] : [0.12, 0.36, 0.06], o.spin ? 1.3 : o.big ? 0.5 : 0.12);
        if (o.big || o.spin) fx(o.x, cy2, o.z, cs * 2.6, 0, GOLD, o.spin ? 0.55 : 0.30, 0);
      }

      if (s.mode === "tee" && s.angle !== undefined) {        // the angle, as the path the ball would start out on
        var ga = s.angle * Math.PI / 180, gv = (K.LEG.least + K.LEG.more * 0.86) * (1 + 0.30 * f.up.leg);
        for (i = 1; i < 30; i++) { var gt = i * 0.064, gy = 1.5 + Math.sin(ga) * gv * gt - K.G / 2 * gt * gt; if (gy > 0.1) fx(0, gy, f.z + 0.8 + Math.cos(ga) * gv * gt, 0.12 - i * 0.002, 0, [1.7, 1.05, 0.10], 0.95 - i / 34, 0); }
      }

      // ---- the ball: a spiral, nose along its path, and what follows it
      var skin = SKINS[s.ball] || SKINS.football, spd = Math.max(20, f.speed), dir = s.mode === "tee" || sp0 >= 0 ? unit([0.05, 0.35, 0.95]) : s.mode === "down" ? unit([Math.sin(s.spin || 0.6), 0.12, Math.cos(s.spin || 0.6)]) : (function (a) { return [0.001, Math.sin(a), Math.cos(a)]; })(Math.atan2(f.vy, spd) - (f.over || 0) + (f.tight || f.grip || f.rolling || f.last ? 0 : 0.13 * Math.sin(f.t * 21))), inArm = s.mode === "fly" && f.grip && f.grip.o.kind === "runner", sd = s.mode === "fly" ? [1, 0, 0] : unit(cross([0, 1, 0.01], dir)), uu = cross(dir, sd), rl = s.mode === "fly" && !inArm ? f.roll : 2.2, c1 = Math.cos(rl), s1 = Math.sin(rl), sp0 = s.mode === "fly" && s.swing > 0 ? 1 - s.swing : -1, small0 = f.last ? clamp(f.last.t / 0.45, 0, 1) : boot && boot.t < boot.T + 0.5 ? 1 - clamp((boot.t - boot.T) / 0.5, 0, 1) : 0, bigger = s.mode === "tee" || sp0 >= 0 ? 0.62 : s.mode === "fly" ? lerp(0.62, ballK, clamp(f.t / 0.7, 0, 1)) : 0.80, rad, lenb, sq = 1 - 0.30 * (s.squash || 0); if (s.mode === "fly") bigger = lerp(bigger, 0.74, small0); rad = 0.265 * bigger; lenb = 0.445 * bigger;
      var ax1 = [sd[0] * c1 + uu[0] * s1, sd[1] * c1 + uu[1] * s1, sd[2] * c1 + uu[2] * s1], ax2 = [uu[0] * c1 - sd[0] * s1, uu[1] * c1 - sd[1] * s1, uu[2] * c1 - sd[2] * s1], heat = s.fire ? 0 : glow * 0.3, gc = s.fire ? [0.20, 0.17, 0.14] : heat ? GOLD : skin[1], bx = f.x, by = f.y, bzz = f.z, lead = s.mode === "fly" && sp0 < 0 && f.z < 25 ? clamp(1 - f.t / 0.30, 0, 1) * Math.min(beat, 1 / 30) : 0, ft = f.t + lead, off = s.mode === "fly" && sp0 < 0 && f.z < 25 ? clamp(1 - ft / 0.35, 0, 1) : 0, give = 0;      // lead: the game stands still for a beat at the kick; the picture goes on for two steps, until there is air between shoe and ball, and the ball gives them back over the next third of a second
      if (inArm) { var ik = clamp(f.grip.t / 0.25, 0, 1); bx = -0.02 * ik; by += 0.05 * Math.sin(f.grip.o.ph * 2); bzz += 0.16 * ik; bigger = lerp(bigger, 0.62, ik); rad = 0.265 * bigger; lenb = 0.445 * bigger; dir = unit([0.10, 0.30, 0.95]); sd = unit(cross([0, 1, 0.01], dir)); uu = cross(dir, sd); ax1 = sd; ax2 = uu; }
      // in his hands it is as big as a ball is; off the foot it grows, so that it can be seen up there. At the tee he turns it over now and then to feel for the laces
      var tee2 = s.mode === "tee" || sp0 >= 0, off2 = s.mode === "fly" && !tee2 && f.t < 0.2 && f.z < 25; if (tee2 || off2) { bigger = tee2 ? 0.45 : lerp(0.45, bigger, step2(0, 0.17, f.t)); rad = 0.265 * bigger; lenb = 0.445 * bigger; }
      if (tee2) { var tn1 = t / 4.3, tn2 = (Math.floor(tn1) + step2(0, 0.10, tn1 - Math.floor(tn1))) * 1.5708 + 2.2; c1 = Math.cos(tn2); s1 = Math.sin(tn2); dir = unit([0.10, 0.02, 1]); sd = unit(cross([0, 1, 0.01], dir)); uu = cross(dir, sd); ax1 = mix3([0, 0, 0], sd, c1, uu, s1, dir, 0); ax2 = mix3([0, 0, 0], uu, c1, sd, -s1, dir, 0); }
      if (held && (s.mode === "down" || f.last)) { var hage = f.last ? f.last.t : s.age, hk = 1 - Math.exp(-hage * 14), tk0 = clamp(hage / 0.5, 0, 1); by = lerp(by, 1.62 - 0.10 * tk0, hk); bx = -0.18 * tk0; bzz = lerp(bzz, held.z - 0.50 + 0.10 * tk0, hk); bigger = lerp(0.80, 0.62, hk); rad = 0.265 * bigger; lenb = 0.445 * bigger; dir = unit([lerp(0.2, 0.75, tk0), 0.45, -0.5]); sd = unit(cross([0, 1, 0.01], dir)); uu = cross(dir, sd); ax1 = sd; ax2 = uu; }
      if (inArm || (held && s.mode === "down")) {          // it goes where his hands are
        var hm = manOf(inArm ? f.grip.o : held), hq, hd1, hk1 = inArm ? clamp(f.grip.t / 0.22, 0, 1) : 1; if (hm.p) {
          var hw = hm.p.hand, hel = clamp(s.age / 0.5, 0, 1); if (inArm && hm.drop !== undefined) { hq = dropped(hm.drop, hm); hd1 = [0.10, 0.05, 1]; } else if (inArm) { hq = mix3([0, 0, 0], [hw[1][0] - 0.020, hw[1][1] + 0.020, hw[1][2] - 0.120], 1 - (hm.kk || 0), [(hw[0][0] + hw[1][0]) / 2, (hw[0][1] + hw[1][1]) / 2 + 0.10, (hw[0][2] + hw[1][2]) / 2], hm.kk || 0, hw[0], 0); hd1 = [-0.12, 0.28, 0.95]; } else { hq = [(hw[0][0] + hw[1][0]) / 2, (hw[0][1] + hw[1][1]) / 2 + 0.03, (hw[0][2] + hw[1][2]) / 2 + 0.10 - 0.05 * hel]; hd1 = [lerp(0.2, 0.75, hel), 0.45, lerp(1, 0.35, hel)]; if (hm.one > 0) { hq = mix3([0, 0, 0], hq, 1 - hm.one, [hw[0][0] + 0.020, hw[0][1] + 0.020, hw[0][2] - 0.120], hm.one, hq, 0); hd1 = mix3([0, 0, 0], hd1, 1 - hm.one, [0.12, 0.28, 0.95], hm.one, hd1, 0); } }
          hq = inHis(hm, hq); bx = lerp(f.x, hq[0], hk1); by = lerp(f.y, hq[1], hk1); bzz = lerp(f.z, hq[2], hk1); dir = unit(inHis(hm, hd1, true)); bigger *= inArm ? lerp(1, 0.60, hk1) : lerp(0.80, 0.66, step2(0, 0.10, s.age)); rad = 0.265 * bigger; lenb = 0.445 * bigger; sd = unit(cross([0, 1, 0.01], dir)); uu = cross(dir, sd); ax1 = sd; ax2 = uu; }
      }
      if (s.mode === "tee") { by = 1.50; bx = 0; bzz = f.z + 0.78; } else if (sp0 >= 0) { by = 1.50 - 0.715 * sp0 * sp0; bx = 0.066 * sp0; bzz = f.z + 0.78 + 0.50 * sp0; } else if (off > 0) { bx += 0.066 * off + (f.vx || 0) * lead; by += f.vy * lead - 0.315 * off; bzz += 1.28 * off + f.vz * lead; }      // dropped with its nose a little down, it meets the instep, along the foot; and it leaves from there, not from the spot he stood on
      function pressed(a, l) { var n = s.sqn || [0, 1, 0], d = (a[0] * n[0] + a[1] * n[1] + a[2] * n[2]) * (sq - 1 / Math.sqrt(sq)), k = 1 / Math.sqrt(sq); return [(a[0] * k + n[0] * d) * l, (a[1] * k + n[1] * d) * l, (a[2] * k + n[2] * d) * l]; }      // flatter along the way it was hit, and fatter across it
      if (s.mode === "fly" && s.sink) by -= s.sink;
      if (!V.spray.foot) { var spray0 = V.spray, flare0 = V.flare; V.spray = function (kind, x, y, z, n, vz, col) { var at = !V.footed ? 0 : kind === "spark" ? 2 : 1.2; spray0(kind, x, y, z + at, n, vz, col); }; V.flare = function (x, y, z, i) { flare0(x, y, z + (V.footed ? 2.5 : 0), i); }; V.spray.foot = true; }      // what flies up at the kick flies up where his foot is
      V.footed = sp0 >= 0; var gk = 0; if (s.mode === "tee" || (s.mode === "fly" && f.t < 2.2)) {      // the punter: he stands a step and a half behind the spot, so that he can walk into it
        var kz = s.mode === "tee" ? f.z : 0, tk = manOf(PUNTER); if (s.mode === "tee" && PUNTER.was !== "tee") { WHO.delete(PUNTER); tk = manOf(PUNTER); } PUNTER.was = s.mode;
        if (kz - oz > LEFT) { kicker(tk, s.mode === "tee" ? "tee" : sp0 >= 0 ? "swing" : "after", sp0 >= 0 ? sp0 : f.t, 0, kz + 1.346, 3, t, { tall: 1, bulk: 0.2, w: 24 }); casts(0, kz + 1.346 + tk.p.hip[2] * big, 2.6, 0.45); }
        if (tee2 && tk.p) { var tq = inHis(tk, dropped(sp0 >= 0 ? sp0 : 0, tk)); bx = tq[0]; by = tq[1]; bzz = tq[2]; }
        else if (s.mode === "fly" && f.z < 60 && !inArm) { var gt1 = clamp(12.6 / Math.max(6, f.vz), 0.35, 1.4); gk = f.t < gt1 ? Math.pow(1 - f.t / gt1, 2) : 0; var e0 = MEET || (MEET = instep(punted(0))); bx = f.x + e0[0] * big * gk; by = f.y + (e0[1] * big - 1.10) * gk; bzz = f.z + (1.346 + e0[2] * big) * gk; }      // it leaves from the foot, not from the spot, and is soon where the rules have it
      }
      // when it leaves a man's foot or his hands it leaves from where it was seen, and is soon where the rules have it
      if (inArm) play.left = [bx - f.x, by - f.y, bzz - f.z, 0]; else if (play.left && s.mode === "fly") { play.left[3] += wdt > 0 ? wdt : 0; var lk = Math.exp(-play.left[3] * 11); if (lk < 0.02) play.left = null; else { bx += play.left[0] * lk; by += play.left[1] * lk; bzz += play.left[2] * lk; } } else play.left = null;
      if (s.mode === "fly" && play.over > 0) by -= play.over;
      if (held && s.mode === "down") { if (!play.got && play.seen) play.got = [play.seen[0] - bx, play.seen[1] - by, play.seen[2] - bzz]; if (play.got) { var gk2 = Math.exp(-s.age * 24); bx += play.got[0] * gk2; by += play.got[1] * gk2; bzz += play.got[2] * gk2; } } else { play.got = null; play.seen = [bx, by, bzz]; }
      if (sp0 >= 0 || off > 0) { var lay = sp0 >= 0 ? sp0 : 1 - ss(0, 0.13, ft); give = 0.15 * (sp0 >= 0 ? ss(0.985, 1, sp0) : clamp(1 - ft / 0.05, 0, 1)); dir = unit([lerp(dir[0], 0.04, lay), lerp(dir[1], -0.30, lay), lerp(dir[2], 0.95, lay)]); sd = unit(cross([0, 1, 0.01], dir)); uu = cross(dir, sd); ax1 = [sd[0] * c1 + uu[0] * s1, sd[1] * c1 + uu[1] * s1, sd[2] * c1 + uu[2] * s1]; ax2 = [uu[0] * c1 - sd[0] * s1, uu[1] * c1 - sd[1] * s1, uu[2] * c1 - sd[2] * s1]; }
      beat = sp0 >= 0 || s.mode !== "fly" ? 0 : beat + Math.max(0, dt);
      function dent(a) { if (!(give > 0)) return a; var q = -give * (a[1] * 0.95 + a[2] * 0.30); return [a[0] * (1 + give * 0.4), a[1] * (1 + give * 0.4) + 0.95 * q * 1.4, a[2] * (1 + give * 0.4) + 0.30 * q * 1.4]; }      // the foot flattens it for an instant, from below
      // how high its middle is when it lies on the grass, as it is turned now. The rules count from a little higher, so the last yard or two of the way down it is drawn that much lower, and it touches
      var stand = Math.sqrt(dir[1] * dir[1] * lenb * lenb + (1 - dir[1] * dir[1]) * rad * rad); if (s.mode === "fly" && sp0 < 0 && !inArm) by -= (1 - off) * (K.LO - stand) * (f.grip ? (f.grip.o.kind === "drums" ? 1 : 0) : clamp((3.4 - f.y) / 2.6, 0, 1)); else if (s.mode === "down" && !held) by -= (K.LO - stand) * clamp((3.4 - f.y) / 2.6, 0, 1);
      if (!(s.safe > 0 && s.mode === "fly" && !s.fire && Math.sin(t * 28) > 0.55 && s.safe < 1.2)) put(M.ball, pressed(ax1, rad), pressed(ax2, rad), pressed(dir, lenb), bx, by, bzz - oz, s.mode === "fly" && !s.fire ? skin[0].map(function (q) { return Math.min(1, q * (1 + 0.7 * clamp((cam.dd - 14) / 8, 0, 1))); }) : skin[0], 3, gc, heat + skin[2]);
      if (s.mode === "fly" && !(s.fire || s.burn)) bigger *= sp0 >= 0 || inArm ? 0 : step2(0.12, 0.40, f.t); if (gk > 0) trail.length = 0;      // no glow round it while a man has it, and no trail till it is well away from him
      if (s.mode === "fly") {
        if (sp0 >= 0) trail.length = 0; else if (wdt > 0) { var tlen = trail.length; trail.now = (trail.now || 0) + wdt; if (tlen > 1 && trail[tlen - 1][4] - trail[tlen - 2][4] < 0.0155) trail.pop(); trail.push([bx, by, bzz, s.gold || 0, trail.now]); while (trail.length > 48 || trail.now - trail[0][4] > 0.17) trail.shift(); }      // sixty points a second at most, however fast the screen is
        fx(0, f.y, f.z, 1.5 * bigger, 0, [0.7, 0.8, 1], 0.02 * clamp((f.y - 0.4) / 2.6, 0, 1), 0);
        var hotBall = s.fire || s.burn, tc = hotBall ? [1.5, 0.55, 0.10] : f.diving ? [1.0, 0.98, 0.90] : [0.62, 0.70, 0.85], tw = bigger * (hotBall ? 0.30 : f.diving ? 0.15 : 0.12 + 0.05 * fast), tA = hotBall ? 0.80 : f.diving ? 0.62 : 0.30 + 0.26 * fast;
        for (i = 2; i < trail.length; i++) { var p0 = trail[i - 2], p1 = trail[i], ago = trail.now - p1[4], g = clamp(1 - ago / 0.17, 0, 1), ax0 = [p1[0] - p0[0], (p1[1] - p0[1]) * 1.1, (p1[2] - p0[2]) * 1.1], mx = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2], g9 = hotBall ? 0 : p0[3], t9 = g9 ? [1.45, 0.86, 0.16] : tc, w9 = tw * (g9 > 1 ? 1.3 : 1), a9 = (g9 ? Math.max(tA, g9 > 1 ? 0.75 : 0.58) : tA) * (hotBall ? 1 : lerp(0.12, 1, clamp(ago / 0.040, 0, 1)));      // gold from where it was struck to the next landing, a little wider and with a brighter heart for one dead on; and faint for the last yards, so that the ball stands clear of it
          fx(mx[0], mx[1], mx[2], w9 * (0.35 + 0.65 * g), 3, t9, a9 * g * g * 0.62, 0, ax0); fx(mx[0], mx[1], mx[2], w9 * (g9 > 1 ? 0.45 : 0.28) * g, 3, [1.3, 1.25, 1.1], a9 * g * g * (g9 > 1 ? 0.75 : 0.5), 0, ax0); }
        if (s.fire || s.burn) {                            // a ball on fire: charred leather in a few torn tongues that stream back along its path, and a thread of soot
          var vl = Math.max(1, Math.hypot(f.vx || 0, f.vy, f.vz)), bk = [(f.vx || 0) / vl, f.vy / vl, f.vz / vl], tl = bigger * (1.55 + 0.018 * Math.min(40, vl));
          for (i = Math.max(1, trail.length - 40); i < trail.length - 6; i += 3) { var p0 = trail[i], g = i / trail.length, ag = (trail.length - i) / 40; fx(p0[0], p0[1] + 0.30 * ag, p0[2], bigger * (0.22 + 0.42 * ag), 17, [0.030, 0.028, 0.027], 0.40 * g * (1 - ag), 1, seat(p0[0], p0[1], p0[2])); }
          var tc = unit([cx - bx, cy - by, oz - bzz]), pr = unit(cross(bk, tc));       // toward the camera, and across the path as the camera sees it
          // each tongue: across (balls), toward the camera, where it is rooted along the ball, how long, how wide, how hot
          [[0, -0.2, -0.25, 0.92, 0.32, 0.70], [0.46, -0.2, 0.15, 0.74, 0.22, 0.60], [-0.50, -0.2, 0.05, 0.84, 0.21, 0.58], [0.16, -0.3, -0.5, 1.28, 0.14, 0.52], [-0.24, -0.3, -0.4, 1.12, 0.13, 0.54], [0.74, 0.62, 0.45, 0.56, 0.13, 0.55], [-0.70, 0.66, 0.20, 0.60, 0.14, 0.52], [0.04, 0.96, -0.30, 0.50, 0.15, 0.56]].forEach(function (w, i) {
            var lf = tl * w[3] * (0.92 + 0.08 * Math.sin(t * 31 + i * 2.1)), at = w[2] * lenb - lf * 0.5, sd2 = w[0] * rad;
            fx(bx + bk[0] * at + pr[0] * sd2 + tc[0] * w[1] * rad, by + bk[1] * at + pr[1] * sd2 + tc[1] * w[1] * rad + 0.05 * lf, bzz + bk[2] * at + pr[2] * sd2 + tc[2] * w[1] * rad, bigger * w[4], 21, [1, 1, 1], 0.88 + 0.12 * Math.sin(t * 47 + i * 2.4), 0.62, [bk[0] * lf, bk[1] * lf - 0.10 * lf, bk[2] * lf], (i * 0.23 + 0.1) % 1, 1, w[5]);
          });
        }
        else if (f.run > 1 && !inArm) fx(f.x, f.y, f.z, 0.9 + 0.12 * f.run, 0, [1, 0.45, 0.12], 0.06 * f.run, 0);      // two struck landings and it glows, three and it smokes, five and it is alight
        if (s.vortex > 0) for (i = 0; i < 40; i++) { var h5 = hash(i * 3.7), va = t * (5 + 3 * h5) + i * 2.4, vr = 0.45 + 1.5 * ((h5 * 5 + 1 - t * 0.9 % 1) % 1); fx(bx + Math.cos(va) * vr * 0.6, by + Math.sin(va) * vr, bzz + Math.cos(va) * vr * 0.8, 0.006 + 0.005 * h5, 23, under(i % 4 ? [0.60, 0.62, 0.66] : [0.62, 0.50, 0.24], 0.9), 0.42 * Math.min(1, s.vortex) * Math.min(1, (1.95 - vr) * 1.6), 0.6, [-Math.sin(va) * 0.10 * vr, Math.cos(va) * 0.17 * vr, -Math.sin(va) * 0.14 * vr]); }      // a whirl of air, seen by the chaff in it
      }
      // the shells: lines thin as a hair that shoot out from one point, slow down, hang and droop, and go out one by one
      shells.forEach(function (S2) {
        if (S2.t < -0.62) return; if (S2.u) { var dz7 = 300; S2.x = cx + (D[0] + R2[0] * S2.u * sx + U2[0] * S2.w * sy) * dz7; S2.y = cy + (D[1] + R2[1] * S2.u * sx + U2[1] * S2.w * sy) * dz7; S2.z = oz + (D[2] + R2[2] * S2.u * sx + U2[2] * S2.w * sy) * dz7 + 22; S2.u = 0; }      // wherever the sky is in this picture
        var t2 = S2.t, zz = S2.z - oz, n2 = S2.n, j2, c = S2.c; if (zz < LEFT || zz > 400) return;
        var wet7 = Math.max(s.rain || 0, s.snow || 0), clear7 = 1 - wet7; if (t2 >= 0) { fx(S2.x, S2.y - 1.5 * t2, S2.z, S2.r * (0.9 + 0.5 * wet7), 0, c, (0.20 + 0.04 * wet7) * Math.exp(-t2 * 1.8), 0); if (clear7 < 0.5) return; } else if (clear7 < 0.5) return; if (t2 < 0) { var up = -t2 / 0.60, wob7 = Math.sin(t2 * 23 + S2.h) * 0.5 * up, y7 = S2.y - 62 * Math.pow(up, 1.7), l7 = 3 + 20 * up; fx(S2.x + wob7, y7 - l7 / 2, S2.z, 0.10, 25, [2.0, 1.15, 0.45], 0.9, 0, [0, l7, 0]); fx(S2.x + wob7 * 0.5, y7 - 11 - l7 * 0.4, S2.z, 0.16, 25, [0.30, 0.27, 0.25], 0.55, 0.3, [wob7, 24, 0]); return; }      // climbing: a point of light on a thin tail, slower and slower
        if (t2 < 0.08) fx(S2.x, S2.y, S2.z, 3.4, 0, [1.9, 1.6, 1.2], 1.1 * (1 - t2 / 0.08), 0);
        fx(S2.x, S2.y - 0.4 * t2, S2.z, 7 + 11 * (1 - Math.exp(-t2 * 1.6)), 17, [0.10 + c[0] * 0.13, 0.10 + c[1] * 0.13, 0.10 + c[2] * 0.13], 0.22 * Math.min(1, t2 * 5) * (1 - ss(1.4, 2.9, t2)), 0.6, seat(S2.x, S2.y, S2.z, 0.3));
        function out(q) { return 1 - Math.exp(-q * 4.4); }
        for (j2 = 0; j2 < n2; j2++) {
          var h7 = hash(j2 * 1.31 + S2.h), life = 1.35 + 1.15 * h7, fd = 1 - t2 / life; if (fd <= 0) continue;
          var uy = 1 - 2 * (j2 + 0.5) / n2, ur = Math.sqrt(1 - uy * uy), ua = j2 * 2.39996 + S2.h, sp3 = S2.r * (0.58 + 0.46 * hash(j2 + 0.5 + S2.h)) * (j2 % 5 ? 1 : 0.62), back = 0.030 + 0.22 * t2, tb = Math.max(0, t2 - back), r1 = out(t2) * sp3, r0 = out(tb) * sp3, dy1 = -2.9 * t2 * t2 * (0.7 + 0.6 * h7), dy0 = -2.9 * tb * tb * (0.7 + 0.6 * h7);
          var tw3 = fd < 0.34 ? (Math.sin(t2 * 37 + h7 * 60) > 0.1 ? 1.1 : 0.10) : 1, bright = Math.min(1, t2 * 14) * Math.min(1, fd * 2.6) * tw3, white = Math.exp(-t2 * 11);
          var ax5 = [Math.cos(ua) * ur * (r1 - r0), uy * (r1 - r0) + dy1 - dy0, Math.sin(ua) * ur * (r1 - r0)], m1 = (r1 + r0) / 2;
          fx(S2.x + Math.cos(ua) * ur * m1, S2.y + uy * m1 + (dy1 + dy0) / 2, S2.z + Math.sin(ua) * ur * m1, 0.085, 25, [c[0] * 1.05 + 0.9 * white, c[1] * 0.86 + 0.62 * white, c[2] * 0.60 + 0.32 * white], bright * (1.3 + 3.2 * h7 * h7), 0, ax5);
        }
      });
      if ((s.fire || s.burn) && wdt > 0 && !s.calm && Math.random() < wdt * 34) V.spray("ember", f.x, f.y, f.z, 1, f.speed * 0.6);
      soil = Math.max(0, soil - wdt / 4); if (s.rain > 0.4 && s.mode === "fly" && sp0 < 0 && Math.random() < wdt * 40 * s.rain) { var wa = Math.random() * 6.283, wr = rad * 0.95, ws = rnd(2.6, 6.0); add("bead", bx + Math.cos(wa) * wr, by + Math.sin(wa) * wr, bzz + rnd(-0.6, 0.6) * lenb, -Math.sin(wa) * ws + Math.cos(wa) * 0.8, Math.cos(wa) * ws + Math.sin(wa) * 0.8 + f.vy * 0.8, f.vz * 0.97, 0.25, rnd(0.009, 0.017)); }      // water that the turning ball throws off
      blasts.forEach(function (b) { if (b.rt < 0.05) fx(b.x, 1.5, b.z, 3.4 * b.k, 0, [2.2, 1.05, 0.30], 0.55 * (1 - b.rt / 0.05), 0); });      // the air round the first instant of a blast
      function beyond(o) {                                 // is it on the far side of a fire?
        for (var j = 0; j < blasts.length; j++) { var b = blasts[j], x9 = b.x - cx, z9 = b.z - oz, l9 = Math.hypot(x9, z9) + 0.01, q9 = ((o.x - b.x) * x9 + (o.z - b.z) * z9) / l9; if (q9 > (o.k === "spark" ? 0 : 0.25 * b.k) && q9 < 9 && Math.abs(o.x - b.x) < 9) return true; } return false;
      }
      for (var side = blasts.length ? 0 : 1; side < 2; side++) {      // with a fire about, what flies behind it is drawn before it, the rest after
      if (side) fxCut = fxN;                               // a blast goes in here: over the people behind it, under its own sparks
      if (side) blasts.forEach(function (b) {              // the first instant: white-hot gas bursts out of the cart in jets, no two alike, before the fire itself gets there
        if (b.rt > 0.075 || V.level > 2) return; var n3 = V.level ? 9 : 14, go3 = 1 - Math.exp(-b.rt / 0.022), i3;
        for (i3 = 0; i3 < n3; i3++) {
          var h3 = hash(i3 * 3.7 + b.s), h4 = hash(i3 * 9.1 + b.s + 2), aa = i3 * 2.39996 + h3, uy3 = -0.10 + 0.85 * h4, ur3 = Math.sqrt(1 - uy3 * uy3), L3 = (1.1 + 1.5 * h3 * h3) * go3 * b.k, r3 = (0.25 + 1.1 * go3) * b.k;
          fx(b.x + Math.cos(aa) * ur3 * (r3 + L3 / 2), Math.max(0.12, 1.1 + uy3 * (r3 + L3 / 2)), b.z + Math.sin(aa) * ur3 * (r3 + L3 / 2), (0.30 + 0.34 * h4) * b.k, 21, [1, 1, 1], clamp((0.075 - b.rt) / 0.045, 0, 1), 0.6, [-Math.cos(aa) * ur3 * L3, -uy3 * L3, -Math.sin(aa) * ur3 * L3], h3, 1, 1.24 - 7 * b.rt);
        }
      });
      for (i = 0; i < bits.length; i++) {
        o = bits[i]; if (o.t < 0 || o.t >= o.m) continue; var fd2 = 1 - o.t / o.m, bzr = o.z - oz, k7, q7; if (bzr < LEFT || bzr > 190 || blasts.length && beyond(o) === !!side) continue;
        if (o.k === "spark") {                             // its path over the last tenth of a second, in two or three pieces, worked back from how it slows and falls
          k7 = clamp(o.t / (o.m * 0.30), 0, 1); q7 = clamp((o.t / o.m - 0.30) / 0.55, 0, 1); var n7 = V.level > 1 ? 2 : 3, e7 = Math.min(o.down ? 0.02 : 0.10, o.t) / n7, c7 = [lerp(lerp(3.4, 2.7, k7), 0.55, q7), lerp(lerp(2.6, 0.80, k7), 0.035, q7), lerp(lerp(1.3, 0.10, k7), 0.005, q7)], p7 = [o.x, o.y, o.z], i7, E7, r7;
          for (i7 = 1; i7 <= n7; i7++) { E7 = (Math.exp(2.4 * e7 * i7) - 1) / 2.4; r7 = [o.x - o.vx * E7, Math.max(0.01, o.y - (o.vy + 7.08) * E7 + 7.08 * e7 * i7), o.z - o.vz * E7]; fx((p7[0] + r7[0]) / 2, (p7[1] + r7[1]) / 2, (p7[2] + r7[2]) / 2, o.s, 25, c7, Math.min(1, fd2 * 4) * 1.35, 0, [p7[0] - r7[0], p7[1] - r7[1], p7[2] - r7[2]], n7 * 4 + i7); p7 = r7; }
        }
        else if (o.k === "crumb") fx(o.x, o.y, o.z, o.s, 22, under(o.c, 1), Math.min(1, fd2 * 5), 1);
        else if (o.k === "grain") fx(o.x, o.y, o.z, o.s, 22, under(o.c, 0.85), Math.min(1, fd2 * 3) * 0.9, 1, o.vy || o.vx ? [o.vx * 0.008, o.vy * 0.008 + 0.02, o.vz * 0.008] : null);
        else if (o.k === "blade") { k7 = Math.cos(o.r) * o.s; q7 = Math.sin(o.r) * o.s; fx(o.x, o.y, o.z, 0.0060, 23, under(o.c, 1.15), Math.min(1, fd2 * 4), 1, [k7 * Math.cos(o.h * 6.28), q7, k7 * Math.sin(o.h * 6.28)]); }
        else if (o.k === "drop") { q7 = Math.hypot(o.vx, o.vy, o.vz) + 0.01; k7 = Math.max(2 * o.s, Math.min(0.115, q7 * 0.012)) / q7; fx(o.x, o.y, o.z, o.s, 26, under([0.52, 0.57, 0.63], 1), Math.min(1, fd2 * 3) * 0.68, 0.55, [o.vx * k7, o.vy * k7 + 1e-4, o.vz * k7]); }      // a bead, drawn out a little the way it flies
        else if (o.k === "bead") { var v8 = [o.vx, o.vy, o.vz - f.vz], a8, b8; k7 = o.s * (1 + Math.min(1.7, Math.hypot(v8[0], v8[1], v8[2]) * 0.24)); q7 = o.s * Math.min(1, fd2 * 3); v8 = unit(v8); a8 = unit(cross(v8, [0.12, 0.2, 1])); b8 = cross(v8, a8); put(M.orb, [a8[0] * q7, a8[1] * q7, a8[2] * q7], [v8[0] * k7, v8[1] * k7, v8[2] * k7], [b8[0] * q7, b8[1] * q7, b8[2] * q7], o.x, o.y, o.z - oz, [0.05, 0.06, 0.07], 24); }      // one the ball has just thrown off
        else if (o.k === "glob") { q7 = Math.hypot(o.vx, o.vy, o.vz) + 0.01; k7 = Math.max(2 * o.s, Math.min(6 * o.s, q7 * 0.022)) / q7; fx(o.x, o.y, o.z, o.s, 22, under(o.c, 1), Math.min(1, fd2 * 5), 1, [o.vx * k7, o.vy * k7 + 1e-4, o.vz * k7 + 1e-4]); }
        else if (o.k === "mist") fx(o.x, o.y + o.s * 0.3, o.z, o.s * (2.0 - fd2), 17, warm(o, o.c), fd2 * Math.min(1, o.t * 30) * (o.e || (o.d ? 0.70 : 0.20)), 1, seat(o.x, o.y, o.z, 0.75), o.w ? 0.8 : wisp(o.s), o.w || 1, 0.35);
        else if (o.k === "plume") { k7 = 1 - Math.exp(-o.t / 0.11); q7 = 1 + 0.10 * o.t; fx(o.x + o.vx * k7 * q7 / 2, o.y + o.vy * k7 * q7 / 2, o.z + o.vz * k7 * q7 / 2, o.s * (0.55 + 0.45 * k7) * (1 + 0.16 * o.t), 24, warm({ x: o.x, y: o.y + 0.6, z: o.z }, o.c), 0.92 * Math.min(1, fd2 * 1.7), 1, [o.vx * k7 * q7, o.vy * k7 * q7, o.vz * k7 * q7], o.h * 7, 1, o.t); }
        else if (o.k === "flash") {                        // the powder goes off: for a tenth of a second a torn burst of flame stands open on the mouth of the tube, in its own light
          k7 = 1 - o.t / o.m; q7 = (1.20 + 0.80 * o.h) * (0.50 + 0.50 * ss(1, 0.70, k7)); fx(o.x, o.y + 0.25, o.z, o.s, 1, o.c, 0.9 * k7, 0);
          for (var j7 = V.level > 1 ? 1 : 0; j7 < (V.level > 1 ? 2 : 3); j7++) {
            var g7 = hash(o.h * 9 + j7 * 3.3), l7 = q7 * [0.66, 1, 0.60][j7] * (0.80 + 0.40 * g7), d7 = [(g7 - 0.4) * 0.5, 1, [-0.46, 0.10, 0.54][j7] + 0.24 * (g7 - 0.5)]; fx(o.x + d7[0] * l7 * 0.46, o.y - 0.06 + l7 * 0.46, o.z + d7[2] * l7 * 0.46, 0.25 + 0.06 * g7, 21, [1, 1, 1], ss(0.12, 0.62, k7), 0.6, [-d7[0] * l7, -l7, -d7[2] * l7], g7, 1, 0.66 + 0.30 * k7);
          }
        }
        else if (o.k === "smoke") fx(o.x, o.y, o.z, o.s * (0.8 + 1.5 * (1 - fd2)), 17, o.c || [0.30, 0.30, 0.32], Math.min(1, fd2 * 1.5) * Math.min(1, o.t * 14) * (o.e || 0.60), 1, seat(o.x, o.y, o.z), wisp(o.s));
        else if (o.k === "dust") fx(o.x, o.y + o.s * 0.2, o.z, o.s * (1.9 - fd2), 17, warm(o, o.c || [0.17, 0.17, 0.13]), fd2 * fd2 * (o.d ? 0.30 : 0.09), 1, seat(o.x, o.y, o.z, 0.75), wisp(o.s), 1, 0.35);
        else if (o.k === "powder") fx(o.x, o.y + o.s * 0.2, o.z, o.s * (1.7 - fd2 * 0.9), 17, warm(o, o.c || [0.62, 0.66, 0.73]), fd2 * Math.min(1, o.t * 20) * (o.e || 0.50), 1, seat(o.x, o.y, o.z, 0.70), o.w ? 0.8 : wisp(o.s), o.w || 1, 0.30);
        else if (o.k === "ember") fx(o.x, o.y, o.z, o.s, 0, [3, 0.75, 0.10], fd2 * (0.6 + 0.4 * Math.sin(o.t * 50 + o.h * 9)), 0);
        else {
          var c2 = Math.cos(o.r), s2 = Math.sin(o.r), c3 = Math.cos(o.r * 0.7 + o.h * 6), s3 = Math.sin(o.r * 0.7 + o.h * 6), z0 = o.s * Math.min(1, fd2 * 6), A1 = [c2 * z0, s2 * z0, 0], A2 = [-s2 * c3 * z0, c2 * c3 * z0, s3 * z0], A3 = [s2 * s3 * z0, -c2 * s3 * z0, c3 * z0];
          if (o.k === "conf" && gearHas("gear-corn")) { [A1, A2, A3].forEach(function (q) { for (j = 0; j < 3; j++) q[j] *= 1.05; }); gear("gear-corn", o.x, o.y, bzr, [0, 0, 0, 1], A3, A2, A1); } else if (o.k === "chunk" && gearHas("gear-shard")) { [A1, A2, A3].forEach(function (q) { for (j = 0; j < 3; j++) q[j] *= 0.40; }); gear("gear-shard", o.x, o.y, bzr, [0, 0, 0, 1], A3, A1, A2); } else
          if (o.k === "conf") put(M.pop, A1, A2, A3, o.x, o.y, bzr, o.c, 20, [0.50, 0.25, 0.055], o.near ? -0.02 - o.h : o.h);
          else if (o.k === "turf") put(M.kern, A1, A2.map(function (q) { return q * 0.55; }), A3, o.x, o.y, bzr, o.c, 5);
          else if (o.k === "brand") {                      // a burning scrap, and the little it lights
            put(M.box, A1.map(function (q) { return q * 2.2; }), A2.map(function (q) { return q * 0.4; }), A3.map(function (q) { return q * 1.4; }), o.x, o.y, bzr, o.c, 5); q7 = Math.min(1, o.t * 12) * Math.min(1, fd2 * 2.6); k7 = (0.26 + 0.30 * o.h) * (0.75 + 0.25 * Math.sin(o.t * 23 + o.h * 40));
            if (o.down) { fx(o.x, o.y + k7 * 0.42, o.z, k7 * 0.42, 21, [1, 1, 1], q7, 0.75, [0, -k7 * 1.1, 0], o.h, 1, 0.72); if (o.x > -29) fx(o.x, 0.03, o.z, 0.75, 12, [0.30, 0.060, 0.006], q7 * 0.55, 0); } else fx(o.x - o.vx * 0.024, o.y - o.vy * 0.024 + 0.03, o.z - o.vz * 0.024, k7 * 0.34, 21, [1, 1, 1], q7, 0.75, [o.vx * 0.055, o.vy * 0.055 - 0.06, o.vz * 0.055], o.h, 1, 0.80);
          } else o.g.forEach(function (g) {                // a piece of the cart, turning about its own axis from where it stood
            var w = o.ax, cs8 = Math.cos(o.r), sn8 = Math.sin(o.r), grow1 = Math.min(1, fd2 * 8), burnt = 1 - 0.86 * ss(0, 0.10, o.t); function turn8(v) { var d8 = (v[0] * w[0] + v[1] * w[1] + v[2] * w[2]) * (1 - cs8), x8 = cross(w, v); return [v[0] * cs8 + x8[0] * sn8 + w[0] * d8, v[1] * cs8 + x8[1] * sn8 + w[1] * d8, v[2] * cs8 + x8[2] * sn8 + w[2] * d8]; }
            var X8 = [g[1] * grow1, 0, 0], Y8 = [0, g[2] * grow1, 0], Z8 = [0, 0, g[3] * grow1], off8 = turn8([g[6] || 0, 0, 0]), C8 = [g[4][0] * burnt, g[4][1] * burnt, g[4][2] * burnt];
            if (g[0] === "hoop") { X8 = [0, g[1] * grow1, 0]; Y8 = [g[2] * grow1, 0, 0]; } if (g[0] === "cloth") {
              var fl8 = 1 + 0.40 * Math.sin(o.t * 19 + g[6] * 2), Zz = turn8(Z8), Yy = turn8([0.18 * g[1] * Math.sin(o.t * 13 + g[6]) * grow1, g[2] * fl8 * grow1, 0]), Xx = turn8(X8); put(M.cloth, Xx, Yy, Zz, o.x, o.y, bzr, g[4], 22, [0.028, 0.028, 0.032], g[6] + Math.min(0.98, 0.25 + o.t * 0.8));
              if (fd2 > 0.35) [[-0.34, 0.24], [0.02, 0.30], [0.33, 0.22], [0.18, 0.62]].slice(0, V.level > 1 ? 2 : 4).forEach(function (w9, n9) { var hh = (0.55 + 0.35 * hash(n9 * 3.1 + g[6])) * (0.8 + 0.2 * Math.sin(o.t * 27 + n9 * 2)) * clamp(o.t * 9, 0, 1), px9 = o.x + Xx[0] * w9[0] + Zz[0] * (w9[1] - 0.5), py9 = o.y + Xx[1] * w9[0] + Zz[1] * (w9[1] - 0.5) + 0.10, pz9 = o.z + Xx[2] * w9[0] + Zz[2] * (w9[1] - 0.5), ax9 = [o.vx * 0.030, o.vy * 0.030 - hh, o.vz * 0.030]; fx(px9 - ax9[0] / 2, py9 - ax9[1] / 2, pz9 - ax9[2] / 2, 0.17, 21, [1, 1, 1], Math.min(1, (fd2 - 0.35) * 5), 0.75, ax9, (n9 * 0.27 + 0.1 * g[6]) % 1, 1, 0.80); }); return;
            }
            if (g[7]) { var up8 = turn8([0, g[2] * grow1, 0]), bn8 = turn8([0.22 * grow1, g[2] * 0.92 * grow1, 0.10 * grow1]); put(M.pole, turn8(X8), up8, turn8(Z8), o.x - up8[0], o.y - up8[1], bzr - up8[2], C8, 5); put(M.pole, turn8(X8), bn8, turn8(Z8), o.x, o.y, bzr, C8, 5); return; }
            put(M[g[0]], turn8(X8), turn8(Y8), turn8(Z8), o.x + off8[0], o.y + off8[1], bzr + off8[2], g[5] === 21 ? g[4] : C8, g[5], null, o.h);
          });
        }
      }
      }
      var wet = s.rain + s.snow, nd = Math.round((s.calm ? 100 : [1150, 820, 480, 170][V.level]) * wet);
      if (!tin && nd) for (i = 0; i < nd; i++) {                // rain and snow, in a box carried along with the camera
        var h0 = hash(i + 0.1), h1b = hash(i + 0.5), h2 = hash(i + 0.9), snow = s.snow > s.rain, fall = snow ? 1.7 + h2 * 1.5 : 27 + h2 * 9, dx = -2 - h0 * 34 + (snow ? Math.sin(t * (0.5 + h1b * 0.7) + i) * 0.9 + Math.sin(t * 2.3 + i * 1.7) * 0.16 : 0), dy = cy + 13 - ((t * fall + h1b * 26 + cy) % 26), dz = ((h2 * 70 - oz) % 70 + 70) % 70 - 14; if (dy < 0) continue;
        var sm9 = clamp(Math.hypot(dx, dy - cy, dz) / 11, 0.2, 1);      // close to the lens a flake or a drop is a thin, faint smear, not a white bar
        var h3 = hash(i + 0.3), near9 = 1 - sm9, up9 = 0.55 + 0.60 * clamp(dy / 24, 0, 1); if (snow) fx(cx + dx, dy, oz + dz + Math.cos(t * (0.4 + h3 * 0.6) + i * 2.3) * 0.8, 0.034 + 0.050 * h3 * h3 + 0.05 * near9 * near9, 0, [1.4, 1.45, 1.5], (1.05 - 0.75 * near9) * up9, 0.3 * sm9, s.mode === "fly" ? [0.02, 0.04, -f.speed * 0.0040] : null); else { var len9 = (0.42 + 0.95 * h3 * h3) * (0.45 + 0.55 * sm9), gust = 0.10 + 0.07 * Math.sin(t * 0.7 + dz * 0.09); fx(cx + dx, dy, oz + dz, 0.0085 * sm9, 3, [0.74, 0.79, 0.86], (0.24 + 0.60 * h3 * h3 * h3) * (0.35 + 0.65 * sm9) * up9 * 1.3, 0, [len9 * gust, len9, -f.speed * 0.010 * len9]); }
      }

      // ---- shadows, from the near bank of lights
      var key = unit([0.46, 0.80, -0.34]), sR = unit(cross([0, 0, 1], key.map(function (q) { return -q; }))), sD = key.map(function (q) { return -q; }), sU = cross(sD, sR), far0 = clamp(cam.dd * 1.05, 19, 50), mid = [-3, 0, f.z - oz + far0 * 0.62], shOn = LV[V.level].sh && !tin ? (V.level < 2 ? 2 : 1) : 0;
      var shM = mul(ortho(far0 * 1.05, far0 * 1.2, 1, 170), look([mid[0] + key[0] * 60, key[1] * 60, mid[2] + key[2] * 60], sR, sU, sD));
      skyMap(s, oz, cam.pitch + Math.atan(sy));
      var fine9 = Math.min(19, size.h / (165 * sy)) * [1, 0.8, 0.5, 0][V.level]; send(); lineUp(fine9, Math.min(49, fine9 * 3.4));      // the finest for a man taller than 200 points on the screen, the coarsest under 60
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      var shy = M.ball.count; if (V.level < 3 && s.mode === "fly" && !inArm) M.ball.count = 0;      // over the grass the ball's shades are four faint ones, not one hard one (marked, in BIG_F)
      gearSend(cx, cy, sy);
      if (shOn) { gl.bindFramebuffer(gl.FRAMEBUFFER, sh.f); gl.viewport(0, 0, sh.s, sh.s); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); drawParts(P.depth, { uVP: shM }, true); drawMen(P.menDepth, { uVP: shM }, true); gl.disable(gl.POLYGON_OFFSET_FILL); }
      if (shOn && gearOn.length) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); gearDraw(P.gearDepth, { uVP: shM }, 2); gl.disable(gl.POLYGON_OFFSET_FILL); }

      M.ball.count = shy;
      // ---- the picture
      // ---- the shade on the grass: the bank a man stands before gives nearly half of his light, the next ones and those behind the camera a sixth to a third, as measured in photographs of night games; the stands and the sky send the rest
      var lamps = (1 - 0.65 * s.black) * (1 - 0.12 * s.sun) * (1 - 0.2 * s.rain) * (1 - 0.15 * s.snow), full = V.level < 2, banks = [((oz % 264) + 264) % 264, END - 4 - oz, 66, full ? 6 : 4], share = [1, 0.53 * lamps, full ? 0.18 * lamps : 0, 0.88];
      shadeGrass(vp, eye, banks);
      var fire = [0, 0, 0, 0]; bits.forEach(function (b) { if (b.k !== "fire" || b.t < 0) return; var g = clamp((1 - b.t / b.m) * 1.45 - 0.25, 0, 1) * b.s * b.s / (1 + b.y * b.y * 0.06); fire[0] += b.x * g; fire[1] += b.y * g; fire[2] += (b.z - oz) * g; fire[3] += g; });      // where the flames are, and how bright they are
      if (fire[3] > 0) fire = [fire[0] / fire[3], fire[1] / fire[3], fire[2] / fire[3], Math.min(1, fire[3] / 14) * (1 - 0.5 * clamp(light.i - 0.3, 0, 1))];      // the flash of the blast itself lights the grass already
      dark = { share: share, banks: banks, fire: fire, ball: [bx, by, bzz - oz], sink: 0.02, occ: new Float32Array(48), lean: new Float32Array(48), n: 0 };
      for (var oi = 0; oi < M.pole.count && dark.n < 12; oi++) { var od = M.pole.data, oo = oi * N, or2 = Math.hypot(od[oo], od[oo + 1], od[oo + 2]), up2 = od[oo + 5]; if (or2 < 0.16 || up2 < 0.5 || Math.abs(od[oo + 3]) > 10 || Math.abs(od[oo + 11] - (f.z - oz)) > 40) continue; dark.occ.set([od[oo + 3], od[oo + 11], or2, od[oo + 7] + up2], dark.n * 4); dark.lean.set([od[oo + 4] / up2, od[oo + 6] / up2, od[oo + 7], 0], dark.n * 4); dark.n += 1; }
      for (oi = 0; oi < M.dummy.count && dark.n < 12; oi++) { od = M.dummy.data; oo = oi * N; up2 = od[oo + 5]; if (up2 < 0.4 || Math.abs(od[oo + 11] - (f.z - oz)) > 40) continue; or2 = Math.hypot(od[oo], od[oo + 1], od[oo + 2]); dark.occ.set([od[oo + 3] - od[oo + 4], od[oo + 11] - od[oo + 6], or2, od[oo + 7] + up2], dark.n * 4); dark.lean.set([od[oo + 4] / up2, od[oo + 6] / up2, od[oo + 7] - up2, 0], dark.n * 4); dark.n += 1; }      // the pads of a sled
      var lid = new Float32Array(16), lidY = new Float32Array(4), ln = 0; for (oi = 0; oi < M.box.count && ln < 4; oi++) { od = M.box.data; oo = oi * N; if (od[oo] < 1.2 || od[oo + 10] < 1.2 || od[oo + 5] > 0.2 || od[oo] > 6 || od[oo + 7] < 0.5 || Math.abs(od[oo + 3]) > 10 || Math.abs(od[oo + 11] - (f.z - oz)) > 40) continue; lid.set([od[oo + 3], od[oo + 11], od[oo] / 2, od[oo + 10] / 2], ln * 4); lidY[ln++] = od[oo + 7] - od[oo + 5] / 2; }      // counters and shelves: wide, thin and off the ground
      gl.useProgram(P.fx.p); set(P.fx, "uShare", share); set(P.fx, "uBanks", banks); set(P.fx, "uDk0", 14); set(P.fx, "uDk1", 15); set(P.fx, "uDkS", [1 / size.w, 1 / size.h]); [0, 1].forEach(function (q) { gl.activeTexture(gl.TEXTURE0 + 14 + q); gl.bindTexture(gl.TEXTURE_2D, dk.t[q]); }); gl.activeTexture(gl.TEXTURE0);
      var rn = Math.min(16, rings.length), ra = new Float32Array(64), rc = new Float32Array(48); for (i = 0; i < rn; i++) { ra.set(rings[i].slice(0, 4), i * 4); rc.set(rings[i].slice(4), i * 3); } rings.length = 0;
      var L = lightOf(s, col, eye, vp, { uRing: ra, uRingC: rc, uRingN: rn, uLid: lid, uLidY: lidY, uLidN: ln, uHot: s.fire ? 2 : 0, uShM: shM, uShOn: shOn, uPt: light.i > 0.12 || !(s.fire || s.burn) ? [light.x, light.y, light.z - oz, light.i] : [f.x, f.y, f.z - oz, 1.1 + 0.3 * Math.sin(t * 31)] });
      L.uPix = 2 * sy / size.h;                               // how much of the world a pixel covers, a yard away
      L.uPtK = light.i > 0.12 ? light.p || 0.022 : s.fire || s.burn ? 0.12 : 0.022;      // how close to it the light stays on the grass
      if (light.c && light.i > 0.12) L.uPtC = light.c;       // a fire lights things its own color
      else if (s.fire || s.burn) { L.uPtC = [1, 0.40, 0.08]; L.uPt[3] *= clamp((8.5 - f.y) / 5, 0, 1); }      // and a burning ball only what is near it
      var bright = [0, -99, 0, 0]; if (light.b) { bright = [light.x, light.y * 0.7, light.z - oz, light.g || 0]; L.uPt[3] *= 0.42; }
      if (street) { street.sharp = size.h / (2 * sy) / 1383; street.gloss = clamp(2 - V.soft, 0, 1); street.begin(L, oz); if (street.gloss > 0 && s.snow < 0.5 && street.seen.length) street.mirror(L, size.w >> 1, size.h >> 1); }
      // the picture on the big board is the last one drawn, close in on the ball
      gl.useProgram(P.big.p); bindTex(P.big, "uFeed", size.lens.t, 13); gl.activeTexture(gl.TEXTURE0); set(P.big, "uEase", V.level > 1 ? 1 : 0); set(P.big, "uFeedAt", V.feed || [0.5, 0.5, 0.09, 0.09]); (function (m, z) { var w = Math.max(0.1, m[3] * bx + m[7] * by + m[11] * z + m[15]), hv = 0.052, hu = Math.min(0.45, hv * 2.03 / asp); V.feed = [clamp((m[0] * bx + m[4] * by + m[8] * z + m[12]) / w * 0.5 + 0.5 - hu * 0.24, hu, 1 - hu), clamp((m[1] * bx + m[5] * by + m[9] * z + m[13]) / w * 0.5 + 0.5, hv, 1 - hv), hu, hv]; })(vp, bzz - oz);
      gl.bindFramebuffer(gl.FRAMEBUFFER, size.main); gl.viewport(0, 0, size.w, size.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      var slowed = dt > 0 ? clamp(wdt / dt, 0, 1) : 0, turning = s.mode === "fly" && !inArm ? 16 * slowed / 120 : 0;      // how far it turns while the picture is taken
      gl.useProgram(P.part.p); set(P.part, "uSkin", [s.rain, soil, s.snow, turning]); set(P.part, "uChar", s.fire || s.burn ? 1 : 0);
      drawParts(P.part, L, true); drawMen(P.men, L);
      gearDraw(P.gear, L, 0);
      men.feet = null; var mu = new Float32Array(16), mn = 0; f.obs.forEach(function (o) { if (o.kind === "mud" && mn < 4 && o.z - oz > LEFT && o.z - oz < 160) { mu[mn * 4] = o.z - oz; mu[mn * 4 + 1] = K.THINGS.mud.half; mu[mn * 4 + 2] = o.look; mn += 1; } });
      var turfMk = new Float32Array(24), turfN = 0; for (i = marks.length - 1; i >= 0 && turfN < 6; i--) if (marks[i].z - oz > LEFT && marks[i].z - oz < 110) { turfMk.set([marks[i].z - oz, marks[i].r, marks[i].a, hash(marks[i].z)], turfN * 4); turfN += 1; }      // where the ball has bitten into the turf, or something has burned it
      gl.useProgram(P.big.p); set(P.big, "uMark", turfMk); set(P.big, "uMarks", turfN); set(P.big, "uBest", s.best > 20 ? s.best - oz : -999); set(P.big, "uFine", V.level < 2 ? 1 : 0); set(P.big, "uLowG", L.uLow); set(P.big, "uMidG", L.uMid); bindTex(P.big, "uBlade", T.turfBlade, 10); bindTex(P.big, "uFleck", T.turfFleck, 11);
      bindTex(P.big, "uDrift", T.drift, 12); set(P.big, "uAimG", aimed && !aimed.o ? [aimed.z - oz, markR / 0.9] : [0, 0]);      // the snow; and where the landing ring lies, which needs a groove to be seen in it
      var p = P.big; gl.useProgram(p.p); set(p, "uMud", mu); for (var u in L) set(p, u, L[u]); set(p, "uZ", oz % 6000); set(p, "uN0", oz - oz % 6000); set(p, "uEnd", END); set(p, "uCheer", s.cheer || 0); set(p, "uBall", [bx, by, bzz - oz]); set(p, "uArtLogo", logoAt); bindTex(p, "uArt", T.art, 0); bindTex(p, "uSh", sh.t, 1); bindTex(p, "uGrass", T.grass, 2); bindTex(p, "uFans", T.fans, 3);
      (function () {                                       // the marks in the grass
        var a = new Float32Array(48), b = new Float32Array(16), n = 0, wave = [0, 0, 0, 0], q; spots.forEach(function (q, i) { a.set(q, i * 4); });
        for (var i = scars.length - 1; i >= 0 && n < 4; i--) { var c = scars[i]; if (c.z - oz > LEFT && c.z - oz < 170) b.set([c.z - oz, c.r, c.k, c.b ? 1 - ss(1.2, 4.4, c.b.t) : 1], n++ * 4); }
        blasts.forEach(function (q) { if (q.t < 0.34) wave = [q.z - oz, 7 * (1 - Math.exp(-q.t / 0.16)), (1 - q.t / 0.34), 0.62]; }); if (f.wave && !f.wave.quiet) wave = [f.wave.z - oz, f.wave.r, 2.4 * (1 - f.wave.r / f.wave.max), 2.6];      // the shockwave: the grass goes flat under it and stands up again
        set(p, "uSpot", a); set(p, "uSpots", spots.length); set(p, "uScar", b); set(p, "uScars", n); set(p, "uAim", target); set(p, "uWave", wave); set(p, "uGlow", bright); q = Math.max.apply(null, lift.c); q = 0.14 * ss(0, 0.02, lift.t) * (1 - ss(0.05, 0.20, lift.t)) / q; set(p, "uLift", [lift.c[0] * q, lift.c[1] * q, lift.c[2] * q]); set(p, "uPlain", V.level > 1 ? 1 : 0);
        set(p, "uBallAt", [bx, by - stand, bzz - oz, (inArm ? 0.4 : 1) * (1 - 0.5 * s.black)]); set(p, "uBallR", [rad, lenb]); set(p, "uBall", [bx, 9999, bzz - oz]);      // (uBall: the one round blot the grass used to draw under it, now out of sight)
      })();
      gl.bindVertexArray(bigVao); gl.bindBuffer(gl.ARRAY_BUFFER, bigBuf); gl.bufferData(gl.ARRAY_BUFFER, bigData.subarray(0, bigN * 6), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, bigN);
      if (zE > -60) tiers(L, END, t, s.cheer || 0);
      var moonD = MOOND, moonC = moonOf(s);
      if (street) street.draw(L, oz, size.w, size.h);
      flatPass(L, vp, END - oz); gearDraw(P.gear, L, 1);
      skyPass(L, col, s, R2, U2, D, sx, sy, moonC, moonD); benchPass(L, vp, eye, D, s); fxPass(L, vp, eye, R2, U2, t); if (street) street.end();
      (function () {                                       // the ball's own speed as the lens sees it: a third of a frame's travel along its path, never more than half a ball; in a dive up to a whole one
        var G = P.lens, blob = [0, 0, 0, 1], go2 = [0, 0], v3 = [f.vx || 0, f.vy, f.vz], v = Math.hypot(v3[0], v3[1], v3[2]), len = Math.min(v / 60 * (f.diving ? 0.70 : 0.09), lenb * (f.diving ? 2 : 0.6)) * slowed;
        function at(k) { var x = bx + v3[0] / v * k, y = by + v3[1] / v * k, z = bzz - oz + v3[2] / v * k, w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; return [(vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w * 0.5 + 0.5, (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w * 0.5 + 0.5, w]; }
        if (s.mode === "fly" && !inArm && sp0 < 0 && v > 4 && len > 0.02) { var a = at(len / 2), b = at(-len / 2), c = at(0); if (c[2] > 1) { go2 = [b[0] - a[0], b[1] - a[1]]; blob = [c[0], c[1], (lenb * 1.2 + len) * Math.hypot(vp[1], vp[5], vp[9]) / c[2] * 0.5, size.w / size.h]; } }
        gl.useProgram(G.p); set(G, "uBlob", blob); set(G, "uStand", END - oz + 0.5); set(G, "uGo", go2); set(G, "uSoft", s.mode === "fly" && cx - bx > 1 ? ss(0.6, 3.0, cy + (by - cy) * (31 + cx) / (cx - bx)) * ss(4, 24, END - bzz) * blasts.reduce(function (a, b) { return a * Math.max(ss(9, 17, Math.abs(b.z - f.z)), ss(2.5, 5, b.t)); }, 1) * (1 + 0.35 * Math.max(s.rain, s.snow)) : 0);
      })();
      finish({ sx: sx, sy: sy, R: R2, U: U2, D: D, eye: eye, vp: vp, move: move.map(function (q) { return q * (s.calm ? 0 : 0.27); }), focus: [cam.dd + 75, cam.dd + 230], t: t, flash: s.flash, red: s.red, slow: s.slow, sun: s.sun });
      dark = NODARK; gl.useProgram(P.fx.p); set(P.fx, "uShare", dark.share); gl.useProgram(P.men.p); set(P.men, "uSink", 0);      // whatever else is drawn with these has no grass under it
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
