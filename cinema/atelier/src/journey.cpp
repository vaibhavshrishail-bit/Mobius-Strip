// Möbius | The Long Way Home. A deterministic miniature stage for the eight realms.
// World units: +Y is up, +Z is towards the audience. Render order is independent of thread count.
#include <algorithm>
#include <cmath>
#include <vector>
#include <cstdio>
#include <cstdlib>
#include <cstdint>
#include <cfloat>
#include <cstring>
#include <omp.h>
using namespace std;
constexpr float PI=M_PI, tau=2*PI, tile=14;
float sat(float x){return clamp(x,0.f,1.f);}
float sm(float x){x=sat(x);return x*x*(3-2*x);}
float ramp(float a,float b,float x){return sm((x-a)/(b-a));}
float sq(float x){return x*x;}
struct V{
 float x=0,y=0,z=0;
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator*(float k)const{return {x*k,y*k,z*k};}
 V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
 float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 V unit()const{return *this*(1/sqrtf(dot(*this)+1e-20f));}
};
V mix(V a,V b,float f){return a+(b-a)*f;}
using Col=unsigned;
constexpr Col lit=1<<24,metal=2<<24, ivory=0xf4e8c4,bronze=0xab6330|metal,gold=0xe4ad56|metal,ed=0xffdc86|metal,light=0xffd177|lit,pearl=0xfff5ce|lit,ink=0x142034,slate=0x263458,jet=0x091421;
V rgb(Col c){return {float(c>>16&255),float(c>>8&255),float(c&255)};}
Col pack(V c){return (int(clamp(c.x,0.f,255.f))<<16)|(int(clamp(c.y,0.f,255.f))<<8)|int(clamp(c.z,0.f,255.f));}
Col shade(Col c,float f){return pack(rgb(c)*f)|(c&0xff000000);}
struct Realm{Col sky,haze,mtn,rock,floor,trim;};
Realm R[]={
{0x0a252d,0xf6b77a,0x365948,0x303f3c,0x47683f,0xb4c35c},
{0x1b3962,0xffdac3,0x657e9f,0x3c536c,0xc6e0ef,0xbbebff},
{0x9b473a,0xffe796,0xde7545,0xac5634,0xf4b25c,0xffc263},
{0x081433,0x998bd8,0x354785,0x292d58,0x465383,0x7a9fff},
{0x230f26,0xff7334,0x7d2723,0x622523,0x9c3b27,0xff7645},
{0x03142b,0x21dacf,0x125669,0x103f53,0x117385,0x59fff8},
{0x160f35,0xc780cf,0x4d3b78,0x281e45,0x59477d,0xd8b5ff},
{0x090f22,0xbf662d,0x48353c,0x272431,0x3b3741,0xffcc6d}};
struct Screen{float x,y,w;};
struct Glow{float x,y,r;V c;float near;};
#include "atelier.h"
struct Stage{
 int W,H,SS,w,h; vector<float> depth;vector<Col> col;vector<unsigned char> out;
 vector<Glow> lights;
 float t,center,focal,ox,oy,oz,scale=1; V eye,right,up,dir,lightdir;
 uint32_t seed;
 #include "ribbon.h"
 static const int SW=1480,SH=1480;
 vector<float> shadows=vector<float>(SW*SH*2);
 float *shadow=nullptr;
 // Separate light maps keep each face lit from its own sky.
 bool casting=false;
 Screen lampSpace(V v,float face) {
   float z=face*v.y;
   return {(v.x+z*.53f)*30+SW*.5f,(v.z-z*.34f)*30+SH*.5f,z+5};
 }
 void cast(V a,V b,V c){
   auto tx=[&](V p){return lampSpace(p,normal.y);};
   Screen A=tx(a),B=tx(b),C=tx(c);
   if(A.y>B.y)swap(A,B);
   if(A.y>C.y)swap(A,C);
   if(B.y>C.y)swap(B,C);
   int y1=max(0,int(ceilf(A.y-.5f))),y2=min(SH,int(ceilf(C.y-.5f)));
   if(y2<=y1||max({A.x,B.x,C.x})<=0||min({A.x,B.x,C.x})>=SW)return;
   float den=(B.x-A.x)*(C.y-A.y)-(C.x-A.x)*(B.y-A.y);
   if(fabsf(den)<.001)return;
   float kx=((B.w-A.w)*(C.y-A.y)-(C.w-A.w)*(B.y-A.y))/den;
   float ky=((B.x-A.x)*(C.w-A.w)-(C.x-A.x)*(B.w-A.w))/den;
   float left=(B.x-A.x)/max(.00001f,B.y-A.y),right=(C.x-B.x)/max(.00001f,C.y-B.y);
   for(int y=y1;y<y2;y++){
    float q=y+.5f-A.y,x=A.x+q*(C.x-A.x)/(C.y-A.y),z=y+.5f<B.y?A.x+q*left:B.x+(y+.5f-B.y)*right;
    if(x>z)swap(x,z);
    int lo=max(0,int(ceilf(x-.5f))),hi=min(SW,int(ceilf(z-.5f)));
    float *p=shadow+SW*y;
    float d=A.w+q*ky+(.5f-A.x)*kx;
    for(int j=lo;j<hi;j++)p[j]=max(p[j],d+j*kx);
   }
 }
 float shadeAt(V v){
  float sign=v.y>0?1.f:-1.f;
  Screen q=lampSpace(v,sign);
  float x=q.x-.5f,y=q.y-.5f;
  int i=x,j=y;
  if(i<2||i>=SW-3||j<2||j>=SH-3)return 0;
  float* z=shadows.data()+(sign<0?SW*SH:0)+SW*j+i;
  float n=q.w+.092f;
  auto tap=[&](int a){return sat((z[a]-n)*9);};
  float l=tap(0)+tap(SW)+tap(1)+tap(1+SW);
  return (l*2+tap(-1)+tap(SW-1)+tap(2)+tap(SW+2)+tap(-SW)+tap(1-SW)+tap(2*SW)+tap(2*SW+1))*.0625f;
 }

