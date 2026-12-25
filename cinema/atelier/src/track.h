// Gilt octagonal tiles, inlaid road, moving house pieces, planting of keeps.
Col team[4]={0xfd353b,0x05d5ca,0xffb514,0xbf5cff};
void island(int n,float dt){
 auto k=R[n];
 for(int j=0;j<26;j++){
  float x=rr(-6.42,6.42),z=rr(-4.44,-3.62);
  cyl(x,-.05,z,rr(.44,1.05),rr(.3,2.35),k.rock,6,rr(.15,.75));
 }
 winds(n);
 if(n==0)marsh();if(n==1)north();if(n==2)desert();if(n==3)magic();
 if(n==4)mars();if(n==5)halo();if(n==6)city();if(n==7)halls();
 for(float x:{-5.75f,5.75f})lamp(x,road(ox+x)-.99,1.17);
 // Build a house with a victory pennant as the front runner passes.
 for(int k=0;k<2;k++){
  float x=k?2.19:-3.15,z=road(ox+x)-1.13;
  float v=ramp(0,.61,dt-x/5.33+.2)*ramp(34,31,dt);
  int owner=(n+k)%4;
  cyl(x,.036,z,.57,.16,bronze,8);cyl(x,.2,z,.52,.03,v>.05?team[owner]:gold,8);
  if(v>.005f){
   for(int j=0;j<12 && v<1;j++){
    float a=j*tau/12+.6f*v, reach=(.37f+v)*(.84f+.23f*cosf(j*17));
    float h=.45+v*(1.92+.59*cosf(5*j)),r=.06f*sinf(v*PI);
    ball(x+cosf(a)*reach,h,z+sinf(a)*reach,r,r*1.55,r,pearl,5,3);
   }
   scale=v;oy=.232;
   cyl(x,0,z,.39,.65,team[owner],8,.85);
   cyl(x,.64,z,.415,.14,ed,8);
   for(int j=0;j<6;j++)box(x+.31*cosf(j*PI/3),.78,z+.31*sinf(j*PI/3),.16,.19,.16,team[owner]);
   flag(x,.78,z,1.22,team[owner]);
   scale=1;oy=0;
   if(v<1)glow(x,1,z,1.32,0xffb348,sinf(v*PI));
  }
 }
}

