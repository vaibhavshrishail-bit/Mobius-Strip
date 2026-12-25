void carving(float x,float z,float r,int teamNo) {
 auto local=[&](V p){return V{x+p.x*r,p.y,z+p.z*r};};
 for(auto q:turned){
   Col m=q.mat==0?team[teamNo]:q.mat==1?gold:ink;
   face(local(q.a),local(q.b),local(q.c),m|carved);
 }
 // A distinct recessed badge rides on the enamel of each piece.
 float Z=z+.29f*r;
 int points=teamNo==0?4:teamNo==1?6:teamNo==2?8:5;
 auto jewel=[&](float a,float radius,float d){
   return V{x+r*radius*sinf(a),.94f+radius*cosf(a),Z+r*d};
 };
 for(int j=0;j<points*2;j++){
   for(int k=0;k<3;k++){
    float a=PI*j/points,b=a+PI/points,v=k==0?.165f:k==1?.144f:.094f;
    float f=teamNo==0?.68f:.52f;
    face({x,.94f,Z+r*.022f*k},jewel(a,v*(j%2?f:1),.022f*k-.019f),jewel(b,v*(j%2?1:f),.022f*k-.019f),k==0?ink:k==1?ed:teamNo==2?ink:pearl);
   }
 }
}
void ridge(){
 for(auto &q:dunes){
   float v=q.a.y;
   V c=mix({172,72,33},{255,180,93},sat(v*.8f));
   face(q.a,q.b,q.c,pack(c)|sand);
 }
 // A stepped cliff city with rows of glimmering apertures.
 for(int i=0;i<34;i++){
   float x=rr(-6.1f,6.2f),z=rr(-4,-2.65),h=rr(.5,1.72)+2.5f*expf(-sq(x-2)*.21f);
   float b=rr(.34,.94);
   box(x,0,z,b,h,.61,shade(0x9c4625,rr(.7,1.4)));
   box(x,h,z,b*1.03,.09,.66,0x713525);
   for(int j=1;j<=3;j++)box(x,h-j*.135,z+.314,b*.74,.046,.037,j==1?light:ink);
   if(i%4==0)cyl(x,h,z,.026,.93,ed,6,.24);
 }
}
void guild(){
 for(int j=0;j<14;j++){
  float x=-6+j*.94,z=-3.33f+.6f*sinf(j*1.7);
  float h=1.82f+rr(0,1.8f)+1.32f*expf(-.32f*sq(x-3));
  float r=.29f+.16f*sq(sinf(8*j));
  tower(x,z,h,r,0x434362,0x152043);
  cyl(x,h+r*2.48,z,.028,rr(.57,1.25),gold,6,0);
 }
 // Glazed stone viaduct across the tarn
 for(int j=0;j<6;j++){
   float x=1.95+j*.79f;
   cyl(x,0,.63,.122,1.12,0x473752,8);
   cyl(x,.86,.63,.17,.12,bronze,8);
   if(j<5)hoop(x+.395f,.48,.63,.29,.11,0x756481,14,0,PI);
   lamp(x,.63,1.32);
 }
 box(3.94, .93,.63,4.18,.17,.31,0x644959);
 for(int j=0;j<52;j++){
   float x=rr(-6.5,6.5),z=rr(-1.4,1.9),y=rr(2.5,5.7)+.18f*sinf(.5f*PI*t+j);
   cyl(x,y,z,.029,.162,ivory,6);
   ball(x,y+.208,z,.026,.077,.026,pearl,5,3);
   glow(x,y+.21,z,.39f+.08f*sinf(PI*3*t+j),0xffaa2e,.79f);
 }
}
void winds(int realm){
 if(casting)return;
 auto save=seed;seed=634587+realm;
 if(realm==2){
   for(int i=0;i<610;i++){
     float z=rr(-3.6,2.9),a=rr(0,14),x=wrap(a+(i%2?3.5f:2.8f)*t,14)-7;
     float q=rr(.15,2.77),y=q+.35f*sinf(x*1.4+q+z);
     float r=rr(.006,.021)*ramp(7,6,fabsf(x));
     if(r<=0)continue;
     ball(x,y,z,r*rr(2,6),r,r,0xffc377|lit,4,2);
   }
 }
 if(realm==0||realm==4||realm==5||realm==7){
   for(int i=0;i<145;i++){
    float x=rr(-6.4,6.4),z=rr(-2,2),y=wrap(t*(i%3+1)*.30f+rr(0,4),4);
    x+=.16f*sinf(t*PI*.5f+z+i);
    float r=rr(.008,.032)*ramp(0,.45,y)*ramp(4,2.8,y);
    Col mat=realm==5?0x7effff:realm==0?0xffee83:0xff7926;
    ball(x,y,z,r,r*(realm==0?1:2.4),r,mat|lit,4,2);
    if(r>.017)glow(x,y,z,.31,mat,.42);
   }
 }
 seed=save;
}
