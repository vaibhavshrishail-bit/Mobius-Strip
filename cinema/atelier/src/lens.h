// Depth-aware miniature photography. Four levels of blur from the same camera.
struct Lens {
 int w,h;vector<V> pix;
 Lens(int w,int h):w(w),h(h),pix(w*h){}
 void shrink(const Lens& prev){
  for(int y=0;y<h;y++)for(int x=0;x<w;x++){
   const V* a=prev.pix.data()+2*y*prev.w+x*2;
   pix[y*w+x]=(a[0]+a[1]+a[prev.w]+a[prev.w+1])*.25f;
  }
 }
 V sample(float x,float y)const{
  x=clamp(x,0.f,float(w-1.01));y=clamp(y,0.f,float(h-1.01));
  int j=y,i=x;auto p=&pix[j*w+i];
  return mix(mix(p[0],p[1],x-i),mix(p[w],p[w+1],x-i),y-j);
 }
};
Lens a{W/2,H/2},b{W/4,H/4},c4{W/8,H/8},d4{W/16,H/16};
float dust,mystic;
void printFilm(){
 for(int y=0;y<H/2;y++){
   const unsigned char *row=out.data()+y*W*6;
   for(int x=0;x<W/2;x++){
    auto avg=[&](int k){auto p=row+6*x+k;return (p[0]+p[3]+p[W*3]+p[W*3+3])*.25f;};
    a.pix[y*a.w+x]={avg(0),avg(1),avg(2)};
   }
 }
 b.shrink(a);c4.shrink(b);d4.shrink(c4);
 float focus=dir.dot(ribbon(center,.8f,road(center))-eye);
 float S=W/1920.f;
 for(int y=0;y<H;y++){
  float v=(y+.5f)/H,cloud=0;
  for(int x=0;x<W;x++){
   int i=y*W+x;auto p=out.data()+i*3;
   float u=(x+.5f)/W,z=depth[y*SS*w+x*SS];
   V C{float(p[0]),float(p[1]),float(p[2])};
   float dof=abs(z*focus-1);
   float blur=(1-wide)*(.95f-turn*.55f)*ramp(.12,.62,dof);
   if(blur>.002f){
    V far=mix(b.sample(x*.25f-.375f,y*.25f-.375f),c4.sample(x*.125f-.4375f,y*.125f-.4375f),sat(blur*S-.41f));
    C=mix(C,far,blur);
   }
   V bloom=d4.sample(x*.0625f-.46875f,y*.0625f-.46875f);
   C=C+bloom*(.17f*sq(max(bloom.x,bloom.z)/236.f));
   float horizon=1.f/(1+8*sq(v-.16f)+3*sq(u-.26f));
   float dist=ramp(.072f,.024f,z);
   if(dust>0){
    if(x%16==0)cloud=.52f+.18f*sinf(u*20-v*18-t*4)+.18f*cosf(32*v+u*9-t*2)+.09f*sinf(60*v-7*t);
    float air=dust*(.46f*horizon+.15f*cloud);
    C=mix(C,{242,127,54},air*(.15f+.85f*dist));
    C=C+V{148,70,24}*(dust*horizon*dist*cloud);
   }
   float moon=mystic*dist*(1.f/(1+sq((u-.65f)*3)+sq((v-.05f)*6)));
   C=C+V{58,125,233}*moon;
   C=C+V{7,20,37}*((1-sat((C.x+C.y+C.z)*.0037f))*(.66f+.2f*night));
   C=(C-V{32,31,33})*V{1.135,1.115,1.089}+V{23,22,28};
   auto tone=[](float l){float d=max(0.f,l-207);return (unsigned char)clamp(min(207.f,l)+d/(1+d/54.f),1.f,255.f);};
   p[0]=tone(C.x);p[1]=tone(C.y);p[2]=tone(C.z);
  }
 }
}