// Two enamel bands, a gold fillet and light set into one continuous rim.
void deck(){
 raw=true;
 constexpr int panels=736;
 for(int k=0;k<panels;k++){
  float s=k*.25f,end=s+.25f;
  auto A=basis(s),B=basis(end);
  lightFor(A.n,A.along,A.b);
  auto pt=[](const Basis& q,float y,float z){return q.origin+q.n*(skin+y)+q.b*z;};
  auto strip=[&](float a,float b,float y,Col mat){
   quad(pt(A,y,a),pt(B,y,a),pt(B,y,b),pt(A,y,b),mat);
  };
  auto edge=[&](float z,float h,float l,Col mat){
   quad(pt(A,h,z),pt(B,h,z),pt(B,l,z),pt(A,l,z),mat);
  };
  int n=clamp(int(floorf((wrap(s,L)-14)/16)),0,3)+(s>=L?4:0);
  float intensity=1-ramp(6,15,fabsf(bend(s)));
  float f=s<130?ramp(78,106,s):1-ramp(170,198,s);
  if(s<14)f=1-ramp(-14,14,s);
  V band=mix({252,188,67},{121,120,249},f);
  Col enamel=pack(mix(rgb(R[n].floor),band*.38f,intensity));
  strip(-4.57,0,0,enamel);strip(0,4.57,0,enamel);
  for(float sign:{-1.f,1.f}){
   strip(sign*4.54,sign*4.74,.012,ed);
   strip(sign*4.27,sign*4.36,.016,gold);
   edge(sign*4.74,.012,-.086,gold);
   edge(sign*4.74,-.086,-.195,ink);
   edge(sign*4.74,-.195,-.287,pack(band)|lit);
   edge(sign*4.74,-.287,-skin,bronze);
   if(intensity>0){
    strip(sign*3.93,sign*3.98,.026,pack(band*(.48f+.52f*intensity))|lit);
    strip(sign*3.68,sign*3.73,.026,ed);
   }
  }
  float za=road(s),zb=road(end);
  auto line=[&](float a,float b,float y,Col m){
    quad(pt(A,y,za+a),pt(B,y,zb+a),pt(B,y,zb+b),pt(A,y,za+b),m);
  };
  line(-.98,.98,.09,ink);
  for(float sign:{1.f,-1.f}){
   quad(pt(A,.09,za+sign*.98f),pt(B,.09,zb+sign*.98f),pt(B,0,zb+sign*.98f),pt(A,0,za+sign*.98f),bronze);
   line(sign*.83f,sign*.953f,.094,pearl);
  }
  line(-.76,.76,.099,pack(band*((k/8)%2?.60f:.45f))|metal);
  for(float sign:{1.f,-1.f}){
    line(sign*.51f,sign*.525f,.11f,ed);
    if(k%2==0)line(sign*.585f,sign*.615f,.115f,light);
    if(intensity>.07f){
      for(float d:{1.2f,2.85f}){
        float u=d+.34f*sinf(s*1.57f),v=d+.34f*sinf(end*1.57f);
        quad(pt(A,.021,sign*u),pt(A,.021,sign*(u+.034)),pt(B,.021,sign*(v+.034)),pt(B,.021,sign*v),gold);
      }
    }
  }
  // Brass studs, inner bevels and paired keys at tile seams.
  for(float sign:{-1.f,1.f}) {
   line(sign*.699f,sign*.747f,.103f,shade(gold,1.10f));
   if(k%8==1 || k%8==7) {
    V o=pt(A,.111f,za+sign*.568f);
    V t=A.along*.056f,b=A.b*.061f;
    quad(o-t-b,o+t-b,o+t+b,o-t+b,ed);
   }
   if(intensity>.05f && k%8==0){
    V o=pt(A,.058f,sign*3.3f), t=A.along*.18f,b=A.b*.22f;
    quad(o-t,o+b,o+t,o-b,ed);
   }
  }
  if(k%8==0){
   quad(pt(A,.11,za-.79),pt(A,.11,za+.79),pt(A,.11,za+.79)+A.along*.048f,pt(A,.11,za-.79)+A.along*.048f,ed);
  }
  if(k%8==4){
   V o=pt(A,.12,za);
   for(float m:{.225f,.125f}){
    quad(o+A.along*m,o+A.b*m,o-A.along*m,o-A.b*m,m>.2f?ink:pearl);o=o+A.n*.014f;
   }
  }
  if(k%4==0&&intensity>.03){
   for(float q:{-1.f,1.f}){
    V p=pt(A,.06f,q*4.22f);
    glow(p.x,p.y,p.z,.66,pack(band),.54f*intensity);
   }
  }
 }
 raw=false;
}
// Ray-sphere intersections give the enamel a continuous reflection as it banks.
void enamelHead(V p,float r,Col body){
 auto a=project(p);if(a.w<0)return;
 V o=p-eye,coat=rgb(body),key=(normal*.87f-piece.along*.54f+piece.b*.36f).unit();
 float R=focal*a.w*r*1.65f, c=o.dot(o)-r*r;
 for(int j=max(0,int(a.y-R));j<min(h,int(a.y+R+1));j++){
  V row=dir+up*((cy-j-.5f)/focal);
  for(int k=max(0,int(a.x-R));k<min(w,int(a.x+R+1));k++){
   V d=row+right*((k+.5f-cx)/focal);
   float b=o.dot(d),q=b*b-d.dot(d)*c;
   if(q<0)continue;
   int idx=j*w+k;
   float inv=(b+sqrtf(q))/c;
   if(inv<depth[idx])continue;
   V N=(d*(1.f/inv)-o).unit(),v=d.unit()*-1;
   float edge=1-sat(N.dot(v));
   V reflection=N*(2*N.dot(v))-v;
   float glint=sat(reflection.dot(key));
   float env=sat(N.dot(normal)*.5f+.5f);
   V color=coat*(.47f+.39f*env+.46f*sat(N.dot(key)))+V{44,37,93}*sq(edge);
   color=color+V{235,225,211}*(.40f*sq(sq(sq(glint)))+1.2f*powf(glint,94));
   float line=reflection.dot(normal);
   color=color+V{148,197,255}*(ramp(.39,.64,line)*.31f)+V{248,168,67}*(ramp(-.72,-.94,line)*.33f);
   col[idx]=pack(color)|lit;depth[idx]=inv;
  }
 }
}
void players(){
 const float offset[]={0.f,-2.33f,2.31f,-4.62f};
 const float lanes[]={.0f,-.32f,.28f,.26f};
 for(int i=3;i>=0;i--){
  float s=center+offset[i]+.31f*sinf(t*tau/5+i*2.15f)*(i?1:0);
  float step=s*.5f,k=step-floorf(step),slide=ramp(.05f,.97f,k);
  float x=s+.4f*(slide-k),z=road(x)+lanes[i];
  float hop=.37f*sq(sinf(slide*PI))*(.18f+.82f*ramp(4,13,fabsf(bend(x))));
  float y=.14f+hop;
  if(i==0){
   raw=true;
   for(int j=0;j<48;j++){
    float u=x-.14f*j,v=u-.14f,d=(1-j/48.f)*.215f;
    quad(ribbon(u,.158,road(u)-d),ribbon(u,.158,road(u)+d),ribbon(v,.158,road(v)+d),ribbon(v,.158,road(v)-d),pearl);
    V p=ribbon(u,.21,road(u));
    glow(p.x,p.y,p.z,.73,0xff9c27,.137*(1-j/48.f));
   }
   raw=false;
  }
  rigid=true;anchor=x;piece=basis(x);lightFor(piece.n,piece.along,piece.b);
  float r=i==0?1.32f:1.13f;scale=r;oy=y;
  ball(x,-hop/r,z,.44f*r,.024,.36*r,0x191831,16,4);
  carving(x,z,r,i);
  enamelHead(pos({x,.927f,z}),.288f*r,team[i]);
  if(!i){
   cyl(x,.089,z,.36*r,.034,pearl,20);
   cyl(x,1.148,z,.175*r,.075,ed,12,1.19);
   for(int l=0;l<6;l++){
    float a=l*PI/3;
    cyl(x+.176*r*cosf(a),1.215,z+.176*r*sinf(a),.056*r,.135,ed,6,.44);
   }
   glow(x,.16,z,1.39,0xffb632,.55);
  }
  oy=0;scale=1;rigid=false;
 }
}
