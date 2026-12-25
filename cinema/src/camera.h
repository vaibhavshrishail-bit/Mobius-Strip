// The same travelling shot wraps around the strip every 40 seconds.
void background(float u){
 float phase=t*tau/40;
 int j=int(floorf(u)); float f=ramp(.29,.71,u-j);auto &a=R[(j+8)%8],&b=R[(j+9)%8];
 sky=mix(rgb(a.sky),rgb(b.sky),f);haze=mix(rgb(a.haze),rgb(b.haze),f);mtn=mix(rgb(a.mtn),rgb(b.mtn),f);
 for(int y=0;y<h;y++){
  float v=float(y)/h;
  V c=mix(sky,haze,.03f+.97f*ramp(.02,.46,v));
  if(v>.49f)c=mix(c,sky*.43f,ramp(.49,.89,v));
  fill_n(col.data()+y*w,w,pack(c));
 }
 ox=oy=oz=0;scale=1;
 for(int d=-3;d<=3;d++){
  int section=int(floorf(u+.5f))+d;
  seed=87535+((section+8)%8)*723;
  ox=section*tile;
  for(int n=0;n<68;n++){
   float x=rr(-7,7),y=rr(-3,14),z=rr(-22,-9),r=rr(.012,.044);
   float a=sin(phase*(n%4+1)+n);
   if(n%7==0){x+=.63f*a;y+=.34f*cosf(phase*3+n);}
   Screen p=project(pos({x,y,z}));
   if(p.x>0&&p.x<w&&p.y>0&&p.y<h){
    float k=focal*p.w*r*(1+.26f*a);
    Col c=pack(mix(haze,{255,245,213},.66f+.25f*a));
    int L=max(0,int(p.x-k)),U=min(w,int(p.x+k+1));
    for(int i=max(0,int(p.y-k));i<min(h,int(p.y+k+1));i++)for(int l=L;l<U;l++)
      if(sq(l+.5f-p.x)+sq(i+.5f-p.y)<k*k)col[i*w+l]=c;
   }
  }
 }
 // Layered ridgelines surround the board like the walls of a painted theatre.
 for(int layer=0;layer<3;layer++){
  float base=layer==0?-.75f:layer==1?-1.8f:-2.9f;
  for(int ix=0;ix<w;ix++){
   float q=float(ix)/w-.5f,alpha=q+(center*(layer+1)*.0028f)+layer*.36f+.037f*sinf(phase*2);
   float s=sin(tau*alpha/(tile*8*.0028f*(layer+1))*2);
   float u1=alpha*tau/(tile*8*.0028f*(layer+1));
   float top=.29f+layer*.074f+.053f*s+.04f*sinf(5*u1)+.016f*sinf(13*u1)+.007f*sinf(27*u1);
   float bot=.60f+layer*.064f;
   Col c=pack(mix(mtn,haze,.60f-layer*.20f));
   for(int y=max(0,int(h*top));y<min(h,int(bot*h));y++)col[y*w+ix]=c;
  }
 }
}
void finish(){
 // Resolve supersampled surfaces, contact shade and atmospheric falloff.
 for(int y=0;y<H;y++){
  V row=dir+up*((.5f*h-y*SS-1)/focal);
  for(int x=0;x<W;x++){
   int i=SS*(y*w+x);
   V c=rgb(col[i]);
   if(SS==2)c=(c+rgb(col[i+1])+rgb(col[i+w])+rgb(col[i+w+1]))*.25f;
   float z=depth[i],oc=0;
   if(z>.023f&&!(col[i]&lit)){
     V v=eye+(row+right*((x*SS+1-.5f*w)/focal))*(1/z);
     float shadowing=shadeAt(v);
     c=c*V{1-.40f*shadowing,1-.33f*shadowing,1-.21f*shadowing};
     float grade=ramp(3.1f,7.f,-v.z);
     c=mix(c,mtn,.34f*grade);
   }
   if(z>.025f&&y>14&&y<H-14&&x>14&&x<W-14){
    for(int k:{3,10}){
     int o=k*SS;
     auto ao=[&](int q){float d=depth[i+q]-z;return d>.00032f*k&&d<.003f*k?1.f:0.f;};
     oc+=ao(o)+ao(-o)+ao(o*w)+ao(-o*w);
    }
   }
   float vx=x*(2.f/W)-1,vy=y*(2.f/H)-1;
   c=c*((1.f-.056f*oc)*(1.08f-.215f*vx*vx-.275f*vy*vy));
   c=V{c.x*1.038f-3,c.y*1.04f-4,c.z*.995f+1};
   int off=3*(y*W+x);
   out[off]=clamp(c.x,0.f,255.f);out[off+1]=clamp(c.y,0.f,255.f);out[off+2]=clamp(c.z,0.f,255.f);
  }
 }
 for(auto &g:lights){
  float k=1/sq(g.r);
  for(int y=max(0,int(g.y-g.r));y<=min(H-1,int(g.y+g.r));y++){
   float dy=sq(y+.5f-g.y);
   for(int x=max(0,int(g.x-g.r));x<=min(W-1,int(g.x+g.r));x++){
    float d=(dy+sq(x+.5f-g.x))*k;
    float a=sq(max(0.f,1-d))/(1+15*d);
    auto p=&out[3*(y*W+x)];
    p[0]=min(255.f,p[0]+a*g.c.x);p[1]=min(255.f,p[1]+a*g.c.y);p[2]=min(255.f,p[2]+a*g.c.z);
   }
  }
 }
}
void frame(float time){
 t=time;lights.clear();fill(shadow.begin(),shadow.end(),0.f);fill(depth.begin(),depth.end(),0.f);
 float u=(time-2.5f)*.2f,phase=time*tau/40;
 center=(u-.048f*sinf(u*tau))*tile;origin=int(center*48)-SW/2;
 V focus={center+1.84f,1.44f+.13f*cosf(phase*3),0};
 eye={center-1.9f+2.1f*sinf(2*phase),6.71f+.93f*cosf(phase*3),13.84f+.61f*sinf(phase*4+.28f)};
 float reveal=powf(.5f+.5f*cosf(phase*2),10);
 eye.y+=reveal*3.1f;
 eye.z+=reveal*1.88f;
 dir=(focus-eye).unit();right=dir.cross({0,1,0}).unit();up=right.cross(dir);
 float bank=.085f*sinf(phase*4)*reveal+.014f*sinf(phase*3);
 right=right*cosf(bank)+up*sinf(bank);up=right.cross(dir);
 focal=.777f*w;lightdir=V{-.78f,.83f,.35f}.unit();
 background(u);
 int near=int(floorf(u+.5f));
 for(int i=near-2;i<=near+2;i++){
   int n=(i+8)%8;
   ox=tile*i;oy=oz=0;scale=1;seed=54227+237*n;
   island(n,time-(2.5f+i*5));
 }
 ox=oy=oz=0;scale=1;
 players(time);
 finish();
}