 float rnd(){seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;return (seed&0xffffff)/16777216.f;}
 float rr(float a,float b){return a+(b-a)*rnd();}
 Stage(int x,int y,int aa):W(x),H(y),SS(aa),w(W*aa),h(H*aa),depth(w*h),col(w*h),out(W*H*3){}
 Screen project(V a){
  V v=a-eye;float z=dir.dot(v),q=1/max(.34f,z);
  return {cx+focal*right.dot(v)*q,cy-focal*up.dot(v)*q,z<.34f?-1.f:q};
 }
 void tri(Screen a,Screen b,Screen c,Col color){
  if(a.y>b.y)swap(a,b);
  if(a.y>c.y)swap(a,c);
  if(b.y>c.y)swap(b,c);
  if(c.y<=0||a.y>=h||a.y==c.y||min({a.x,b.x,c.x})>=w||max({a.x,b.x,c.x})<=0)return;
  float det=(b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y);
  if(fabsf(det)<.0001f)return;
  float dw=((b.w-a.w)*(c.y-a.y)-(c.w-a.w)*(b.y-a.y))/det;
  float dy=((b.x-a.x)*(c.w-a.w)-(c.x-a.x)*(b.w-a.w))/det;
  int lo=max(0,int(ceilf(a.y-.5f))),hi=min(h,int(ceilf(c.y-.5f)));
  float q=(c.x-a.x)/(c.y-a.y);
  float left=(b.x-a.x)/max(.00001f,b.y-a.y),right=(c.x-b.x)/max(.00001f,c.y-b.y);
  for(int y=lo;y<hi;y++){
   float v=y+.5f-a.y,x0=a.x+q*v,x1=y+.5f<b.y?a.x+left*v:b.x+right*(y+.5f-b.y);
   if(x1<x0)swap(x1,x0);
   int start=max(0,int(ceilf(x0-.5f))),end=min(w,int(ceilf(x1-.5f)));
   float base=a.w+dy*v+dw*(.5f-a.x);
   float *z=depth.data()+y*w;Col *d=col.data()+y*w;
   #pragma omp simd
   for(int x=start;x<end;x++){float p=base+x*dw;if(p>z[x]){z[x]=p;d[x]=color;}}
  }
 }
 V pos(V a){return map(a.x+ox,a.y*scale+oy,a.z+oz);}
 void face(V a,V b,V c,Col mat,V d={},bool quad=false){
  a=pos(a);b=pos(b);c=pos(c);V p=(a+b+c)*.3333333f;

  if(casting){cast(a,b,c);if(quad)cast(a,c,pos(d));return;}
  Screen A=project(a),B=project(b),C=project(c),D=quad?project(pos(d)):A;
  if(min({A.w,B.w,C.w,D.w})<0)return;
  if(min({A.x,B.x,C.x,D.x})>=w||max({A.x,B.x,C.x,D.x})<=0||min({A.y,B.y,C.y,D.y})>=h||max({A.y,B.y,C.y,D.y})<=0)return;
  V base=rgb(mat),color=base;
  if(!(mat&lit)){
   V n=(b-a).cross(c-a).unit(),v=(eye-p).unit();
   if(n.dot(v)<0)n=n*(-1);
   float sun=max(0.f,n.dot(lightdir)),hemi=.47f+.185f*n.dot(normal);
   float rim=sq(1-n.dot(v));
   float spec=max(0.f,n.dot((v+lightdir).unit()));
   float shine=sq(sq(sq(spec)));
   color=base*V{hemi+.76f*sun,hemi+.56f*sun,hemi+.41f*sun+.12f};
   if(mat&metal)color=color*(.80f+.32f*sq(sinf(n.x*5+n.y*8+n.z*3)))+V{255,221,148}*(shine*.95f+rim*.54f);
   else color=color+V{34,31,36}*(shine+.42f*rim);
   if(mat&carved)color=color+V{197,217,255}*(rim*.86f+sq(sq(shine)));
   color=color*(.83f+.17f*sat((p.dot(normal)-.33f)*.86f));
  }
  color=mix(color,fog,.78f*ramp(17+farShift,36+farShift,1/A.w));
  Col co=pack(color)|(mat&0xff000000);
  tri(A,B,C,co);if(quad)tri(A,C,D,co);
 }
 void quad(V a,V b,V c,V d,Col m){face(a,b,c,m,d,true);}
 void glow(float x,float y,float z,float r,Col c,float amount=.64f){
  if(casting)return;
  auto a=project(pos({x,y,z}));float rad=focal*a.w*r;
  if(a.w>0 && a.x>-rad&&a.x<w+rad&&a.y>-rad&&a.y<h+rad)lights.push_back({a.x/SS,a.y/SS,rad/SS,rgb(c)*amount,1.f/a.w});
 }
 void box(float x,float y,float z,float dx,float dy,float dz,Col c,float rot=0){
  float co=cosf(rot),s=sinf(rot);V u={dx*.5f*co,0,dx*.5f*s},v={-dz*.5f*s,0,dz*.5f*co},e={0,dy,0},o={x,y,z};
  V a=o-u-v,b=o+u-v,d=o-u+v,f=o+u+v;
  quad(a+e,b+e,f+e,d+e,c);quad(a,d,f,b,shade(c,.62f));
  quad(d,f,f+e,d+e,c);quad(a,b,b+e,a+e,c);
  quad(a,d,d+e,a+e,c);quad(b,f,f+e,b+e,c);
 }
 void tube(V a,V b,float r,float top,Col c,int n=10,float rot=0){
  V v=(b-a).unit(),u=fabs(v.y)>.999?V{1,0,0}:v.cross({0,1,0}).unit(),t=u.cross(v);
  V e=u*cosf(rot)+t*sinf(rot);
  for(int i=1;i<=n;i++){
   float th=rot+tau*i/n;V f=u*cosf(th)+t*sinf(th);
   if(top>.0001f){quad(a+e*r,a+f*r,b+f*top,b+e*top,c);face(b,b+e*top,b+f*top,c);}
   else face(a+e*r,a+f*r,b,c);
   e=f;
  }
 }
 void cyl(float x,float y,float z,float rad,float ht,Col c,int n=12,float ratio=1,float rot=0){
  tube({x,y,z},{x,y+ht,z},rad,rad*ratio,c,n,rot);
 }
 void ball(float x,float y,float z,float rx,float ry,float rz,Col c,int n=10,int rows=6){
  for(int j=0;j<rows;j++){
   float a=PI*(float(j)/rows-.5f),b=a+PI/rows;
   auto pt=[&](float v,float u){return V{x+rx*cosf(v)*cosf(u),y+ry*sinf(v),z+rz*cosf(v)*sinf(u)};};
   for(int i=0;i<n;i++){float u=tau*i/n,l=tau*(i+1)/n;quad(pt(a,u),pt(a,l),pt(b,l),pt(b,u),c);}
  }
 }
 void hoop(float x,float y,float z,float r,float th,Col c,int n=48,float twist=0,float arc=tau){
  auto pt=[&](float u,float v){return V{x+v*cosf(u)*cosf(twist),y+v*sinf(u),z+v*cosf(u)*sinf(twist)};};
  for(int i=0;i<n;i++){float u=arc*i/n,v=arc*(i+1)/n;quad(pt(u,r),pt(u,r+th),pt(v,r+th),pt(v,r),c);}
 }
 #include "scenes.h"
 #include "camera.h"
};
#ifndef CHECK_GEOMETRY
int main(int argc,char** argv){
 // usage: tour WIDTH SS FPS FIRST_FRAME COUNT THREADS
 if(argc!=7)return 2;
 int W=atoi(argv[1]),H=W*9/16,aa=atoi(argv[2]),fps=atoi(argv[3]),first=atoi(argv[4]),N=atoi(argv[5]),threads=atoi(argv[6]);
 double begin=omp_get_wtime();
 #pragma omp parallel num_threads(threads)
 {
  Stage scene(W,H,aa);
  #pragma omp for ordered schedule(dynamic,1)
  for(int i=0;i<N;i++){
   float at=fmodf(float(first+i)/fps,40.f);
   scene.frame(at);
   // Two shutter positions spanning one third of a frame, both with 2x spatial supersampling.
   if(fps==60 && W<3000){
     auto firstSample=scene.out;
     scene.frame(at+1.f/180);
     for(size_t p=0;p<firstSample.size();p++)scene.out[p]=(int(firstSample[p])+scene.out[p]+1)>>1;
   }
   #pragma omp ordered
   {
    if(fwrite(scene.out.data(),1,scene.out.size(),stdout)!=scene.out.size())exit(3);
    if((i+1)%120==0||i+1==N)fprintf(stderr,"%d / %d   %.1fs   %.1f fps\n",i+1,N,omp_get_wtime()-begin,(i+1)/(omp_get_wtime()-begin));
   }
  }
 }
 return 0;
}
#endif
