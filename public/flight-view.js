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
    "uniform vec3 uKey,uKeyC,uFillC,uRimC,uSkyA,uGndA,uFog,uCam;uniform float uFogD,uT,uRain,uSnow,uBlack,uHot;",
    "uniform highp sampler2DShadow uSh;uniform mat4 uShM;uniform float uShOn;",
    "float shade(vec3 p,vec3 n){if(uShOn<.5)return 1.;vec4 q=uShM*vec4(p+n*.05,1.);vec3 s=q.xyz*.5+.5;if(s.x<.01||s.y<.01||s.x>.99||s.y>.99||s.z>1.)return 1.;",
    " float a=0.;for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)-.5,float(i>>1)-.5)*.0013;a+=texture(uSh,vec3(s.xy+o,s.z-.0016));}return a*.25;}",
    "vec3 fog(vec3 c,vec3 p){float d=length(p-uCam);float f=1.-exp(-d*uFogD);return mix(c,uFog,f*f*.9+f*.1);}",
    "vec3 lit(vec3 p,vec3 n,vec3 al,float gl,float sp){vec3 v=normalize(uCam-p);float s=shade(p,n);",
    " vec3 L2=normalize(vec3(-uKey.x,uKey.y,uKey.z*.6)),L3=normalize(vec3(uKey.x*.7,.42,.85));",
    " float d1=max(dot(n,uKey),0.)*s,d2=max(dot(n,L2),0.),d3=max(dot(n,L3),0.);",
    " vec3 amb=mix(uGndA,uSkyA,n.y*.5+.5);float fr=pow(1.-max(dot(n,v),0.),4.);",
    " float under=.62+.38*smoothstep(-.7,.5,n.y);vec3 c=al*(amb*under+uKeyC*d1*1.12+uFillC*d2*.55+uRimC*d3*.42);",
    " float h1=pow(max(dot(n,normalize(uKey+v)),0.),gl)*s,h2=pow(max(dot(n,normalize(L2+v)),0.),gl);",
    " c+=sp*(uKeyC*h1+uFillC*h2)+uRimC*fr*(.16+sp*.6)*(.30+d3*1.4)*smoothstep(-.5,.4,n.y);return c;}",
    "float h11(float n){return fract(sin(n*127.1)*43758.5453);}float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}",
    "float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}",
    "float fbm(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.27+vn(p*4.3+3.)*.15+vn(p*8.7)*.08;}"
  ].join("\n");

  var PART_V = HEAD + [
    "layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aU;",
    "layout(location=3) in vec4 i0;layout(location=4) in vec4 i1;layout(location=5) in vec4 i2;layout(location=6) in vec4 iC;layout(location=7) in vec4 iD;",
    "uniform mat4 uVP;out vec3 vP,vN,vL,vU;flat out vec4 vC,vD;",
    "void main(){mat3 m=mat3(i0.xyz,i1.xyz,i2.xyz);vec3 t=vec3(i0.w,i1.w,i2.w);vP=m*aP+t;vec3 s=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));vN=m*(aN/max(s,vec3(1e-8)));vL=aP;vU=aU;vC=iC;vD=iD;gl_Position=uVP*vec4(vP,1.);}"
  ].join("\n");
  var PART_F = HEAD + LIGHT + [
    "in vec3 vP,vN,vL,vU;flat in vec4 vC,vD;out vec4 o;uniform sampler2D uNum;",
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
    " else if(m==6){if(vU.z<.5){vec2 g=vec2(vU.x*12.,vU.y*15.);vec2 c=fract(g)-.5;float d=1.-smoothstep(.25,.62,length(c*vec2(1.,1.1)));al*=.52+.62*d;n=normalize(n+vec3(c.x,c.y*.8,c.x)*.5);gl=50.;sp=.55*d;em=al*(.38+vD.a);}else{al*=.6+.6*vU.y;sp=.08;em=al*.12;}}",
    " else if(m==7){float s=step(.5,fract(atan(vL.x,vL.z)*2.55+.25));al=mix(vec3(.03),vec3(.92),s);if(vD.a>.5)al=vC.rgb;}",
    " else if(m==8){float f=pow(1.-abs(dot(n,v)),2.2);em=al*(f*3.2+.12);al*=.05;gl=120.;sp=.9;}",
    " else if(m==9){float r=vL.y;float s=step(.5,fract(r*2.+atan(vL.x,vL.z)*.16));al=mix(al,vD.rgb,s);sp=.18;gl=30.;}",
    " vec3 c=lit(vP,n,al,gl,sp)+em;if(uSnow>.01&&m!=3&&m!=4&&m!=8&&m!=6)c=mix(c,(uSkyA+uKeyC*.8)*.85,uSnow*smoothstep(.62,.9,n.y)*.55);",
    " o=vec4(fog(c,vP),1.);}"
  ].join("\n");
  var DEPTH_V = HEAD + "layout(location=0) in vec3 aP;layout(location=3) in vec4 i0;layout(location=4) in vec4 i1;layout(location=5) in vec4 i2;uniform mat4 uVP;void main(){gl_Position=uVP*vec4(mat3(i0.xyz,i1.xyz,i2.xyz)*aP+vec3(i0.w,i1.w,i2.w),1.);}";
  var DEPTH_F = HEAD + "void main(){}";

  // the ground and the building: a few very large faces, everything on them worked out in the shader
  var BIG_V = HEAD + "layout(location=0) in vec3 aP;layout(location=1) in vec3 aK;uniform mat4 uVP;out vec3 vP,vK;void main(){vP=aP;vK=aK;gl_Position=uVP*vec4(aP,1.);}";
  var BIG_F = HEAD + LIGHT + [
    "in vec3 vP,vK;out vec4 o;uniform sampler2D uArt,uGrass;uniform vec4 uF[5];uniform float uZ,uCheer,uGold;uniform vec3 uBall;uniform vec4 uArtLogo;",
    "float line(float d,float w){float a=fwidth(d)*.75+.0001;return (1.-smoothstep(w-a,w+a,abs(d)))*min(1.,w/(a*.7));}",
    "vec4 art(vec2 q,vec4 r){if(q.x<.02||q.y<.05||q.x>.98||q.y>.95)return vec4(0.);vec2 uv=r.xy+q*r.zw;return textureGrad(uArt,uv,dFdx(vP.xz).xy*0.+dFdx(uv),dFdy(uv));}",
    "vec3 turf(vec3 p){float wz=p.z+uZ;float lz=-1.,gp=0.;vec4 F=vec4(0);bool ins=false;for(int i=0;i<5;i++){float l=p.z-uF[i].x;if(l>=0.&&l<120.+uF[i].y){lz=l;F=uF[i];}}",
    " float x=p.x,ax=abs(x);float dist=length(p-uCam);",
    " vec3 g1=texture(uGrass,vec2(x,wz)*.21).rgb,g2=texture(uGrass,vec2(x*.93+wz*.05,wz)*.043+.37).rgb;float big=fbm(vec2(x,wz)*.09);",
    " float close=smoothstep(26.,5.,dist);vec3 g3=texture(uGrass,vec2(x*.97-wz*.08,wz)*.62+.13).rgb;float blade=mix(g1.r,g3.r*.65+g1.r*.35,close);",
    " vec3 col=vec3(.026,.070,.021)*(.10+1.95*blade*blade*1.7)*(.62+.8*g2.g);col=mix(col,vec3(.070,.082,.030)*(.4+1.2*blade),smoothstep(.45,.85,big)*.42);",
    " float mow=smoothstep(-.02,.02,sin(lz*3.14159/5.));vec3 v=normalize(uCam-p);float lean=mix(-1.,1.,mow)*(.55+.45*smoothstep(0.,.7,abs(v.z)));col*=1.+.27*lean;",
    " float paint=0.;vec3 pc=vec3(.80,.82,.80);float yd=lz-10.;",
    " bool on=lz>=0.&&lz<=120.&&ax<28.6;",
    " if(on){",
    "  if(ax<26.67){",
    "   if(yd>-.1&&yd<100.1){float m5=abs(mod(yd+2.5,5.)-2.5);paint=max(paint,line(m5,.07));float m1=abs(mod(yd+.5,1.)-.5);float hs=max(1.-smoothstep(.33,.37,abs(ax-6.67)),1.-smoothstep(.30,.34,abs(ax-26.1)));paint=max(paint,line(m1,.055)*hs);",
    "    float k=floor(yd/10.+.5);if(k>.5&&k<9.5){float ly=yd-k*10.;float n=k<=5.?k:10.-k;vec2 q;if(x<0.)q=vec2(.5-ly/5.2,.5+(-x-18.)/2.6);else q=vec2(.5+ly/5.2,.5+(x-18.)/2.6);",
    "     if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)paint=max(paint,art(q,vec4((n-1.)*.2,.75,.2,.125)).a);}",
    "    vec4 L=art(vec2(.5+x/21.,.5-(yd-50.)/(21.*uArtLogo.w)),vec4(uArtLogo.xy,uArtLogo.z,uArtLogo.z*uArtLogo.w));col=mix(col,L.rgb*(.55+.8*g1.r),L.a*.93);}",
    "   else{float ez=yd<0.?yd+10.:yd-100.;vec3 b=vec3(.028,.026,.024)*(.6+1.*g1.r);col=mix(col,b,.90);float a=art(vec2(.5+x/44.,.5-(ez-5.)/7.6),vec4(0.,.875,1.,.125)).a;paint=max(paint,a);pc=mix(pc,vec3(.95,.62,.03),step(.01,a));}",
    "   paint=max(paint,max(line(yd,.12),line(yd-100.,.12)));",
    "   float gd=100.-yd;float co=ax-15.;if(F.z<.5&&gd>-.2&&gd<10.&&co>0.&&ax<26.5){float e=smoothstep(0.,.25,co)*smoothstep(10.,9.6,gd);float ed=max(smoothstep(.42,.30,co),smoothstep(9.45,9.7,gd));float pul=.5+.5*sin(uT*4.-gd*.9);float ch=smoothstep(.1,.0,abs(fract(gd*.3+co*.12+uT*.9)-.5)-.10);col=mix(col,vec3(.78,.46,.015)*(.45+.9*blade),e*(.62+.18*ch));col+=vec3(1.,.58,.03)*e*(.05+.07*pul+.20*ch+.9*ed)*uGold;}",
    "  }else paint=max(paint,1.);",
    "  float bd=max(ax-26.67,max(-lz,lz-120.));paint=max(paint,step(0.,bd));",
    " }else{col*=.62;if(ax>28.6)col=mix(col,vec3(.055,.055,.06)*(.7+.5*g2.r),.92);}",
    " paint*=.50+.62*smoothstep(.12,.55,blade+.18);col=mix(col,pc,clamp(paint,0.,1.)*.92);",
    " float sn=uSnow*smoothstep(.12,.62,fbm(vec2(x,wz)*.16)+.30*uSnow+.12*g1.b);col=mix(col,vec3(.66,.72,.80)*(.8+.3*g1.b),sn*.66);",
    " vec3 n=normalize(vec3((mix(g1.r,g3.r,close)-.5)*1.1,1.,(mix(g1.g,g3.g,close)-.5)*1.1));float s=shade(p,vec3(0,1,0));float pool=.72+.50*pow(.5+.5*cos((wz-22.)*6.28318/44.),2.)*smoothstep(30.,8.,abs(ax-14.))-.16*smoothstep(12.,0.,ax);vec3 c=col*(uSkyA*.9+(uKeyC*max(dot(n,uKey),0.)*1.05*mix(.24,1.,s)+uFillC*.42)*pool);",
    " float wet=uRain;vec3 r=reflect(-v,normalize(mix(n,vec3(0,1,0),wet*.75)));float gz=pow(1.-max(v.y,0.),4.);",
    " float bank=pow(max(0.,1.-abs(fract((wz+p.z*.0+r.z/max(r.y,.06)*20.)/44.)-.5)*2.4),3.)*smoothstep(.25,.75,abs(r.x)/max(r.y,.05)*.35);",
    " c+=uKeyC*(gz*(.03+.07*g1.b)*pool+wet*(.04+.60*bank*gz+.10*gz))+uKeyC*pow(max(dot(n,normalize(uKey+v)),0.),60.)*.10*s*blade*(1.-uSnow);",
    " vec2 bd2=p.xz-uBall.xz;float bl=exp(-dot(bd2,bd2)*2.2/(1.+uBall.y*.25))*.55/(1.+uBall.y*.12);c*=1.-bl;c+=vec3(1.,.62,.1)*uHot*.10*exp(-dot(bd2,bd2)*.12)/(1.+uBall.y*.4);return c;}",
    // the crowd: a cell for every seat
    "vec3 crowd(vec3 p,vec2 q,float up){vec2 s=q/vec2(.62,.92);vec2 id=floor(s),f=fract(s);float w=max(fwidth(s.x),fwidth(s.y));float h=h21(id),h2=h21(id+91.7),h3=h21(id+17.3);",
    " float sec=floor(q.x/15.);bool gold=mod(sec+floor(q.y/60.),2.)<.5;vec3 shirt=gold?vec3(.86,.56,.03):vec3(.050,.048,.052);if(h<.10)shirt=vec3(.62,.62,.64);if(h>.955)shirt=gold?vec3(.05):vec3(.80,.52,.03);",
    " vec3 mean=mix(shirt,shirt,0.)*0.+(gold?vec3(.50,.335,.05):vec3(.105,.085,.075));",
    " float ex=.05+.22*uCheer;float bob=abs(sin(uT*(5.+3.*h2)+h*40.))*ex;vec2 c=vec2(f.x-.5-(h3-.5)*.22,f.y-bob);",
    " vec3 back=vec3(.030,.030,.034)*(.6+.8*f.y);vec3 col=back;float body=smoothstep(.40,.34,abs(c.x)+max(0.,c.y-.42)*1.1)*step(c.y,.66);col=mix(col,shirt*(.55+.75*c.y),body);",
    " float arms=step(1.-.30*uCheer-.05,h2)*step(.45,c.y)*smoothstep(.09,.05,abs(abs(c.x)-.30));vec3 skin=mix(vec3(.62,.42,.30),vec3(.26,.16,.11),step(.72,h3));col=mix(col,skin,arms);",
    " float hd=length((c-vec2(0.,.70))*vec2(1.,.92));col=mix(col,h2<.55?shirt*.8+.02:skin*.4,smoothstep(.20,.16,hd));col=mix(col,skin,smoothstep(.155,.12,length((c-vec2(0.,.655))*vec2(1.,1.1))));",
    " if(h>.93&&h<.955)col=back;col=mix(col,mean*(.55+.62*vn(id*.31)+.42*vn(id*.09+5.)),smoothstep(.55,1.5,w));",
    " float a=abs(fract(q.x/15.)-.5)*15.;col=mix(vec3(.10,.10,.105)*(1.+.3*step(.5,fract(s.y))),col,smoothstep(.55,.70,7.5-a));",
    " vec3 c2=col*(uSkyA*1.05+(uKeyC*(.30+.08*up)+uFillC*.18)*(.62+.5*pow(.5+.5*cos((q.x-22.)*6.28318/44.),2.)));",
    " float tw=h21(id+floor(uT*7.+h*9.)*3.1);c2+=vec3(1.,.97,.9)*step(.99965-.0006*uCheer,tw)*5.*(1.-uBlack);",
    " c2+=uBlack*vec3(.75,.88,1.)*step(.80,h2)*smoothstep(.24,.05,length(c-vec2(.12*sin(uT*1.4+h*6.),.62)))*1.7;c2+=uBlack*vec3(.13,.15,.18)*smoothstep(.6,1.6,w)*.5;return c2;}",
    "void main(){int k=int(vK.x+.5);vec3 c;vec2 q=vK.yz;",
    " if(k==0)c=turf(vP);",
    " else if(k==2)c=crowd(vP,q,vP.y/40.);",
    " else if(k==1){c=vec3(.022)*(.5+uSkyA*3.+uKeyC*.8);float u=fract(q.x/18.);vec4 t=art(vec2((u-.2)/.6,1.-(q.y-.22)/.60),vec4(0.,.875,1.,.125));c=mix(c,vec3(1.3,.82,.05),t.a);c+=vec3(1.1,.68,.03)*smoothstep(.05,.02,abs(q.y-.96));}",
    " else if(k==3){float u=fract(q.x/3.6);vec2 id=floor(vec2(q.x/3.6,0.));float led=smoothstep(.34,.32,q.y);float win=step(.40,q.y)*step(q.y,.93)*step(.05,u)*step(u,.95);float on=.35+.65*h21(id+4.);",
    "  c=vec3(.05)*(uSkyA+uKeyC*.3);c=mix(c,vec3(1.,.80,.52)*on*(.45+.35*vn(vec2(q.x*2.,q.y*9.)))*(1.-.55*uBlack),win);float s=fract(q.x/26.-uT*.10);float t=art(vec2(s*1.5-.25,1.-q.y/.34),vec4(0.,.875,1.,.125)).a;c=mix(c,vec3(.015,.012,.01)+vec3(2.,1.22,.07)*t+vec3(1.5,.9,.04)*smoothstep(.02,.0,abs(q.y-.02)),led);}",
    " else if(k==4){c=vec3(.050,.052,.058)*(.7+.5*vn(q*.6))*(uSkyA*1.4+uKeyC*.30);}",
    " else if(k==5){float z=vP.z+uZ;float r=abs(fract(z/9.)-.5)*9.;float panel=step(.06,fract(z/3.))*step(.04,fract(q.y*6.));c=vec3(.035,.034,.036)*(.6+.5*panel)*(.5+.5*vn(vec2(z*.8,q.y*30.)));float ring=smoothstep(.20,.12,r);c+=vec3(2.6,1.55,.10)*ring;c+=vec3(1.,.58,.05)*.16*exp(-r*.75);float run=exp(-abs(fract(z/60.-uT*1.6)-.5)*22.);c+=vec3(1.,.7,.2)*ring*run*3.;}",
    " else if(k==6){vec2 u=q;c=vec3(.010,.010,.012);vec4 L=art(vec2(.5+(u.x-.5)*1.5,.5+(u.y-.5)*(1.5*.36/uArtLogo.w)),vec4(uArtLogo.xy,uArtLogo.z,uArtLogo.z*uArtLogo.w));c=mix(vec3(.05,.036,.012),L.rgb*1.5,L.a);c*=.85+.15*step(.5,fract(u.y*90.));float e=min(min(u.x,1.-u.x)*2.8,min(u.y,1.-u.y));c+=vec3(1.6,1.,.06)*smoothstep(.03,.015,e);}",
    " o=vec4(k==5||k==6?mix(c,uFog,.0):fog(c,vP),1.);}"
  ].join("\n");

  var SKY_V = HEAD + "out vec2 q;void main(){q=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(q*2.-1.,.99999,1.);}";
  var SKY_F = HEAD + LIGHT + "in vec2 q;out vec4 o;uniform vec3 uR,uU,uD;uniform vec3 uTop,uMid,uLow;uniform float uSun;void main(){vec2 p=q*2.-1.;vec3 d=normalize(uD+uR*p.x+uU*p.y);float h=max(d.y,0.);vec3 c=mix(uLow,uMid,smoothstep(0.,.22,h));c=mix(c,uTop,smoothstep(.15,.75,h));" +
    "vec2 u=d.xz/(h+.12);float cl=fbm(u*1.3+uT*.012);float w=smoothstep(.48,.80,cl);c=mix(c,mix(uLow*1.25+.01,uMid,.35)*(1.+uSun*.7),w*(.30+.35*uRain+.3*uSnow+.35*uSun)*smoothstep(.02,.2,h));" +
    "c+=uSun*vec3(1.6,.55,.12)*pow(max(dot(d,normalize(vec3(-.25,.07,1.))),0.),18.)*.8;vec2 s0=d.xy/max(d.z,.1)*150.,s=floor(s0);float st=step(.9965,h21(s))*h21(s+3.)*smoothstep(.32,.0,length(fract(s0)-.5))*2.;c+=st*(1.-uSun)*(1.-uRain)*(1.-uSnow)*(1.-w)*smoothstep(.05,.3,h)*.9;o=vec4(c,1.);}";

  // light, smoke, sparks, rings, signs and rain: faces turned to the camera. Alpha 0 adds light, alpha 1 covers.
  var FX_V = HEAD + "layout(location=1) in vec4 i0;layout(location=2) in vec4 i1;layout(location=3) in vec4 i2;layout(location=4) in vec4 i3;uniform mat4 uVP;uniform vec3 uCam,uRt,uUp;out vec2 q;flat out vec4 vC,vM;out float vD;" +
    "void main(){q=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:-1.,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5?1.:-1.);vec3 p;int k=int(i1.w+.5);float s=i0.w;if(k==13)p=i0.xyz+i1.xyz*(q.y*.5+.5)+vec3(i1.z,0.,-i1.x)/max(length(i1.xz),.01)*q.x*s;else if((k>=10&&k<14)||k==15)p=i0.xyz+vec3(q.x*s,0.,q.y*s);else if(dot(i1.xyz,i1.xyz)>0.){vec3 a=i1.xyz,w=normalize(cross(a,uCam-i0.xyz));p=i0.xyz+a*(q.y*.5)+w*q.x*s;}else p=i0.xyz+(uRt*q.x*i3.y+uUp*q.y)*s;vC=i2;vM=vec4(i3.x,i3.z,i3.w,i1.w);vD=length(p-uCam);gl_Position=uVP*vec4(p,1.);}";
  var FX_F = HEAD + "in vec2 q;flat in vec4 vC,vM;in float vD;out vec4 o;uniform sampler2D uArt,uFolk;uniform vec3 uFog;uniform float uFogD,uT;void main(){float r=length(q);int k=int(vM.w+.5);float a=0.;vec3 c=vC.rgb;" +
    "if(k==0){a=pow(max(0.,1.-r),2.);}else if(k==1){float an=atan(q.y,q.x);a=pow(max(0.,1.-r),3.5)+.6*pow(max(0.,1.-r),1.4)*.25+.35*pow(max(0.,1.-abs(q.y)*14.),2.)*pow(max(0.,1.-abs(q.x)),2.);}" +
    "else if(k==3){a=(1.-abs(q.x))*(1.-q.y*q.y);}else if(k==4){vec2 u=q*.5+.5;vec4 t=texture(uArt,vec2((vM.x+u.x)/8.,.625+(1.-u.y)*.125));a=t.a;}" +
    "else if(k==5){a=smoothstep(1.,.1,r)*.8;}else if(k==6){vec2 u=q*.5+.5;vec4 t=texture(uFolk,vec2((vM.x+u.x)/8.,u.y));if(t.a<.35)discard;float f=1.-exp(-vD*uFogD);o=vec4(mix(t.rgb*c,uFog,f*f*.9+f*.1),1.);return;}" +
    "else if(k==7){a=smoothstep(.10,.0,abs(r-.86))*.9+smoothstep(.86,.5,r)*.0;a+=pow(max(0.,1.-abs(r-.8)*2.4),3.)*.25;}" +
    "else if(k==10){a=smoothstep(.07,.0,abs(r-.9))+.35*smoothstep(.45,1.,r)*step(r,.92);}else if(k==11){float an=atan(q.y,q.x)+uT*2.2;a=smoothstep(.12,.05,abs(r-.82))*step(.35,abs(sin(an*2.)))+.22*smoothstep(1.,.2,r)*step(r,.82);}" +
    "else if(k==12){a=smoothstep(1.,.2,r);}else if(k==13){a=(1.-q.x*q.x)*(1.-q.x*q.x)*smoothstep(1.,-.9,q.y);}else if(k==14){a=pow(1.-abs(q.x),1.6)*smoothstep(-1.,1.,q.y)*smoothstep(1.,.86,q.y);}else if(k==15){a=smoothstep(.10,.03,abs(r-.88))+.5*pow(max(0.,1.-abs(r-.88)*6.),2.);}" +
    "a=max(a,0.)*vM.y;o=vec4(c*a,a*vC.a);}";

  var POST_F = HEAD + "in vec2 q;out vec4 o;uniform sampler2D uC,uB1,uB2;uniform float uSpeed,uT,uFlash,uRed,uSlow,uSun;uniform vec2 uMid;vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}" +
    "void main(){vec2 u=q,d=u-uMid;float e=dot(d,d);vec3 c=vec3(0.);if(uSpeed>.02){float w=0.;for(int i=0;i<7;i++){float t=float(i)/6.;float k=1.-uSpeed*.030*t*smoothstep(.09,.42,e);c+=texture(uC,uMid+d*k).rgb;w+=1.;}c/=w;}else c=texture(uC,u).rgb;" +
    "c+=texture(uB1,u).rgb*.26+texture(uB2,u).rgb*.34;{vec2 px=1./vec2(textureSize(uC,0));vec3 nb=texture(uC,u+vec2(px.x,0.)).rgb+texture(uC,u-vec2(px.x,0.)).rgb+texture(uC,u+vec2(0.,px.y)).rgb+texture(uC,u-vec2(0.,px.y)).rgb;vec3 dt=texture(uC,u).rgb-nb*.25;c+=clamp(dt,-.12,.12)*.55;}c*=1.10;c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*vec3(.75,.95,1.35),uSlow*.55);c=aces(c);c=pow(c,vec3(1./2.2));" +
    "float l=dot(c,vec3(.3,.59,.11));c=mix(c,c*c*(3.-2.*c),.34);c=mix(vec3(l),c,1.05);c+=(vec3(.02,.012,-.012)*l+vec3(-.006,.0,.016)*(1.-l));c*=1.-.34*smoothstep(.14,.66,dot(q-.5,q-.5)*1.25);" +
    "c+=uFlash*vec3(1.,.95,.8)*.35;c=mix(c,vec3(.5,.02,.0)*l*1.6,uRed);float n=fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453);c+=(n-.5)*.018;o=vec4(c,1.);}";
  var BRIGHT_F = HEAD + "in vec2 q;out vec4 o;uniform sampler2D uC;uniform vec2 uPx;uniform float uCut;void main(){vec3 c=vec3(0);for(int i=0;i<4;i++){vec2 s=vec2(float(i&1)-.5,float(i>>1)-.5)*2.;c+=min(texture(uC,q+s*uPx).rgb,vec3(6.));}c*=.25;float l=max(c.r,max(c.g,c.b));o=vec4(c*smoothstep(uCut,uCut+.6,l+.0001),1.);}";
  var BLUR_F = HEAD + "in vec2 q;out vec4 o;uniform sampler2D uC;uniform vec2 uPx;void main(){vec3 c=texture(uC,q).rgb*.227;c+=(texture(uC,q+uPx*1.385).rgb+texture(uC,q-uPx*1.385).rgb)*.316;c+=(texture(uC,q+uPx*3.23).rgb+texture(uC,q-uPx*3.23).rgb)*.0703;o=vec4(c,1.);}";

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
    s.limb = lathe(shape(), [[0, -0.02], [0.62, 0.01], [0.92, 0.08], [1.04, 0.24], [1.0, 0.42], [0.88, 0.62], [0.78, 0.82], [0.72, 0.94], [0.45, 1.01], [0, 1.03]], 12);
    s.thigh = lathe(shape(), [[0, -0.04], [0.80, 0], [1.05, 0.10], [1.10, 0.26], [1.0, 0.46], [0.82, 0.68], [0.66, 0.86], [0.62, 0.96], [0.40, 1.02], [0, 1.04]], 16);
    s.calf = lathe(shape(), [[0, -0.03], [0.80, 0], [0.92, 0.10], [1.12, 0.26], [1.06, 0.40], [0.74, 0.64], [0.54, 0.84], [0.52, 0.95], [0.30, 1.0], [0, 1.02]], 14);
    s.arm = lathe(shape(), [[0, -0.03], [0.86, 0.0], [1.08, 0.18], [1.12, 0.36], [0.92, 0.60], [0.78, 0.82], [0.76, 0.96], [0.40, 1.02], [0, 1.03]], 12);
    s.torso = lathe(shape(), [[0, -0.02], [0.52, 0], [0.575, 0.06], [0.56, 0.18], [0.61, 0.32], [0.72, 0.48], [0.86, 0.62], [1.02, 0.74], [1.10, 0.83], [1.06, 0.90], [0.86, 0.955], [0.52, 1.0], [0.32, 1.04], [0.26, 1.08], [0, 1.09]], 26, 0.60);
    s.hips = lathe(shape(), [[0, -0.08], [0.55, 0], [0.96, 0.25], [1, 0.5], [0.88, 0.85], [0.80, 1.0], [0.5, 1.04], [0, 1.05]], 18, 0.74);
    s.pad = lathe(shape(), ballProf(10, 0.5), 14);
    s.head = lathe(shape(), ballProf(14, 0.46), 22);
    m = shape();                                           // the cage
    function arc(y, r, a0, a1, z) { for (var q = 0; q < 6; q++) { var u = lerp(a0, a1, q / 6), w = lerp(a0, a1, (q + 1) / 6); beam(m, [Math.sin(u) * r, y, Math.cos(u) * r + z], [Math.sin(w) * r, y, Math.cos(w) * r + z], 0.035); } }
    arc(-0.12, 1.06, -0.85, 0.85, 0.14); arc(-0.42, 1.04, -0.95, 0.95, 0.16); arc(-0.72, 0.9, -1.0, 1.0, 0.18);
    beam(m, [-0.24, 0.02, 1.13], [-0.22, -0.74, 1.06], 0.03); beam(m, [0.24, 0.02, 1.13], [0.22, -0.74, 1.06], 0.03);
    s.cage = m;
    m = shape(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c, k, a) {      // one bay of scaffold, 1 by 1 by 1
      var d = a[(k + 1) % 4]; beam(m, [c[0] / 2, 0, c[1] / 2], [c[0] / 2, 1, c[1] / 2], 0.034); beam(m, [c[0] / 2, 0.02, c[1] / 2], [d[0] / 2, 0.02, d[1] / 2], 0.022); beam(m, k % 2 ? [c[0] / 2, 0, c[1] / 2] : [d[0] / 2, 0, d[1] / 2], k % 2 ? [d[0] / 2, 1, d[1] / 2] : [c[0] / 2, 1, c[1] / 2], 0.018);
    });
    s.bay = m;
    s.box = box(shape());
    s.pole = lathe(shape(), [[1, 0], [1, 1]], 12);
    m = lathe(shape(), [[0, -1], [0.30, -0.95], [0.40, -0.7], [0.43, -0.35], [0.40, 0.05], [0.32, 0.45], [0.18, 0.80], [0, 0.98]], 14);    // the ear, and its husk
    for (i = 0; i < 4; i++) {
      var a0 = i * Math.PI / 2 + 0.4, rows = [];
      for (j = 0; j <= 6; j++) { var t = j / 6, r = 0.16 + 0.42 * Math.sin(t * 1.9) + 0.42 * t * t, y = -1.12 + 1.15 * t - 0.35 * t * t, w = 0.36 * Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.07)) * (1 - t * 0.35); var cx = Math.sin(a0), cz = Math.cos(a0); rows.push([vert(m, cx * r - cz * w, y, cz * r + cx * w, cx * 0.8, 0.4, cz * 0.8, 0, t, 1), vert(m, cx * r + cz * w, y, cz * r - cx * w, cx * 0.8, 0.4, cz * 0.8, 1, t, 1)]); }
      for (j = 0; j < 6; j++) m.i.push(rows[j][0], rows[j][1], rows[j + 1][0], rows[j + 1][0], rows[j][1], rows[j + 1][1]);
    }
    s.ear = m;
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
  var HOME = { shirt: [0.024, 0.024, 0.028], num: [0.95, 0.60, 0.03], pants: [0.74, 0.44, 0.025], sock: [0.024, 0.024, 0.028], hat: [0.018, 0.018, 0.022], stripe: [0.95, 0.60, 0.03], cage: [0.03, 0.03, 0.03], glove: [0.03, 0.03, 0.03] };
  var STAR = { shirt: [0.20, 0.010, 0.016], num: [0.86, 0.86, 0.88], pants: [0.74, 0.75, 0.77], sock: [0.17, 0.010, 0.015], hat: [0.62, 0.63, 0.66], stripe: [0.30, 0.012, 0.02], cage: [0.20, 0.01, 0.016], glove: [0.17, 0.01, 0.015] };
  var REF = { shirt: [0.9, 0.9, 0.9], num: [0, 0, 0], pants: [0.03, 0.03, 0.03], sock: [0.04, 0.04, 0.04], ref: true };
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
      if (logo && logo.width) { var r = logo.height / logo.width, w = Math.min(S, 1240 / r); logoAt = [0, 0, w / S, r]; c.drawImage(logo, 0, 0, w, w * r); }
      c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff";
      for (i = 0; i < 6; i++) { c.save(); c.translate(256 * i + 128, 1280 + 128); c.scale(8.6, 8.6); c.fillStyle = c.strokeStyle = "#fff"; opts.glyph(c, CODES.charAt(i)); c.restore(); }
      c.font = "700 250px " + opts.font;
      for (i = 1; i < 6; i++) { c.fillText(i, (i - 0.5) * 409.6 - 100, 1536 + 134); c.fillText(0, (i - 0.5) * 409.6 + 100, 1536 + 134); }
      c.font = "700 262px " + opts.font; c.save(); c.translate(1024, 1792 + 138); c.scale(1.75, 1); c.fillText("ROLL CORN", 0, 0); c.restore();
      upload(T.art, art, false);
      var n = document.createElement("canvas"); n.width = 1024; n.height = 512; c = n.getContext("2d"); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.font = "700 118px " + opts.font;
      [7, 22, 54, 3, 88, 41, 12, 90, 5, 33, 71, 24, 9, 56, 18, 44, 2, 63, 37, 81, 14, 29, 50, 6, 77, 10, 95, 21, 48, 8, 36, 60].forEach(function (q, k) { c.save(); c.translate(k % 8 * 128 + 64, (k >> 3) * 128 + 70); c.scale(1.12, 0.95); c.fillText(q, 0, 0); c.restore(); });
      upload(T.num, n, false);
    }
    function grass() {
      var S = 512, c = document.createElement("canvas"); c.width = c.height = S; var x = c.getContext("2d"), i, k; x.fillStyle = "rgb(118,118,118)"; x.fillRect(0, 0, S, S);
      for (i = 0; i < 26000; i++) { var a = hash(i) * S, b = hash(i + 0.37) * S, l = 5 + hash(i + 0.71) * 13, g = Math.floor(50 + hash(i + 0.13) * 190), dx = (hash(i + 0.57) - 0.5) * 7; x.strokeStyle = "rgba(" + g + "," + Math.floor(50 + hash(i + 0.91) * 190) + "," + Math.floor(hash(i + 0.29) * 255) + ",.5)"; x.lineWidth = 0.9 + hash(i + 0.4) * 0.9; for (k = 0; k < 2; k++) { x.beginPath(); x.moveTo(a, b - k * S * (b + l > S ? 1 : 0)); x.lineTo(a + dx, b + l - k * S * (b + l > S ? 1 : 0)); x.stroke(); if (b + l <= S) break; } }
      upload(T.grass, c, true);
    }

    var bigVao, bigBuf, bigN = 0, bigData = new Float32Array(6 * 6 * 80), fxVao, fxBuf, fxN = 0, fxData = new Float32Array(16 * 4000), empty, sh = {};
    function build() {
      P.part = prog(PART_V, PART_F); P.depth = prog(DEPTH_V, DEPTH_F); P.big = prog(BIG_V, BIG_F); P.sky = prog(SKY_V, SKY_F); P.fx = prog(FX_V, FX_F); P.post = prog(SKY_V, POST_F); P.bright = prog(SKY_V, BRIGHT_F); P.blur = prog(SKY_V, BLUR_F);
      var s = shapes(); for (var k in s) M[k] = mesh(s[k]);
      ["art", "num", "grass"].forEach(function (n) { T[n] = gl.createTexture(); });
      grass(); paintArt();
      empty = gl.createVertexArray();
      bigVao = gl.createVertexArray(); bigBuf = gl.createBuffer(); gl.bindVertexArray(bigVao); gl.bindBuffer(gl.ARRAY_BUFFER, bigBuf);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      fxVao = gl.createVertexArray(); fxBuf = gl.createBuffer(); gl.bindVertexArray(fxVao); gl.bindBuffer(gl.ARRAY_BUFFER, fxBuf);
      for (var i = 0; i < 4; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(1 + i, 1); }
      gl.bindVertexArray(null);
      sh.s = 1536; sh.t = tex(sh.s, sh.s, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.DEPTH_COMPONENT24, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      sh.f = fbo(sh.t, true); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      folk();
    }
    var LV = [{ s: 1, ms: 4, sh: true }, { s: 0.85, ms: 4, sh: true }, { s: 0.7, ms: 2, sh: true }, { s: 0.55, ms: 0, sh: false }];
    V.resize = function (w, h) {
      W = w; H = h; if (!V.ok) return; var q = LV[V.level], a = Math.max(2, Math.round(w * q.s)), b = Math.max(2, Math.round(h * q.s)), k = a + "x" + b + "x" + q.ms;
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
      size.a1 = target(a >> 2, b >> 2); size.b1 = target(a >> 2, b >> 2); size.a2 = target(a >> 4, b >> 4); size.b2 = target(a >> 4, b >> 4);
    };
    V.quality = function (n) { n = clamp(n, 0, LV.length - 1); if (n === V.level) return; V.level = n; if (W) V.resize(W, H); };

    // ---------- people. Joints first, then the parts between them. R, U and F are his own right, up and front.
    var oz = 0, big = 1.32;
    function person(x, y, z, face, kit, pose, num, turnBy) {
      var R = [face, 0, 0], U = [0, 1, 0], F = [0, 0, face];
      if (turnBy) { var a = turnBy[0], b = turnBy[1], ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); U = [sb, ca * cb, sa * cb]; F = unit([0, -sa * face, ca * face]); R = unit(cross(U, F)); F = cross(R, U); }
      z -= oz;
      function at(q) { return [x + (R[0] * q[0] + U[0] * q[1] + F[0] * q[2]) * big, y + (R[1] * q[0] + U[1] * q[1] + F[1] * q[2]) * big, z + (R[2] * q[0] + U[2] * q[1] + F[2] * q[2]) * big]; }
      function part(m, p, q, r, col, mat, col2, k, front) {
        p = at(p); q = at(q); var b = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], d = unit(b), f = front || F, s = unit(cross(d, f)), g = cross(s, d); r *= big;
        put(m, [s[0] * r, s[1] * r, s[2] * r], b, [g[0] * r, g[1] * r, g[2] * r], p[0], p[1], p[2], col, mat, col2, k);
      }
      function ball3(m, p, a, b, c, col, mat, col2, k) { p = at(p); a *= big; b *= big; c *= big; put(m, [R[0] * a, R[1] * a, R[2] * a], [U[0] * b, U[1] * b, U[2] * b], [F[0] * c, F[1] * c, F[2] * c], p[0], p[1], p[2], col, mat, col2, k); }
      function bend(a, b, l1, l2, h) { var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]), L = Math.min(l, l1 + l2 - 0.005), t = (l1 * l1 - l2 * l2 + L * L) / (2 * L), o = Math.sqrt(Math.max(0, l1 * l1 - t * t)); d = unit(d); if (l > L) { b[0] = a[0] + d[0] * L; b[1] = a[1] + d[1] * L; b[2] = a[2] + d[2] * L; } var dot = d[0] * h[0] + d[1] * h[1] + d[2] * h[2]; h = unit([h[0] - d[0] * dot, h[1] - d[1] * dot, h[2] - d[2] * dot]); return [a[0] + d[0] * t + h[0] * o, a[1] + d[1] * t + h[1] * o, a[2] + d[2] * t + h[2] * o]; }
      var hip = pose.hip, nk = pose.neck, skin = num % 3 ? [0.30, 0.17, 0.11] : [0.56, 0.36, 0.25], i, sd;
      var chest = unit([nk[0] - hip[0], nk[1] - hip[1], nk[2] - hip[2]]);
      part(M.torso, [hip[0], hip[1] + 0.03, hip[2]], nk, 0.315, kit.shirt, kit.ref ? 7 : 1, kit.num, num % 32);
      part(M.hips, [hip[0], hip[1] - 0.12, hip[2]], [hip[0] + chest[0] * 0.15, hip[1] + 0.13, hip[2] + chest[2] * 0.12], 0.195, kit.pants, 0, kit.num);
      if (!kit.ref) part(M.hips, [hip[0] + chest[0] * 0.05, hip[1] + 0.055, hip[2] + chest[2] * 0.05], [hip[0] + chest[0] * 0.1, hip[1] + 0.105, hip[2] + chest[2] * 0.1], 0.200, [0.02, 0.02, 0.02], 0);
      for (i = 0; i < 2; i++) {
        sd = i ? 1 : -1; var hp = [hip[0] + sd * 0.105, hip[1] - 0.05, hip[2]], ft = pose.foot[i].slice(), kn = bend(hp, ft, 0.48, 0.47, [sd * 0.22, 0, 1]);
        part(M.thigh, hp, kn, 0.118, kit.pants, 0, kit.num); part(M.calf, [kn[0], kn[1] + 0.03, kn[2]], ft, 0.077, kit.sock, 0, kit.num); ball3(M.pad, [kn[0], kn[1], kn[2] + 0.018], 0.078, 0.092, 0.080, kit.pants, 0);
        ball3(M.pad, [ft[0], ft[1] - 0.02, ft[2] + 0.075], 0.052, 0.050, 0.150, [0.035, 0.035, 0.04], 5); ball3(M.pad, [ft[0], ft[1] + 0.02, ft[2] + 0.0], 0.052, 0.062, 0.070, [0.035, 0.035, 0.04], 5);
        var sh2 = [nk[0] + sd * 0.265 - chest[0] * 0.115, nk[1] - chest[1] * 0.125, nk[2] - chest[2] * 0.115], hd = pose.hand[i].slice(), el = bend(sh2, hd, 0.32, 0.31, pose.elbow || [sd * 0.8, -0.6, -0.4]), ad = unit([el[0] - sh2[0], el[1] - sh2[1], el[2] - sh2[2]]);
        if (!kit.ref) part(M.pad, [sh2[0] - sd * 0.055 - ad[0] * 0.02, sh2[1] + 0.03, sh2[2]], [sh2[0] + ad[0] * 0.115 + sd * 0.01, sh2[1] + ad[1] * 0.115 + 0.022, sh2[2] + ad[2] * 0.115], 0.128, kit.shirt, 0);
        part(M.arm, sh2, [lerp(sh2[0], el[0], 0.66), lerp(sh2[1], el[1], 0.66), lerp(sh2[2], el[2], 0.66)], 0.088, kit.shirt, kit.ref ? 7 : 0, kit.num); part(M.arm, sh2, el, 0.066, skin, 0); part(M.calf, el, hd, 0.052, skin, 0);
        if (!kit.ref && (num + i) % 2) part(M.limb, [lerp(el[0], hd[0], 0.66), lerp(el[1], hd[1], 0.66), lerp(el[2], hd[2], 0.66)], [lerp(el[0], hd[0], 0.93), lerp(el[1], hd[1], 0.93), lerp(el[2], hd[2], 0.93)], 0.046, kit.shirt, 0);
        var fd3 = unit([hd[0] - el[0], hd[1] - el[1], hd[2] - el[2]]); part(M.pad, [hd[0] - fd3[0] * 0.01, hd[1] - fd3[1] * 0.01, hd[2] - fd3[2] * 0.01], [hd[0] + fd3[0] * 0.075, hd[1] + fd3[1] * 0.075, hd[2] + fd3[2] * 0.075], 0.048, kit.glove || skin, 0);
      }
      var hx = [nk[0] + chest[0] * 0.10, nk[1] + 0.175, nk[2] + 0.055 + chest[2] * 0.10];
      part(M.limb, [nk[0], nk[1] - 0.04, nk[2]], hx, 0.085, skin, 0);
      if (kit.ref) { ball3(M.head, hx, 0.12, 0.15, 0.14, skin, 0); ball3(M.pad, [hx[0], hx[1] + 0.075, hx[2]], 0.13, 0.085, 0.15, [0.03, 0.03, 0.03], 0); ball3(M.box, [hx[0], hx[1] + 0.05, hx[2] + 0.14], 0.17, 0.02, 0.13, [0.03, 0.03, 0.03], 0); }
      else { ball3(M.head, hx, 0.150, 0.166, 0.182, kit.hat, 2, kit.stripe); ball3(M.cage, hx, 0.150, 0.166, 0.182, kit.cage, 5); }
    }
    var up = [[-0.3, 2.62, 0.16], [0.3, 2.62, 0.16]];
    function ready(t, ph, c, arms) {                       // low and square, weight on the toes; c crouches; arms: 0 out in front, 1 reaching
      var s = Math.sin(t * 3.1 + ph) * 0.035, st = Math.sin(t * 6.2 + ph) * 0.02, h = 0.86 - 0.20 * c + Math.abs(s) * 0.6, wd = 0.30 + 0.05 * Math.sin(ph * 3), sg = Math.sin(ph) > 0 ? 1 : -1;
      return { hip: [s, h, -0.16 - 0.08 * c], neck: [s * 1.5, h + 0.56 - 0.07 * c + 0.07 * arms, 0.13 + 0.14 * c - 0.10 * arms], foot: [[-wd, 0.08, 0.10 * sg], [wd, 0.08, -0.10 * sg]], elbow: [arms > 0.5 ? 0.7 : 1, -0.5, -0.5],
               hand: [[lerp(-0.36, -0.42, arms), lerp(0.98 - 0.22 * c + st, 1.98, arms), lerp(0.40, 0.42, arms)], [lerp(0.33, 0.42, arms), lerp(1.06 - 0.22 * c - st, 1.98, arms), lerp(0.44, 0.42, arms)]] };
    }
    function running(ph) { var a = Math.sin(ph), b = Math.cos(ph), lift = Math.abs(b) * 0.06; return { hip: [0, 0.93 + lift, 0], neck: [a * 0.03, 1.49 + lift, 0.24], foot: [[-0.10, 0.12 + Math.max(0, b) * 0.46, a * 0.58 - 0.04], [0.10, 0.12 + Math.max(0, -b) * 0.46, -a * 0.58 - 0.04]], elbow: [0.35, -0.5, -1], hand: [[-0.30, 1.14 - a * 0.20, 0.20 - a * 0.42], [0.30, 1.14 + a * 0.20, 0.20 + a * 0.42]] }; }
    function backing(ph) { var a = Math.sin(ph), b = Math.cos(ph); return { hip: [0, 0.84 + Math.abs(b) * 0.03, -0.14], neck: [0, 1.38, 0.12], foot: [[-0.20, 0.10 + Math.max(0, b) * 0.22, -a * 0.36], [0.20, 0.10 + Math.max(0, -b) * 0.22, a * 0.36]], hand: [[-0.44, 1.05 + a * 0.07, 0.30], [0.44, 1.05 - a * 0.07, 0.30]] }; }
    function fallen(k) { k = clamp(k * 2.2, 0, 1); return { hip: [0.12 * k, lerp(0.84, 0.30, k), -0.2], neck: [0.55 * k, lerp(1.4, 0.55, k), -0.1], foot: [[-0.42, 0.1, 0.25], [0.35, 0.1, 0.15]], hand: [[0.05, 0.85, 0.35], [0.85 * k + 0.2, lerp(1, 0.10, k), 0.1]] }; }
    function leaping(jy) { var k = clamp(jy, 0, 1); return { hip: [0, 1.0, 0], neck: [0.03, 1.62, 0.08], foot: [[-0.16, 0.16 + 0.22 * k, -0.24 * k], [0.18, 0.12 + 0.46 * k, -0.40 * k]], hand: [[-0.17, 2.36, 0.20], [0.24, 2.44, 0.16]] }; }
    function limp(t) { var a = Math.sin(t * 9), b = Math.cos(t * 7); return { hip: [0, 0, 0], neck: [0, 0.62, 0.08], foot: [[-0.32, -0.78, 0.25 * a], [0.30, -0.70, -0.3 * b]], hand: [[-0.62, 0.62 + 0.2 * b, 0.25], [0.60, 0.70 - 0.2 * a, 0.1]] }; }
    function kicking(k) {                                  // 0 set, the ball held out; 1 the leg all the way through
      var sw = k <= 0 ? 0 : clamp(k, 0, 1), back = Math.sin(clamp(sw * 3, 0, 1) * Math.PI) * 0.5, th = clamp((sw - 0.25) / 0.45, 0, 1);
      return { hip: [0, 0.98, 0], neck: [0, 1.62, 0.10 - 0.22 * th], foot: [[-0.14, 0.08, 0.05], [0.13 + 0.05 * th, 0.08 + 1.35 * th * th + back * 0.4, 0.05 - back + 0.95 * th]], hand: [[lerp(-0.12, -0.75, th), lerp(1.12, 1.45, th), lerp(0.50, 0.05, th)], [lerp(0.12, 0.55, th), lerp(1.12, 1.30, th), lerp(0.50, -0.25, th)]] };
    }
    // the people along the sidelines are pictures of these same players, taken once
    var folkF, FOLK = 8;
    function folk() {
      var w = 1024, h = 256, c = gl.createRenderbuffer(); T.folk = tex(w, h, gl.RGBA, gl.UNSIGNED_BYTE, gl.RGBA8, gl.LINEAR); folkF = fbo(T.folk);
      gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, c);
      clear(); oz = 0; big = 1.06;
      for (var i = 0; i < FOLK; i++) {
        var home = i < 5, p = i === 1 ? ready(1, i, 0.1, 1) : i === 3 ? running(1.2) : ready(i, i * 2, i % 2 ? 0.5 : 0, 0); if (i === 2 || i === 6) { p.hand = [[-0.22, 0.98, 0.1], [0.22, 0.98, 0.1]]; p.elbow = [0.6, 0, -0.6]; }
        person(-7 * 1.45 + i * 2.9, 0, 0, i % 3 === 2 ? 1 : -1, home ? HOME : AWAY, p, i * 5 + 1, i % 3 === 2 ? null : [0, 0]);
      }
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      var vp = mul(ortho(11.6, 1.45, 0.1, 40), look([0, 1.42, -20], [1, 0, 0], [0, 1, 0], [0, 0, 1])), L = { uKey: unit([-0.4, 0.8, -0.5]), uKeyC: [1.1, 1.05, 0.95], uFillC: [0.4, 0.42, 0.45], uRimC: [0.5, 0.5, 0.5], uSkyA: [0.12, 0.13, 0.16], uGndA: [0.06, 0.09, 0.05], uFog: [0, 0, 0], uCam: [0, 1.4, -20], uFogD: 0, uT: 0, uRain: 0, uSnow: 0, uBlack: 0, uHot: 0, uShOn: 0, uVP: vp };
      drawParts(P.part, L); big = 1.32; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    function clear() { for (var k in M) M[k].count = 0; }
    function send() { for (var k in M) if (M[k].count) { gl.bindBuffer(gl.ARRAY_BUFFER, M[k].ib); gl.bufferData(gl.ARRAY_BUFFER, M[k].data.subarray(0, M[k].count * N), gl.DYNAMIC_DRAW); } }
    function bindTex(p, k, t, n) { if (!p.u[k]) return; gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.u[k].at, n); }
    function drawParts(p, u, sent) {
      if (!sent) send(); gl.useProgram(p.p); for (var k in u) set(p, k, u[k]); bindTex(p, "uNum", T.num, 0); bindTex(p, "uSh", sh.t, 1);
      for (k in M) if (M[k].count) { gl.bindVertexArray(M[k].vao); gl.drawElementsInstanced(gl.TRIANGLES, M[k].n, gl.UNSIGNED_SHORT, 0, M[k].count); }
    }

    // ---------- sparks, dust, embers and turf in the air
    var bits = [];
    V.bits = bits;
    V.spray = function (kind, x, y, z, n, vz, col) {
      n = Math.round(n * [1, 0.8, 0.6, 0.35][V.level]);
      for (var i = 0; i < n && bits.length < 700; i++) {
        var a = Math.random() * 6.283, e = Math.random(), s = kind === "spark" ? 5 + e * 15 : kind === "dust" ? 1 + e * 3 : kind === "turf" ? 2 + e * 5 : kind === "ember" ? 0.6 + e : 4 + e * 8, el = (Math.random() - (kind === "spark" ? 0.4 : 0.1)) * 1.4;
        bits.push({ k: kind, x: x, y: y, z: z, vx: Math.cos(a) * s, vy: Math.sin(el) * s + (kind === "turf" ? 4 : kind === "ember" ? 1 : 1.5), vz: Math.sin(a) * s * 0.6 + (vz || 0), t: 0, m: kind === "spark" ? 0.25 + e * 0.4 : kind === "dust" ? 0.5 + e * 0.6 : kind === "ember" ? 0.3 + e * 0.4 : 0.6 + e * 0.5, s: kind === "spark" ? 0.028 + e * 0.03 : kind === "dust" ? 0.25 + e * 0.5 : kind === "turf" ? 0.05 + e * 0.05 : kind === "conf" ? 0.09 : 0.05 + e * 0.05, c: col });
      }
    };
    V.tick = function (dt) {
      for (var i = bits.length - 1; i >= 0; i--) { var b = bits[i]; b.t += dt; if (b.t > b.m) { bits[i] = bits[bits.length - 1]; bits.pop(); continue; } b.vy -= (b.k === "dust" ? 1.5 : b.k === "ember" ? -2 : b.k === "conf" ? 5 : 16) * dt; if (b.k === "dust" || b.k === "conf") { b.vx *= 1 - 2 * dt; b.vz *= 1 - 1.5 * dt; } b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < 0.04) { b.y = 0.04; b.vy *= -0.3; b.vx *= 0.7; } }
    };
    function fx(x, y, z, s, kind, col, a, cover, axis, k, wide) {
      if ((fxN + 1) * 16 > fxData.length) return; var d = fxData, o = fxN++ * 16;
      d[o] = x; d[o + 1] = y; d[o + 2] = z - oz; d[o + 3] = s; d[o + 4] = axis ? axis[0] : 0; d[o + 5] = axis ? axis[1] : 0; d[o + 6] = axis ? axis[2] : 0; d[o + 7] = kind; d[o + 8] = col[0]; d[o + 9] = col[1]; d[o + 10] = col[2]; d[o + 11] = cover || 0; d[o + 12] = k || 0; d[o + 13] = wide || 1; d[o + 14] = a; d[o + 15] = 0;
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
    var cam = { x: 0, y: 3, z: -8, fov: 0.62, roll: 0, lx: 0, ly: 0 }, trail = [];
    V.cam = cam; V.cut = function () { trail.length = 0; cam.cut = true; };

    // ---------- one frame. s: the flight f, mode ("tee", "fly", "down"), and what is going on
    V.draw = function (s, dt) {
      if (!V.ok || !size || gl.isContextLost()) return false;
      var f = s.f, i, j, o, t = s.t, col = sceneMix(s), GOLD = [1, 0.62, 0.05], ease = cam.cut ? 1 : 1 - Math.exp(-dt * 9), asp = size.w / size.h;
      if (dt > 0) V.tick(dt);
      // the camera: behind and a little above, leading the turn, drawn back and opened out by speed
      var fast = clamp((f.speed - 28) / 55, 0, 1), tx, ty, tz, lx, ly, lz, fov;
      if (s.mode === "fly") { tx = f.x * 0.80; ty = f.y * 0.76 + 1.55 + Math.max(0, f.y - 5) * 0.2; tz = f.z - 5.5 - fast * 0.7; lx = f.x * 0.90; ly = f.y * 0.80 + 0.55 + Math.max(0, f.y - 5) * 0.32; lz = f.z + 13; fov = 0.47 + 0.17 * fast + (f.dash > 0 ? 0.07 : 0); }
      else if (s.mode === "down") { var q = s.age * 0.35 + 0.4; tx = f.x + Math.sin(q) * 4.6; ty = f.y + 1.9; tz = f.z - Math.cos(q) * 4.6; lx = f.x; ly = f.y + 0.4; lz = f.z; fov = 0.50; }
      else { var w = Math.sin(t * 0.25); tx = -1.9 + w * 0.35; ty = 1.5; tz = f.z - 4.6; lx = 1.0; ly = 2.9; lz = f.z + 9; fov = 0.56; }
      var snap = s.mode === "fly" ? ease : cam.cut ? 1 : 1 - Math.exp(-dt * 4);
      cam.x = lerp(cam.x, tx, snap); cam.y = Math.max(0.5, lerp(cam.y, ty, snap)); cam.lx = lerp(cam.lx, lx, snap); cam.ly = lerp(cam.ly, ly, snap); cam.fov = lerp(cam.fov, fov, 1 - Math.exp(-dt * 5)); if (cam.cut) cam.fov = fov;
      cam.back = cam.cut || cam.back === undefined ? tz - f.z : lerp(cam.back, tz - f.z, snap); cam.ahead = cam.cut || cam.ahead === undefined ? lz - f.z : lerp(cam.ahead, lz - f.z, snap);
      cam.z = f.z + cam.back; var lzz = f.z + cam.ahead; cam.roll = lerp(cam.roll, s.mode === "fly" ? clamp(-f.vx * 0.0062, -0.16, 0.16) : 0, cam.cut ? 1 : 1 - Math.exp(-dt * 6)); cam.cut = false;
      var jig = (s.shake || 0) * 0.011, cx = cam.x + (Math.random() - 0.5) * jig, cy = cam.y + (Math.random() - 0.5) * jig;
      oz = cam.z;
      var D = unit([cam.lx - cx, cam.ly - cy, lzz - cam.z]), R = unit(cross([0, 1, 0], D)), U = cross(D, R), cr = Math.cos(cam.roll), sr = Math.sin(cam.roll), R2 = [R[0] * cr + U[0] * sr, R[1] * cr + U[1] * sr, R[2] * cr + U[2] * sr], U2 = [U[0] * cr - R[0] * sr, U[1] * cr - R[1] * sr, U[2] * cr - R[2] * sr];
      var sy = cam.fov, sx = sy * asp; if (sx < 0.52) { sx = 0.52; sy = sx / asp; }
      var eye = [cx, cy, 0], view = look(eye, R2, U2, D), vp = mul(persp(sx, sy, 0.25, 420), view); V.vp = vp; V.oz = oz;

      // ---- what is on the field
      clear(); fxN = 0; bigN = 0;
      var glow = s.hot > 1 ? 0.10 + 0.05 * s.hot : 0, tin = f.inTunnel ? 1 : 0;
      f.fields.forEach(function (fd) {                      // light towers on the rim, and the way out between fields
        if (fd.tunnel) {
          var a = fd.z + 131 - oz, b = fd.z + 130 + K.TUNNEL - 14 - oz, w = 15; if (b < -2 || a > 330) return;
          face([-w, 0, a], [-w, 0, b], [-w, 10, b], [-w, 10, a], 5, a + oz, b + oz, 0, 0.4); face([w, 0, a], [w, 0, b], [w, 10, b], [w, 10, a], 5, a + oz, b + oz, 0, 0.4);
          face([-w, 10, a], [-w, 10, b], [-9, 14, b], [-9, 14, a], 5, a + oz, b + oz, 0.4, 0.65); face([w, 10, a], [w, 10, b], [9, 14, b], [9, 14, a], 5, a + oz, b + oz, 0.4, 0.65); face([-9, 14, a], [-9, 14, b], [9, 14, b], [9, 14, a], 5, a + oz, b + oz, 0.65, 1);
          if (a > 0) {
            face([-90, 0, a], [-w, 0, a], [-w, 1.4, a], [-90, 1.4, a], 1, 0, 60, 0, 1); face([w, 0, a], [90, 0, a], [90, 1.4, a], [w, 1.4, a], 1, 0, 60, 0, 1);
            face([-90, 1.4, a], [-w, 1.4, a], [-w, 40, a + 34], [-90, 40, a + 34], 2, -90, -w, 0, 52); face([w, 1.4, a], [90, 1.4, a], [90, 40, a + 34], [w, 40, a + 34], 2, w, 90, 0, 52);
            face([-w, 14, a], [w, 14, a], [w, 40, a + 34], [-w, 40, a + 34], 2, -w, w, 12, 52); face([-w, 10, a - 0.1], [w, 10, a - 0.1], [w, 14.4, a - 0.1], [-w, 14.4, a - 0.1], 3, 0, 26, 0.0, 0.34);
          }
        }
      });
      {
        for (i = -1; i < 2; i += 2) for (j = 0; j < BOWL.length - 1; j++) { var a = BOWL[j], b = BOWL[j + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = a[2], off = i > 0 ? 7 : 0; face([i * a[0], a[1], -20], [i * a[0], a[1], 300], [i * b[0], b[1], 300], [i * b[0], b[1], -20], k, -i * (oz - 20 + off), -i * (oz + 300 + off), j === 4 ? 60 : 0, k === 2 ? len + (j === 4 ? 60 : 0) : 1); }
        face([-130, 1.4, 296], [130, 1.4, 296], [130, 46, 330], [-130, 46, 330], 2, -130, 130, 0, 56); face([-30, 46, 326], [30, 46, 326], [30, 67, 326], [-30, 67, 326], 6, 0, 1, 1, 0);
        for (var lz0 = Math.floor((oz - 10) / 44) * 44 + 22; lz0 < oz + 300; lz0 += 44) for (i = -1; i < 2; i += 2) {
          var bz = lz0 - oz, on = 1 - 0.93 * s.black; put(M.pole, [0.5, 0, 0], [0, 16, 0], [0, 0, 0.5], i * 73, 38, bz, [0.06, 0.06, 0.07], 5);
          put(M.box, [0, 0, 9], [i * -1.2, 5.4, 0], [1, 0, 0], i * 72, 54, bz, [0.05, 0.05, 0.06], 5);
          for (j = 0; j < 15; j++) put(M.pad, [0.3, 0, 0], [0, 0.62, 0], [0, 0, 0.62], i * (71.3 + (j / 5 | 0) * 0.3), 52.3 + (j / 5 | 0) * 1.7, bz + (j % 5 - 2) * 1.65, [1, 0.97, 0.9], 4, null, 7 * on);
          fx(i * 70, 54, lz0, 15, 1, [0.95, 0.97, 1], (0.62 - 0.2 * s.sun) * on, 0); fx(i * 66, 48, lz0, 34, 0, [0.6, 0.7, 0.9], (0.07 + 0.08 * (s.rain + s.snow)) * on, 0);
          if (bz > 6) for (j = 0; j < 3; j++) fx(i * 48, 31, lz0 + (j - 1) * 7, 6.5, 14, [0.75, 0.84, 1], (0.050 + 0.05 * (s.rain + s.snow)) * on * clamp(bz / 40, 0, 1), 0, [i * 46, 48, (j - 1) * -16]);
        }
        for (i = 0; i < 150; i++) {                        // both teams, along the sidelines
          var pz = Math.floor(oz / 2.1) * 2.1 + (150 - i) * 2.1 - 6, id = Math.round(pz / 2.1), inF = f.fields.some(function (q) { return pz > q.z + 28 && pz < q.z + 92; });
          if (!inF) continue;
          for (j = -1; j < 2; j += 2) { var h1 = hash(id * 2 + j), wh = Math.floor(h1 * 5); if (hash(id * 3 + j) < 0.22) continue; var sc = 1.45, br = 0.85 - 0.5 * s.black, hop = s.cheer * Math.abs(Math.sin(t * 7 + h1 * 9)) * 0.35; fx(j * (29.4 + hash(id + j * 7) * 1.5), 1.42 + hop, pz, sc, 6, [br, br, br], 1, 1, null, j < 0 ? wh : 5 + wh % 3); }
        }
      }
      face([-90, 0, -20], [90, 0, -20], [90, 0, 340], [-90, 0, 340], 0, 0, 1, 0, 1);

      // the soft shadows from the banks of lights that do not cast a sharp one
      function casts(x, z, len, wide, up) { if (tin || z - oz > 95) return; var a = 0.30 * (1 - 0.8 * s.black) * clamp(1.1 - (z - oz) / 95, 0, 1) / (1 + (up || 0) * 0.5); fx(x, 0.035, z, wide * 1.7, 12, [0, 0, 0], a * 1.25, 1); [[-0.85, 0.35], [0.8, 0.5], [0.25, -0.9]].forEach(function (q) { fx(x, 0.03, z, wide, 13, [0, 0, 0], a, 1, [q[0] * len, 0, q[1] * len]); }); }
      f.pairs.forEach(function (g) { if (g.z - oz < 1 || g.z - oz > 150) return; person(g.x, 0, g.z, g.team === "home" ? 1 : -1, g.team === "home" ? HOME : AWAY, g.v > 2 ? (g.team === "home" ? running(g.ph) : backing(g.ph)) : ready(t, g.look * 9, 0, 0), Math.floor(g.look * 32)); casts(g.x, g.z, 2.6, 0.42); });
      f.fields.forEach(function (fd) { if (fd.plain) return; [-1, 1].forEach(function (d) { [[26.67, 110], [26.67, 120], [15, 110]].forEach(function (c, n) { var pz2 = fd.z + c[1] - oz; if (pz2 < 0 || pz2 > 170) return; put(M.box, [0.36, 0, 0], [0, n === 2 ? 0.5 : 1.1, 0], [0, 0, 0.36], d * c[0], n === 2 ? 0.25 : 0.55, pz2, [1, 0.26, 0.02], 4, null, 0.75); if (n === 0) { fx(d * 20.7, 6, fd.z + 105, 5.4, 14, GOLD, 0.16 + 0.05 * Math.sin(t * 4), 0, [0, -12, 0]); } }); }); });
      function tower(o) {
        casts(o.x, o.z, 9, 1.3); var z = o.z - oz, tw = 2.05, n = Math.max(1, Math.round((o.h - 1.9) / 2.3)), bh = (o.h - 1.9) / n, c = [0.30, 0.31, 0.33], tilt = o.down ? Math.min(1.5, 5 * o.downT * o.downT) * (o.fall || 1) : 0, sn = Math.sin(tilt), cs = Math.cos(tilt), X = [cs, -sn, 0], Y = [sn, cs, 0];
        function p(m, a, b, d, x, y, zz, cl, mt, c2, k) { put(m, [X[0] * a, X[1] * a, 0], [Y[0] * b, Y[1] * b, 0], [0, 0, d], o.x + X[0] * x + Y[0] * y, X[1] * x + Y[1] * y, z + zz, cl, mt, c2, k); }
        p(M.box, tw + 0.35, 1.9, tw + 0.35, 0, 0.95, 0, [0.025, 0.025, 0.028], 0); p(M.box, tw + 0.38, 0.28, tw + 0.38, 0, 1.55, 0, GOLD, 0);
        for (var q = 0; q < n; q++) p(M.bay, tw, bh, tw, 0, 1.9 + q * bh, 0, c, 5);
        p(M.box, tw + 0.5, 0.16, tw + 0.5, 0, o.h, 0, [0.10, 0.10, 0.11], 5); [-1, 1].forEach(function (g) { p(M.pole, 0.04, 1.0, 0.04, g * 1.2, o.h, -1.2, GOLD, 5); p(M.pole, 0.04, 1.0, 0.04, g * 1.2, o.h, 1.2, GOLD, 5); });
        p(M.box, 2.5, 0.06, 0.06, 0, o.h + 1.0, -1.2, GOLD, 5); p(M.box, 0.5, 0.42, 0.85, 0.1, o.h + 1.15, -0.55, [0.05, 0.05, 0.055], 5); p(M.pole, 0.10, 0.9, 0.10, 0.1, o.h + 0.1, -0.5, [0.06, 0.06, 0.06], 5); p(M.pad, 0.07, 0.07, 0.04, 0.28, o.h + 1.42, -0.98, [1, 0.05, 0.03], 4, null, 5);
        if (!o.down) { var ps = ready(t, o.x, 0.1, 0); ps.hand = [[-0.15, 1.2, 0.45], [0.15, 1.25, 0.45]]; person(o.x + 0.1, o.h + 0.08, o.z + 0.45, -1, { shirt: [0.05, 0.05, 0.06], num: GOLD, pants: [0.05, 0.05, 0.06], sock: [0.05, 0.05, 0.05], ref: true, plain: 1 }, ps, 3); }
      }
      for (i = 0; i < f.obs.length; i++) {
        o = f.obs[i]; var oz2 = o.z - oz; if (oz2 < -3 || oz2 > 250) continue;
        if (o.kind === "man") {
          if (o.gone) continue;
          var ps, eta = (o.z - f.z) / Math.max(20, f.speed); o.a = lerp(o.a || 0, o.st ? 1 : 0, 0.22);
          if (o.st === 1) ps = leaping(o.jy); else if (o.beat !== undefined) ps = fallen(o.fallT || 0); else if (o.back && o.run) ps = backing(o.run); else if (o.run) ps = running(o.run); else ps = ready(t, o.ph, Math.max(o.crouch || 0, eta < 1.1 && eta > 0 ? 0.35 : 0), o.a);
          person(o.x, o.jy, o.z, -1, o.star ? STAR : o.team === "home" ? HOME : AWAY, ps, Math.floor(o.look * 32)); casts(o.x, o.z, 2.6, 0.42, o.jy);
          if (o.star && o.beat === undefined && o.z > f.z) { fx(o.x, 0.06, o.z, 1.7 + 0.12 * Math.sin(t * 7), 15, [1, 0.10, 0.06], 0.8, 0); fx(o.x, 0.05, o.z, 2.6, 12, [1, 0.08, 0.04], 0.22, 0); }
        } else if (o.kind === "tower") tower(o);
        else if (o.kind === "ref") { ps = ready(t, i, 0, 0); if (o.wind || o.st) ps.hand[0] = [-0.35, lerp(1.0, 2.35, clamp((o.wind || 1) * 6, 0, 1)), o.st ? 0.45 : -0.1]; person(o.x, 0, o.z, -1, REF, ps, 2); }
        else if (o.kind === "cam") {
          if (o.down) continue;
          put(M.box, [1.5, 0, 0], [0, 0.22, 0], [0, 0, 1.1], o.x, o.y + 0.34, oz2, [0.07, 0.07, 0.08], 5); put(M.orb, [0.55, 0, 0], [0, 0.52, 0], [0, 0, 0.55], o.x, o.y - 0.08, oz2, [0.04, 0.04, 0.045], 5); put(M.orb, [0.24, 0, 0], [0, 0.24, 0], [0, 0, 0.2], o.x, o.y - 0.12, oz2 - 0.45, [0.1, 0.25, 0.5], 4, null, 1.6);
          put(M.pad, [0.09, 0, 0], [0, 0.09, 0], [0, 0, 0.09], o.x + 0.6, o.y + 0.34, oz2 - 0.58, [1, 0.04, 0.02], 4, null, 5 + 4 * Math.sin(t * 6)); fx(o.x + 0.6, o.y + 0.34, o.z - 0.6, 0.6, 0, [1, 0.1, 0.05], 0.8, 0);
          [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (c) { fx(o.x + c[0] * 26, o.y + 17, o.z + c[1] * 14, 0.018, 3, [0.10, 0.11, 0.13], 1, 0.5, [c[0] * 52, 34, c[1] * 28]); });
        } else if (o.kind === "truss") {
          if (o.down) continue;
          for (j = -7; j < 7; j++) put(M.bay, [0, 0.9, 0], [2.3, 0, 0], [0, 0, 0.9], j * 2.3, o.y, oz2, [0.42, 0.43, 0.46], 5);
          for (j = -6; j <= 6; j++) { put(M.pole, [0.24, 0, 0], [0, 0, -0.5], [0, 0.24, 0], j * 2.3, o.y - 0.02, oz2 - 0.35, [0.04, 0.04, 0.045], 5); put(M.pad, [0.2, 0, 0], [0, 0.2, 0], [0, 0, 0.06], j * 2.3, o.y - 0.02, oz2 - 0.86, GOLD, 4, null, 2.6); fx(j * 2.3, o.y, o.z - 0.95, 0.95, 0, GOLD, 0.34, 0); }
          [-15.5, -5.2, 5.2, 15.5].forEach(function (x) { fx(x, o.y + 15.9, o.z, 0.05, 3, [0.14, 0.15, 0.17], 1, 0.5, [0, 30, 0]); });     // flown on cables from the roof
        }
      }
      f.bodies.forEach(function (b) { if (b.z - oz > -3) person(b.x, b.y, b.z, -1, b.team === "home" ? HOME : AWAY, limp(b.vy ? b.t : 1), Math.floor(b.look * 32), [b.rot, b.tilt]); });
      for (i = 0; i < f.corn.length; i++) {
        o = f.corn[i]; var cz = o.z - oz; if (cz < 0 || cz > 170) continue;
        var cs = o.spin ? 0.85 : o.big ? 0.66 : 0.36, an = t * 2.6 + o.ph, ca = Math.cos(an) * cs, sa = Math.sin(an) * cs, cy2 = o.y + Math.sin(t * 2.4 + o.ph) * 0.08, lean = 0.32 * cs;
        put(M.ear, [ca, 0, sa], [lean, cs, 0], [-sa, 0, ca], o.x, cy2, cz, o.spin ? [1, 0.72, 0.18] : [1, 0.63, 0.07], 6, o.spin ? [1, 0.6, 0.05] : [0.12, 0.36, 0.06], o.spin ? 1.3 : o.big ? 0.5 : 0.12);
        if (o.big || o.spin) fx(o.x, cy2, o.z, cs * 2.6, 0, GOLD, o.spin ? 0.55 : 0.30, 0);
      }
      f.orbs.forEach(function (q) {
        if (q.z - oz < 0 || q.z - oz > 170) return; var k = q.gone ? 1 + q.gone * 5 : 1, a = q.gone ? 1 - q.gone / 0.4 : 1, c = TINTS[q.kind], y = q.y + Math.sin(t * 2 + q.x) * 0.15, r = 0.78 * k; a *= clamp((q.z - oz - 3) / 9, 0.25, 1);
        if (!q.gone) put(M.orb, [r, 0, 0], [0, r, 0], [0, 0, r], q.x, y, q.z - oz, c, 8);
        fx(q.x, y, q.z, 0.72 * k, 4, [c[0] * 1.6 + 0.5, c[1] * 1.6 + 0.5, c[2] * 1.6 + 0.5], a, 0, null, CODES.indexOf(q.kind)); fx(q.x, y, q.z, 2.9 * k, 0, c, 0.42 * a, 0); fx(q.x, 0.05, q.z, 1.7, 12, c, 0.35 * a, 0);
      });
      f.air.forEach(function (a) {
        if (a.punt) { put(M.ball, [0.24, 0, 0], [0, 0.24 * Math.cos(a.t * 9), 0.24 * Math.sin(a.t * 9)], [0, -0.42 * Math.sin(a.t * 9), 0.42 * Math.cos(a.t * 9)], a.x, a.y, a.z - oz, [0.42, 0.03, 0.04], 3, [0.95, 0.95, 0.95], 0.25); fx(a.x, a.y, a.z, 1.5, 0, [1, 0.12, 0.08], 0.5, 0); fx(a.x, a.y, a.z, 1.2 + 0.3 * Math.sin(t * 14), 7, [1, 0.15, 0.1], 0.6, 0); }
        else { put(M.pad, [0.28, 0.1 * Math.sin(t * 20), 0], [0.05, 0.2, 0], [0, 0, 0.12], a.x, a.y, a.z - oz, [1, 0.78, 0.02], 4, null, 1.1); fx(a.x, a.y, a.z, 1.0, 0, [1, 0.8, 0.1], 0.5, 0); }
      });
      if (f.wave) { var wv = f.wave; for (i = 0; i < 3; i++) fx(wv.x, 0.12, wv.z, Math.max(1, wv.r - i * 2.4), 10, [0.8, 0.95, 0.55], 0.9 * (1 - wv.r / wv.max) * (1 - i * 0.3), 0); }
      if (s.mark && !s.mark.down) { var mk = s.mark, ready2 = f.wait <= 0 ? 1 : 0.35; fx(mk.x, 0.07, mk.z, 1.25 + 0.12 * Math.sin(t * 10), 11, s.lock ? TINTS.U : GOLD, 0.95 * ready2, 0); }

      // ---- where the ball is coming down, and when: the outer ring closes on the inner one as it lands
      if (s.mode === "fly" && f.lift <= 0 && !s.burn && !s.fire && f.y < 7 && (f.vy < 0 || f.rolling > 0)) {
        var tg = f.toGrass(), sv = Math.max(0.05, f.speed * Math.min(tg, 0.9)), hot2 = tg < f.bootRoom() || f.rolling > 0, lc = hot2 ? [1.5, 1.5, 1.4] : [1, 1, 1], la = clamp(1.6 - tg * 1.7, 0, 1);
        if (la > 0) { var rx = clamp(f.x + f.vx * Math.min(tg, 0.25) * 0.5, -26, 26); fx(rx, 0.08, f.z + sv, 0.72, 15, lc, la * (hot2 ? 1 : 0.55), 0); fx(rx, 0.08, f.z + sv, 0.72 + tg * 4.2, 15, lc, la * 0.75, 0); }
      }

      // ---- the ball: a spiral, nose along its path, and what follows it
      var skin = SKINS[s.ball] || SKINS.football, spd = Math.max(20, f.speed), dir = s.mode === "tee" ? unit([0.15, 0.9, 0.35]) : s.mode === "down" ? unit([Math.sin(s.spin || 0.6), 0.12, Math.cos(s.spin || 0.6)]) : unit([f.vx * 0.9, f.vy * 0.9 + 1.5, spd]), sd = unit(cross([0, 1, 0.01], dir)), uu = cross(dir, sd), rl = s.mode === "fly" ? f.roll : 2.2, c1 = Math.cos(rl), s1 = Math.sin(rl), rad = 0.265, lenb = 0.445, sq = 1 - 0.22 * (s.squash || 0);
      var ax1 = [sd[0] * c1 + uu[0] * s1, sd[1] * c1 + uu[1] * s1, sd[2] * c1 + uu[2] * s1], ax2 = [uu[0] * c1 - sd[0] * s1, uu[1] * c1 - sd[1] * s1, uu[2] * c1 - sd[2] * s1], heat = s.fire ? 1.4 : glow, gc = s.fire ? [1, 0.36, 0.06] : heat ? GOLD : skin[1], bx = f.x, by = f.y, bzz = f.z;
      if (s.mode === "tee") { by = 1.52; bx = 0; bzz = f.z + 0.76; }
      if (!(s.safe > 0 && s.mode === "fly" && !s.fire && Math.sin(t * 28) > 0.55 && s.safe < 1.2)) put(M.ball, ax1.map(function (q) { return q * rad / sq; }), ax2.map(function (q) { return q * rad / sq; }), dir.map(function (q) { return q * lenb * sq; }), bx, by, bzz - oz, skin[0], 3, gc, heat + skin[2]);
      if (s.mode === "tee" || (s.mode === "fly" && f.t < 1.2)) { var kz = s.mode === "tee" ? f.z : s.teeZ || 0; if (kz - oz > -2) person(0, 0, kz, 1, HOME, kicking(s.mode === "tee" ? 0 : clamp(0.55 + f.t * 2.4, 0, 1)), 3); }
      if (s.mode === "fly") {
        trail.push([f.x, f.y, f.z]); if (trail.length > 26) trail.shift();
        for (i = 1; i < trail.length; i++) { var p0 = trail[i - 1], p1 = trail[i], g = i / trail.length, tc = s.fire ? [1, 0.40, 0.06] : s.burn ? [1, 0.5, 0.15] : s.hot > 1 ? GOLD : [0.55, 0.62, 0.75], ta = (s.fire || s.burn ? 0.85 : s.hot > 1 ? 0.28 + 0.08 * s.hot : 0.10 + 0.25 * fast) * g * g; if (p1[2] - oz < 1.2) continue;
          var ox = Math.cos(f.roll * 0.35 + i * 0.5) * 0.16, oy = Math.sin(f.roll * 0.35 + i * 0.5) * 0.16; for (j = -1; j < 2; j += 2) fx((p0[0] + p1[0]) / 2 + ox * j, (p0[1] + p1[1]) / 2 + oy * j, (p0[2] + p1[2]) / 2, 0.055 * g + (s.fire || s.burn ? 0.12 * g : 0), 3, tc, ta, 0, [(p1[0] - p0[0]) * 1.3, (p1[1] - p0[1]) * 1.3, (p1[2] - p0[2]) * 1.3]); }
        if (s.fire || s.burn) { fx(f.x, f.y, f.z, 1.5 + 0.2 * Math.sin(t * 40), 0, [1, 0.38, 0.07], 0.8, 0); }
        else if (s.hot > 1) fx(f.x, f.y, f.z, 1.15, 0, GOLD, 0.10 + 0.05 * s.hot, 0);
        if (f.dash > 0) fx(f.x, f.y, f.z + 0.3, 0.62, 7, [0.9, 0.95, 1], 0.28, 0);
        if (s.shield) fx(f.x, f.y, f.z, 0.72, 7, TINTS.H, 0.30, 0);
        if (s.vortex > 0) for (i = 0; i < 18; i++) { var va = t * 7 + i * 0.7, vr = 0.8 + i * 0.16; fx(f.x + Math.cos(va) * vr, f.y + Math.sin(va) * vr, f.z + i * 0.5 - 1, 0.05, 3, TINTS.P, 0.7, 0, [-Math.sin(va) * 0.9, Math.cos(va) * 0.9, 0.2]); }
      }
      if (s.fire && dt > 0 && !s.calm) V.spray("ember", f.x, f.y, f.z, 2, f.speed * 0.7);
      for (i = 0; i < bits.length; i++) {
        o = bits[i]; var fd2 = 1 - o.t / o.m; if (o.z - oz < 0.6) continue;
        if (o.k === "spark") fx(o.x, o.y, o.z, o.s, 3, o.c || [1.6, 0.95, 0.3], fd2 * 1.4, 0, [o.vx * 0.035, o.vy * 0.035, (o.vz - f.speed * 0.4) * 0.035]);
        else if (o.k === "dust") fx(o.x, o.y, o.z, o.s * (1.6 - fd2 * 0.6), 5, [0.34, 0.36, 0.33], fd2 * 0.28, 1);
        else if (o.k === "ember") fx(o.x, o.y, o.z, o.s, 0, [2, 0.7, 0.12], fd2, 0);
        else if (o.k === "turf") fx(o.x, o.y, o.z, o.s, 5, [0.05, 0.15, 0.04], 1, 1); else fx(o.x, o.y, o.z, o.s, 5, i % 3 ? [0.95, 0.6, 0.05] : [0.9, 0.9, 0.9], fd2, 1);
      }
      var wet = s.rain + s.snow, nd = Math.round((s.calm ? 100 : [620, 460, 300, 120][V.level]) * wet);
      if (!tin && nd) for (i = 0; i < nd; i++) {                // rain and snow, in a box carried along with the camera
        var h0 = hash(i + 0.1), h1b = hash(i + 0.5), h2 = hash(i + 0.9), snow = s.snow > s.rain, fall = snow ? 3.5 + h2 * 2 : 26 + h2 * 8, dx = (h0 * 30 - cx * 0.6 + (snow ? Math.sin(t + i) * 0.6 : 0)) % 30, dy = 16 - ((t * fall + h1b * 16) % 16), dz = ((h2 * 40 - oz) % 40 + 40) % 40 + 0.8;
        dx = ((dx + 30) % 30) - 15; if (snow) fx(cx + dx, dy, oz + dz, 0.035 + 0.03 * h0, 0, [1.4, 1.5, 1.6], 0.9, 0.3, s.mode === "fly" ? [0, 0.05, -f.speed * 0.010] : null); else fx(cx + dx, dy, oz + dz, 0.011, 3, [0.6, 0.7, 0.85], 0.42, 0, [0, 1.15, -f.speed * 0.022]);
      }

      // ---- shadows, from the near bank of lights
      var key = unit([-0.42, 0.80, -0.36]), sR = unit(cross([0, 0, 1], key.map(function (q) { return -q; }))), sD = key.map(function (q) { return -q; }), sU = cross(sD, sR), mid = [f.x * 0.5, 0, f.z - oz + 21], shOn = LV[V.level].sh && !tin ? 1 : 0;
      var shM = mul(ortho(23, 27, 1, 130), look([mid[0] + key[0] * 60, key[1] * 60, mid[2] + key[2] * 60], sR, sU, sD));
      send(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      if (shOn) { gl.bindFramebuffer(gl.FRAMEBUFFER, sh.f); gl.viewport(0, 0, sh.s, sh.s); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); drawParts(P.depth, { uVP: shM }, true); gl.disable(gl.POLYGON_OFFSET_FILL); }

      // ---- the picture
      var tk = tin ? 0.5 : 1, warm = tin ? [1.05, 0.72, 0.30] : null;
      var amb = 0.10 + 0.05 * (s.rain + s.snow) + 0.03 * s.sun, L = { uKey: key, uKeyC: warm || col[3].map(function (q) { return q * tk; }), uFillC: col[4], uRimC: col[5], uSkyA: [amb + col[1][0] * 0.6, amb + col[1][1] * 0.6, amb * 1.2 + col[1][2] * 0.6], uGndA: [0.05, 0.085, 0.045], uFog: tin ? [0.05, 0.03, 0.01] : col[6], uCam: eye, uFogD: tin ? 0.004 : col[7], uT: t % 3600, uRain: s.rain * (1 - tin), uSnow: s.snow * (1 - tin), uBlack: s.black, uHot: s.fire ? 2 : s.hot > 1 ? s.hot * 0.3 : 0, uShM: shM, uShOn: shOn, uVP: vp };
      gl.bindFramebuffer(gl.FRAMEBUFFER, size.main); gl.viewport(0, 0, size.w, size.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      drawParts(P.part, L, true);
      var fl = new Float32Array(20), F2 = f.fields.filter(function (q) { return q.z + K.FIELD + q.gap > oz - 20; }).slice(0, 5); for (i = 0; i < 5; i++) { fl[i * 4] = F2[i] ? F2[i].z - oz : 9999; fl[i * 4 + 1] = F2[i] ? F2[i].gap : 0; fl[i * 4 + 2] = F2[i] && F2[i].plain ? 1 : 0; }
      var p = P.big; gl.useProgram(p.p); for (var u in L) set(p, u, L[u]); set(p, "uF", fl); set(p, "uZ", oz % 6000); set(p, "uCheer", s.cheer || 0); set(p, "uGold", 1); set(p, "uBall", [bx, by, bzz - oz]); set(p, "uArtLogo", logoAt); bindTex(p, "uArt", T.art, 0); bindTex(p, "uSh", sh.t, 1); bindTex(p, "uGrass", T.grass, 2);
      gl.bindVertexArray(bigVao); gl.bindBuffer(gl.ARRAY_BUFFER, bigBuf); gl.bufferData(gl.ARRAY_BUFFER, bigData.subarray(0, bigN * 6), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, bigN);
      p = P.sky; gl.useProgram(p.p); for (u in L) set(p, u, L[u]); set(p, "uR", R2.map(function (q) { return q * sx; })); set(p, "uU", U2.map(function (q) { return q * sy; })); set(p, "uD", D); set(p, "uTop", col[0]); set(p, "uMid", col[1]); set(p, "uLow", col[2]); set(p, "uSun", s.sun); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (fxN) { p = P.fx; gl.useProgram(p.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); set(p, "uVP", vp); set(p, "uCam", eye); set(p, "uRt", R2); set(p, "uUp", U2); set(p, "uFog", L.uFog); set(p, "uFogD", L.uFogD); set(p, "uT", t % 3600); bindTex(p, "uArt", T.art, 0); bindTex(p, "uFolk", T.folk, 1);
        gl.bindVertexArray(fxVao); gl.bindBuffer(gl.ARRAY_BUFFER, fxBuf); gl.bufferData(gl.ARRAY_BUFFER, fxData.subarray(0, fxN * 16), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, fxN); gl.disable(gl.BLEND); gl.depthMask(true); }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, size.main); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, size.out.f); gl.blitFramebuffer(0, 0, size.w, size.h, 0, 0, size.w, size.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);

      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(empty);
      function pass(p, to, from, un) { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : size.w, to ? to.h : size.h); gl.useProgram(p.p); bindTex(p, "uC", from.t, 0); for (var k in un) set(p, k, un[k]); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      pass(P.bright, size.a1, size.out, { uPx: [1 / size.w, 1 / size.h], uCut: hdr ? 0.85 : 0.75 });
      pass(P.blur, size.b1, size.a1, { uPx: [1 / size.a1.w, 0] }); pass(P.blur, size.a1, size.b1, { uPx: [0, 1 / size.a1.h] });
      pass(P.bright, size.a2, size.a1, { uPx: [1 / size.a1.w, 1 / size.a1.h], uCut: -1 }); pass(P.blur, size.b2, size.a2, { uPx: [1 / size.a2.w, 0] }); pass(P.blur, size.a2, size.b2, { uPx: [0, 1 / size.a2.h] });
      gl.useProgram(P.post.p); bindTex(P.post, "uB1", size.a1.t, 1); bindTex(P.post, "uB2", size.a2.t, 2);
      pass(P.post, null, size.out, { uSpeed: s.calm || s.mode !== "fly" ? 0 : clamp(fast * 0.8 + (f.dash > 0 ? 0.8 : 0) + (s.burn ? 0.7 : 0), 0, 1.8), uT: t % 100, uFlash: s.flash || 0, uRed: s.red || 0, uSlow: s.slow || 0, uSun: s.sun, uMid: [0.5, 0.52] });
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
