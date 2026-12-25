// Camera and lighting for one 40-second, two-lap long take.
#include "lens.h"
void universe(){
 V base=mix({12,18,43},{4,9,29},night),glimmer=mix({111,64,77},{22,45,92},night);
 float yaw=t*tau/40;
 for(int y=0;y<h;y++){
   float u=y/float(h);
   V c=mix(base,glimmer,.7f*ramp(.1,.62,u));
   c=mix(c,{12,13,36},ramp(.61,.98,u));
   for(int x=0;x<w;x+=8){
    float q=float(x)/w;
    float ribbon=u-.49f+.29f*sinf(4*q+.52f*sinf(yaw))+.043f*sinf(q*12+2*yaw);
    float a=.018f/(.018f+ribbon*ribbon);
    V band=mix({30,22,52},{15,59,82},q);
    float vapor=.45f+.18f*sinf(q*13+u*6+yaw)+.12f*sinf(q*34-u*26+yaw)+.11f*cosf(q*23+u*57-yaw*2)+.06f*cosf(144*q+59*u+yaw);
    V mist=mix(V{115,51,106},V{13,108,155},.5f+.5f*cosf(6*q+yaw));
    fill_n(col.data()+y*w+x,min(8,w-x),pack(c*.72f+band*(a*.40f)+mist*(a*vapor*.8f)));
   }
 }
 // A fixed star sphere provides an inertial reference while the track banks.
 seed=280723;
 for(int i=0;i<23200;i++){
   V v={rr(-1,1),rr(-1,1),rr(-1,1)};
   float pulse=.72f+.27f*sinf(yaw*(1+i%4)+i);
   float size=rr(.33,1.36);
   if(v.dot(v)>1||dir.dot(v)<.01f)continue;
   auto a=project(eye+v*100);
   if(a.x<0||a.x>=w||a.y<0||a.y>=h)continue;
   float k=(w/1920.f)*size*(i%13==0?2.14f:1);
   V tint=i%3?V{188,211,255}:V{255,209,156};
   for(int j=max(0,int(a.y-k-1));j<min(h,int(a.y+k+2));j++)
    for(int l=max(0,int(a.x-k-1));l<min(w,int(a.x+k+2));l++){
     float d=sq(j+.5f-a.y)+sq(l+.5f-a.x);
     col[j*w+l]=pack(rgb(col[j*w+l])+tint*(sat(k+.46f-sqrtf(d))*pulse));
    }
   if(i%21==0)lights.push_back({a.x/SS,a.y/SS,W*.011f,tint*.24f,999});
 }
}
void orrery(){
 raw=true;
 // Suspended sun and moon. Small brass ticks and thin orbital markings.
 V E=eye.unit(),X=right,Y=up;
 for(int side:{1,-1}){
  V p={2.38f*side,2.72f*side,0};
  float vanish=1-ramp(33.8,35.1,t)*ramp(38.7,37.9,t);
  if(vanish<.001f)continue;
  float r=vanish*(side>0?1.34f:1.14f)*(.37f+.63f*wide)*ramp(.2,5.2,sqrtf((eye-p).dot(eye-p)));
  Col c=side>0?0xffc04c:0xbddcff;
  auto polar=[&](float a,float rr){return p+(X*cosf(a)+Y*sinf(a))*rr;};
  for(int i=0;i<96;i++){
   float a=tau*i/96+side*t*tau/40,b=a+tau/96;
   for(float rr:{1.16f,1.78f}){
    float radius=rr*r;
    quad(polar(a,radius),polar(a,radius+.025f),polar(b,radius+.025f),polar(b,radius),shade(c,rr>1.3?.44f:.8f)|lit);
   }
   if(i%3==0){
    float lo=r*1.27f,hi=r*(i%12?1.42f:1.65f);
    face(polar(a-.033f,lo),polar(a,hi),polar(a+.033f,lo),c|lit);
   }
   for(int j=0;j<7;j++){
    float v=j/7.f,u=(j+1)/7.f;
    Col m=pack(mix(rgb(c),{255,254,226},side>0?.99f-.72f*v*v:.93f-.59f*v*v))|lit;
    quad(polar(a,r*v),polar(b,r*v),polar(b,r*u),polar(a,r*u),m);
   }
  }
  if(side<0){
    // Inset dark blue lunar disc leaves a silver crescent.
    V offset=(X*.302f+Y*.185f)*r-dir*(.017f*r);
    for(int i=0;i<64;i++) {
      float a=tau*i/64,b=a+tau/64;
      face(p+offset,polar(a,.754f*r)+offset,polar(b,.754f*r)+offset,0x21355c|lit);
    }
  }
  glow(p.x,p.y,p.z,r*5.4f,c,side>0?.50:.28);
 }
 raw=false;
}
void camera(){
 float d=bend(center);
 float a=t>28?t-40:t;
 wide=ramp(-2.76f,-.12f,a)*ramp(5.03f,.52f,a);
 turn=1-ramp(3,17,fabsf(d));
 night=ramp(17,21,t)*ramp(38.7,35,t);
 float phase=t*tau/40;
 float u=center-.18f+.66f*sinf(phase*4);
 Basis B=basis(u);
 float elev=.305f+.062f*cosf(3*phase)+turn*(t>30?.33f:.47f);
 dust=ramp(9,11,t)*ramp(13.7,12,t);
 mystic=ramp(12,14,t)*ramp(17,15,t);
 float near=1.65f*ramp(9,11.5,t)*ramp(17.2,14.8,t);
 float dist=15.45f+.8f*cosf(phase*4)+turn*3.51f-near;
 V focus=B.origin+B.n*2.14f+B.b*(.22f+road(u)*.29f);
 V delta=B.n*sinf(elev)+B.b*cosf(elev);
 float yaw=-.19f+a*.30f, tilt=.483f+.073f*sinf(.96f*a);
 V homeDir={sinf(yaw)*cosf(tilt),sinf(tilt),cosf(yaw)*cosf(tilt)};
 V view=delta*dist-B.along*(1.7f+turn*4.1f);
 V wideEye=homeDir*62;
 // Exit via an overhead arc. Keep clear of the underside and the two lights.
 float lift=4*wide*(1-wide);
 eye=mix(focus+view,wideEye,wide)+V{0,10.f,1.f}*lift*(t>30?1.f:.19f);
 focus=mix(focus,{0,.12f,2.f},wide);
 dir=(focus-eye).unit();
 V tangent=mix(B.along,V{1,0,0},wide);
 right=(tangent-dir*tangent.dot(dir)).unit();
 up=right.cross(dir);
 float bank=.025f*sinf(phase*3)+.57f*turn*sinf(d*.19f)*(1-wide);
 right=right*cosf(bank)+up*sinf(bank);up=right.cross(dir);
 cx=w*(.407f-.017f*wide);cy=h*(.514f-.055f*wide);
 focal=w*(.78f+.172f*wide);
 farShift=wide*60.f+turn*4.f;
 fog=mix(mix({65,53,89},{244,126,60},dust),{36,41,92},night);
}
void finish(){
 // Resolve supersampled surfaces, contact shade and atmospheric falloff.
 for(int y=0;y<H;y++){
  V row=dir+up*((cy-y*SS-.5f)/focal);
  for(int x=0;x<W;x++){
   int i=SS*(y*w+x);
   V c=rgb(col[i]);
   if(SS==2)c=(c+rgb(col[i+1])+rgb(col[i+w])+rgb(col[i+w+1]))*.25f;
   float z=depth[i],oc=0;
   if(z>.022f && !(col[i]&lit)){
     V p=eye+(row+right*((x*SS+.5f-cx)/focal))*(1/z);
     float q=shadeAt(p);
     // Scratch and inlay in world space, locked to the miniature as the camera orbits.
     if(col[i]&metal){
       float g=sinf(7*p.x+11*p.z+4*sinf(p.z*3)+2*sinf(p.x*4));
       float v=.89f+.051f*g+.015f*cosf(83*p.y+11*p.x+82*p.z);
       c=c*v+V{34,29,16}*sq(sq(sq(sq((1+g)*.5f))));
     }else if(col[i]&sand){
       float v=.94f+.048f*sinf(42*p.z+13*sinf(p.x*2));
       c=c*v;
     }else if(!(col[i]&carved)){
       float m=sinf(p.x*47+p.z*9+33*p.y)*cosf(p.y*36+p.z*17);
       c=c*(.98f+.039f*m);
     }
     c=c*V{1-.42f*q,1-.36f*q,1-.24f*q};
   }
   if(z>.008f&&y>14&&y<H-14&&x>14&&x<W-14){
    for(int k:{3,10}){
     int o=k*SS;
     auto ao=[&](int q){float d=depth[i+q]-z;return d>.00032f*k&&d<.003f*k?1.f:0.f;};
     oc+=ao(o)+ao(-o)+ao(o*w)+ao(-o*w);
    }
   }
   float vx=x*(2.f/W)-1,vy=y*(2.f/H)-1;
   c=c*((1.f-.056f*oc)*(1.072f-.168f*vx*vx-.212f*vy*vy));
   c=V{c.x*1.038f-2,c.y*1.04f-3,c.z*1.022f+1};
   auto rolloff=[](float v){float h=max(0.f,v-214);return min(v,214.f)+h/(1+h*.022f);};
   c={rolloff(c.x),rolloff(c.y),rolloff(c.z)};
   int off=3*(y*W+x);
   out[off]=clamp(c.x,0.f,255.f);out[off+1]=clamp(c.y,0.f,255.f);out[off+2]=clamp(c.z,0.f,255.f);
  }
 }
 for(auto &g:lights){
  if(g.x>=0&&g.x<W&&g.y>=0&&g.y<H){
   float z=depth[int(g.y)*w*SS+int(g.x)*SS];
   if(z>0&&1/z<g.near-1.25f)continue;
  }
  float k=1/sq(g.r);
  for(int y=max(0,int(g.y-g.r));y<=min(H-1,int(g.y+g.r));y++){
   float dy=sq(y+.5f-g.y);
   for(int x=max(0,int(g.x-g.r));x<=min(W-1,int(g.x+g.r));x++){
    float d=(dy+sq(x+.5f-g.x))*k;
    float a=sq(max(0.f,1-d))/(1+14*d);
    auto p=&out[3*(y*W+x)];
    p[0]=min(255.f,p[0]+a*g.c.x);p[1]=min(255.f,p[1]+a*g.c.y);p[2]=min(255.f,p[2]+a*g.c.z);
   }
  }
 }
}
void frame(float time){
 t=time;center=progress(t);
 lights.clear();fill(depth.begin(),depth.end(),0.f);
 camera();
 if(!shadow){
   casting=true;
   for(int i=0;i<8;i++){
     ox=22+i%4*16+(i/4)*L;
     auto a=basis(ox);
     lightFor(a.n,a.along,a.b);
     oy=oz=0;scale=1;seed=54227+237*i;
     shadow=shadows.data()+(i/4)*SW*SH;
     float now=t;t=0;
     island(i,-3);
     t=now;
   }
   casting=false;
 }
 ox=oy=oz=0;scale=1;
 universe();orrery();
 deck();
 for(int i=0;i<8;i++){
   ox=22+i%4*16+(i/4)*L;
   auto a=basis(ox);
   lightFor(a.n,a.along,a.b);
   if(dir.dot(a.origin-eye)<-10)continue;
   oy=oz=0;scale=1;seed=54227+237*i;
   island(i,wrap(time-(5.5f+i%4*3.f+(i/4)*18)+6,40)-6);
 }
 ox=oy=oz=0;scale=1;
 players();
 finish();
 printFilm();
}
