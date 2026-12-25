// How Iowa City is drawn: each model in town.js is sent to the card once, with the light tools/bake_town.js worked out for it,
// and set down wherever the road wants it. This also holds what the walls, glass, signs and pavement look like up close, and
// the rooms behind the windows. Models are in feet; the world is in yards, x right, y up, z downfield, and the fronts face x.
(function () {
  "use strict";
  var T = window.RCTown, MAX = 10, GRID = 4, LAMPS = 14;
  // The lamps that count most light the walls. Toward the last place among them the light of each falls to nothing, and the limit moves out only half as fast as the ball flies, so that none of them ever goes on or
  // off at a stroke. was: the limit in the last picture. What comes back: place, color and a last number, below 0 if the lamp shines only downward; its size less 1 says how much of it the paint of a car shows
  function shining(l, oz, was) {
    l.forEach(function (o) { if (o[5] === undefined) o[5] = Math.abs(o[2] - oz - 45); }); l.sort(function (a, b) { return a[5] - b[5]; });
    var d = Math.max(1, Math.min(285, l.length > LAMPS ? l[LAMPS][5] : 285)), six = Math.max(1, Math.min(285, l.length > 6 ? l[6][5] : 285)), step = oz - was.oz; if (step >= 0 && step < 30) d = Math.min(d, was.d + 0.5 * step + 0.2); was.oz = oz; was.d = d;
    return l.slice(0, LAMPS).map(function (o) { var f = Math.max(0, Math.min(1, (d - o[5]) / d * 4)); return [o[0], o[1], o[2], [o[3][0] * f, o[3][1] * f, o[3][2] * f], (1 + Math.max(0, Math.min(1, (six - o[5]) / six * 4))) * (o[4] ? -1 : 1)]; });
  }
  var FACES = 28;                                            // how many fronts can have their own small pictures at once
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

  var COMMON = [
    "uniform sampler2D uSheet,uRooms,uFolks,uLeaf;uniform vec3 uAmb,uGrd,uLow,uMid,uSunD,uSunC;uniform float uSpill,uWet;",
    "float keep(float period,float w){return 1.-smoothstep(.28,.80,w/period);}",
    // what a shiny thing shows: the sky, the lit street, and the banks of lights back over the field
    "vec3 env(vec3 r,float ro){float w=.04+ro*.5;vec3 c=mix(uLow,uMid,smoothstep(.0,.34,r.y))*.9;c=mix(uGrd*.8+vec3(.020,.014,.008)*uSpill,c,smoothstep(-w,w,r.y));c+=vec3(.16,.085,.032)*uSpill*smoothstep(.16+w,.0,abs(r.y-.03))*(.4+.6*sin(atan(r.x,r.z)*17.)*sin(atan(r.x,r.z)*17.));",
    " float az=atan(r.z,r.x);float bk=smoothstep(.30+w*.7,.10,abs(fract(az*1.7+.2)-.5))*smoothstep(.10+w*.5,.02,abs(r.y-.44))*step(0.,r.x);return c+uKeyC*bk*1.6*uSpill/(1.+ro*16.);}"
  ].join("\n");

  var VERT = [
    "layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aT;layout(location=3) in vec4 aC;layout(location=4) in vec4 aQ;layout(location=5) in vec4 aL;layout(location=6) in vec4 i0;layout(location=7) in vec4 i1;layout(location=8) in vec4 i2;layout(location=9) in vec4 i3;",
    "uniform mat4 uVP;uniform vec4 uLamp[" + LAMPS + "];uniform vec3 uLampC[" + LAMPS + "];uniform float uLamps,uFlip;uniform sampler2D uStreet;uniform vec4 uStrM;",
    "out vec3 vP,vN,vL;out vec2 vT;out vec4 vC;flat out vec4 vQ,vI;out float vS;flat out vec4 vJ;",
    // vJ: where the building stands (xy: its x and z) and which small picture of its front is its own (z: the number, and in thousandths how high it stands). On walls and cloth vC.a, which only lights need, says how much of the light there was worked out ahead of time
    "void turn2(inout vec3 a,inout vec3 n,float py,float pz,float g){float c=cos(g),s=sin(g);a.yz=vec2(py,pz)+mat2(c,s,-s,c)*(a.yz-vec2(py,pz));n.yz=mat2(c,s,-s,c)*n.yz;}",
    "void main(){vec3 a=aP,m=aN;if(aQ.x>18.5&&aQ.x<19.5&&aQ.z>.5){float lb=aQ.z,w=aQ.w/255.,sd=mod(lb,2.)>.5?1.:-1.,ph=i3.x;if(lb<2.5){float k=max(0.,sin(ph*1.+(sd>0.?0.:3.1416)+1.9))*i3.y*1.5;if(a.y<1.95)turn2(a,m,1.75,.02,k*smoothstep(1.95,1.55,a.y));turn2(a,m,3.1,0.,-sin(ph)*sd*i3.y*w);}else{float g=sin(ph)*sd*i3.y*.85;if(lb>3.5&&i3.z>0.)g=-i3.z*(2.55+.16*sin(uT*7.+i1.w*9.));turn2(a,m,4.75,0.,g*w);}}",
    " if(i3.w!=0.){float cs=cos(i3.w),sn=sin(i3.w);a.xy=vec2(a.x*cs-a.y*sn,a.x*sn+a.y*cs);m.xy=vec2(m.x*cs-m.y*sn,m.x*sn+m.y*cs);}if(aQ.x>18.5&&aQ.x<19.5)a.y+=abs(cos(i3.x))*i3.y*.12-i3.y*.10;if(aQ.x>11.5&&aQ.x<12.5){float g=aQ.y/255.*.16;a+=vec3(sin(uT*1.3+a.y*.31+a.x*.23+i1.w*20.),.35*sin(uT*2.1+a.x*.7),cos(uT*1.1+a.y*.27+a.z*.29))*g;}",
    // neon tubes are thinner than the pipe they are built of (seen from far off they stay as they are: a tube thinner than a pixel flickers)
    " if(aQ.x>7.5&&aQ.x<8.5&&min(aC.r,min(aC.g,aC.b))<.5*max(aC.r,max(aC.g,aC.b)))a-=aN*.022*smoothstep(20.,44.,450.*i0.w*length(vec3(uVP[0].y,uVP[1].y,uVP[2].y))/max((uVP*vec4(i0.xyz,1.)).w,1.));",
    " vec3 p=a*i0.w;vP=vec3(i0.x+p.z*i1.x-p.x*i1.y,i0.y+p.y,i0.z+p.z*i1.y+p.x*i1.x);vN=vec3(m.z*i1.x-m.x*i1.y,m.y,m.z*i1.y+m.x*i1.x);",
    // things put up a hair behind a pane (a coat in a tailor's window) come out in front of it, or the two would tear at each other
    " if(aQ.x>10.5&&aQ.x<11.5)vP+=vN*.09*i0.w;",
    " vec3 e=aL.rgb*aL.rgb*" + MAX + ".*i1.z;for(int i=0;i<" + LAMPS + ";i++){if(float(i)>=uLamps)break;vec3 q=(uLamp[i].xyz-vP)/i0.w;float r2=dot(q,q),r=sqrt(r2),k=max(dot(vN,q)/r*.85+.15,0.)*100./(r2+6.);if(uLamp[i].w<0.)k*=smoothstep(-.05,.5,q.y/r);e+=uLampC[i]*k*(.35+.65*aL.a);}",
    " if(i2.w>.5){vec3 g=textureLod(uStreet,(vec2(i0.z,i0.x)-uStrM.xy)*uStrM.zw,0.).rgb;e+=g*(.34+.62*max(-vN.x,0.)+.22*max(vN.y,0.))*(.35+.65*aL.a);}",
    " if(uFlip>.5){vP.y=-vP.y;vN.y=-vN.y;}vL=e+i2.rgb;vS=aL.a;vT=aT;vC=aC;if(aQ.x<5.5||abs(aQ.x-9.)<.5)vC.a=dot(aL.rgb*aL.rgb,vec3(" + MAX + ".*i1.z))/max(dot(vL,vec3(1.)),1e-4);vQ=aQ;vI=vec4(i1.w,i0.w,i1.z,i2.w);vJ=vec4(i0.x,i0.z,i2.w<.5&&i3.x>.5&&i1.x>.999?floor(i3.x+.01)+i0.y*.001:0.,min(fract(i3.x+.01)*2.2,1.));gl_Position=uVP*vec4(vP,1.);}"
  ].join("\n");

  var FRAG = [
    "in vec3 vP,vN,vL;in vec2 vT;in vec4 vC;flat in vec4 vQ,vI;in float vS;flat in vec4 vJ;out vec4 o;",
    "uniform vec4 uFaceM[" + FACES + "];uniform mediump sampler2DArray uFace;",
    // how much of this pixel thin lines cover (mortar, the shadow under a board), worked out rather than looked up at one spot, so they stay even and soft however far off. c: where, in lines; w: the pixel; a: the line
    "float lin(float c,float w,float a){w=max(w,a*.35);c+=a*.5;vec2 e=vec2(c+w*.5,c-w*.5),i=floor(e)*a+min(fract(e),a);return (i.x-i.y)/w;}float joints(vec2 c,vec2 w,vec2 a){return 1.-(1.-lin(c.x,w.x,a.x))*(1.-lin(c.y,w.y,a.y));}",
    // the lit street as a wall sees it. What the shops, lamps and headlamps throw on the ground is kept as a map (uStreet), and a wall is lit by the strip of it before its foot:
    // strongly up to the signs, hardly at all under the roof, and from in front and below, so that ledges are bright underneath and dark on top. hm: feet above the street
    "uniform sampler2D uStreet,uGrit;uniform vec4 uStrM;uniform float uFlip,uZ;float gPh=0.;float tri(float x){return abs(fract(x)*2.-1.);}",
    // Besides the pool right before it, a front on the street is lit by all the shops and lamps along both sides at once: that part is warm, much the same everywhere, and halves with every 5 feet of height
    "vec3 spill(vec3 n,vec3 ng,float hm,float gs){vec2 f=abs(ng.y)>.8?vec2(1.,0.):normalize(ng.xz),w=vP.zx-uStrM.xy;vec3 a=texture(uStreet,(w+f.yx*3.)*uStrM.zw).rgb*.62+texture(uStreet,(w+f.yx*9.)*uStrM.zw).rgb*.38,g=texture(uStreet,(vec2(vP.z,-47.)-uStrM.xy)*uStrM.zw).rgb;float h=max(hm-9.5,0.),s=clamp((hm-7.)/17.,0.,1.3)*(uFlip>.5?-1.:1.);",
    " vec3 all=vec3(1.,.77,.52)*(.50+.52*min(dot(g,vec3(.33)),1.6))*exp2(-max(hm-11.5,0.)/5.1)*smoothstep(-78.,-58.,vP.x)*step(vP.x,-40.);return (a*vec3(1.,.92,.76)*(.52+.48*smoothstep(0.,8.,hm))*(1.95*exp(-h*.19)+(.17+.33*smoothstep(.06,.36,uAmb.b))*exp(-h*.065))+all)*max(dot(n,normalize(vec3(f.x,-s,f.y))),0.)*(.30+.70*gs);}",
    // what window glass shows: the evening sky over the other side of the street, blue-gray and dim, a little brighter toward the top. The lower sash has a fly screen before it and shows about half as much.
    // No two panes hang quite alike, so one is brighter than the next, and in about one of three the other side of the street comes into view, at another height each time: the crown of a tree, or flat roofs that step up and down, with a chimney here and there.
    // Now and then a street lamp stands in one. r: which way it looks, q: where on the sash, sz: how big that is (feet), ss: 1 the upper sash, 0 the lower, 2 one that is not divided, old: how wavy
    "vec3 mirror(vec3 r,vec3 n,vec3 Tn,vec2 q,vec2 sz,float ss,float hy,float sd,float old){vec3 g=vec3(dot(uMid,vec3(.25,.60,.15)));g=mix(g,uMid,.44)*vec3(.305,.470,.450)+vec3(.0046,.0050,.0044)*uSpill;if(uFlip>.5)return g;float a=h11(sd+41.3),b=h11(sd*1.7+3.9),k=h11(sd*2.3+7.7),u=h11(sd*3.1+1.9),rn=max(dot(r,n),.16);",
    " vec2 w=textureLod(uGrit,q*vec2(.030,.022)+vec2(a,b),3.).rb-.5;float Y=clamp(q.y/sz.y,0.,1.),e=r.y/rn,zz=dot(vP.xz+vec2(0.,uZ),Tn.xz)+(dot(r,Tn)/rn+(b-.5)*.06*old+w.g*.03*old)*36.,t=ss>1.5?mix(.64,1.16,Y):ss>.5?mix(.90,1.20,Y):mix(.38,.54,Y);",
    " t*=(1.+.50*(textureLod(uGrit,vec2(zz*.0060+a*.3,e*.8+hy*.017),2.5).r-.5)+.22*(q.x/sz.x-.5)*(b-.5))*(.74+.52*k);",
    " if(u<.38){float f=zz/7.5+a*3.,li=floor(f),rl=fract(f),kd=h11(li*1.7+.3),ne=textureLod(uGrit,vec2(zz*.031,.37+e*.05),1.).r-.5,nf=textureLod(uGrit,vec2(zz*.13,.61+e*.3),1.5).r-.5,y0=mix(.18,.80,h11(sd*4.7+2.)),tr=step(kd,.55),yy=y0+(tr>.5?1.1*ne+.55*nf:(h11(li*3.3+.9)-.5)*.42+.13*smoothstep(.065,.045,abs(rl-.3-.4*a))+(a-.5)*.16*(q.x/sz.x-.5)+.10*nf)+w.r*.24*old,sf=.035+.05*b+.05*tr;t*=mix(.66+.24*tr*nf,1.05,smoothstep(yy-sf,yy+sf,Y));}",
    " vec3 c=g*t+vec3(.0034,.0030,.0023)*uSpill*step(ss,.5);if(u>(ss<1.8?.972:old<.38?.84:2.)){vec2 lq=q-sz*vec2(.25+.5*a,(ss<1.8?.20:.42)+.45*b)+w*.25;float d=length(lq);c+=vec3(1.,.80,.55)*uSpill*(1.3*smoothstep(.27,.15,d)+.05*exp(-d*1.5));}return c;}",
    "vec4 man(float k,vec2 u,vec2 gx,vec2 gy){if(u.x<.015||u.x>.985||u.y<.004||u.y>.99)return vec4(0.);vec2 c=vec2(.0625,.5);return textureGrad(uFolks,(vec2(mod(k,16.),floor(k/16.))+u)*c,gx*c,gy*c);}",
    "vec3 cloth(float h){return h<.26?vec3(.62,.38,.05):h<.60?vec3(.035,.035,.04):h<.72?vec3(.48,.49,.52):h<.82?vec3(.09,.12,.22):h<.90?vec3(.30,.07,.06):vec3(.20,.22,.16);}",
    "vec3 skin(float h){return h<.70?mix(vec3(.52,.31,.215),vec3(.38,.215,.14),h*1.43):h<.86?vec3(.21,.115,.070):vec3(.10,.055,.036);}",
    "vec3 hair(float h){return h<.42?vec3(.020,.016,.014):h<.55?vec3(.21,.135,.062):h<.84?vec3(.060,.036,.020):h<.94?vec3(.115,.068,.034):vec3(.24,.23,.215);}",
    "vec3 dye(int k,float sd){float h=h11(sd*31.7+1.3),g=h11(sd*17.3+5.1);if(k==0)return (h<.10?vec3(.225,.146,.045):h<.38?vec3(.028,.027,.029):h<.51?vec3(.082,.082,.086):h<.64?vec3(.036,.047,.080):h<.73?vec3(.070,.068,.044):h<.83?vec3(.155,.106,.062):h<.89?vec3(.23,.23,.235):h<.92?vec3(.43,.41,.375):h<.945?vec3(.16,.034,.032):h<.975?vec3(.105,.145,.205):vec3(.050,.088,.064))*(.72+.56*g);if(k==1)return h<.52?mix(vec3(.034,.047,.080),vec3(.085,.115,.175),g*g):h<.78?vec3(.026,.026,.029):h<.89?vec3(.19,.15,.10):vec3(.075,.077,.080);",
    " if(k==2)return skin(h);if(k==3)return hair(g);if(k==4)return h<.40?vec3(.026,.025,.028):h<.49?vec3(.245,.158,.044):h<.62?vec3(.042,.054,.090):h<.72?vec3(.16,.115,.072):h<.88?vec3(.11,.115,.12):h<.94?vec3(.17,.038,.035):vec3(.42,.40,.37);if(k==5)return h<.5?vec3(.035,.033,.032):h<.8?vec3(.55,.54,.52):vec3(.17,.095,.05);return h<.24?vec3(.030,.031,.034):h<.44?vec3(.62,.63,.64):h<.60?vec3(.23,.24,.25):h<.72?vec3(.40,.42,.44):h<.81?vec3(.045,.085,.20):h<.90?vec3(.32,.028,.030):h<.95?vec3(.10,.13,.11):vec3(.33,.27,.19);}",
    // a room upstairs: walls, a lamp, a picture or a shelf, and whatever hangs in the window
    // a window upstairs, and the room behind it. One tenant has about 19 feet of front on each floor, with a lamp, walls and pictures of his own, so windows side by side look into the
    // same room. at: where this spot is along the front and above the street (feet), Eo: the light that falls on the wall outside, which is all there is to see a drawn blind by at night
    "vec3 upstairs(vec2 q,vec3 rd,vec4 K,vec4 Q,vec2 fw,vec2 at,vec3 Eo){float w=K.x*64.,h=K.y*64.,hue=K.z,lv=Q.w/85.,sd=Q.y+vI.x*61.;int bl=int(Q.z+.5);vec2 og=at-q,ct=og+vec2(w,h)*.5;float fl=floor((ct.y-13.)/11.5),of=h11(fl*3.+vI.x*7.),cl=floor(ct.x/19.+of);vec2 tn=vec2(cl,fl*7.)+floor(vI.x*97.);",
    " float s1=h21(tn+1.3),s2=h21(tn+2.7),s3=h21(tn+4.1),s4=h21(tn+5.9),s5=h21(tn+8.3),p1=h11(sd+1.),p2=h11(sd+2.),p3=h11(sd+3.);bool big=h>3.1,work=false;",
    // windows that were lit by chance are lit by tenant instead: most are out for the evening, some have one lamp on, a dim one or a bright one, and a few are offices with every light burning
    " if(lv>.02&&abs(Q.w-59.5-69.2*hue)<2.5){lv=s5<.29?.85:0.;hue=s3*.86;work=s5<.06;}lv*=work?1.1:.85+1.1*s2;",
    " vec3 tone=work?vec3(1.,.86,.66):hue<.40?vec3(1.,.53,.20):hue<.80?vec3(1.,.74,.47):vec3(.62,.80,1.),c=vec3(.008,.009,.011);vec3 lamp=vec3(w*.5,h*.5,4.);if(lv>.02){float x0=(cl-of)*19.-og.x;vec3 lo=vec3(min(x0,-.3),big?-2.6:min(13.+11.5*fl-og.y,-.3),0.),hi=vec3(max(x0+19.,w+.3),big?h+1.4:max(13.+11.5*fl+9.6-og.y,h+.4),7.5+4.*s3),ro=vec3(q,0.);vec3 t3=(mix(lo,hi,step(0.,rd))-ro)/(abs(rd)+1e-4)*(step(0.,rd)*2.-1.);float t=min(t3.x,min(t3.y,t3.z));vec3 a=ro+rd*t,b=a-vec3(x0,lo.y,0.);",
    "  c=s4<.4?vec3(.62,.58,.50):s4<.7?vec3(.52,.53,.49):s4<.85?vec3(.58,.49,.37):vec3(.42,.47,.47);if(t==t3.y)c=rd.y>0.?vec3(.72):vec3(.20,.13,.08);",
    "  else if(t==t3.z){float k=floor(b.x/4.7),f=b.x-(k+.5)*4.7,kh=h21(vec2(k,3.)+tn);if(kh<.30){float d=max(abs(f)-.6-.9*s1,abs(b.y-5.4)-.5-.7*s2);c=d<0.?mix(vec3(.16,.20,.22),vec3(.50,.36,.22),h21(floor(vec2(f,b.y)*1.7)+k)):d<.14?vec3(.06):c;}else if(kh<.52){vec2 g=vec2((f+1.9)/.17,b.y/1.1);if(abs(f)<1.9&&b.y<6.8)c=mix(vec3(.13,.08,.045),mix(vec3(.35,.12,.08),vec3(.16,.24,.30),h21(floor(g)+k))*(.4+.8*h21(floor(g)+3.)),step(.14,fract(g.y)));}",
    "   else if(kh<.66){float d=max(abs(f)-1.5,b.y-6.9);c=d<-.2?vec3(.20,.14,.09):d<0.?vec3(.5,.45,.38):c;}c=mix(c,vec3(.085,.060,.045),step(b.y,2.2+1.2*h21(vec2(floor(b.x/3.1),9.)+tn))*step(.40,h21(vec2(floor(b.x/6.2),1.)+tn)));}",
    "  if(work){float pn=max(abs(fract(b.x/6.)-.5)*6.-1.9,abs(fract(b.z/7.)-.5)*7.-.55);c*=tone*(.55+.35*exp(-b.z*.10));if(t==t3.y&&rd.y>0.)c=mix(c,tone*4.,smoothstep(.05,-.05,pn));}else{float ln=floor(ct.x/6.3+s1),lh=h21(vec2(ln,3.)+tn),lk=fract(lh*17.7);lamp=vec3((ln+.22+.56*lh-s1)*6.3-og.x,lk<.42?min(hi.y-.40,h+1.2):big?min(h*.26+.6+.5*s2,h-.7):-2.,lk<.42?2.2+3.*fract(lh*7.3):hi.z-1.1);if(lk>.72)lamp.x=lh<.5?-1.6:w+1.6;vec3 dl=a-lamp,e=ro+rd*dot(lamp-ro,rd);vec2 g=(e-lamp).xy;float sh=lk<.42?length(g*vec2(.42,1.))-.24:max(abs(g.x)-.27-(.12+.22*s4)*clamp(.5-g.y,0.,1.),abs(g.y)-.34-.12*s3);",
    "   c=c*tone*(.05+4.2/(1.+dot(dl,dl)*.42));c+=tone*(2.2*smoothstep(.05+fw.x,-.04,sh)*step(lk,.72)+.35*exp(-length(g)*.9));}",
    // somebody at home, a dark shape against his own lamp; and the things people keep on a windowsill
    "  if(hue>=.80&&!work)c*=.55+.45*vn(vec2(uT*2.7,sd));if(big&&p1*p2>.55){float z=2.4+3.*s3;vec2 u=vec2((q.x+rd.x*z/max(rd.z,.2)-w*(.2+.6*p3))/2.55+.5,(q.y+rd.y*z/max(rd.z,.2)+2.6)/5.7);vec4 m=man(floor(p3*15.9),u,fw.x*vec2(.39,0.),fw.y*vec2(0.,.175));c=mix(c,(cloth(s2)*m.r+skin(s4)*m.g+hair(s1)*m.b)*tone*.28,m.a);}if(big){vec2 g=q+rd.xy/max(rd.z,.2)*.8;float sl=(textureLod(uGrit,vec2(g.x*.055+sd*.13,.5),1.).r-.47)*4.*step(.70,p2);c*=1.-.90*smoothstep(.05,-.05,g.y-sl);}c*=lv*.64;}",
    // blinds, curtains and shades: the lamp shines through them, and the street lights them from outside
    " vec3 cv=vec3(0.),ot=Eo*vec3(.155,.145,.128);float mk=0.,glow=lv*.64;if(bl==1){float dn=h*clamp(p1*1.5-.55,0.,.8),sl=fract(q.y/.17),k=keep(.17,fw.y),sh=mix(.88,.74+.28*smoothstep(.0,.35,sl)*(.75+.25*sl),k);cv=(tone*glow*(.07+.62*exp(-dot(q-lamp.xy,q-lamp.xy)*.10))+ot)*sh;mk=smoothstep(dn-.03,dn+.03+fw.y,q.y)*mix(.94,.86+.14*smoothstep(.20,.36,sl),k);}",
    " else if(bl==2){float d=min(q.x,w-q.x),cw=w*(.20+.16*p1),f=.70+.30*sin(q.x*9.+sin(q.y*.7+sd)*.8);cv=(s2<.55?vec3(1.):s2<.80?vec3(.86,.68,.46):vec3(.46,.52,.56))*(tone*glow*(.05+.62*f*exp(-dot(q-lamp.xy,q-lamp.xy)*.10))+ot*f);mk=1.-smoothstep(cw-.05,cw+.05+fw.x,d+.12*sin(q.y*.9+sd));}",
    " else if(bl==3){float dn=h*(p3<.5?.80+.14*p2:.34+.46*p1)+(p1-.5)*.07*q.x;cv=(tone*vec3(.95,.84,.68)*glow*(.08+.66*exp(-dot(q-lamp.xy,q-lamp.xy)*.09))+ot*vec3(1.,.93,.80)*mix(1.2,.45,smoothstep(dn,h,q.y)))*(1.-.45*smoothstep(.11,.07,abs(q.y-dn-.06)));mk=smoothstep(dn-.03,dn+.03+fw.y,q.y);}return mix(c,cv,mk);}",
    // a bar, a diner, a bookshop: the back and side walls are painted on one sheet, and people stand and sit at three distances
    "vec3 inside(vec2 q,vec3 rd,vec4 K,vec4 Q,vec2 fw){float W=K.x*128.,H=K.y*32.,D=K.z*64.,sc=floor(Q.y/16.),sd=mod(Q.y,16.)+Q.z*16.+floor(vI.x*97.),lv=Q.w/85.;if(lv<.02)return vec3(.008);{float g=h11(sd*1.7+3.);lv*=g<.24?.34:g<.52?.72:g<.84?1.15:1.75;}vec3 ro=vec3(q,0.);float hz=H-.4;",
    " vec3 lo=vec3(-1.,-.2,0.),hi=vec3(W+1.,hz,D);vec3 t3=(mix(lo,hi,step(0.,rd))-ro)/(abs(rd)+1e-4)*(step(0.,rd)*2.-1.);float t=min(t3.x,min(t3.y,t3.z));vec3 a=ro+rd*t;vec2 cell=vec2(mod(sc,4.)*.25,floor(sc/4.)*.25);vec3 c;float lod=fw.x+D*.01;",
    " bool day=sc==3.||sc==6.||sc==7.;vec3 warm=sc<1.5?vec3(1.,.56,.27):sc<2.5?vec3(1.,.74,.48):day?vec3(1.,.88,.70):vec3(1.,.70,.42);",
    " if(t==t3.z){vec2 u=vec2(a.x/max(W,24.)+(W<24.?fract(sd*.37)*(1.-W/24.):0.),a.y/hz);c=textureLod(uRooms,cell+vec2(.004+u.x*.242,.246-u.y*.242),clamp(log2(max(fw.x,.002)*512./24.),0.,5.)).rgb;float lx=(fract(a.x/5.2+.5)-.5)*5.2;c*=c*(day?1.30*(.62+.38*smoothstep(0.,7.,a.y)):(.52+1.40*exp(-lx*lx*.26-.12*(a.y-7.)*(a.y-7.))))*(.50+.50*smoothstep(0.,3.4,min(a.x+1.,W+1.-a.x)))*(.70+.30*smoothstep(0.,1.6,hz-a.y));}",
    " else if(t==t3.x){vec2 u=vec2(rd.x>0.?1.-a.z/D:a.z/D,a.y/hz);c=textureLod(uRooms,cell+vec2(.004+u.x*.242,.5+.246-u.y*.242),clamp(log2(max(fw.x,.002)*512./24.)+1.,0.,5.)).rgb;float lz=(fract((a.z-3.)/5.5+.5)-.5)*5.5;c*=c*(day?1.1-.35*a.z/D:.42+1.0*exp(-lz*lz*.26-.12*(a.y-7.)*(a.y-7.)))*(.50+.50*smoothstep(0.,3.4,D-a.z))*(.70+.30*smoothstep(0.,1.6,hz-a.y));}",
    " else if(rd.y>0.){vec2 g=day?vec2(4.,6.):vec2(5.2,5.5);vec2 f=(fract(a.xz/g)-.5)*g;c=(day?vec3(.55,.52,.48):vec3(.10,.065,.04))*warm;c+=day?vec3(3.2,3.0,2.6)*smoothstep(.06,.0,max(abs(f.x)-.45,abs(f.y)-1.7)):vec3(0.);}",
    " else{float b=fract(a.x*1.6);c=(sc==6.||sc==3.?vec3(.34,.32,.29)*(.9+.2*step(.5,fract((floor(a.x)+floor(a.z))*.5))):vec3(.155,.085,.045)*(.75+.5*h11(floor(a.x*1.6)))*(.9+.1*step(.06,b)))*warm*(.55+.5*exp(-a.z*.05));}",
    // lamps hung in rows: bare globes no bigger than a fist, or shades that are dark but for the light under their rim
    " if(!day){float best=0.,ls=h11(sd*2.3+.7);for(int i=0;i<3;i++){float z=3.+float(i)*5.5;if(z>D||z/rd.z>t)break;vec3 b=ro+rd*(z/rd.z);float ce=b.x/5.2+.25*float(i);vec2 f=vec2((fract(ce)-.5)*5.2,b.y-(hz-1.9-1.5*fract(ls*3.)-.5*mod(float(i),2.)));if(h21(vec2(floor(ce),float(i)+sd))<.34)continue;float aa=fw.x*1.1+.01,cord=smoothstep(.02+aa,.0,abs(f.x))*step(0.,f.y);",
    "  if(ls<.55){float r=length(f),rr=.13+.10*fract(ls*7.);best+=smoothstep(rr+aa,rr-aa*.6,r)*3.4/(1.+z*.03)+.22*exp(-r*2.2);}else{float s=max(abs(f.x)-.34+.22*clamp(f.y/.5,0.,1.),abs(f.y-.25)-.25);c*=1.-.9*smoothstep(aa,-aa,s);best+=smoothstep(aa,-aa,max(abs(f.x)-.30,abs(f.y)-.045))*3.+.20*exp(-length(f+vec2(0.,.3))*1.7)*step(f.y,.0);}c*=1.-.8*cord;}c+=mix(warm,vec3(1.),.35*smoothstep(.5,2.5,best))*best*(.5+.6/lv);}",
    // the room's people, its tables and shelves, nearest first, so that what they hide need not be worked out. A: how much is still seen past them. A few people in two rows, never shoulder to shoulder:
    // they stand against the light, so they are dark and soft, but for a warm edge on hair and shoulders on the side of the nearest lamp
    " float busy=sc<1.5?.70:sc==2.||sc==4.?.46:sc==3.?.45:.26,A=1.;vec3 C=vec3(0.);for(int i=0;i<4;i++){float z=i==3?D-6.5:1.8+float(i)*3.7;if(z>D-2.||z/rd.z>t+.01)continue;vec3 b=ro+rd*(z/rd.z);if(b.x<.2||b.x>W-.2)continue;float cw=i==3?2.0:2.35,k=floor(b.x/cw+float(i)*.37);vec2 id=vec2(k+sd,float(i)*7.+sd);float h=h21(id),seat=fract(h*173.9),jx=(fract(b.x/cw+float(i)*.37)-.5)*cw-(fract(h*37.7)-.5)*.5;vec3 L=warm*(1.05-.16*float(i))*(.55+.5*clamp(b.y/6.,0.,1.));",
    "  if(sc==5.&&i<3&&b.y<5.6&&h21(vec2(floor(b.x/6.),float(i)+sd))>.4){vec2 g=vec2(b.x/.15,b.y/1.15);float gh=h21(floor(g));C+=A*mix(vec3(.11,.065,.035),mix(vec3(.42,.12,.08),vec3(.12,.24,.34),fract(gh*57.3))*(.5+1.2*gh),step(.14,fract(g.y))*step(fract(g.y),.70+.25*fract(gh*91.7)))*L*1.2;A=0.;break;}",
    "  if(sc==6.&&i<3&&b.y<5.&&h21(vec2(floor(b.x/7.),float(i)+sd))>.35){vec2 g=vec2(b.x/.42,b.y/1.25);float gh=h21(floor(g));C+=A*mix(vec3(.5),mix(vec3(.75,.20,.08),vec3(.10,.42,.24),fract(gh*57.3))*(.5+1.1*gh),step(.12,fract(g.y))*step(fract(g.y),.78))*L;A=0.;break;}",
    "  if(i<2&&seat>.35&&(sc<1.5||sc==2.||sc==4.)){float aa=fw.y*1.5,x=abs(jx-.6),m=max(smoothstep(.10+aa,.06,abs(b.y-2.55))*smoothstep(1.35+aa,1.25,x),smoothstep(.08+aa,.04,x)*step(b.y,2.55));C+=A*m*vec3(.06,.035,.02)*L*1.6;A*=1.-m;}",
    "  if(i==1||i==3){float cp=i==3?4.7:6.4,kp=floor(b.x/cp+.31*float(i));h=h21(vec2(kp+sd*1.7,float(i)*5.+sd));if(h<busy*(i==3?.95:.62)){float ht=.94+.12*fract(h*91.7),pk=fract(h*57.31);jx=(fract(b.x/cp+.31*float(i))-.5)*cp-(fract(h*37.7)-.5)*1.9;bool sit=(sc==2.||sc==4.)&&i==1&&fract(h*133.1)<.6,bar2=sc<1.5&&i==3;float who=sit?16.+floor(pk*5.99):bar2?22.+floor(pk*3.99):pk<.72?floor(pk*22.2):26.+floor((pk-.72)*21.),sg=fract(h*211.3)>.5?-1.:1.;",
    "    vec2 u=vec2(jx*sg/(2.55*ht)+.5,b.y/(5.7*ht)),gx=vec2(fw.x/2.55,0.)*3.3,gy=vec2(0.,fw.y/5.7)*3.3;u.x+=.010*sin(uT*(.6+h)+kp)*u.y;vec4 m=man(who,u,gx,gy);if(m.a>.01){vec3 q2=cloth(fract(h*317.7))*m.r+skin(fract(h*453.1))*m.g+hair(fract(h*619.3))*m.b;float lit=clamp(m.a-man(who,u+vec2(sg*(fract(h*71.)>.5?.030:-.030),.013),gx,gy).a,0.,1.);",
    "    C+=A*(mix(vec3(dot(q2,vec3(.3,.6,.1))),q2,.7)*L*(i==3?.80:.24)+warm*(.045+.34*lit)*m.a);A*=1.-m.a;}}}if(A<.03)break;}",
    " return (C+A*c)*lv*.80;}",
    // a wall of glass: a room, lit or not, behind every pane, and blinds in some
    "vec3 tower(vec2 p,vec3 rd,vec4 Q,vec3 tint,vec2 fw,out float frame){float bw=Q.y/20.,fh=Q.z/16.;vec2 g=p/vec2(bw,fh),id=floor(g),f=fract(g);float h=h21(id+floor(vI.x*91.)),fl=h21(vec2(floor(g.x/3.),id.y)+9.+floor(vI.x*91.)),on=step(1.-Q.w/255.,h*.45+fl*.55);vec2 e=min(f,1.-f)*vec2(bw,fh);",
    " float slab=step(f.y,.16);frame=max(smoothstep(.16+fw.x,.12,e.x),max(smoothstep(.14+fw.y,.10,e.y),slab));vec3 ro=vec3(f.x*bw,f.y*fh,0.),hi=vec3(bw,fh,14.);vec3 t3=(mix(vec3(0.),hi,step(0.,rd))-ro)/(abs(rd)+1e-4)*(step(0.,rd)*2.-1.);float t=min(t3.x,min(t3.y,t3.z));vec3 a=ro+rd*t;vec3 tone=h<.30?vec3(.86,.93,1.):mix(vec3(1.,.62,.32),vec3(1.,.80,.56),h);",
    " float rh=h21(id+13.),r3=h21(id+17.);vec3 c;if(t==t3.y)c=rd.y>0.?vec3(.62)+2.6*smoothstep(1.35,1.1,abs(a.z-6.))*smoothstep(1.0,.8,abs(a.x-bw*.5)):mix(vec3(.12,.10,.09),vec3(.20,.17,.15),rh);else if(t==t3.z){c=mix(vec3(.50,.47,.42),vec3(.36,.38,.40),rh);float dr=smoothstep(.0,.06,1.55-abs(a.x-bw*(.25+.5*r3)))*step(a.y,7.);c=mix(c,vec3(.16,.10,.065),dr*step(.55,rh));float pc=max(abs(a.x-bw*r3)-.9,abs(a.y-5.6)-.65);c=mix(c,mix(vec3(.10,.12,.14),vec3(.34,.22,.12),r3),smoothstep(.06,.0,pc)*step(rh,.55));}else c=mix(vec3(.46,.43,.39),vec3(.33,.35,.37),rh);",
    // a desk with a screen on it, and somebody still at work now and then
    "  c*=tone*(.38+.75*exp(-a.z*.10));if(rd.y<.25){float z=4.2+3.*r3;if(z/rd.z<t){vec3 b=ro+rd*(z/rd.z);float ds=step(b.y,2.5)*step(abs(b.x-bw*.5),bw*.36);c=mix(c,tone*vec3(.17,.12,.08),ds*step(.25,rh));vec2 mn=vec2(abs(b.x-bw*(.35+.3*r3)),b.y-3.35);c=mix(c,vec3(.50,.72,1.)*.8,smoothstep(.03+fw.x,.0,max(mn.x-.85,abs(mn.y)-.55))*step(.45,rh));vec2 pr=vec2((b.x-bw*(.62-.3*r3)),b.y-3.9);float bd2=min(length(pr*vec2(1.,.62))-.95,length(pr-vec2(0.,1.35))-.42);c=mix(c,tone*vec3(.035,.032,.034),smoothstep(.05+fw.x,.0,bd2)*step(.80,h21(id+23.)));}}",
    "  float bq=h21(id+31.),bd=bq>.88?.97:bq>.70?.16+.30*h21(id+37.):0.,sl=fract(p.y/.21);vec3 bc=tone*(.30+.16*sl)*(.75+.35*smoothstep(8.,2.,abs(p.y-floor(p.y/fh)*fh-fh*.62)));c=mix(c,mix(bc,c,.12),smoothstep(1.-bd-.01,1.-bd,f.y));return mix(vec3(.008,.010,.013)+vec3(.010,.008,.006)*h+uAmb*vec3(.17,.16,.135)*smoothstep(1.-bd-.01,1.-bd,f.y)*(.7+.3*sl),c*(.30+1.25*r3*r3),on);}",

    // what polished paint and car glass show. On the street's side the lit shops, the dark walls over them and the sky over the roofs; on the other the road, a dark line of trees and the sky, with the
    // lights of the field in it. n: which way the skin looks, w: how much of the view one pixel of it takes in. Every edge is as soft as that, and a light too small to see is drawn wider and dimmer, not broken into teeth
    "uniform float uPane;uniform vec4 uLamp[" + LAMPS + "];uniform vec3 uLampC[" + LAMPS + "];uniform float uLamps;vec3 gHi=vec3(0.);",
    "vec3 gloss(vec3 n,vec3 v,float w){vec3 r=reflect(-v,n);if(uFlip>.5)r.y=-r.y;float hy=abs(vP.y),d=min((vP.x+51.8)/max(-r.x,.02),70.),yy=hy+r.y*d,W=w*d,tn=smoothstep(.06+w,-.06-w,r.x);vec2 hit=vP.zx+r.zx*min(hy/max(-r.y,.02),14.);vec3 gd=texture(uStreet,(hit-uStrM.xy)*uStrM.zw).rgb*.060+uAmb*.045;",
    " vec3 sky=mix(uLow*.42+uMid*.72,uMid*.92,smoothstep(.0,.55,r.y)),dk=uMid*.13+uGrd*.12+vec3(.012,.008,.005)*uSpill;vec3 sh=texture(uStreet,(vec2(clamp(vP.z+r.z*d,-60.,130.),-50.4)-uStrM.xy)*uStrM.zw).rgb;",
    " vec3 a=mix(dk+sh*.016,sky,smoothstep(8.6-W,11.4+W,yy+1.8*sin((vP.z+r.z*d)*.21)));a+=sh/(1.+.5*dot(sh,vec3(.33)))*.17*smoothstep(3.9+W,2.5-W,yy)*smoothstep(-.3-W,.7+W,yy);vec3 b=mix(dk,sky,smoothstep(.055-w,.115+w,r.y+.02*sin(r.z*9.)));vec3 c=mix(gd,mix(b,a,tn),smoothstep(-.012-w,.012+w,r.y));",
    // gHi: the lights themselves, far brighter than anything else in the paint: the banks over the field as a line along the shoulder and one along the edge of the roof, brighter here and there, and each street lamp as a dot
    " float Wl=max(.012,w*.72),g1=r.y-.47,g2=r.y-.86,al=mix(.45,.16+.84*smoothstep(.40,.06,abs(fract((vP.z+uZ+r.z/max(r.x,.2)*34.)/23.+vI.x)-.5)),smoothstep(.12,.03,w));gHi=min(uKeyC,vec3(1.1))*uSpill*(1.-tn)*al*min(1.,.11/Wl)*(exp(-g1*g1/(Wl*Wl))+.6*exp(-g2*g2/(Wl*Wl)));",
    " for(int i=0;i<6;i++){if(float(i)>=uLamps)break;vec3 q=uLamp[i].xyz-vec3(vP.x,hy,vP.z);float l=length(q),k=length(cross(r,q/l)),s=.19/l,Ws=max(s,w*.8);if(dot(r,q)>0.)gHi+=(abs(uLamp[i].w)-1.)*min(uLampC[i]*2.5,vec3(1.3))*exp(-k*k/(Ws*Ws))*min(1.,9.*s*s/(Ws*Ws));}return c;}",

    // brick seen from so far off that single bricks blur together still is not flat: it falls into patches the shape of bricks, one tone each, and never smaller than a couple of pixels
    "float lumps(vec2 g,vec2 w,float s){vec2 q=g/s,b=floor(q+.5);return textureLod(uGrit,(b+clamp((q-b)*s/w,-.5,.5))*vec2(3.,5.)/512.+s*.013,0.).g-.5;}",
    "float sift(vec2 p){return fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715))));}void main(){int id=int(vQ.x+.5);if(fract(vI.w)>.004&&1.-fract(vI.w)*2.5<=sift(gl_FragCoord.xy+vI.x*7.))discard;vec2 fw=fwidth(vT);float fm=max(fw.x,fw.y);vec3 v=normalize(uCam-vP),n=normalize(vN);if(dot(n,v)<0.&&id!=12)n=-n;vec3 ng=n;vec3 al=vC.rgb*vC.rgb,em=vec3(0.);float ro=.85,f0=.035,metal=0.,gs=vS,al2=1.;vec3 L=vL;vec2 p=vT;float pw=vC.a*vC.a*12.;vec3 Tn=normalize(cross(n,vec3(0.,1.,0.))+vec3(0.,0.,1e-4)),Bn=normalize(cross(Tn,n));float bump=0.;",
    " float turn=length(vec2(length(dFdx(vN)),length(dFdy(vN))))*1.5+.004,glz=0.;",
    // the windows of cars, buses and shelters (their size and color are made up, which is how they are told from a window upstairs): dark behind, and over that a soft picture of the sky and the street. Clear glass lets the seats show through
    " if(id==6&&vQ.y+vQ.z+vQ.w<.5&&abs(vC.x-.051)+abs(vC.z-.4)<.006){float nv=max(dot(n,v),0.),F=.055+.945*pow(1.-nv,5.);vec3 c=min(gloss(n,v,max(turn,uPane>.5?.13:.05)),vec3(1.4))*F*(.35+.65*gs)+gHi*.045;if(uPane>.5)o=vec4(fog(c+vec3(.003),vP)-fog(vec3(0.),vP),.62);else o=vec4(fog(c+vec3(.009,.010,.011),vP),clamp(length(vP-uCam)/300.,.004,1.));return;}",
    " float hm=abs(vP.y)/vI.y,hi=smoothstep(9.,25.,hm),nt=.5+.5*smoothstep(.64,.95,uSpill);bool bld=vI.w<.5&&(id<12||id==15||id==17);vec3 Sl=bld?spill(n,ng,hm,gs)*nt:vec3(0.);vec4 gA=vec4(.5),gB=gA,gS=gA;float gr=0.;if(id<6&&uFlip<.5){vec3 w=vec3(vP.x,abs(vP.y),vP.z+uZ)/vI.y;vec2 g=vI.w>.5?p:abs(ng.y)>.7?w.zx:abs(ng.x)>abs(ng.z)?w.zy:w.xy,go=vI.x*vec2(7.31,3.17);gA=texture(uGrit,g/46.+go);gB=texture(uGrit,vec2(g.y+g.x*.31,g.x-g.y*.31)/21.+go.yx);gS=texture(uGrit,g*vec2(.052,.0143)+go);float oc=log2(max(fm,.002)*640.),of=floor(oc);vec2 gg=g*vec2(.62,1.)*exp2(-of)+go;gr=mix(textureLod(uGrit,gg,oc-of).g,textureLod(uGrit,gg*.5,0.).g,oc-of)-.5;}float shel=smoothstep(.80,.25,gs),splash=vI.w<.5?smoothstep(2.6,.2,hm+2.*(gA.r-.5)):0.;",
    // the small picture of this front: fa, the light of its own neon and sign lamps (a: how much of the coarse light it stands in for); fb, soot and drips, shelter from the rain, the lips of the ledges
    " vec4 fa=vec4(0.),fb=vec4(0.);vec3 fl=vec3(0.);float tube=0.;{vec2 fu=vec2(vP.z-vJ.y,vP.y)/vI.y,gx=dFdx(fu),gy=dFdy(fu);int fc=int(vJ.z+.5);if(fc>0&&uFlip<.5&&ng.x>.6&&abs((vP.x-vJ.x)/vI.y-.4)<3.){vec4 M=uFaceM[fc-1];fu=(fu-vec2(0.,(vJ.z-float(fc))*1000./vI.y)-M.xy)*M.zw;if(fu.y>.002&&fu.y<.998){float ly=float(fc)*2.-2.;gx*=M.zw;gy*=M.zw;fa=textureGrad(uFace,vec3(fu,ly),gx,gy);fb=textureGrad(uFace,vec3(fu,ly+1.),gx,gy);float fd=smoothstep(8.,10.,hm)*vJ.w;fa*=fd;fb*=fd;L*=1.-(id<6||id==9?min(vC.a,1.):.6)*min(fa.a*2.,1.);fl=fa.rgb*fa.rgb*4.*vI.z;tube=smoothstep(.6,.9,1.-min(fl.r,min(fl.g,fl.b))/max(max(fl.r,max(fl.g,fl.b)),.001));fl*=1.+.7*tube;}}}float own=.30+.70*h11(vI.x*3.7+max(floor(vJ.z+.5)-1.,0.)*1.9),soot=fb.r*own;",
    " if(id==0){float k=vQ.z/255.,gl=smoothstep(.62,.42,vQ.y/255.);al*=1.+k*(bld?mix(1.,.2,gl)*(.10*(gA.r-.5)+.20*gr)-.16*shel-.40*splash-.55*soot*(.5+gB.r):-.12*shel);if(vI.w>.5)al=mix(al,vec3(.115,.10,.085),.55*k*smoothstep(3.4,.8,hm+1.6*(gS.b-.5)));ro=vQ.y/255.;metal=vQ.w/255.;f0=.04;",
    // the smoothest paint on a wall stands for glass with something right behind it, a drawn shade or the dark of a door: the light goes through the glass twice, cloth hangs in soft folds, and the sky is mirrored over it
    "  if(bld&&ro<.185&&metal<.12&&abs(ng.y)<.3){vec2 at=vec2(dot(vP.xz+vec2(0.,uZ),Tn.xz)/vI.y,hm)+vI.x*vec2(7.,3.);al*=.30+.20*vn(vec2(at.x*1.5+at.y*.14,at.y*.17))+.10*gA.r;glz=.62+.76*vn(at*vec2(.16,.24)+4.);}}",
    // brick: every brick its own tone, and over them what a hundred years leave: clouds of soot and wash of all sizes, runs below the ledges, some salt, and mortar that is nowhere quite the same
    " else if(id==1){float h=vQ.y/200.,mb=floor(vQ.z/16.)/15.,st=mod(floor(vQ.z/8.),2.),Lg=(2.+mod(vQ.z,8.))*h,vr=vQ.w/255.;float r=floor(p.y/h);vec2 g=vec2(p.x/Lg+(st>.5?0.:.5*mod(r,2.)),p.y/h),bi=floor(g),f=fract(g);float t=h21(bi+3.),t2=h21(bi+19.);float k=keep(h,fw.y),kx=keep(Lg,fw.x);",
    "  vec3 b=mix(vec3(dot(al,vec3(.34,.56,.10))),al,.72);b*=1.+vr*(t-.5)*1.05*mix(.45,1.,kx)*k;b*=1.-.38*vr*step(.90,t2)*k*kx;b=mix(b,b*vec3(1.16,1.05,.88),step(t2,.14)*vr*k);b.gb+=max(b.r*vec2(.46,.32)-b.gb,0.)*.80;b*=1.+vec3(.24,0.,-.26)*(gB.a-.5);float far=1.-k,ce=0.;if(far>.02){vec2 wg=fw/vec2(Lg,h);float l=max(log2(max(wg.x,wg.y)*2.6),0.),i=floor(l);ce=mix(lumps(g,wg,exp2(i)),lumps(g,wg,exp2(i+1.)),l-i);}float dirt=(mix(.36,.20,far)*(gA.r-.5)+mix(.26,.14,far)*(gB.r-.5))*(.20+1.05*vr)*(.5+.7*own)+mix(.40*gr,1.45*ce,far)*(.45+.65*vr)-far*(.12+.30*vr)*smoothstep(.13,.32,ce);b*=1.10*max(1.+dirt,.25)*(1.-mix(.08,.20,far)*own*smoothstep(.52,.94,gS.b)-.15*shel-.34*splash)*(1.-.66*soot*(.45+1.1*gB.r));b=mix(b,vec3(.40,.37,.33)*(.7+.6*gB.r),.42*vr*smoothstep(.60,.86,gA.a)*gS.b*smoothstep(.04,.5,fb.r+fb.g));",
    "  vec3 mo=mix(al*.46+.012,vec3(.40,.375,.335),mb)*(.55+.9*gB.r)*(1.-.25*shel)*(1.-.5*soot);float j=1.-joints(g,fw/vec2(Lg,h),vec2(.044)/vec2(Lg,h));",
    "  al=mix(mix(mo,b,.76),mix(mo,b,j),k);n=normalize(n+(Bn*((1.-smoothstep(.0,.16,f.y))*-.35+(smoothstep(.84,1.,f.y))*.35)*keep(h*.4,fw.y)+Tn*((t-.5)*.10)+Bn*((t2-.5)*.10))*k);ro=.88;}",
    " else if(id==2){float h=vQ.y/40.,lg=vQ.z/40.*h,rl=vQ.w/255.;float r=floor(p.y/h);vec2 g=vec2(p.x/lg+.5*mod(r,2.)+.21*h11(r+2.),p.y/h),bi=floor(g),f=fract(g);float t=h21(bi+5.),k=keep(h*.5,fm),j=1.-joints(g,fw/vec2(lg,h),vec2(.055)/vec2(lg,h));al*=1.+(t-.5)*(.21+.22*rl)*k;al=mix(al,al*vec3(1.07,.99,.86),k*step(.72,fract(t*7.3)));al*=max(1.+((mix(.36,.15,1.-k)*(gA.r-.5)+mix(.24,.10,1.-k)*(gB.r-.5))*(.5+.7*own)+mix(.62,.26,1.-k)*gr)*(.62+.38*rl),.3)*(1.-mix(.07,.17,1.-k)*own*smoothstep(.52,.94,gS.b)-.15*shel-.30*splash)*(1.-.64*soot*(.45+1.1*gB.r));al*=mix(.97,mix(.62,1.,j),k);",
    "  if(rl>.15){vec2 gr=vec2(vn(p*2.6+vec2(.2,0.)+t*9.)-vn(p*2.6-vec2(.2,0.)+t*9.),vn(p*2.6+vec2(0.,.2)+t*9.)-vn(p*2.6-vec2(0.,.2)+t*9.));n=normalize(n-(Tn*gr.x+Bn*gr.y)*rl*2.2*k);}ro=.90;}",
    " else if(id==3){float h=vQ.y/100.,x=vQ.z>127.?p.x:p.y,y=vQ.z>127.?p.y:p.x,r=floor(x/h),f=fract(x/h),wr=vQ.w/255.,k=keep(h,vQ.z>127.?fw.x:fw.y);float t=h11(r+2.3+floor(y/9.+h11(r)*3.)*17.);al*=1.+(t-.5)*(.05+.40*wr*wr)*k;al*=1.-wr*wr*.62*smoothstep(.45,.80,vn(vec2(y*.9,x*7.))+.25*vn(vec2(y*6.,x*30.))-.05)*k;al*=1.-(.05+.16*wr)*fbm(vec2(y*.28,x*.5)+3.);float up=step(127.,vQ.z),sh=1.-lin(x/h+.05*(1.-up),mix(fw.y,fw.x,up)/h,.10);al*=mix(.945,mix(.45,1.,sh),k);n=normalize(n+(vQ.z>127.?Tn*0.:Bn*-.18)*k);ro=.72;}",
    " else if(id==4){float h=vQ.y/100.,vr=vQ.z/255.;float r=floor(p.y/h);vec2 g=vec2(p.x/(h*1.7)+h11(r)*7.,p.y/h),bi=floor(g),f=fract(g);float t=h21(bi+1.7),k=keep(h,fm);al*=1.+vr*(t-.5)*1.0*k;al*=mix(.91,mix(.42,1.,1.-joints(g-vec2(0.,.05),fw/vec2(h*1.7,h),vec2(.05,.10))),k);al*=1.-.30*fbm(p*.4);ro=.93;}",
    " else if(id==5){float rb=vQ.y/40.,x=vQ.w>127.?p.y:p.x,wx=vQ.w>127.?fw.y:fw.x;ro=vQ.z/255.;f0=.30;metal=.55;if(rb>.02){float f=abs(fract(x/rb)-.5)*2.,k=keep(rb,wx);al*=mix(.86,.62+.42*smoothstep(.0,.45,f),k);n=normalize(n+(vQ.w>127.?Bn:Tn)*(fract(x/rb)-.5)*1.1*k*smoothstep(1.,.6,f));}}",
    " else if(id==6||id==7){vec3 d=-v;vec3 rd=vec3(dot(d,Tn),d.y,max(-dot(d,n),.02));vec2 at=vec2(dot(vP.xz+vec2(0.,uZ),Tn.xz)/vI.y,hm);float w=vC.x*(id==6?64.:128.),h=vC.y*(id==6?64.:32.),ss=id==6&&h>3.4&&h>w*1.15?step(h*.5,p.y):2.,sd=vQ.y*1.3+vI.x*61.+ss*3.7;if(ss<1.5)h*=.5;gPh=dot(at-p,vec2(1.163,1.87));",
    "  vec3 c=id==6?upstairs(p,rd,vC,vQ,fw,at,uAmb*.45*(.2+.8*gs)+Sl+L):inside(p,rd,vC,vQ,fw);float nv=max(dot(n,v),0.),F=.05+.95*pow(1.-nv,4.),on=smoothstep(.03,.16,dot(c,vec3(.33)));vec2 qs=vec2(p.x,ss<1.5?p.y-ss*h:p.y);vec3 m=mirror(reflect(-v,n),n,Tn,qs,vec2(w,h),ss,abs(vP.y),sd,id==6?1.:.35);",
    "  float ed=smoothstep(.12,.62,min(min(p.x,w-p.x),min(qs.y,h-qs.y)));c=c*vI.z*(1.-F)*mix(.80,1.,ed)+m*(1.+4.*pow(1.-nv,3.))*(id==7?.55:1.-.62*on)*(.35+.65*gs)*mix(.62,1.,ed)+vL*.004;o=vec4(fog(c,vP),clamp(length(vP-uCam)/300.,.004,1.));return;}",
    // light: lamps, and neon, which is a thin white-hot thread in a colored glow. Where a tube is no wider than a pixel or two it is drawn dimmer, or small letters would run together into white blocks
    " else if(id==8){float nv=max(dot(ng,v),0.),on=vQ.y>.5?step(.42,fract(uT*vQ.y*.04+vI.x*7.+floor(p.x*.5)*.33)):1.,ne=smoothstep(.62,.85,1.-min(al.r,min(al.g,al.b))/max(max(al.r,max(al.g,al.b)),.01)),tk=mix(1.,smoothstep(1.2,4.5,.10*vI.y/max(min(length(dFdx(vP)),length(dFdy(vP))),1e-5)),ne),big=smoothstep(6.2,6.9,pw)*ne;",
    "  vec3 c=mix(al,vec3(1.,.80,.64),mix(.62,mix(.42,.72,max(tk,big)),ne)*nv*nv)*mix(mix(min(pw,2.3),pw,tk),3.4,big)*(.35+.85*nv)*on*vI.z+al*.05;o=vec4(fog(c,vP),clamp(length(vP-uCam)/300.,.004,1.));return;}",
    " else if(id==9){float w=vn(p*vec2(1.1,.5)+3.),sm=abs(fract(p.x/3.3+.02)-.5)*3.3,ks=keep(.5,fw.x);al*=.86+.26*w-.18*fbm(p*.5);al*=1.-.30*smoothstep(.05+fw.x,.015,sm)*ks;n=normalize(n+Tn*(sin(p.x/3.3*6.2832)*.07+(vn(p*vec2(2.6,.7))-.5)*.10)+Bn*(vn(p*vec2(.9,2.2)+5.)-.5)*.08);float th=vQ.y/255.;L=mix(L,max(L,vec3(dot(L,vec3(.33)))),.3);em=al*uAmb*th*.5;ro=.80;f0=.03;}",
    " else if(id==10||id==11){vec4 t=texture(uSheet,vT);if(id==11){if(t.a<.02)discard;al2=t.a;al=t.rgb/max(t.a,.01);}else al=t.rgb;float on=vQ.y>.5?step(.42,fract(uT*vQ.y*.04+vI.x*7.)):1.;em=al*pw*on*vI.z;if(id==11&&pw>1.5)em*=mix(.14,1.,smoothstep(.38,.94,t.a));ro=.5;f0=.04;if(pw>0.)al*=.35;}",
    " else if(id==12){vec2 lu=vT;float tl=floor(vQ.w+.5);vec2 lc=(vec2(mod(tl,2.),floor(tl/2.))+clamp(lu,.004,.996))*.5;float lod=log2(max(max(length(dFdx(lu)),length(dFdy(lu)))*512.,1.));vec4 t=texture(uLeaf,lc);float lq=exp2(floor(clamp(9.-lod,0.,9.))),lt=mix(.5,.10+.80*h21(floor(lu*lq)+floor(vI.x*97.)),smoothstep(1.2,3.,lod));if(t.a*(1.+clamp(lod,0.,2.)*.34)<lt)discard;float vr=vQ.z/255.;al*=.45+1.1*t.r;al*=1.+vr*(t.b-.5)*1.1;al*=mix(vec3(1.),vec3(.80+.45*h11(vI.x*3.1),.82+.30*h11(vI.x*5.7),.85+.3*h11(vI.x*7.9)),.7);",
    "  n=normalize(n+Tn*(t.g-.5)*1.3+Bn*(t.b-.5)*.9);L=vL*.72+al*vL*.55;ro=.62;float bk=max(dot(-n,uSunD),0.);em=al*uSunC*bk*.55*vS;}",
    " else if(id==13){int kd=int(vQ.y/40.+.5);float sz=vQ.z/40.;if(kd==0){vec2 g=p/sz,f=fract(g);float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y))*sz;al*=(.88+.24*h21(floor(g)))*(1.-.22*fbm(p*.6));al*=mix(.55,1.,smoothstep(.03,.07+fm,e))*.10+.90;al*=1.-.30*smoothstep(.62,.80,vn(p*1.9))*.5;}else if(kd==1){float r=floor(p.y/.33);vec2 g=vec2(p.x/.67+.5*mod(r,2.),p.y/.33),f=fract(g);float k=keep(.33,fm);al*=1.+(h21(floor(g))-.5)*.55*k;al*=mix(.90,mix(.5,1.,smoothstep(.0,.10,min(min(f.x,1.-f.x)*2.,min(f.y,1.-f.y)))),k);}else if(kd==2){al*=.75+.55*vn(p*9.)*keep(.2,fm)+.25*fbm(p*.35);}else{vec2 g=p/.5;float k=keep(.5,fm);al*=1.+(h21(floor(g))-.5)*.7*k;}ro=.90;}",
    " else if(id==14){float b=vn(p*vec2(9.,9.))*.6+vn(p*23.)*.4;al*=.62+.75*mix(.5,b,keep(.3,fm))+.35*(fbm(p*.13)-.5);float lf=vQ.y/255.;if(lf>0.){vec2 g=p*1.6,gi=floor(g);float h=h21(gi);vec2 c=fract(g)-.5-(vec2(h21(gi+3.),h21(gi+5.))-.5)*.6;float d=smoothstep(.26+fm,.16,length(c*vec2(1.,1.6)));al=mix(al,mix(vec3(.30,.12,.03),vec3(.42,.26,.05),h21(gi+9.)),d*step(1.-lf,h));}ro=.95;}",
    " else if(id==15){ro=vQ.y/255.;float pt=vQ.z/255.;float g=smoothstep(.35,.75,fbm(p*1.7)+pt*.55-.25)*pt;al=mix(al,vec3(.16,.30,.24),g);metal=mix(1.,.15,g);ro=mix(ro,.85,g);f0=.05;}",
    " else if(id==16){n=normalize(n+vec3(vn(p*1.7+uT*.9)-.5,0.,vn(p.yx*1.7-uT*.8)-.5)*.22);ro=.06;f0=.03;}",
    " else if(id==17){vec3 rd=vec3(dot(-v,Tn),-v.y,max(dot(v,n),.02));float fr;vec3 c=tower(p,rd,vQ,al,fw,fr);float nv=max(dot(n,v),0.),F=.05+.95*pow(1.-nv,5.);vec2 bs=vec2(vQ.y/20.,vQ.z/16.),pi=floor(p/bs);vec3 m=mirror(reflect(-v,n),n,Tn,p-pi*bs,bs,2.,abs(vP.y),h21(pi)*37.+vI.x*61.,.40);c=c*vI.z*.62*(1.-F)+m*(1.+4.*pow(1.-nv,3.))+al*.05*(vL+uAmb*vS+Sl);vec3 mu=al*(vL+uAmb*vS+Sl+uSunC*max(dot(n,uSunD),0.)*.8);c=mix(c,mu,fr*keep(1.4,fm)+fr*.0);o=vec4(fog(c,vP),clamp(length(vP-uCam)/300.,.004,1.));return;}",
    // car paint, and the road dirt low on the doors
    " else if(id==18){if(vQ.y>.5)al=dye(6,vI.x+3.);al=mix(al*.55,vec3(.10,.09,.08),.45*smoothstep(1.5,.7,hm)*step(ng.y,.3));ro=.16;f0=.05;}",
    " else if(id==19){int k=int(vQ.y+.5);al=dye(k,vI.x+float(k)*1.7)*(.80+.40*vC.r);ro=k==3?.55:.88;f0=.03;if(k==0||k==1||k==4){float fo=vn(p*vec2(2.1,5.2)+vI.x*7.);n=normalize(n+(Bn*(fo-.5)*.55+Tn*(vn(p*vec2(5.,1.6)+vI.x)-.5)*.45)*keep(.35,fm));al*=.86+.28*fo;if(k==0||k==4){float z=abs(p.x);al*=k==4?1.-.5*smoothstep(.03+fw.x,.01,z)*keep(.3,fw.x):1.;}}else if(k==2){L=mix(L,L*vec3(1.10,.97,.90),.6);}}",
    // boards, shingles and sheet metal weather like the walls do
    " if(id>2&&id<6)al*=(id==5?1.:max(1.+.22*(gA.r-.5)+.12*(gB.r-.5)+.34*gr,.3)*(1.-.07*smoothstep(.58,.94,gS.b)))*(1.-.14*shel-.22*splash)*(1.-.5*soot*(.5+gB.r));",
    // snow lies on whatever faces up; rain darkens and shines
    " float up=smoothstep(.45,.85,ng.y);if(uSnow>.01&&id!=16){float sn=up*uSnow*smoothstep(.10,.55,vS+.25*vn(vP.xz*2.+vP.y));if(bld)sn=uSnow*max(up*smoothstep(.02,.12,vS)*(id==9?smoothstep(.30,.55,vn(p*vec2(.35,.8)+vI.x)+.25*gs):1.),id==9?0.:smoothstep(.22,.55,fb.b+.25*(gB.r-.5)));al=mix(al,vec3(.62,.68,.78),sn);n=normalize(mix(n,ng,sn));ro=mix(ro,.9,sn);metal*=1.-sn;em*=1.-sn*.9;}",
    " float wt=uRain*(.35+.65*up)*vS;if(bld)wt=uRain*clamp((1.-.95*fb.g*(1.-up))*(.42+.50*smoothstep(8.,34.,hm)+.55*(gS.b-.4)+.4*(gA.r-.5)+.5*fb.r),0.,1.);al*=1.-(bld?.52:.30)*wt*step(.5,ro);ro=mix(ro,.22,wt*.75);",
    " vec3 E=L+mix(uGrd,uAmb,n.y*.5+.5)*(.18+.82*gs)+uSunC*max(dot(n,uSunD),0.)*smoothstep(.10,.45,gs)+uKeyC*uSpill*.055*max(dot(n,normalize(vec3(.62,.62,-.30))),0.)*(.35+.65*gs);",
    " if(vP.x>-42.&&vP.x<0.)E+=uKeyC*uSpill*(id==19?.60:.36)*pow(smoothstep(-42.,-34.,vP.x),1.6)*pow(max(dot(n,normalize(vec3(.86,.42,-.30))),0.),1.15)*(.30+.70*gs);",      // the lights over the field reach whoever is at the fence, from the front; they die within a few yards
    " {vec3 q=uPt.xyz-vP;float r2=dot(q,q);E+=uPtC*uPt.w*(.35+.65*max(dot(n,q*inversesqrt(r2+.01)),0.))/(1.+r2*.020);}",
    // the fronts of buildings: the lit street from below, and up high less of everything else, for the sky up there is dimmer than the one the ground gets
    " if(bld){ro=max(ro,.95*up*(1.-uRain));E+=Sl*(1.-.80*dot(al,vec3(.33)))-hi*nt*.44*(mix(uGrd,uAmb,n.y*.5+.5)*(.18+.82*gs)*vec3(.38,.33,.22)+uSunC*max(dot(n,uSunD),0.)*smoothstep(.10,.45,gs)*.5+uKeyC*uSpill*.055*max(dot(n,normalize(vec3(.62,.62,-.30))),0.)*(.35+.65*gs)*.6);E=E*(1.-1.9*fa.a*fa.a)+fl;L+=fl;if(id==9)em+=fl*max(mix(.03,.26,tube)-al,vec3(0.))*(1.-.8*uSnow);}",
    // lacquer: a hard mirror over the paint, which keeps little light of its own
    " if(id==18&&uSnow<.5){float nv=max(dot(n,v),0.),F=.045+.955*pow(1.-nv,5.);vec3 m=min(gloss(n,v,turn),vec3(1.6))*(.4+.6*gs);o=vec4(fog(al*E*mix(.50,1.1,smoothstep(-.42,.62,n.y))*(1.-F)+min(m*F*1.25+gHi*(.25+.75*gs),vec3(1.2)),vP),clamp(length(vP-uCam)/300.,.004,1.));return;}",
    " float nv=max(dot(n,v),0.);vec3 F0=mix(vec3(f0),al,metal),F=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.);vec3 c=al*(1.-metal)*E+em;c+=(env(reflect(-v,n),ro)*(.25+.75*gs)+L*(.30+.7*metal))*F;",
    " if(glz>0.)c+=(mix(vec3(dot(uMid,vec3(.25,.60,.15))),uMid,.44)*vec3(.305,.470,.450)+.0046*uSpill)*glz*(.35+.65*gs)*(1.+4.*pow(1.-nv,3.));",
    " c=fog(c,vP);o=vec4(c*al2,id==11?al2:clamp(length(vP-uCam)/300.,.004,1.));}"
  ].join("\n").replace("col_:;", "");

  // Somebody's clothes, skin and hair, from near by (what line 19 above draws, only better). Cloth lies in creases, thin and dark, that run across a sleeve and wander; what is round between them catches the light; in white cloth they are paler. Every eighth or so wears a big check. Skin goes dark in the
  // hollows of the eyes, under the nose and the chin (the model says where), hair in strands. Wool and fleece are a little paler where you look along them. Snow on somebody alive is only a broken dusting on his hat
  // and the tops of his shoulders: it melts on skin and falls off sleeves. (The line for snow then leaves him alone.) Many of his triangles are smaller than a
  // pixel, and what is worked out just outside of one can be anything: so light and shade are kept within bounds, or a black dot would flash up here and there.
  FRAG = FRAG.replace(/ else if\(id==19\)\{.*/, [
    " else if(id==19){int k=int(vQ.y+.5);float sd=vI.x+float(k)*1.7,nv=clamp(dot(n,v),0.,1.),cr=clamp(vC.r,0.,1.);L=clamp(L,vec3(0.),vec3(9.));gs=clamp(gs,0.,1.);al=dye(k,sd);ro=k==3?.55:.88;f0=.03;if(k==0||k==1||k==4){float kf=keep(.42,fm)*(1.-.68*smoothstep(.03,.30,al.g));if(k==0&&h11(sd*53.1+2.7)>.88){vec2 g=smoothstep(.20,.30,abs(fract(p/.62)-.5));al*=mix(.62,.16+.52*(g.x+g.y),keep(.62,fm));}",
    "  if(kf>.01){vec2 q=p+.20*vec2(vn(p*1.9+sd*7.),vn(p*1.9+sd*7.+5.)),w1=k==1?vec2(2.3,2.0):vec2(1.3,3.1);float a=abs(2.*vn(q*w1+sd*3.)-1.),b=abs(2.*vn(q*w1*2.1+sd*5.)-1.),fo=.68*smoothstep(.0,.50,a)+.32*smoothstep(.0,.60,b);al*=mix(1.,.50+.61*fo,kf*(k==4?.5:k==1?.8:1.));",
    "   vec3 px=dFdx(vP),py=dFdy(vP),r1=cross(py,n),r2=cross(n,px);float dt=dot(px,r1),hx=dFdx(fo),hy=dFdy(fo);vec3 gr=(hx*r1+hy*r2)*.052*kf*(k==4?.4:1.);gr/=1.+1.5*length(gr)/max(abs(dt),1e-12);n=normalize(abs(dt)*n-sign(dt)*gr+n*1e-9);if(dot(n,v)<.05)n=normalize(n+v*(.05-dot(n,v)));}al*=(.80+.40*cr)*(1.+.55*pow(1.-nv,3.));}",
    "  else if(k==2){al*=mix(.40,1.17,cr);al*=mix(vec3(1.),vec3(1.06,.93,.90),.6);L=mix(L,L*vec3(1.10,.97,.90),.6);}else if(k==3)al*=(.80+.40*cr)*mix(1.,.55+.9*vn(p*vec2(15.,1.7)+sd),keep(.08,fm));else al*=.80+.40*cr;n*=.9999;}",
    " if(id==19||id==0&&vI.w>1.5){float sn=uSnow*smoothstep(.72,.96,ng.y)*smoothstep(1.90,2.10,vP.y)*smoothstep(.16,.07,fm)*(vQ.x>18.5&&vQ.y>1.5&&vQ.y<2.5?0.:1.)*smoothstep(.25,.85,vn(vP.xz*31.+vI.x)*.6+.4*vn(vP.xz*9.))*.62;al=mix(al,vec3(.50,.53,.59),sn);ng=vec3(1.,0.,0.);}"
  ].join("\n"));

  // The light on the pavement. Every building's own patch is added into one long map of the street, so neighbors' signs run
  // together; the ground, and everybody and everything standing on it, is lit from that map.
  // Its alpha adds up how much of the sky is shut out there, by the fronts, the awnings and the cars; past 1 it shuts out the lamps as well. i0.y: 1 makes the patch red, for tail lamps. i1.w: 1 makes its shade twice as deep.
  var POOL_V = [
    "layout(location=0) in vec2 aP;layout(location=1) in vec4 i0;layout(location=2) in vec4 i1;layout(location=3) in vec4 i2;layout(location=4) in vec4 i3;uniform vec4 uStrM;out vec2 vT;flat out vec4 vC;",
    "void main(){float u=mix(i2.x,i2.y,aP.x),q=mix(i2.z,i2.w,aP.y);vec2 w=vec2(i0.z+i0.w*(q*i1.y+u*i1.x),i0.x+i0.w*(q*i1.x-u*i1.y));vT=mix(i3.xy,i3.zw,aP);vC=vec4(i1.z*mix(vec3(1.),vec3(1.,.05,.03),i0.y),1.+i1.w);gl_Position=vec4((w-uStrM.xy)*uStrM.zw*2.-1.,0.,1.);}"
  ].join("\n");
  var POOL_F = "in vec2 vT;flat in vec4 vC;uniform sampler2D uPools;out vec4 o;void main(){vec4 l=texture(uPools,vT);o=vec4(l.rgb*l.rgb*" + MAX + ".*vC.rgb,(1.-l.a)*vC.a);}";

  // Worn asphalt and a wet street do not mirror like glass: a light in them is drawn out into a long streak up and down the picture. So the upside-down picture of
  // the street is kept in a few small copies, each drawn out further than the one before, and the pavement has only to look once.
  // SOFT makes the first small copy, with the bright things made brighter; SPOT adds the lamps, which are too small to show in it; SMEAR draws one copy out into the next.
  var FLAT_V = "void main(){gl_Position=vec4(vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.,0.,1.);}";
  var SOFT_F = "uniform sampler2D uFrom;uniform vec2 uInv;uniform vec2 uFine;uniform float uLift;out vec4 o;void main(){vec4 s=vec4(0.);for(int i=0;i<4;i++){vec4 c=texture(uFrom,gl_FragCoord.xy*uInv+(vec2(float(i&1),float(i>>1))-.5)*uFine);float l=max(c.r,max(c.g,c.b));s+=vec4(min(c.rgb,vec3(8.))*min(1.+uLift*max(l-1.1,0.),30.),clamp(c.a*250.,0.,1.));}o=s*.25;}";
  var SPOT_V = [
    "layout(location=0) in vec2 aP;layout(location=1) in vec4 i0;layout(location=2) in vec4 i1;uniform mat4 uVP;uniform vec3 uCam;uniform vec2 uInv;out vec2 vT;flat out vec3 vC;flat out vec4 vA;flat out float vD;",
    "void main(){vec4 p=uVP*vec4(i0.x,-i0.y,i0.z,1.);float w=max(p.w,.01);vec2 n=p.xy/w,s=i0.w/w*vec2(length(vec3(uVP[0][0],uVP[1][0],uVP[2][0])),length(vec3(uVP[0][1],uVP[1][1],uVP[2][1]))),t=max(s,uInv*3.);",
    " vA=vec4(n,max(t.x,.16*uInv.x/uInv.y),t.y);vD=distance(i0.xyz,uCam);vC=i1.rgb*(s.x*s.y)/(t.x*t.y)*step(1.,p.w);vT=aP*2.-1.;gl_Position=vec4(n+vT*t,0.,1.);}"
  ].join("\n");
  var SPOT_F = "uniform sampler2D uFrom;in vec2 vT;flat in vec3 vC;flat in vec4 vA;flat in float vD;out vec4 o;void main(){float r=max(1.-dot(vT,vT),0.),a=0.;for(int i=0;i<16;i++){float q=textureLod(uFrom,(vA.xy+vec2((float(i&7)-3.5)/3.5,float(i>>3)-.5)*vA.zw)*.5+.5,0.).a*300.;a+=q>0.&&q<vD-1.6?0.:.0625;}o=vec4(vC*r*r*3.*a,0.);}";
  // uTap: how far off to look, and how much it counts. Looking up the picture is looking past the foot of the fronts, where only what stands there counts.
  var SMEAR_F = "uniform sampler2D uFrom;uniform vec2 uInv;uniform vec3 uTap[24];uniform int uN;uniform float uGain;out vec4 o;void main(){vec4 s=vec4(0.);float n=1e-4;vec2 u=gl_FragCoord.xy*uInv;for(int i=0;i<uN;i++){vec3 t=uTap[i];vec2 q=u+t.xy;vec4 c=texture(uFrom,q);c.rgb*=1.+uGain*max(max(c.r,max(c.g,c.b))-.25,0.);float k=t.z*step(0.,q.y)*step(abs(q.x-.5),.5);s+=c*k;n+=k*(t.y>0.?c.a:1.);}o=s/n;}";

  // the ground out here. vK: 0 street, 1 sidewalk, 2 lawn, 3 brick paving, 4 whatever is behind the buildings, 5 water, 6 curb, 7 gravel path, 8 plain asphalt
  var EARTH_V = "layout(location=0) in vec3 aP;layout(location=1) in vec3 aK;uniform mat4 uVP;uniform float uZ,uOff,uSnow;out vec3 vP;out vec2 vW;flat out vec2 vK;void main(){vP=aP+vec3(0.,uSnow*.09*step(10.5,aK.x)*step(.05,aP.y),uOff);vW=vec2(vP.x,vP.z+uZ);vK=aK.xy;gl_Position=uVP*vec4(vP,1.);}";
  var EARTH_F = [
    "in vec3 vP;in vec2 vW;flat in vec2 vK;out vec4 o;uniform mat4 uVP;uniform sampler2D uStreet,uMirror,uGrass,uWetM,uDryM,uRivM;uniform vec4 uStrM;uniform vec2 uPx;uniform float uMir,uDeep,uRoad0,uRoad1;",
    "vec4 pool(vec2 w){vec2 u=(vec2(w.y,w.x)-uStrM.xy)*uStrM.zw;return mix(texture(uStreet,u),vec4(.030,.022,.013,.12),smoothstep(.90,.995,u.x));}",
    // fallen leaves: n to a yard, each turned its own way; how: how many of the places are taken. rgb: color, a: how much of the ground it hides
    "vec4 leaves(vec2 w,float n,float how,float px){if(uSnow>.6||px>.32)return vec4(0.);vec2 g=w*n,i=floor(g);float h=h21(i),a=h21(i+3.)*6.28,s=mix(.16,.34,h21(i+5.));vec2 q=fract(g)-.5-(vec2(h21(i+7.),h21(i+11.))-.5)*.5;q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;float d=smoothstep(s+px*n*.6,s*.6-px*n*.2,length(q*vec2(1.,1.7)))*step(h,how),t=h21(i+9.);return vec4(t<.3?vec3(.21,.085,.024):t<.6?vec3(.29,.165,.040):t<.85?vec3(.125,.062,.028):vec3(.34,.24,.075),d);}",
    "void main(){int k=int(vK.x+.5);vec2 w=vW,f=w*3.,fw=fwidth(f);float fm=max(fw.x,fw.y),px=fm/3.;vec3 al=vec3(.06),n=vec3(0.,1.,0.),v=normalize(uCam-vP);float wet=uRain,gl=.3,tk=0.,edge=99.,lo=0.;",
    " if(k==0||k==8){float g=vn(f*7.)*keep(.3,fm),b=vn(w*vec2(.55,.055)+3.)*.6+vn(w*vec2(1.7,.19)+9.)*.4,b2=fbm(w*.5+9.);al=vec3(.128,.119,.108)*(.74+.26*g+.36*(b-.5)+.42*(b2-.5));gl=1.;",
    // where the street was dug up: squares of newer, darker asphalt with a sealed edge, and older pale ones
    "  vec2 pc=w*vec2(.23,.081)+3.,pe=(.5-abs(fract(pc)-.5))/vec2(.23,.081);float ph=h21(floor(pc)),pd0=min(pe.x,pe.y)-.35-1.1*h21(floor(pc)+7.),pin=smoothstep(-px,px,pd0)*step(.74,ph);al*=1.+pin*(ph>.90?.26:-.36);al*=1.-.5*step(.74,ph)*smoothstep(.16+px,.05,abs(pd0))*clamp(.2/px,0.,1.);",
    "  if(k==0){float W=(uRoad1-uRoad0)*3.,lc=(w.x-uRoad0)*3.,wd=(vn(vec2(w.y*.045,3.))-.5)*1.3,lt=lc+wd;edge=min(lc,W-lc);vec3 mc=vec3(.50,.50,.48);",
    // four paths worn pale and smooth by the wheels, and the dark drip of oil down the middle of each lane
    "   vec4 q=abs(lt-vec4(9.7,16.4,19.8,26.4));tk=smoothstep(1.75,.45,min(min(q.x,q.y),min(q.z,q.w)));float oil=smoothstep(1.7,.2,min(abs(lt-13.),abs(lt-23.1)))*(.45+.55*vn(vec2(w.y*.19,5.)));al*=1.+.34*tk*(.55+.9*b)-.40*oil*(1.-.5*pin);gl*=1.+.5*tk;",
    // joints across it, and one long crack beside the middle, run over with tar
    "   float js=w.y/14.,jw=h21(vec2(floor(js),5.)),jd=abs(fract(js)-.5)*14.+(vn(vec2(lc*.30,floor(js)*7.))-.5)*.55,tar=smoothstep(.085+fw.y*.33,.03,abs(jd-.4))*clamp(.10/(fw.y*.33),0.,1.)*step(jw,.72);float ld=abs(lc-16.7-(vn(vec2(w.y*.31,1.))-.5)*1.9-(vn(vec2(w.y*1.3,2.))-.5)*.6);tar=max(tar,smoothstep(.26+fw.x,.10,ld)*clamp(.3/fw.x,0.,1.)*step(.34,vn(vec2(w.y*.05,8.))));al=mix(al,vec3(.030,.029,.029),tar*.72);",
    "   float wr=.55+.45*vn(f*2.3),c=W*.64,mk=smoothstep(.17+fw.x,.17,abs(lc-c-.42))+smoothstep(.17+fw.x,.17,abs(lc-c+.42));mc=mk>0.?vec3(.55,.36,.045):mc;float pk=8.,st=smoothstep(.17+fw.y,.13,abs(fract(f.y/22.)-.5)*22.)*step(lc,pk)+smoothstep(.17+fw.x,.13,abs(lc-pk))*step(abs(fract(f.y/22.)-.5)*22.,2.2);if(st>mk){mk=st;mc=vec3(.50,.50,.48);}al=mix(al,mc*wr,clamp(mk,0.,1.)*.62);",
    // the gutters: a pan of concrete on the town side, and on both sides grit and leaves washed up against the curb
    "   al=mix(al,vec3(.17,.163,.150)*(.8+.3*g),smoothstep(1.6,1.4,lc));float gr=smoothstep(2.6,.3,edge+1.5*(b2-.5)*2.);al*=1.-.55*gr;vec4 lf=leaves(w,3.1,gr*.75*keep(.9,px*3.)+.02,px);al=mix(al,lf.rgb*.8,lf.a);al=mix(al,vec3(.105,.060,.028),gr*.40*(1.-keep(.9,px*3.)));",
    "   vec2 mh=vec2(lc-W*.42,(fract(f.y/140.)-.5)*140.);float md=length(mh);al=mix(al,vec3(.045,.043,.042)*(.6+.8*step(.5,fract(mh.x*2.))*keep(.5,fm)),smoothstep(1.15,1.05,md));lo=.20*smoothstep(3.6,.8,edge)+.07*tk;}}",
    " else if(k==1){vec2 g=f/vec2(5.,5.),q=fract(g);float e=min(min(q.x,1.-q.x),min(q.y,1.-q.y))*5.,b2=fbm(w*.8);al=vec3(.205,.190,.168)*(.84+.26*h21(floor(g)))*(1.-.46*(b2-.35));al*=mix(.93,mix(.50,1.,smoothstep(.03,.09+fm*.6,e)),keep(2.4,fm));al*=1.-.34*smoothstep(.62,.80,vn(f*.7))*keep(.6,fm);float bd=vK.y;if(bd>0.&&w.x>bd){vec2 b=vec2(f.x/.67+.5*mod(floor(f.y/.33),2.),f.y/.33);al=vec3(.20,.085,.055)*(.75+.5*h21(floor(b))*keep(.33,fm));}",
    "  edge=(uRoad0-w.x)*3.;vec4 lf=leaves(w,2.7,.05+.40*smoothstep(3.4,.4,edge+4.*(b2-.5)),px);al=mix(al,lf.rgb,lf.a*keep(.9,px*3.));gl=.42;lo=-.03;}",
    " else if(k==2){vec3 g1=texture(uGrass,vec2(w.y,-w.x)*.42).rgb,g2=texture(uGrass,vec2(w.y,-w.x)*.071+.37).rgb;float b=fbm(w*.085+7.),cl=vn(w*.62+3.)*.6+vn(w*1.5)*.4;al=mix(vec3(.026,.046,.012),vec3(.078,.110,.031),g1.r*.75+.25*g1.b)*(.62+.75*g2.g)*(.40+.60*b+.75*cl);al=mix(al,vec3(.105,.104,.036)*(.6+.8*g1.r),smoothstep(.52,.76,fbm(w*.21+vK.y*7.))*.38);",
    "  vec2 pw=fw/3.;float kx=keep(1.5,pw.x),ky=keep(.42,pw.y),k2=keep(3.2,pw.x)*keep(.95,pw.y),t1=vn(w*vec2(.66,2.4)+5.),t2=vn(w*vec2(.31,1.05)+1.);al*=1.+(t1-.5)*.85*kx*ky+(t2-.5)*.75*k2;",
    "  if(vK.y>0.&&uSnow<.6){float dr=smoothstep(.30,.62,fbm(w*.085+4.)+.34*(cl-.5))*min(.25+vK.y*1.3,1.),fr=keep(.42,px*2.),br=mix(.5,smoothstep(.34,.62,t1),kx*ky)*.55+mix(.5,smoothstep(.36,.60,t2),k2)*.45;vec3 lc=mix(vec3(.150,.070,.022),vec3(.235,.150,.042),vn(w*.7+2.))*(.62+.76*mix(.5,vn(w*vec2(.9,3.3)+8.),kx*ky));al=mix(al,lc,clamp(dr*(.10+1.05*br),0.,.92));vec4 a=leaves(w,2.6,dr*.5+.03,px);al=mix(al,a.rgb*.8,a.a*.9*fr);}gl=.03;wet*=.35;}",
    " else if(k==3){float r=floor(f.y/.34);vec2 g=vec2(f.x/.68+.5*mod(r,2.),f.y/.34),q=fract(g);float kp=keep(.34,fm);bool pv=vK.y>.2;al=(pv?mix(vec3(.200,.160,.136),vec3(.158,.128,.114),h21(floor(g)+7.)*kp+.5-.5*kp):vec3(.185,.082,.055))*(1.+(h21(floor(g))-.5)*(pv?.42:.7)*kp)*(1.-.40*(fbm(w*.6)-.3));al*=mix(.9,mix(.5,1.,smoothstep(.0,.1,min(min(q.x,1.-q.x)*2.,min(q.y,1.-q.y)))),kp);vec2 bg=abs(fract(w/(pv?vec2(400.,14.):vec2(4.,6.)))-.5);if(pv)bg=vec2(0.,bg.y>.5-.4/14.?.5:0.);al=mix(al,vec3(.20,.185,.165)*(.85+.2*vn(f)),smoothstep(.455,.462,max(bg.x,bg.y)));vec4 lf=leaves(w,2.7,.07,px);al=mix(al,lf.rgb,lf.a*keep(.9,px*3.));gl=.45;}",
    " else if(k==4){al=mix(vec3(.105,.102,.100),vec3(.060,.074,.030),smoothstep(.45,.55,vn(w*.045)))*(.7+.5*vn(w*.9));gl=.1;}",
    " else if(k==6){al=vec3(.225,.212,.19)*(.8+.3*vn(f*3.));al*=1.-.4*smoothstep(.06,.0,abs(fract(f.y/10.)-.5)*10.)*keep(1.,fm);n=normalize(vec3(1.,.35,0.));gl=.2;}",
    " else if(k==7){al=vec3(.17,.155,.125)*(.7+.6*vn(f*5.)*keep(.3,fm));wet*=.5;gl=.1;}",
    // snow the plough has thrown up along the curb: lumps, clean on top and gray toward the road
    " else if(k==10){n=normalize(cross(dFdx(vP),dFdy(vP)));if(n.y<0.)n=-n;n=normalize(n+vec3(vn(f*1.3)-.5,.35,vn(f*1.3+9.)-.5)*.9);al=mix(vec3(.58,.64,.74),vec3(.17,.155,.135),clamp(vK.y,0.,1.)*(.45+.7*vn(f*.9)))*(.72+.45*vn(f*2.2)*keep(.8,fm));gl=0.;}",
    // long grass and leaves along the foot of the fence, where no mower comes: dark at the root, straw at the tips
    " else if(k==11){float h=clamp(vP.y*3.6,0.,1.),kz=keep(.12,fw.y/3.),t=mix(.5,vn(vec2(w.y*8.3,vP.y*5.+w.x*4.)),kz),b=vn(vec2(w.y*.9,3.)),l=smoothstep(.42,.66,vn(vec2(w.y*.17,6.))*.55+vn(vec2(w.y*1.4,1.))*.45);al=mix(mix(vec3(.040,.074,.016),vec3(.135,.128,.046),clamp(t*.7+b*.5+h*.3-.3,0.,1.)),mix(vec3(.125,.058,.020),vec3(.235,.140,.040),t),l*.8*(1.-.5*h))*(.40+.75*h)*(.7+.6*t);n=normalize(vec3(.62,.75,(t-.5)*.9));gl=0.;wet*=.2;al=mix(al,vec3(.55,.61,.71)*(.75+.35*b),uSnow*(.97-.6*h*smoothstep(.66,.88,t)*smoothstep(.45,.78,b)));}",
    " else if(k==9){float wr=vn(f*2.1)*.6+vn(f*7.)*.4;al=mix(vec3(.075,.070,.064),vec3(.50,.50,.47),smoothstep(.22,.48,wr)*.80);gl=.8;}",
    " vec4 lm=pool(vec2(w.x,vP.z));float op=clamp(1.-lm.a,0.,1.);vec2 sc=gl_FragCoord.xy*uPx;",
    // The river: a dark mirror broken by ripples. Each slope of a ripple shows another height of the far bank, so a lamp there becomes a ragged column; further off
    // the ripples are too small to see one by one, and the drawn-out copy has the column ready made.
    " if(k==5){float d=length(vP-uCam),gu=smoothstep(.30,.72,vn(w*.045+uT*.03)*.6+vn(w*vec2(.12,.16)-uT*.05)*.4);vec2 s=(vec2(vn(w*.55+uT*vec2(.35,.22)),vn(w.yx*.55-uT*vec2(.28,.33)+9.))-.5)*.11+(vec2(vn(w*1.5-uT*vec2(.6,.5)+4.),vn(w.yx*1.5+uT*vec2(.5,.7)))-.5)*.15*keep(.9,px)+(vec2(vn(w*4.1+uT*vec2(.9,.8)),vn(w.yx*4.1-uT*vec2(.8,1.1)+2.))-.5)*.14*keep(.3,px);s*=.35+.95*gu;",
    "  n=normalize(vec3(-s.x,1.,-s.y));vec3 r=reflect(-v,n);r.y=abs(r.y);vec2 vh=normalize((vP-uCam).xz);float ds=dot(s,vh),dt=dot(s,vec2(vh.y,-vh.x)),az=atan(r.x,r.z),hb=.10+.10*vn(vec2(az*9.,1.))+.05*vn(vec2(az*33.,2.));vec2 of=vec2(dt*.16,-ds*.85);",
    "  vec3 sk=mix(vec3(dot(uMid,vec3(.33)))*vec3(.16,.20,.27),mix(uLow*.62,uMid,smoothstep(.06,.30,r.y))*.95,smoothstep(hb-.02,hb+.07,r.y)),m=sk;",
    "  if(uDeep>0.){vec3 q=vP+vec3(-v.x,v.y,-v.z)*min((-180.-vP.x)/min(-v.x,-.02),700.);vec4 e=uVP*vec4(q.x,-q.y,q.z,1.);vec2 at=e.xy/max(e.w,.01)*.5+.5;vec4 a=texture(uMirror,at+of*.8),b=texture(uRivM,at+of*vec2(1.,.4));float ca=clamp(a.a*250.,0.,1.);m=mix(sk,mix(b.rgb+sk*(1.-b.a),min(a.rgb,vec3(4.))+sk*(1.-ca),.45)+b.rgb*.5,uDeep);}",
    "  m=mix(m,mix(uLow*.8,uMid,.35+.3*gu)*1.35,(.46+.42*gu)*smoothstep(0.,.02,r.y+.02));float F=.02+.98*pow(1.-clamp(dot(n,v),0.,1.),5.);vec3 c=vec3(.003,.007,.009)+m*F;o=vec4(mix(c,fog(c,vP),.22),clamp(d/300.,.004,1.));return;}",
    // Snow: bare wet asphalt where the wheels run, gray slush between, and clean lumps along the curbs where the plough has thrown them
    " float sn=0.,sl=0.;if(uSnow>.01&&k<10){float a=fbm(w*.55);vec3 white=vec3(.58,.64,.74)*(.78+.24*vn(f*.9)+.14*vn(f*3.1)*keep(.5,fm));if(k==0||k==8||k==9){float t=smoothstep(.36,.60,(k==0?tk*.78:.40)+.45*vn(k==0?w*vec2(1.3,.13):w*vec2(.13,1.3))-.10),bank=smoothstep(3.6,1.6,edge+3.*(a-.5));sl=(1.-t)*uSnow;vec3 sh=mix(vec3(.13,.118,.103),vec3(.34,.35,.37),smoothstep(.25,.75,vn(w*vec2(1.5,.30)+5.)*.7+.3*vn(f*2.)));al=mix(al*.55,sh,sl*.94);sn=bank*uSnow;wet=max(wet,(1.-sl)*uSnow);}",
    "  else{float dug=k==1?smoothstep(2.2,3.8,edge*.33+2.*(a-.5))*smoothstep(-.9,.4,(vn(w*vec2(1.1,.35)+4.)-.5)*2.):0.;sn=uSnow*smoothstep(.22,.62,a+.35*uSnow+(k==1?.02:.25)-dug*.62);if(k==1){al*=1.-.35*dug*uSnow;gl*=1.+dug;}}al=mix(al,white,clamp(sn,0.,1.)*.95);sl=max(sl,sn);wet*=1.-clamp(sl,0.,1.);gl*=1.-.85*clamp(sl,0.,1.);}",
    // rain: a film over everything and water standing in the low places
    " float pd=wet>.02&&k!=2&&k<10?smoothstep(.55-min(px*.2,.10),.63+min(px*.2,.10),fbm(w*vec2(.42,.23)+2.7)+lo):0.,damp=clamp(wet*(.55+.45*pd),0.,1.);al*=1.-.48*damp;if(wet>.02&&k!=6)n=normalize(n+vec3(vn(f*2.1+uT*uRain*2.)-.5,0.,vn(f.yx*2.3-uT*uRain*2.)-.5)*mix(.10,.015,pd)*keep(.48,fm));",
    " vec3 Lg=lm.rgb*mix(3.7,2.0,uSnow);Lg=mix(vec3(dot(Lg,vec3(.30,.50,.20))),Lg,.78)/(1.+.24*dot(Lg,vec3(.33)))*(1.-smoothstep(.95,1.70,lm.a));vec3 E=Lg*(k==10?.6+.6*max(-n.x,0.):1.)+(k==10?uKeyC*uSpill*.16*max(dot(n,vec3(.67,.67,-.32)),0.):vec3(0.))+mix(vec3(dot(uAmb,vec3(.3,.5,.2))),uAmb,.5)*(.10+.62*op)*(k==2?.62:1.)+uSunC*max(dot(n,uSunD),0.)*op+uKeyC*uSpill*(.05+.30*exp(-max(uRoad1+1.9-w.x,0.)/3.5));{vec3 q=uPt.xyz-vP;float r2=dot(q,q);E+=uPtC*uPt.w*1.1/(1.+r2*.020);}vec3 c=al*E;",
    // what it shines with: dry, a broad soft streak under every sign and lamp; wet, a narrow bright one; in a puddle, the street itself upside down
    " float nv=clamp(dot(n,v),0.,1.),Fd=gl*(.03+.27*pow(1.-nv,4.)),Fw=.02+.98*pow(1.-nv,5.);vec3 r=reflect(-v,n),sk=mix(uLow,uMid,smoothstep(.02,.40,r.y+.10))*.9,sd=mix(uLow,uMid,.75)*.8,D=sd*op,M=sk;",
    " if(uMir>0.){vec4 a=texture(uDryM,sc);D=a.rgb+sd*(1.-a.a);if(damp>.02){float e=log2(max(fw.x*1.3,.4)),s0=exp2(-floor(e));vec2 rq=vec2(f.x+f.y*.31,f.y*1.8-f.x*.43)*s0+uT*uRain*vec2(.5,.9);float rp=mix(vn(rq),vn(rq.yx*.5+4.),fract(e)),rl=vn(rq.yx*.7+9.)-.5;vec4 b=texture(uWetM,sc+n.xz*vec2(.02,.03)+vec2(rl*.006,0.));M=b.rgb*mix(1.,.30+1.25*smoothstep(.22,.82,rp),clamp(.20+.7*max(b.r,b.g),0.,.85))+sk*(1.-b.a);if(pd*wet>.02){vec4 q=texture(uMirror,sc+n.xz*vec2(.03,.10)+vec2(rl*.004,(rp-.5)*.02));M=mix(M,min(q.rgb,vec3(6.))+sk*(1.-clamp(q.a*250.,0.,1.)),pd*wet*mix(.30,.55,keep(1.2,fm)));}}}",
    " if(uMir<1.){float zf=vP.z+(vP.z-uCam.z)*(w.x-uRoad0+6.)/max(uCam.x-w.x,1.);vec3 b=pool(vec2(uRoad0-6.,zf)).rgb*.7*smoothstep(uRoad0-10.,uRoad0-5.,w.x);D=mix(b+sd*op*.4,D,uMir);if(damp>.02)b*=.35+2.6*smoothstep(.42,.80,vn(vec2((zf+w.y-vP.z)*.62,3.)+n.xz*2.));M=mix(sk*op*.35+b*1.3,M,uMir);}",
    " D/=1.+.45*max(D.r,max(D.g,D.b));M/=1.+.60*max(M.r,max(M.g,M.b));D=mix(vec3(dot(D,vec3(.3,.5,.2))),D,.76);M=mix(vec3(dot(M,vec3(.3,.5,.2))),M,.86);float film=min(damp*1.6,1.);c=c*(1.-.45*film)+D*Fd*(1.-film)+M*Fw*film*(.80+.20*pd);",
    " c=fog(c,vP);o=vec4(c,clamp(length(vP-uCam)/300.,.004,1.));}"
  ].join("\n");

  // where people stand along the fence the grass is trodden thin, dull and brown
  EARTH_F = EARTH_F.replace(" c=fog(c,vP);o=vec4(c,", " if(k==2&&w.x>-36.4&&w.x<-33.){float tr=smoothstep(.34,.70,fbm(w*vec2(1.1,.62)+11.)*.8+.32*smoothstep(-35.9,-34.6,w.x))*(1.-.8*uSnow),y=dot(c,vec3(.3,.6,.1));c=mix(c,y*vec3(1.16,.92,.62)*(.65+.7*vn(f*5.)*keep(.2,fm)),tr*.8)*mix(.55,.78,smoothstep(-36.2,-33.9,w.x));}\n c=fog(c,vP);o=vec4(c,");

  // ---------- the rooms behind the shop windows: eight back walls over eight side walls
  function rooms() {
    var c = document.createElement("canvas"), x, i, j, k, r = T.random(77); c.width = 2048; c.height = 1024; x = c.getContext("2d");
    function R(a, b) { return a + (b - a) * r(); } function pick(a) { return a[Math.floor(r() * a.length)]; }
    function cell(n, side, fn) { x.save(); x.translate(n % 4 * 512, (n >> 2) * 256 + (side ? 512 : 0)); x.beginPath(); x.rect(0, 0, 512, 256); x.clip(); fn(); x.restore(); }
    function box(a, b, w, h, col) { x.fillStyle = col; x.fillRect(a, b, w, h); }
    function glow(a, b, rad, col) { var g = x.createRadialGradient(a, b, 0, a, b, rad); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)"); x.globalCompositeOperation = "lighter"; x.fillStyle = g; x.fillRect(a - rad, b - rad, rad * 2, rad * 2); x.globalCompositeOperation = "source-over"; }
    function wood(col, n) { box(0, 0, 512, 256, col); for (var i = 0; i < 512; i += 512 / n) { x.fillStyle = "rgba(0,0,0," + R(0.05, 0.3) + ")"; x.fillRect(i, 0, 512 / n, 256); x.fillStyle = "rgba(0,0,0,.45)"; x.fillRect(i, 0, 1.5, 256); } }
    function bottles(a, b, w, h) { for (var i = a; i < a + w; ) { var q = R(4, 7), t = h * R(0.62, 0.98), col = pick(["#c98a2c", "#7a3f14", "#e8d9a8", "#2f6b3a", "#a3271c", "#d9b45a", "#6fa3b8", "#f2efe2"]); x.fillStyle = col; x.fillRect(i, b + h - t * 0.66, q, t * 0.66); x.fillRect(i + q * 0.32, b + h - t, q * 0.36, t * 0.4); x.fillStyle = "rgba(255,255,255,.35)"; x.fillRect(i + 1, b + h - t * 0.6, 1, t * 0.5); if (r() < 0.6) box(i, b + h - t * 0.42, q, t * 0.2, pick(["#efe6cf", "#1b1b1b", "#c9271c"])); i += q + R(0.5, 2); } }
    function tv(a, b, w, h) { box(a - 2, b - 2, w + 4, h + 4, "#0b0b0c"); var t = r(); box(a, b, w, h, t < 0.6 ? "#2f7a35" : "#2b5fa8"); if (t < 0.6) { x.strokeStyle = "rgba(255,255,255,.7)"; x.lineWidth = 1; for (var i = 1; i < 6; i++) { x.beginPath(); x.moveTo(a + w * i / 6, b + h * 0.25); x.lineTo(a + w * (i / 6 + 0.03), b + h); x.stroke(); } for (i = 0; i < 9; i++) box(a + R(0.1, 0.9) * w, b + R(0.35, 0.85) * h, 2, 3.4, pick(["#111", "#f2c21a", "#eee", "#a01c1c"])); } box(a, b + h * 0.86, w, h * 0.14, "#e9e9e9"); glow(a + w / 2, b + h / 2, w * 0.9, "rgba(120,190,255,.20)"); }
    function neon(a, b, t, col, s) { x.font = "700 " + (s || 26) + "px " + T.face.script; x.textAlign = "center"; x.shadowColor = col; x.shadowBlur = 14; x.fillStyle = col; x.fillText(t, a, b); x.fillText(t, a, b); x.shadowBlur = 0; x.fillStyle = "rgba(255,255,255,.75)"; x.fillText(t, a, b); }
    function frame(a, b, w, h, col) { box(a, b, w, h, "#17100a"); box(a + 2, b + 2, w - 4, h - 4, col); box(a + 4 + w * 0.12, b + h * 0.3, w * 0.5, h * 0.4, "rgba(0,0,0,.35)"); }
    function counter(y, col, top) { box(0, y, 512, 256 - y, col); for (var i = 0; i < 512; i += 42) { box(i + 3, y + 12, 36, 256 - y - 18, "rgba(0,0,0,.28)"); box(i + 6, y + 15, 30, 256 - y - 26, "rgba(255,190,110,.10)"); } box(0, y - 5, 512, 7, top); }
    function pub(col, n, lit) { wood(col, n); box(70, 34, 372, 128, "#120b06"); for (var i = 0; i < 3; i++) { box(74, 44 + i * 40, 364, 34, lit); bottles(80, 44 + i * 40, 350, 32); box(74, 77 + i * 40, 364, 4, "#3a2010"); } var g = x.createLinearGradient(0, 40, 0, 165); g.addColorStop(0, "rgba(255,190,90,.30)"); g.addColorStop(1, "rgba(255,140,40,.05)"); x.fillStyle = g; x.fillRect(74, 40, 364, 124); }
    cell(0, 0, function () { pub("#3a2115", 24, "#5a3413"); tv(8, 30, 56, 34); tv(450, 30, 56, 34); tv(200, 4, 60, 30); tv(268, 4, 60, 30); counter(176, "#4a2814", "#a86a34"); for (i = 0; i < 7; i++) { box(96 + i * 54, 158, 3, 16, "#d8b25a"); box(94 + i * 54, 152, 7, 9, pick(["#c9271c", "#f2c21a", "#1f5fa8", "#f0f0f0"])); } });
    cell(1, 0, function () { pub("#2a1a10", 18, "#4a2608"); neon(36, 74, "Beer", "#ff3b1f", 28); neon(476, 84, "Open", "#3aa0ff", 24); counter(180, "#3a1d0e", "#8a4f22"); });
    cell(2, 0, function () { box(0, 0, 512, 256, "#d9b98a"); box(0, 150, 512, 106, "#b5301f"); box(0, 144, 512, 7, "#e6e2d8"); for (i = 0; i < 6; i++) { box(20 + i * 82, 22, 70, 46, "#1a1a1a"); for (k = 0; k < 5; k++) box(26 + i * 82, 28 + k * 8, R(30, 58), 3, "#efe6cf"); } box(150, 80, 210, 60, "#8f9294"); for (i = 0; i < 9; i++) box(156 + i * 22, 90, 16, 40, pick(["#c9ccce", "#6f7274", "#e8e2d0"])); counter(178, "#a62a1c", "#dfe2e4"); });
    cell(3, 0, function () { box(0, 0, 512, 256, "#c9c6bd"); for (i = 0; i < 512; i += 14) for (k = 0; k < 256; k += 9) { x.fillStyle = "rgba(0,0,0," + R(0.02, 0.10) + ")"; x.fillRect(i + (k / 9 & 1 ? 7 : 0), k, 13, 8); } box(60, 40, 170, 120, "#3a3c3e"); glow(145, 118, 62, "rgba(255,140,40,.9)"); box(100, 96, 90, 34, "#1a0d06"); glow(145, 114, 34, "rgba(255,170,60,.9)"); box(280, 30, 200, 60, "#141414"); for (k = 0; k < 6; k++) { box(292, 38 + k * 8, 90, 3, "#e8e0c8"); box(400, 38 + k * 8, 60, 3, "#e0b040"); } for (i = 0; i < 6; i++) box(290 + i * 32, 118, 26, 34, pick(["#c4a070", "#b88e58", "#d6b98a"])); counter(176, "#8a8d8f", "#dfe2e4"); });
    cell(4, 0, function () { wood("#6a4a30", 20); box(120, 20, 270, 74, "#15201a"); for (k = 0; k < 7; k++) { box(134, 28 + k * 9, R(60, 100), 3, "#efe9d4"); box(270, 28 + k * 9, R(60, 100), 3, "#efe9d4"); } box(40, 110, 430, 44, "#3a2616"); for (i = 0; i < 24; i++) box(48 + i * 17.5, 124, 12, 28, pick(["#efe6d2", "#c98a4a", "#5a3a20", "#d8d2c2", "#a33a24"])); box(180, 106, 90, 50, "#a9adb0"); box(188, 112, 74, 12, "#4a4d50"); counter(176, "#4f3420", "#c49a62"); });
    cell(5, 0, function () { wood("#4a3020", 16); for (k = 0; k < 6; k++) { box(0, 8 + k * 40, 512, 36, "#1a100a"); for (i = 2; i < 510; ) { var w = R(3, 8), h = R(22, 33); box(i, 44 + k * 40 - h, w, h, pick(["#8f2a1c", "#1f4a63", "#c9a24a", "#2f5a34", "#e0d6bc", "#5a2a4a", "#b86a24", "#222831", "#7a8a94"])); if (r() < 0.5) box(i + 1, 44 + k * 40 - h * 0.7, w - 2, 2, "#efe6cf"); i += w + 0.6; } box(0, 44 + k * 40, 512, 4, "#6a4426"); } });
    cell(6, 0, function () { box(0, 0, 512, 256, "#cfcac0"); for (i = 0; i < 8; i++) { box(4 + i * 64, 26, 58, 190, "#e9eef0"); for (k = 0; k < 5; k++) { box(8 + i * 64, 32 + k * 36, 50, 30, "#b9d3dc"); for (j = 0; j < 6; j++) box(10 + i * 64 + j * 8, 40 + k * 36, 6, 22, pick(["#c9271c", "#f2c21a", "#1f5fa8", "#2f8a3a", "#eee", "#e07a1c", "#6a3a1a"])); } } box(0, 0, 512, 22, "#a02018"); });
    cell(7, 0, function () { box(0, 0, 512, 256, "#b89f7c"); for (i = 0; i < 8; i++) box(i * 64, 0, 3, 200, "#8d7453"); box(140, 118, 232, 70, "#5a3a20"); box(134, 112, 244, 8, "#e6ddca"); box(190, 34, 132, 54, "#2a2a2c"); glow(256, 60, 90, "rgba(255,210,140,.5)"); box(0, 200, 512, 56, "#6d5a44"); });
    for (i = 0; i < 8; i++) cell(i, 1, function () {      // the side walls: panelling, pictures, a neon or two, booths
      var up = ["#5a2f1c", "#40281a", "#d9b98a", "#cfcbc2", "#a8845c", "#4a3020", "#d8d4ca", "#c2aa86"][i], dn = ["#2c170d", "#24130a", "#a62a1c", "#9a9a94", "#4a3020", "#2c1a10", "#b7b2a6", "#7a6448"][i]; box(0, 0, 512, 160, up); box(0, 160, 512, 96, dn); box(0, 155, 512, 6, "rgba(255,220,170,.35)"); for (k = 0; k < 512; k += 32) box(k, 164, 2, 92, "rgba(0,0,0,.35)");
      if (i === 5) { for (k = 0; k < 6; k++) { box(0, 8 + k * 40, 512, 36, "#1a100a"); for (j = 2; j < 510; ) { var w = R(3, 8), h = R(22, 33); box(j, 44 + k * 40 - h, w, h, pick(["#8f2a1c", "#1f4a63", "#c9a24a", "#2f5a34", "#e0d6bc", "#5a2a4a"])); j += w + 0.6; } } return; }
      if (i === 6) { for (k = 0; k < 5; k++) for (j = 0; j < 40; j++) box(6 + j * 12.6, 36 + k * 40, 10, 28, pick(["#c9271c", "#f2c21a", "#1f5fa8", "#2f8a3a", "#eee", "#e07a1c"])); return; }
      for (j = 0; j < 7; j++) frame(20 + j * 70 + R(-6, 6), 40 + R(-14, 14), R(30, 50), R(30, 54), pick(["#d8c79a", "#7a8a94", "#a3512c", "#efe6d2", "#2f4a3a", "#f2c21a"])); if (i < 2) { neon(150, 40, i ? "Ice cold" : "Pizza", i ? "#3aa0ff" : "#ff5a1f", 26); neon(400, 44, i ? "Darts" : "Drafts", i ? "#ff3b8a" : "#ffd21f", 24); tv(250, 20, 64, 38); }
    });
    return c;
  }

  // ---------- sprays of leaves, four kinds on one sheet: broad, small, needles, and the thick stuff of bushes and ivy.
  // red: how light the leaf is, green and blue: which way it is tipped, alpha: leaf or no leaf
  function sprays() {
    var c = document.createElement("canvas"), x, r = T.random(4), i, j; c.width = c.height = 1024; x = c.getContext("2d");
    function R(a, b) { return a + (b - a) * r(); }
    function tone() { return "rgb(" + Math.round(R(70, 255)) + "," + Math.round(R(20, 235)) + "," + Math.round(R(20, 235)) + ")"; }
    function leaf(px, py, a, l, w, lobes) { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = tone(); x.beginPath(); if (lobes) { x.moveTo(0, 0); for (var s = -1; s < 2; s += 2) { } x.moveTo(0, -l * 0.08); [[0.30, 0.16], [0.52, 0.10], [0.44, 0.34], [0.66, 0.44], [0.40, 0.56], [0.44, 0.78], [0.18, 0.72], [0, 1]].forEach(function (p) { x.lineTo(w * p[0] * 1.5, l * p[1]); }); [[0.18, 0.72], [0.44, 0.78], [0.40, 0.56], [0.66, 0.44], [0.44, 0.34], [0.52, 0.10], [0.30, 0.16]].forEach(function (p) { x.lineTo(-w * p[0] * 1.5, l * p[1]); }); } else { x.moveTo(0, 0); x.quadraticCurveTo(w, l * 0.42, 0, l); x.quadraticCurveTo(-w, l * 0.42, 0, 0); } x.closePath(); x.fill(); x.strokeStyle = "rgba(255,255,255,.22)"; x.lineWidth = 1.4; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, l * 0.9); x.stroke(); x.restore(); }
    function tile(n, fn) { x.save(); x.translate(n % 2 * 512, (n >> 1) * 512); x.beginPath(); x.rect(3, 3, 506, 506); x.clip(); fn(); x.restore(); }
    function twig(a, b, w) { x.strokeStyle = "rgb(60,128,128)"; x.lineWidth = w; x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo((a[0] + b[0]) / 2 + R(-20, 20), (a[1] + b[1]) / 2 + R(-20, 20), b[0], b[1]); x.stroke(); }
    tile(0, function () { for (i = 0; i < 6; i++) twig([256, 256], [256 + Math.sin(i * 1.05 + 0.3) * 200, 256 + Math.cos(i * 1.05 + 0.3) * 200], 5); for (i = 0; i < 120; i++) { var a = R(0, 6.283), d = Math.sqrt(r()) * 208; leaf(256 + Math.sin(a) * d, 256 + Math.cos(a) * d, -a + R(-1.1, 1.1), R(34, 52), R(15, 21), i % 3 !== 0); } });
    tile(1, function () { for (i = 0; i < 13; i++) { var a = i * 0.484 + R(-0.2, 0.2), L0 = R(150, 238), ex = Math.sin(a), ey = Math.cos(a); twig([256, 256], [256 + ex * L0, 256 + ey * L0], 3); for (j = 3; j < 14; j++) { var d = j / 14 * L0; [-1, 1].forEach(function (s) { leaf(256 + ex * d, 256 + ey * d, -a + s * R(0.8, 1.3), R(24, 36), R(8, 12)); }); } } });
    tile(2, function () { twig([256, 10], [256, 500], 7); for (i = 0; i < 17; i++) { var y = 16 + i * 28.4, L1 = Math.min(1, (i + 3) / 6) * Math.min(1, (19 - i) / 8.5) * 220 * R(0.86, 1.06); [-1, 1].forEach(function (s) { var ex = 256 + s * L1, ey = y + L1 * 0.42; x.lineCap = "round"; for (j = 0; j < 17; j++) { var t = j / 17, qx = 256 + (ex - 256) * t, qy = y + (ey - y) * t, n = 24 * (1 - t * 0.45); [-1, 1].forEach(function (v) { x.strokeStyle = tone(); x.lineWidth = R(3.4, 5.4); x.beginPath(); x.moveTo(qx, qy); x.lineTo(qx + s * n * 0.75 + R(-3, 3), qy + v * n * 0.62 + n * 0.25); x.stroke(); }); } }); } });
    tile(3, function () { for (i = 0; i < 230; i++) { var a = R(0, 6.283), d = Math.sqrt(r()) * 212; leaf(256 + Math.sin(a) * d, 256 + Math.cos(a) * d, R(0, 6.283), R(26, 40), R(12, 18)); } });
    // color bleeds out past the leaves' edges, so they do not turn dark at a distance
    var im = x.getImageData(0, 0, 1024, 1024), D = im.data, o = new Uint8ClampedArray(D), k, n; for (n = 0; n < 5; n++) { var src = new Uint8ClampedArray(o); for (j = 1; j < 1023; j++) for (i = 1; i < 1023; i++) { k = (j * 1024 + i) * 4; if (src[k + 3] > 8 || src[k]) continue; var s4 = [k - 4, k + 4, k - 4096, k + 4096], c0 = 0, t0 = 0, t1 = 0, t2 = 0; for (var e = 0; e < 4; e++) if (src[s4[e] + 3] > 8 || src[s4[e]]) { t0 += src[s4[e]]; t1 += src[s4[e] + 1]; t2 += src[s4[e] + 2]; c0++; } if (c0) { o[k] = t0 / c0; o[k + 1] = t1 / c0; o[k + 2] = t2 / c0; } } }
    for (i = 0; i < o.length; i += 4) if (o[i + 3] < 9 && !o[i]) { o[i] = 150; o[i + 1] = 128; o[i + 2] = 128; } return o;
  }

  // One small tile of grit that every wall shares, so that none is a flat color and none crawls when it is far off (the card keeps smaller and smaller copies of it).
  // N across. r: clouds of every size, g: the finest grain, b: rain runs, a: spots, few and soft. It joins up with itself on all sides
  function grit(N) {
    var out = new Uint8Array(N * N * 4), r = T.random(11), X = new Int32Array(N), f = new Float32Array(N), i, j;
    function lay(to, w, h, amp) {                              // adds a layer of soft noise w cells wide and h high
      var g = new Float32Array(w * h), row = new Float32Array(w + 1), n, u, v, a, b; for (n = 0; n < w * h; n++) g[n] = (r() - 0.5) * amp; for (i = 0; i < N; i++) { u = i * w / N; X[i] = u; u -= X[i]; f[i] = u * u * (3 - 2 * u); }
      for (j = 0; j < N; j++) { v = j * h / N; n = Math.floor(v); v -= n; v = v * v * (3 - 2 * v); a = n * w; b = (n + 1) % h * w; for (i = 0; i < w; i++) row[i] = g[a + i] + (g[b + i] - g[a + i]) * v; row[w] = row[0]; a = j * N; for (i = 0; i < N; i++) { n = X[i]; to[a + i] += row[n] + (row[n + 1] - row[n]) * f[i]; } }
    }
    [[[3, 3, 0.55], [6, 6, 0.8], [12, 12, 0.95], [24, 24, 0.95], [48, 48, 0.85], [96, 96, 0.75], [192, 192, 0.6]], [[170, 170, 0.7], [256, 256, 1.2]], [[26, 3, 0.8], [64, 4, 1], [128, 7, 0.9], [220, 12, 0.6], [5, 5, 0.9]], [[5, 5, 1], [11, 11, 0.8], [30, 30, 0.6], [90, 90, 0.4]]].forEach(function (list, k) {
      var t = new Float32Array(N * N), m = 0, s = 0; list.forEach(function (q) { lay(t, Math.min(q[0], N / 2), Math.min(q[1], N / 2), q[2]); }); for (i = 0; i < t.length; i++) { m += t[i]; s += t[i] * t[i]; } m /= t.length; s = 43 / Math.sqrt(s / t.length - m * m); for (i = 0; i < t.length; i++) out[i * 4 + k] = clamp(127.5 + (t[i] - m) * s, 0, 255);
    }); return out;
  }

  // ---------- the runtime
  // h: { gl, prog, set, bindTex, upload, head, light }
  function make(h) {
    var gl = h.gl, S = { ready: 0 }, P = {}, TX = {}, items = {}, want = [], aniso = gl.getExtension("EXT_texture_filter_anisotropic"), light = window.RCTownLight || {}, scrap = document.createElement("canvas"), sx, SC = h.small ? 0.5 : 1, lampN = 0, lampP = new Float32Array(LAMPS * 4), lampC = new Float32Array(LAMPS * 3), queue = [], lamps = [], halos = [], stats = { tris: 0, draws: 0 };
    sx = scrap.getContext("2d");
    // lettering that would run off the edge of its board is drawn a little narrower and moved in, so that no name is cut short. A piece of a line that goes on over several boards is given more room than its own board has, and is left as it is
    ["fillText", "strokeText"].forEach(function (k) {
      var draw = sx[k]; if (!sx.getTransform) return; sx[k] = function (t, x, y, room) {
        var q = sx.getTransform(), W = scrap.width, m, a, b, s, l, r, z; if (room === undefined) room = Infinity;
        if (!q.b && !q.c && q.a > 0 && !(room < 1e6 && room * q.a > W * 1.02)) { m = sx.measureText(t); a = m.actualBoundingBoxLeft; b = m.actualBoundingBoxRight; s = m.width > room ? room / m.width : 1; l = q.a * (x - a * s) + q.e; r = q.a * (x + b * s) + q.e; }
        if (r - l > 2 && r - l < W * 1.8 && (l < -1 || r > W + 1)) { z = Math.min(1, 0.92 * W / (r - l)); l = clamp(l, 0.04 * W, 0.96 * W - z * (r - l)); s *= z; sx.save(); sx.setTransform(q.a * s, 0, 0, q.d, l + q.a * s * a, q.f); draw.call(sx, t, 0, y); sx.restore(); }
        else if (room < 1e6) draw.call(sx, t, x, y, room); else draw.call(sx, t, x, y);
      };
    });
    P.town = h.prog(h.head + h.light + COMMON + VERT, h.head + h.light + COMMON + FRAG); P.pool = h.prog(h.head + POOL_V, h.head + POOL_F); P.earth = h.prog(h.head + EARTH_V, h.head + h.light + COMMON + EARTH_F);
    // the map of light along the street, and the sheet every model's own patch of it is kept on
    var MW = 640, MH = 128, TEXEL = 0.75, BACK = -124, PS = 1024, map = { f: gl.createFramebuffer(), t: gl.createTexture() }, pools = [], pk = { x: 0, y: 0, row: 0 }, strM = [0, 0, 1, 1], earth = new Float32Array(6 * 6 * 900), earthN = 0, ev = gl.createVertexArray(), eb0 = gl.createBuffer(), pv = gl.createVertexArray(), pq = gl.createBuffer(), pi = gl.createBuffer(), mir = null, NONE = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, map.t); gl.texImage2D(gl.TEXTURE_2D, 0, h.hdr ? gl.RGBA16F : gl.RGBA8, MW, MH, 0, gl.RGBA, h.hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null); line();
    gl.bindFramebuffer(gl.FRAMEBUFFER, map.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map.t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    TX.pools = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, TX.pools); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, PS, PS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); line();
    gl.bindTexture(gl.TEXTURE_2D, NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); line();
    function line() { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
    gl.bindVertexArray(ev); gl.bindBuffer(gl.ARRAY_BUFFER, eb0); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindVertexArray(pv); gl.bindBuffer(gl.ARRAY_BUFFER, pq); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); gl.bindBuffer(gl.ARRAY_BUFFER, pi); for (var a0 = 0; a0 < 4; a0++) { gl.enableVertexAttribArray(1 + a0); gl.vertexAttribPointer(1 + a0, 4, gl.FLOAT, false, 64, a0 * 16); gl.vertexAttribDivisor(1 + a0, 1); } gl.bindVertexArray(null);
    function patch(m, w, hh, px) { if (pk.x + w + 2 > PS) { pk.x = 0; pk.y += pk.row + 2; pk.row = 0; } if (pk.y + hh > PS) { if (window.console) console.warn("no room left for the light under " + m.name); return; } gl.bindTexture(gl.TEXTURE_2D, TX.pools); gl.texSubImage2D(gl.TEXTURE_2D, 0, pk.x, pk.y, w, hh, gl.RGBA, gl.UNSIGNED_BYTE, px); m.pool = { x: pk.x, y: pk.y, w: w, h: hh, on: true }; pk.x += w + 2; pk.row = Math.max(pk.row, hh); }
    // The tracer follows a model's light to the edge of its plot and no farther, however bright it still is there: such a patch lies on the road like a sheet of paper. So it dies away toward its rim: round a lamp
    // in a circle, beside a building over the strip it shares with its neighbor, and at the back only where that is open ground, for the foot of a front must stay lit
    function eased(d) {
      var w = d.pw, hh = d.ph, px = new Uint8Array(d.px), P0 = d.plot, pole = d.w < 3 && d.d < 10, G = hh > 5 ? Math.min(3, w >> 2) : 0, A = Math.max(G, Math.min(6, Math.floor(-P0[0] / GRID))), B = Math.max(G, Math.min(6, Math.floor((P0[1] - d.w) / GRID))), C = Math.min(5, Math.floor(hh / 3)), i, j, k, o, a; if (w < 3 || hh < 3) return px;
      function s(e, n) { if (n < 1 || e >= n) return 1; e = Math.max(0, e / n); return e * e * (3 - 2 * e); }
      for (j = 0; j < hh; j++) for (i = 0; i < w; i++) {
        o = (j * w + i) * 4; if (pole) a = s(1.39 * (1 - Math.hypot(2 * i / (w - 1) - 1, 2 * j / (hh - 1) - 1)), 1); else a = s(i, A) * s(w - 1 - i, B) * s(hh - 1 - j, C) * (1 - (1 - s(j, C)) * clamp((d.px[i * 4 + 3] - 190) / 50, 0, 1));
        for (k = 0; k < 3; k++) px[o + k] = Math.round(d.px[o + k] * Math.sqrt(a)); px[o + 3] = 255 - Math.round((255 - d.px[o + 3]) * a); }
      return px;
    }
    P.soft = h.prog(h.head + FLAT_V, h.head + SOFT_F); P.smear = h.prog(h.head + FLAT_V, h.head + SMEAR_F); P.spot = h.prog(h.head + SPOT_V, h.head + SPOT_F);
    // Patches painted here, not baked: what a car's lamps throw on the road, the glow behind it, and the shade it stands in. Each is a small stand-in for a model: its plot in feet and its place on the sheet
    function painted(w, hh, plot, fn) { var m = { name: "a painted patch", plot: plot, wide: true }, px = new Uint8Array(w * hh * 4), i, j, c; for (j = 0; j < hh; j++) for (i = 0; i < w; i++) { c = fn(plot[0] + (i + 0.5) / w * (plot[1] - plot[0]), plot[2] + (j + 0.5) / hh * (plot[3] - plot[2])); for (var k = 0; k < 4; k++) px[(j * w + i) * 4 + k] = Math.round(255 * clamp(k < 3 ? Math.sqrt(Math.max(0, c[k]) / MAX) : c[3], 0, 1)); } patch(m, w, hh, px); return m; }
    var beam = painted(16, 40, [-14, 14, 0, 70], function (u, o) { var e = 0; [-2.3, 2.3].forEach(function (x) { var a = (u - x) / (1.6 + o * 0.17); e += Math.exp(-a * a) * 0.8 + Math.exp(-a * a * 0.22) * 0.2; }); e *= Math.min(1, Math.max(0, (o - 1.5) / 9)) / (1 + Math.pow(o / 21, 2.4)) * Math.min(1, (70 - o) / 20) * Math.min(1, (14 - Math.abs(u)) / 7); return [e, e * 0.86, e * 0.62, 1]; }), tail = painted(8, 8, [-7, 7, -3, 11], function (u, o) { var e = Math.exp(-(u * u / 14 + (o - 2) * (o - 2) / 12)); return [e, e, e, 1]; });
    var under = painted(30, 24, [0, 1, 0, 1], function (u, o) { var U = u * 23 - 3.5, O = o * 19 - 6, x = Math.max(-U, U - 16) - 0.3, y = O > 0 ? (O - 4.6) * 0.42 : -3.4 - O, r = Math.hypot(Math.max(x, 0) * (O > 3 ? 0.8 : 1), Math.max(y, 0)), k = x < 0 && y < 0 ? 1 : 0.86 * Math.exp(-r / 1.25) * clamp((13 - O) / 4, 0, 1) * clamp((O + 6) / 1.5, 0, 1) * clamp((3.5 - x) / 1.5, 0, 1); return [0, 0, 0, 1 - k]; });
    // The lamps of a car, on the road. x, z: the middle of its nose; (dx, dz): which way it looks; long: yards from nose to tail, 0 if it has its brakes off; bright: how dark the evening is
    S.beams = function (x, z, dx, dz, long, bright) { pools.push([beam, x, z, FEET, dx, dz, 0.11 * bright]); if (long) pools.push([tail, x - dx * long, z - dz * long, FEET, -dx, -dz, 0.05 * bright]); }; tail.red = 1;
    // The lamps themselves, as the wet street shows them: white if it comes this way, red if it goes. dir: 1 downfield, -1 up
    var HEAD = [1, 0.90, 0.74], TAIL = [1, 0.05, 0.03]; S.shine = function (x, z, dir, long, bright, oz) { if (!turned) return; var f = Math.max(0, (oz - z) * dir / Math.hypot(oz - z, x)), b = Math.max(0, (z - dir * long - oz) * dir / Math.hypot(oz - z, x)); [-1.05, 1.05].forEach(function (e) { var w = (3 + 60 * f * f) * bright, r = (2 + 12 * b) * bright; S.spark(x + e, 1.02, z + dir * 0.1, 0.13, HEAD, w); S.spark(x + e, 1.1, z - dir * long, 0.13, TAIL, r); }); };
    // a small light for the pavement and the river to show: r yards across, c its color, much how strong. turned: the picture upside down was wanted last time
    var dots = new Float32Array(8 * 512), dotN = 0, turned = 0, camZ = 0, deep = 0, show = 0, none = gl.createVertexArray(), gv = gl.createVertexArray(), gi = gl.createBuffer(), FEET = 1.4 / 3; 
    S.spark = function (x, y, z, r, c, much) { if (!turned) return; much *= Math.max(deep, clamp((140 - z + camZ) / 40, 0, 1) * clamp((x + 112) / 12, 0, 1)); if (much <= 0) return; var o = dotN * 8, t; if (o === dots.length) { t = dots; dots = new Float32Array(o * 2); dots.set(t); } dotN += 1; dots[o] = x; dots[o + 1] = y; dots[o + 2] = z; dots[o + 3] = r; dots[o + 4] = c[0] * much; dots[o + 5] = c[1] * much; dots[o + 6] = c[2] * much; };
    gl.bindVertexArray(gv); gl.bindBuffer(gl.ARRAY_BUFFER, pq); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); gl.bindBuffer(gl.ARRAY_BUFFER, gi); [1, 2].forEach(function (a) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 32, (a - 1) * 16); gl.vertexAttribDivisor(a, 1); }); gl.bindVertexArray(null);
    // Just before a frame: which cars stand where (for the shade under them), which lamps shine, how low the water lies
    function feet(oz, L) {
      var near = 1e9, i, t, z, up = (L.uCam ? L.uCam[1] : 5) + 4.2; camZ = oz; deep = 0; verge = [1e9, -1e9]; for (i = 0; i < earthN; i += 6) { t = earth[i * 6 + 3]; z = earth[i * 6 + 2]; if (t === 5 && earth[i * 6 + 8] > -60) deep = Math.max(deep, clamp(up * 22 / Math.max(z, 1) - 1.6, 0, 1) * clamp((200 - z) / 30, 0, 1)); if ((t === 0 || t === 5) && earth[i * 6 + 8] > -20) near = Math.min(near, earth[i * 6 + 2]); if (t === 2 && earth[i * 6] < -33.8 && earth[i * 6 + 12] > -33.8) { verge[0] = Math.min(verge[0], earth[i * 6 + 2]); verge[1] = Math.max(verge[1], earth[i * 6 + 8]); } } show = clamp((110 - near) / 30, 0, 1) * clamp((0.5 - L.uSnow) * 4, 0, 1) * (S.gloss === undefined ? 1 : S.gloss);
      lamps.forEach(function (q) { S.spark(q[0], q[1], q[2], 0.30, q[3], 16 * (q[5] === undefined ? 1 : clamp((285 - q[5]) / 40, 0, 1))); });
      for (var n in items) if (items[n].count) light_and_shade(items[n], n);
    }
    function light_and_shade(m, n) {
      var e = m.data, k, o; if (m.car === undefined) m.car = /^(car-|taxi|van-|bus-c)/.test(n);
      if (turned && deep && m.lights && m.d > 60) for (k = 0; k < m.count; k++) { o = k * 16; m.lights.forEach(function (q) { var x = e[o] + e[o + 3] * (q.p[2] * e[o + 4] - q.p[0] * e[o + 5]); if (q.r < 1 && x < -80) S.spark(x, e[o + 1] + q.p[1] * e[o + 3], e[o + 2] + e[o + 3] * (q.p[2] * e[o + 5] + q.p[0] * e[o + 4]), 0.26, q.c, 12 * e[o + 6]); }); }
      if (m.car) { m.under = m.under || [1, -1].map(function (t) { return { plot: [-3.5, m.w + 3.5, t * (-m.d / 2 - 3), t * (m.d / 2 + 10)], wide: true, deep: 1, pool: under.pool }; }); for (k = 0; k < m.count; k++) { o = k * 16; pools.push([m.under[e[o + 4] < 0 ? 1 : 0], e[o], e[o + 2], e[o + 3], e[o + 4], e[o + 5], 1, 1 - e[o + 11] % 1 * 2.5]); } }
    }
    // Snow the plough has thrown up along every curb: slices of a ridge, each with the height and the shape that its place on the street gives it, so that it stays put as the camera goes by.
    // What was made stands until the ball is a few yards on
    var heap = new Float32Array(6 * 24 * 420), heapN = 0, heapAt = 1e9, heapOf = "", hv = gl.createVertexArray(), hb = gl.createBuffer(); gl.bindVertexArray(hv); gl.bindBuffer(gl.ARRAY_BUFFER, hb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.bindVertexArray(null);
    function dice1(n) { var x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }
    function banks(oz, much) {
      if (!(much >= 0.3)) { heapN = 0; heapAt = 1e9; return; } var i, c = 0, grow = Math.min(1, (much - 0.3) / 0.7), broad = Math.min(1, grow * 3); for (i = 0; i < earthN; i += 6) if (earth[i * 6 + 3] === 6) c += 1; c = c + " " + much.toFixed(2); if (Math.abs(oz - heapAt) < 2.5 && c === heapOf) return;
      heapAt = oz; heapOf = c; heapN = 0; for (i = 0; i < earthN; i += 6) { if (earth[i * 6 + 3] !== 6) continue; var x = earth[i * 6], near = Math.abs(x - S.road[1]) < 0.2, z0 = Math.max(earth[i * 6 + 2] + oz, oz - 20), z1 = Math.min(earth[i * 6 + 8] + oz, oz + 125), a = Math.ceil(z0 / 0.8), b = Math.floor(z1 / 0.8), j, k, was = null, now, t, g, h; for (j = a; j <= b && heapN < 24 * 418; j++) {
        t = Math.min(1, (j - a) / 2, (b - j) / 2, (oz + 125 - j * 0.8) / 30); g = Math.floor(j / 6); h = (dice1(g) + (dice1(g + 1) - dice1(g)) * (j / 6 - g)) * 0.42 + dice1(j + 0.5) * 0.22; h = Math.max(0, t) * grow * (near ? 0.05 + h * 0.36 : 0.12 + h * 0.8);
        now = (near ? [[0.35, 0, 0.6], [0.1, 0.8, 0.2], [-0.3, 1, 0], [-0.75, 0.6, 0], [-1.15, 0, 0]] : [[-0.5, 0, 0], [-0.15, 0.75, 0], [0.3, 1, 0], [0.75, 0.55, 0.45], [1.3, 0, 1]]).map(function (q, k) { return [x + (near ? -1 : 1) * (q[0] + (dice1(j * 7 + k) - 0.5) * 0.24) * broad, (k === 0 || k === 4 ? (k === 0) === near ? 0.0 : 0.13 : 0.13) + h * q[1] * (0.75 + 0.5 * dice1(j * 5 + k * 3)), j * 0.8 - oz + (dice1(j * 3 + k) - 0.5) * 0.4, q[2]]; });
        if (was) for (k = 0; k < 4; k++) [was[k], now[k], now[k + 1], was[k], now[k + 1], was[k + 1]].forEach(function (p) { var o = heapN++ * 6; heap[o] = p[0]; heap[o + 1] = p[1]; heap[o + 2] = p[2]; heap[o + 3] = 10; heap[o + 4] = (was[k][3] + was[k + 1][3]) / 2; }); was = now; } }
      gl.bindBuffer(gl.ARRAY_BUFFER, hb); gl.bufferData(gl.ARRAY_BUFFER, heap.subarray(0, heapN * 6), gl.DYNAMIC_DRAW);
    }
    // Long grass along the foot of the fence: one stretch of 256 yards, uneven all the way, set down again and again
    var tv = gl.createVertexArray(), tb = gl.createBuffer(), verge = [1e9, -1e9]; (function () {
      var N = 512, d = new Float32Array(N * 108), n = 0, j, k; function at(j, k) { var i = j & 511, r = dice1(i * 5 + k), c = 0.25 + 0.75 * dice1(Math.floor(i / 5) + 900), q = [[0.36 + 0.10 * r, -0.02], [0.19 + 0.08 * r, 0.07 + 0.06 * r], [-0.02 + 0.12 * r, 0.14 + 0.20 * c * dice1(i * 3 + 77)], [-0.20, 0.11]][k]; return [q[0], q[1], (j + (dice1(i * 7 + k * 31) - 0.5) * 0.7) * 0.5, 11, 0, 0]; }
      for (j = 0; j < N; j++) for (k = 0; k < 3; k++) [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].forEach(function (c) { d.set(at(j + c[0], k + c[1]), n); n += 6; });
      for (j = 0; j < n; j += 6) d[j] += -33.7; gl.bindVertexArray(tv); gl.bindBuffer(gl.ARRAY_BUFFER, tb); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.bindVertexArray(null);
    })();
    function tufts(p, oz) { var a = Math.ceil((oz + Math.max(verge[0], -30)) * 2), b = Math.floor((oz + Math.min(verge[1], 95)) * 2), i, n; gl.bindVertexArray(tv); while (a < b) { i = ((a % 512) + 512) % 512; n = Math.min(b - a, 512 - i); h.set(p, "uOff", (a - i) / 2 - oz); gl.drawArrays(gl.TRIANGLES, i * 18, n * 18); a += n; } h.set(p, "uOff", 0); }
    // The pavement shows only what is behind it: the fence, the crowd along it and the poles are on this side of the street. Copies of a model that can show come first.
    // Away from the river the far part of town cannot show either, the leaves of the street trees would cost much and show nothing, and on dry pavement people and bicycles are lost in the blur. The wall down to the river hangs
    // below the street: turned over, it would stand in front of everything the water shows
    function reflecting(L, oz) {
      queue.forEach(function (m) {
        if (m.sorted === clock2) return; m.sorted = clock2; var e = m.data, a = 0, i, j, t, x, z, small = m.h < 9 && m.w < 13 && !m.car; if (m.wall === undefined) { m.wall = /^river-wall/.test(m.name); m.leafy = /^(tree|willow)/.test(m.name); }
        if (!m.wall) for (i = 0; i < m.count; i++) { x = e[i * 16]; z = e[i * 16 + 2] - oz; if (x > S.road[1] + 0.1 || (!deep && (x < -112 || z > 140)) || (m.leafy && x > -80) || (small && (L.uRain < 0.1 || z > 45))) continue; if (i !== a) for (j = 0; j < 16; j++) { t = e[a * 16 + j]; e[a * 16 + j] = e[i * 16 + j]; e[i * 16 + j] = t; } a += 1; } m.far = a;
      }); clock2 += 1;
    }
    var clock2 = 1;
    TX.rooms = gl.createTexture(); h.upload(TX.rooms, rooms(), false);
    TX.leaf = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, TX.leaf); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1024, 1024, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(sprays().buffer)); gl.generateMipmap(gl.TEXTURE_2D); smooth(); gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 6);
    TX.grit = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, TX.grit); var gn = h.small ? 256 : 512; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gn, gn, 0, gl.RGBA, gl.UNSIGNED_BYTE, grit(gn)); gl.generateMipmap(gl.TEXTURE_2D); smooth(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    function smooth(t, wrap) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
    // Every model has a picture of its own with its signs on it, as large as they need, which comes and goes with the model: so there is always room for them, and only that one picture has to be made in
    // its smaller sizes when they are done. left: how many of them are still to be painted
    function board(d) {
      var b = { t: gl.createTexture(), left: d.jobs.length, size: d.sheet[0] * d.sheet[1] * SC * SC * 5.34 }; gl.bindTexture(gl.TEXTURE_2D, b.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, d.sheet[0] * SC, d.sheet[1] * SC, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); smooth();
      d.jobs.forEach(function (j) { j.b = b; j.m = d.name; T.sheet.jobs.push(j); }); return b;
    }
    // Signs are painted until the clock says `until`, at least one a go, and it says how many that was. S.painted: how far down the list it has got
    function signs(until) {
      var j = T.sheet.jobs, i = S.painted, r, b, on = null, n = 0; if (i >= j.length) return 0; gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      for (; i < j.length && (!n || performance.now() < until); i++) { r = j[i].r; b = j[i].b; if (j[i].gone) continue; j[i].up = true; if (b !== on) gl.bindTexture(gl.TEXTURE_2D, (on = b).t); var x = Math.ceil(r.x * SC), y = Math.ceil(r.y * SC), w = Math.floor((r.x + r.w) * SC) - x, hh = Math.floor((r.y + r.h) * SC) - y; if (w > 0 && hh > 0) { scrap.width = w; scrap.height = hh; sx.setTransform(SC, 0, 0, SC, -r.x * SC, -r.y * SC); T.paint(sx, j[i]); n += 1; gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, scrap); } b.left -= 1; if (!b.left) gl.generateMipmap(gl.TEXTURE_2D); if (j[i].pic) { j[i].pic.close(); j[i].pic = j[i].q.draw = j[i].q.tape = null; j[i].gone = true; } }      // a picture the workshop painted goes up once
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); S.painted = i; return n;
    }
    // A model is shown only when all its signs are up
    var soon = {}, waits = []; S.painted = 0;
    function settle(now) {
      if (waits.length) waits = waits.filter(function (q) { if (q.m.board && q.m.board.left > 0) return true; items[q.m.name] = q.m; q.m.up = now ? 1 : 0.002; q.m.born = performance.now(); delete soon[q.m.name]; return false; });
    }
    function flush() { signs(Infinity); settle(true); }
    S.fonts = function () { var j = T.sheet.jobs; j.forEach(function (q) { q.b.left = 0; }); j.forEach(function (q) { if (!q.gone) q.b.left += 1; }); S.painted = 0; if (!h.work) flush(); };

    // Hand a packed model (RCTown.pack) to the card
    function take(d) {
      var m = { name: d.name, w: d.w, h: d.h, d: d.d, plot: d.plot, n: d.n, nb: d.nb, nf: d.nf || 0, fd: d.fd || 0, out: d.out || 0, near: 0, vao: gl.createVertexArray(), ib: gl.createBuffer(), vb: gl.createBuffer(), eb: gl.createBuffer(), data: new Float32Array(16 * 4), count: 0, spots: d.spots, halos: d.halos, smokes: d.smokes, lights: d.lights, baked: d.baked, pool: null, tris: (d.n + d.nb) / 3, board: d.jobs.length ? board(d) : null, size: d.buf.byteLength + d.ix.byteLength, used: clock, up: 1, born: -1e9 }, i;
      var fore = front(d); if (fore) later.push([m, fore]);
      if (d.old && window.console) console.warn("the light on " + d.name + " is out of date: node tools/bake_town.js " + d.name);
      gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, d.buf, gl.STATIC_DRAW); [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.BYTE, true, 12], [2, 2, gl.FLOAT, false, 16], [3, 4, gl.UNSIGNED_BYTE, true, 24], [4, 4, gl.UNSIGNED_BYTE, false, 28], [5, 4, gl.UNSIGNED_BYTE, true, 32]].forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], a[2], a[3], 40, a[4]); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.ix, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); for (i = 0; i < 4; i++) { gl.enableVertexAttribArray(6 + i); gl.vertexAttribPointer(6 + i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(6 + i, 1); } gl.bindVertexArray(null);
      if (d.px) { if (patches[d.name]) m.pool = patches[d.name]; else { patch(m, d.pw, d.ph, eased(d)); patches[d.name] = m.pool; } } if (m.pool) [0, m.pool.w - 1].forEach(function (a) { [0, m.pool.h - 1].forEach(function (b) { m.lit = Math.max(m.lit || 0, Math.hypot(d.plot[0] + a * GRID - d.w / 2, d.plot[2] + b * GRID + d.d / 2)); }); }); if (m.board) m.size += m.board.size; held += m.size; soon[d.name] = true; waits.push({ m: m }); return m;
    }
    function drop(m) { gl.deleteVertexArray(m.vao); [m.vb, m.eb, m.ib].forEach(function (b) { gl.deleteBuffer(b); }); if (m.board) { gl.deleteTexture(m.board.t); T.sheet.jobs.forEach(function (j) { if (j.b === m.board) j.gone = true; }); } held -= m.size; delete items[m.name]; delete asked[m.name]; if (work) lost.push(m.name); }
    // signs a worker drew come as a list of strokes: put them back on a real canvas
    function replay(log) { return function (c) { var ink = {}; function real(v) { return v && v.ink ? ink[v.ink] : v; } log.forEach(function (s) { var k = s[0]; if (k[0] === "=") c[k.slice(1)] = real(s[1]); else if (k === "+stop") ink[s[2]].addColorStop(s[1][0], s[1][1]); else if (k[0] === "+") ink[s[2]] = c[k.slice(1)].apply(c, s[1]); else c[k].apply(c, s[1].map(real)); }); }; }

    // What a front has gathered in a hundred years, and what its own lamps throw on it. Each building gets two small pictures of its front, from 8 feet up, worked out from its shape as it arrives:
    // one of the light its neon and the shaded lamps over its signs throw on the wall (a: how much of the coarse baked light that takes the place of), and one with r soot under the ledges and
    // drips from their ends, g how well the ledges keep the rain off, b the upper lips where snow lies. The shaders look them up by feet
    var FN = h.small ? 128 : 256, faces = [], faceM = new Float32Array(FACES * 4), later = [], job = null, most = 1, GLOW = [], relief = new Float32Array(FN * FN), dirt = new Float32Array(FN * FN), sheets = [FN, FN >> 1, FN >> 2, FN >> 3].map(function (n) { return new Uint8Array(n * n * 8); }); TX.face = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, TX.face); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 4, gl.RGBA8, FN, FN, FACES * 2);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (a) { gl.texParameteri(gl.TEXTURE_2D_ARRAY, a[0], a[1]); });
    for (var gi9 = 0; gi9 < 257; gi9++) { var ga = gi9 * 6.25 / 256; GLOW.push([36 * (Math.exp(-ga / 0.45) + 0.16 * Math.exp(-ga / 1.6)) * (1 - ga / 6.25), 0.5 * Math.min(1, 1.9 * Math.exp(-ga / 2.4) * (1 - ga / 6.25))]); }      // how a glow falls off, by the square of the distance
    function front(d) {                                      // what is kept of a building until then: the parts that face the street, each as three corners and how far out it stands
      if (d.h < 13 || d.w < 9) return null; var F = new Float32Array(d.buf), B = new Uint8Array(d.buf), I8 = new Int8Array(d.buf), P = new Float32Array(d.n * 7 / 3), n = 0, t; for (t = 0; t < d.n; t += 3) {
        var a = d.ix[t] * 10, id = B[a * 4 + 28]; if ((id > 5 && id !== 9 && id !== 10 && id !== 15) || I8[a * 4 + 14] < 70) continue;
        var b = d.ix[t + 1] * 10, c = d.ix[t + 2] * 10, z = (F[a + 2] + F[b + 2] + F[c + 2]) / 3; if (z < -3 || z > 6 || (F[a + 1] < 7 && F[b + 1] < 7 && F[c + 1] < 7)) continue;
        P[n] = F[a]; P[n + 1] = F[a + 1]; P[n + 2] = F[b]; P[n + 3] = F[b + 1]; P[n + 4] = F[c]; P[n + 5] = F[c + 1]; P[n + 6] = z; n += 7;
      }
      return n < 420 ? null : { name: d.name, w: d.w, h: d.h, lights: d.lights, parts: P.slice(0, n) };
    }
    function* facade(m, d) {                                 // rests at every yield, so that no frame has to wait for it
      var P = d.parts, W = d.w + 2, H = clamp(d.h - 7, 20, 76), sx = FN / W, sy = FN / H, tall = d.h - 7 > 76, i, j, k, t, n = 0;
      var Z = relief.fill(-9), went = 0;                               // how far out the front stands at every spot
      for (t = 0; t < P.length; t += 7) {
        if (went > 9000) { went = 0; yield; }
        var ax = (P[t] + 1) * sx, ay = (P[t + 1] - 8) * sy, bx = (P[t + 2] + 1) * sx, by = (P[t + 3] - 8) * sy, cx = (P[t + 4] + 1) * sx, cy = (P[t + 5] - 8) * sy, z = P[t + 6];
        var x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 0.2)), x1 = Math.min(FN - 1, Math.floor(Math.max(ax, bx, cx) + 0.2)), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - 0.2)), y1 = Math.min(FN - 1, Math.floor(Math.max(ay, by, cy) + 0.2)); if (x0 > x1 || y0 > y1) continue; went += 9 + (x1 - x0 + 1) * (y1 - y0 + 1);
        var few = (x1 - x0) * (y1 - y0) < 4, w = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (!w && !few) continue; n += 1;
        for (j = y0; j <= y1; j++) for (i = x0; i <= x1; i++) { var px = i + 0.5, py = j + 0.5, u = ((px - ax) * (cy - ay) - (py - ay) * (cx - ax)) / w, v = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / w; if ((few || (u > -0.02 && v > -0.02 && u + v < 1.02)) && z > Z[j * FN + i]) Z[j * FN + i] = z; }
      }
      if (n < 60) return;
      yield; k = m.slot; if (faces[k]) faces[k].face = 0; faces[k] = m; dirt.fill(0);
      var r = T.random(d.name.length * 131 + Math.round(d.w * 17 + d.h * 5)), out = sheets[0].fill(0), half = FN * FN * 4, far = Math.max(1, Math.round(0.45 * sx)), cop = []; for (j = 0; j < 5 * sy; j++) cop.push(0.55 * Math.exp(-Math.pow(j / sy / 1.7, 2)));
      function drip(i, j, long, much) { var n = Math.round(long * sy), y, o = Z[j * FN + i], wd = 0.10 + 0.07 * r(), side = Math.exp(-Math.pow(1 / sx / wd, 2)), q, s; for (y = 0; y < n && j - y >= 0; y++) { if (Math.abs(Z[(j - y) * FN + i] - o) > 0.2) break; s = much * Math.pow(1 - y / n, 0.8) * Math.min(1, (y + 1) / 2); for (q = -1; q <= 1; q++) if (i + q >= 0 && i + q < FN) if (Math.abs(Z[(j - y) * FN + i + q] - o) < 0.2) dirt[(j - y) * FN + i + q] = Math.max(dirt[(j - y) * FN + i + q], q ? s * side : s); } }
      for (i = 0; i < FN; i++) {
        if (i % 40 === 39) yield;
        var out2 = 0, from = 0, top = -1, s1 = 0, fade = 1; for (j = FN - 1; j >= 0; j--) {
          var o2 = j * FN + i, here = Z[o2], up = j < FN - 1 ? Z[o2 + FN] : tall ? here : -9, s2; s1 *= fade; if (here < -5) continue;
          if (up < -5 && top < 0) top = tall ? 1e4 : j; if (up < here - 0.11) { out[half + o2 * 4 + 2] = 255; if (j) out[half + (o2 - FN) * 4 + 2] = Math.max(out[half + (o2 - FN) * 4 + 2], 90); }
          if (up > here + 0.11) {                              // just under a ledge
            out2 = Math.min(up - here, 4); from = j; s1 = Math.min(0.85, 0.22 + out2 * 0.65); fade = Math.exp(-1 / sy / (0.30 + 0.75 * Math.min(out2, 1.8))); var end = i < far + 1 || i > FN - far - 2 || Z[o2 + FN - far] < here + 0.08 || Z[o2 + FN + far] < here + 0.08; if (end ? r() < 0.55 : r() < 0.045 / sx * 4) drip(i, j, end ? 0.9 + 2.4 * r() * r() : 0.6 + 2.6 * r(), end ? 0.45 + 0.5 * r() : 0.25 + 0.4 * r());
          } else if (out2 && here > Z[from * FN + i] + out2 * 0.8) out2 = s1 = 0;
          s2 = top >= 0 && top - j < cop.length ? cop[top - j] : 0; if (s1 > s2) s2 = s1; if (s2 > dirt[o2]) dirt[o2] = s2; if (out2) out[half + o2 * 4 + 1] = 255 * clamp(2 - (from - j) / sy / (out2 * 1.5), 0, 1);
        }
      }
      for (i = 0; i < FN * FN; i++) out[half + i * 4] = 255 * Math.min(1, dirt[i]);
      yield;
      // the light of its own signs, on a grid half as fine. Points along a neon tube run together into one soft glow a letter or two wide; a shaded lamp throws a pool with a clear upper edge, brightest a couple of feet down
      var G = FN >> 1, gx = sx / 2, gy = sy / 2, lt = null, own = null, low = G, high = -1;
      function lamp(q) {
        var p = q.p, neon = !q.down && p[2] > 0 && p[2] < 0.9; if (!(neon || (q.down && p[2] > 0.5 && p[2] < 4.5)) || p[1] < 8.5) return; lt = lt || new Float32Array(G * G * 4);
        var hh = clamp(q.r * 4.76, 0.7, 1.9), R = neon ? hh * 2.5 : 12, i0 = Math.max(0, Math.floor((p[0] + 1 - R) * gx)), i1 = Math.min(G - 1, Math.ceil((p[0] + 1 + R) * gx)), j0 = Math.max(0, Math.floor((p[1] - 8 - R) * gy)), j1 = Math.min(G - 1, Math.ceil((p[1] - 8 + (neon ? R : 5)) * gy)), i, j, e, w, z2 = p[2] * p[2], to = 256 / (6.25 * hh * hh);
        low = Math.min(low, j0); high = Math.max(high, j1); if (!neon) own = own || new Float32Array(G * G);
        for (j = j0; j <= j1; j++) for (i = i0; i <= i1; i++) {
          var u = (i + 0.5) / gx - 1 - p[0], y = (j + 0.5) / gy + 8 - p[1], o = (j * G + i) * 4; if (neon) { var a = GLOW[(u * u + y * y) * to | 0]; if (!a) continue; e = a[0]; w = a[1]; }
          else { var r2 = u * u + y * y + z2, rr = Math.sqrt(r2), t = clamp((-y / rr - 0.54) / 0.10, 0, 1); e = 150 * t * t * (3 - 2 * t) * p[2] / rr / (r2 + 1.6) * (1 - 0.8 * clamp(-y / 9, 0, 1)) * clamp((7.5 - Math.abs(u)) / 2.5, 0, 1); w = 1 - (u * u + y * y) / 144; if (w <= 0) continue; own[o >> 2] += (q.c[0] + q.c[1] + q.c[2]) * 33 / (r2 + 6) * (0.15 + 0.85 * p[2] / rr) * w * w; w = 0; }
          lt[o] += q.c[0] * e; lt[o + 1] += q.c[1] * e; lt[o + 2] += q.c[2] * e; if (w > lt[o + 3]) lt[o + 3] = w;
        }
      }
      for (i = 0; d.lights && i < d.lights.length; i++) { lamp(d.lights[i]); if (i % 6 === 5) yield; }
      if (lt) {
        var c8 = new Uint8Array(G * G * 4); for (i = low * G * 4; i < (high + 1) * G * 4; i += 4) { if (own) lt[i + 3] = Math.max(lt[i + 3], 0.5 * own[i >> 2] / (own[i >> 2] + 0.30)); if (!lt[i + 3]) continue; for (j = 0; j < 3; j++) c8[i + j] = 245 * Math.sqrt(1 - Math.exp(-lt[i + j] / 3.2)); c8[i + 3] = 255 * lt[i + 3]; }
        yield;
        for (j = Math.max(0, low * 2 - 1); j <= Math.min(FN - 1, high * 2 + 2); j++) { var ja = (j >> 1) * G * 4, jb = clamp((j >> 1) + (j & 1 ? 1 : -1), 0, G - 1) * G * 4; for (i = 0; i < FN; i++) { var ia = (i >> 1) * 4, ib = clamp((i >> 1) + (i & 1 ? 1 : -1), 0, G - 1) * 4, o4 = (j * FN + i) * 4; for (t = 0; t < 4; t++) out[o4 + t] = c8[ja + ia + t] * 9 + (c8[ja + ib + t] + c8[jb + ia + t]) * 3 + c8[jb + ib + t] >> 4; } }
      }
      // smaller and smaller copies, for when the building is far off
      for (var lv = 0, N = FN; lv < 3; lv++, N >>= 1) { yield; var big = sheets[lv], less = sheets[lv + 1], o3 = 0, to = 0; for (j = 0; j < N; j++, o3 += N * 4) for (i = 0; i < N * 2; i++, to++, o3 += i & 3 ? 1 : 5) less[to] = big[o3] + big[o3 + 4] + big[o3 + N * 4] + big[o3 + N * 4 + 4] >> 2; }
      yield; gl.bindTexture(gl.TEXTURE_2D_ARRAY, TX.face); sheets.forEach(function (s, l) { gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, 0, k * 2, FN >> l, FN >> l, 2, gl.RGBA, gl.UNSIGNED_BYTE, s); }); m.face = k + 1; m.faceAt = performance.now(); faceM.set([-1, 8, 1 / W, 1 / H], k * 4);
    }
    // Which building gets its pictures next: the nearest one that stands on the street, once it is no more than 300 yards ahead. It is done a thousandth of a second at a time, long before anybody can make
    // them out; three when the ball has only just come there. Buildings that only ever stand behind others do without
    function paint(oz) {
      var t = performance.now(); do {
        if (job) { if (job.next().done) job = null; continue; }
        var best = null, d = 260, i, k; later = later.filter(function (q) { var m = q[0], g; if (m.count && m.data[0] < -75) return false; if (items[m.name] !== m) return clock - m.used < 900; g = m.count ? Math.abs(m.data[2] - oz - 40) : 1e8; if (g < d) { d = g; best = q; } return true; }); if (!best) return;
        for (k = 0; k < FACES && faces[k] && items[faces[k].name] === faces[k]; k++); if (k === FACES) { for (k = 0, i = 1; i < FACES; i++) if (faces[i].used < faces[k].used) k = i; if (faces[k].used > clock - 60) return; }
        later.splice(later.indexOf(best), 1); best[0].slot = k; job = facade(best[0], best[1]); most = d < 110 ? 3 : 1;
      } while (performance.now() - t < most);
    }

    // The workshop. h.work: { at: street-work.js, files: [{ at, light }] }. Without it (the viewer, or a browser that will not
    // start one) models are built here, a few at a time.
    var work = null, done = [], asked = {}, lost = [], patches = {}, held = 0, clock = 0, again = 4000; S.sizes = T.sizes();
    S.stop = function () { if (work) work.terminate(); work = null; }; if (h.work) T.sheet.jobs.length = 0;
    if (h.work && (typeof OffscreenCanvas !== "function" || typeof Worker !== "function")) byHand(); else if (h.work) try {      // the workshop paints pictures of its own, which takes a browser from 2023 or later
      var was = early; early = null; if (was && was.bad) throw was.bad; work = was ? was.w : crew(h.work.at); work.postMessage(was ? { letters: "soon" } : { files: h.work.files, letters: h.work.letters ? "soon" : null }); if (h.work.letters) h.work.letters(T.face, function (r) { if (work) work.postMessage({ letters: r }); S.fonts(); });
      work.onmessage = function (e) { var d = e.data; if (d.again) { S.sent = null; return; } if (d.missing && work) { console.warn("no " + d.missing); work.terminate(); work = null; byHand(); return; } if (d.line) S.line = d.line; else if (d.sizes) { for (var k in d.sizes) S.sizes[k] = d.sizes[k]; S.ready = 1; } else if (d.made) { asked[d.made.name] = 1; done.push(d.made); } else if (window.console) console.warn("could not build " + d.failed, d.why); if (d.made) again = 4000; else if (d.failed) { setTimeout(function () { S.sent = null; }, again); again = Math.min(60000, again * 2); } };
      work.onerror = function (e) { if (e.preventDefault) e.preventDefault(); if (!S.ready) { work = null; byHand(); } }; if (was) was.said.forEach(function (e) { if (work) work.onmessage(e); });
    } catch (e) { work = null; byHand(); } else S.ready = 1;
    // No workshop, on an older phone say: the same files, each brought in the ordinary way when something in it is first wanted. (Not town.js: the page has it, and a second one would forget every model.)
    var from = {}, sent = {};
    function plain(f) { return f.at.split("/").pop().split("?")[0]; }
    function bring(list, then) { var u = list.shift(), el; if (!u) return then(); el = document.createElement("script"); el.src = u; el.onload = el.onerror = function () { bring(list, then); }; document.head.appendChild(el); }
    function byHand() {
      var files = h.work.files.filter(function (f) { return plain(f) !== "town.js"; }), first = files.filter(function (f) { return plain(f) === "town-index.js"; });
      bring(first.map(function (f) { return f.at; }), function () {
        files.forEach(function (f) { var l = (window.RCTownIndex || {})[plain(f)], k; if (l) for (k in l) { from[k] = f; S.sizes[k] = l[k]; } }); S.ready = 1;
      });
    }
    function here(name) { var f = from[name]; if (T.models[name] || !f) return true; if (!sent[f.at]) { sent[f.at] = 1; bring([f.light, f.at].filter(Boolean), function () { if (!T.models[name]) { setTimeout(function () { delete sent[f.at]; }, 8000); return; } light = window.RCTownLight || light; for (var k in from) if (from[k] === f) delete from[k]; }); } return false; }
    function build(name) { return T.models[name] ? take(T.pack(name, light[name])) : null; }
    S.get = function (name) { var m = items[name]; if (!m) { m = build(name); flush(); } return m; };
    S.has = function (name) { return !!items[name]; };
    S.redo = function (name) { if (items[name]) drop(items[name]); return S.get(name); };
    // Say what will be wanted, nearest first, well before it is seen; then give work() a moment of every frame. Anything not on
    // the list is let go once the models and their signs together pass `room` bytes.
    S.ask = function (names) {
      want = names.filter(function (n, i) { return !items[n] && !soon[n] && S.sizes[n] && names.indexOf(n) === i; });
      if (work) { var send = want.filter(function (n) { return !asked[n]; }), key = send.join(); if (send.length && (key !== S.sent || lost.length)) { S.sent = key; work.postMessage({ want: send, lost: lost }); lost = []; } }
      if (held > S.room) Object.keys(items).map(function (k) { return items[k]; }).filter(function (m) { return names.indexOf(m.name) < 0 && clock - m.used > 90; }).sort(function (a, b) { return a.used - b.used; }).some(function (m) { drop(m); return held < S.room * 0.8; });
    };
    // What stands on the field (town-gear.js, drawn by flight-view.js) is wanted all the time: it heads every list and is never let go.
    S.gear = []; var askTown = S.ask; S.ask = function (names) { askTown(S.gear.concat(names)); };
    S.room = h.small ? 80e6 : 340e6;                       // with the sheets of the signs, which used to be one large one beside this
    S.work = function (ms) {
      var t = performance.now(), n, d, j, b; clock += 1; n = signs(t + ms);
      while (done.length && S.painted >= T.sheet.jobs.length && (!n || performance.now() - t < ms)) {
        d = done.shift();
        d.jobs.forEach(function (j) { var t = j.q.tape, p = t && t.length === 1 && t[0][0] === "drawImage" && t[0][1][0]; if (t) j.q.draw = replay(t); if (p && p.close) j.pic = p; }); if (items[d.name]) drop(items[d.name]); take(d); j = T.sheet.jobs; n += 1;
        if (j.length > 6000) { b = 0; T.sheet.jobs = j.filter(function (q, i) { if (!q.gone && i < S.painted) b += 1; return !q.gone; }); S.painted = b; }
        if (performance.now() - t < ms) signs(t + ms);
      }
      if (!work && S.ready) while (want.length && S.painted >= T.sheet.jobs.length && (!n || performance.now() - t < ms)) { for (d = 0; d < want.length && !here(want[d]);) d += 1; if (d === want.length) break; build(want.splice(d, 1)[0]); n += 1; if (performance.now() - t < ms) signs(t + ms); }
      settle(false); return want.length;
    };

    // How far a model that has just come is up. Each frame has one time for all of them
    S.rise = function () { var t = performance.now(), n, m; for (n in items) { m = items[n]; if (S.hush && m.face) m.faceAt = -1e6; if (m.up !== 1) m.up = S.still || S.hush ? 1 : clamp((t - m.born) / (m.long || 800), 0.002, 1); } };
    S.clear = function () { S.rise(); S.lack = 0; queue.length = 0; lamps.length = 0; halos.length = 0; earthN = 0; pools.length = 0; dotN = 0; };
    // a stretch of ground: kind as listed over EARTH_V, k one number of its own (where the brick edging starts, or how many leaves lie on a lawn)
    S.earth = function (x0, x1, z0, z1, y, kind, k, y1) { if (y > -0.01 && y < 0.02) { if (!kind || kind === 2) x0 -= 0.5; if (!kind || kind > 6) y += 0.036; } if ((earthN + 6) * 6 > earth.length) return; var c = [[x0, y, z0], [x0, y, z1], [x1, y1 === undefined ? y : y1, z1], [x0, y, z0], [x1, y1 === undefined ? y : y1, z1], [x1, y1 === undefined ? y : y1, z0]]; c.forEach(function (p) { var o = earthN++ * 6; earth[o] = p[0]; earth[o + 1] = p[1]; earth[o + 2] = p[2]; earth[o + 3] = kind; earth[o + 4] = k || 0; earth[o + 5] = 0; }); };
    S.road = [-44.5, -36.2];
    // Put a model down. x, z: where its front left corner stands. q: turn (degrees), s (size, 1 is life size), y, seed, dim, light [r, g, b]
    S.add = function (name, x, z, q) { var m = items[name]; if (!m) return null; m.used = clock; q = q || {}; var f = (q.f === undefined ? 1 : q.f) * m.up; if (f <= 0) return null; var a = (q.turn || 0) * Math.PI / 180, s = (q.s || 1) / 3; queue.push(m); if ((m.count + 1) * 16 > m.data.length) { var d = new Float32Array(m.data.length * 2); d.set(m.data); m.data = d; } var e = m.data, o = m.count++ * 16, li = q.light || [0, 0, 0]; e[o] = x; e[o + 1] = q.y || 0; e[o + 2] = z; e[o + 3] = s; e[o + 4] = Math.cos(a); e[o + 5] = Math.sin(a); e[o + 6] = q.dim === undefined ? 1 : q.dim; e[o + 7] = q.seed || 0; e[o + 8] = li[0]; e[o + 9] = li[1]; e[o + 10] = li[2]; e[o + 11] = (q.k || 0) + (f < 1 ? 0.4 * (1 - f) : 0); e[o + 12] = q.phase || 0; e[o + 13] = q.swing || 0; e[o + 14] = q.wave || 0; e[o + 15] = q.spin || 0; if (m.pool && q.dim !== 0) pools.push([m, x, z, s, Math.cos(a), Math.sin(a), q.dim === undefined ? 1 : q.dim, f]); return m; };
    // Only the light it throws on the ground and the walls: the thing itself has left the picture, its light has not
    S.spill = function (name, x, z, q) { var m = items[name], a = (q.turn || 0) * Math.PI / 180, f = m ? (q.f === undefined ? 1 : q.f) * m.up : 0; if (f <= 0 || !m.pool || q.dim === 0) return; m.used = clock; pools.push([m, x, z, (q.s || 1) / 3, Math.cos(a), Math.sin(a), q.dim === undefined ? 1 : q.dim, f]); };
    S.lamp = function (x, y, z, c, down, away) { lamps.push([x, y, z, c, down ? 1 : 0, away]); }; S.lit = [];
    S.world = function (p, x, z, q) { q = q || {}; var a = (q.turn || 0) * Math.PI / 180, s = (q.s || 1) / 3, c = Math.cos(a), n = Math.sin(a); return [x + s * (p[2] * c - p[0] * n), (q.y || 0) + p[1] * s, z + s * (p[2] * n + p[0] * c)]; };
    var lit = { oz: 1e9, d: 0 };
    // oz: the camera's z; everything goes to the card relative to it. First begin (the light map), then draw into the picture.
    S.begin = function (L, oz) {
      var i, o, z0 = Math.floor((oz - 70) / TEXEL) * TEXEL - oz, d; for (i = 0; i < earthN; i++) earth[i * 6 + 2] -= oz; strM = [z0, BACK, 1 / (MW * TEXEL), 1 / (MH * TEXEL)];
      gl.bindFramebuffer(gl.FRAMEBUFFER, map.f); gl.viewport(0, 0, MW, MH); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); feet(oz, L); banks(oz, L.uSnow);      // the last number of the map adds up how much sky is shut out: it starts from nothing
      if (pools.length) { d = new Float32Array(pools.length * 16); pools.forEach(function (q, k) { o = k * 16; var m = q[0], p = m.pool; d.set([q[1], m.red || 0, q[2] - oz, q[3], q[4], q[5], q[6] * (q[7] === undefined ? 1 : q[7]), (1 + (m.deep || 0)) * (q[7] === undefined ? 1 : q[7]) - 1, m.plot[0], m.wide ? m.plot[1] : m.plot[0] + (p.w - 1) * GRID, m.plot[2], m.wide ? m.plot[3] : m.plot[2] + (p.h - 1) * GRID, (p.x + 0.5) / PS, (p.y + 0.5) / PS, (p.x + p.w - 0.5) / PS, (p.y + p.h - 0.5) / PS], o); });
        gl.useProgram(P.pool.p); h.set(P.pool, "uStrM", strM); h.bindTex(P.pool, "uPools", TX.pools, 0); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(pv); gl.bindBuffer(gl.ARRAY_BUFFER, pi); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, pools.length); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); }
      S.oz = oz % 6000;                                        // where along the road the camera is: what the windows mirror stays put as the ball goes by
      paint(oz);
      var tf = performance.now(); queue.forEach(function (m) { if (m.face) for (i = 0; i < m.count; i++) m.data[i * 16 + 12] = m.face + (S.still ? 0.47 : 0.47 * clamp((tf - m.faceAt) / 900, 0, 1)); });      // which small pictures are this building's
      S.lit = shining(lamps, oz, lit); lampN = S.lit.length; for (i = 0; i < lampN; i++) { o = S.lit[i]; lampP[i * 4] = o[0]; lampP[i * 4 + 1] = o[1]; lampP[i * 4 + 2] = o[2] - oz; lampP[i * 4 + 3] = o[4]; lampC[i * 3] = o[3][0]; lampC[i * 3 + 1] = o[3][1]; lampC[i * 3 + 2] = o[3][2]; }
      var wet = turned; if (turned) { turned -= 1; reflecting(L, oz); } S.seen = []; queue.forEach(function (m) { if (S.seen.indexOf(m) < 0) { S.seen.push(m); if (m.nf) split(m, wet ? m.far || 0 : 0, L.uCam[0], oz); } }); S.seen.forEach(function (m) { for (i = 0; i < m.count; i++) m.data[i * 16 + 2] -= oz; gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); gl.bufferData(gl.ARRAY_BUFFER, m.data.subarray(0, m.count * 16), gl.DYNAMIC_DRAW); });
    };
    // What stands farther off than the smallest parts of it can be seen comes last in its rows, and is drawn from the shorter list
    function split(m, a, cx, oz) { var e = m.data, lim = m.fd * (S.sharp || 9), i, j, t, x, z; for (i = a; i < m.count; i++) { x = e[i * 16] - cx; z = e[i * 16 + 2] - oz; if (x * x + z * z > lim * lim) continue; if (i !== a) for (j = 0; j < 16; j++) { t = e[a * 16 + j]; e[a * 16 + j] = e[i * 16 + j]; e[i * 16 + j] = t; } a += 1; } m.near = a; }
    function rows(m, a) { gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); for (var i = 0; i < 4; i++) gl.vertexAttribPointer(6 + i, 4, gl.FLOAT, false, 64, a * 64 + i * 16); }
    function own(m) { if (m.board) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, m.board.t); } }      // its own signs
    function solid(L, flip) {
      var p = P.town, u; gl.useProgram(p.p); for (u in L) h.set(p, u, L[u]); if (p.u.uLamp) gl.uniform4fv(p.u.uLamp.at, lampP); if (p.u.uLampC) gl.uniform3fv(p.u.uLampC.at, lampC); h.set(p, "uLamps", lampN); h.set(p, "uFlip", flip ? 1 : 0); h.set(p, "uStrM", strM); h.bindTex(p, "uSheet", NONE, 0); h.bindTex(p, "uSh", L.shadow, 1); h.bindTex(p, "uRooms", TX.rooms, 2); h.bindTex(p, "uFolks", L.pats, 3); h.bindTex(p, "uStreet", map.t, 4); h.bindTex(p, "uLeaf", TX.leaf, 5);
      h.set(p, "uZ", S.oz || 0); h.bindTex(p, "uGrit", TX.grit, 6);
      h.set(p, "uPane", 0);
      if (p.u.uFaceM) gl.uniform4fv(p.u.uFaceM.at, faceM); if (p.u.uFace) { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D_ARRAY, TX.face); gl.uniform1i(p.u.uFace.at, 7); }
      S.seen.forEach(function (m) { if (!m.n) return; gl.bindVertexArray(m.vao); own(m); var a = !m.nf ? m.count : flip ? 0 : m.near; if (a) gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, a); if (a < m.count) { if (a) rows(m, a); gl.drawElementsInstanced(gl.TRIANGLES, m.nf, gl.UNSIGNED_INT, (m.n + m.nb) * 4, m.count - a); if (a) rows(m, 0); } stats.tris += (m.n * a + m.nf * (m.count - a)) / 3; stats.draws += 1; });
      h.set(p, "uPane", 1);                                    // from here on what is drawn is seen through
      if (S.seen.some(function (m) { return m.nb; })) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, flip ? gl.ONE : gl.ZERO, gl.ONE); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2); S.seen.forEach(function (m) { if (m.nb) { gl.bindVertexArray(m.vao); own(m); gl.drawElementsInstanced(gl.TRIANGLES, m.nb, gl.UNSIGNED_INT, m.n * 4, m.count); } }); gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND); }
    }
    // the street seen upside down, for the pavement and the river: a small picture of its own, and the drawn-out copies made from it
    S.mirror = function (L, w, hh) {
      if (!mir || mir.w !== w || mir.h !== hh) { if (mir) { gl.deleteTexture(mir.t); gl.deleteRenderbuffer(mir.d); gl.deleteFramebuffer(mir.f); } mir = { w: w, h: hh, t: gl.createTexture(), d: gl.createRenderbuffer(), f: gl.createFramebuffer() }; gl.bindTexture(gl.TEXTURE_2D, mir.t); gl.texImage2D(gl.TEXTURE_2D, 0, h.hdr ? gl.RGBA16F : gl.RGBA8, w, hh, 0, gl.RGBA, h.hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null); line(); gl.bindRenderbuffer(gl.RENDERBUFFER, mir.d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, hh); gl.bindFramebuffer(gl.FRAMEBUFFER, mir.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mir.t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, mir.d); }
      turned = 2; if (show <= 0) return; var all = S.seen;
      gl.bindFramebuffer(gl.FRAMEBUFFER, mir.f); gl.viewport(0, 0, w, hh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      S.seen = all.filter(function (m) { m.whole = m.count; m.count = Math.min(m.count, m.far || 0); return m.count; }); if (S.seen.length) solid(L, true); S.seen = all; all.forEach(function (m) { m.count = m.whole; }); draw_out(L, w, hh); S.mirrored = true;
    };
    // the small copies: 0 as it is, 1 drawn out the way a wet street shows it, 2 like a dry one, 3 like the river. The lists say how much counts from how far off, every so many points; smear looks halfway between
    // two points and then two on, so that each point counts once: with gaps between the looks a lamp becomes a row of bars on dry asphalt and a ladder of blocks on wet
    var soft = [], softW = 0, softH = 0, taps = new Float32Array(72), DRY = [0.22, 0.46, 0.75, 0.97, 0.97, 0.75, 0.46, 0.22], SIDE = [0.12, 0.45, 1, 0.45, 0.12],
      WET = [0.03, 0.05, 0.08, 0.13, 0.17, 0.21, 0.25, 0.30, 0.36, 0.42, 0.49, 0.56, 0.64, 0.73, 0.82, 0.92, 1, 1, 0.98, 0.82, 0.62, 0.41, 0.20, 0.10],
      RIVER = [0.06, 0.13, 0.24, 0.38, 0.52, 0.66, 0.78, 0.89, 0.98, 1, 1, 0.96, 0.92, 0.87, 0.81, 0.75, 0.68, 0.61, 0.54, 0.46, 0.37, 0.27, 0.17, 0.08];
    function onto(p, k, from) { gl.bindFramebuffer(gl.FRAMEBUFFER, soft[k].f); gl.useProgram(p.p); h.set(p, "uInv", [1 / softW, 1 / softH]); h.bindTex(p, "uFrom", from, 0); }
    function smear(from, to, list, start, step, side, gain) { for (var i = 0, q = Math.floor(start - step) + 0.5, e, j, a; q < start + step * list.length; i++, q += 2) { e = (q - start) / step; j = Math.floor(e); a = list[j] || 0; taps[i * 3] = side ? q / softW : 0; taps[i * 3 + 1] = side ? 0 : q / softH; taps[i * 3 + 2] = a + ((list[j + 1] || 0) - a) * (e - j); } onto(P.smear, to, soft[from].t); h.set(P.smear, "uTap", taps); h.set(P.smear, "uN", i); h.set(P.smear, "uGain", gain); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    function draw_out(L, w, hh) {
      var a = Math.max(8, w >> 1), b = Math.max(8, hh >> 2), i; if (a !== softW || b !== softH) { soft.forEach(function (q) { gl.deleteTexture(q.t); gl.deleteFramebuffer(q.f); }); softW = a; softH = b; soft = [0, 1, 2, 3].map(function () { var q = { t: gl.createTexture(), f: gl.createFramebuffer() }; gl.bindTexture(gl.TEXTURE_2D, q.t); gl.texImage2D(gl.TEXTURE_2D, 0, h.hdr ? gl.RGBA16F : gl.RGBA8, a, b, 0, gl.RGBA, h.hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null); line(); gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, q.t, 0); return q; }); }
      gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, a, b); gl.bindVertexArray(none); onto(P.soft, 0, mir.t); h.set(P.soft, "uFine", [1 / w, 2 / hh]); h.set(P.soft, "uLift", 1.6 + 1.2 * L.uRain); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (dotN) { for (i = 0; i < dotN; i++) dots[i * 8 + 2] -= camZ; onto(P.spot, 0, mir.t); h.set(P.spot, "uVP", L.uVP); h.set(P.spot, "uCam", L.uCam); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(gv); gl.bindBuffer(gl.ARRAY_BUFFER, gi); gl.bufferData(gl.ARRAY_BUFFER, dots.subarray(0, dotN * 8), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, dotN); gl.disable(gl.BLEND); gl.bindVertexArray(none); }
      smear(0, 1, WET, -28.8, 1.6, 0, 0.10); if (L.uRain < 0.9) smear(1, 2, DRY, -10.5, 3, 1, 0); else smear(1, 2, SIDE, -2, 1, 1, 0); if (deep > 0) smear(0, 3, RIVER, -12.8, 1.6, 0, 2.2);
      gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(null);
    }
    S.draw = function (L, oz, w, hh) {
      if (S.seen.length) solid(L, false); if (!earthN) return; var p = P.earth, u; gl.useProgram(p.p); for (u in L) h.set(p, u, L[u]); h.set(p, "uZ", oz % 6000); h.set(p, "uOff", 0); h.set(p, "uStrM", strM); h.set(p, "uPx", [1 / w, 1 / hh]); h.set(p, "uMir", S.mirrored ? show : 0); h.set(p, "uRoad0", S.road[0]); h.set(p, "uRoad1", S.road[1]); h.bindTex(p, "uStreet", map.t, 0); h.bindTex(p, "uSh", L.shadow, 1); h.bindTex(p, "uGrass", L.grass, 2); h.bindTex(p, "uMirror", S.mirrored ? mir.t : NONE, 3); h.set(p, "uDeep", S.mirrored ? Math.min(show, deep) : 0); h.bindTex(p, "uWetM", S.mirrored ? soft[L.uRain < 0.9 ? 1 : 2].t : NONE, 4); h.bindTex(p, "uDryM", S.mirrored ? soft[2].t : NONE, 5); h.bindTex(p, "uRivM", S.mirrored ? soft[3].t : NONE, 6);
      gl.bindVertexArray(ev); gl.bindBuffer(gl.ARRAY_BUFFER, eb0); gl.bufferData(gl.ARRAY_BUFFER, earth.subarray(0, earthN * 6), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, earthN);
      if (heapN) { h.set(p, "uOff", heapAt - oz); gl.bindVertexArray(hv); gl.drawArrays(gl.TRIANGLES, 0, heapN); h.set(p, "uOff", 0); }
      if (verge[1] > verge[0]) tufts(p, oz);
    };
    S.end = function () { S.seen.forEach(function (m) { m.count = 0; }); S.seen = []; S.mirrored = false; queue.length = 0; gl.bindVertexArray(null); };
    // Whoever is at the fence stands between us and the wet street, not beyond it, so he never shows in it upside down: that picture is made without them (twenty things less to draw)
    S.mirror = (function (whole) { return function () { var all = S.seen; S.seen = all.filter(function (m) { return !/^(rail|look)-[a-z]$/.test(m.name); }); whole.apply(S, arguments); S.seen = all; }; })(S.mirror);
    S.stats = stats; S.items = items; return S;
  }
  // The game's page says in data-town where the models are, so the workshop is opened as soon as this file has come, while the rest of the page is still on its way. make() takes it over.
  // soon(names): what every punt needs and has nothing written on it (a model, or a file for all that is in it), fetched and built while the page is busy making its first picture
  // The workshops: two of them where there are processors to spare, though from here they look like one. Every file of models belongs to one of the two from the first time that something in it is wanted
  // (to the one with less to do just then).
  function crew(at) {
    var n = (navigator.hardwareConcurrency || 2) >= 4 ? 2 : 1, ws = [], from = null, own = {}, kept = [], first = [], last = [], c = { onmessage: null, onerror: null }, i;
    // One of the two that cannot start, or falls over, leaves everything to the other. The page is told to say once more what it wants
    function quit(w) {
      if (n < 2) return false; n = 1; w.onmessage = w.onerror = null; try { w.terminate(); } catch (e) { /* it is gone already */ } ws = ws.filter(function (o) { return o !== w; }); own = {}; last = [];
      if (first.length && !from) ws[0].postMessage({ want: first, bare: true }); hear({ data: { again: true } }); return true;
    }
    function file(name) { return (from && from[name] || name).split("/").pop().split("?")[0]; }
    function hear(e) { if (c.onmessage) c.onmessage(e); }
    function hire(i) {
      var w = new Worker(at); ws.push(w); w.onerror = function (e) { if (quit(w)) { if (e.preventDefault) e.preventDefault(); } else if (c.onerror) c.onerror(e); };
      w.onmessage = function (e) { if (e.data.missing && quit(w)) return; if (e.data.failed) last = []; if (!e.data.sizes) return hear(e); if (from) return; from = e.data.from || {}; first.forEach(function (x) { own[file(x)] = 0; }); hear(e); kept.splice(0).forEach(c.postMessage); };
    }
    c.terminate = function () { ws.forEach(function (w) { w.terminate(); }); };
    c.postMessage = function (d) {
      if (d.want && !from && !d.bare) { kept = [d]; return; }
      if (d.want && !from) { first = first.concat(d.want); ws[0].postMessage(d); return; }
      if (!d.want) { ws.forEach(function (w, i) { var q = {}, k; for (k in d) q[k] = d[k]; if (d.files) q.slow = poor(); w.postMessage(q); }); return; }
      var to = ws.map(function () { return { want: [], lost: [], bare: d.bare }; });
      function his(x) { var f = file(x), k; if (own[f] === undefined) for (own[f] = 0, k = 1; k < n; k++) if (to[k].want.length < to[own[f]].want.length) own[f] = k; return to[own[f]]; }
      d.want.forEach(function (x) { his(x).want.push(x); }); (d.lost || []).forEach(function (x) { his(x).lost.push(x); });
      to.forEach(function (q, k) { var s = q.want.join(); if (s === last[k] && !q.lost.length) return; last[k] = s; ws[k].postMessage(q); });
    };
    for (i = 0; i < n; i++) hire(i); return c;
  }
  // Is the line a poor one, under four megabits a second or so? The page's own larger files tell, if it had to fetch them at all
  function poor() {
    var best = 0, l, i, k; try { l = performance.getEntriesByType("resource"); for (i = 0; i < l.length; i++) { k = l[i].responseEnd - l[i].responseStart; if (l[i].transferSize > 30000 && k > 0) best = Math.max(best, l[i].transferSize / k); } } catch (e) { return false; }
    return best > 0 && best < 450;
  }
  var early = null;
  (function () {
    var el = typeof document === "object" && document.getElementById && document.getElementById("game"), l = el && el.getAttribute && el.getAttribute("data-town"), me; if (!l || typeof OffscreenCanvas !== "function" || typeof Worker !== "function") return; l = l.split("|");
    try { me = { w: crew(l[0]), said: [], bad: null }; me.w.onmessage = function (e) { me.said.push(e); }; me.w.onerror = function (e) { if (e.preventDefault) e.preventDefault(); me.bad = e; }; me.w.postMessage({ files: l.slice(1).map(function (f) { f = f.split(" "); return { at: f[0], light: f[1] || "" }; }), letters: "wait" }); early = me; } catch (e) { early = null; }
  })();
  window.RCStreet = { make: make, soon: function (names) { if (early) early.w.postMessage({ want: names, bare: true }); } };
})();
